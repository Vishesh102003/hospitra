// Auth routes — OTP, email+password, refresh, me, logout.
// TeleOpd analogue: routes/auth.js. Pattern: route → schema → validate → controller-style handler.
import _express from "express";
const { Router } = _express;
import { randomBytes } from "crypto";
import {
  startVerify,
  confirmVerify,
  cancelVerify,
} from "../utils/messagebird.js";
import {
  hashPassword,
  verifyPassword,
  isHashed,
  verifyRefreshToken,
} from "../utils/auth.js";
import { persistItem } from "../db/store.js";
import { validate } from "../middleware/validate.js";
import { auth, role, ok, tokenFor } from "../middleware/authz.js";
import { dispatch as dispatchNotification } from "../utils/notify.js";
import { recordAudit } from "../helpers/audit.js";
import _ev from "express-validator";
const { body } = _ev;
import { id, now } from "../helpers/ids.js";
import { normalizePhone } from "../helpers/phone.js";
import { publicUser, dashboardPathFor } from "../helpers/enrichers.js";
import {
  users,
  providers,
  corporateCompanies,
  auditLog,
} from "../state/index.js";
import { user } from "../state/index.js";
import {
  sendOtpSchema,
  verifyOtpSchema,
  loginSchema,
  registerSchema,
  PUBLIC_SIGNUP_ROLES,
} from "../schemas/auth/index.js";

const router = Router();

// Defence-in-depth: never trust a caller-supplied role on a public signup
// path. Anything outside the public allowlist (notably `admin`) collapses to
// `patient`. The schema already rejects it with a 400; this is the second
// layer in case a handler is ever reused without the schema in front of it.
function safeSignupRole(requested) {
  return PUBLIC_SIGNUP_ROLES.includes(requested) ? requested : "patient";
}

// A brand-new storefront must NOT inherit a seed provider's rating, reviews,
// doctors, address or coordinates (F6). Build a clean, unverified shell.
const PROVIDER_TYPES = ["clinic", "hospital", "diagnostic"];
function blankProvider(ownerUserId, name, type = "clinic") {
  return {
    id: id("provider"),
    ownerUserId,
    name,
    type: PROVIDER_TYPES.includes(type) ? type : "clinic",
    status: "pending",
    location: "",
    area: "",
    lat: null,
    lng: null,
    distanceKm: null,
    rating: 0,
    reviewCount: 0,
    verified: false,
    featured: false,
    emergency: false,
    traumaCenter: false,
    ambulance: false,
    bedAvailability: null,
    phone: "",
    address: "",
    overview: "",
    timings: "",
    specialties: [],
    photos: [],
    doctors: [],
    availability: ["09:00 AM"],
    promotion: { active: false, plan: null, expiresAt: null },
    createdAt: now(),
  };
}

// In-memory OTP store. Map<phoneE164, { code, expiresAt, attempts, role, verifyId }>.
// Survives only as long as the process — that's fine; OTPs are short-lived.
const otpStore = new Map();
const OTP_TTL_MS = 5 * 60 * 1000;
// Serialises OTP verification per phone so two concurrent requests can't both
// miss the user lookup and create duplicate accounts (FIX-6).
const verifyingPhones = new Set();

// ── POST /auth/send-otp ─────────────────────────────────────────────────
router.post("/auth/send-otp", sendOtpSchema, validate, async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  if (!phone)
    return res
      .status(400)
      .json({ success: false, message: "Valid phone required." });
  const role = req.body.role || "patient";

  const verify = await startVerify({ to: phone, length: 6, ttl: 300 });
  if (verify.ok) {
    const prev = otpStore.get(phone);
    if (prev?.verifyId) cancelVerify({ id: prev.verifyId });
    otpStore.set(phone, {
      verifyId: verify.id,
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      role,
    });
    return ok(
      res,
      {
        phone,
        sent: true,
        delivery: "queued",
        messageId: verify.id,
        providerStatus: verify.status,
      },
      "OTP sent.",
    );
  }
  // No dev/bypass path. OTP is delivered ONLY by the real SMS provider — there
  // is no console code and no devCode in any environment. If the provider can't
  // send, the request fails and the caller must retry.
  console.error(
    "[send-otp] provider failed:",
    verify.status,
    verify.error || verify.payload,
  );
  return res.status(502).json({
    success: false,
    message: `Could not send OTP: ${verify.error || "SMS provider unavailable."}`,
    data: { providerStatus: verify.status },
  });
});

