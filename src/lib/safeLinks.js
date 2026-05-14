export function safeRelativeHref(value, fallback = '/') {
  const raw = String(value || '').trim();
  if (!raw || raw.length > 300) return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback;
  try {
    const decoded = decodeURIComponent(raw).toLowerCase();
    if (decoded.startsWith('//') || decoded.includes('\\') || decoded.startsWith('/javascript:')) return fallback;
  } catch {
    return fallback;
  }
  return raw;
}

export function openBlobInNewTab(blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
