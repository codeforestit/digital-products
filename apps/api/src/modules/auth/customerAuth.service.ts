import mongoose from "mongoose";
import {
  ERROR_CODES,
  type CustomerLoginInput,
  type CustomerRegisterInput,
  type Locale,
} from "@digital-product/shared";
import { CustomerModel, type ICustomer } from "./customer.model";
import { SessionModel } from "./session.model";
import { AuthTokenModel } from "./authToken.model";
import { OrderModel } from "../orders/order.model";
import { enqueueEmailJob } from "../../queues/queue.producer";
import {
  generateRandomToken,
  hashPassword,
  hashToken,
  signCustomerAccessToken,
  signCustomerRefreshToken,
  verifyCustomerRefreshToken,
  verifyPassword,
} from "../../utils/crypto";
import { ConflictError, UnauthorizedError } from "../../utils/errors";

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ONE_TIME_TTL_MS = 15 * 60 * 1000;

export async function linkGuestOrdersToCustomer(
  customerId: mongoose.Types.ObjectId | string,
  email: string
): Promise<number> {
  const res = await OrderModel.updateMany(
    { customerEmail: email.trim().toLowerCase(), customerId: null },
    { $set: { customerId } }
  );
  return res.modifiedCount ?? 0;
}

async function issueCustomerSession(
  customer: ICustomer,
  userAgent?: string | null,
  ip?: string | null
) {
  const sessionId = new mongoose.Types.ObjectId();
  const refreshToken = signCustomerRefreshToken({
    sub: String(customer._id),
    sessionId: String(sessionId),
  });

  await SessionModel.create({
    _id: sessionId,
    userId: customer._id,
    userType: "customer",
    refreshTokenHash: hashToken(refreshToken),
    userAgent: userAgent ?? null,
    ip: ip ?? null,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    isRevoked: false,
  });

  customer.lastLogin = new Date();
  await customer.save();

  const accessToken = signCustomerAccessToken({
    sub: String(customer._id),
    email: customer.email,
  });

  return {
    customer: {
      _id: String(customer._id),
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      preferredLocale: customer.preferredLocale,
      marketingOptIn: customer.marketingOptIn,
    },
    accessToken,
    refreshToken,
  };
}

export async function registerCustomer(
  input: CustomerRegisterInput,
  meta: { userAgent?: string | null; ip?: string | null } = {}
) {
  const existing = await CustomerModel.findOne({ email: input.email });
  if (existing && existing.passwordHash) {
    throw new ConflictError(ERROR_CODES.VALIDATION_ERROR, "An account with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);
  const customer = existing
    ? await CustomerModel.findByIdAndUpdate(
        existing._id,
        {
          $set: {
            name: input.name,
            phone: input.phone,
            passwordHash,
            preferredLocale: input.preferredLocale,
            marketingOptIn: input.marketingOptIn,
          },
        },
        { new: true }
      )
    : await CustomerModel.create({
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash,
        preferredLocale: input.preferredLocale,
        marketingOptIn: input.marketingOptIn,
      });

  await linkGuestOrdersToCustomer(customer!._id as mongoose.Types.ObjectId, customer!.email);
  return issueCustomerSession(customer!, meta.userAgent, meta.ip);
}

export async function loginCustomer(
  input: CustomerLoginInput,
  meta: { userAgent?: string | null; ip?: string | null } = {}
) {
  const customer = await CustomerModel.findOne({ email: input.email });
  if (!customer || !customer.passwordHash) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid email or password");
  }

  const valid = await verifyPassword(input.password, customer.passwordHash);
  if (!valid) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid email or password");
  }

  await linkGuestOrdersToCustomer(customer._id as mongoose.Types.ObjectId, customer.email);
  return issueCustomerSession(customer, meta.userAgent, meta.ip);
}

export async function sendCustomerMagicLink(email: string, locale: Locale = "en"): Promise<void> {
  const rawToken = generateRandomToken(32);
  await AuthTokenModel.create({
    email: email.toLowerCase(),
    userType: "customer",
    purpose: "magic_link",
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + ONE_TIME_TTL_MS),
    usedAt: null,
  });

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  await enqueueEmailJob({
    triggerKey: "magic_link",
    recipientEmail: email.toLowerCase(),
    locale,
    mergeVariables: {
      magicLinkUrl: `${appUrl}/${locale}/account?magicToken=${rawToken}`,
    },
  });
}

