import { z } from "zod";
import { BD_PHONE_REGEX, normalizeBdPhone } from "../constants/regex";

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const adminForgotPasswordSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
});

export type AdminForgotPasswordInput = z.infer<typeof adminForgotPasswordSchema>;

export const adminResetPasswordSchema = z.object({
  token: z.string().min(1, "Token is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordSchema>;

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(BD_PHONE_REGEX, "Invalid Bangladeshi phone number (e.g. 01712345678)")
    .transform(normalizeBdPhone),
  password: z.string().min(6, "Password must be at least 6 characters"),
  preferredLocale: z.enum(["en", "bn"]).default("en"),
  marketingOptIn: z.boolean().default(false),
});

export type CustomerRegisterInput = z.infer<typeof customerRegisterSchema>;

export const customerLoginSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export type CustomerLoginInput = z.infer<typeof customerLoginSchema>;

export const customerMagicLinkSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  locale: z.enum(["en", "bn"]).default("en"),
});

export type CustomerMagicLinkInput = z.infer<typeof customerMagicLinkSchema>;

export const customerMagicLinkVerifySchema = z.object({
  token: z.string().min(1, "Token is required"),
});

export type CustomerMagicLinkVerifyInput = z.infer<typeof customerMagicLinkVerifySchema>;

export const customerForgotPasswordSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
});

export type CustomerForgotPasswordInput = z.infer<typeof customerForgotPasswordSchema>;

export const customerResetPasswordSchema = z.object({
  token: z.string().min(1, "Token is required"),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

export type CustomerResetPasswordInput = z.infer<typeof customerResetPasswordSchema>;

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.literal("staff_verifier").default("staff_verifier"),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const updateStaffSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100).optional(),
  email: z.string().trim().email("Invalid email address").optional(),
  avatarUrl: z.string().trim().url("Invalid avatar URL").nullable().optional().or(z.literal("")),
  phone: z.string().trim().max(25).nullable().optional(),
  designation: z.string().trim().max(80).nullable().optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
  resetPassword: z.string().min(8, "Password must be at least 8 characters").optional(),
});

export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;
