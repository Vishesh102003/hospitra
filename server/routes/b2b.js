// Corporate B2B sales pipeline (PRD §3):
//   request → analysis → quotation → accept/reject → agreement → sign →
//   scheduled services → live → completed.
// Each transition appends to `pipeline.timeline` for an audit trail. Status
// transitions are enforced — e.g. you can't sign before the quotation is accepted.
import _express from 'express';
const { Router } = _express;
import { validate } from '../middleware/validate.js';
import { auth, role, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { dispatch as dispatchNotification } from '../utils/notify.js';
import { b2bPipelines, providers, users, corporateCompanies } from '../state/index.js';
import { id, now, pipelineNumber } from '../helpers/ids.js';
import { GST_RATE } from '../helpers/constants.js';
import { addNotification } from '../helpers/notifications.js';
import { paginate } from '../helpers/paginate.js';
import {
  b2bRequestSchema, b2bAnalysisSchema, b2bQuotationSchema,
  b2bAcceptSchema, b2bRejectSchema, b2bAgreementSchema,
  b2bSignSchema, b2bScheduleSchema, b2bScheduleUpdateSchema,
} from '../schemas/corporate/index.js';

const router = Router();

function appendTimeline(pipeline, actor, label, note) {
  const next = [...(pipeline.timeline || []), { at: now(), actor, label, note: note || '' }];
  // Cap the per-pipeline event timeline so a long-lived pipeline can't grow
  // unbounded (memory). 500 events is far beyond any real B2B lifecycle.
  pipeline.timeline = next.length > 500 ? next.slice(next.length - 500) : next;
  pipeline.updatedAt = now();
}

// Ownership gate for the corporate-facing pipeline actions (accept / reject /
// sign). Admins bypass. A corporate user may only act on a pipeline that is
// linked to their company (by companyId, by the requesting email, or by an
// exact company-name match). Without this, any authenticated corporate
// account could reject another company's quotation or — far worse —
// e-sign another company's binding services agreement (IDOR / broken
// object-level authZ).
function ownsPipeline(req, pipeline) {
  if (req.user.role === 'admin') return true;
  const company = corporateCompanies.find((c) => c.id === req.user.companyId);
  return pipeline.companyId === req.user.companyId
    || (pipeline.requestedBy?.email || '').toLowerCase() === (req.user.email || '').toLowerCase()
    || Boolean(company?.name && company.name === pipeline.companyName);
}

// 1️⃣ Corporate submits a B2B service request (public — pre-signup OK).
router.post('/corporate/b2b/requests', b2bRequestSchema, validate, async (req, res) => {
  const pipeline = {
    id: id('b2b'),
    pipelineNumber: pipelineNumber(),
    companyId: null,
    requestedBy: { name: req.body.contactName, email: req.body.email, phone: req.body.phone },
    companyName: req.body.companyName,
    employees: req.body.employees,
    locations: Array.isArray(req.body.locations) ? req.body.locations.slice(0, 50) : [],
    serviceTypes: req.body.serviceTypes,
    notes: req.body.notes || '',
    status: 'requested',
    timeline: [{ at: now(), actor: req.body.contactName, label: 'Request submitted', note: `${req.body.employees} employees · ${req.body.serviceTypes.length} service type(s)` }],
    analysis: null,
    quotation: null,
    agreement: null,
    scheduledServices: [],
    createdAt: now(),
    updatedAt: now(),
  };
  b2bPipelines.unshift(pipeline);
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, 'New corporate B2B request', `${req.body.companyName} (${req.body.employees} employees) — ${req.body.serviceTypes.join(', ')}.`, 'Dashboard');
  ok(res, pipeline, 'Request received. Our team will reach out within 24 hours.', 201);
});

// Admin-initiated lead creation (admin creates a corporate lead without waiting for inbound request).
router.post('/admin/b2b/pipelines', auth, role('admin'), async (req, res) => {
  const { companyName, contactName, designation, phone, email, location, employees, requirement, serviceTypes } = req.body;
  if (!companyName || !contactName || !email) return res.status(400).json({ success: false, message: 'Company name, contact name and email are required.' });
  const pipeline = {
    id: id('b2b'),
    pipelineNumber: pipelineNumber(),
    companyId: null,
    requestedBy: { name: contactName, email, phone: phone || '', designation: designation || '' },
    companyName,
    employees: Number(employees) || 0,
    locations: location ? [location] : [],
    serviceTypes: Array.isArray(serviceTypes) ? serviceTypes.slice(0, 10) : [],
    notes: requirement || '',
    status: 'requested',
    initiatedByAdmin: true,
    timeline: [{ at: now(), actor: req.user.name || 'Admin', label: 'Lead created by admin', note: `${contactName} · ${email} · ${employees || 0} employees` }],
    analysis: null,
    quotation: null,
    agreement: null,
    scheduledServices: [],
    createdAt: now(),
    updatedAt: now(),
  };
  b2bPipelines.unshift(pipeline);
  await persistItem('b2bPipelines', pipeline);
  ok(res, pipeline, 'Lead created.', 201);
});

