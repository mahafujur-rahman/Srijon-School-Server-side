import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/database.js';
import { ensureUploadDirectory } from './config/uploads.js';

const port = Number(process.env.PORT) || 5000;

try {
  await connectDatabase();
  await ensureUploadDirectory();
  app.listen(port, () => {
    console.info(`Srijon School API listening on port ${port}.`);
  });
} catch (error) {
  console.error('Failed to start the API:', error.message);
  process.exit(1);
}
