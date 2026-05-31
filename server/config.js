import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const parseList = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const isProduction = process.env.NODE_ENV === 'production';

export const config = {
  rootDir,
  isProduction,
  port: Number(process.env.PORT || 3001),
  host: process.env.SERVER_HOST || '0.0.0.0',
  clientOrigins: parseList(process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173,http://localhost:5173'),
  databasePath: process.env.DATABASE_PATH || path.join(rootDir, 'data', 'portal.sqlite'),
  sessionSecret:
    process.env.SESSION_SECRET ||
    (isProduction ? undefined : 'dev-only-change-me-before-production'),
  adminEmails: new Set(parseList(process.env.ADMIN_EMAILS).map((email) => email.toLowerCase())),
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackUrl:
      process.env.GOOGLE_CALLBACK_URL ||
      `http://127.0.0.1:${Number(process.env.PORT || 3001)}/api/auth/google/callback`
  },
  s3: {
    region: process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    bucket: process.env.S3_BUCKET,
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    uploadExpiresSeconds: Number(process.env.S3_UPLOAD_EXPIRES_SECONDS || 900),
    serverSideEncryption: process.env.S3_SERVER_SIDE_ENCRYPTION || 'AES256',
    kmsKeyId: process.env.S3_KMS_KEY_ID || undefined
  }
};

if (!config.sessionSecret) {
  throw new Error('SESSION_SECRET is required in production.');
}