// ── POST /auth/verify-otp ───────────────────────────────────────────────
router.post("/auth/verify-otp", verifyOtpSchema, validate, async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const submitted = String(req.body.otp || "").trim();
  if (!phone)
    return res.status(400).json({ success: false, message: "Phone required." });
  const record = otpStore.get(phone);
  if (!record)
    return res
      .status(400)
      .json({ success: false, message: "Request a new OTP." });
  if (Date.now() > record.expiresAt) {
    otpStore.delete(phone);
    return res
      .status(400)
      .json({ success: false, message: "OTP expired. Request a new one." });
  }
  record.attempts += 1;
  if (record.attempts > 5) {
    otpStore.delete(phone);
    return res
      .status(429)
      .json({ success: false, message: "Too many attempts. Try again later." });
  }

  if (record.verifyId) {
    const r = await confirmVerify({ id: record.verifyId, token: submitted });
    if (!r.ok)
      return res
        .status(400)
        .json({ success: false, message: r.error || "Invalid OTP." });
  } else if (record.code) {
    if (submitted !== record.code)
      return res.status(400).json({ success: false, message: "Invalid OTP." });
  } else {
    return res.status(400).json({
      success: false,
      message: "OTP state corrupted — request a new one.",
    });
  }
  otpStore.delete(phone);

  const desiredRole = safeSignupRole(req.body.role || record.role || "patient");
  const phoneDigits = phone.replace(/\D/g, "");

  if (verifyingPhones.has(phoneDigits)) {
    return res.status(429).json({
      success: false,
      message:
        "Verification already in progress. Please try again in a moment.",
    });
  }
  verifyingPhones.add(phoneDigits);
  try {
    // Exact match on the FULL normalised number — NOT endsWith(last 10), which
    // let a +<other-country-code> number collide with a +91 one (FIX-5). Role is
    // checked after lookup so OTP cannot mint a second phantom account for the
    // same phone through a different portal.
    let found = users.find((item) => {
      if (!item.phone) return false;
      const itemDigits = String(normalizePhone(item.phone) || "").replace(
        /\D/g,
        "",
      );
      return Boolean(itemDigits) && itemDigits === phoneDigits;
    });
    if (found && found.role !== desiredRole) {
      return res.status(403).json({
        success: false,
        message: `This phone is registered as a ${found.role} account. Use the correct portal to sign in.`,
      });
    }
    if (!found) {
      const numeric = phone.replace(/^\+91/, "");
      const sentinel = await hashPassword(
        `otp-${Date.now()}-${randomBytes(8).toString("hex")}`,
      );
      found = user(
        id(desiredRole),
        desiredRole,
        req.body.name || `Hospitra ${desiredRole}`,
        numeric,
        `${numeric}@otp.hospitra.local`,
        sentinel,
        { family: [] },
      );
      if (desiredRole === "provider") {
        const provider = blankProvider(found.id, `${found.name}'s Storefront`);
        providers.unshift(provider);
        found.providerId = provider.id;
      }
      users.push(found);
    }
    const tokens = tokenFor(found);
    recordAudit({
      actorId: found.id,
      action: "auth.otp_verify",
      entity: "user",
      entityId: found.id,
    });
    return ok(
      res,
      {
        ...tokens,
        user: publicUser(found),
        dashboardPath: dashboardPathFor(found),
      },
      "OTP verified.",
    );
  } finally {
    verifyingPhones.delete(phoneDigits);
  }
});

