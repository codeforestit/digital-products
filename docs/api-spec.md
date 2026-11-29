# REST API Specification

**Based On:** [prd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prd.md) (v1.3), [architecture.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/architecture.md) (v1.2), [database-schema.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/database-schema.md)  
**Base URL:** `/api/v1` (Same-root domain reverse proxy; `/api/health` and `/api/webhooks/*` also mounted unversioned for stability)  
**API Version:** `v1` (`1.0.0`)  
**Validation:** Shared Zod schemas (`packages/shared`)  

---

## 1. Conventions, Versioning & Auth Contexts

### 1.1 API Version Control Policy
- **URI Versioning:** All client-facing endpoints are prefixed with `/api/v1` (e.g., `/api/v1/products`, `/api/v1/orders`).
- **Response Headers:** Every API response includes `X-API-Version: 1.0.0` and `X-Request-Id`.
- **Non-Breaking vs. Breaking Changes:** Additive response fields and optional query parameters remain in `v1`. Breaking payload/contract changes must be released under `/api/v2`.
- **Deprecation Window:** Deprecated `v1` endpoints return `Deprecation: true` and `Sunset: <HTTP-date>` headers for at least **90 days** before retirement.

### 1.2 Standard Response Envelope
```json
// Success
{ "success": true, "data": { ... } }

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error summary",
    "details": [{ "field": "customerPhone", "issue": "Invalid BD phone format" }],
    "requestId": "req_8f9a2b1c"
  }
}
```

### 1.3 Auth & Access Levels
| Tag | Mechanism |
| :--- | :--- |
| **Public** | No authentication required. |
| **Token-Gated** | Requires `orderAccessToken` (query/header) or cryptographic download/unsubscribe token. |
| **Customer** | `HttpOnly` cookie `customer_access_token` (`CUSTOMER_JWT_SECRET`). |
| **Staff / Admin** | `HttpOnly` cookie `admin_access_token` (`ADMIN_JWT_SECRET`) with `role` ∈ `{ staff_verifier, super_admin }` + `tokenVersion` check. |
| **Super Admin** | Requires `role === 'super_admin'`. |
| **Webhook** | Raw-body HMAC / SNS / gateway signature verification (`express.raw()`). |

---

## 2. Public Catalog, Cart & Coupons

| Method | Path | Auth | Request (Query / Body) | Response (`data`) |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Public | Query: `locale` (`en`\|`bn`), `category`, `productType` (`single`\|`bundle`), `minPrice`, `maxPrice`, `q`, `page`, `limit` | `{ items: [{ _id, title, titleBn, slug, price, discountPrice, productType, category, thumbnailUrl, demoUrl }], total, page }` *(never returns `fileKey`)* |
| `GET` | `/api/v1/products/:slug` | Public | Params: `slug` · Query: `locale` | Full product details (incl. `faqs`, SEO meta, `thumbnailAlt`) + populated `bundleProductIds` + approved `reviews` *(Phase 2)* |
| `GET` | `/api/v1/landing-pages/:slug` | Public | Params: `slug` · Query: `locale` | Active `landingPages` config, `sections[]`, populated `targetProductId`, `autoCouponCode` |
| `POST` | `/api/cart/revalidate` | Public | Body: `{ productIds: string[] }` | `{ items: [{ productId, title, titleBn, price, discountPrice, isActive, productType }], removedIds: string[] }` |
| `POST` | `/api/coupons/validate` | Public | Body: `{ code: string, items: [{ productId }], customerEmail?: string, customerPhone?: string }` | `{ isValid: true, regularEligibleSubtotal, discountAmount, finalTotalAmount }` or `400 COUPON_INVALID` |
| `GET` | `/api/payment-methods` | Public | — | Enabled automated gateways + active manual MFS channels (`bkash`, `nagad`, `rocket`) with `accountNumber`, `accountType`, `instructions` |

---

## 3. Orders, Checkout & Guest Lookup

