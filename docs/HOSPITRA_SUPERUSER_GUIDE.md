# Hospitra — Superuser & Operations Guide

*A non-technical guide to who uses Hospitra, how accounts are created, and how every flow works end to end.*

**Audience:** the company / Superuser who owns the platform and sells it to healthcare providers.
**Last updated:** 7 June 2026 · **Status:** Production

---

## 1. What Hospitra is

Hospitra is a **healthcare marketplace** — the "Find The Right Care" platform. It connects four worlds in one place:

- **Patients** who need care (a doctor consult, a lab test, a surgery, an ambulance, a health checkup).
- **Providers** who deliver care — hospitals, clinics, and diagnostic centres — each with their own storefront.
- **Doctors** who practise under those providers and earn a share of what they bring in.
- **Corporates** who buy health programs for their employees.

The company (you, the Superuser) sits above all of them as the **operator** of the marketplace: you onboard and verify providers, create corporate accounts, set the universal health-package catalogue, and earn a commission on every booking.

Think of it like a "Zomato/Amazon for healthcare": providers list what they offer, patients discover and book it, money flows through the platform, and you take a cut.

---

## 2. The big picture (how the money and people connect)

```
                          ┌─────────────────────────────┐
                          │     SUPERUSER (Company)      │
                          │  Operates the whole platform │
                          └──────────────┬──────────────┘
                                         │ creates / verifies / oversees
            ┌────────────────────────────┼────────────────────────────┐
            ▼                            ▼                             ▼
     ┌─────────────┐            ┌─────────────────┐           ┌─────────────────┐
     │  PROVIDERS  │            │   CORPORATES    │           │    PATIENTS     │
     │ Hospitals / │            │  (HR accounts)  │           │  (self sign-up) │
     │ Clinics /   │            └────────┬────────┘           └────────┬────────┘
     │ Diagnostics │                     │ adds                        │ books
     └──────┬──────┘                     ▼                             │
            │ employs              ┌─────────────┐                     │
            ▼                      │  EMPLOYEES  │─────────────────────┘
     ┌─────────────┐              │ (patients   │   book care, pay, get reports
     │   DOCTORS   │              │ with a perk)│
     │ (invited by │              └─────────────┘
     │  provider)  │
     └─────────────┘
```

**Money flow:** Patient pays → Hospitra records the booking → the provider is paid out on a settlement cycle **minus the platform commission** → if a doctor is attached, the provider pays that doctor their **agreed revenue share**.

---

## 3. The six user types at a glance

| Role | Who they are | How they get an account | Where they land after login |
|------|--------------|--------------------------|------------------------------|
| **Superuser / Admin** | The company that owns and runs Hospitra | Created once during setup (cannot be self-registered or recreated) | **Admin console** |
| **Provider** | A hospital, clinic, or diagnostic centre | Self sign-up **or** created by the Admin → then verified (KYC) | **Provider console** |
| **Doctor** | A practitioner working under a provider | Added and **invited by their provider** (never self sign-up) | **Doctor console** |
| **Corporate (HR)** | The HR/admin of a company buying health programs | **Created by the Admin** | **Corporate console** |
| **Corporate Employee** | A staff member of a corporate client | Self sign-up using their **company code** | Patient dashboard (with corporate perks) |
| **Patient** | A member of the public seeking care | Self sign-up (free) | Patient dashboard |

> **Key rule:** Only the **Superuser** account is created at setup. Everyone else is either self-registered (patients, employees, providers) or provisioned by someone above them (doctors by providers; corporates by the admin). No one can make themselves an admin.

---

## 4. How accounts are created (who can create whom)

```
SUPERUSER ──can create──▶ Providers, Corporate (HR) accounts, and any user
PROVIDER  ──can create──▶ Doctors (and invite them to log in)
CORPORATE ──can add────▶ Employees to its roster (employees then self-register)
PATIENT / PROVIDER / EMPLOYEE ──self-register──▶ themselves
```

### The "temporary password" model (important for handovers)

When the **Superuser creates a provider or corporate**, or when a **provider invites a doctor**, the system does NOT ask you to invent a password. Instead it:

1. **Generates a one-time temporary password** automatically.
2. **Shows it to you on screen** (in an amber banner) so you can read it out or copy it — *the Superuser can always see the temporary password.*
3. **Emails it** to the new user as well (if email is configured).
4. Forces the user to **set their own password on first login** before they can do anything else.

