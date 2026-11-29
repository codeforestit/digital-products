# System Architecture: Digital Product E-Commerce Platform (Bangladesh)

**Document Status:** Finalized v1.2 (Hardened)  
**Architecture Style:** TypeScript Monorepo · Layered Monolith (Express.js Backend) · Next.js App Router Frontend  
**Based On:** [prd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prd.md) (Finalized v1.3)  

---

## 1. Architectural Overview

The system follows a **Two-Tier Web Application** in a **TypeScript Monorepo** with a **Layered Monolith Backend**:
1. **Frontend Tier (`apps/web` — Next.js App Router):** Handles SSR/ISR SEO-friendly storefront pages (EN + BN), Shopping Cart state, checkout UI, `/order-lookup`, `/account` *(Phase 2)*, `/admin` dashboard, and lightweight browser Meta Pixel.
2. **Backend Tier (`apps/api` — Express.js Layered Monolith):** A single cohesive TypeScript/Node.js codebase organized into strict horizontal layers (**Routes → Middlewares → Controllers → Services → Repositories/Models**) and modular business domains, backed by **MongoDB Atlas**, **Redis (BullMQ)**, and **Cloudflare R2** (S3-compatible, zero egress fees).
3. **Shared Package (`packages/shared`):** Houses shared **Zod** validation schemas, TypeScript DTOs, enums (`UserRole`, `OrderStatus`, `PaymentMethod`), and error codes used by both `apps/web` and `apps/api`.

### 1.1 Finalized Architectural Decisions
- **Same-Root Domain API Routing:** Public traffic hits `yourdomain.com`, and `/api/*` is proxied via **Nginx Reverse Proxy / Next.js Rewrites** to Express.js. This guarantees `HttpOnly` auth and tracking cookies (`_fpt_id`, `_fbp`, `_fbc`) remain **100% first-party** without browser ITP restrictions or CORS pre-flight overhead.
- **Standardized API Response Envelope:** Every REST endpoint returns a consistent JSON contract:
  - Success: `{ "success": true, "data": { ... } }`
  - Error: `{ "success": false, "error": { "code": "COUPON_EXPIRED", "message": "..." } }`
- **Isolated Auth & Token Revocation:** Separate JWT secrets (`ADMIN_JWT_SECRET` vs. `CUSTOMER_JWT_SECRET`), separate `HttpOnly` access + refresh cookies, and `admins.tokenVersion` checks for instant `staff_verifier` / `super_admin` session revocation.
- **Separate BullMQ Worker Process:** `server.ts` (HTTP API) and `worker.ts` (BullMQ consumers) run as two independent Node.js processes from the same `apps/api` codebase, isolating API latency from Email/CAPI network retries.
- **Cloudflare R2 Primary Storage (Private + Public Separation):** Uses `@aws-sdk/client-s3` targeting **Cloudflare R2** for **zero egress fees**—a **private R2 bucket** for paid digital files (`fileKey`, up to 2 GB) and a separate **public R2 bucket / CDN** for product thumbnails & gallery images.
- **Webhook Raw-Body Preservation:** `/api/webhooks/*` routes mount `express.raw()` before `express.json()` so payment gateway IPNs and AWS SNS bounce webhooks verify HMAC signatures reliably.

---

## 2. High-Level & Layered Architecture Diagrams

### 2.1 System Context Diagram

