import { z } from "zod";

export const emailTriggerKeys = [
  "order_confirmation",
  "order_rejected",
  "order_expired",
  "link_regenerated",
  "magic_link",
  "password_reset",
  "abandoned_checkout",
  "post_purchase_cross_sell",
  "product_update",
] as const;

export type EmailTriggerKey = (typeof emailTriggerKeys)[number];

export const updateEmailTemplateSchema = z.object({
  name: z.string().trim().min(2, "Template name is required"),
  subject: z.string().trim().min(3, "Subject is required"),
  subjectBn: z.string().trim().optional(),
  htmlBody: z.string().trim().min(10, "HTML body is required"),
  htmlBodyBn: z.string().trim().optional(),
  delayMinutes: z.number().int().nonnegative().default(0),
  isEnabled: z.boolean().default(true),
});

export type UpdateEmailTemplateInput = z.infer<typeof updateEmailTemplateSchema>;

export const sendTestEmailSchema = z.object({
  recipientEmail: z.string().trim().email("Invalid email address").toLowerCase(),
  locale: z.enum(["en", "bn"]).default("en"),
});

export type SendTestEmailInput = z.infer<typeof sendTestEmailSchema>;
