# Requirement Validation & Engineering Readiness Audit

**Audited Document:** [prd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prd.md) (Finalized v1.1)  
**Audit Scope:** Missing Flow · Edge Case · Error Handling · Security · Validation · Permission · Notification · Exception  
**Audit Date:** 2026-11-25  

---

## 1. Missing Flows

| ID | Missing Flow | Impact | Recommended Resolution |
| :--- | :--- | :--- | :--- |
| **MF-1** | **100% Discount / ৳0 Order Checkout Flow** | If a coupon reduces `totalAmount` to `৳0`, redirecting to UddoktaPay/SSLCommerz or asking for a bKash TrxID will fail. | Bypass payment gateway/MFS proof when `totalAmount === 0`; immediately mark `paid`/`completed`, generate `downloadTokens`, and send confirmation email. |
| **MF-2** | **Manual MFS Rejection & TrxID Resubmission Flow** | If a customer makes a typo in `transactionId` or `senderNumber` and `staff_verifier` rejects the order, there is no flow to correct/resubmit on the same order. | Either allow a one-time TrxID resubmission link on rejected orders, or clearly instruct the customer via email/UI to place a new order (with auto-released coupon). |
| **MF-3** | **Automated Gateway Failure & Payment Retry Flow** | If a customer cancels or fails payment on SSLCommerz/UddoktaPay, they have a `pending` order with no "Retry Payment" flow, risking duplicate orders and blocked `usageLimitPerUser`. | Add a **Retry Payment** action on `pending` automated orders (valid until `expiresAt`) that reuses the same `orderNumber` and reserved coupon. |
| **MF-4** | **Customer Link Regeneration Request Flow (`FR-A6`)** | `downloadTokens.regenerationRequested` exists in the schema, but there is no API, Admin queue view, or approval/denial workflow defined. | Define `POST /api/account/downloads/:tokenId/request-regeneration` and an Admin filter/action to approve (issue fresh token) or deny. |
| **MF-5** | **Guest Order Lookup (Phase 1)** | Since `/account` is deferred to Phase 2, a Phase 1 guest who closes the confirmation tab and misses the email has no way to re-check order status or download. | Add a lightweight `/order-lookup` page in Phase 1 requiring `orderNumber` + `customerEmail` (or `customerPhone`) verification. |
| **MF-6** | **Admin & Staff Password Reset Flow** | `FR-A6` covers password reset for `/account`, but `admins` (`super_admin`, `staff_verifier`) have no forgot/reset password flow. | Add secure email-based password reset (or CLI recovery for `super_admin` + `super_admin` reset for `staff_verifier`). |
| **MF-7** | **Shopping Cart Revalidation & Price Sync Flow** | Items saved in a persistent cart may become `isActive: false`, deleted, or change `price`/`discountPrice` before checkout. | Validate and sync cart items against live `products` data on `/cart` load and `POST /api/orders`, alerting the user if price/availability changed. |
| **MF-8** | **Bundle Child-Product Deactivation/Deletion Flow** | If a single product inside `bundleProductIds` is deleted or marked `isActive: false`, buyers of the bundle could receive broken tokens. | Block deletion of a product referenced by an active bundle (or require removing it from the bundle first). |
| **MF-9** | **Abandoned Checkout Capture Trigger (`FR-D2`)** | Unclear when `abandonedCheckouts` is created (on email blur, step-1 submit, or gateway redirect). | Capture `abandonedCheckouts` via debounced API call once `customerEmail` + `items` are entered on `/checkout`, and mark `recoveredOrderId` upon order completion. |

---

## 2. Edge Cases

| ID | Scenario | Risk | Required Behavior |
| :--- | :--- | :--- | :--- |
| **EC-1** | **Mixed Cart Coupon Eligibility (`FR-B2`)** | Cart has 1 regular item (৳1,000) + 1 discounted/bundle item (৳999); coupon requires `minOrderAmount: ৳1,200`. | Explicitly define that `minOrderAmount` and discount % apply **only to eligible regular-priced items' subtotal** (৳1,000), not the mixed total. |
| **EC-2** | **Fixed Coupon > Eligible Subtotal** | Fixed coupon of ৳500 applied to a ৳300 regular item could produce a negative `totalAmount`. | Clamp `discountAmount = Math.min(discountValue, eligibleSubtotal)` so `totalAmount >= 0`. |
| **EC-3** | **Auto-Expiry vs. Staff Approval Race Condition** | BullMQ auto-expiry job expires a `pending_verification` order at the exact millisecond a `staff_verifier` clicks **Approve**. | Use atomic `findOneAndUpdate` with precondition `{ _id, paymentStatus: 'pending_verification' }`; reject conflicting transition with `409 Conflict`. |
| **EC-4** | **Download Managers / HTTP Range Requests (`FR-H3`)** | Tools like IDM open 4–8 parallel connections per download, which could exhaust `maxDownloads` (3–5) in a single click. | Increment `downloadCount` **once** when validating the token and issuing the short-lived pre-signed R2/S3 URL (e.g., 5-minute TTL), rather than on each S3 byte-range request. |
| **EC-5** | **100% Coupon & Meta CAPI `Purchase` Value** | Meta Graph API `Purchase` event requires `currency` and numeric `value`. | Send `value: 0, currency: 'BDT'` (or skip CAPI `Purchase` if configured for ৳0 freebies) without throwing validation errors. |
| **EC-6** | **Timezone Consistency (UTC vs. `Asia/Dhaka`)** | Coupon `startDate`/`expiresAt` and daily revenue KPIs could shift by 6 hours if compared in UTC vs. BD local time. | Store all timestamps in UTC in MongoDB; convert `Asia/Dhaka` (UTC+6) boundaries explicitly in Admin date pickers and analytics aggregations. |
| **EC-7** | **Bundle Product Update Broadcast (`FR-D2`)** | When a single product inside a bundle is updated, bundle buyers might be missed if query only checks `items.productId`. | Query buyers of both the single product **and** any bundle containing that `productId`, respecting `isSuppressed === false`. |
| **EC-8** | **Duplicate TrxID Formatting Variants** | Customer enters ` trx123 ` vs `TRX123`. | Normalize `transactionId` (`trim().toUpperCase()`) before uniqueness check and storage. |

