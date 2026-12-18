const path = require('path');
const dotenv = require('dotenv');

// Load .env from repository root if present, then fall back to cwd
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

/**
 * Parse TRUST_PROXY env var into an Express-compatible trust proxy value.
 * Supports boolean strings ("true"/"false"), numeric hop counts ("1"), or false.
 */
function parseTrustProxy(raw) {
  if (!raw || raw === '0' || raw === 'false') return false;
  if (raw === 'true') return 1;
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 0) return num;
  return raw;
}

/**
 * Parse comma-separated ORGANIZER_EMAILS into a normalized Set of lowercase emails.
 */
function parseOrganizerEmails(raw) {
  if (!raw || typeof raw !== 'string') return new Set();
  return new Set(
    raw
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

/**
 * Read and validate required configuration.
 * Throws an Error with a clear message if required variables are missing or invalid.
 */
function getConfig({ requireDb = true } = {}) {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = Number(process.env.PORT) || 3000;
  const mongoUri = process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : '';
  const jwtSecret = process.env.JWT_SECRET || '';
  const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
  const organizerEmails = parseOrganizerEmails(process.env.ORGANIZER_EMAILS);

  if (requireDb && !mongoUri) {
    throw new Error('FATAL: MONGODB_URI environment variable is required.');
  }

  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error(
      'FATAL: JWT_SECRET environment variable is required and must be at least 32 characters long.'
    );
  }

  return {
    nodeEnv,
    isProd: nodeEnv === 'production',
    port,
    mongoUri,
    jwtSecret,
    trustProxy,
    organizerEmails,
  };
}

module.exports = {
  getConfig,
  parseOrganizerEmails,
  parseTrustProxy,
};