```mermaid
flowchart LR
    Browser["Visitor / Customer / Admin Browser (EN/BN)"]
    Proxy["Nginx / Next.js Reverse Proxy (Same-Root Domain)"]
    Next["apps/web: Next.js App Router (SSR/ISR + UI)"]
    Express["apps/api (server.ts): Express.js Layered Monolith"]
    Worker["apps/api (worker.ts): BullMQ Worker Process"]
    Mongo[("MongoDB Atlas (Replica Set + Transactions)")]
    Redis[("Redis (BullMQ Queues + DLQ + Rate Limit)")]
    R2[("Cloudflare R2 Private Bucket (Zero Egress)")]
    MFS["BD Gateways (UddoktaPay / SSLCommerz / bKash)"]
    Meta["Meta Graph API (CAPI v21.0)"]
    SMTP["AWS SES / Postmark / Custom SMTP"]

    Browser -->|HTTPS| Proxy
    Proxy -->|Page Routes| Next
    Proxy -->|/api/* + HttpOnly Cookies| Express
    Next -->|SSR Internal Fetch| Express
    Express -->|Mongoose + Transactions| Mongo
    Express -->|Enqueue Jobs| Redis
    Express -->|Pre-signed PUT / GET| R2
    Express -->|Webhook / Server Verify| MFS
    Redis -->|Consume Jobs| Worker
    Worker -->|Read/Update Logs & Orders| Mongo
    Worker -->|SHA-256 PII + Events| Meta
    Worker -->|Send Compiled HTML| SMTP
```

### 2.2 Express.js Layered Monolith Structure

```mermaid
flowchart TB
    Req["Incoming HTTP Request (/api/*)"] --> MW["1. Middleware Layer (Helmet, Cookie Parser, Rate Limit, Auth/RBAC, Shared Zod Validation)"]
    MW --> Route["2. Router Layer (Express Routes per Domain)"]
    Route --> Ctrl["3. Controller Layer (Parse Req, Call Service, Return Standard DTO Envelope)"]
    Ctrl --> Svc["4. Service Layer (Business Logic, Pricing, Transactions, Token Crypto)"]
    Svc --> Repo["5. Repository / Data Layer (Mongoose Models & Atomic Queries)"]
    Svc --> Adapter["6. Infrastructure Adapters (R2 S3-SDK, Gateway Clients, BullMQ Producer, Crypto)"]
    Repo --> DB[("MongoDB Atlas")]
```

---

## 3. Monorepo & Directory Structure

```text
digital-product-platform/
├── packages/
│   └── shared/                       # Shared TypeScript types, Zod schemas, error codes, constants
│       └── src/
│           ├── schemas/              # order, coupon, auth, track, product, landingPage, email Zod schemas
│           └── types/                # DTOs, roles, payment/order status enums
├── apps/
│   ├── web/                          # Next.js (App Router, TypeScript, Tailwind, shadcn/ui, next-intl)
│   │   └── src/
│   │       ├── app/
│   │       │   ├── [locale]/         # EN / BN storefront, /category/[slug], /lp/[slug], /cart, /checkout, /order-lookup, /legal, /account (Phase 2)
│   │       │   └── admin/            # Isolated Admin & Staff Panel (/admin/login, /orders, /products, /landing-pages...)
│   │       ├── components/           # Storefront, Cart, Floating WhatsApp, Admin UI
│   │       ├── lib/                  # API client, Meta Pixel helper, i18n config
│   │       └── middleware.ts         # Locale routing + Admin/Account route guards
│   │
│   └── api/                          # Express.js Layered Monolith (TypeScript)
│       └── src/
│           ├── config/               # Env validation (Zod), MongoDB, Redis, Cloudflare R2, Logger
│           ├── middlewares/          # auth.middleware, rbac.middleware, validate.middleware, error.middleware, rateLimit
│           ├── modules/              # Domain-organized vertical slices
│           │   ├── auth/             # Customer & Admin/Staff auth, refresh tokens, password reset, tokenVersion
│           │   ├── catalog/          # Products, bundles, categories, R2 pre-signed PUT
│           │   ├── coupons/          # Coupon CRUD, no-stacking eligibility, atomic reserve/release
│           │   ├── orders/           # Cart revalidation, ৳0 bypass, manual MFS, gateway webhooks, auto-expiry
│           │   ├── downloads/        # Token generation, range-safe verification, R2 pre-signed GET
│           │   ├── emails/           # Template studio, Handlebars compiler, SES/SMTP, bounce/unsubscribe
│           │   ├── tracking/         # /api/track, _fpt_id/_fbp/_fbc cookies, Meta CAPI dispatcher
│           │   ├── settings/         # integrationSettings (AES-256-GCM encrypted secrets)
│           │   └── health/           # /api/health (Mongo, Redis, SMTP checks)
│           ├── queues/               # BullMQ queue definitions & workers (email.worker, capi.worker, orderExpiry.worker)
│           ├── utils/                # Crypto (AES-256-GCM, SHA-256, HMAC), BD phone/TrxID normalizers
│           ├── app.ts                # Express app setup
│           ├── server.ts             # HTTP API server entrypoint
│           └── worker.ts             # Standalone BullMQ worker entrypoint
```

