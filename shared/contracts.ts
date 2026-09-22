import { z } from 'zod';
import { stages } from './constants.js';
export { stages } from './constants.js';
const text = (max: number) => z.string().trim().max(max);
const tags = z
  .array(text(50).min(1).toLowerCase())
  .max(12)
  .transform((v) => [...new Set(v)]);
const link = z.union([
  z.literal(''),
  z
    .url()
    .max(500)
    .refine((v) => {
      if (!URL.canParse(v)) return false;
      const url = new URL(v);
      return (
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password
      );
    }, 'Use an http or https URL without embedded credentials'),
]);
export const profileSchema = z
  .object({
    companyName: text(120).default(''),
    tagline: text(180).default(''),
    description: text(2000).default(''),
    industry: tags.default([]),
    stage: z.enum(stages).default('idea'),
    location: z
      .object({ city: text(100).default(''), country: text(100).default('') })
      .default({ city: '', country: '' }),
    skills: tags.default([]),
    lookingFor: tags.default([]),
    website: link.default(''),
    linkedin: link.default(''),
  })
  .strict();
export const preferencesSchema = z
  .object({
    minStage: z.enum(stages).default('idea'),
    maxStage: z.enum(stages).default('growth'),
    industries: tags.default([]),
  })
  .strict()
  .refine(
    (v) => stages.indexOf(v.minStage) <= stages.indexOf(v.maxStage),
    'Minimum stage must precede maximum stage',
  );
export const credentialsSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    password: z.string().min(1).max(72),
  })
  .strict();
export const registerSchema = credentialsSchema.extend({
  name: text(100).min(2),
  password: z
    .string()
    .min(12)
    .max(72)
    .refine(
      (v) => new TextEncoder().encode(v).length <= 72,
      'Password must be at most 72 bytes',
    ),
});
export const updateProfileSchema = z
  .object({
    name: text(100).min(2),
    profile: profileSchema,
    preferences: preferencesSchema,
  })
  .strict();
export const idSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid founder ID');
export const discoveryQuerySchema = z
  .object({
    after: idSchema.optional(),
    industry: text(50).toLowerCase().optional(),
    stage: z.enum(stages).optional(),
  })
  .strict();
export type Profile = z.infer<typeof profileSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type PublicFounder = { id: string; name: string; profile: Profile };
export type User = PublicFounder & { email: string; preferences: Preferences };
export type Candidate = PublicFounder & { score: number };
export type Page<T> = { items: T[]; nextCursor: string | null };
export type Match = {
  id: string;
  founder: PublicFounder & { email: string };
  matchedAt: string;
};
