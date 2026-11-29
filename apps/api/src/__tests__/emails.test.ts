import { describe, it, expect, afterEach, vi } from "vitest";
import { ERROR_CODES } from "@digital-product/shared";
import { CustomerModel } from "../modules/auth/customer.model";
import { EmailLogModel } from "../modules/emails/emailLog.model";
import { DEFAULT_EMAIL_TEMPLATES } from "../modules/emails/defaultTemplates";
import { handleBounceWebhook } from "../modules/emails/email.service";
import {
  compileAndRenderTemplate,
  signUnsubscribeToken,
  validateHandlebarsSyntax,
  verifyUnsubscribeToken,
} from "../modules/emails/template.compiler";

describe("Step 9: Self-Hosted Custom HTML Email Engine", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should validate Handlebars syntax and reject malformed templates", () => {
    expect(() => validateHandlebarsSyntax("<p>Hello {{customerName}}</p>")).not.toThrow();
    expect(() => validateHandlebarsSyntax("<p>Hello {{#if open}}broken</p>")).toThrowError(
      expect.objectContaining({
        statusCode: 400,
        code: ERROR_CODES.INVALID_TEMPLATE_SYNTAX,
      })
    );
  });

  it("should HTML-escape XSS payloads inside customer merge tags", () => {
    const { renderedSubject, renderedHtml } = compileAndRenderTemplate({
      subject: "Hi {{customerName}}",
      htmlBody: "<p>Welcome {{customerName}}</p>",
      mergeVariables: { customerName: `<script>alert("xss")</script>` },
    });

    expect(renderedSubject).not.toContain("<script>");
    expect(renderedHtml).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
  });

  it("should sign and verify HMAC unsubscribe tokens and reject tampered tokens", () => {
    const token = signUnsubscribeToken("Buyer@Example.com");
    expect(verifyUnsubscribeToken(token)).toBe("buyer@example.com");
    expect(verifyUnsubscribeToken(`${token}tampered`)).toBeNull();
  });

  it("should process bounce webhooks and suppress bounced customer emails", async () => {
    const customerSpy = vi
      .spyOn(CustomerModel, "updateMany")
      .mockResolvedValue({ modifiedCount: 1 } as never);
    const logSpy = vi
      .spyOn(EmailLogModel, "updateMany")
      .mockResolvedValue({ modifiedCount: 1 } as never);

    const payload = Buffer.from(
      JSON.stringify({
        Type: "Notification",
        Message: JSON.stringify({
          bounce: { bouncedRecipients: [{ emailAddress: "Bounced@Test.COM" }] },
        }),
      }),
      "utf8"
    );

    const res = await handleBounceWebhook({ rawBody: payload });
    expect(res.suppressedEmails).toEqual(["bounced@test.com"]);
    expect(customerSpy).toHaveBeenCalledWith(
      { email: { $in: ["bounced@test.com"] } },
      { $set: { isSuppressed: true } }
    );
    expect(logSpy).toHaveBeenCalledWith(
      { recipientEmail: { $in: ["bounced@test.com"] } },
      { $set: { status: "bounced" } }
    );
  });

  it("should include all 5 default bilingual email templates", () => {
    const keys = DEFAULT_EMAIL_TEMPLATES.map((t) => t.triggerKey);
    expect(keys).toEqual(
      expect.arrayContaining([
        "order_confirmation",
        "order_rejected",
        "order_expired",
        "link_regenerated",
        "password_reset",
      ])
    );
    for (const tpl of DEFAULT_EMAIL_TEMPLATES) {
      expect(tpl.subjectBn).toBeTruthy();
      expect(tpl.htmlBodyBn).toBeTruthy();
    }
  });
});