---

## 4. Layer Responsibilities

| Layer | Responsibility | Strict Rules |
| :--- | :--- | :--- |
| **1. Routes** | Map HTTP verbs/paths to middlewares and controllers. | No business logic or DB calls. |
| **2. Middlewares** | Security headers (`helmet`), cookie parsing, Redis-backed rate limiting, dual-context JWT verification (`auth`), RBAC (`super_admin` vs `staff_verifier`), and shared **Zod** request validation. | Reject invalid payloads/tokens early before reaching controllers. |
| **3. Controllers** | Extract validated inputs (`req.body`, `req.params`, `req.user`), invoke Service methods, and return `{ success, data, error }` DTOs. | Never import Mongoose models directly; strip sensitive fields (`fileKey`, secrets). |
| **4. Services** | Core business rules: cart price sync, no-stacking coupon math, MongoDB transactions, gateway verification, token hashing, email compilation, CAPI payload building. | Framework-agnostic (no `req`/`res` objects); throws typed domain errors (`ConflictError`, `ValidationError`). |
| **5. Repositories / Models** | Mongoose schemas, indexes, and atomic DB operations (`findOneAndUpdate` guards, `$inc` conditional updates). | Encapsulate DB queries and transaction session passing (`session`). |
| **6. Workers (`worker.ts`)** | Consume BullMQ Redis queues for Email delivery, Meta CAPI dispatch, abandoned checkout checks, and unpaid order auto-expiry. | Idempotent job handlers; 5 retries with exponential backoff + DLQ surfacing. |

---

## 5. Key Domain Architecture & Data Flows

### 5.1 Authentication & RBAC Flow
- **Dual-Context `HttpOnly` JWT + Refresh Token Rotation:**
  - **Admin / Staff:** `admin_access_token` (15m–2h) + `admin_refresh_token` (7d) signed with `ADMIN_JWT_SECRET`. Payload includes `{ sub, role: 'super_admin' | 'staff_verifier', tokenVersion }`.
  - **Customer *(Phase 2)*:** `customer_access_token` (15m) + `customer_refresh_token` (30d) signed with `CUSTOMER_JWT_SECRET`.
  - **Session & Token Storage:** Hashed refresh tokens are stored in MongoDB `sessions` (TTL-indexed) to support rotation, logout, and reuse detection; one-time magic-link & password-reset hashes live in `authTokens` (TTL-indexed).
- **SSR Cookie Forwarding (`apps/web`):** Next.js Server Components for `/account` and `/admin` use a shared `serverFetch` helper (`apps/web/src/lib/`) that forwards incoming browser `Cookie` headers to Express.js.
- **Immediate Revocation & Audit Trail:** `requireAdmin(['super_admin'])` verifies JWT signature + `admins.isActive` + `admins.tokenVersion`. All sensitive Admin/Staff actions write to immutable `auditLogs`.
- **Guest Order Access:** Confirmation URLs require `orderNumber` + cryptographic `orderAccessToken` (verified against `orders.orderAccessTokenHash`) to prevent IDOR enumeration.

