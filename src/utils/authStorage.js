const REGISTERED_EMAILS_KEY = 'admaker_registered_emails';
const DEFAULT_DEMO_EMAIL = 'alex@creator.io';

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function getRegisteredEmails() {
  try {
    const raw = localStorage.getItem(REGISTERED_EMAILS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeEmail).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function isLocalEmailRegistered(email) {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized === DEFAULT_DEMO_EMAIL) return false;
  return getRegisteredEmails().includes(normalized);
}

export function rememberRegisteredEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized === DEFAULT_DEMO_EMAIL) return;
  try {
    const existing = new Set(getRegisteredEmails());
    existing.add(normalized);
    localStorage.setItem(REGISTERED_EMAILS_KEY, JSON.stringify(Array.from(existing)));
  } catch {
    // Ignore storage quota errors.
  }
}
