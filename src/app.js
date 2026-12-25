import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import studentRoutes from './routes/student.routes.js';
import healthRoutes from './routes/health.routes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { publicUploadPath, uploadDirectory } from './config/uploads.js';
import AppError from './utils/AppError.js';
import { connectDatabase } from './config/database.js';

const app = express();
const defaultOrigins = [
  'http://localhost:5173',
  'https://srijon-school-client-side.vercel.app',
  'https://srijon-school-client-side-176sthijr.vercel.app',
];
const configuredOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOrigins = new Set([...defaultOrigins, ...configuredOrigins]);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new AppError('This origin is not allowed by the CORS policy.', 403));
  },
}));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.get('/', (_request, response) => {
  response.json({
    status: 'success',
    message: 'Srijon School API is running successfully.',
    healthCheck: '/api/health',
  });
});
app.use(publicUploadPath, express.static(uploadDirectory, { dotfiles: 'deny', index: false, maxAge: '1h' }));
app.use('/api', async (_request, _response, next) => {
  try {
    await connectDatabase();
    next();
  } catch {
    next(new AppError('Database connection is unavailable.', 503));
  }
});
app.use('/api/health', healthRoutes);
app.use('/api/students', studentRoutes);
app.use('/api', (_request, response, next) => {
  const error = new Error(`API route not found: ${_request.method} ${_request.originalUrl}`);
  error.statusCode = 404;
  next(error);
});
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
