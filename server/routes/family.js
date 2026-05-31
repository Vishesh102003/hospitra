// Family member CRUD (PRD §7). Each dependent gets a unique HSP-FAM-XXXXXX id.
import _express from 'express';
const { Router } = _express;
import { validate } from '../middleware/validate.js';
import { auth, ok } from '../middleware/authz.js';
import { persistItem } from '../db/store.js';
import { familyId, now } from '../helpers/ids.js';
import { familyCreateSchema, familyUpdateSchema } from '../schemas/user/index.js';

const router = Router();

router.get('/user/family', auth, (req, res) => ok(res, req.user.family || []));

router.post('/user/family', auth, familyCreateSchema, validate, async (req, res) => {
  const family = req.user.family || [];
  if (family.length >= 20) return res.status(400).json({ success: false, message: 'You can add at most 20 family members.' });
  const generatedId = familyId();
  const member = {
    id: generatedId,
    uniqueId: generatedId,
    name: req.body.name,
    relation: req.body.relation,
    age: req.body.age || null,
    phone: req.body.phone || null,
    bloodGroup: req.body.bloodGroup || null,
    allergies: req.body.allergies || null,
    conditions: req.body.conditions || null,
    createdAt: now(),
  };
  req.user.family = [...family, member];
  await persistItem('users', req.user);
  ok(res, member, 'Family member added.', 201);
});

router.patch('/user/family/:familyId', auth, familyUpdateSchema, validate, async (req, res) => {
  const family = req.user.family || [];
  const idx = family.findIndex((m) => m.id === req.params.familyId || m.uniqueId === req.params.familyId);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Family member not found.' });
  const ALLOWED = ['name', 'relation', 'age', 'phone', 'bloodGroup', 'allergies', 'conditions'];
  for (const key of ALLOWED) {
    if (req.body[key] !== undefined) family[idx][key] = req.body[key];
  }
  family[idx].updatedAt = now();
  req.user.family = family;
  await persistItem('users', req.user);
  ok(res, family[idx], 'Family member updated.');
});

router.delete('/user/family/:familyId', auth, async (req, res) => {
  const family = req.user.family || [];
  const idx = family.findIndex((m) => m.id === req.params.familyId || m.uniqueId === req.params.familyId);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Family member not found.' });
  const removed = family.splice(idx, 1)[0];
  req.user.family = family;
  await persistItem('users', req.user);
  ok(res, removed, 'Family member removed.');
});

export default router;
