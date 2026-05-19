// KYC document upload + admin verification (PRD §8 onboarding).
// Required docs per provider type live in helpers/constants.js. When every
// required doc for a provider is verified, the storefront auto-promotes to
// status 'verified'. If a verified provider gets a doc rejected, status
// drops back to 'pending'.
import _express from 'express';
const { Router } = _express;
import { validate } from '../middleware/validate.js';
import { auth, role, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { privateFilePath, privateUpload } from '../utils/upload.js';
import { providers, users, kycDocuments } from '../state/index.js';
import { id, now } from '../helpers/ids.js';
import { REQUIRED_KYC } from '../helpers/constants.js';
import { addNotification } from '../helpers/notifications.js';
import { resolveActingProvider } from '../helpers/providerLookup.js';
import { paginate } from '../helpers/paginate.js';
import { kycUploadSchema, kycRejectSchema } from '../schemas/kyc/index.js';

const router = Router();

function requiredDocsFor(provider) {
  return REQUIRED_KYC[provider?.type] || ['registration_cert', 'gst_cert', 'pan_card'];
}

function maybePromoteProvider(providerId) {
  const provider = providers.find((p) => p.id === providerId);
  if (!provider) return;
  const required = requiredDocsFor(provider);
  const approved = kycDocuments.filter((d) => d.providerId === providerId && d.status === 'verified');
  const haveAll = required.every((type) => approved.some((d) => d.type === type));
  if (haveAll && provider.status !== 'verified') {
    provider.status = 'verified';
    provider.verified = true;
    provider.verifiedAt = now();
    persistItem('providers', provider);
    if (provider.ownerUserId) addNotification(provider.ownerUserId, 'Storefront verified', `${provider.name} is now live on Hospitra. Your KYC has been approved.`, 'Email');
  }
  const anyRejected = kycDocuments.some((d) => d.providerId === providerId && d.status === 'rejected');
  if (!haveAll && provider.status === 'verified' && anyRejected) {
    provider.status = 'pending';
    provider.verified = false;
    persistItem('providers', provider);
  }
}

function protectedDocumentUrl(docId) {
  return `/api/marketplace/provider/kyc/documents/${encodeURIComponent(docId)}/file`;
}

function contentDispositionName(name) {
  return String(name || 'kyc-document')
    .replace(/[\r\n"]/g, '_')
    .replace(/[^\w .-]/g, '_')
    .slice(0, 140);
}

router.post('/provider/kyc/documents', auth, role('provider', 'admin'), privateUpload.single('file'), kycUploadSchema, validate, (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'Document file is required.' });
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const existing = kycDocuments.findIndex((d) => d.providerId === provider.id && d.type === req.body.type);
  if (existing !== -1) kycDocuments.splice(existing, 1);
  const doc = {
    id: id('kyc'),
    providerId: provider.id,
    type: req.body.type,
    fileName: req.file.originalname,
    storedName: req.file.filename,
    url: null,
    mime: req.file.mimetype,
    size: req.file.size,
    status: 'pending_review',
    uploadedAt: now(),
    reviewedAt: null,
    reviewedBy: null,
    rejectionReason: null,
  };
  doc.url = protectedDocumentUrl(doc.id);
  kycDocuments.unshift(doc);
  if (provider.status !== 'verified') {
    provider.status = 'docs_submitted';
    persistItem('providers', provider);
  }
  const admin = users.find((u) => u.role === 'admin');
  if (admin) addNotification(admin.id, 'KYC document submitted', `${provider.name} uploaded ${doc.type.replace(/_/g, ' ')}.`, 'Dashboard');
  ok(res, doc, 'Document uploaded for review.', 201);
});

router.get('/provider/kyc', auth, role('provider', 'admin'), (req, res) => {
  const provider = resolveActingProvider(req, providers);
  if (!provider) return res.status(400).json({ success: false, message: 'Provider not linked to your account.' });
  const docs = kycDocuments.filter((d) => d.providerId === provider.id);
  const required = requiredDocsFor(provider);
  const checklist = required.map((type) => {
    const doc = docs.find((d) => d.type === type);
    return { type, label: type.replace(/_/g, ' '), required: true, doc: doc || null };
  });
  const optional = docs.filter((d) => !required.includes(d.type)).map((d) => ({ type: d.type, label: d.type.replace(/_/g, ' '), required: false, doc: d }));
  ok(res, {
    providerId: provider.id,
    providerStatus: provider.status,
    checklist: [...checklist, ...optional],
    completionPercent: Math.round((checklist.filter((c) => c.doc?.status === 'verified').length / Math.max(1, required.length)) * 100),
  });
});

router.get('/provider/kyc/documents/:docId/file', auth, role('provider', 'admin'), (req, res, next) => {
  const doc = kycDocuments.find((d) => d.id === req.params.docId);
  if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });
  if (req.user.role !== 'admin') {
    const provider = resolveActingProvider(req, providers);
    if (!provider || provider.id !== doc.providerId) {
      return res.status(403).json({ success: false, message: "You can't view documents for another storefront." });
    }
  }
  const filePath = privateFilePath(doc.storedName);
  if (!filePath) return res.status(404).json({ success: false, message: 'Document file is unavailable.' });
  res.setHeader('Content-Type', doc.mime || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${contentDispositionName(doc.fileName)}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(filePath, (err) => {
    if (err) next(err);
  });
});

router.get('/admin/kyc', auth, role('admin'), (req, res) => {
  const status = String(req.query.status || 'pending_review');
  const list = paginate(req, kycDocuments.filter((d) => status === 'all' || d.status === status))
    .map((d) => ({ ...d, provider: providers.find((p) => p.id === d.providerId)?.name }));
  ok(res, list);
});

router.patch('/admin/kyc/:docId/verify', auth, role('admin'), (req, res) => {
  const doc = kycDocuments.find((d) => d.id === req.params.docId);
  if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });
  doc.status = 'verified';
  doc.reviewedAt = now();
  doc.reviewedBy = req.user.id;
  doc.rejectionReason = null;
  persistItem('kycDocuments', doc);
  maybePromoteProvider(doc.providerId);
  const provider = providers.find((p) => p.id === doc.providerId);
  if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'KYC document verified', `${doc.type.replace(/_/g, ' ')} approved.`, 'Email');
  ok(res, doc, 'Document verified.');
});

router.patch('/admin/kyc/:docId/reject', auth, role('admin'), kycRejectSchema, validate, (req, res) => {
  const doc = kycDocuments.find((d) => d.id === req.params.docId);
  if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });
  doc.status = 'rejected';
  doc.reviewedAt = now();
  doc.reviewedBy = req.user.id;
  doc.rejectionReason = req.body.reason;
  persistItem('kycDocuments', doc);
  maybePromoteProvider(doc.providerId);
  const provider = providers.find((p) => p.id === doc.providerId);
  if (provider?.ownerUserId) addNotification(provider.ownerUserId, 'KYC document needs attention', `${doc.type.replace(/_/g, ' ')} was rejected: ${req.body.reason}`, 'Email');
  ok(res, doc, 'Document rejected.');
});

export default router;
