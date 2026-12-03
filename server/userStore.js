import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from './db.js';

const STORE_PATH = path.join(import.meta.dirname, 'data', 'registered-users.json');

const localUsers = new Map();
const localOtps = new Map();
const localSessions = new Map();
let localLoaded = false;

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function ensureLocalLoaded() {
  if (localLoaded) return;
  localLoaded = true;
  try {
    if (!fs.existsSync(STORE_PATH)) return;
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        const key = normalizeEmail(entry?.email);
        if (key) {
          localUsers.set(key, {
            email: key,
            name: typeof entry.name === 'string' ? entry.name : key.split('@')[0],
            plan: typeof entry.plan === 'string' ? entry.plan : 'Pro Plan',
            credits: Number.isFinite(entry.credits) ? entry.credits : 20,
            createdAt: entry.createdAt || new Date().toISOString(),
          });
        }
      }
    }
  } catch (error) {
    console.warn('Could not load local users fallback:', error.message);
  }
}

function persistLocalUsers() {
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(Array.from(localUsers.values()), null, 2), 'utf8');
  } catch (error) {
    console.warn('Could not persist local users fallback:', error.message);
  }
}

function formatUserDoc(doc) {
  if (!doc) return null;
  return {
    email: doc.email,
    name: doc.name || doc.email.split('@')[0],
    plan: doc.plan || 'Pro Plan',
    credits: Number.isFinite(doc.credits) ? doc.credits : 20,
    createdAt: doc.createdAt,
  };
}

export async function isEmailRegistered(email) {
  const key = normalizeEmail(email);
  if (!key) return false;

  const db = await getDb();
  if (db) {
    const found = await db.collection('users').findOne({ email: key }, { projection: { _id: 1 } });
    if (found) return true;
  }

  ensureLocalLoaded();
  return localUsers.has(key);
}

export async function getRegisteredUser(email) {
  const key = normalizeEmail(email);
  if (!key) return null;

  const db = await getDb();
  if (db) {
    const doc = await db.collection('users').findOne({ email: key });
    if (doc) return formatUserDoc(doc);
  }

  ensureLocalLoaded();
  return formatUserDoc(localUsers.get(key) || null);
}

export async function saveRegisteredUser({ email, name }) {
  const key = normalizeEmail(email);
  if (!key) return null;

  const cleanName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : '';
  const now = new Date();

  const db = await getDb();
  let dbUser = null;
  if (db) {
    const existing = await db.collection('users').findOne({ email: key });
    const nextName = cleanName || existing?.name || key.split('@')[0];
    if (existing) {
      await db.collection('users').updateOne(
        { email: key },
        { $set: { name: nextName, lastLoginAt: now, updatedAt: now } }
      );
      dbUser = formatUserDoc({ ...existing, name: nextName });
    } else {
      const newDoc = {
        email: key,
        name: nextName,
        plan: 'Pro Plan',
        credits: 20,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      };
      await db.collection('users').insertOne(newDoc);
      dbUser = formatUserDoc(newDoc);
    }
  }

  ensureLocalLoaded();
  const existingLocal = localUsers.get(key);
  const localRecord = {
    email: key,
    name: dbUser?.name || cleanName || existingLocal?.name || key.split('@')[0],
    plan: dbUser?.plan || existingLocal?.plan || 'Pro Plan',
    credits: Number.isFinite(dbUser?.credits) ? dbUser.credits : (existingLocal?.credits ?? 20),
    createdAt: existingLocal?.createdAt || now.toISOString(),
  };
  localUsers.set(key, localRecord);
  persistLocalUsers();

  return dbUser || localRecord;
}

