import { ObjectId, type Document, type Filter } from 'mongodb';
import type { z } from 'zod';
import {
  stages,
  type Candidate,
  type Match,
  type Page,
  type discoveryQuerySchema,
  type updateProfileSchema,
} from '../shared/contracts.js';
import {
  type Store,
  type FounderRecord,
  type Relationship,
  type Decision,
  publicFounder,
  privateFounder,
} from './db.js';
import { HttpError } from './errors.js';
import { compatibility } from './scoring.js';

export async function updateProfile(
  store: Store,
  id: ObjectId,
  input: z.infer<typeof updateProfileSchema>,
) {
  const founder = await store.founders.findOneAndUpdate(
    { _id: id },
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!founder) throw new HttpError(401, 'Please sign in again');
  return privateFounder(founder);
}
export function discoveryPipeline(
  user: FounderRecord,
  query: z.infer<typeof discoveryQuerySchema>,
): Document[] {
  const filter: Filter<FounderRecord> = {
    _id: {
      $ne: user._id,
      ...(query.after ? { $gt: new ObjectId(query.after) } : {}),
    },
  };
  const preferredStages = stages.slice(
    stages.indexOf(user.preferences.minStage),
    stages.indexOf(user.preferences.maxStage) + 1,
  );
  filter['profile.stage'] = {
    $in: query.stage
      ? preferredStages.filter((s) => s === query.stage)
      : preferredStages,
  };
  if (query.industry) filter['profile.industry'] = query.industry;
  if (user.preferences.industries.length) {
    filter.$and = [
      { 'profile.industry': { $in: user.preferences.industries } },
    ];
  }
  const me = user._id.toHexString();
  return [
    { $match: filter },
    { $sort: { _id: 1 } },
    { $project: { name: 1, profile: 1 } },
    {
      $lookup: {
        from: 'relationships',
        let: {
          pair: {
            $cond: [
              { $lt: ['$_id', user._id] },
              { $concat: [{ $toString: '$_id' }, ':', me] },
              { $concat: [me, ':', { $toString: '$_id' }] },
            ],
          },
        },
        pipeline: [
          { $match: { $expr: { $eq: ['$_id', '$$pair'] } } },
          {
            $project: {
              decision: {
                $cond: [
                  { $eq: ['$low', user._id] },
                  '$lowDecision',
                  '$highDecision',
                ],
              },
            },
          },
        ],
        as: 'relationship',
      },
    },
    { $match: { 'relationship.decision': { $exists: false } } },
    { $limit: 61 },
    { $project: { name: 1, profile: 1 } },
  ];
}
export async function discover(
  store: Store,
  user: FounderRecord,
  query: z.infer<typeof discoveryQuerySchema>,
): Promise<Page<Candidate>> {
  const candidates = await store.founders
    .aggregate<FounderRecord>(discoveryPipeline(user, query), {
      maxTimeMS: 5000,
    })
    .toArray();
  const batch = candidates.slice(0, 60);
  return {
    items: batch
      .map((f) => ({
        ...publicFounder(f),
        score: compatibility(user.profile, f.profile),
      }))
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)),
    nextCursor: candidates.length > 60 ? batch.at(-1)!._id.toHexString() : null,
  };
}
export function pairIdentity(a: ObjectId, b: ObjectId) {
  const [low, high] = a.toHexString() < b.toHexString() ? [a, b] : [b, a];
  return { _id: low.toHexString() + ':' + high.toHexString(), low, high };
}
export async function decide(
  store: Store,
  actor: ObjectId,
  target: ObjectId,
  decision: Decision,
) {
  if (actor.equals(target))
    throw new HttpError(400, 'You cannot decide on your own profile');
  if (
    !(await store.founders.findOne({ _id: target }, { projection: { _id: 1 } }))
  )
    throw new HttpError(404, 'Founder not found');
  const pair = pairIdentity(actor, target);
  const field = actor.equals(pair.low) ? 'lowDecision' : 'highDecision';
  // The shared pair makes simultaneous likes serializable without a cross-account transaction.
  const pipeline = [
    {
      $set: {
        low: pair.low,
        high: pair.high,
        [field]: { $ifNull: ['$' + field, decision] },
      },
    },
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
  ];
  let result: Relationship | null;
  try {
    result = await store.relationships.findOneAndUpdate(
      { _id: pair._id },
      pipeline,
      { upsert: true, returnDocument: 'after' },
    );
  } catch (error) {
    // Concurrent first decisions can race on the unique pair key. Retry against the winning insert.
    if (!(error instanceof Error && 'code' in error && error.code === 11000))
      throw error;
    result = await store.relationships.findOneAndUpdate(
      { _id: pair._id },
      pipeline,
      { returnDocument: 'after' },
    );
  }
  if (!result) throw new Error('Relationship update returned no document');
  if (result[field] !== decision)
    throw new HttpError(
      409,
      'A different decision was already saved for this founder',
    );
  return { matched: result.matched };
}
export async function listMatches(
  store: Store,
  actor: ObjectId,
  after?: string,
): Promise<Page<Match>> {
  const filter: Filter<Relationship> = {
    matched: true,
    $or: [{ low: actor }, { high: actor }],
    ...(after ? { _id: { $gt: after } } : {}),
  };
  const rows = await store.relationships
    .find(filter)
    .sort({ _id: 1 })
    .limit(31)
    .maxTimeMS(5000)
    .toArray();
  const batch = rows.slice(0, 30);
  const ids = batch.map((r) => (r.low.equals(actor) ? r.high : r.low));
  const founders = await store.founders
    .find(
      { _id: { $in: ids } },
      { projection: { name: 1, profile: 1, email: 1 } },
    )
    .toArray();
  const byId = new Map(founders.map((f) => [f._id.toHexString(), f]));
  return {
    items: batch.flatMap((r) => {
      const f = byId.get((r.low.equals(actor) ? r.high : r.low).toHexString());
      return f
        ? [
            {
              id: r._id,
              founder: { ...publicFounder(f), email: f.email },
              matchedAt: r.matchedAt!.toISOString(),
            },
          ]
        : [];
    }),
    nextCursor: rows.length > 30 ? batch.at(-1)!._id : null,
  };
}
