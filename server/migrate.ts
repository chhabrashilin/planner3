import { readConfig } from './config.js';
import { connect } from './db.js';
import { migrate } from './migrations.js';
const { client, db } = await connect(readConfig().uri);
try {
  await migrate(db);
  console.log('Database migrations complete');
} finally {
  await client.close();
}
