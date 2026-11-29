# AI Agent Instructions (`agent.md`)

This document is the **master engineering instruction manual** for any AI model or developer building, extending, or maintaining the **Digital Product E-Commerce Platform (Bangladesh)**. Read this file first before writing or modifying any code.

---

## 1. Project Context & Source of Truth

You are building a **bilingual (English + Bangla)** digital product e-commerce platform tailored for Bangladesh (**BDT ৳** currency, local **bKash / Nagad / Rocket** payments via **UddoktaPay** + manual TrxID verification), with a **self-hosted custom HTML email engine** and a **100% first-party server-side tracking + Meta Conversions API (CAPI)** engine.

**Always consult the project's canonical specs before inventing routes, fields, or behaviors:**
- **Product Requirements:** [prd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prd.md) (Finalized v1.3)
- **System Architecture:** [architecture.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/architecture.md) (Finalized v1.2)
- **API Contract:** [api-spec.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/api-spec.md) (v1)
- **Database Design & Schemas:** [database.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/database.md) & [database-schema.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/database-schema.md) (18 MongoDB collections)
- **Data Flow Diagrams:** [dfd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/dfd.md) (Finalized v1.1)
- **Step-by-Step Build Prompts:** [prompt.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prompt.md)

---

## 2. Tech Stack & Monorepo Standards

- **Monorepo:** TypeScript with **`npm` workspaces**:
  - `packages/shared` — Shared **Zod** schemas, TypeScript DTOs, enums, regexes, and error codes.
  - `apps/web` — **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **`shadcn/ui`**, **`next-intl`** (`en` & `bn`).
  - `apps/api` — **Express.js (TypeScript)** Layered Monolith (`server.ts` HTTP API + `worker.ts` BullMQ worker process).
- **Database & Infra:** **MongoDB Atlas** (Mongoose, Replica Set for multi-document ACID transactions), **Redis + BullMQ** (async Email, Meta CAPI, Order Auto-Expiry + DLQ), **Cloudflare R2** (`@aws-sdk/client-s3` with separate **Private** & **Public** buckets).
- **Testing:** **Vitest** across `apps/api` and `apps/web`.

---

## 3. Architectural Discipline (Layered Monolith)

Follow strict layer boundaries inside `apps/api/src/modules/<domain>/`:
1. **Routes:** Map endpoints (`/api/v1/*`) to middlewares and controllers only. Zero business logic or DB queries.
2. **Middlewares:** `helmet`, `cookie-parser`, Redis rate limiting, dual-context JWT auth, RBAC, and shared Zod validation.
3. **Controllers:** Extract validated inputs, call Services, strip sensitive fields (`fileKey`, encrypted secrets), and return the standard envelope:
   - Success: `{ "success": true, "data": { ... } }`
   - Error: `{ "success": false, "error": { "code": "...", "message": "...", "details?": [...], "requestId": "..." } }`
   - Always include `X-API-Version: 1.0.0` and `X-Request-Id` response headers.
4. **Services:** Pure business logic & MongoDB transactions. **Never** import `req` or `res` into Services; throw typed `AppError` subclasses (`ValidationError`, `ConflictError`, `ForbiddenError`, `NotFoundError`).
5. **Repositories / Models:** Mongoose schemas, indexes, and atomic updates (`findOneAndUpdate`, `$inc`).
6. **Workers (`worker.ts`):** Idempotent BullMQ consumers with 5 retries, exponential backoff, DLQ, and `SIGTERM`/`SIGINT` graceful shutdown.

---

## 4. Non-Negotiable Security & Business Invariants

Do **not** shortcut or bypass any of these rules:

