import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  ADMIN_JWT_SECRET: z.string().min(32, "ADMIN_JWT_SECRET must be at least 32 characters"),
  CUSTOMER_JWT_SECRET: z.string().min(32, "CUSTOMER_JWT_SECRET must be at least 32 characters"),
  ENCRYPTION_KEY_32B: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "ENCRYPTION_KEY_32B must be a 64-character hex string (32 bytes)"),
  STORAGE_DRIVER: z.enum(["auto", "r2", "local"]).default("auto"),
  R2_ACCOUNT_ID: z.string().default("your_cloudflare_account_id"),
  R2_ACCESS_KEY_ID: z.string().default("local"),
  R2_SECRET_ACCESS_KEY: z.string().default("local"),
  R2_PRIVATE_BUCKET: z.string().default("digital-products-private"),
  R2_PUBLIC_BUCKET: z.string().default("digital-products-public"),
  R2_PUBLIC_CDN_URL: z.string().default("http://localhost:5000"),
  NEXT_PUBLIC_APP_URL: z.string().url("NEXT_PUBLIC_APP_URL must be a valid URL"),
});

export type EnvConfig = z.infer<typeof envSchema>;

const TEST_DEFAULTS: Record<string, string> = {
  NODE_ENV: "test",
  PORT: "5000",
  MONGO_URI: "mongodb://localhost:27017/digital_product_test",
  REDIS_URL: "redis://localhost:6379",
  ADMIN_JWT_SECRET: "test_admin_jwt_secret_key_at_least_32_chars_long",
  CUSTOMER_JWT_SECRET: "test_customer_jwt_secret_key_at_least_32_chars",
  ENCRYPTION_KEY_32B: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  STORAGE_DRIVER: "r2",
  R2_ACCOUNT_ID: "test-account-id",
  R2_ACCESS_KEY_ID: "test-access-key",
  R2_SECRET_ACCESS_KEY: "test-secret-key",
  R2_PRIVATE_BUCKET: "test-private-bucket",
  R2_PUBLIC_BUCKET: "test-public-bucket",
  R2_PUBLIC_CDN_URL: "https://cdn.test.local",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
};

export function parseEnv(rawEnv: NodeJS.ProcessEnv): EnvConfig {
  const source =
    rawEnv.NODE_ENV === "test"
      ? { ...TEST_DEFAULTS, ...rawEnv }
      : rawEnv;

  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }
  return parsed.data;
}

export const env: EnvConfig = parseEnv(process.env);
