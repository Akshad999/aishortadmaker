import { getDb } from './db.js';

function sanitizeGeneration(gen) {
  if (!gen || typeof gen !== 'object') return null;
  const id = typeof gen.id === 'string' && gen.id.trim() ? gen.id.trim() : null;
  if (!id) return null;

  const clean = { ...gen, id };
  if (typeof clean.productImage === 'string' && clean.productImage.startsWith('data:')) {
    clean.productImage = '';
  }
  if (typeof clean.modelImage === 'string' && clean.modelImage.startsWith('data:')) {
    clean.modelImage = '';
  }
  delete clean._id;
  return clean;
}

export async function listUserGenerations(userEmail) {
  const key = typeof userEmail === 'string' ? userEmail.trim().toLowerCase() : '';
  if (!key) return null;

  const db = await getDb();
  if (!db) return null;

  const docs = await db
    .collection('generations')
    .find({ userEmail: key })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();

  return docs.map(({ _id, userEmail: _owner, ...rest }) => rest);
}

export async function saveUserGeneration(userEmail, generation) {
  const key = typeof userEmail === 'string' ? userEmail.trim().toLowerCase() : '';
  const clean = sanitizeGeneration(generation);
  if (!key || !clean) return null;

  const db = await getDb();
  if (!db) return clean;

  const now = new Date();
  await db.collection('generations').updateOne(
    { id: clean.id, userEmail: key },
    {
      $set: { ...clean, userEmail: key, updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );

  return clean;
}

export async function deleteUserGeneration(userEmail, id) {
  const key = typeof userEmail === 'string' ? userEmail.trim().toLowerCase() : '';
  if (!key || typeof id !== 'string' || !id.trim()) return false;

  const db = await getDb();
  if (!db) return false;

  const result = await db.collection('generations').deleteOne({ id: id.trim(), userEmail: key });
  return result.deletedCount > 0;
}