// ── POST /auth/login ────────────────────────────────────────────────────
router.post("/auth/login", loginSchema, validate, async (req, res) => {
  const email = String(req.body.email || "").toLowerCase();
  if (!email || !req.body.password)
    return res
      .status(400)
      .json({ success: false, message: "Email and password required." });
  const candidates = users.filter(
    (item) =>
      (item.email || "").toLowerCase() === email &&
      (!req.body.role || item.role === req.body.role),
  );
  let found = null;
  for (const candidate of candidates) {
    // eslint-disable-next-line no-await-in-loop
    if (await verifyPassword(req.body.password, candidate.password)) {
      found = candidate;
      break;
    }
  }
  if (!found)
    return res
      .status(401)
      .json({ success: false, message: "Invalid credentials." });

  // 🔒 Account suspension checks.
  if (found.role === "provider" && found.providerId) {
    const p = providers.find((pr) => pr.id === found.providerId);
    if (p && ["suspended", "deleted"].includes(p.status)) {
      return res.status(403).json({ success: false, message: "Your provider account has been suspended or deleted. Contact support." });
    }
  }
  if (found.role === "corporate" && found.companyId) {
    const c = corporateCompanies.find((co) => co.id === found.companyId);
    if (c && ["suspended", "deleted", "expired"].includes(c.status)) {
      return res.status(403).json({ success: false, message: "Your corporate account has been suspended. Contact support." });
    }
  }

  // Opportunistic upgrade: if legacy plaintext, rehash with bcrypt.
  if (!isHashed(found.password)) {
    try {
      found.password = await hashPassword(req.body.password);
      await persistItem("users", found);
    } catch {
      /* hash already there */
    }
  }
  const tokens = tokenFor(found);
  recordAudit({
    actorId: found.id,
    action: "auth.login",
    entity: "user",
    entityId: found.id,
  });
  ok(
    res,
    {
      ...tokens,
      user: publicUser(found),
      dashboardPath: dashboardPathFor(found),
    },
    "Login successful.",
  );
});

// ── POST /auth/register ─────────────────────────────────────────────────
router.post("/auth/register", registerSchema, validate, async (req, res) => {
  const email = String(req.body.email || "").toLowerCase();
  if (!email)
    return res.status(400).json({ success: false, message: "Email required." });
  if (!req.body.password || String(req.body.password).length < 8)
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters.",
    });
  if (users.some((item) => (item.email || "").toLowerCase() === email))
    return res.status(409).json({
      success: false,
      message: "An account already exists with this email.",
    });

  // 🔒 Corporate-code gate. If the user supplies a corporateCode (CORP30 etc),
  // we verify the code matches a real company AND the email is on that
  // company's employee roster. This stops anyone from claiming a 30% discount
  // by guessing the code. Empty code = standalone patient signup (no discount).
  let companyForCode = null;
  if (req.body.corporateCode) {
    const code = String(req.body.corporateCode).toUpperCase();
    companyForCode = corporateCompanies.find(
      (c) => (c.code || "").toUpperCase() === code,
    );
    if (!companyForCode)
      return res
        .status(400)
        .json({ success: false, message: "Invalid corporate invite code." });
    const onRoster = (companyForCode.employees || []).some(
      (e) => (e.email || "").toLowerCase() === email,
    );
    if (!onRoster)
      return res.status(403).json({
        success: false,
        message:
          "Your email is not on this company's employee roster. Ask HR to add you first.",
      });
  }

  let hashed;
  try {
    hashed = await hashPassword(req.body.password);
  } catch {
    return res
      .status(500)
      .json({ success: false, message: "Could not secure password." });
  }
  const extras = { family: [] };
  if (companyForCode) {
    extras.corporateCode = companyForCode.code;
    extras.companyId = companyForCode.id;
  }
  const signupRole = safeSignupRole(req.body.role || "patient");
  const next = user(
    id(signupRole),
    signupRole,
    req.body.name,
    req.body.phone,
    req.body.email,
    hashed,
    extras,
  );
  if (next.role === "provider") {
    const provider = blankProvider(
      next.id,
      `${next.name}'s Healthcare Storefront`,
    );
    providers.unshift(provider);
    next.providerId = provider.id;
  }
  users.push(next);
  const tokens = tokenFor(next);
  ok(
    res,
    {
      ...tokens,
      user: publicUser(next),
      dashboardPath: dashboardPathFor(next),
    },
    "Account created.",
    201,
  );
});

