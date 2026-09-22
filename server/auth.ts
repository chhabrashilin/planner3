import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { Store, FounderRecord } from './db.js';
import type { Config } from './config.js';
import { HttpError } from './errors.js';
export const sessionHash = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const lifetime = 7 * 24 * 60 * 60 * 1000;
export function auth(store: Store, config: Config) {
  const cookieName = config.production ? '__Host-foundermatch' : 'foundermatch';
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.production,
    path: '/',
  };
  const token = (req: Request) => {
    const value = req.headers.cookie
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1);
    return value && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
  };
  const revoke = async (req: Request) => {
    const current = token(req);
    if (current) await store.sessions.deleteOne({ _id: sessionHash(current) });
  };
  const current = async (req: Request) => {
    const value = token(req);
    if (!value) return null;
    const session = await store.sessions.findOne({
      _id: sessionHash(value),
      expiresAt: { $gt: new Date() },
    });
    return session ? store.founders.findOne({ _id: session.founderId }) : null;
  };
  return {
    current,
    async establish(req: Request, res: Response, founder: FounderRecord) {
      await revoke(req);
      const value = randomBytes(32).toString('hex');
      await store.sessions.insertOne({
        _id: sessionHash(value),
        founderId: founder._id,
        expiresAt: new Date(Date.now() + lifetime),
      });
      res.cookie(cookieName, value, { ...cookieOptions, maxAge: lifetime });
    },
    async logout(req: Request, res: Response) {
      await revoke(req);
      res.clearCookie(cookieName, cookieOptions);
    },
    async require(req: Request, res: Response, next: NextFunction) {
      const founder = await current(req);
      if (!founder)
        throw new HttpError(401, 'Your session expired. Please sign in again');
      res.locals.founder = founder;
      next();
    },
  };
}
