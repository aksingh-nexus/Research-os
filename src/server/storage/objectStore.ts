import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getEnv } from "@/server/config/env";

const LOCAL_UPLOAD_DIR = path.join(process.cwd(), "uploads");

function useS3() {
  const env = getEnv();
  return Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
}

function s3Client() {
  const env = getEnv();
  return new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    },
    forcePathStyle: Boolean(env.S3_ENDPOINT),
  });
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  if (useS3()) {
    const env = getEnv();
    await s3Client().send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET!,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    return;
  }

  const filePath = path.join(LOCAL_UPLOAD_DIR, key);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, body);
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  if (useS3()) {
    const env = getEnv();
    const res = await s3Client().send(
      new GetObjectCommand({ Bucket: env.S3_BUCKET!, Key: key }),
    );
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) throw new Error("Empty object body");
    return Buffer.from(bytes);
  }

  return readFile(path.join(LOCAL_UPLOAD_DIR, key));
}

export async function deleteObject(key: string) {
  if (useS3()) {
    const env = getEnv();
    await s3Client().send(
      new DeleteObjectCommand({ Bucket: env.S3_BUCKET!, Key: key }),
    );
    return;
  }

  const filePath = path.join(LOCAL_UPLOAD_DIR, key);
  try {
    const { unlink } = await import("fs/promises");
    await unlink(filePath);
  } catch {
    // ignore missing local files
  }
}

export async function getUploadSignedUrl(key: string, contentType: string) {
  if (!useS3()) {
    return `${getEnv().NEXT_PUBLIC_APP_URL}/api/storage/local-upload?key=${encodeURIComponent(key)}`;
  }

  const env = getEnv();
  return getSignedUrl(
    s3Client(),
    new PutObjectCommand({
      Bucket: env.S3_BUCKET!,
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn: 900 },
  );
}

export function buildObjectKey(workspaceId: string, documentId: string, filename: string) {
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `workspaces/${workspaceId}/documents/${documentId}/${safe}`;
}