// ── POST /auth/refresh ──────────────────────────────────────────────────
router.post("/auth/refresh", async (req, res) => {
  const refresh = String(
    req.body.refreshToken || req.headers["x-refresh-token"] || "",
  ).trim();
  if (!refresh)
    return res
      .status(400)
      .json({ success: false, message: "Refresh token required." });
  const decoded = verifyRefreshToken(refresh);
  if (!decoded?.sub)
    return res
      .status(401)
      .json({ success: false, message: "Refresh token invalid or expired." });
  const found = users.find((item) => item.id === decoded.sub);
  if (!found)
    return res
      .status(401)
      .json({ success: false, message: "Account not found." });

  // 🔒 Account suspension checks.
  if (found.role === "provider" && found.providerId) {
    const p = providers.find((pr) => pr.id === found.providerId);
    if (p && ["suspended", "deleted"].includes(p.status)) {
      return res.status(403).json({ success: false, message: "Your provider account has been suspended or deleted. Contact support." });
    }
  }
  if (found.role === "corporate" && found.companyId) {
    const c = corporateCompanies.find((co) => co.id === found.companyId);
    if (c && ["suspended", "deleted", "expired"].includes(c.status)) {
      return res.status(403).json({ success: false, message: "Your corporate account has been suspended. Contact support." });
    }
  }
  const tokens = tokenFor(found);
  ok(
    res,
    {
      ...tokens,
      user: publicUser(found),
      dashboardPath: dashboardPathFor(found),
    },
    "Tokens refreshed.",
  );
});

// ── POST /auth/change-password ──────────────────────────────────────────
// Force-reset target. A provisioned account has mustChangePassword=true
// (surfaced on login + /auth/me); the SPA routes the user here. Verifies the
// current password, sets a fresh bcrypt hash, and clears the flag.
router.post(
  "/auth/change-password",
  auth,
  [
    body("currentPassword").isString().isLength({ min: 1 }),
    body("newPassword")
      .isString()
      .isLength({ min: 8, max: 256 })
      .withMessage("New password must be at least 8 characters."),
  ],
  validate,
  async (req, res) => {
    const okCurrent = await verifyPassword(
      req.body.currentPassword,
      req.user.password,
    );
    if (!okCurrent)
      return res
        .status(401)
        .json({ success: false, message: "Current password is incorrect." });
    if (req.body.newPassword === req.body.currentPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from the current one.",
      });
    }
    req.user.password = await hashPassword(req.body.newPassword);
    req.user.mustChangePassword = false;
    await persistItem("users", req.user);
    recordAudit({
      actorId: req.user.id,
      action: "auth.change_password",
      entity: "user",
      entityId: req.user.id,
    });
    ok(
      res,
      { user: publicUser(req.user), dashboardPath: dashboardPathFor(req.user) },
      "Password updated.",
    );
  },
);

