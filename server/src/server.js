import { createServer } from 'http';
import { createApp } from './app.js';
import { getConfig } from './config.js';
import { connectDb } from './db.js';
import { seedDemoMatch } from './services/seed.js';
import { startSimulator } from './services/simulator.js';
import { attachWebSocket } from './ws/hub.js';

const { port, mongoUri } = getConfig();
const app = createApp();
const server = createServer(app);

await connectDb(mongoUri);
await seedDemoMatch();
attachWebSocket(server);

server.listen(port, async () => {
  const database = mongoUri === 'memory' ? 'in-memory MongoDB' : 'MongoDB server';
  console.log(`Krikbuzz API listening on ${port} (${database})`);
  try {
    await startSimulator();
  } catch (err) {
    console.error('Simulator failed to start', err);
  }
});
