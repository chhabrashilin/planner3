import { testDatabase } from '../tests/helpers.js';
import { connect } from '../server/db.js';
import { migrate } from '../server/migrations.js';
import { seed } from '../server/fixtures.js';
import { createApp } from '../server/app.js';
const mongo = await testDatabase();
const { client, db, store } = await connect(mongo.getUri());
await migrate(db);
await seed(store, 'browser-demo-password');
const port = 5100;
const server = createApp(
  store,
  {
    uri: mongo.getUri(),
    port,
    origin: 'http://127.0.0.1:5100',
    production: false,
    trustProxy: false,
  },
  async () => {
    await db.command({ ping: 1 });
  },
).listen(port, '127.0.0.1');
async function stop() {
  server.closeAllConnections();
  server.close();
  await client.close();
  await mongo.stop();
  process.exit(0);
}
process.on('SIGTERM', () => void stop());
process.on('SIGINT', () => void stop());