// ── POST /admin/users ───────────────────────────────────────────────────
// Privileged provisioning (Super Admin / HR per the locked role model — Super
// Admin creates Company/provider accounts, HR creates employee accounts). Mints
// a one-time temporary password + mustChangePassword=true and delivers the
// credential (Email channel → console in dev). Role is clamped to non-privileged
// values — an admin account can NEVER be created here.
const PROVISION_ROLES = ["patient", "provider"];
router.post(
  "/admin/users",
  auth,
  role("admin"),
  [
    body("email").isEmail().toLowerCase(),
    body("name").isString().trim().isLength({ min: 2, max: 100 }),
    body("role").optional().isIn(PROVISION_ROLES),
    body("phone").optional().isString().isLength({ max: 20 }),
    body("providerType").optional().isIn(PROVIDER_TYPES),
  ],
  validate,
  async (req, res) => {
    const email = String(req.body.email || "").toLowerCase();
    if (users.some((item) => (item.email || "").toLowerCase() === email)) {
      return res.status(409).json({
        success: false,
        message: "An account already exists with this email.",
      });
    }
    const provisionRole = PROVISION_ROLES.includes(req.body.role)
      ? req.body.role
      : "patient";
    const tempPassword = `Hosp-${randomBytes(12).toString("hex")}`; // ~96 bits entropy
    let hashed;
    try {
      hashed = await hashPassword(tempPassword);
    } catch {
      return res.status(500).json({
        success: false,
        message: "Could not secure the temporary password.",
      });
    }
    const next = user(
      id(provisionRole),
      provisionRole,
      req.body.name,
      req.body.phone || "",
      req.body.email,
      hashed,
      { family: [], mustChangePassword: true },
    );
    if (next.role === "provider") {
      const provider = blankProvider(
        next.id,
        `${next.name}'s Healthcare Storefront`,
        req.body.providerType,
      );
      providers.unshift(provider);
      next.providerId = provider.id;
    }
    users.push(next);
    recordAudit({
      actorId: req.user.id,
      action: "user.provision",
      entity: "user",
      entityId: next.id,
      meta: { role: next.role },
    });
    // Deliver the one-time temp password BOTH ways: email it to the user AND
    // return it to the provisioning admin so they can share it securely when
    // email isn't configured or doesn't arrive. We await the email so we can
    // report whether it actually sent.
    // SECURITY: the password is only ever exposed to the privileged admin who
    // created the account (this route is admin-only), and the user is still
    // forced to reset it on first sign-in (mustChangePassword).
    let emailed = false;
    try {
      const r = await dispatchNotification({
        user: { name: next.name, email: next.email, phone: next.phone },
        channel: "Email",
        title: "Your Hospitra account is ready",
        message: `An account was created for you. Sign in with this temporary password and you'll be prompted to set your own: ${tempPassword}`,
      });
      emailed = Boolean(r?.ok);
    } catch {
      emailed = false;
    }
    ok(
      res,
      { user: publicUser(next), temporaryPassword: tempPassword, emailed },
      emailed
        ? "Account provisioned. The temporary password was emailed to the user — a copy is shown below to share securely."
        : "Account provisioned. Email isn't configured, so share this temporary password with the user securely.",
      201,
    );
  },
);

// ── PATCH /admin/users/:id ──────────────────────────────────────────────
// Admin edits a user's display fields. STRICT allowlist — name + phone only.
// Email is the account identity (immutable here); role + password are NEVER
// editable through this path (a role change would orphan a provider storefront,
// and password resets go through the dedicated reset flow). We never spread
// req.body — only the allowlisted keys are copied.
router.patch(
  "/admin/users/:id",
  auth,
  role("admin"),
  [
    body("name").optional().isString().trim().isLength({ min: 2, max: 100 }),
    body("phone").optional().isString().trim().isLength({ max: 20 }),
  ],
  validate,
  async (req, res) => {
    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      return res
        .status(404)
        .json({ success: false, message: "User not found." });
    }
    const ALLOWED = ["name", "phone"];
    const changed = [];
    for (const key of ALLOWED) {
      if (
        req.body[key] !== undefined &&
        String(req.body[key]) !== String(target[key] ?? "")
      ) {
        target[key] = req.body[key];
        changed.push(key);
      }
    }
    if (!changed.length)
      return ok(res, { user: publicUser(target) }, "No changes.");
    await persistItem("users", target);
    recordAudit({
      actorId: req.user.id,
      action: "user.update",
      entity: "user",
      entityId: target.id,
      meta: { fields: changed },
    });
    ok(res, { user: publicUser(target) }, "User updated.");
  },
);

