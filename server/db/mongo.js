import { MongoClient } from 'mongodb';

const DEFAULT_URI = 'mongodb+srv://visheshrana736_db_user:Admin2003@superadmin.nub1dbw.mongodb.net/?retryWrites=true&w=majority&appName=SuperAdmin';

let client = null;
let db = null;
let connectError = null;

export async function connectMongo() {
  if (db) return db;
  if (connectError) return null;
  const uri = process.env.MONGODB_URI || DEFAULT_URI;
  try {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 6000,
      maxPoolSize: 20,
    });
    await client.connect();
    db = client.db('hospitra');
    console.log(`✅ MongoDB connected — database: hospitra`);
    return db;
  } catch (err) {
    connectError = err;
    console.warn(`⚠️  MongoDB unavailable (${err.message}). Falling back to in-memory only.`);
    return null;
  }
}

export function getDb() {
  return db;
}

export async function disconnectMongo() {
  if (client) await client.close();
  client = null;
  db = null;
}
