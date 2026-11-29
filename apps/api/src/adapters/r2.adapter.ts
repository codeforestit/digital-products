import crypto from "node:crypto";
import path from "node:path";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { PresignUploadInput } from "@digital-product/shared";
import { env } from "../config/env";
import { ServiceUnavailableError, ValidationError } from "../utils/errors";

export const MAX_PRIVATE_FILE_SIZE = 2 * 1024 * 1024 * 1024; // 2 GB
export const MAX_PUBLIC_MEDIA_SIZE = 10 * 1024 * 1024; // 10 MB

const ALLOWED_PUBLIC_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

let r2Client: S3Client | null = null;

export function getR2Client(): S3Client {
  if (!r2Client) {
    r2Client = new S3Client({
      region: "auto",
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }
  return r2Client;
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, "-");
  return base.replace(/-+/g, "-").slice(0, 100) || "file";
}

export interface PresignUploadResult {
  uploadUrl: string;
  fileKey: string;
  publicUrl?: string;
}

export async function createPresignedUploadUrl(
  input: PresignUploadInput
): Promise<PresignUploadResult> {
  if (input.bucketType === "private") {
    if (input.fileSize > MAX_PRIVATE_FILE_SIZE) {
      throw new ValidationError("Private digital file exceeds 2 GB maximum limit");
    }
  } else {
    if (input.fileSize > MAX_PUBLIC_MEDIA_SIZE) {
      throw new ValidationError("Public media file exceeds 10 MB maximum limit");
    }
    if (!ALLOWED_PUBLIC_MIME_TYPES.has(input.contentType.toLowerCase())) {
      throw new ValidationError("Unsupported public image Content-Type");
    }
  }

  const uniqueId = crypto.randomUUID().slice(0, 12);
  const safeName = sanitizeFileName(input.fileName);
  const prefix = input.bucketType === "private" ? "products" : "media";
  const fileKey = `${prefix}/${uniqueId}-${safeName}`;
  const bucket =
    input.bucketType === "private" ? env.R2_PRIVATE_BUCKET : env.R2_PUBLIC_BUCKET;

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: fileKey,
    ContentType: input.contentType,
    ContentLength: input.fileSize,
  });

  const uploadUrl = await getSignedUrl(getR2Client(), command, { expiresIn: 600 });

  return {
    uploadUrl,
    fileKey,
    ...(input.bucketType === "public"
      ? { publicUrl: `${env.R2_PUBLIC_CDN_URL.replace(/\/$/, "")}/${fileKey}` }
      : {}),
  };
}

export async function createPresignedDownloadUrl(
  fileKey: string,
  downloadFileName?: string
): Promise<string> {
  const client = getR2Client();

  try {
    await client.send(
      new HeadObjectCommand({
        Bucket: env.R2_PRIVATE_BUCKET,
        Key: fileKey,
      })
    );
  } catch (err: unknown) {
    const errName = (err as { name?: string })?.name;
    if (errName === "NotFound" || errName === "NoSuchKey") {
      throw new ServiceUnavailableError("Digital file is temporarily unavailable");
    }
    throw new ServiceUnavailableError("Unable to access private file storage");
  }

  const command = new GetObjectCommand({
    Bucket: env.R2_PRIVATE_BUCKET,
    Key: fileKey,
    ...(downloadFileName
      ? { ResponseContentDisposition: `attachment; filename="${sanitizeFileName(downloadFileName)}"` }
      : {}),
  });

  return getSignedUrl(client, command, { expiresIn: 300 }); // 5 minutes
}
