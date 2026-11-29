# Step-by-Step Build Prompts Playbook

**Based On:** [prd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prd.md) (v1.3) · [architecture.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/architecture.md) (v1.2) · [api-spec.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/api-spec.md) (v1) · [database-schema.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/database-schema.md) · [database.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/database.md)  

> **How to Use This Playbook:** Execute each prompt sequentially. Every prompt assumes the coding agent reads the referenced spec files and adheres strictly to the **TypeScript Monorepo + Express.js Layered Monolith + `/api/v1` Envelope (`{ success, data, error }`) + MongoDB ACID Transactions** architecture.

---

## Phase 1: MVP (Launch-Ready Core)

### Step 1: Monorepo Initialization & `packages/shared`
```text
Initialize a TypeScript monorepo (`npm` workspaces) matching `architecture.md` Section 3:
- `packages/shared`: shared Zod schemas (`auth`, `product`, `coupon`, `order`, `track`, `email`), TypeScript DTOs, enums (`super_admin`, `staff_verifier`, payment/order statuses), BD phone regex (`^(?:\+88)?01[3-9]\d{8}$`), TrxID regex (`^[A-Z0-9]{6,30}$`), and standard error codes from `api-spec.md` Section 10.
- `apps/api`: Express.js + TypeScript + Mongoose + BullMQ + Zod + Helmet + Cookie-Parser + Vitest.
- `apps/web`: Next.js (App Router, TypeScript) + Tailwind CSS + `shadcn/ui` + `next-intl` (EN & BN) + Vitest.
Configure root scripts (`dev`, `build`, `lint`, `test`, `typecheck`) and strict `tsconfig.json` path aliases. Verify `npm run typecheck` passes.
```

---

### Step 2: Express.js Layered Monolith Core, MongoDB, Redis & Error Handling
```text
Build the core Express.js layered monolith skeleton in `apps/api/src/` following `architecture.md` Sections 2.2, 4, and `api-spec.md` Sections 1 & 10:
1. `config/env.ts`: Validate all required env vars with Zod (`MONGO_URI`, `REDIS_URL`, `ADMIN_JWT_SECRET`, `CUSTOMER_JWT_SECRET`, `ENCRYPTION_KEY_32B`, `R2_*`, `NEXT_PUBLIC_APP_URL`).
2. `config/db.ts` & `config/redis.ts`: Connect MongoDB Atlas (Replica Set) and Redis/BullMQ with graceful error logging.
3. `middlewares/`: `requestId.middleware.ts`, `rateLimit.middleware.ts` (Redis-backed), `validate.middleware.ts` (Zod), and `error.middleware.ts` (centralized handler mapping `AppError`, `ZodError` -> `400 VALIDATION_ERROR`, Mongoose `11000` -> `409`, never leaking stack traces in production).
4. `app.ts`, `server.ts`, and `worker.ts`: Mount `express.raw()` on `/api/webhooks/*` BEFORE `express.json()`, add `X-API-Version: 1.0.0` header, implement `GET /api/health` (Mongo, Redis, SMTP status), and handle `SIGTERM`/`SIGINT` graceful shutdown in both `server.ts` and `worker.ts`.
```

---

### Step 3: Mongoose Models & Indexes (18 Collections)
```text
Implement Mongoose models and indexes in `apps/api/src/modules/*/*.model.ts` strictly matching `database-schema.md` and `database.md` Section 4:
- Phase 1 models: `Admin`, `Customer`, `Session` (TTL `expiresAt`), `AuthToken` (TTL `expiresAt`), `Product` (with SEO fields & `faqs`), `LandingPage` (unique `slug`), `Coupon`, `Order` (unique sparse `transactionId`), `DownloadToken`, `EmailTemplate`, `EmailLog`, `TrackingEvent` (with `landingPageId`), `CapiEventLog`, `IntegrationSetting`, `AuditLog`.
- Phase 2 placeholder models (ready for Phase 2): `Cart`, `Review` (unique `{ orderId, productId }`), `AbandonedCheckout`.
Verify all unique, sparse, TTL, text, and compound indexes (`{ customerId: 1, createdAt: -1 }`, `{ bundleProductIds: 1 }`, `{ paymentStatus: 1, expiresAt: 1 }`, `{ capiStatus: 1, createdAt: 1 }`) are declared cleanly.
```

---