// ── POST /admin/users/:id/reset-password ────────────────────────────────
// The EXISTING password can never be shown — it's bcrypt-hashed (one-way), and
// we deliberately don't store plaintext. So "let the admin see the password" is
// implemented as a reset: mint a NEW one-time temp password, force a change on
// next login, email it to the user, AND return it to the admin to share.
router.post(
  "/admin/users/:id/reset-password",
  auth,
  role("admin"),
  async (req, res) => {
    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      return res
        .status(404)
        .json({ success: false, message: "User not found." });
    }
    const tempPassword = `Hosp-${randomBytes(12).toString("hex")}`; // ~96 bits
    let hashed;
    try {
      hashed = await hashPassword(tempPassword);
    } catch {
      return res.status(500).json({
        success: false,
        message: "Could not secure the temporary password.",
      });
    }
    target.password = hashed;
    target.mustChangePassword = true;
    await persistItem("users", target);
    recordAudit({
      actorId: req.user.id,
      action: "user.password_reset",
      entity: "user",
      entityId: target.id,
    });
    let emailed = false;
    try {
      const r = await dispatchNotification({
        user: { name: target.name, email: target.email, phone: target.phone },
        channel: "Email",
        title: "Your Hospitra password was reset",
        message: `An administrator reset your password. Sign in with this temporary password and you'll be prompted to set your own: ${tempPassword}`,
      });
      emailed = Boolean(r?.ok);
    } catch {
      emailed = false;
    }
    ok(
      res,
      { user: publicUser(target), temporaryPassword: tempPassword, emailed },
      emailed
        ? "Password reset. The temporary password was emailed — a copy is shown below to share securely."
        : "Password reset. Email isn't configured, so share this temporary password with the user securely.",
    );
  },
);

// ── POST /admin/companies ───────────────────────────────────────────────
// Create a corporate company + its HR account in one step (Flow C). The
// company's coupon code + discount schema are set here; the HR user is
// provisioned exactly like any other account (temp password emailed AND
// returned to the admin). HR then onboards employees from their dashboard.
router.post(
  "/admin/companies",
  auth,
  role("admin"),
  [
    body("name").isString().trim().isLength({ min: 2, max: 120 }),
    body("code").isString().trim().isLength({ min: 3, max: 32 }).matches(/^[A-Za-z0-9]+$/).withMessage("Code must be alphanumeric."),
    body("discountPercent").isInt({ min: 0, max: 100 }),
    body("hrName").isString().trim().isLength({ min: 2, max: 100 }),
    body("hrEmail").isEmail().toLowerCase(),
  ],
  validate,
  async (req, res) => {
    const code = String(req.body.code).toUpperCase();
    if (corporateCompanies.some((c) => (c.code || "").toUpperCase() === code)) {
      return res.status(409).json({ success: false, message: "A company already exists with this code." });
    }
    const hrEmail = String(req.body.hrEmail).toLowerCase();
    if (users.some((u) => (u.email || "").toLowerCase() === hrEmail)) {
      return res.status(409).json({ success: false, message: "An account already exists with this email." });
    }
    const company = {
      id: id("corp"),
      name: req.body.name,
      code,
      discountPercent: Number(req.body.discountPercent),
      plan: null,
      employees: [],
      createdAt: now(),
    };
    corporateCompanies.unshift(company);
    const tempPassword = `Hosp-${randomBytes(12).toString("hex")}`;
    let hashed;
    try {
      hashed = await hashPassword(tempPassword);
    } catch {
      return res.status(500).json({ success: false, message: "Could not secure the temporary password." });
    }
    const hr = user(id("corporate"), "corporate", req.body.hrName, "", req.body.hrEmail, hashed, {
      companyId: company.id,
      mustChangePassword: true,
    });
    users.push(hr);
    recordAudit({ actorId: req.user.id, action: "company.create", entity: "company", entityId: company.id, meta: { code } });
    let emailed = false;
    try {
      const r = await dispatchNotification({
        user: { name: hr.name, email: hr.email, phone: hr.phone },
        channel: "Email",
        title: "Your Hospitra corporate workspace is ready",
        message: `A corporate HR account was created for ${company.name}. Sign in with this temporary password and you'll be prompted to set your own: ${tempPassword}`,
      });
      emailed = Boolean(r?.ok);
    } catch {
      emailed = false;
    }
    ok(
      res,
      { company, hr: publicUser(hr), temporaryPassword: tempPassword, emailed },
      emailed
        ? "Company + HR account created. The temporary password was emailed to HR — a copy is shown below to share securely."
        : "Company + HR account created. Email isn't configured, so share this temporary password with HR securely.",
      201,
    );
  },
);

