import type { EmailTriggerKey } from "@digital-product/shared";

export interface DefaultTemplateSeed {
  triggerKey: EmailTriggerKey;
  name: string;
  subject: string;
  subjectBn: string;
  htmlBody: string;
  htmlBodyBn: string;
  delayMinutes: number;
  isEnabled: boolean;
}

const wrapLayout = (title: string, body: string) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:8px;padding:32px;border:1px solid #e2e8f0;">
    <h2 style="margin-top:0;color:#1e293b;">${title}</h2>
    ${body}
    <hr style="margin:24px 0;border:none;border-top:1px solid #e2e8f0;" />
    <p style="font-size:12px;color:#64748b;">Digital Product Store Bangladesh</p>
  </div>
</body>
</html>`.trim();

export const DEFAULT_EMAIL_TEMPLATES: DefaultTemplateSeed[] = [
  {
    triggerKey: "order_confirmation",
    name: "Order Confirmation & Download Links",
    subject: "Order Confirmed: {{orderNumber}} — Your Downloads Are Ready",
    subjectBn: "অর্ডার নিশ্চিত হয়েছে: {{orderNumber}} — আপনার ডাউনলোড লিংক",
    htmlBody: wrapLayout(
      "Thank you for your purchase, {{customerName}}!",
      `<p>Your order <strong>{{orderNumber}}</strong> (Total: ৳{{totalAmount}}) has been confirmed.</p>
       <p>Access your secure download links below:</p>
       <ul>{{#each downloadLinks}}<li><a href="{{this.url}}">Download Product</a> (Expires: {{this.expiresAt}})</li>{{/each}}</ul>`
    ),
    htmlBodyBn: wrapLayout(
      "ধন্যবাদ {{customerName}}! আপনার অর্ডার নিশ্চিত হয়েছে",
      `<p>আপনার অর্ডার <strong>{{orderNumber}}</strong> (মোট: ৳{{totalAmount}}) সফলভাবে ভেরিফাই হয়েছে।</p>
       <p>নিচের নিরাপদ লিংক থেকে ফাইল ডাউনলোড করুন:</p>
       <ul>{{#each downloadLinks}}<li><a href="{{this.url}}">ফাইল ডাউনলোড করুন</a> (মেয়াদ: {{this.expiresAt}})</li>{{/each}}</ul>`
    ),
    delayMinutes: 0,
    isEnabled: true,
  },
  {
    triggerKey: "order_rejected",
    name: "Manual MFS Payment Rejected",
    subject: "Action Required: Order {{orderNumber}} Payment Could Not Be Verified",
    subjectBn: "অর্ডার {{orderNumber}} পেমেন্ট ভেরিফাই করা যায়নি",
    htmlBody: wrapLayout(
      "Payment Verification Failed",
      `<p>Hi {{customerName}},</p>
       <p>We could not verify the payment for order <strong>{{orderNumber}}</strong>.</p>
       <p><strong>Reason:</strong> {{rejectionReason}}</p>
       <p>If a coupon ({{couponCode}}) was used, it has been released. Please place a new order or contact us on WhatsApp.</p>`
    ),
    htmlBodyBn: wrapLayout(
      "পেমেন্ট ভেরিফিকেশন সম্পন্ন হয়নি",
      `<p>প্রিয় {{customerName}},</p>
       <p>দুঃখিত, আপনার <strong>{{orderNumber}}</strong> অর্ডারের পেমেন্ট ভেরিফাই করা যায়নি।</p>
       <p><strong>কারণ:</strong> {{rejectionReason}}</p>
       <p>অনুগ্রহ করে নতুন করে অর্ডার করুন অথবা আমাদের WhatsApp-এ যোগাযোগ করুন।</p>`
    ),
    delayMinutes: 0,
    isEnabled: true,
  },
  {
    triggerKey: "order_expired",
    name: "Unpaid Order Expired",
    subject: "Order Expired: {{orderNumber}}",
    subjectBn: "অর্ডার মেয়াদোত্তীর্ণ হয়েছে: {{orderNumber}}",
    htmlBody: wrapLayout(
      "Order Expired",
      `<p>Hi {{customerName}},</p>
       <p>Your unpaid order <strong>{{orderNumber}}</strong> has expired and been cancelled automatically.</p>`
    ),
    htmlBodyBn: wrapLayout(
      "অর্ডার বাতিল হয়েছে",
      `<p>প্রিয় {{customerName}},</p>
       <p>নির্ধারিত সময়ে পেমেন্ট সম্পন্ন না হওয়ায় আপনার অর্ডার <strong>{{orderNumber}}</strong> বাতিল করা হয়েছে।</p>`
    ),
    delayMinutes: 0,
    isEnabled: true,
  },
  {
    triggerKey: "link_regenerated",
    name: "Download Link Regenerated",
    subject: "Your New Download Link for Order {{orderNumber}}",
    subjectBn: "অর্ডার {{orderNumber}}-এর নতুন ডাউনলোড লিংক",
    htmlBody: wrapLayout(
      "Fresh Download Link Issued",
      `<p>Hi {{customerName}},</p>
       <p>A new download link has been generated for order <strong>{{orderNumber}}</strong>:</p>
       <p><a href="{{downloadLink}}">Download Now</a> (Expires: {{expiresAt}})</p>`
    ),
    htmlBodyBn: wrapLayout(
      "নতুন ডাউনলোড লিংক",
      `<p>প্রিয় {{customerName}},</p>
       <p>আপনার <strong>{{orderNumber}}</strong> অর্ডারের জন্য নতুন ডাউনলোড লিংক তৈরি করা হয়েছে:</p>
       <p><a href="{{downloadLink}}">ডাউনলোড করুন</a> (মেয়াদ: {{expiresAt}})</p>`
    ),
    delayMinutes: 0,
    isEnabled: true,
  },
  {
    triggerKey: "password_reset",
    name: "Password Reset",
    subject: "Reset Your Password",
    subjectBn: "পাসওয়ার্ড রিসেট করুন",
    htmlBody: wrapLayout(
      "Password Reset Request",
      `<p>Click the link below to reset your password (valid for 15 minutes):</p>
       <p><a href="{{resetUrl}}">Reset Password</a></p>`
    ),
    htmlBodyBn: wrapLayout(
      "পাসওয়ার্ড রিসেট অনুরোধ",
      `<p>আপনার পাসওয়ার্ড রিসেট করতে নিচের লিংকে ক্লিক করুন (১৫ মিনিট পর্যন্ত কার্যকর):</p>
       <p><a href="{{resetUrl}}">পাসওয়ার্ড রিসেট করুন</a></p>`
    ),
    delayMinutes: 0,
    isEnabled: true,
  },
  {
    triggerKey: "abandoned_checkout",
    name: "Abandoned Checkout Recovery",
    subject: "Complete Your Order — Items Waiting in Your Cart",
    subjectBn: "আপনার অর্ডারটি সম্পূর্ণ করুন",
    htmlBody: wrapLayout(
      "You left something behind",
      `<p>Hi {{customerName}},</p>
       <p>You were just one step away from completing your order (Total: <strong>BDT {{totalAmount}}</strong>).</p>
       <p><a href="{{recoveryUrl}}">Complete Your Checkout</a></p>
       <p style="font-size:12px;color:#64748b;"><a href="{{unsubscribeUrl}}">Unsubscribe</a></p>`
    ),
    htmlBodyBn: wrapLayout(
      "আপনার কার্টে পণ্য অপেক্ষা করছে",
      `<p>প্রিয় {{customerName}},</p>
       <p>আপনার অর্ডারটি (মোট: <strong>{{totalAmount}} টাকা</strong>) সম্পূর্ণ করতে নিচের লিংকে ক্লিক করুন:</p>
       <p><a href="{{recoveryUrl}}">চেকআউট সম্পূর্ণ করুন</a></p>
       <p style="font-size:12px;color:#64748b;"><a href="{{unsubscribeUrl}}">আনসাবস্ক্রাইব করুন</a></p>`
    ),
    delayMinutes: 45,
    isEnabled: true,
  },
  {
    triggerKey: "post_purchase_cross_sell",
    name: "Post-Purchase Recommendations",
    subject: "Recommended Add-ons for Your Recent Purchase",
    subjectBn: "আপনার জন্য আরও কিছু দারুণ ডিজিটাল পণ্য",
    htmlBody: wrapLayout(
      "Recommended for You",
      `<p>Hi {{customerName}},</p>
       <p>Thank you for your order <strong>#{{orderNumber}}</strong>! Based on your purchase, you might also like:</p>
       <ul>{{#each recommendations}}<li><a href="{{url}}">{{title}}</a> — BDT {{price}}</li>{{/each}}</ul>
       <p style="font-size:12px;color:#64748b;"><a href="{{unsubscribeUrl}}">Unsubscribe from marketing emails</a></p>`
    ),
    htmlBodyBn: wrapLayout(
      "আপনার জন্য নির্বাচিত পণ্য",
      `<p>প্রিয় {{customerName}},</p>
       <p>আপনার <strong>#{{orderNumber}}</strong> অর্ডারের জন্য ধন্যবাদ! আপনার পছন্দের হতে পারে এমন আরও কিছু পণ্য:</p>
       <ul>{{#each recommendations}}<li><a href="{{url}}">{{title}}</a> — {{price}} টাকা</li>{{/each}}</ul>
       <p style="font-size:12px;color:#64748b;"><a href="{{unsubscribeUrl}}">মার্কেটিং ইমেইল বন্ধ করুন</a></p>`
    ),
    delayMinutes: 1440,
    isEnabled: true,
  },
  {
    triggerKey: "product_update",
    name: "Product Update Notification",
    subject: "New Update Available: {{productTitle}} (v{{version}})",
    subjectBn: "নতুন আপডেট পাওয়া যাচ্ছে: {{productTitleBn}} (v{{version}})",
    htmlBody: wrapLayout(
      "Product Update Available",
      `<p>Hi {{customerName}},</p>
       <p><strong>{{productTitle}}</strong> has been updated to <strong>v{{version}}</strong>.</p>
       <p>{{changelog}}</p>
       <p><a href="{{accountUrl}}">Download Latest Version</a></p>
       <p style="font-size:12px;color:#64748b;"><a href="{{unsubscribeUrl}}">Unsubscribe</a></p>`
    ),
    htmlBodyBn: wrapLayout(
      "পণ্য আপডেট নোটিফিকেশন",
      `<p>প্রিয় {{customerName}},</p>
       <p><strong>{{productTitleBn}}</strong>-এর নতুন সংস্করণ <strong>v{{version}}</strong> প্রকাশিত হয়েছে।</p>
       <p>{{changelogBn}}</p>
       <p><a href="{{accountUrl}}">নতুন সংস্করণ ডাউনলোড করুন</a></p>
       <p style="font-size:12px;color:#64748b;"><a href="{{unsubscribeUrl}}">আনসাবস্ক্রাইব করুন</a></p>`
    ),
    delayMinutes: 0,
    isEnabled: true,
  },
];
