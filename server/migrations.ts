import { ObjectId, type Db } from 'mongodb';
import bcrypt from 'bcryptjs';
import { profileSchema, preferencesSchema } from '../shared/contracts.js';
import { collections, type Decision } from './db.js';
import { pairIdentity } from './services.js';
export async function migrate(db: Db) {
  const store = collections(db),
    migrations = db.collection('migrations');
  if (await migrations.findOne({ name: '001-foundation' })) return;
  // Offline, restartable migration. Back up before running; completion marker is last.
  const emails = new Set<string>();
  for await (const old of db.collection('founders').find()) {
    if (typeof old.email !== 'string' || typeof old.password !== 'string')
      throw new Error('Legacy credentials are missing');
    const email = old.email.trim().toLowerCase();
    if (emails.has(email))
      throw new Error('Resolve duplicate normalized emails before migrating');
    emails.add(email);
  }
  for await (const old of db.collection('founders').find()) {
    const {
      twitter: _twitter,
      profileImage: _image,
      ...profile
    } = old.profile ?? {};
    const { maxDistance: _distance, ...preferences } = old.preferences ?? {};
    void _twitter;
    void _image;
    void _distance;
    const parsed = profileSchema.parse(profile),
      prefs = preferencesSchema.parse(preferences);
    const password = /^\$2[aby]\$\d{2}\$/.test(old.password)
      ? old.password
      : await bcrypt.hash(old.password, 12);
    await db.collection('founders').updateOne(
      { _id: old._id },
      {
        $set: {
          email: old.email.trim().toLowerCase(),
          password,
          profile: parsed,
          preferences: prefs,
          createdAt: old.createdAt ?? new Date(),
          updatedAt: new Date(),
        },
      },
    );
    const likes = new Set<string>([
      ...(old.likes ?? []).map(String),
      ...(old.matches ?? []).map((m: { founder: ObjectId }) =>
        String(m.founder),
      ),
    ]);
    const decisions: { id: string; value: Decision }[] = [...likes].map(
      (id) => ({ id, value: 'like' }),
    );
    for (const value of old.dislikes ?? [])
      if (!likes.has(String(value)))
        decisions.push({ id: String(value), value: 'pass' });
    for (const decision of decisions) {
      if (!ObjectId.isValid(decision.id) || decision.id === String(old._id))
        continue;
      const target = new ObjectId(decision.id);
      if (
        !(await store.founders.findOne(
          { _id: target },
          { projection: { _id: 1 } },
        ))
      )
        continue;
      const pair = pairIdentity(old._id, target),
        field = old._id.equals(pair.low) ? 'lowDecision' : 'highDecision';
      await store.relationships.updateOne(
        { _id: pair._id },
        [
          {
            $set: {
              low: pair.low,
              high: pair.high,
              [field]: {
                $cond: [{ $eq: ['$' + field, 'like'] }, 'like', decision.value],
              },
              matched: { $ifNull: ['$matched', false] },
            },
          },
        ],
        { upsert: true },
      );
      const legacyMatch = (old.matches ?? []).find(
        (m: { founder: ObjectId }) => String(m.founder) === decision.id,
      );
      if (legacyMatch)
        await store.relationships.updateOne(
          { _id: pair._id },
          {
            $set: {
              lowDecision: 'like',
              highDecision: 'like',
              matchedAt: legacyMatch.matchedAt ?? old.createdAt ?? new Date(),
            },
          },
        );
    }
  }
  await store.relationships.updateMany({}, [
    {
      $set: {
        matched: {
          $and: [
            { $eq: ['$lowDecision', 'like'] },
            { $eq: ['$highDecision', 'like'] },
          ],
        },
      },
    },
    {
      $set: {
        matchedAt: {
          $cond: ['$matched', { $ifNull: ['$matchedAt', '$$NOW'] }, null],
        },
      },
    },
  ]);
  await store.founders.createIndex({ email: 1 }, { unique: true });
  await store.founders.createIndex({ 'profile.stage': 1, _id: 1 });
  await store.founders.createIndex({ 'profile.industry': 1, _id: 1 });
  await store.relationships.createIndex({ low: 1, matched: 1, _id: 1 });
  await store.relationships.createIndex({ high: 1, matched: 1, _id: 1 });
  await store.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await store.sessions.createIndex({ founderId: 1 });
  await db.command({
    collMod: 'founders',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['name', 'email', 'password', 'profile', 'preferences'],
        properties: {
          name: { bsonType: 'string', minLength: 2, maxLength: 100 },
          email: { bsonType: 'string' },
          password: { bsonType: 'string', pattern: '^\\$2[aby]\\$' },
          profile: { bsonType: 'object' },
          preferences: { bsonType: 'object' },
        },
      },
    },
    validationLevel: 'strict',
  });
  await db.command({
    collMod: 'relationships',
    validator: {
      $expr: {
        $and: [
          { $lt: ['$low', '$high'] },
          {
            $eq: [
              '$_id',
              { $concat: [{ $toString: '$low' }, ':', { $toString: '$high' }] },
            ],
          },
          {
            $eq: [
              '$matched',
              {
                $and: [
                  { $eq: [{ $ifNull: ['$lowDecision', ''] }, 'like'] },
                  { $eq: [{ $ifNull: ['$highDecision', ''] }, 'like'] },
                ],
              },
            ],
          },
        ],
      },
      $jsonSchema: {
        bsonType: 'object',
        required: ['_id', 'low', 'high', 'matched'],
        properties: {
          _id: { bsonType: 'string' },
          low: { bsonType: 'objectId' },
          high: { bsonType: 'objectId' },
          lowDecision: { enum: ['like', 'pass'] },
          highDecision: { enum: ['like', 'pass'] },
          matched: { bsonType: 'bool' },
        },
      },
    },
  });
  await db
    .collection('founders')
    .updateMany({}, { $unset: { likes: '', dislikes: '', matches: '' } });
  await migrations.updateOne(
    { name: '001-foundation' },
    { $set: { completedAt: new Date() } },
    { upsert: true },
  );
}
