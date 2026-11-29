import crypto from "node:crypto";
import Handlebars from "handlebars";
import { ERROR_CODES } from "@digital-product/shared";
import { env } from "../../config/env";
import { AppError } from "../../utils/errors";

export function validateHandlebarsSyntax(templateSource: string): void {
  try {
    Handlebars.precompile(templateSource);
  } catch (err) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_TEMPLATE_SYNTAX,
      `Invalid Handlebars template syntax: ${err instanceof Error ? err.message : "Unknown syntax error"}`
    );
  }
}

export function compileAndRenderTemplate(params: {
  subject: string;
  htmlBody: string;
  mergeVariables: Record<string, unknown>;
}): { renderedSubject: string; renderedHtml: string } {
  // Handlebars escapes {{var}} expressions by default to prevent HTML/XSS injection
  const subjectCompiled = Handlebars.compile(params.subject, { noEscape: false });
  const htmlCompiled = Handlebars.compile(params.htmlBody, { noEscape: false });

  return {
    renderedSubject: subjectCompiled(params.mergeVariables),
    renderedHtml: htmlCompiled(params.mergeVariables),
  };
}

export function signUnsubscribeToken(email: string): string {
  const normalized = email.trim().toLowerCase();
  const payloadB64 = Buffer.from(normalized, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.CUSTOMER_JWT_SECRET)
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, receivedSig] = parts as [string, string];

  const expectedSig = crypto
    .createHmac("sha256", env.CUSTOMER_JWT_SECRET)
    .update(payloadB64)
    .digest("base64url");

  const a = Buffer.from(receivedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  return Buffer.from(payloadB64, "base64url").toString("utf8");
}
