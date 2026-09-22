import { MongoClient, ObjectId, type Db } from 'mongodb';
import type {
  Profile,
  Preferences,
  User,
  PublicFounder,
} from '../shared/contracts.js';
export type FounderRecord = {
  _id: ObjectId;
  name: string;
  email: string;
  password: string;
  profile: Profile;
  preferences: Preferences;
  createdAt: Date;
  updatedAt: Date;
};
export type Decision = 'like' | 'pass';
export type Relationship = {
  _id: string;
  low: ObjectId;
  high: ObjectId;
  lowDecision?: Decision;
  highDecision?: Decision;
  matched: boolean;
  matchedAt?: Date | null;
};
export type Session = { _id: string; founderId: ObjectId; expiresAt: Date };
export function collections(db: Db) {
  return {
    founders: db.collection<FounderRecord>('founders'),
    relationships: db.collection<Relationship>('relationships'),
    sessions: db.collection<Session>('sessions'),
  };
}
export type Store = ReturnType<typeof collections>;
export async function connect(uri: string) {
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    socketTimeoutMS: 15000,
    maxPoolSize: 20,
  });
  await client.connect();
  return { client, db: client.db(), store: collections(client.db()) };
}
export function publicFounder(
  f: Pick<FounderRecord, '_id' | 'name' | 'profile'>,
): PublicFounder {
  return { id: f._id.toHexString(), name: f.name, profile: f.profile };
}
export function privateFounder(f: FounderRecord): User {
  return { ...publicFounder(f), email: f.email, preferences: f.preferences };
}
