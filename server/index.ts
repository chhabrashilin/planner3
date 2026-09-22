import { createApp } from './app.js';
import { readConfig } from './config.js';
import { connect } from './db.js';
try {
  const config = readConfig();
  const { client, db, store } = await connect(config.uri);
  if (
    !(await db.collection('migrations').findOne({ name: '001-foundation' }))
  ) {
    await client.close();
    throw new Error(
      'Database is not initialized. Run npm run db:migrate before starting.',
    );
  }
  const app = createApp(store, config, async () => {
    await db.command({ ping: 1 }, { timeoutMS: 3000 });
  });
  const server = app.listen(config.port, () =>
    console.log(JSON.stringify({ event: 'listening', port: config.port })),
  );
  server.on('error', () => {
    console.error(
      JSON.stringify({ event: 'listen_failed', port: config.port }),
    );
    void client.close().finally(() => {
      process.exitCode = 1;
    });
  });
  server.requestTimeout = 20000;
  server.headersTimeout = 10000;
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    const timeout = setTimeout(() => {
      server.closeAllConnections();
      void client.close().finally(() => process.exit(1));
    }, 10000);
    timeout.unref();
    server.close(() => {
      void client.close().finally(() => {
        clearTimeout(timeout);
        process.exit(0);
      });
    });
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
} catch (error) {
  console.error(
    JSON.stringify({
      event: 'startup_failed',
      error:
        error instanceof Error
          ? error.message.replace(
              /mongodb(\+srv)?:\/\/[^\s]+/g,
              '[database URI]',
            )
          : 'Unknown error',
    }),
  );
  process.exitCode = 1;
}