### Step 4: Admin & Staff Authentication + RBAC + Audit Logs
```text
Implement `modules/auth/` and `modules/settings/` in `apps/api`:
1. Admin/Staff Auth (`api-spec.md` Section 6.2): `POST /api/v1/auth/admin/login`, `/refresh` (rotation + reuse detection in `sessions`), `/logout`, `/forgot-password`, `/reset-password` (increments `tokenVersion`), `GET /api/v1/auth/admin/me`.
2. Middleware: `requireAdmin(allowedRoles)` verifying `admin_access_token` (`ADMIN_JWT_SECRET`), `admins.isActive`, and `admins.tokenVersion`.
3. Staff Management (`super_admin` only): `GET/POST/PATCH /api/v1/admin/staff` (disable/reset increments `tokenVersion`).
4. Audit Service: Helper writing immutable `auditLogs` on every Admin/Staff mutation, plus `GET /api/v1/admin/audit-logs`.
5. Create a CLI seed script (`src/scripts/seedAdmin.ts`) to provision the initial `super_admin` and default `integrationSettings` singleton (with AES-256-GCM encryption utility in `utils/crypto.ts`).
```

---

### Step 5: Cloudflare R2 Storage + Product & Bundle CRUD
```text
Implement `modules/catalog/` and R2 adapter in `apps/api`:
1. R2 Adapter (`@aws-sdk/client-s3`): Support separate **Private R2 Bucket** (digital files, max `2 GB`) and **Public R2 Bucket / CDN** (thumbnails & gallery).
2. `POST /api/v1/admin/uploads/presign` (`super_admin`): Return 10-min pre-signed PUT URL enforcing `Content-Type` and `Content-Length`.
3. Admin CRUD (`super_admin`): `GET/POST/PATCH/DELETE /api/v1/admin/products`. Enforce `discountPrice < price`, `bundleProductIds` >= 2 `single` products (no nested bundles or self-refs), and block `DELETE` (`409 BUNDLE_PRODUCT_IN_USE`) if referenced by an active bundle.
4. Public Catalog: `GET /api/v1/products` (EN/BN search, category, price range, type, pagination) and `GET /api/v1/products/:slug`. Strip `fileKey` from all public DTOs.
```

---

### Step 6: Non-Stacking Coupon Engine
```text
Implement `modules/coupons/` in `apps/api`:
1. Admin CRUD (`super_admin`): `GET/POST/PATCH/DELETE /api/v1/admin/coupons` (`code` uppercase, `percentage` 1–100 or `fixed > 0`, `expiresAt > startDate`, `applicableProductIds`, `applicableCategories`).
2. `POST /api/v1/coupons/validate`:
   - Enforce `isActive`, `startDate <= now <= expiresAt` (`Asia/Dhaka` / UTC aligned), `usageLimitTotal`, and `usageLimitPerUser` (checked by `customerEmail` OR `customerPhone` on non-cancelled/non-failed orders).
   - **No-Stacking Rule (`prd.md` FR-B2):** Evaluate `minOrderAmount` and calculate discount **strictly on regular-priced single items** (exclude items with `discountPrice` and `bundle` items). Clamp fixed discount so `discountAmount <= eligibleSubtotal`.
```

---

### Step 7: Cart Revalidation, Orders, ৳0 Bypass & Hybrid BD MFS Payments
```text
Implement `modules/orders/` in `apps/api`:
1. `POST /api/v1/cart/revalidate` and `GET /api/v1/payment-methods`.
2. `POST /api/v1/orders` inside a **MongoDB Multi-Document Transaction** (`database.md` Section 7.1):
   - Revalidate live product prices, compute `originalPrice`, `price`, `isDiscounted`, `isBundle`.
   - Atomically reserve coupon (`usedCount < usageLimitTotal` + date check).
   - Generate `orderNumber` + cryptographic `orderAccessToken` (store `orderAccessTokenHash`).
   - Route by mode: `totalAmount === 0` (`paymentMode: 'free'`) -> immediate `paid`/`completed` + create `downloadTokens`; `manual` -> normalize TrxID (`trim().toUpperCase()`), save `pending_verification`, schedule BullMQ `orderExpiry` (24–48h); `automated` -> save `pending`, init **UddoktaPay** checkout session, schedule `orderExpiry`.
3. `GET /api/v1/orders/:orderNumber` (gated by `orderAccessToken`), `POST /api/v1/orders/lookup` (Phase 1 guest lookup), and `POST /api/v1/orders/:orderNumber/retry-payment`.
4. `POST /api/webhooks/payments/uddoktapay` (`express.raw()`): Verify UddoktaPay API-key/HMAC header + server-to-server `verify-payment` API check; atomically fulfill (`{ paymentStatus: { $in: ['pending', 'pending_verification'] } }`), expand bundles into individual `downloadTokens`, and enqueue CAPI + Email jobs. Add Vitest unit/integration tests for coupon math, ৳0 bypass, and atomic reservation/release.
```

---

