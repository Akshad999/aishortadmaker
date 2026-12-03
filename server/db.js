import { MongoClient } from 'mongodb';

let client = null;
let dbInstance = null;
let connectPromise = null;
let lastErrorReason = '';
let warnedMissingPassword = false;

function getRawUri() {
  return (process.env.MONGODB_URI || '').trim();
}

export function getMongoStatus() {
  const uri = getRawUri();
  if (!uri) {
    return { configured: false, connected: false, reason: 'MONGODB_URI is not set' };
  }
  if (uri.includes('<db_password>')) {
    return { configured: false, connected: false, reason: 'Replace <db_password> in .env with your MongoDB Atlas password' };
  }
  return {
    configured: true,
    connected: Boolean(dbInstance),
    reason: dbInstance ? '' : lastErrorReason,
  };
}

async function ensureIndexes(db) {
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('otps').createIndex({ email: 1 }, { unique: true }),
    db.collection('otps').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('sessions').createIndex({ token: 1 }, { unique: true }),
    db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('generations').createIndex({ userEmail: 1, createdAt: -1 }),
    db.collection('generations').createIndex({ id: 1, userEmail: 1 }, { unique: true }),
  ]);
}

export async function getDb() {
  const uri = getRawUri();
  if (!uri) return null;
  if (uri.includes('<db_password>')) {
    if (!warnedMissingPassword) {
      warnedMissingPassword = true;
      console.warn('⚠️ MONGODB_URI still has <db_password> placeholder in .env — using local fallback storage until updated.');
    }
    return null;
  }

  if (dbInstance) return dbInstance;
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    try {
      const dbName = (process.env.MONGODB_DB || 'admaker').trim() || 'admaker';
      const nextClient = new MongoClient(uri, {
        serverSelectionTimeoutMS: 6000,
      });
      await nextClient.connect();
      const db = nextClient.db(dbName);
      await db.command({ ping: 1 });
      await ensureIndexes(db);
      client = nextClient;
      dbInstance = db;
      lastErrorReason = '';
      console.log(`✅ Connected to MongoDB Atlas database "${dbName}".`);
      return dbInstance;
    } catch (error) {
      lastErrorReason = error.message;
      console.warn('⚠️ MongoDB Atlas connection failed (falling back to local storage):', error.message);
      try {
        await client?.close();
      } catch {
        // Ignore close errors.
      }
      client = null;
      dbInstance = null;
      return null;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

export async function closeDatabase() {
  if (client) {
    await client.close().catch(() => {});
    client = null;
    dbInstance = null;
  }
}