export async function updateUserPlan(email, plan) {
  const key = normalizeEmail(email);
  if (!key) return null;
  const label = plan === 'pro' ? 'Pro Plan' : plan === 'custom' ? 'Custom Plan' : 'Free Plan';

  const db = await getDb();
  if (db) {
    const res = await db.collection('users').findOneAndUpdate(
      { email: key },
      { $set: { plan: label, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (res) {
      ensureLocalLoaded();
      const local = localUsers.get(key);
      if (local) {
        local.plan = label;
        persistLocalUsers();
      }
      return formatUserDoc(res);
    }
  }

  ensureLocalLoaded();
  const local = localUsers.get(key);
  if (!local) return null;
  local.plan = label;
  persistLocalUsers();
  return formatUserDoc(local);
}

export async function deductUserCredit(email) {
  const key = normalizeEmail(email);
  if (!key) return null;

  const db = await getDb();
  if (db) {
    const updated = await db.collection('users').findOneAndUpdate(
      { email: key, credits: { $gt: 0 } },
      { $inc: { credits: -1 }, $set: { updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (updated) return formatUserDoc(updated);
    const existing = await db.collection('users').findOne({ email: key });
    if (existing) return formatUserDoc(existing);
  }

  ensureLocalLoaded();
  const local = localUsers.get(key);
  if (!local) return null;
  local.credits = Math.max(0, (local.credits ?? 20) - 1);
  persistLocalUsers();
  return formatUserDoc(local);
}

// OTP persistence (MongoDB with in-memory fallback)
export async function getOtpRecord(email) {
  const key = normalizeEmail(email);
  if (!key) return null;

  const db = await getDb();
  if (db) {
    const doc = await db.collection('otps').findOne({ email: key });
    if (doc) {
      return {
        otp: doc.otp,
        expiresAt: doc.expiresAt instanceof Date ? doc.expiresAt.getTime() : Number(doc.expiresAt),
        sentAt: doc.sentAt instanceof Date ? doc.sentAt.getTime() : Number(doc.sentAt),
        attempts: Number(doc.attempts || 0),
      };
    }
    return null;
  }

  const now = Date.now();
  for (const [k, entry] of localOtps.entries()) {
    if (now >= entry.expiresAt) localOtps.delete(k);
  }
  return localOtps.get(key) || null;
}

export async function saveOtpRecord(email, { otp, expiresAt, sentAt }) {
  const key = normalizeEmail(email);
  if (!key) return;

  const db = await getDb();
  if (db) {
    await db.collection('otps').updateOne(
      { email: key },
      {
        $set: {
          email: key,
          otp,
          expiresAt: new Date(expiresAt),
          sentAt: new Date(sentAt),
          attempts: 0,
        },
      },
      { upsert: true }
    );
    return;
  }

  localOtps.set(key, { otp, expiresAt, sentAt, attempts: 0 });
}

export async function incrementOtpAttempts(email) {
  const key = normalizeEmail(email);
  if (!key) return;

  const db = await getDb();
  if (db) {
    await db.collection('otps').updateOne({ email: key }, { $inc: { attempts: 1 } });
    return;
  }

  const entry = localOtps.get(key);
  if (entry) entry.attempts += 1;
}

export async function deleteOtpRecord(email) {
  const key = normalizeEmail(email);
  if (!key) return;

  const db = await getDb();
  if (db) {
    await db.collection('otps').deleteOne({ email: key });
    return;
  }

  localOtps.delete(key);
}

// Session tokens (MongoDB with in-memory fallback)
export async function createSession(email) {
  const key = normalizeEmail(email);
  const token = `session_${crypto.randomUUID()}`;
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const db = await getDb();
  if (db) {
    await db.collection('sessions').insertOne({
      token,
      email: key,
      createdAt: new Date(),
      expiresAt,
    });
    return token;
  }

  localSessions.set(token, { email: key, expiresAt: expiresAt.getTime() });
  return token;
}

export async function getSessionUser(token) {
  if (typeof token !== 'string' || !token.trim()) return null;
  const cleanToken = token.trim();

  const db = await getDb();
  if (db) {
    const session = await db.collection('sessions').findOne({ token: cleanToken });
    if (!session) return null;
    if (session.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) {
      await db.collection('sessions').deleteOne({ token: cleanToken });
      return null;
    }
    return getRegisteredUser(session.email);
  }

  const entry = localSessions.get(cleanToken);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    localSessions.delete(cleanToken);
    return null;
  }
  return getRegisteredUser(entry.email);
}

export async function deleteSession(token) {
  if (typeof token !== 'string' || !token.trim()) return;
  const cleanToken = token.trim();

  const db = await getDb();
  if (db) {
    await db.collection('sessions').deleteOne({ token: cleanToken });
    return;
  }

  localSessions.delete(cleanToken);
}