---

## 3. Error Handling

| ID | Failure Point | Expected Handling |
| :--- | :--- | :--- |
| **EH-1** | **Gateway Webhook / Verification API Timeout** | If UddoktaPay/SSLCommerz verification API times out or returns 5xx, log error, return `502/503` so the gateway retries IPN, and **never** mark the order `paid`. |
| **EH-2** | **Direct-to-R2/S3 Upload Failure** | If client upload fails after generating a pre-signed PUT URL, do not save/publish the product `fileKey`; show retryable upload error in `/admin`. |
| **EH-3** | **SMTP / AWS SES Dispatch Failure** | BullMQ retries with exponential backoff; `emailLogs` records `status: 'failed'` and `errorMessage`. Order remains `paid` and download stays accessible on confirmation page. |
| **EH-4** | **Meta Graph API (CAPI) 4xx / 429 / 5xx** | Log full response in `capiEventLogs`. Retry `429`/`5xx` via BullMQ backoff; do **not** retry `400/401` (bad payload/expired token) endlessly—move to failed state and alert `super_admin`. |
| **EH-5** | **Missing Translation Key (`next-intl`)** | Configure fallback locale to `en` so missing `bn` keys render English text rather than raw translation keys or runtime errors. |
| **EH-6** | **Backend API Unreachable from Next.js SSR** | Render graceful Next.js error boundary (`error.tsx`) with retry button and floating WhatsApp fallback instead of exposing stack traces. |

---

## 4. Security

| ID | Security Area | Requirement / Control |
| :--- | :--- | :--- |
| **SEC-1** | **Webhook Signature & IPN Spoofing** | Validate gateway HMAC/API-key signatures **and** perform server-to-server transaction verification; never trust client redirect query parameters. |
| **SEC-2** | **DTO Projection (`fileKey` & Secrets)** | Explicitly exclude `fileKey`, `capiAccessToken`, and `smtpPassEncrypted` from all public and staff API responses using Mongoose `.select()` / DTO mappers. |
| **SEC-3** | **Email XSS & Template Injection (`FR-D1`)** | HTML-escape all user-supplied merge tags (`customerName`, etc.) before rendering Handlebars/EJS; render `/admin` live preview inside a sandboxed `<iframe sandbox>`. |
| **SEC-4** | **Signed Unsubscribe & Bounce Webhooks (`FR-D3`)** | Sign `unsubscribeUrl` with HMAC-SHA256 (expiring or scoped token) so attackers cannot unsubscribe other users; verify AWS SNS / Postmark signatures on bounce webhooks. |
| **SEC-5** | **Staff / Admin Token Revocation** | Include a `tokenVersion` on `admins` documents; when `super_admin` deactivates a `staff_verifier` or resets a password, increment `tokenVersion` to immediately invalidate active JWTs. |
| **SEC-6** | **Pre-Signed R2/S3 Upload Restrictions** | Restrict pre-signed PUT URLs by `Content-Type`, max `Content-Length`, and short expiry (e.g., 10 min) so storage cannot be abused for arbitrary hosting. |
| **SEC-7** | **Order Access Without Auth (IDOR)** | On `/order-confirmation/[orderNumber]`, require a cryptographic `orderAccessToken` (or signed session cookie) alongside `orderNumber` so strangers cannot enumerate sequential order numbers to steal download links. |

---

## 5. Validation