export async function verifyCustomerMagicLink(
  rawToken: string,
  meta: { userAgent?: string | null; ip?: string | null } = {}
) {
  const authToken = await AuthTokenModel.findOne({
    tokenHash: hashToken(rawToken),
    userType: "customer",
    purpose: "magic_link",
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!authToken) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Invalid or expired magic link");
  }

  authToken.usedAt = new Date();
  await authToken.save();

  let customer = await CustomerModel.findOne({ email: authToken.email });
  if (!customer) {
    const pastOrder = await OrderModel.findOne({ customerEmail: authToken.email })
      .sort({ createdAt: -1 })
      .select("customerName customerPhone locale")
      .lean();

    customer = await CustomerModel.create({
      email: authToken.email,
      name: pastOrder?.customerName || "Customer",
      phone: pastOrder?.customerPhone || "01700000000",
      preferredLocale: pastOrder?.locale || "en",
      passwordHash: null,
    });
  }

  await linkGuestOrdersToCustomer(customer._id as mongoose.Types.ObjectId, customer.email);
  return issueCustomerSession(customer, meta.userAgent, meta.ip);
}

export async function forgotCustomerPassword(email: string): Promise<void> {
  const customer = await CustomerModel.findOne({ email: email.toLowerCase() }).lean();
  if (!customer) return;

  const rawToken = generateRandomToken(32);
  await AuthTokenModel.create({
    email: customer.email,
    userType: "customer",
    purpose: "password_reset",
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + ONE_TIME_TTL_MS),
    usedAt: null,
  });

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  await enqueueEmailJob({
    triggerKey: "password_reset",
    recipientEmail: customer.email,
    locale: customer.preferredLocale,
    mergeVariables: {
      resetUrl: `${appUrl}/${customer.preferredLocale}/account?resetToken=${rawToken}`,
    },
  });
}

export async function resetCustomerPassword(token: string, newPassword: string): Promise<void> {
  const authToken = await AuthTokenModel.findOne({
    tokenHash: hashToken(token),
    userType: "customer",
    purpose: "password_reset",
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!authToken) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Invalid or expired reset token");
  }

  const passwordHash = await hashPassword(newPassword);
  const customer = await CustomerModel.findOneAndUpdate(
    { email: authToken.email },
    { $set: { passwordHash } },
    { new: true }
  );

  if (!customer) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Customer account not found");
  }

  authToken.usedAt = new Date();
  await authToken.save();

  await SessionModel.updateMany(
    { userId: customer._id, userType: "customer" },
    { $set: { isRevoked: true } }
  );
}

export async function refreshCustomerSession(rawRefreshToken?: string) {
  if (!rawRefreshToken) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Refresh token required");
  }

  let payload;
  try {
    payload = verifyCustomerRefreshToken(rawRefreshToken);
  } catch {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Invalid refresh token");
  }

  const existing = await SessionModel.findOne({
    refreshTokenHash: hashToken(rawRefreshToken),
    userType: "customer",
  });
  if (!existing) {
    throw new UnauthorizedError(ERROR_CODES.TOKEN_REVOKED, "Session not found");
  }

  if (existing.isRevoked) {
    await SessionModel.updateMany(
      { userId: existing.userId, userType: "customer" },
      { $set: { isRevoked: true } }
    );
    throw new UnauthorizedError(ERROR_CODES.TOKEN_REVOKED, "Refresh token reuse detected");
  }

  existing.isRevoked = true;
  await existing.save();

  const customer = await CustomerModel.findById(payload.sub);
  if (!customer) {
    throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Customer not found");
  }

  return issueCustomerSession(customer);
}

export async function logoutCustomer(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  await SessionModel.updateOne(
    { refreshTokenHash: hashToken(rawRefreshToken), userType: "customer" },
    { $set: { isRevoked: true } }
  );
}
