import 'server-only';
import { MongoClient } from 'mongodb';

// This platform only READS users, enrollments and courses.
// It writes to its own three collections, listed here.
export const DOCUMENTS = 'tyg_documents'; // one record per issued ID card / certificate
export const COUNTERS = 'tyg_counters'; // running numbers
export const OVERRIDES = 'tyg_overrides'; // details typed in by the admin

const cache = (globalThis.__tygMongo ??= {});

export async function getDb() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set in .env.local');
  if (!cache.ready) {
    cache.ready = (async () => {
      const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
      await client.connect();
      const db = client.db(process.env.MONGODB_DB || undefined);
      // Guarantees one ID card and one certificate per enrollment, even if two runs overlap.
      await db.collection(DOCUMENTS).createIndex({ enrollmentId: 1, type: 1 }, { unique: true });
      await db.collection(DOCUMENTS).createIndex({ token: 1 }, { unique: true });
      return db;
    })();
    cache.ready.catch(() => { cache.ready = null; });
  }
  return cache.ready;
}
