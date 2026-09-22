import bcrypt from 'bcryptjs';
import { ObjectId } from 'mongodb';
import { profileSchema, preferencesSchema } from '../shared/contracts.js';
import type { Store } from './db.js';
const examples = [
  {
    name: 'Aarav Patel',
    email: 'aarav@example.test',
    companyName: 'Northstar Labs',
    tagline: 'Practical tools for busy sales teams',
    industry: ['saas', 'ai'],
    skills: ['engineering', 'product'],
    city: 'Chicago',
    country: 'USA',
  },
  {
    name: 'Maya Chen',
    email: 'maya@example.test',
    companyName: 'Harbor Health',
    tagline: 'Giving care teams more time for patients',
    industry: ['healthcare', 'saas'],
    skills: ['design', 'operations'],
    city: 'Boston',
    country: 'USA',
  },
  {
    name: 'Nia Okafor',
    email: 'nia@example.test',
    companyName: 'Orbit Commerce',
    tagline: 'Less friction in independent retail',
    industry: ['e-commerce', 'logistics'],
    skills: ['operations', 'sales'],
    city: 'London',
    country: 'UK',
  },
  {
    name: 'Daniel Kim',
    email: 'daniel@example.test',
    companyName: 'Atlas Data',
    tagline: 'Clearer data for research teams',
    industry: ['data', 'ai'],
    skills: ['engineering', 'research'],
    city: 'Chicago',
    country: 'USA',
  },
];
export async function seed(store: Store, password: string) {
  const hash = await bcrypt.hash(password, 12);
  for (const { name, email, city, country, ...profile } of examples) {
    await store.founders.updateOne(
      { email },
      {
        $setOnInsert: {
          _id: new ObjectId(),
          name,
          email,
          password: hash,
          profile: profileSchema.parse({
            ...profile,
            description:
              'Demo profile for exploring founder discovery. This is a fictional company and account.',
            stage: 'seed',
            location: { city, country },
            lookingFor: ['co-founder'],
          }),
          preferences: preferencesSchema.parse({}),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
  }
  return examples.map((f) => f.email);
}
