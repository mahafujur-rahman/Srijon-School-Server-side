import mongoose from 'mongoose';

export async function connectDatabase(uri = process.env.MONGODB_URI) {
  const MONGODB_URI = uri;

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI must be set before the API can start.');
  }

  await mongoose.connect(MONGODB_URI);
  console.info('Connected to MongoDB.');
}
