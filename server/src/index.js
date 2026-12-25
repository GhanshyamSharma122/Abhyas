import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDb, disconnectDb } from './config/db.js';
import { ensureDataDirs } from './middlewares/upload.js';
import { startupJobs, startWorker, stopWorker } from './jobs/worker.js';
import { validateSamples } from './services/sample.service.js';
import { User } from './models/User.js';
import { Quiz } from './models/Quiz.js';
import { QnASet } from './models/QnASet.js';
import { Mistake } from './models/Mistake.js';
import { Job } from './models/Job.js';

const sampleErrors = validateSamples();
if (sampleErrors.length) {
  // eslint-disable-next-line no-console
  console.error(`Invalid sample fixture (server/fixtures/sample-sets.json):\n${sampleErrors.map((e) => `  - ${e}`).join('\n')}`);
  process.exit(1);
}

await connectDb();
await Promise.all([User.init(), Quiz.init(), QnASet.init(), Mistake.init(), Job.init()]);
ensureDataDirs();
await startupJobs();

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'Abhyas server listening');
});
startWorker();

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down');
  stopWorker();
  const force = setTimeout(() => process.exit(0), 5000);
  force.unref();
  server.close(async () => {
    await disconnectDb().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
