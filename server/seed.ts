import { readConfig } from './config.js';
import { connect } from './db.js';
import { seed } from './fixtures.js';
import { registerSchema } from '../shared/contracts.js';
const config = readConfig();
if (config.production)
  throw new Error('Demo seeding is disabled in production');
const password = registerSchema.shape.password.parse(process.env.DEMO_PASSWORD);
const { client, db, store } = await connect(config.uri);
try {
  if (!(await db.collection('migrations').findOne({ name: '001-foundation' })))
    throw new Error('Run db:migrate first');
  console.log(
    'Demo accounts (existing accounts unchanged):',
    await seed(store, password),
  );
} finally {
  await client.close();
}
