// Public media lives under /uploads. Medical reports use PRIVATE_UPLOAD_DIR
// and are never mounted as static files; an authenticated, ownership-checked
// route streams them instead.
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { randomBytes } from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOAD_DIR = path.resolve(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Point PRIVATE_UPLOAD_DIR at an encrypted persistent/cloud-mounted volume in
// production. The application never exposes this directory through static
// middleware; all reads still pass through report authorization.
export const PRIVATE_UPLOAD_DIR = path.resolve(process.env.PRIVATE_UPLOAD_DIR || path.resolve(__dirname, '..', '..', 'private_uploads'));
if (!fs.existsSync(PRIVATE_UPLOAD_DIR)) fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });

function safeFileName(file) {
  const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 12);
  const base = path.basename(file.originalname || 'upload', ext).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 48) || 'upload';
  return `${Date.now().toString(36)}-${randomBytes(8).toString('hex')}-${base}${ext}`;
}

function storageFor(destination) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destination),
    filename: (_req, file, cb) => cb(null, safeFileName(file)),
  });
}

const publicStorage = storageFor(UPLOAD_DIR);
const privateStorage = storageFor(PRIVATE_UPLOAD_DIR);

function fileFilter(_req, file, cb) {
  if (!ALLOWED.has(file.mimetype)) {
    const err = new Error(`Unsupported file type: ${file.mimetype}`);
    err.status = 415;
    err.code = 'UNSUPPORTED_FILE_TYPE';
    return cb(err);
  }
  cb(null, true);
}

const uploadOptions = (storage) => ({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
  fileFilter,
});

const ALLOWED = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime',
  'application/pdf',
]);

export const upload = multer(uploadOptions(publicStorage));
export const privateUpload = multer(uploadOptions(privateStorage));

export function publicUrl(filename, req) {
  const base = `${req.protocol}://${req.get('host')}`;
  return `${base}/uploads/${filename}`;
}

export function privateFilePath(filename) {
  const safe = path.basename(String(filename || ''));
  if (!safe || safe !== filename || safe.includes('..')) return null;
  const resolved = path.resolve(PRIVATE_UPLOAD_DIR, safe);
  return resolved.startsWith(`${PRIVATE_UPLOAD_DIR}${path.sep}`) ? resolved : null;
}

export function deletePrivateFile(filename) {
  const resolved = privateFilePath(filename);
  if (!resolved) return false;
  try {
    if (fs.existsSync(resolved)) fs.unlinkSync(resolved);
    return true;
  } catch {
    return false;
  }
}