### Step 8: Staff/Admin Verification & Range-Safe Secure Downloads
```text
Implement `modules/orders/` admin actions & `modules/downloads/` in `apps/api`:
1. `GET /api/v1/admin/orders` (`staff_verifier` | `super_admin`).
2. `POST /api/v1/admin/orders/:id/approve` (`staff_verifier` | `super_admin`): Atomic `findOneAndUpdate` (`409 ORDER_ALREADY_PROCESSED` guard), expand bundle tokens, enqueue `order_confirmation` email + CAPI `Purchase`, write `auditLogs`.
3. `POST /api/v1/admin/orders/:id/reject` (`staff_verifier` | `super_admin`): Inside MongoDB transaction, mark `failed`/`cancelled` with `rejectionReason`, **atomically decrement `coupons.usedCount` (`-1`)**, enqueue `order_rejected` email, write `auditLogs`.
4. `POST /api/v1/admin/orders/:id/refund`, `POST /api/v1/admin/downloads/:tokenId/regenerate`, and `/revoke` (`super_admin` only).
5. `GET /api/v1/downloads/:token`: Verify `tokenHash`, `!isRevoked`, `expiresAt > now`, `downloadCount < maxDownloads`, `order.paymentStatus === 'paid'`. Increment `downloadCount` **once** and return 5-min Cloudflare R2 pre-signed GET URL (handle `NoSuchKey` -> `503 STORAGE_UNAVAILABLE` without incrementing count).
```

---

### Step 9: Self-Hosted Custom HTML Email Engine & BullMQ Mail Worker
```text
Implement `modules/emails/` and `queues/email.worker.ts` in `apps/api`:
1. Nodemailer transport factory reading encrypted SMTP/AWS SES/Postmark credentials from `integrationSettings` (AES-256-GCM decrypted at runtime).
2. Handlebars compiler that HTML-escapes all customer-supplied merge tags (`{{customerName}}`, etc.) and supports EN (`subject`, `htmlBody`) + BN (`subjectBn`, `htmlBodyBn`).
3. BullMQ `email.worker.ts`: 5 retries with exponential backoff, logs every attempt in `emailLogs`, moves permanent failures to DLQ, and surfaces DLQ alerts.
4. `GET/PUT /api/v1/admin/email-templates/:triggerKey` (compile-test validation on save), `POST .../test`, `GET /api/v1/admin/email-logs`, and `POST /api/webhooks/email/bounce` (`express.raw()`, SNS/Postmark signature verification -> `isSuppressed: true`).
5. Seed default responsive HTML templates for `order_confirmation`, `order_rejected`, `order_expired`, `link_regenerated`, and `password_reset`.
```

---