| ID | Input / Domain | Validation Rules (Zod / Joi + Mongoose) |
| :--- | :--- | :--- |
| **VAL-1** | **BD Phone & MFS Sender Number** | Normalize and validate Bangladeshi mobile numbers (`^(?:\+88)?01[3-9]\d{8}$`). |
| **VAL-2** | **Manual MFS `transactionId`** | Trim, uppercase, alphanumeric only, length `6–30` chars (`^[A-Z0-9]{6,30}$`). |
| **VAL-3** | **Coupon Configuration** | `code`: uppercase alphanumeric/dash (`3–20` chars); `percentage`: `1–100`; `fixed`: `> 0`; `expiresAt > startDate`; `maxDiscountAmount > 0` if set. |
| **VAL-4** | **Product & Bundle Integrity** | `price > 0`; if `discountPrice` is set, `0 < discountPrice < price`; `bundleProductIds` must contain `>= 2` valid `single` product IDs (no self-reference or nested bundles). |
| **VAL-5** | **Email Template Syntax (`FR-D1`)** | Compile-test Handlebars/EJS template on save in `/admin`; reject save with line/syntax error if compilation fails. |
| **VAL-6** | **Checkout Payload** | Validate non-empty `items`, valid `paymentMethod` enabled in `integrationSettings`, and require `senderNumber` + `transactionId` iff `paymentMode === 'manual'`. |

---

## 6. Permissions (RBAC & Ownership Matrix)

| Resource / Action | Visitor (Guest) | Registered Customer (`/account`) | Staff Verifier (`staff_verifier`) | Super Admin (`super_admin`) |
| :--- | :---: | :---: | :---: | :---: |
| Browse active catalog & cart | Yes | Yes | Yes | Yes |
| View/download own confirmed order | Token-gated | Yes (Own only) | No | Yes |
| Request link regeneration | No | Yes (Own only) | No | N/A |
| View `orders` list & inspect TrxID | No | No | Yes | Yes |
| Approve / Reject `pending_verification` | No | No | Yes | Yes |
| Regenerate / Revoke `downloadTokens` | No | No | **No** | Yes |
| Product, Bundle & Coupon CRUD | No | No | **No** | Yes |
| Email Studio, CAPI & `integrationSettings` | No | No | **No** | Yes |
| Manage `staff_verifier` accounts | No | No | **No** | Yes |

---

## 7. Notifications

| ID | Trigger Event | Recipient | Channel & Content |
| :--- | :--- | :--- | :--- |
| **NOT-1** | **New Manual MFS Order (`pending_verification`)** | `staff_verifier` / `super_admin` | Admin dashboard badge + optional email/WhatsApp alert so `< 15–30 min` SLA is met *(currently missing in PRD)*. |
| **NOT-2** | **Manual MFS Order Rejected** | Customer | Transactional email explaining `rejectionReason`, noting coupon release, and providing retry/WhatsApp support link *(currently missing in PRD)*. |
| **NOT-3** | **Unpaid Order Auto-Expired** | Customer | Optional expiry notice email informing order cancellation and coupon release *(currently missing in PRD)*. |
| **NOT-4** | **Order Paid / Approved** | Customer | `order_confirmation` custom HTML email with tokenized download link(s) + receipt. |
| **NOT-5** | **Link Regeneration Requested / Approved** | Staff/Admin & Customer | Notify Admin on customer request; email customer new download link upon approval *(currently missing in PRD)*. |
| **NOT-6** | **DLQ / Critical Integration Failure** | `super_admin` | Dashboard alert + email when `order_confirmation` email fails all BullMQ retries, Meta CAPI returns `401`, or gateway webhook fails repeatedly *(currently missing in PRD)*. |

---

## 8. Exceptions & Fault Tolerance

| ID | Exception / Failure Mode | Recovery & Mitigation Strategy |
| :--- | :--- | :--- |
| **EXC-1** | **Redis / BullMQ Temporary Outage** | If Redis is down during checkout or `/api/track`, do **not** fail the HTTP request. Persist `emailLogs` (`status: 'queued'`) and `trackingEvents` (`capiStatus: 'pending'`) in MongoDB, and run a periodic reconciliation sweep once Redis recovers. |
| **EXC-2** | **MongoDB Partial Write (Order vs. Coupon)** | Wrap order creation + coupon `usedCount` increment in a **MongoDB multi-document transaction** (Atlas Replica Set) so a failed order never leaks a coupon reservation. |
| **EXC-3** | **Partial Bundle Token Generation Failure** | Wrap bundle `downloadTokens` insertion in the fulfillment transaction or use idempotent `insertMany` keyed by `{ orderId, productId }` so a retry never creates duplicate or missing tokens. |
| **EXC-4** | **Concurrent Double-Approval / Duplicate Webhook** | Enforce atomic state guard `{ _id, paymentStatus: { $in: ['pending', 'pending_verification'] } }` on approval/webhook fulfillment; return `409 Conflict` (for UI) or `200 OK` no-op (for idempotent webhook). |
| **EXC-5** | **R2 / S3 Missing File (`NoSuchKey`)** | Catch storage `NoSuchKey` when generating pre-signed download URL; return `503` with friendly support message, do **not** increment `downloadCount`, and trigger `NOT-6` alert to `super_admin`. |
| **EXC-6** | **BullMQ Dead-Letter Queue (DLQ)** | Configure `attempts: 5` with exponential backoff (`1m, 5m, 15m, 1h, 4h`) for Email and CAPI queues; move permanently failed jobs to DLQ and expose a **Retry** button in `/admin`. |
