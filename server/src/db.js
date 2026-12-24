import mongoose from 'mongoose';

let memoryServer;

export async function connectDb(uri) {
  mongoose.set('strictQuery', true);
  let target = uri;

  if (uri === 'memory') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    target = memoryServer.getUri();
    console.log('Using an in-memory MongoDB. Accounts reset when this process stops.');
  }

  await mongoose.connect(target);
}

export async function disconnectDb() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = undefined;
  }
}
