import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  credentialsSchema,
  registerSchema,
  profileSchema,
  preferencesSchema,
  updateProfileSchema,
  discoveryQuerySchema,
  idSchema,
} from '../shared/contracts.js';
import { type Store, type FounderRecord, privateFounder } from './db.js';
import { auth } from './auth.js';
import { HttpError } from './errors.js';
import { discover, decide, listMatches, updateProfile } from './services.js';
import type { Config } from './config.js';

export function createApp(
  store: Store,
  config: Config,
  ready: () => Promise<void>,
) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use(
    helmet({
      strictTransportSecurity: config.production ? undefined : false,
      contentSecurityPolicy: {
        directives: {
          'upgrade-insecure-requests': config.production ? [] : null,
          'style-src': ["'self'"],
          'form-action': ["'self'"],
          'frame-ancestors': ["'none'"],
        },
      },
    }),
  );
  app.use((req, res, next) => {
    const requestId = randomUUID(),
      start = performance.now();
    res.setHeader('X-Request-Id', requestId);
    res.locals.requestId = requestId;
    res.on('finish', () =>
      console.log(
        JSON.stringify({
          event: 'request',
          requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Math.round(performance.now() - start),
        }),
      ),
    );
    next();
  });
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/ready', async (_req, res) => {
    try {
      await ready();
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ error: 'Database unavailable' });
    }
  });
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: 180,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many requests. Try again shortly.' },
    }),
  );
  app.use('/api', (req, _res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (
        req.headers.origin !== config.origin ||
        req.headers['x-requested-with'] !== 'FounderMatch'
      )
        throw new HttpError(403, 'Request origin not allowed');
      if (!req.is('application/json'))
        throw new HttpError(415, 'Use application/json');
    }
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  const session = auth(store, config);
  const authLimit = rateLimit({
    windowMs: 15 * 60000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
  });
  app.post('/api/auth/register', authLimit, async (req, res) => {
    const input = registerSchema.parse(req.body);
    const founder: FounderRecord = {
      _id: new ObjectId(),
      name: input.name,
      email: input.email,
      password: await bcrypt.hash(input.password, 12),
      profile: profileSchema.parse({}),
      preferences: preferencesSchema.parse({}),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await store.founders.insertOne(founder);
    await session.establish(req, res, founder);
    res.status(201).json(privateFounder(founder));
  });
  // Precomputed valid bcrypt hash keeps unknown-account checks on the same expensive path.
  const dummyHash = bcrypt.hashSync(randomUUID(), 12);
  const accountLimit = rateLimit({
    windowMs: 15 * 60000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) =>
      createHash('sha256').update(req.body.email).digest('hex'),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
  });
  app.post(
    '/api/auth/login',
    authLimit,
    (req, _res, next) => {
      req.body = credentialsSchema.parse(req.body);
      next();
    },
    accountLimit,
    async (req, res) => {
      const input = credentialsSchema.parse(req.body);
      const founder = await store.founders.findOne({ email: input.email });
      const valid = await bcrypt.compare(
        input.password,
        founder?.password ?? dummyHash,
      );
      if (!founder || !valid)
        throw new HttpError(401, 'Email or password is incorrect');
      await session.establish(req, res, founder);
      res.json(privateFounder(founder));
    },
  );
  app.post('/api/auth/logout', async (req, res) => {
    await session.logout(req, res);
    res.status(204).end();
  });
  app.get('/api/auth/me', async (req, res) => {
    const founder = await session.current(req);
    res.json(founder ? privateFounder(founder) : null);
  });
  app.use('/api', session.require);
  app.put('/api/founders/profile', async (req, res) =>
    res.json(
      await updateProfile(
        store,
        res.locals.founder._id,
        updateProfileSchema.parse(req.body),
      ),
    ),
  );
  app.get('/api/founders/discover', async (req, res) =>
    res.json(
      await discover(
        store,
        res.locals.founder,
        discoveryQuerySchema.parse(req.query),
      ),
    ),
  );
  app.post('/api/decisions/:id', async (req, res) => {
    const target = new ObjectId(idSchema.parse(req.params.id));
    const { decision } = z
      .object({ decision: z.enum(['like', 'pass']) })
      .strict()
      .parse(req.body);
    res.json(await decide(store, res.locals.founder._id, target, decision));
  });
  app.get('/api/matches', async (req, res) => {
    const { after } = z
      .object({
        after: z
          .string()
          .regex(/^[a-f0-9]{24}:[a-f0-9]{24}$/)
          .optional(),
      })
      .strict()
      .parse(req.query);
    res.json(await listMatches(store, res.locals.founder._id, after));
  });
  app.use('/api', () => {
    throw new HttpError(404, 'Endpoint not found');
  });
  const assets = resolve('dist/client');
  if (existsSync(resolve(assets, 'index.html'))) {
    app.use(
      '/assets',
      express.static(resolve(assets, 'assets'), {
        immutable: true,
        maxAge: '1y',
      }),
    );
    app.use(express.static(assets, { maxAge: 0 }));
    app.use('/assets', () => {
      throw new HttpError(404, 'Asset not found');
    });
    app.get('/{*path}', (_req, res) =>
      res.sendFile(resolve(assets, 'index.html')),
    );
  }
  const errors: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    void _next;
    let status = 500,
      message = 'Something went wrong. Please try again.';
    if (error instanceof HttpError) {
      status = error.status;
      message = error.message;
    } else if (error instanceof z.ZodError) {
      status = 400;
      message = error.issues
        .map((i) => (i.path.join('.') || 'Request') + ': ' + i.message)
        .join('; ');
    } else if (
      error instanceof Error &&
      'code' in error &&
      error.code === 11000
    ) {
      status = 409;
      message = 'Email already registered';
    } else if (error instanceof SyntaxError && 'body' in error) {
      status = 400;
      message = 'Invalid JSON';
    } else if (
      error instanceof Error &&
      'type' in error &&
      error.type === 'entity.too.large'
    ) {
      status = 413;
      message = 'Request body is too large';
    } else if (
      error instanceof Error &&
      'status' in error &&
      error.status === 415
    ) {
      status = 415;
      message = 'Unsupported request encoding';
    }
    if (status === 500)
      console.error(
        JSON.stringify({
          event: 'request_error',
          requestId: res.locals.requestId,
          error: error instanceof Error ? error.name : 'UnknownError',
          stack:
            error instanceof Error
              ? error.stack?.split('\n').slice(1).join('\n')
              : undefined,
        }),
      );
    res
      .status(status)
      .json({ error: message, requestId: res.locals.requestId });
  };
  app.use(errors);
  return app;
}
