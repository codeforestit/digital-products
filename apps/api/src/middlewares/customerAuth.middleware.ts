import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { ERROR_CODES, type Locale } from "@digital-product/shared";
import { CustomerModel } from "../modules/auth/customer.model";
import { verifyCustomerAccessToken } from "../utils/crypto";
import { UnauthorizedError } from "../utils/errors";

export interface AuthenticatedCustomer {
  _id: string;
  email: string;
  name: string;
  phone: string;
  preferredLocale: Locale;
  marketingOptIn: boolean;
}

declare global {
  namespace Express {
    interface Request {
      customer?: AuthenticatedCustomer;
    }
  }
}

export async function requireCustomer(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.customer_access_token as string | undefined;
    if (!token) {
      return next(new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Customer login required"));
    }

    let payload;
    try {
      payload = verifyCustomerAccessToken(token);
    } catch (err) {
      if (err instanceof jwt.TokenExpiredError) {
        return next(new UnauthorizedError(ERROR_CODES.TOKEN_EXPIRED, "Session expired"));
      }
      return next(new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid session token"));
    }

    const customer = await CustomerModel.findById(payload.sub)
      .select("email name phone preferredLocale marketingOptIn")
      .lean();

    if (!customer) {
      return next(new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Customer account not found"));
    }

    req.customer = {
      _id: String(customer._id),
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
      preferredLocale: customer.preferredLocale,
      marketingOptIn: customer.marketingOptIn,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}
