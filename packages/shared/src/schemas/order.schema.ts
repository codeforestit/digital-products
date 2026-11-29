import { z } from "zod";
import { BD_PHONE_REGEX, TRX_ID_REGEX, normalizeBdPhone, normalizeTrxId } from "../constants/regex";

export const orderItemInputSchema = z.object({
  productId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId"),
});

export const createOrderSchema = z
  .object({
    items: z.array(orderItemInputSchema).min(1, "Order must contain at least 1 item"),
    customerName: z.string().trim().min(2, "Name must be at least 2 characters"),
    customerEmail: z.string().trim().email("Invalid email address").toLowerCase(),
    customerPhone: z
      .string()
      .trim()
      .regex(BD_PHONE_REGEX, "Invalid Bangladeshi phone number (e.g. 017XXXXXXXX)")
      .transform(normalizeBdPhone),
    locale: z.enum(["en", "bn"]).default("en"),
    couponCode: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .nullable()
      .optional(),
    paymentMode: z.enum(["automated", "manual", "free"]),
    paymentMethod: z.enum(["bkash", "nagad", "rocket", "uddoktapay", "sslcommerz", "aamarpay", "free"]),
    senderNumber: z
      .string()
      .trim()
      .regex(BD_PHONE_REGEX, "Invalid sender phone number")
      .transform(normalizeBdPhone)
      .nullable()
      .optional(),
    transactionId: z
      .string()
      .trim()
      .regex(TRX_ID_REGEX, "Invalid TrxID format (6-30 uppercase alphanumeric characters)")
      .transform(normalizeTrxId)
      .nullable()
      .optional(),
    marketingOptIn: z.boolean().default(false),
  })
  .refine(
    (data) => {
      if (data.paymentMode === "manual") {
        return !!data.senderNumber && !!data.transactionId;
      }
      return true;
    },
    {
      message: "Sender phone number and Transaction ID (TrxID) are required for manual payments",
      path: ["transactionId"],
    }
  );

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderLookupSchema = z.object({
  orderNumber: z.string().trim().min(5, "Order number is required"),
  contact: z.string().trim().min(3, "Contact email or phone is required"),
});

export type OrderLookupInput = z.infer<typeof orderLookupSchema>;

export const rejectOrderSchema = z.object({
  rejectionReason: z.string().trim().min(3, "Rejection reason is required"),
});

export type RejectOrderInput = z.infer<typeof rejectOrderSchema>;

export const refundOrderSchema = z.object({
  reason: z.string().trim().min(3, "Refund reason is required"),
});

export type RefundOrderInput = z.infer<typeof refundOrderSchema>;