### Step 10: First-Party Tracking (`/api/v1/track`), Meta CAPI Worker & Reconciliation
```text
Implement `modules/tracking/` and `queues/capi.worker.ts` + `queues/reconcile.worker.ts`:
1. `POST /api/v1/track`: Rate-limited + bot-filtered; sets `HttpOnly` first-party cookies (`_fpt_id`, `_fbp`, `_fbc`), writes `trackingEvents` (`capiStatus: 'pending'`), and enqueues BullMQ CAPI job (falling back gracefully if Redis is down).
2. `capi.worker.ts`: Normalizes and SHA-256 hashes PII (`em`, `ph`, `fn`, `ln`), attaches shared `event_id` for browser Pixel deduplication, POSTs to `https://graph.facebook.com/v21.0/{PIXEL_ID}/events`, logs in `capiEventLogs`. Retries `429`/`5xx` (5 attempts -> DLQ); halts on `400`/`401`.
3. `reconcile.worker.ts`: 5-minute periodic cron sweep handling (a) missed `orderExpiry` unpaid orders (with automatic coupon release + `order_expired` email) and (b) `pending`/`queued` `trackingEvents` & `emailLogs` when Redis recovers.
4. Admin endpoints (`super_admin`): `GET /api/v1/admin/dashboard/kpis`, `/tracking/funnel`, `/tracking/capi-logs`, `POST /api/v1/admin/queues/dlq/:jobId/retry`, `GET/PUT /api/v1/admin/settings`.
```

---

### Step 11: Next.js Bilingual (EN + BN) Storefront, SEO, Landing Pages, Cart & Checkout
```text
Build the public storefront in `apps/web/src/app/[locale]/` using Tailwind CSS + `shadcn/ui` + `next-intl` (EN & BN):
1. Advanced SEO & Layout: Dynamic `sitemap.ts`, `robots.ts` (disallow `/admin`, `/account`, `/cart`, `/checkout`, `/order-confirmation`, `/order-lookup`), `hreflang` (`en`/`bn`/`x-default`), `canonical`, `noindex` on private/checkout pages, R2 CDN `preconnect`, OpenGraph, and JSON-LD (`Product` + `Offer`, `BreadcrumbList`, `FAQPage`), plus EN/BN switcher and persistent **Floating WhatsApp Button**.
2. Catalog, Category & Landing Pages: SSR/ISR grid, dedicated `/[locale]/category/[slug]` pages, Product/Bundle detail page (`demoUrl`, `faqs`, `Add to Cart`, `Buy Now`), and `/[locale]/lp/[slug]` **Sales Landing Page** renderer (modular blocks + `hideHeaderFooter` + **embedded 1-page Express Checkout** with `autoCouponCode` and `landingPageId` CAPI tracking).
3. Shopping Cart & Checkout: Persistent `localStorage` cart synced via `POST /api/v1/cart/revalidate`, checkout form with BD phone validation, non-stacking **Apply Coupon** box, Manual MFS instructions + one-click copy + TrxID input, Automated MFS redirect, and ৳0 instant flow.
4. Confirmation & Guest Lookup: `/order-confirmation/[orderNumber]?accessToken=...` (with Retry Payment if pending automated), `/order-lookup`, and Legal pages (Terms, Privacy, Refund, Contact).
5. Lightweight Browser Meta Pixel helper firing matching `event_id` UUIDs alongside `POST /api/v1/track`.
```

---

### Step 12: Next.js Admin & Staff Panel (`apps/web/src/app/admin/`)
```text
Build the isolated Admin & Staff Panel in `apps/web/src/app/admin/` using `shadcn/ui` components (DataTable, Dialog, Tabs, Badge, Toast):
1. `serverFetch` helper (`apps/web/src/lib/serverFetch.ts`) forwarding browser `Cookie` headers during SSR, plus `/admin/login` and password reset UI.
2. Role-aware navigation (`staff_verifier` sees Orders queue only; `super_admin` sees full panel).
3. Pages:
   - Dashboard KPIs (BDT revenue, orders, pending SLA badge, CAPI & email health, DLQ alerts).
   - Orders & Manual Verification queue (inspect TrxID/coupon, one-click Approve / Reject with reason, Refund/Revoke/Regenerate for `super_admin`).
   - Products & Bundles CRUD (direct-to-R2 pre-signed PUT upload progress bar for private/public files, SEO meta & FAQs editor) + **Landing Page Builder** (`/admin/landing-pages`: modular conversion blocks, `targetProductId`, `autoCouponCode`, `hideHeaderFooter`, `noIndex`).
   - Coupons manager, Email Studio (EN/BN editor + `<iframe sandbox>` preview + test send + `emailLogs`), Tracking/CAPI logs + DLQ Retry, Staff management, `auditLogs`, and Settings (masked secrets).
```

---

## Phase 2: Customer Retention & Self-Hosted Email Automation

### Step 13: Customer Auth & Personal Account Portal (`/[locale]/account`)
```text
Implement Phase 2 Customer Portal across `apps/api` and `apps/web`:
1. Backend (`api-spec.md` Sections 6.1 & 7): Customer register, password login, magic-link login, forgot/reset password, automatic guest-order linking by verified `customerEmail`, `GET /api/v1/account/orders`, `PDFKit` receipt stream (`/receipt`), `/downloads` + `request-regeneration`, `GET/PUT /api/v1/account/cart` sync, `POST /api/v1/account/reviews`, and `/profile`.
2. Frontend (`apps/web/src/app/[locale]/account/`): Login/Magic-link UI, My Purchases & Download Library (remaining downloads, expiry countdown, Request Regeneration button), Order History & PDF download, Verified Review form, and Profile/Marketing opt-in settings.
```

---

### Step 14: Lifecycle Email Flows & One-Click Unsubscribe
```text
Implement Phase 2 automated email flows in `apps/api`:
1. `abandoned_checkout`: `POST /api/v1/abandoned-checkouts` debounced capture on checkout; BullMQ delayed job (30–60 min) checks if `recoveredOrderId` is still null and sends recovery email.
2. `post_purchase_cross_sell`: BullMQ delayed job (24–72h post-paid) recommending `crossSellProductIds` (or same-category fallback).
3. `product_update`: `POST /api/v1/admin/products/:id/notify-buyers` querying both direct buyers and parent bundle buyers (`database.md` Section 6.3).
4. `GET /api/v1/account/unsubscribe?token=...`: Verify HMAC-SHA256 signed token and set `marketingOptIn: false` without affecting transactional receipts.
```

---

## Phase 3: Scale & Advanced Analytics

### Step 15: Direct Merchant APIs, WhatsApp/SMS & ROAS Dashboards
```text
Implement Phase 3 scale features:
1. Direct bKash Tokenized Checkout & Nagad merchant API adapters in `modules/orders/gateways/`.
2. Automated download link delivery via WhatsApp Business API / BD SMS gateway alongside email.
3. Advanced first-party coupon, bundle, and campaign ROAS attribution dashboards in `/admin/analytics`.
4. Optional multi-currency & Stripe card gateway support for international buyers.
```
