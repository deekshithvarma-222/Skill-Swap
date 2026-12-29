const mongoose = require('mongoose');

/**
 * Connect strictly to process.env.MONGO_URI (MongoDB Atlas or configured MongoDB server).
 * Fails loudly if MONGO_URI is missing, contains placeholder values, or cannot connect.
 */
const connectDB = async () => {
  const uri = (process.env.MONGO_URI || '').trim();
  if (!uri) {
    throw new Error(
      'MONGO_URI is not defined in .env. Set MONGO_URI to your MongoDB Atlas connection string (mongodb+srv://...).'
    );
  }

  if (
    uri.includes('<username>') ||
    uri.includes('<password>') ||
    uri.includes('<cluster>')
  ) {
    throw new Error(
      'MONGO_URI in .env still contains placeholder values (<username>/<password>/<cluster>). Replace it with your real MongoDB Atlas URI.'
    );
  }

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

module.exports = connectDB;