### `POST /api/orders`
- **Auth:** Public (attaches `customerId` if `customer_access_token` cookie is present).
- **Request Body:**
```json
{
  "items": [{ "productId": "6744..." }],
  "customerName": "Tanvir Ahmed",
  "customerEmail": "tanvir@example.com",
  "customerPhone": "01712345678",
  "locale": "bn",
  "couponCode": "FLASH20",
  "paymentMode": "manual",
  "paymentMethod": "bkash",
  "senderNumber": "01712345678",
  "transactionId": "BL94K82MXP"
}
```
- **Response (`201 Created`):**
  - If `paymentMode === 'free'` (`totalAmount === 0`): `{ orderNumber, orderAccessToken, paymentStatus: "paid", orderStatus: "completed", downloadLinks: [...] }`
  - If `paymentMode === 'manual'`: `{ orderNumber, orderAccessToken, paymentStatus: "pending_verification", expiresAt }`
  - If `paymentMode === 'automated'`: `{ orderNumber, orderAccessToken, paymentStatus: "pending", gatewayUrl, expiresAt }`

| Method | Path | Auth | Request (Query / Body) | Response (`data`) |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/orders/:orderNumber` | **Token-Gated** or **Customer** | Query/Header: `accessToken` (`orderAccessToken`) | `{ orderNumber, items, subtotalAmount, discountAmount, totalAmount, paymentMode, paymentMethod, paymentStatus, orderStatus, rejectionReason, downloadLinks }` |
| `POST` | `/api/orders/lookup` | Public (Rate-limited) | Body: `{ orderNumber: string, contact: string }` (email or BD phone) | `{ orderNumber, orderAccessToken, paymentStatus, orderStatus }` *(Phase 1 guest lookup)* |
| `POST` | `/api/orders/:orderNumber/retry-payment` | **Token-Gated** or **Customer** | Header/Body: `{ accessToken }` | `{ gatewayUrl, expiresAt }` (only if `paymentMode === 'automated' && paymentStatus === 'pending'`) |
| `POST` | `/api/abandoned-checkouts` *(Phase 2)* | Public | Body: `{ customerEmail, customerName?, locale, items: [{ productId }] }` | `{ recorded: true }` |

---

## 4. Secure Downloads

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/downloads/:token` | **Token-Gated** | Params: `token` (raw download token) | Validates `tokenHash`, `!isRevoked`, `expiresAt > now`, `downloadCount < maxDownloads`, `order.paymentStatus === 'paid'`. Atomically increments `downloadCount` once and returns `{ downloadUrl }` (5-min Cloudflare R2 pre-signed GET URL). Returns `503 STORAGE_UNAVAILABLE` if R2 `NoSuchKey`. |

---

## 5. First-Party Tracking

| Method | Path | Auth | Request Body | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/track` | Public (Rate-limited + Bot-filtered) | `{ eventName: "PageView" \| "ViewContent" \| "AddToCart" \| "InitiateCheckout" \| "Purchase", eventId: string, productId?: string, landingPageId?: string, orderId?: string, utmParams?: object }` | Sets `HttpOnly` first-party cookies (`_fpt_id`, `_fbp`, `_fbc`), saves `trackingEvents` (`capiStatus: 'pending'`), enqueues BullMQ CAPI job. Returns `{ tracked: true }`. |

---

## 6. Authentication

### 6.1 Customer Auth *(Phase 2)*
| Method | Path | Auth | Request Body | Response (`data`) |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/customer/register` | Public | `{ name, email, phone, password, preferredLocale? }` | Sets `customer_access_token` + `customer_refresh_token` cookies; auto-links past guest `orders`. Returns `{ customer }`. |
| `POST` | `/api/auth/customer/login` | Public | `{ email, password }` | Sets `HttpOnly` cookies; returns `{ customer }`. |
| `POST` | `/api/auth/customer/magic-link` | Public (Rate-limited) | `{ email, locale? }` | Enqueues `magic_link` email (`authTokens`). Returns `{ sent: true }`. |
| `POST` | `/api/auth/customer/magic-link/verify` | Public | `{ token }` | Verifies `authTokens`, auto-links guest `orders`, sets `HttpOnly` cookies. Returns `{ customer }`. |
| `POST` | `/api/auth/customer/forgot-password` | Public | `{ email }` | Enqueues `password_reset` email. Returns `{ sent: true }`. |
| `POST` | `/api/auth/customer/reset-password` | Public | `{ token, newPassword }` | Updates `passwordHash`, revokes old `sessions`. Returns `{ reset: true }`. |
| `POST` | `/api/auth/customer/refresh` | Refresh Cookie | Cookie: `customer_refresh_token` | Rotates refresh token in `sessions`; sets new `customer_access_token`. |
| `POST` | `/api/auth/customer/logout` | **Customer** | — | Marks session `isRevoked: true`; clears cookies. |

