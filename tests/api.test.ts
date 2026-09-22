import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import { testDatabase } from './helpers.js';
import { connect } from '../server/db.js';
import { migrate } from '../server/migrations.js';
import { seed } from '../server/fixtures.js';
import { createApp } from '../server/app.js';
import {
  profileSchema,
  preferencesSchema,
  type User,
  type Page,
  type Candidate,
  type Match,
} from '../shared/contracts.js';
let mongo: Awaited<ReturnType<typeof testDatabase>>;
let database: Awaited<ReturnType<typeof connect>>;
let server: Server, base: string;
const origin = 'http://localhost:3000',
  password = 'test-only-password-123';
before(async () => {
  mongo = await testDatabase();
  database = await connect(mongo.getUri());
  await migrate(database.db);
  server = createApp(
    database.store,
    {
      port: 5000,
      uri: mongo.getUri(),
      origin,
      production: false,
      trustProxy: false,
    },
    async () => {
      await database.db.command({ ping: 1 });
    },
  ).listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.once('listening', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No port');
  base = 'http://127.0.0.1:' + address.port;
});
after(async () => {
  if (server) await new Promise<void>((r) => server.close(() => r()));
  await database?.client.close();
  await mongo?.stop();
});
function request(
  path: string,
  method = 'GET',
  body?: unknown,
  cookie = '',
  headers: Record<string, string> = {},
) {
  return fetch(base + '/api' + path, {
    method,
    headers: {
      Origin: origin,
      'X-Requested-With': 'FounderMatch',
      'Content-Type': 'application/json',
      Cookie: cookie,
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function register(email: string, name = 'Test Founder') {
  const response = await request('/auth/register', 'POST', {
    email,
    password,
    name,
  });
  assert.equal(response.status, 201, await response.clone().text());
  const cookie = response.headers.get('set-cookie')!;
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  return {
    user: (await response.json()) as User,
    cookie: cookie.split(';')[0],
  };
}
test('registration, privacy, session revocation and profile ownership', async () => {
  const a = await register('ALICE@example.test', 'Alice Founder'),
    b = await register('bob@example.test', 'Bob Founder');
  assert.equal(a.user.email, 'alice@example.test');
  const stored = await database.store.founders.findOne({ email: a.user.email });
  assert.ok(stored && (await bcrypt.compare(password, stored.password)));
  assert.notEqual(stored.password, password);
  assert.equal(
    (
      await request('/auth/register', 'POST', {
        email: 'alice@example.test',
        password,
        name: 'Another',
      })
    ).status,
    409,
  );
  assert.equal(await (await request('/auth/me')).json(), null);
  assert.equal((await request('/founders/discover')).status, 401);
  assert.equal(
    (await request('/auth/login', 'POST', { email: { $ne: null }, password }))
      .status,
    400,
  );
  assert.equal(
    (
      await request('/auth/login', 'POST', {
        email: a.user.email,
        password: 'wrong',
      })
    ).status,
    401,
  );
  const login = await request('/auth/login', 'POST', {
    email: a.user.email,
    password,
  });
  assert.equal(login.status, 200);
  const profile = {
    name: 'Alice Updated',
    profile: profileSchema.parse({
      industry: ['SaaS'],
      skills: ['Engineering'],
    }),
    preferences: preferencesSchema.parse({}),
  };
  assert.equal(
    (
      await request(
        '/founders/profile',
        'PUT',
        { ...profile, id: b.user.id },
        a.cookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (await request('/founders/profile', 'PUT', profile, a.cookie)).status,
    200,
  );
  const discovery = (await (
    await request('/founders/discover', 'GET', undefined, a.cookie)
  ).json()) as Page<Candidate>;
  assert.ok(discovery.items.some((f) => f.id === b.user.id));
  for (const f of discovery.items) {
    assert.deepEqual(Object.keys(f).sort(), ['id', 'name', 'profile', 'score']);
  }
  assert.equal(
    (await request('/founders/' + b.user.id, 'GET', undefined, a.cookie))
      .status,
    404,
  );
  assert.equal(
    (
      await request('/auth/logout', 'POST', {}, a.cookie, {
        Origin: 'https://evil.test',
      })
    ).status,
    403,
  );
  assert.equal(
    (await request('/auth/logout', 'POST', {}, a.cookie)).status,
    204,
  );
  assert.equal(
    (await request('/founders/discover', 'GET', undefined, a.cookie)).status,
    401,
  );
});
test('simultaneous likes create exactly one mutual match and repeat decisions are idempotent', async () => {
  const a = await register('charlie@example.test'),
    b = await register('dana@example.test');
  const [ra, rb] = await Promise.all([
    request('/decisions/' + b.user.id, 'POST', { decision: 'like' }, a.cookie),
    request('/decisions/' + a.user.id, 'POST', { decision: 'like' }, b.cookie),
  ]);
  assert.equal(ra.status, 200);
  assert.equal(rb.status, 200);
  const first = (await (
    await request('/matches', 'GET', undefined, a.cookie)
  ).json()) as Page<Match>;
  assert.equal(first.items.length, 1);
  assert.equal(first.items[0].founder.email, b.user.email);
  const other = (await (
    await request('/matches', 'GET', undefined, b.cookie)
  ).json()) as Page<Match>;
  assert.equal(other.items[0].id, first.items[0].id);
  await Promise.all(
    Array.from({ length: 8 }, () =>
      request(
        '/decisions/' + b.user.id,
        'POST',
        { decision: 'like' },
        a.cookie,
      ),
    ),
  );
  const repeat = (await (
    await request('/matches', 'GET', undefined, a.cookie)
  ).json()) as Page<Match>;
  assert.equal(repeat.items.length, 1);
  assert.equal(repeat.items[0].matchedAt, first.items[0].matchedAt);
  assert.equal(
    (
      await request(
        '/decisions/' + b.user.id,
        'POST',
        { decision: 'pass' },
        a.cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        '/decisions/' + a.user.id,
        'POST',
        { decision: 'like' },
        a.cookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        '/decisions/not-an-id',
        'POST',
        { decision: 'like' },
        a.cookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        '/decisions/' + new ObjectId(),
        'POST',
        { decision: 'pass' },
        a.cookie,
      )
    ).status,
    404,
  );
  const feed = (await (
    await request('/founders/discover', 'GET', undefined, a.cookie)
  ).json()) as Page<Candidate>;
  assert.ok(!feed.items.some((f) => f.id === b.user.id));
});
test('discovery pages are bounded, filtered, disjoint and omit private data', async () => {
  const a = await register('pagination@example.test');
  const hash = await bcrypt.hash(password, 4);
  await database.store.founders.insertMany(
    Array.from({ length: 75 }, (_, i) => ({
      _id: new ObjectId(),
      name: 'Batch ' + i,
      email: 'batch' + i + '@example.test',
      password: hash,
      profile: profileSchema.parse({ industry: ['pagination'] }),
      preferences: preferencesSchema.parse({}),
      createdAt: new Date(),
      updatedAt: new Date(),
    })),
  );
  const one = (await (
    await request(
      '/founders/discover?industry=pagination',
      'GET',
      undefined,
      a.cookie,
    )
  ).json()) as Page<Candidate>;
  assert.equal(one.items.length, 60);
  assert.ok(one.nextCursor);
  const two = (await (
    await request(
      '/founders/discover?industry=pagination&after=' + one.nextCursor,
      'GET',
      undefined,
      a.cookie,
    )
  ).json()) as Page<Candidate>;
  assert.equal(two.items.length, 15);
  assert.equal(two.nextCursor, null);
  const ids = new Set([...one.items, ...two.items].map((f) => f.id));
  assert.equal(ids.size, 75);
  assert.equal(
    (await request('/founders/discover?after=bad', 'GET', undefined, a.cookie))
      .status,
    400,
  );
  const noMatches = (await (
    await request('/matches', 'GET', undefined, a.cookie)
  ).json()) as Page<Match>;
  assert.equal(noMatches.items.length, 0);
});
test('expired sessions are rejected before TTL deletion; security and readiness headers exist', async () => {
  const a = await register('expiry@example.test');
  await database.store.sessions.updateMany(
    { founderId: new ObjectId(a.user.id) },
    { $set: { expiresAt: new Date(0) } },
  );
  assert.equal(
    (await request('/founders/discover', 'GET', undefined, a.cookie)).status,
    401,
  );
  const health = await request('/ready');
  assert.equal(health.status, 200);
  assert.ok(health.headers.get('x-request-id'));
  assert.ok(health.headers.get('content-security-policy'));
});
test('seed is non-destructive, idempotent and hashes working demo passwords', async () => {
  await seed(database.store, password);
  const count = await database.store.founders.countDocuments();
  await seed(database.store, 'different-password-123');
  assert.equal(await database.store.founders.countDocuments(), count);
  const response = await request('/auth/login', 'POST', {
    email: 'aarav@example.test',
    password,
  });
  assert.equal(response.status, 200);
});
test('legacy migration preserves identities and mutual relationships and is restartable', async () => {
  const db = database.client.db('legacy_test'),
    a = new ObjectId(),
    b = new ObjectId(),
    matchedAt = new Date('2025-01-01');
  await db.collection('founders').insertMany([
    {
      _id: a,
      name: 'Legacy A',
      email: 'LegacyA@example.test',
      password,
      profile: {},
      likes: [b],
      matches: [{ founder: b, matchedAt }],
    },
    {
      _id: b,
      name: 'Legacy B',
      email: 'legacyb@example.test',
      password,
      profile: {},
      likes: [],
      dislikes: [a],
    },
  ]);
  await migrate(db);
  await migrate(db);
  const founders = await db.collection('founders').find().toArray();
  assert.equal(founders.length, 2);
  assert.ok(
    founders.every((f) => f.likes === undefined && f.matches === undefined),
  );
  assert.ok(await bcrypt.compare(password, founders[0].password));
  const pairs = await db.collection('relationships').find().toArray();
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].matched, true);
  assert.equal(pairs[0].matchedAt.toISOString(), matchedAt.toISOString());
});

test('passes remain private and database rejects inconsistent relationship writes', async () => {
  const a = await register('passer@example.test'),
    b = await register('passed@example.test');
  assert.equal(
    (
      await request(
        '/decisions/' + b.user.id,
        'POST',
        { decision: 'pass' },
        a.cookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        '/decisions/' + b.user.id,
        'POST',
        { decision: 'pass' },
        a.cookie,
      )
    ).status,
    200,
  );
  const feed = (await (
    await request('/founders/discover', 'GET', undefined, a.cookie)
  ).json()) as Page<Candidate>;
  assert.ok(!feed.items.some((f) => f.id === b.user.id));
  const matches = (await (
    await request('/matches', 'GET', undefined, a.cookie)
  ).json()) as Page<Match>;
  assert.equal(matches.items.length, 0);
  await assert.rejects(
    database.store.relationships.updateOne(
      { low: new ObjectId(a.user.id), high: new ObjectId(b.user.id) },
      { $set: { matched: true } },
    ),
  );
});

test('mutation boundary rejects CSRF, wrong media types and oversized or malformed JSON', async () => {
  const invalidHeaders: Record<string, string>[] = [
    { Origin: 'https://attacker.example' },
    { Origin: '' },
    { 'X-Requested-With': '' },
  ];
  for (const headers of invalidHeaders) {
    assert.equal(
      (await request('/auth/logout', 'POST', {}, '', headers)).status,
      403,
    );
  }
  assert.equal(
    (
      await request('/auth/logout', 'POST', {}, '', {
        'Content-Type': 'text/plain',
      })
    ).status,
    415,
  );
  const response = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: {
      Origin: origin,
      'X-Requested-With': 'FounderMatch',
      'Content-Type': 'application/json',
    },
    body: '{',
  });
  assert.equal(response.status, 400);
  assert.equal(
    (await request('/auth/login', 'POST', { padding: 'x'.repeat(40000) }))
      .status,
    413,
  );
  assert.equal(
    (await request('/ready')).headers.get('cache-control'),
    'no-store',
  );
});
test('session tampering and rotation; unsafe URLs cannot be stored', async () => {
  const a = await register('boundary@example.test');
  const token = a.cookie.slice(a.cookie.indexOf('=') + 1);
  const tampered =
    a.cookie.slice(0, a.cookie.indexOf('=') + 1) +
    (token[0] === 'a' ? 'b' : 'a') +
    token.slice(1);
  assert.equal(
    (await request('/matches', 'GET', undefined, tampered)).status,
    401,
  );
  const rotated = await request(
    '/auth/login',
    'POST',
    { email: ' BOUNDARY@example.test ', password },
    a.cookie,
  );
  assert.equal(rotated.status, 200);
  assert.equal(
    (await request('/matches', 'GET', undefined, a.cookie)).status,
    401,
  );
  const cookie = rotated.headers.get('set-cookie')!.split(';')[0];
  for (const website of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'https://user:secret@example.com',
    'not a url',
  ]) {
    const response = await request(
      '/founders/profile',
      'PUT',
      {
        name: a.user.name,
        profile: { ...a.user.profile, website },
        preferences: a.user.preferences,
      },
      cookie,
    );
    assert.equal(response.status, 400);
    const body = await response.text();
    assert.ok(!body.includes('stack'));
    assert.ok(!body.includes('Mongo'));
  }
  assert.equal(
    (await request('/matches', 'GET', undefined, cookie)).status,
    200,
  );
});
test('missing assets do not masquerade as successful HTML responses', async () => {
  const response = await fetch(base + '/assets/does-not-exist.js');
  assert.equal(response.status, 404);
});
test('normalized account throttling rejects repeated failures without consuming bcrypt work indefinitely', async () => {
  for (let i = 0; i < 10; i++) {
    const response = await request('/auth/login', 'POST', {
      email: i % 2 ? 'LIMIT@example.test' : 'limit@example.test',
      password: 'wrong-password',
    });
    assert.equal(response.status, 401);
  }
  const response = await request('/auth/login', 'POST', {
    email: 'limit@example.test',
    password: 'wrong-password',
  });
  assert.equal(response.status, 429);
  assert.ok(response.headers.get('retry-after'));
});
