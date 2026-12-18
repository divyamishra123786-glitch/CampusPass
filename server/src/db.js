const mongoose = require('mongoose');

/**
 * Connect to MongoDB using Mongoose.
 * Throws a clear error if the connection fails so the server can exit cleanly.
 */
async function connectDB(uri) {
  if (!uri) {
    throw new Error('Cannot connect to MongoDB: connection URI is missing.');
  }
  try {
    await mongoose.connect(uri);
    return mongoose.connection;
  } catch (err) {
    throw new Error(`MongoDB connection failed: ${err.message}`);
  }
}

/**
 * Gracefully close the MongoDB connection.
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
};
