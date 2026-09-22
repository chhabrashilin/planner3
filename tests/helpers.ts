import { MongoMemoryServer } from 'mongodb-memory-server';
export async function testDatabase() {
  const binary = process.env.MONGOMS_SYSTEM_BINARY
    ? { systemBinary: process.env.MONGOMS_SYSTEM_BINARY }
    : { version: '7.0.24' };
  return MongoMemoryServer.create({
    binary,
    instance: { storageEngine: 'wiredTiger' },
  });
}
