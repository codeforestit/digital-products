import crypto from "node:crypto";
import {
  emailTriggerKeys,
  ERROR_CODES,
  type AdminRole,
  type EmailTriggerKey,
  type Locale,
  type SendTestEmailInput,
  type UpdateEmailTemplateInput,
} from "@digital-product/shared";
import { CustomerModel } from "../auth/customer.model";
import { recordAuditLog } from "../settings/audit.service";
import { logger } from "../../config/logger";
import { NotFoundError, UnauthorizedError, ValidationError } from "../../utils/errors";
import { DEFAULT_EMAIL_TEMPLATES } from "./defaultTemplates";
import { EmailLogModel } from "./emailLog.model";
import { EmailTemplateModel } from "./emailTemplate.model";
import { createMailTransporter } from "./mail.transport";
import {
  compileAndRenderTemplate,
  signUnsubscribeToken,
  validateHandlebarsSyntax,
} from "./template.compiler";

export interface EmailActor {
  actorId: string;
  actorRole: AdminRole;
  ip?: string | null;
}

const TRANSACTIONAL_TRIGGERS = new Set<EmailTriggerKey>([
  "order_confirmation",
  "order_rejected",
  "order_expired",
  "link_regenerated",
  "magic_link",
  "password_reset",
]);

function assertValidTriggerKey(key: string): EmailTriggerKey {
  if (!(emailTriggerKeys as readonly string[]).includes(key)) {
    throw new ValidationError(`Unsupported email triggerKey: ${key}`);
  }
  return key as EmailTriggerKey;
}

export async function seedDefaultEmailTemplates(): Promise<number> {
  let seeded = 0;
  for (const tpl of DEFAULT_EMAIL_TEMPLATES) {
    const exists = await EmailTemplateModel.exists({ triggerKey: tpl.triggerKey });
    if (!exists) {
      await EmailTemplateModel.create(tpl);
      seeded++;
    }
  }
  return seeded;
}

export async function getEmailTemplate(rawTriggerKey: string) {
  const triggerKey = assertValidTriggerKey(rawTriggerKey);
  const doc = await EmailTemplateModel.findOne({ triggerKey }).lean();
  if (doc) return doc;

  const fallback = DEFAULT_EMAIL_TEMPLATES.find((t) => t.triggerKey === triggerKey);
  if (!fallback) {
    throw new NotFoundError(`Email template ${triggerKey} not found`);
  }
  return fallback;
}

export async function upsertEmailTemplate(
  rawTriggerKey: string,
  input: UpdateEmailTemplateInput,
  actor: EmailActor
) {
  const triggerKey = assertValidTriggerKey(rawTriggerKey);

  validateHandlebarsSyntax(input.subject);
  validateHandlebarsSyntax(input.htmlBody);
  if (input.subjectBn) validateHandlebarsSyntax(input.subjectBn);
  if (input.htmlBodyBn) validateHandlebarsSyntax(input.htmlBodyBn);

  const updated = await EmailTemplateModel.findOneAndUpdate(
    { triggerKey },
    { $set: { ...input, triggerKey } },
    { upsert: true, new: true, runValidators: true }
  ).lean();

  await recordAuditLog({
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    action: "EMAIL_TEMPLATE_UPDATED",
    targetType: "emailTemplate",
    targetId: triggerKey,
    ip: actor.ip ?? null,
  });

  return updated;
}

export async function sendTestEmail(rawTriggerKey: string, input: SendTestEmailInput) {
  const tpl = await getEmailTemplate(rawTriggerKey);
  const useBn = input.locale === "bn" && tpl.subjectBn && tpl.htmlBodyBn;

  const sampleVars: Record<string, unknown> = {
    customerName: "Test Buyer",
    orderNumber: "ORD-20261127-TEST01",
    totalAmount: 999,
    rejectionReason: "Sample rejection reason",
    couponCode: "FLASH20",
    downloadLink: `${process.env.NEXT_PUBLIC_APP_URL || "https://example.com"}/api/v1/downloads/sample`,
    downloadLinks: [
      {
        url: `${process.env.NEXT_PUBLIC_APP_URL || "https://example.com"}/api/v1/downloads/sample`,
        expiresAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      },
    ],
    expiresAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
    unsubscribeUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://example.com"}/api/v1/account/unsubscribe?token=${signUnsubscribeToken(input.recipientEmail)}`,
  };

  const { renderedSubject, renderedHtml } = compileAndRenderTemplate({
    subject: useBn ? (tpl.subjectBn as string) : tpl.subject,
    htmlBody: useBn ? (tpl.htmlBodyBn as string) : tpl.htmlBody,
    mergeVariables: sampleVars,
  });

  const { transporter, fromAddress } = await createMailTransporter();
  const info = await transporter.sendMail({
    from: fromAddress,
    to: input.recipientEmail,
    subject: `[TEST] ${renderedSubject}`,
    html: renderedHtml,
  });

  await EmailLogModel.create({
    recipientEmail: input.recipientEmail,
    triggerKey: tpl.triggerKey,
    subject: `[TEST] ${renderedSubject}`,
    status: "sent",
    providerMessageId: info.messageId ?? null,
    sentAt: new Date(),
  });

  return { sent: true, messageId: info.messageId };
}