### 4.1 Authentication, RBAC & Privacy
- **Dual JWT Contexts:** Never share secrets or cookies between Admin/Staff (`ADMIN_JWT_SECRET`, `admin_access_token`) and Customer (`CUSTOMER_JWT_SECRET`, `customer_access_token`).
- **Staff RBAC (`staff_verifier` vs `super_admin`):** `staff_verifier` can ONLY view orders and approve/reject `pending_verification` manual MFS orders. Block `staff_verifier` from product/coupon CRUD, token revoke/regenerate, email/CAPI settings, and staff management (`403 FORBIDDEN_ROLE`).
- **Session Revocation:** Always verify `admins.isActive` and `admins.tokenVersion` on admin requests. Store refresh token hashes in `sessions` and magic-link/reset hashes in `authTokens` (both TTL-indexed).
- **Guest Order IDOR Protection:** Gate `/order-confirmation/[orderNumber]` and `GET /api/v1/orders/:orderNumber` with `orderAccessToken` (verified against `orders.orderAccessTokenHash`).
- **SSR Cookie Forwarding:** Next.js Server Components calling `/api/v1/*` for `/account` or `/admin` must forward browser `Cookie` headers via `apps/web/src/lib/serverFetch.ts`.
- **Audit Logging:** Every Admin/Staff mutation (approve, reject, refund, token revoke/regenerate, settings update, staff change) must write an immutable record to `auditLogs`.
- **Secrets at Rest:** Encrypt `capiAccessTokenEncrypted` and `smtpPassEncrypted` with **AES-256-GCM**. Never return secrets or `fileKey` in public or staff DTOs.

### 4.2 Pricing, Coupons, Payments & Transactions
- **No-Stacking Coupon Rule:** Promo coupons apply **strictly to regular-priced single items**. Exclude items with `discountPrice` and `bundle` items (`productType === 'bundle'`). In mixed carts, evaluate `minOrderAmount` and discount % against the regular-priced subtotal only. Clamp fixed discounts so `totalAmount >= 0`.
- **Atomic Coupon Reservation & Release:** Wrap `POST /api/v1/orders` in a **MongoDB multi-document transaction** (`session.withTransaction`). Reserve coupon atomically (`isActive: true`, `startDate <= now <= expiresAt`, `usedCount < usageLimitTotal`). Automatically decrement (`$inc: { usedCount: -1 }`) on manual rejection or order auto-expiry.
- **৳0 Checkout Bypass:** When `totalAmount === 0`, skip UddoktaPay/MFS and fulfill immediately (`paymentMode: 'free'`, `paid`/`completed`).
- **Manual MFS & Gateway Integrity:**
  - Normalize BD phones (`^(?:\+88)?01[3-9]\d{8}$`) and uppercase `transactionId` (`^[A-Z0-9]{6,30}$`, unique sparse index).
  - Mount `express.raw()` on `/api/webhooks/*` **before** `express.json()` so UddoktaPay and AWS SNS signatures verify reliably.
  - Never trust client-side success redirect params—always verify server-to-server. Use atomic `findOneAndUpdate({ _id, paymentStatus: { $in: ['pending', 'pending_verification'] } }, ...)` to prevent double-fulfillment (`409 ORDER_ALREADY_PROCESSED`).
  - Expanding a bundle purchase must generate separate `downloadTokens` for each product in `bundleProductIds`.

### 4.3 Downloads, Email, Tracking & Resilience
- **Range-Safe Downloads:** Increment `downloadTokens.downloadCount` **once** when issuing the 5-minute Cloudflare R2 pre-signed GET URL (not per HTTP Range byte request). If R2 returns `NoSuchKey`, return `503 STORAGE_UNAVAILABLE` without incrementing `downloadCount`.
- **Email Safety:** Validate Handlebars syntax on template save; HTML-escape customer merge tags; render `/admin` live preview in `<iframe sandbox>`; use HMAC-SHA256 signed `unsubscribeUrl`.
- **First-Party Tracking & Redis Resilience:** `/api/v1/track` sets `HttpOnly` `_fpt_id`, `_fbp`, `_fbc` cookies, hashes PII with SHA-256 for Meta CAPI (`event_id` deduplication), and never fails checkout/tracking HTTP requests if Redis is down (persist `pending`/`queued` in MongoDB and reconcile via the 5-minute `reconcile.worker.ts` cron sweep).
- **Timezone:** Store dates in UTC; align `Asia/Dhaka` (UTC+6) boundaries in Admin KPI/funnel aggregations and coupon UI.

---

## 5. Implementation & Verification Checklist

When implementing any feature or fix:
1. Check `packages/shared` first—place shared Zod schemas, DTOs, and error codes there before using them in `apps/api` or `apps/web`.
2. Keep `apps/web` bilingual (`next-intl` EN + BN) using `shadcn/ui` components, with `en` fallback for missing keys.
3. Write **Vitest** tests for critical business logic (coupon no-stacking math, atomic reserve/release, ৳0 bypass, RBAC guards, download token limits).
4. After edits, always run and verify:
   - `npm run typecheck`
   - `npm run lint`
   - `npm test`
