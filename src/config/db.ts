import mongoose from 'mongoose';
import { Db, GridFSBucket, MongoClient } from 'mongodb';
import { env } from './env.js';

let nativeClient: MongoClient | null = null;
let nativeDb: Db | null = null;
let nidBucket: GridFSBucket | null = null;

export function getNativeMongoClient(): MongoClient {
  if (!nativeClient) {
    if (!env.mongodbUri) {
      throw new Error('MONGODB_URI is not configured');
    }
    nativeClient = new MongoClient(env.mongodbUri);
  }
  return nativeClient;
}

export function getNativeDb(): Db {
  if (!nativeDb) {
    const client = getNativeMongoClient();
    nativeDb = client.db();
  }
  return nativeDb;
}

export function getNidGridFSBucket(): GridFSBucket {
  if (!nidBucket) {
    nidBucket = new GridFSBucket(getNativeDb(), { bucketName: 'nidDocuments' });
  }
  return nidBucket;
}

export async function connectDatabase(): Promise<void> {
  if (!env.mongodbUri || env.mongodbUri.includes('YOUR-CLUSTER')) {
    throw new Error('Valid MONGODB_URI is required to connect to MongoDB.');
  }
  const client = getNativeMongoClient();
  await client.connect();
  nativeDb = client.db();
  nidBucket = new GridFSBucket(nativeDb, { bucketName: 'nidDocuments' });

  await mongoose.connect(env.mongodbUri);
  console.log('[db] Connected to MongoDB (Mongoose + Native GridFS)');
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (nativeClient) {
    await nativeClient.close();
    nativeClient = null;
    nativeDb = null;
    nidBucket = null;
  }
}
