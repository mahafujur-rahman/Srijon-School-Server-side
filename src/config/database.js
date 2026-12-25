import mongoose from 'mongoose';

let connectionPromise;

export async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!uri) {
    throw new Error('MONGODB_URI must be set before the API can start.');
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
      .then(() => {
        console.info('Connected to MongoDB.');
        return mongoose.connection;
      })
      .finally(() => { connectionPromise = undefined; });
  }
  return connectionPromise;
}