// ── GET /admin/companies ────────────────────────────────────────────────
router.get("/admin/companies", auth, role("admin"), (req, res) => {
  ok(res, corporateCompanies.map((c) => ({
    id: c.id,
    name: c.name,
    code: c.code,
    discountPercent: c.discountPercent,
    discountType: c.discountType || 'percent',
    discountValue: c.discountValue || c.discountPercent || 0,
    plan: c.plan || null,
    status: c.status || 'active',
    employeeCount: (c.employees || []).length,
    gstNumber: c.gstNumber || null,
    cinNumber: c.cinNumber || null,
    industry: c.industry || null,
    address: c.address || null,
    city: c.city || null,
    state: c.state || null,
    pinCode: c.pinCode || null,
    website: c.website || null,
    hrName: c.hrName || null,
    hrEmail: c.hrEmail || null,
    hrPhone: c.hrPhone || null,
    adminName: c.adminName || null,
    adminEmail: c.adminEmail || null,
    adminPhone: c.adminPhone || null,
    agreementStart: c.agreementStart || null,
    agreementEnd: c.agreementEnd || null,
    couponValidity: c.couponValidity || null,
    usageLimit: c.usageLimit || null,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt || null,
  })));
});

// ── GET /admin/companies/:id ─────────────────────────────────────────────
router.get("/admin/companies/:id", auth, role("admin"), (req, res) => {
  const c = corporateCompanies.find((co) => co.id === req.params.id);
  if (!c) return res.status(404).json({ success: false, message: 'Company not found.' });
  ok(res, { ...c, employeeCount: (c.employees || []).length });
});

// ── PATCH /admin/companies/:id ───────────────────────────────────────────
router.patch("/admin/companies/:id", auth, role("admin"), (req, res) => {
  const c = corporateCompanies.find((co) => co.id === req.params.id);
  if (!c) return res.status(404).json({ success: false, message: 'Company not found.' });
  const ALLOWED = ['name','gstNumber','cinNumber','industry','address','city','state','pinCode','website',
    'hrName','hrEmail','hrPhone','adminName','adminEmail','adminPhone','agreementStart','agreementEnd',
    'discountType','discountValue','discountPercent','code','couponValidity','usageLimit'];
  for (const key of ALLOWED) {
    if (req.body[key] !== undefined) c[key] = req.body[key];
  }
  c.updatedAt = now();
  persistItem('corporateCompanies', c);
  recordAudit({ actorId: req.user.id, action: 'company.update', entity: 'corporateCompany', entityId: c.id });
  ok(res, c, 'Company updated.');
});

// ── PATCH /admin/companies/:id/status ────────────────────────────────────
router.patch("/admin/companies/:id/status", auth, role("admin"), (req, res) => {
  const c = corporateCompanies.find((co) => co.id === req.params.id);
  if (!c) return res.status(404).json({ success: false, message: 'Company not found.' });
  const allowed = ['active', 'suspended', 'expired', 'deleted'];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ success: false, message: 'Invalid status.' });
  c.status = req.body.status;
  c.updatedAt = now();
  persistItem('corporateCompanies', c);
  recordAudit({ actorId: req.user.id, action: `company.status.${req.body.status}`, entity: 'corporateCompany', entityId: c.id });
  ok(res, c, `Company ${req.body.status}.`);
});

// ── DELETE /admin/companies/:id ──────────────────────────────────────────
router.delete("/admin/companies/:id", auth, role("admin"), (req, res) => {
  const c = corporateCompanies.find((co) => co.id === req.params.id);
  if (!c) return res.status(404).json({ success: false, message: 'Company not found.' });
  c.status = 'deleted';
  c.updatedAt = now();
  persistItem('corporateCompanies', c);
  recordAudit({ actorId: req.user.id, action: 'company.delete', entity: 'corporateCompany', entityId: c.id });
  ok(res, { id: c.id }, 'Company deleted.');
});

