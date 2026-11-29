import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { AdminRole } from "@digital-product/shared";
import { env } from "../config/env";

const AES_ALGORITHM = "aes-256-gcm";
const BCRYPT_ROUNDS = 12;

export interface AdminAccessJwtPayload {
  sub: string;
  role: AdminRole;
  tokenVersion: number;
}

export interface AdminRefreshJwtPayload {
  sub: string;
  sessionId: string;
}

/**
 * Encrypts sensitive secrets (CAPI token, SMTP password) at rest using AES-256-GCM.
 */
export function encryptSecret(plaintext: string): string {
  const key = Buffer.from(env.ENCRYPTION_KEY_32B, "hex");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret format");
  }
  const [ivHex, authTagHex, encryptedHex] = parts as [string, string, string];
  const key = Buffer.from(env.ENCRYPTION_KEY_32B, "hex");
  const decipher = crypto.createDecipheriv(AES_ALGORITHM, key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAdminAccessToken(payload: AdminAccessJwtPayload): string {
  return jwt.sign(payload, env.ADMIN_JWT_SECRET, { expiresIn: "1h" });
}

export function verifyAdminAccessToken(token: string): AdminAccessJwtPayload {
  return jwt.verify(token, env.ADMIN_JWT_SECRET) as AdminAccessJwtPayload;
}

export function signAdminRefreshToken(payload: AdminRefreshJwtPayload): string {
  return jwt.sign(payload, env.ADMIN_JWT_SECRET, { expiresIn: "7d" });
}

export function verifyAdminRefreshToken(token: string): AdminRefreshJwtPayload {
  return jwt.verify(token, env.ADMIN_JWT_SECRET) as AdminRefreshJwtPayload;
}

export interface CustomerAccessJwtPayload {
  sub: string;
  email: string;
}

export interface CustomerRefreshJwtPayload {
  sub: string;
  sessionId: string;
}

export function signCustomerAccessToken(payload: CustomerAccessJwtPayload): string {
  return jwt.sign(payload, env.CUSTOMER_JWT_SECRET, { expiresIn: "15m" });
}

export function verifyCustomerAccessToken(token: string): CustomerAccessJwtPayload {
  return jwt.verify(token, env.CUSTOMER_JWT_SECRET) as CustomerAccessJwtPayload;
}

export function signCustomerRefreshToken(payload: CustomerRefreshJwtPayload): string {
  return jwt.sign(payload, env.CUSTOMER_JWT_SECRET, { expiresIn: "30d" });
}

export function verifyCustomerRefreshToken(token: string): CustomerRefreshJwtPayload {
  return jwt.verify(token, env.CUSTOMER_JWT_SECRET) as CustomerRefreshJwtPayload;
}
