import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import type { PresignUploadInput } from "@digital-product/shared";
import { env } from "../config/env";
import {
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "../utils/errors";
import { ERROR_CODES } from "@digital-product/shared";

const MAX_PRIVATE_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_PUBLIC_BYTES = 10 * 1024 * 1024;

interface LocalStorageTokenPayload {
  action: "upload" | "download";
  bucketType: "private" | "public";
  fileKey: string;
  maxBytes?: number;
  downloadFileName?: string;
  exp: number;
}

export function getLocalStorageRoot(): string {
  return path.resolve(process.cwd(), "uploads");
}

function resolveSafeDiskPath(bucketType: "private" | "public", fileKey: string): string {
  const safeBase = path.basename(fileKey);
  if (!safeBase || safeBase === "." || safeBase === "..") {
    throw new ValidationError("Invalid file key");
  }
  return path.join(getLocalStorageRoot(), bucketType, safeBase);
}

function signStorageToken(payload: LocalStorageTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.ADMIN_JWT_SECRET)
    .update(encoded, "utf8")
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyStorageToken(token: string): LocalStorageTokenPayload {
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid storage token");
  }

  const expectedSig = crypto
    .createHmac("sha256", env.ADMIN_JWT_SECRET)
    .update(encoded, "utf8")
    .digest("base64url");

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid storage token signature");
  }

  const payload = JSON.parse(
    Buffer.from(encoded, "base64url").toString("utf8")
  ) as LocalStorageTokenPayload;

  if (!payload.exp || payload.exp < Date.now()) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Storage token expired");
  }

  return payload;
}

export function createLocalPresignedUploadUrl(
  input: PresignUploadInput,
  fileKey: string
): { uploadUrl: string; fileKey: string; publicUrl?: string } {
  const token = signStorageToken({
    action: "upload",
    bucketType: input.bucketType,
    fileKey,
    maxBytes: input.bucketType === "private" ? MAX_PRIVATE_BYTES : MAX_PUBLIC_BYTES,
    exp: Date.now() + 10 * 60 * 1000, // 10 minutes
  });

  const baseName = path.basename(fileKey);
  const appBase = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return {
    uploadUrl: `/api/v1/admin/uploads/local?token=${encodeURIComponent(token)}`,
    fileKey,
    ...(input.bucketType === "public"
      ? { publicUrl: `${appBase}/api/v1/uploads/public/${encodeURIComponent(baseName)}` }
      : {}),
  };
}

export function createLocalPresignedDownloadUrl(
  fileKey: string,
  downloadFileName?: string
): string {
  const diskPath = resolveSafeDiskPath("private", fileKey);
  if (!fs.existsSync(diskPath)) {
    throw new ServiceUnavailableError("Digital file is temporarily unavailable");
  }

  const token = signStorageToken({
    action: "download",
    bucketType: "private",
    fileKey,
    downloadFileName,
    exp: Date.now() + 5 * 60 * 1000, // 5 minutes
  });

  return `/api/v1/downloads/local-file?token=${encodeURIComponent(token)}`;
}

export async function handleLocalFileUploadStream(req: Request, res: Response): Promise<void> {
  const token = typeof req.query.token === "string" ? req.query.token : "";
  const payload = verifyStorageToken(token);
  if (payload.action !== "upload") {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid upload token");
  }

  const maxBytes = payload.maxBytes ?? MAX_PUBLIC_BYTES;
  const contentLength = Number(req.header("content-length") || 0);
  if (contentLength > maxBytes) {
    throw new ValidationError("File exceeds maximum allowed size");
  }

  const destPath = resolveSafeDiskPath(payload.bucketType, payload.fileKey);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });

  await new Promise<void>((resolve, reject) => {
    let written = 0;
    const writeStream = fs.createWriteStream(destPath);

    req.on("data", (chunk: Buffer) => {
      written += chunk.length;
      if (written > maxBytes) {
        req.destroy();
        writeStream.destroy();
        fs.unlink(destPath, () => undefined);
        reject(new ValidationError("Uploaded file exceeds maximum allowed size"));
      }
    });

    req.on("error", (err) => {
      writeStream.destroy();
      fs.unlink(destPath, () => undefined);
      reject(err);
    });

    writeStream.on("error", (err) => {
      fs.unlink(destPath, () => undefined);
      reject(err);
    });

    writeStream.on("finish", () => resolve());
    req.pipe(writeStream);
  });

  res.status(200).json({
    success: true,
    data: { fileKey: payload.fileKey },
  });
}

export function handleLocalFileDownload(req: Request, res: Response): void {
  const token = typeof req.query.token === "string" ? req.query.token : "";
  const payload = verifyStorageToken(token);
  if (payload.action !== "download") {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid download token");
  }

  const diskPath = resolveSafeDiskPath("private", payload.fileKey);
  if (!fs.existsSync(diskPath)) {
    throw new ServiceUnavailableError("Digital file is temporarily unavailable");
  }

  const downloadName = payload.downloadFileName
    ? path.basename(payload.downloadFileName)
    : path.basename(payload.fileKey);

  res.setHeader("Content-Disposition", `attachment; filename="${downloadName}"`);
  res.sendFile(diskPath);
}

export function handlePublicMediaServe(req: Request, res: Response): void {
  const safeName = path.basename(String(req.params.filename ?? ""));
  if (!safeName || safeName === "." || safeName === "..") {
    throw new NotFoundError("Media file not found");
  }

  const diskPath = path.join(getLocalStorageRoot(), "public", safeName);
  if (!fs.existsSync(diskPath)) {
    throw new NotFoundError("Media file not found");
  }

  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.sendFile(diskPath);
}
