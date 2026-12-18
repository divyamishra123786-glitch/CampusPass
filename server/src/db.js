const dns = require('dns');
const mongoose = require('mongoose');

const PUBLIC_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];

function isSrvDnsFailure(uri, err) {
  if (!uri.startsWith('mongodb+srv://') || !err || !err.message) return false;
  return /querySrv\s+(ECONNREFUSED|ESERVFAIL|ETIMEOUT|ENOTFOUND)/i.test(err.message);
}

/**
 * Connect to MongoDB using Mongoose.
 * Throws a clear error if the connection fails so the server can exit cleanly.
 * On networks where the default DNS resolver rejects SRV lookups (common on Windows),
 * retries once with public DNS resolvers.
 */
async function connectDB(uri) {
  if (!uri) {
    throw new Error('Cannot connect to MongoDB: connection URI is missing.');
  }
  try {
    await mongoose.connect(uri);
    return mongoose.connection;
  } catch (err) {
    if (isSrvDnsFailure(uri, err)) {
      try {
        dns.setServers(PUBLIC_DNS_SERVERS);
        await mongoose.connect(uri);
        return mongoose.connection;
      } catch (retryErr) {
        throw new Error(`MongoDB connection failed: ${retryErr.message}`);
      }
    }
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