### 5.2 Order, Coupon & Payment Fulfillment Flow
1. `POST /api/orders` validates cart items against live `products` (re-calculating `subtotalAmount`, blocking inactive items).
2. Inside a **MongoDB Multi-Document Transaction**:
   - If `couponCode` is provided, `CouponService` evaluates eligibility strictly on **regular-priced items** (excluding `discountPrice` and `bundle` items) and atomically increments `usedCount` (`usedCount < usageLimitTotal`).
   - If `totalAmount === 0` (`paymentMode: 'free'`), order is saved as `paid`/`completed` and `downloadTokens` are created immediately.
   - If `paymentMode === 'manual'`, `transactionId` is normalized (`trim().toUpperCase()`), checked for uniqueness, and order is saved as `pending_verification` + BullMQ schedules an auto-expiry job (24–48h).
   - If `paymentMode === 'automated'`, order is saved as `pending` + gateway session URL is returned + BullMQ schedules auto-expiry.
3. On **Webhook Verification** or **Staff Approval**, `OrderService` runs `findOneAndUpdate({ _id, paymentStatus: { $in: ['pending', 'pending_verification'] } }, ...)` to prevent double-fulfillment (`409 Conflict`), expands bundles into individual `downloadTokens`, logs `Purchase` in `trackingEvents`, and enqueues BullMQ jobs for **Meta CAPI** and **`order_confirmation` email**.
4. On **Rejection** or **Auto-Expiry**, `OrderService` transitions status and atomically decrements `coupons.usedCount` (`$inc: { usedCount: -1 }`).

### 5.3 First-Party Tracking & BullMQ Fallback
- Browser calls `POST /api/track` via the same-root domain proxy (`/api/track`) so `HttpOnly` cookies (`_fpt_id`, `_fbp`, `_fbc`) remain **100% first-party**.
- `TrackingService` writes `trackingEvents` (`capiStatus: 'pending'`) to MongoDB and enqueues a BullMQ job.
- **Redis Outage Resilience & Periodic Reconciliation:** If Redis is unreachable, `TrackingService` and `EmailService` do not fail the HTTP request—records remain in MongoDB (`pending`/`queued`). Additionally, `worker.ts` runs a **5-minute periodic cron sweep** to reconcile missed `orderExpiry` jobs and re-enqueue any `pending`/`queued` MongoDB records once Redis recovers.
- **Graceful Shutdown:** Both `server.ts` and `worker.ts` handle `SIGTERM`/`SIGINT` to drain in-flight HTTP requests and BullMQ Email/CAPI jobs before exiting.

### 5.4 Secure File Upload & Range-Safe Download (Cloudflare R2)
- **Upload (`super_admin`):** Request pre-signed PUT URL (`Content-Type`, max size, 10-min TTL) → upload directly from browser to Cloudflare R2 → save `fileKey` on product.
- **Download:** `GET /api/downloads/:token` validates `tokenHash`, `isRevoked === false`, `expiresAt > now`, `downloadCount < maxDownloads`, and `order.paymentStatus === 'paid'`. Atomically increments `downloadCount` **once** and issues a 5-minute pre-signed R2 GET URL (handling HTTP Range requests from IDM/browsers without burning extra counts).

---

## 6. Deployment Topology

- **Reverse Proxy:** Nginx / Cloudflare routing `/` → `apps/web` and `/api/*` → `apps/api` (`server.ts`) on the same root domain.
- **Web App (`apps/web`):** Next.js (App Router) running on Node/Docker or Vercel.
- **API Server (`apps/api` — `server.ts`):** Stateless Express.js HTTP process.
- **Worker Process (`apps/api` — `worker.ts`):** Independent Node.js process running BullMQ workers (Email, Meta CAPI, Order Auto-Expiry).
- **Data & Storage:** MongoDB Atlas (Replica Set for transactions), Managed Redis (Upstash / Redis Cloud), Cloudflare R2 (Zero Egress).
