import 'dotenv/config';
import { z } from 'zod';
export function readConfig(env = process.env) {
  const value = z
    .object({
      NODE_ENV: z
        .enum(['development', 'test', 'production'])
        .default('development'),
      PORT: z.coerce.number().int().min(1).max(65535).default(5000),
      MONGODB_URI: z
        .string()
        .min(1, 'MONGODB_URI is required; run a persistent MongoDB instance'),
      APP_ORIGIN: z.url().default('http://localhost:3000'),
      TRUST_PROXY: z.enum(['0', '1']).default('0'),
    })
    .parse(env);
  const origin = new URL(value.APP_ORIGIN);
  if (origin.origin !== value.APP_ORIGIN)
    throw new Error(
      'APP_ORIGIN must be an origin without a trailing slash or path',
    );
  if (value.NODE_ENV === 'production' && origin.protocol !== 'https:')
    throw new Error('Production APP_ORIGIN must use HTTPS');
  return {
    port: value.PORT,
    uri: value.MONGODB_URI,
    origin: value.APP_ORIGIN,
    production: value.NODE_ENV === 'production',
    trustProxy: value.TRUST_PROXY === '1',
  };
}
export type Config = ReturnType<typeof readConfig>;