// 2️⃣ Admin pipeline list + detail.
router.get('/admin/b2b/pipelines', auth, role('admin'), (req, res) => {
  const status = String(req.query.status || 'all');
  const filtered = status === 'all' ? b2bPipelines : b2bPipelines.filter((p) => p.status === status);
  ok(res, paginate(req, filtered).map((p) => ({ ...p, latestTimelineEntry: p.timeline?.[p.timeline.length - 1] })));
});

router.get('/admin/b2b/pipelines/:id', auth, role('admin'), (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  ok(res, pipeline);
});

// State-machine guard. Each stage can only fire from valid predecessor statuses.
// Refresh / re-send is allowed from the same stage's own status.
const VALID_TRANSITIONS = {
  analysis:  ['requested', 'analysing'],
  quotation: ['analysing', 'quoted', 'rejected'],          // re-quote after analysis or after corporate rejection
  agreement: ['accepted', 'agreement_sent'],               // re-send after accept or refresh existing draft
  sign:      ['agreement_sent'],
  schedule:  ['signed', 'scheduling', 'live'],
};
function guardStage(stage, pipeline, res) {
  if (!VALID_TRANSITIONS[stage].includes(pipeline.status)) {
    res.status(409).json({
      success: false,
      message: `Cannot run "${stage}" from status "${pipeline.status}". Expected one of: ${VALID_TRANSITIONS[stage].join(', ')}.`,
    });
    return false;
  }
  return true;
}

// 3️⃣ Analysis.
router.patch('/admin/b2b/pipelines/:id/analysis', auth, role('admin'), b2bAnalysisSchema, validate, async (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  if (!guardStage('analysis', pipeline, res)) return;
  pipeline.analysis = {
    notes: req.body.notes,
    recommendedPlan: req.body.recommendedPlan || null,
    priority: req.body.priority || 'normal',
    analysedAt: now(),
    analysedBy: req.user.name,
  };
  pipeline.status = 'analysing';
  appendTimeline(pipeline, req.user.name, 'Requirement analysis recorded', req.body.recommendedPlan);
  await persistItem('b2bPipelines', pipeline);
  ok(res, pipeline, 'Analysis recorded.');
});

// 4️⃣ Quotation.
router.patch('/admin/b2b/pipelines/:id/quotation', auth, role('admin'), b2bQuotationSchema, validate, async (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  if (!guardStage('quotation', pipeline, res)) return;
  const items = req.body.lineItems.map((li) => ({
    service: String(li.service).slice(0, 200),
    qty: Number(li.qty),
    unitPrice: Math.round(Number(li.unitPrice)),
    total: Math.round(Number(li.qty) * Number(li.unitPrice)),
  }));
  const subtotal = items.reduce((s, li) => s + li.total, 0);
  const gst = Math.round(subtotal * GST_RATE);
  const total = subtotal + gst;
  const validUntil = new Date(); validUntil.setDate(validUntil.getDate() + (req.body.validityDays || 30));
  pipeline.quotation = {
    id: id('quote'),
    quoteNumber: `Q-${pipeline.pipelineNumber}-${Date.now().toString(36)}`,
    lineItems: items,
    subtotal,
    gstRate: GST_RATE,
    gst,
    total,
    currency: 'INR',
    terms: req.body.terms || 'Standard Hospitra corporate-services agreement applies.',
    sentAt: now(),
    validUntil: validUntil.toISOString().slice(0, 10),
    sentBy: req.user.name,
    acceptedAt: null,
    rejectedAt: null,
    rejectionReason: null,
  };
  pipeline.status = 'quoted';
  appendTimeline(pipeline, req.user.name, 'Quotation sent', `${items.length} line items · ₹${total.toLocaleString('en-IN')}`);
  await persistItem('b2bPipelines', pipeline);
  dispatchNotification({
    user: { email: pipeline.requestedBy.email, phone: pipeline.requestedBy.phone, name: pipeline.requestedBy.name },
    channel: 'Email',
    title: `Your Hospitra quotation ${pipeline.quotation.quoteNumber}`,
    message: `Total: ₹${total.toLocaleString('en-IN')} incl GST. Valid until ${pipeline.quotation.validUntil}. Reply or visit your corporate dashboard to accept.`,
  }).catch(() => {});
  ok(res, pipeline, 'Quotation sent.');
});

