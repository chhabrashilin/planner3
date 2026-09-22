import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  profileSchema,
  preferencesSchema,
  registerSchema,
} from '../shared/contracts.js';
import { compatibility } from '../server/scoring.js';
import { readConfig } from '../server/config.js';
test('scoring is symmetric, bounded and gives shared interests more weight', () => {
  const a = profileSchema.parse({
    industry: ['saas'],
    skills: ['engineering', 'design'],
    lookingFor: ['co-founder'],
  });
  const b = profileSchema.parse({
    industry: ['saas'],
    skills: ['design', 'sales'],
    lookingFor: ['co-founder'],
  });
  assert.equal(compatibility(a, b), compatibility(b, a));
  assert.ok(
    compatibility(a, b) >
      compatibility(
        a,
        profileSchema.parse({ industry: ['logistics'], stage: 'growth' }),
      ),
  );
  assert.ok(compatibility(a, b) >= 0 && compatibility(a, b) <= 100);
  assert.ok(
    Number.isFinite(
      compatibility(profileSchema.parse({}), profileSchema.parse({})),
    ),
  );
});
test('contracts normalize tags and reject unsafe URLs, excess fields and inverted ranges', () => {
  assert.deepEqual(profileSchema.parse({ skills: [' SaaS ', 'saas'] }).skills, [
    'saas',
  ]);
  assert.equal(
    profileSchema.safeParse({ website: 'javascript:alert(1)' }).success,
    false,
  );
  assert.equal(profileSchema.safeParse({ password: 'hijack' }).success, false);
  assert.equal(
    preferencesSchema.safeParse({ minStage: 'growth', maxStage: 'idea' })
      .success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({
      name: 'AB',
      email: 'a@example.test',
      password: '😀'.repeat(30),
    }).success,
    false,
  );
});
test('production configuration fails closed without durable storage and HTTPS', () => {
  assert.throws(() => readConfig({ MONGODB_URI: '' }));
  assert.throws(() =>
    readConfig({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://localhost/test',
      APP_ORIGIN: 'http://example.com',
    }),
  );
  assert.throws(() =>
    readConfig({
      MONGODB_URI: 'mongodb://localhost/test',
      APP_ORIGIN: 'https://example.com/path',
    }),
  );
});
