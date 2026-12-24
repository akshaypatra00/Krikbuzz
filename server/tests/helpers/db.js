import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

let memory;

export async function connectTestDb() {
  memory = await MongoMemoryServer.create();
  await mongoose.connect(memory.getUri());
}

export async function clearDb() {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
}

export async function disconnectTestDb() {
  await mongoose.disconnect();
  if (memory) {
    await memory.stop();
    memory = undefined;
  }
}
