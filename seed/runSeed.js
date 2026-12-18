import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Product } from '../models/Product.js';
import { SEED_PRODUCTS, ensureSeedData } from './seedData.js';

async function run() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gadgetaura';
  await connectDB(uri);

  if (process.argv.includes('--reset-products')) {
    await Product.deleteMany({});
    await Product.insertMany(SEED_PRODUCTS);
    console.log('Reset and seeded products collection.');
  } else {
    await ensureSeedData();
  }

  await mongoose.disconnect();
  console.log('Seed completed.');
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