This means you can create an account and immediately tell the provider/doctor their login, without ever knowing or storing their permanent password.

### Resetting a forgotten password

There is no self-service "Forgot password" link today. Instead, an **Admin resets it**: open the user in the **Users** panel and choose **Reset password**. The system generates a **new one-time temporary password**, emails it to the user, and shows it to the admin to share. The user is then forced to set their own password on next login. (An existing password can never be displayed — passwords are stored one-way, so "show the password" always means "reset to a fresh temporary one".)

---

## 5. The roles in detail

### 5.1 Superuser / Admin (you)

The single most powerful account. There is **exactly one** at setup, and it cannot be duplicated or self-created — this is deliberate, so the platform can never be hijacked into creating a second admin.

**What the Admin console lets you do:**

- **See everything** — all providers, all bookings, all corporates, all patients, platform-wide.
- **Create & edit users** — add providers (choosing their type: clinic / hospital / diagnostic), edit existing users, and reset anyone's login.
- **Create corporate clients** — set up a company + its HR account in one step (see §6.4).
- **Verify providers (KYC)** — review submitted documents and approve or reject providers before they can take bookings.
- **Manage the universal package catalogue** — define the standard health packages that corporates are allowed to buy (see §6.5).
- **Oversee money** — view bookings, payments, and provider settlements.
- **Control features** — turn platform features on/off via feature flags (e.g. enabling per-doctor booking) without a code change.

### 5.2 Provider (hospital / clinic / diagnostic centre)

A business that delivers care and runs its own storefront on Hospitra.

**Three provider types:**
- **Clinic** — smaller practices; offers consultations.
- **Hospital** — full facilities; consultations, surgery, diagnostics, emergency, beds.
- **Diagnostic centre** — labs and imaging; booked **as a unit** (diagnostic centres do not list individual doctors).

**What a provider manages from the Provider console:**
- **Services & pricing** — the list of things they offer, each with a **Category** (what kind of care) and a **Type** (the facility/modality delivering it). These two are now paired so only sensible combinations are possible.
- **Packages** — bundles of their own services at a bundle price (e.g. "Annual Wellness Bundle"), optionally mapped to a universal package so corporates can buy it.
- **Doctors** — their roster of practitioners, each with a specialty, consult fee, and a **revenue-share %** the provider sets.
- **Availability & beds** — bookable time slots and (for hospitals) bed availability.
- **Verification (KYC)** — uploading documents to get verified.
- **Bookings** — incoming patient bookings to confirm/complete.
- **Reports** — uploading results/reports for completed bookings.
- **Settlements** — what they're owed after commission.
- **Plans & promotion** — upgrading their subscription tier and buying promotional placement.

**The service Category → Type pairing:**