// ── GET /admin/audit-log ────────────────────────────────────────────────
// Admin-only view of the PHI/auth audit trail (DPDP §8). Paginated + capped.
router.get("/admin/audit-log", auth, role("admin"), (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const offset = Math.max(0, Number(req.query.offset) || 0);
  ok(res, {
    total: auditLog.length,
    items: auditLog.slice(offset, offset + limit),
  });
});

// ── POST /provider/doctors/:doctorId/invite ─────────────────────────────
// A provider mints a login account for one of THEIR doctors: a `doctor`-role
// user linked to the provider + the doctor entry, with a one-time temp password
// emailed AND returned to the provider to hand over. Re-inviting an existing
// doctor account just resets its password. Role is clamped to `doctor`.
router.post(
  "/provider/doctors/:doctorId/invite",
  auth,
  role("provider", "admin"),
  async (req, res) => {
    const provider =
      req.user.role === "admin"
        ? providers.find((p) => (p.doctors || []).some((d) => d.id === req.params.doctorId))
        : providers.find((p) => p.id === req.user.providerId);
    if (!provider) return res.status(404).json({ success: false, message: "Provider not found." });
    const doctor = (provider.doctors || []).find((d) => d.id === req.params.doctorId);
    if (!doctor) return res.status(404).json({ success: false, message: "Doctor not found." });
    const email = String(doctor.email || "").toLowerCase();
    if (!email) {
      return res.status(400).json({ success: false, message: "Add an email to this doctor before inviting them." });
    }
    let docUser = doctor.userId
      ? users.find((u) => u.id === doctor.userId)
      : users.find((u) => (u.email || "").toLowerCase() === email && u.role === "doctor");
    if (!docUser && users.some((u) => (u.email || "").toLowerCase() === email)) {
      return res.status(409).json({ success: false, message: "An account already exists with this email." });
    }
    const tempPassword = `Hosp-${randomBytes(12).toString("hex")}`;
    let hashed;
    try {
      hashed = await hashPassword(tempPassword);
    } catch {
      return res.status(500).json({ success: false, message: "Could not secure the temporary password." });
    }
    if (docUser) {
      docUser.password = hashed;
      docUser.mustChangePassword = true;
      docUser.providerId = provider.id;
      docUser.doctorId = doctor.id;
      await persistItem("users", docUser);
    } else {
      docUser = user(id("doctor"), "doctor", doctor.name, "", email, hashed, {
        providerId: provider.id,
        doctorId: doctor.id,
        mustChangePassword: true,
      });
      users.push(docUser);
    }
    doctor.userId = docUser.id;
    await persistItem("providers", provider);
    recordAudit({ actorId: req.user.id, action: "doctor.invite", entity: "user", entityId: docUser.id, meta: { providerId: provider.id, doctorId: doctor.id } });
    let emailed = false;
    try {
      const r = await dispatchNotification({
        user: { name: doctor.name, email, phone: "" },
        channel: "Email",
        title: "Your Hospitra doctor login is ready",
        message: `${provider.name} created a Hospitra login for you. Sign in with this temporary password and you'll be prompted to set your own: ${tempPassword}`,
      });
      emailed = Boolean(r?.ok);
    } catch {
      emailed = false;
    }
    ok(
      res,
      { user: publicUser(docUser), temporaryPassword: tempPassword, emailed },
      emailed
        ? "Doctor invited. The temporary password was emailed — a copy is shown below to share securely."
        : "Doctor invited. Email isn't configured, so share this temporary password with them securely.",
    );
  },
);

// ── GET /auth/me, POST /auth/logout ─────────────────────────────────────
router.get("/auth/me", auth, (req, res) =>
  ok(res, {
    user: publicUser(req.user),
    dashboardPath: dashboardPathFor(req.user),
  }),
);
router.post("/auth/logout", auth, (req, res) => ok(res, null, "Logged out."));

export default router;
