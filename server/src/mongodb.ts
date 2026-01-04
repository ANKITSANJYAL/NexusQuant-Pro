import { MongoClient, Db } from 'mongodb';
import { config } from './config';

let client: MongoClient;
let db: Db;

export async function connectMongo(): Promise<void> {
  try {
    client = new MongoClient(config.mongodb.uri);
    await client.connect();
    db = client.db('nexusquant');
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    throw error;
  }
}

export function getMongoDb(): Db {
  if (!db) {
    throw new Error('MongoDB not connected');
  }
  return db;
}

export async function closeMongo(): Promise<void> {
  if (client) {
    await client.close();
  }
}