export interface EmailJobPayload {
  triggerKey: EmailTriggerKey;
  recipientEmail: string;
  locale?: Locale;
  orderId?: string | null;
  mergeVariables?: Record<string, unknown>;
}

export async function processEmailJob(
  payload: EmailJobPayload,
  retryCount = 0
): Promise<void> {
  const email = payload.recipientEmail.trim().toLowerCase();
  const customer = await CustomerModel.findOne({ email })
    .select("isSuppressed marketingOptIn")
    .lean();

  if (customer?.isSuppressed) {
    logger.warn("Skipping email dispatch to suppressed address", { email });
    return;
  }

  if (!TRANSACTIONAL_TRIGGERS.has(payload.triggerKey) && customer && !customer.marketingOptIn) {
    logger.info("Skipping promotional email due to marketingOptIn=false", {
      email,
      triggerKey: payload.triggerKey,
    });
    return;
  }

  const tpl = await getEmailTemplate(payload.triggerKey);
  if (!tpl.isEnabled) return;

  const useBn = payload.locale === "bn" && tpl.subjectBn && tpl.htmlBodyBn;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  const unsubToken = signUnsubscribeToken(email);

  const { renderedSubject, renderedHtml } = compileAndRenderTemplate({
    subject: useBn ? (tpl.subjectBn as string) : tpl.subject,
    htmlBody: useBn ? (tpl.htmlBodyBn as string) : tpl.htmlBody,
    mergeVariables: {
      ...(payload.mergeVariables ?? {}),
      unsubscribeUrl: `${appUrl}/api/v1/account/unsubscribe?token=${unsubToken}`,
    },
  });

  try {
    const { transporter, fromAddress } = await createMailTransporter();
    const info = await transporter.sendMail({
      from: fromAddress,
      to: email,
      subject: renderedSubject,
      html: renderedHtml,
    });

    await EmailLogModel.create({
      recipientEmail: email,
      triggerKey: payload.triggerKey,
      orderId: payload.orderId ?? null,
      subject: renderedSubject,
      status: "sent",
      providerMessageId: info.messageId ?? null,
      retryCount,
      sentAt: new Date(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await EmailLogModel.create({
      recipientEmail: email,
      triggerKey: payload.triggerKey,
      orderId: payload.orderId ?? null,
      subject: renderedSubject,
      status: "failed",
      errorMessage: message,
      retryCount,
    });
    throw err;
  }
}

export async function listEmailLogs(query: {
  status?: string;
  triggerKey?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const filter: Record<string, unknown> = {};

  if (query.status) filter.status = query.status;
  if (query.triggerKey) filter.triggerKey = query.triggerKey;

  const [items, total] = await Promise.all([
    EmailLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    EmailLogModel.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function handleBounceWebhook(params: {
  rawBody: Buffer;
  webhookSecretHeader?: string;
}): Promise<{ suppressedEmails: string[] }> {
  const expectedSecret = process.env.EMAIL_BOUNCE_WEBHOOK_SECRET;
  if (expectedSecret) {
    const received = params.webhookSecretHeader || "";
    const a = Buffer.from(received, "utf8");
    const b = Buffer.from(expectedSecret, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new UnauthorizedError(ERROR_CODES.AUTH_REQUIRED, "Invalid bounce webhook signature");
    }
  }

  const parsed = JSON.parse(params.rawBody.toString("utf8")) as {
    // Supports direct Postmark/generic bounce payload and AWS SNS Notification envelope
    Type?: string;
    Message?: string;
    Email?: string;
    RecordType?: string;
    bounce?: { bouncedRecipients?: Array<{ emailAddress?: string }> };
    complaint?: { complainedRecipients?: Array<{ emailAddress?: string }> };
  };

  let bodyObj = parsed;
  if (parsed.Type === "Notification" && typeof parsed.Message === "string") {
    bodyObj = JSON.parse(parsed.Message) as typeof parsed;
  }

  const emails = new Set<string>();
  if (bodyObj.Email) {
    emails.add(bodyObj.Email.trim().toLowerCase());
  }
  for (const r of bodyObj.bounce?.bouncedRecipients ?? []) {
    if (r.emailAddress) emails.add(r.emailAddress.trim().toLowerCase());
  }
  for (const r of bodyObj.complaint?.complainedRecipients ?? []) {
    if (r.emailAddress) emails.add(r.emailAddress.trim().toLowerCase());
  }

  const suppressedEmails = [...emails];
  if (suppressedEmails.length > 0) {
    await Promise.all([
      CustomerModel.updateMany(
        { email: { $in: suppressedEmails } },
        { $set: { isSuppressed: true } }
      ),
      EmailLogModel.updateMany(
        { recipientEmail: { $in: suppressedEmails } },
        { $set: { status: "bounced" } }
      ),
    ]);
  }

  return { suppressedEmails };
}
