import type { FounderRecord } from './db.js';
declare module 'express-serve-static-core' {
  interface Locals {
    founder: FounderRecord;
    requestId: string;
  }
}
