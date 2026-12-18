import mongoose from 'mongoose';

/**
 * Connect to MongoDB using the configured URI.
 * @param {string} mongoUri
 */
export async function connectDB(mongoUri) {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not set in environment variables.');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB: ${mongoose.connection.name}`);
}