| Category (what it is) | Allowed Type (where/how it's delivered) |
|---|---|
| Consultation | Clinic, Hospital |
| Diagnostics | Diagnostic, Hospital |
| Surgery | Hospital |
| Health packages | Clinic, Diagnostic, Hospital |
| Emergency | Ambulance, Hospital |

### 5.3 Doctor

A practitioner who works under a provider. Doctors **never sign up themselves** — the provider adds them to its roster and sends an invite.

**What a doctor sees in the Doctor console:**
- **Their profile** — specialty, experience, consult fee, registration number, bio (they can edit these).
- **Their bookings** — appointments booked under their name.
- **Their earnings** — their revenue share. The doctor sees the **percentage** (set by the provider) and the **running total** earned across confirmed/completed bookings.

> A doctor can **never change their own revenue-share %** — only the provider sets it. A doctor also can only see their own data, never another provider's.

### 5.4 Corporate (HR)

The HR/admin of a company that buys health programs for staff. **Created by the Admin** (you), not self-registered.

**What the HR manages in the Corporate console:**
- **Employee roster** — adding employees who are then entitled to the corporate program.
- **Company program** — the universal packages employees can book and the **corporate discount** that applies.
- **Reports & analytics** — bookings and wellness activity across their employees.

### 5.5 Corporate Employee

A staff member of a corporate client. They **self-register like a normal patient, but enter their company code** during sign-up, which stamps their account with the corporate benefit.

**What's different from a normal patient:**
- They get the **company's discount** automatically.
- They are **restricted** to booking only the **universal-eligible health packages** that are part of their corporate program. They **cannot** book individual one-off services or non-program packages (the system blocks this with a clear message).

### 5.6 Patient

A member of the public. Free self sign-up. The core consumer of the marketplace.

**What a patient can do:**
- **Search & discover** care by location, specialty, service type, price, and rating.
- **Book** a service, a package, or an emergency/ambulance request.
- **Pay** online or choose pay-at-facility, and apply coupons.
- **Manage bookings** — view or cancel.
- **View reports** uploaded by the provider after a visit.
- **Message** the provider, add **family members**, and leave **reviews**.

---

## 6. Core flows, end to end

### 6.1 Provider onboarding — from sign-up to "open for business"

```
Sign up (or Admin creates) ──▶ Build storefront ──▶ Submit KYC documents
        ──▶ ADMIN reviews & verifies ──▶ Storefront goes LIVE ──▶ Takes bookings
```

1. A provider self-registers (or you create them from the Admin console and hand over the temporary password).
2. They fill in their storefront: services, prices, packages, doctors, availability.
3. They upload **verification documents** (registration, licences) under Verification (KYC).
4. **You (Admin) review and approve.** Verified providers are marked with a verified badge, and only a verified provider's doctors appear in the public **doctor directory**.
5. Once verified, the storefront is live and bookings can flow in.

### 6.2 Patient booking & payment

```
Search ──▶ Pick provider/service or package ──▶ Choose date & slot
   ──▶ Apply coupon (optional) ──▶ Confirm & pay ──▶ Booking created (Pending)
   ──▶ Provider confirms ──▶ Visit happens ──▶ Marked Completed ──▶ Report uploaded
```

- A booking targets **either a single service or a package**.
- **Booking lifecycle:** *Pending → Confirmed → Completed* (or *Cancelled*).
- **Payment:** online (e.g. UPI) marks it paid; pay-at-facility is also supported. Only money actually collected is settled to the provider.

### 6.3 Doctor onboarding & revenue share

```
Provider adds doctor (sets revenue-share %) ──▶ Provider clicks "Invite"
   ──▶ System emails + shows a temporary password
   ──▶ Doctor logs in ──▶ forced to set a new password ──▶ Doctor console
   ──▶ Doctor sees bookings + earnings (= booking amount × share %)
```

- The provider decides each doctor's **revenue-share percentage** — the slice of the booking value the doctor earns.
- A doctor's **earnings** are the sum of *(booking amount × their share %)* across their confirmed/completed bookings.
- This is the **provider↔doctor** split. It is separate from the **platform commission** Hospitra charges the provider (see §6.5).

### 6.4 Corporate program — company to employee to booking

```
ADMIN creates company (name, code, discount %) + HR account
   ──▶ HR logs in (temp password → reset) ──▶ HR adds employees to roster
   ──▶ Employee self-registers WITH the company code
   ──▶ Employee books a UNIVERSAL-ELIGIBLE package ──▶ company discount applied
   ──▶ (Individual services / non-program packages are blocked for employees)
```

1. **You create the company** in one step: its name, a unique **company code**, the **discount %**, and the HR contact. The HR account and its temporary password are created automatically.
2. The HR logs in, resets their password, and **adds employees** to the roster.
3. Each employee **self-registers using the company code**, which links them to the program.
4. Employees can then book the **universal-eligible packages** in their program, with the company discount automatically applied. They are blocked from booking anything outside the program.

### 6.5 Money — pricing, discounts, commission, settlements

**Discounts / coupons:**
- `HOSPITRA10` — a 10% platform-wide promotional coupon.
- **Company codes** — corporate-specific discount (commonly 30%), applied to corporate employees' eligible bookings.

**Platform commission (how Hospitra earns):**
- Hospitra takes a commission on each settled booking. Plans are offered at these commission rates:

| Provider plan | Monthly price | Commission per booking |
|---|---|---|
| Basic Storefront | ₹999 | 12% |
| Pro Storefront | ₹2,499 | 8% |
| Enterprise | ₹7,999 | 5% |

| Corporate plan | Monthly price | Commission |
|---|---|---|
| Corporate Starter | ₹4,999 | 0% |
| Corporate Growth | ₹14,999 | 0% |
| Corporate Scale | ₹39,999 | 0% |

**Settlements (what the provider receives):**
- The provider's settlement = **money collected − platform commission − applicable TDS/GST**.
- Settlements run on a **T+3 business-day** cycle.
- Only bookings where money was actually collected are settleable.
- *Operational note:* the settlement statement currently applies a **flat 8%** platform commission to all providers; aligning it to each provider's plan rate (above) is a planned change.

**Two different "cuts" — don't confuse them:**
- **Platform commission** = Hospitra's cut from the *provider* (the marketplace fee).
- **Doctor revenue share** = the *provider's* internal split with *its own doctor*. Hospitra does not take this; it's the provider's payroll arrangement, surfaced for transparency on both dashboards.

---

## 7. Verification & trust (KYC)

Verification is your quality gate before a provider is trusted on the platform:

- Providers submit documents (registrations, licences) through their console.
- **You (Admin) approve or reject** each provider.
- Only a **verified** provider's doctors are listed in the public **doctor directory** — an unverified provider's doctors are not surfaced.
- Diagnostic centres are listed and booked as a unit (their individual doctors are not surfaced).

*Operational note:* verified status is recorded on each provider and shown as a badge, but provider **search** does not yet hide unverified providers — enforcing that filter is a planned change.

---

## 8. Monetization summary

You earn from three levers:

1. **Subscriptions** — recurring monthly fees from providers (Basic/Pro/Enterprise) and corporates (Starter/Growth/Scale).
2. **Commission** — a percentage of every settled booking. Plans are offered with lower commission on higher tiers (the upsell incentive); see the operational note in §6.5 on current settlement behaviour.
3. **Promotions / ads** — providers can pay for featured placement and promotional tiles to stand out in search.

---

## 9. Security & compliance (in plain terms)

This is a healthcare app handling personal and medical information, so it is built to Indian **DPDP** (Digital Personal Data Protection) expectations:

- **One locked admin.** The platform owner account is the only privileged account at setup and cannot be cloned or self-assigned by anyone signing up.
- **Strict access boundaries.** Each provider, doctor, and patient can only see their own data — never anyone else's. (For example, a doctor can't read another provider's bookings, and a provider can't edit another provider's services.)
- **No "back doors".** There are no demo logins, no test bypasses, and no hard-coded sample data in production — every record is real and created through proper onboarding.
- **Consent & data rights.** Patients are shown a consent banner, and the platform supports data-export and data-erasure requests (DPDP data-subject rights).
- **Verification gate.** Providers are reviewed and approved before their doctors are listed in the public directory.
- **Audit trail.** Sensitive actions (logins, privileged changes, medical-data access) are recorded for accountability.

---

## 10. Glossary

| Term | Meaning |
|---|---|
| **Superuser / Admin** | The company account that operates the whole platform. |
| **Provider** | A hospital, clinic, or diagnostic centre with a storefront. |
| **Storefront** | A provider's public page — its services, packages, doctors, and prices. |
| **KYC / Verification** | The document check that approves a provider before they go live. |
| **Service** | A single bookable item (e.g. a cardiology consult, an MRI). |
| **Package** | A bundle of services sold at one price. |
| **Universal package** | A standard package defined by the Admin that corporates are allowed to buy. |
| **Revenue share** | The % of a booking a provider pays its own doctor. |
| **Commission** | The % of a booking Hospitra charges the provider. |
| **Settlement** | The payout to a provider after commission and taxes, on a T+3 cycle. |
| **Company code** | The code an employee uses at sign-up to join their corporate program. |
| **Temporary password** | A one-time login created for provisioned accounts; must be changed on first login. |
| **Booking lifecycle** | Pending → Confirmed → Completed (or Cancelled). |

---

## 11. Quick FAQ

**Who can create new providers?** You (the Superuser) — or a provider can self-register and then be verified by you.

**Can a provider create their own doctors?** Yes. Providers add doctors and invite them; the doctor gets a temporary password and sets their own on first login.

**How does a corporate employee get the discount?** They self-register with their company code; the discount and program restrictions apply automatically.

**Can an employee book any doctor or test?** No — corporate employees can only book the universal-eligible packages in their company's program.

**Where do I see the temporary password for an account I created?** It's shown on screen in an amber banner right after creation (and emailed to the user).

**What if someone forgets their password?** An admin resets it from the Users panel — this mints a new temporary password (emailed to the user and shown to the admin to share), and the user sets a new password on first login. A self-service "Forgot password" flow is planned.

**How does Hospitra make money?** Provider/corporate subscriptions + a commission on every settled booking + paid promotions.

**What's the difference between commission and revenue share?** Commission is Hospitra's cut from the provider. Revenue share is the provider's internal split with its own doctor — Hospitra doesn't take that.

---

*This guide describes how the platform behaves for each role. For technical/deployment details (servers, environment, database), see the separate `OPS_RUNBOOK.md` and `DEPLOY.md`.*