// 5️⃣ Corporate accept / reject.
router.patch('/corporate/b2b/pipelines/:id/accept', auth, role('corporate', 'admin'), b2bAcceptSchema, validate, async (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  if (!ownsPipeline(req, pipeline)) return res.status(403).json({ success: false, message: "This pipeline isn't linked to your account." });
  if (!pipeline.quotation) return res.status(400).json({ success: false, message: 'No quotation to accept yet.' });
  if (pipeline.status !== 'quoted') return res.status(409).json({ success: false, message: `Cannot accept from status "${pipeline.status}".` });
  if (Date.parse(pipeline.quotation.validUntil + 'T23:59:59') < Date.now()) {
    return res.status(409).json({ success: false, message: 'Quotation has expired. Please request a refresh.' });
  }
  pipeline.quotation.acceptedAt = now();
  pipeline.quotation.acceptedBy = req.user.name;
  pipeline.status = 'accepted';
  if (!pipeline.companyId && req.user.companyId) pipeline.companyId = req.user.companyId;
  appendTimeline(pipeline, req.user.name, 'Quotation accepted', `Total ₹${pipeline.quotation.total.toLocaleString('en-IN')}`);
  await persistItem('b2bPipelines', pipeline);
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, 'Quotation accepted', `${pipeline.companyName} accepted ${pipeline.quotation.quoteNumber}. Draft the agreement.`, 'Dashboard');
  ok(res, pipeline, 'Quotation accepted. Hospitra will share the agreement shortly.');
});

router.patch('/corporate/b2b/pipelines/:id/reject', auth, role('corporate', 'admin'), b2bRejectSchema, validate, async (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  if (!ownsPipeline(req, pipeline)) return res.status(403).json({ success: false, message: "This pipeline isn't linked to your account." });
  if (!pipeline.quotation) return res.status(400).json({ success: false, message: 'No quotation to reject.' });
  if (pipeline.status !== 'quoted') return res.status(409).json({ success: false, message: `Cannot reject from status "${pipeline.status}".` });
  pipeline.quotation.rejectedAt = now();
  pipeline.quotation.rejectionReason = req.body.reason || null;
  pipeline.status = 'rejected';
  appendTimeline(pipeline, req.user.name, 'Quotation rejected', req.body.reason);
  await persistItem('b2bPipelines', pipeline);
  ok(res, pipeline, 'Quotation rejected. We will follow up.');
});

// 6️⃣ Agreement.
router.patch('/admin/b2b/pipelines/:id/agreement', auth, role('admin'), b2bAgreementSchema, validate, async (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  if (pipeline.status !== 'accepted') return res.status(409).json({ success: false, message: 'Quotation must be accepted before drafting an agreement.' });
  pipeline.agreement = {
    id: id('agreement'),
    agreementNumber: `A-${pipeline.pipelineNumber}-${Date.now().toString(36)}`,
    terms: req.body.terms,
    startDate: req.body.startDate || null,
    endDate: req.body.endDate || null,
    sentAt: now(),
    sentBy: req.user.name,
    signedAt: null,
    signedBy: null,
    signedFromIp: null,
  };
  pipeline.status = 'agreement_sent';
  appendTimeline(pipeline, req.user.name, 'Agreement sent for signature', pipeline.agreement.agreementNumber);
  await persistItem('b2bPipelines', pipeline);
  dispatchNotification({
    user: { email: pipeline.requestedBy.email, phone: pipeline.requestedBy.phone, name: pipeline.requestedBy.name },
    channel: 'Email',
    title: `Sign your Hospitra corporate agreement ${pipeline.agreement.agreementNumber}`,
    message: `${pipeline.companyName} — your corporate services agreement is ready to sign in your corporate dashboard.`,
  }).catch(() => {});
  ok(res, pipeline, 'Agreement sent.');
});