### 6.2 Admin & Staff Auth *(Phase 1)*
| Method | Path | Auth | Request Body | Response (`data`) |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/admin/login` | Public (Rate-limited) | `{ email, password }` | Sets `admin_access_token` + `admin_refresh_token` cookies (`role`, `tokenVersion`). Returns `{ admin: { _id, name, email, role } }`. |
| `POST` | `/api/auth/admin/refresh` | Refresh Cookie | Cookie: `admin_refresh_token` | Validates `sessions` + `admins.isActive` + `tokenVersion`; rotates cookies. |
| `POST` | `/api/auth/admin/logout` | **Staff / Admin** | — | Revokes refresh session; clears cookies. |
| `POST` | `/api/auth/admin/forgot-password` | Public (Rate-limited) | `{ email }` | Enqueues `password_reset` email (`userType: 'admin'`). Returns `{ sent: true }`. |
| `POST` | `/api/auth/admin/reset-password` | Public | `{ token, newPassword }` | Updates `passwordHash`, increments `tokenVersion`, revokes `sessions`. |
| `GET` | `/api/auth/admin/me` | **Staff / Admin** | — | `{ admin: { _id, name, email, role } }` |

---

## 7. Customer Personal Account Portal (`/api/account/*`) *(Phase 2)*

| Method | Path | Auth | Request | Response (`data`) |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/account/orders` | **Customer** | Query: `page`, `limit` | Paginated list of customer's `orders` |
| `GET` | `/api/account/orders/:orderNumber/receipt` | **Customer** | Params: `orderNumber` | `application/pdf` stream (`PDFKit` receipt) |
| `GET` | `/api/account/downloads` | **Customer** | — | Purchased items with `downloadTokens` (`downloadCount`, `maxDownloads`, `expiresAt`, `isRevoked`, `regenerationStatus`) |
| `POST` | `/api/account/downloads/:tokenId/request-regeneration` | **Customer** | Params: `tokenId` | Sets `regenerationStatus: 'requested'`; notifies Admin. Returns `{ requested: true }`. |
| `GET` | `/api/account/cart` | **Customer** | — | Synced `carts` items |
| `PUT` | `/api/account/cart` | **Customer** | Body: `{ items: [{ productId }] }` | Updated `carts` document |
| `POST` | `/api/account/reviews` | **Customer** | Body: `{ orderId, productId, rating, comment }` | Creates `reviews` record (verified purchase check) |
| `GET` / `PATCH` | `/api/account/profile` | **Customer** | Body (`PATCH`): `{ name?, phone?, preferredLocale?, marketingOptIn? }` | Updated `customers` profile |
| `GET` | `/api/account/unsubscribe` | **Token-Gated** | Query: `token` (HMAC-SHA256 signed) | Sets `marketingOptIn: false`; returns confirmation |

---

## 8. Admin & Staff Panel (`/api/admin/*`)

### 8.1 Orders, Verification & Tokens
| Method | Path | Auth | Request | Response (`data`) |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/orders` | **Staff / Admin** | Query: `paymentStatus`, `orderStatus`, `paymentMode`, `q`, `page` | Paginated `orders` list (includes `senderNumber`, `transactionId`, `couponCode`) |
| `POST` | `/api/admin/orders/:id/approve` | **Staff / Admin** | Params: `id` | Atomic transition to `paid`/`completed`, generates `downloadTokens`, enqueues Email + CAPI, writes `auditLogs`. Returns `409` if already processed. |
| `POST` | `/api/admin/orders/:id/reject` | **Staff / Admin** | Body: `{ rejectionReason: string }` | Atomic transition to `failed`/`cancelled`, releases `coupons.usedCount`, enqueues `order_rejected` email, writes `auditLogs`. |
| `POST` | `/api/admin/orders/:id/refund` | **Super Admin** | Body: `{ reason: string }` | Marks `refunded`/`cancelled`, revokes `downloadTokens`, writes `auditLogs`. |
| `POST` | `/api/admin/downloads/:tokenId/regenerate` | **Super Admin** | Params: `tokenId` | Revokes old token, creates fresh `downloadTokens` (`regenerationStatus: 'approved'`), enqueues `link_regenerated` email, writes `auditLogs`. |
| `POST` | `/api/admin/downloads/:tokenId/revoke` | **Super Admin** | Params: `tokenId` | Sets `isRevoked: true`, writes `auditLogs`. |

### 8.2 Products, Bundles, Uploads & Coupons *(Super Admin Only)*
| Method | Path | Auth | Request | Response (`data`) |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/admin/uploads/presign` | **Super Admin** | Body: `{ bucketType: "private" \| "public", fileName, contentType, fileSize }` | `{ uploadUrl, fileKey, publicUrl? }` (10-min pre-signed R2 PUT; max `2 GB` for private) |
| `GET` / `POST` | `/api/admin/products` | **Super Admin** | Body (`POST`): full `products` schema (`productType`, `bundleProductIds`, `fileKey`, etc.) | Product list / created product |
| `PATCH` / `DELETE` | `/api/admin/products/:id` | **Super Admin** | Body (`PATCH`): partial product fields | Updated product / `409` on `DELETE` if referenced by active bundle |
| `POST` | `/api/admin/products/:id/notify-buyers` *(Phase 2)* | **Super Admin** | Body: `{ version: string, changelog?: string }` | Enqueues `product_update` emails to single + bundle buyers |
| `GET` / `POST` | `/api/v1/admin/coupons` | **Super Admin** | Body (`POST`): `coupons` schema | Coupon list / created coupon |
| `PATCH` / `DELETE` | `/api/v1/admin/coupons/:id` | **Super Admin** | Body (`PATCH`): partial coupon fields | Updated / deleted coupon |
| `GET` / `POST` | `/api/v1/admin/landing-pages` | **Super Admin** | Body (`POST`): `landingPages` schema (`slug`, `targetProductId`, `sections[]`, SEO) | Landing page list / created page |
| `PATCH` / `DELETE` | `/api/v1/admin/landing-pages/:id` | **Super Admin** | Body (`PATCH`): partial `landingPages` fields | Updated / deleted landing page |

### 8.3 Email Studio, Tracking, DLQ, Settings & Staff *(Super Admin Only)*
| Method | Path | Auth | Request | Response (`data`) |
| :--- | :--- | :--- | :--- | :--- |
| `GET` / `PUT` | `/api/admin/email-templates/:triggerKey` | **Super Admin** | Body (`PUT`): `{ subject, subjectBn, htmlBody, htmlBodyBn, delayMinutes, isEnabled }` | Validates Handlebars compile syntax; returns updated template |
| `POST` | `/api/admin/email-templates/:triggerKey/test` | **Super Admin** | Body: `{ recipientEmail, locale }` | Sends test email with sample merge tags |
| `GET` | `/api/admin/email-logs` | **Super Admin** | Query: `status`, `triggerKey`, `page` | Paginated `emailLogs` |
| `GET` | `/api/admin/dashboard/kpis` | **Super Admin** | Query: `from`, `to` (`Asia/Dhaka`) | Revenue, orders, pending count, coupon redemptions, email health, CAPI sync rate |
| `GET` | `/api/admin/tracking/funnel` | **Super Admin** | Query: `from`, `to` | Funnel counts (`PageView` → `Purchase`) & ROAS metrics |
| `GET` | `/api/admin/tracking/capi-logs` | **Super Admin** | Query: `status`, `page` | Paginated `capiEventLogs` |
| `POST` | `/api/admin/queues/dlq/:jobId/retry` | **Super Admin** | Params: `jobId` · Body: `{ queue: "email" \| "capi" }` | Re-enqueues failed DLQ job |
| `GET` / `PUT` | `/api/admin/settings` | **Super Admin** | Body (`PUT`): `paymentProviders`, `metaPixelId`, `capiAccessToken?`, `smtpPass?`, etc. | Masked secrets on `GET`; encrypts secrets with AES-256-GCM on `PUT` + writes `auditLogs` |
| `GET` / `POST` | `/api/admin/staff` | **Super Admin** | Body (`POST`): `{ name, email, password, role: "staff_verifier" }` | Lists / creates staff accounts |
| `PATCH` | `/api/admin/staff/:id` | **Super Admin** | Body: `{ isActive?: boolean, resetPassword?: string }` | Increments `tokenVersion` on disable/reset + writes `auditLogs` |
| `GET` | `/api/admin/audit-logs` | **Super Admin** | Query: `actorId`, `action`, `page` | Paginated immutable `auditLogs` |

---

## 9. Webhooks & System Health

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/webhooks/payments/:provider` | **Webhook** (`express.raw()`) | Gateway IPN payload + signature header | Verifies signature + server-to-server status; idempotent fulfillment (`200 OK`, or `502` on timeout for gateway retry). |
| `POST` | `/api/webhooks/email/bounce` | **Webhook** (`express.raw()`) | AWS SNS / Postmark bounce payload | Verifies SNS/provider signature; sets `customers.isSuppressed = true` and updates `emailLogs.status = 'bounced'`. |
| `GET` | `/api/health` | Public | — | `{ status: "ok", mongo: "up", redis: "up", smtp: "up" }` |

---

## 10. Error Handling & Status Code Catalog

### 10.1 Global Error Middleware Behavior
- **Centralized Handler (`error.middleware.ts`):** Catches typed `AppError` subclasses, `ZodError` (mapped to `400 VALIDATION_ERROR` with field `details`), and MongoDB `11000` duplicate key errors (mapped to `409`).
- **Production Safety:** Stack traces and internal DB/SMTP errors are logged with `requestId` in structured JSON logs and **never** exposed in HTTP responses.
- **Rate Limiting:** `429 RATE_LIMIT_EXCEEDED` includes a `Retry-After` header.

### 10.2 Standard Error Codes
| HTTP Status | Error Code | Trigger Scenario |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Zod schema failure (invalid BD phone, TrxID format, missing field) |
| `400` | `COUPON_INVALID` / `COUPON_EXPIRED` | Unknown, inactive, or out-of-window coupon code |
| `400` | `COUPON_MIN_AMOUNT_NOT_MET` | Regular-priced eligible subtotal below `minOrderAmount` |
| `400` | `COUPON_NOT_APPLICABLE` | Cart only contains discounted items (`discountPrice`) or bundles |
| `400` | `INVALID_TEMPLATE_SYNTAX` | Handlebars/EJS compile error when saving `emailTemplates` |
| `401` | `AUTH_REQUIRED` / `TOKEN_EXPIRED` | Missing or expired `HttpOnly` access token |
| `401` | `TOKEN_REVOKED` | Admin `tokenVersion` incremented or refresh `session` revoked |
| `403` | `FORBIDDEN_ROLE` | `staff_verifier` attempting a `super_admin`-only route |
| `403` | `INVALID_ORDER_ACCESS_TOKEN` | Missing/mismatched `orderAccessToken` on guest order route |
| `404` | `RESOURCE_NOT_FOUND` | Product, order, or endpoint not found |
| `409` | `DUPLICATE_TRX_ID` | Manual MFS `transactionId` already used in another order |
| `409` | `COUPON_LIMIT_REACHED` | Atomic `usedCount < usageLimitTotal` or per-user limit reached |
| `409` | `ORDER_ALREADY_PROCESSED` | Concurrent double-approval/rejection on non-pending order |
| `409` | `BUNDLE_PRODUCT_IN_USE` | Attempting to delete a single product referenced by an active bundle |
| `410` | `DOWNLOAD_TOKEN_EXPIRED` / `DOWNLOAD_LIMIT_REACHED` / `DOWNLOAD_TOKEN_REVOKED` | Download link expired, download cap hit, or revoked by admin/refund |
| `429` | `RATE_LIMIT_EXCEEDED` | Login, magic-link, order-lookup, or `/api/track` rate limit hit |
| `502` | `GATEWAY_VERIFICATION_FAILED` | Automated MFS gateway verification API timeout/5xx (triggers IPN retry) |
| `503` | `STORAGE_UNAVAILABLE` | Cloudflare R2 `NoSuchKey` or storage outage (`downloadCount` not incremented) |
