import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from './config.js';

let client;

function getClient() {
  if (!client) {
    client = new S3Client({
      region: config.s3.region,
      endpoint: config.s3.endpoint,
      forcePathStyle: config.s3.forcePathStyle,
      credentials:
        config.s3.accessKeyId && config.s3.secretAccessKey
          ? {
              accessKeyId: config.s3.accessKeyId,
              secretAccessKey: config.s3.secretAccessKey
            }
          : undefined
    });
  }
  return client;
}

export function ensureS3Configured() {
  if (!config.s3.bucket) {
    const error = new Error('S3_BUCKET is not configured.');
    error.status = 503;
    throw error;
  }
}

export async function createPresignedUpload({ key, contentType, metadata }) {
  ensureS3Configured();

  const command = new PutObjectCommand({
    Bucket: config.s3.bucket,
    Key: key,
    ContentType: contentType,
    Metadata: metadata,
    ServerSideEncryption: config.s3.serverSideEncryption || undefined,
    SSEKMSKeyId: config.s3.kmsKeyId
  });

  const uploadUrl = await getSignedUrl(getClient(), command, {
    expiresIn: config.s3.uploadExpiresSeconds
  });

  return {
    uploadUrl,
    bucket: config.s3.bucket,
    key,
    expiresIn: config.s3.uploadExpiresSeconds
  };
}