// 7️⃣ Sign.
router.patch('/corporate/b2b/pipelines/:id/sign', auth, role('corporate', 'admin'), b2bSignSchema, validate, async (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  if (!ownsPipeline(req, pipeline)) return res.status(403).json({ success: false, message: "This pipeline isn't linked to your account." });
  if (!pipeline.agreement) return res.status(400).json({ success: false, message: 'No agreement to sign.' });
  if (pipeline.agreement.signedAt) return res.status(409).json({ success: false, message: 'Agreement is already signed.' });
  pipeline.agreement.signedAt = now();
  pipeline.agreement.signedBy = req.body.signedName;
  // Use the proxy-resolved req.ip only — never the raw X-Forwarded-For header,
  // which a signer could spoof to forge the e-signature audit trail.
  pipeline.agreement.signedFromIp = req.ip || null;
  pipeline.status = 'signed';
  appendTimeline(pipeline, req.user.name, 'Agreement signed', `${req.body.signedName} (${pipeline.agreement.signedFromIp})`);
  await persistItem('b2bPipelines', pipeline);
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, 'Agreement signed', `${pipeline.companyName} signed ${pipeline.agreement.agreementNumber}. Begin scheduling.`, 'Dashboard');
  ok(res, pipeline, 'Agreement signed. Scheduling begins next.');
});

// 8️⃣ Schedule service execution.
router.post('/admin/b2b/pipelines/:id/scheduled-services', auth, role('admin'), b2bScheduleSchema, validate, async (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  if (!['signed', 'scheduling', 'live'].includes(pipeline.status)) {
    return res.status(409).json({ success: false, message: 'Agreement must be signed before scheduling services.' });
  }
  const provider = req.body.providerId ? providers.find((p) => p.id === req.body.providerId) : null;
  if (req.body.providerId && !provider) return res.status(404).json({ success: false, message: 'Provider not found.' });
  const scheduled = {
    id: id('b2bsvc'),
    type: req.body.type,
    date: req.body.date,
    location: req.body.location,
    providerId: provider?.id || null,
    providerName: provider?.name || null,
    mode: req.body.mode || 'on_site',
    notes: req.body.notes || '',
    status: 'scheduled',
    createdAt: now(),
  };
  pipeline.scheduledServices = [...(pipeline.scheduledServices || []), scheduled];
  if (pipeline.status === 'signed') pipeline.status = 'scheduling';
  appendTimeline(pipeline, req.user.name, 'Service scheduled', `${scheduled.type.replace(/_/g, ' ')} on ${scheduled.date} @ ${scheduled.location}`);
  await persistItem('b2bPipelines', pipeline);
  dispatchNotification({
    user: { email: pipeline.requestedBy.email, phone: pipeline.requestedBy.phone, name: pipeline.requestedBy.name },
    channel: 'Email',
    title: `Service scheduled — ${scheduled.type.replace(/_/g, ' ')}`,
    message: `${pipeline.companyName}: your ${scheduled.type.replace(/_/g, ' ')} is scheduled for ${scheduled.date} at ${scheduled.location}.`,
  }).catch(() => {});
  ok(res, scheduled, 'Service scheduled.', 201);
});

router.patch('/admin/b2b/pipelines/:id/scheduled-services/:svcId', auth, role('admin'), b2bScheduleUpdateSchema, validate, async (req, res) => {
  const pipeline = b2bPipelines.find((p) => p.id === req.params.id || p.pipelineNumber === req.params.id);
  if (!pipeline) return res.status(404).json({ success: false, message: 'Pipeline not found.' });
  const svc = (pipeline.scheduledServices || []).find((s) => s.id === req.params.svcId);
  if (!svc) return res.status(404).json({ success: false, message: 'Scheduled service not found.' });
  if (req.body.status) svc.status = req.body.status;
  if (req.body.notes) svc.notes = req.body.notes;
  svc.updatedAt = now();
  if (svc.status === 'in_progress' && pipeline.status === 'scheduling') pipeline.status = 'live';
  if ((pipeline.scheduledServices || []).every((s) => s.status === 'completed')) {
    pipeline.status = 'completed';
    pipeline.completedAt = now();
  }
  appendTimeline(pipeline, req.user.name, `Scheduled service → ${svc.status}`, svc.notes);
  await persistItem('b2bPipelines', pipeline);
  ok(res, svc, 'Scheduled service updated.');
});

// 9️⃣ Corporate's own view.
router.get('/corporate/b2b/pipelines', auth, role('corporate', 'admin'), (req, res) => {
  if (req.user.role === 'admin') return ok(res, b2bPipelines);
  const company = corporateCompanies.find((c) => c.id === req.user.companyId);
  const email = (req.user.email || '').toLowerCase();
  const mine = b2bPipelines.filter((p) =>
    p.companyId === req.user.companyId
    || (p.requestedBy?.email || '').toLowerCase() === email
    || (company?.name && company.name === p.companyName)
  );
  ok(res, mine);
});

export default router;
