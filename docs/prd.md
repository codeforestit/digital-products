# Product Requirements Document (PRD): Digital Product E-Commerce Platform (Bangladesh)

**Document Status:** Finalized v1.3 (Architecture & Audit Hardened)  
**Target Market:** Bangladesh (BDT Currency, Bilingual EN + BN, Local MFS Ecosystem)  
**Primary Stack:** Next.js (App Router) · Express.js · MongoDB Atlas · Redis (BullMQ) · Cloudflare R2 / AWS S3  

---

## 1. Project Overview

### 1.1 Background & Problem Statement
Selling digital products in Bangladesh presents unique operational challenges:
1. **Payment Friction:** International card gateways exclude most local buyers; merchants need seamless **bKash, Nagad, and Rocket** support—both automated (for instant delivery) and manual (to launch with zero gateway approval delays).
2. **File Piracy & Unauthorized Sharing:** Direct cloud storage links can be leaked or shared freely. Digital goods require expiring, download-capped, order-verified delivery.
3. **Recurring SaaS Costs:** Third-party email marketing platforms (Klaviyo, Mailchimp, Brevo) and server-side tracking/GTM middleware (Stape, PixelYourSite) add recurring USD subscription costs.
4. **Ad Attribution Loss:** Browser ad-blockers and iOS ITP restrictions degrade Meta Pixel accuracy, hurting ROAS.

### 1.2 Solution Summary
A dedicated bilingual (**English + Bangla**) full-stack e-commerce web application built for selling digital products in Bangladesh with:
- A fast, SEO-friendly **Public Storefront** (with Shopping Cart, guest order lookup, and multi-item checkout) and **Personal Account Portal** (`/account`) built with Next.js.
- A strictly isolated **Admin Panel** (`/admin`) with role-based access (**Super Admin** & **Staff / Order Verifier**) for inventory, bundles, coupons, manual/automated payments, orders, custom HTML emails, and first-party tracking management.
- A **Hybrid Payment System** supporting local automated MFS gateways (UddoktaPay, SSLCommerz, aamarPay, direct bKash/Nagad), Admin/Staff-verified manual MFS payments, and instant ৳0 checkout bypass.
- A **Self-Hosted Custom HTML Email Automation Engine** on Express.js powered by **Redis + BullMQ** and connected to AWS SES, Postmark, ZeptoMail, or custom SMTP.
- A **100% First-Party Server-Side Tracking & Analytics Engine** on Express.js (`/api/track`) that stores funnel events in MongoDB Atlas and dispatches deduplicated events via **Redis + BullMQ** directly to the Meta Graph API (Conversions API).
- A **Persistent Floating WhatsApp Button** for instant pre-sale and post-sale customer support.

---

## 2. Core Objectives & Success Metrics

| ID | Objective | Key Capability & Target KPI |
| :--- | :--- | :--- |
| **OBJ-1** | **Frictionless Discovery & Self-Service** | Fast SSR/ISR bilingual (EN/BN) catalog, Shopping Cart + guest checkout, Phase 1 `/order-lookup`, and Phase 2 `/account`. Target: `>= 60%` checkout completion from `InitiateCheckout`. |
| **OBJ-2** | **Zero-Dependency Launch + Automated Scale** | Manual bKash/Nagad/Rocket TrxID verification from day one alongside automated MFS gateways. Target: `< 15–30 min` manual SLA; `< 5s` automated webhook-to-download latency. |
| **OBJ-3** | **Higher AOV & Conversion Rates** | Shopping Cart multi-item orders, Discount Coupon engine (regular-priced items only), and multi-product Bundle Deals. Target: `+25%` AOV lift from bundles; `0` coupon over-redemptions. |
| **OBJ-4** | **Zero Third-Party ESP SaaS Fees** | In-house custom HTML/CSS email template studio, merge-tag compiler, and BullMQ job queue. Target: `>= 98%` delivery rate; `< 0.5%` bounce/complaint rate. |
| **OBJ-5** | **100% First-Party Attribution & CAPI** | Native Express.js `/api/track` endpoint, `HttpOnly` first-party cookies, MongoDB funnel storage, and BullMQ-backed Meta CAPI dispatch. Target: `>= 95%` deduplication; EMQ `>= 6.5/10`. |
| **OBJ-6** | **Strict Access Control & Anti-Piracy** | Isolated `/admin` routes (`super_admin` vs `staff_verifier`), server-side price/coupon validation, and tokenized, expiring, download-capped links backed by private R2/S3 storage. |

---

## 3. User Roles & Permissions

### 3.1 Role Summary

| Role | Access Level | Authentication |
| :--- | :--- | :--- |
| **Visitor (Guest)** | Public Storefront (`/`, `/products/*`, `/cart`, `/checkout`, `/order-lookup`) | None required (Order confirmation & lookup gated by `orderAccessToken` or `orderNumber` + email/phone) |
| **Registered Customer** *(Phase 2)* | Personal Account Portal (`/account/*`) | Email + Password (with reset) or One-Time Magic Link |
| **Staff / Order Verifier** (`staff_verifier`) | Restricted Admin Panel (`/admin/orders`) | Dedicated `/admin/login` (Hashed password + `HttpOnly` JWT cookie with `tokenVersion`) |
| **Super Admin** (`super_admin`) | Full Admin Panel (`/admin/*`) | Dedicated `/admin/login` (Hashed password + `HttpOnly` JWT cookie with `tokenVersion`) |

### 3.2 Resource Permission Matrix (RBAC)

| Resource / Action | Visitor (Guest) | Registered Customer | Staff Verifier (`staff_verifier`) | Super Admin (`super_admin`) |
| :--- | :---: | :---: | :---: | :---: |
| Browse active catalog & cart (EN/BN) | Yes | Yes | Yes | Yes |
| View/download own confirmed order | Token-gated | Yes (Own only) | No | Yes |
| Request link regeneration *(Phase 2)* | No | Yes (Own only) | No | N/A |
| View `orders` list & inspect TrxID | No | No | Yes | Yes |
| Approve / Reject `pending_verification` | No | No | Yes | Yes |
| Regenerate / Revoke `downloadTokens` | No | No | **No** | Yes |
| Product, Bundle & Coupon CRUD | No | No | **No** | Yes |
| Email Studio, CAPI & `integrationSettings` | No | No | **No** | Yes |
| Manage `staff_verifier` accounts | No | No | **No** | Yes |

### 3.3 Isolation Rules
- **Customer vs. Admin Isolation:** Customer auth tokens (`/account`) must never grant access to `/admin` APIs or routes, and vice versa.
- **Immediate Session Revocation:** `admins.tokenVersion` is embedded in admin/staff JWTs; deactivating a staff user or resetting a password increments `tokenVersion` to immediately invalidate active sessions.
- **No Public Admin Registration:** `/admin/login` has no public signup endpoint; admin and staff accounts are provisioned via CLI or `super_admin`.
- **Automatic Guest-to-Account Linking:** When a customer signs up or logs in via magic link at `/account`, all historical `orders` matching their verified `customerEmail` are automatically linked to their `customerId`.

---

## 4. Core Features & Functional Requirements

### A. Customer Storefront, Cart & Personal Account Portal

| ID | Feature | Functional Requirements |
| :--- | :--- | :--- |
| **FR-A1** | **Homepage, Category Pages & SEO (EN + BN)** | Responsive product grid displaying thumbnail (with `thumbnailAlt`/`thumbnailAltBn`), title, short description, price in **BDT (৳)**, discount/bundle badges, **Add to Cart** and **Buy Now** CTAs, and **EN / BN** switcher (`next-intl`). Dedicated SSR category pages (`/[locale]/category/[slug]`). Dynamic `sitemap.xml`, `robots.txt`, `hreflang` (`en`/`bn`/`x-default`), `canonical` URLs, `noindex` on private/checkout routes, R2 CDN `preconnect`, and JSON-LD (`Product` + `Offer`, `BreadcrumbList`, `FAQPage`, `AggregateRating` in Phase 2). |
| **FR-A2** | **Search & Filtering** | Filter catalog by category, price range (min/max BDT), product type (single/bundle), tags, and keyword search. |
| **FR-A3** | **Product Detail Page & Landing Page Builder (`/[locale]/lp/[slug]`)** | **Product Detail:** Rich-text description, gallery, `demoUrl`, file specs, pricing, bundle items, FAQs, verified reviews *(Phase 2)*, **Add to Cart**, and **Buy Now**.<br>**Landing Page Builder:** Admin can create distraction-free (`hideHeaderFooter`) bilingual campaign pages (`/[locale]/lp/[slug]`) using modular conversion blocks (`hero`, `countdown`, `benefits`, `whats_inside`, `testimonials`, `faq`, `express_checkout`) with an **embedded 1-page Express Checkout** pre-selecting a product/bundle and optional `autoCouponCode`, plus per-page `noIndex` and Meta CAPI attribution (`landingPageId`). |
| **FR-A4** | **Shopping Cart & Multi-Item Checkout** | Persistent Shopping Cart (`localStorage` for guests; synced to MongoDB `carts` for logged-in customers in Phase 2) that revalidates live product availability and prices on `/cart` load and `POST /api/orders`. Checkout captures `customerName`, `customerEmail`, `customerPhone` (WhatsApp), marketing opt-in, interactive **Apply Coupon** box, and active payment method selection. Debounced capture writes `abandonedCheckouts` once email + items are entered *(Phase 2)*. |
| **FR-A5** | **Order Confirmation, Lookup & Legal Pages** | Confirmation URL requires `orderNumber` + cryptographic `orderAccessToken` (preventing IDOR enumeration) and unlocks download button(s) when `paid`. Phase 1 includes `/order-lookup` (`orderNumber` + email/phone) for guests. Storefront includes **Terms & Conditions, Privacy Policy, Refund Policy, and Contact** pages for BD gateway compliance. |
| **FR-A6** | **Personal Account Portal (`/account`)** *(Phase 2)* | - **Login & Reset:** Email/password (with forgot/reset password) or one-time email magic link.<br>- **My Purchases & Download Library:** List all purchased items, remaining downloads (`maxDownloads - downloadCount`), expiration countdown, one-click download, and **Request Link Regeneration** (`POST /api/account/downloads/:tokenId/request-regeneration`).<br>- **Order History & Receipts:** Display payment status, TrxID, applied coupon/discount, and downloadable PDF receipt.<br>- **Profile & Preferences:** Edit name/phone and toggle `marketingOptIn`. |

---

### B. Discount Coupon & Bundle Deals System

| ID | Feature | Functional Requirements |
| :--- | :--- | :--- |
| **FR-B1** | **Coupon Discount Types** | - **Percentage:** Deducts `X%` from eligible subtotal, with optional `maxDiscountAmount` cap (e.g., 25% off up to ৳500).<br>- **Fixed Amount:** Deducts flat BDT amount (e.g., ৳100 OFF), clamped so `discountAmount <= eligibleSubtotal` and `totalAmount >= 0`. |
| **FR-B2** | **No-Stacking Rule (Regular Price Only)** | Promo coupons **cannot** be applied to products with `discountPrice` or to **Bundle Deals** (`productType === 'bundle'`). In a mixed cart, `minOrderAmount` and coupon discounts are evaluated **strictly against the regular-priced items' subtotal**. |
| **FR-B3** | **Product Bundle Deals** | Group `>= 2` `single` products (`bundleProductIds`; no nested bundles or self-references) into a Combo/Bundle. Purchasing a bundle generates **separate, individual `downloadTokens`** for every item in `bundleProductIds`. Active bundle child products cannot be deleted until removed from the bundle. |
| **FR-B4** | **Eligibility & Usage Limits** | `usageLimitTotal` (global cap), `usageLimitPerUser` (default `1`, checked by `customerEmail` OR `customerPhone`), `minOrderAmount`, `applicableProductIds`, `applicableCategories`, `startDate`, `expiresAt` (UTC stored, `Asia/Dhaka` UTC+6 evaluated), and `isActive` toggle. |
| **FR-B5** | **Atomic Reservation & Automatic Release** | Wrapped in a **MongoDB multi-document transaction** during `POST /api/orders`: re-calculates prices server-side and atomically increments `usedCount` (`usedCount < usageLimitTotal`). If a manual MFS order is **rejected**, **cancelled**, or **auto-expired**, `usedCount` is **automatically decremented/released**. |

---

### C. Payment System & Methods (Bangladesh MFS Focus)

| ID | Feature | Functional Requirements |
| :--- | :--- | :--- |
| **FR-C1** | **Automated Gateways & Retry Flow** | Support **UddoktaPay**, **SSLCommerz**, **aamarPay**, and direct **bKash/Nagad**. Redirect to hosted checkout; verify via **webhook/IPN signature + server-to-server API call**. If gateway verification times out/5xx, return `502/503` for gateway retry and never mark `paid`. Unpaid `pending` automated orders offer a **Retry Payment** button until `expiresAt`. |
| **FR-C2** | **Manual MFS Payment** | Support **bKash**, **Nagad**, and **Rocket**. Checkout displays `accountNumber`, `accountType`, EN/BN instructions, and one-click copy. Customer submits normalized `senderNumber` and `transactionId` (uppercase alphanumeric); order saves as `pending_verification`. If rejected, customer receives `rejectionReason` via email with retry/WhatsApp guidance. |
| **FR-C3** | **৳0 Checkout Bypass & Safeguards** | - **৳0 Bypass:** If `totalAmount === 0` after coupon, skip payment gateway/MFS and fulfill immediately.<br>- **Duplicate TrxID Prevention:** Unique sparse index on normalized `orders.transactionId`.<br>- **Atomic Fulfillment & Idempotency:** Use `findOneAndUpdate` with `{ paymentStatus: { $in: ['pending', 'pending_verification'] } }` to prevent double-approval (`409 Conflict`) or duplicate webhook fulfillment.<br>- **Auto-Expiry & Refund Sync:** Unpaid orders auto-expire after 24–48h (releasing coupons); `cancelled`/`refunded` orders set `isRevoked = true` on all `downloadTokens`. |

---

### D. Automated Custom-Coded Email Engine & Transactional Mail Service

| ID | Feature | Functional Requirements |
| :--- | :--- | :--- |
| **FR-D1** | **Custom HTML/CSS Template Studio** | Admin can create/edit bilingual (EN/BN) responsive HTML/CSS templates (Handlebars/EJS). Supports merge tags (`{{customerName}}`, `{{orderNumber}}`, `{{productTitle}}`, `{{downloadLink}}`, `{{expiresAt}}`, `{{couponCode}}`, `{{unsubscribeUrl}}`). Enforces compile-test validation on save, HTML-escapes user inputs, and renders live preview in a `<iframe sandbox>`. |
| **FR-D2** | **Event-Driven Email Flows (Redis + BullMQ)** | - `order_confirmation` *(Phase 1)*: Instant receipt + download link(s).<br>- `order_rejected` / `order_expired` *(Phase 1)*: Notify customer with `rejectionReason` / expiry + coupon release note.<br>- `magic_link` *(Phase 2)*: One-time `/account` login link.<br>- `abandoned_checkout` *(Phase 2)*: BullMQ delayed recovery email (30–60 min).<br>- `post_purchase_cross_sell` *(Phase 2)*: Delayed follow-up (24–72h) recommending `crossSellProductIds` (falling back to same-category top products).<br>- `product_update` *(Phase 2)*: Broadcast to both single-product and bundle buyers (respecting `isSuppressed === false`). |
| **FR-D3** | **Transport, Deliverability & Logs** | Connect via **Nodemailer** to **AWS SES**, **Postmark**, **ZeptoMail**, or **Custom SMTP** (SPF/DKIM/DMARC). Verify SNS/provider signatures on bounce/complaint webhooks (`isSuppressed = true`). Use HMAC-SHA256 signed `unsubscribeUrl`. Log all dispatches in `emailLogs`. |

---

### E. Custom Server-Side Tracking & First-Party Analytics Engine

| ID | Feature | Functional Requirements |
| :--- | :--- | :--- |
| **FR-E1** | **First-Party Ingestion (`/api/track`)** | Next.js sends `PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, and `Purchase` payloads to `/api/track` on the store's own domain/subdomain—zero third-party wrappers, GTM server containers, or tracking SaaS. Protected by rate limiting, origin checks, and bot filtering. |
| **FR-E2** | **First-Party Cookie & Attribution** | Express.js sets/reads `HttpOnly` first-party cookies (`_fpt_id`, `_fbp`, `_fbc`), UTM parameters, and HTTP referrer server-side to bypass ITP and store attribution in `trackingEvents`. |
| **FR-E3** | **Direct Meta Graph API (CAPI) Dispatcher (Redis + BullMQ)** | Normalize and SHA-256 hash PII (`em`, `ph`, `fn`, `ln`), attach shared `event_id` UUIDs for deduplication, and enqueue jobs in **BullMQ** to POST to `https://graph.facebook.com/v21.0/{PIXEL_ID}/events`. Retry `429`/`5xx` with exponential backoff; halt and alert `super_admin` on `400`/`401`. |
| **FR-E4** | **Admin Tracking Studio & Analytics** | Configure `metaPixelId`, `capiAccessToken`, `testEventCode`, and toggles in `/admin`. View funnel conversion dashboards, ROAS metrics (`Asia/Dhaka` aligned), and `capiEventLogs`. Support optional outbound webhooks. |

---

### F. Floating WhatsApp Button

| ID | Feature | Functional Requirements |
| :--- | :--- | :--- |
| **FR-F1** | **Persistent Widget** | Fixed-position button in the bottom-right corner across all public storefront pages, opening `https://wa.me/{ADMIN_NUMBER}`. |
| **FR-F2** | **Context-Aware Pre-Fill** | On product or bundle detail pages, pre-fills: `"Hi, I have a question about [Product Name] ([URL])"`. |

---

### G. Admin Panel & Notifications (Role-Based Access)

| ID | Feature | Functional Requirements |
| :--- | :--- | :--- |
| **FR-G1** | **Admin & Staff Auth + Reset** | `/admin/login` with rate limiting, `bcrypt`/`argon2`, `HttpOnly` JWTs (`tokenVersion`), plus secure password reset for `super_admin`/`staff_verifier`. |
| **FR-G2** | **Dashboard & System Alerts** | KPIs (products, customers, orders, pending verifications, revenue in BDT, coupon redemptions, email health, CAPI sync). Real-time badge/email alert to Staff on new `pending_verification` orders (`< 15–30 min` SLA), and critical alerts to `super_admin` on BullMQ DLQ failures, CAPI `401`, or repeated webhook failures. |
| **FR-G3** | **Product & Bundle CRUD** *(Super Admin)* | Create/edit/delete products/bundles, toggle `isActive`, direct-to-R2/S3 pre-signed PUT uploads, update `version`, and trigger `product_update` broadcasts. |
| **FR-G4** | **Order, Verification, Token & Audit Management** | Staff + Super Admin: filter orders, inspect TrxID/coupon, **Approve & Deliver** or **Reject** (with `rejectionReason`). Super Admin only: regenerate/revoke `downloadTokens` and process customer regeneration requests. All sensitive Admin/Staff mutations are recorded in immutable **`auditLogs`**. |
| **FR-G5** | **Coupons, Email Studio, DLQ & Settings** *(Super Admin)* | Manage coupons, bilingual HTML templates, `emailLogs`, BullMQ DLQ **Retry** actions, payment/MFS settings, SMTP/SES credentials, Meta Pixel/CAPI keys, and staff accounts. |

---

### H. Secure Download Link System

| ID | Feature | Functional Requirements |
| :--- | :--- | :--- |
| **FR-H1** | **Private & Public Cloud Storage** | Store digital product files in a **private Cloudflare R2** bucket (`fileKey`, never exposed in APIs) and store public `thumbnailUrl`/`galleryUrls` in a separate **public R2 bucket / CDN**. Pre-signed PUT uploads enforce `Content-Type`, max file size (e.g., `2 GB`), and 10-minute expiry. |
| **FR-H2** | **Tokenized Download Verification** | Store `tokenHash` in `downloadTokens`, tied to `orderId` and `productId` (one token per item in cart/bundle). Accessible via confirmation page + email (Phase 1) and `/account` (Phase 2). |
| **FR-H3** | **Enforcement & Range-Safe Delivery** | Verify `tokenHash`, `isRevoked === false`, `expiresAt > now`, `downloadCount < maxDownloads`, and parent order `paid`. Increment `downloadCount` **once per pre-signed GET URL issuance** (e.g., 5-min TTL) so multi-connection download managers (IDM/HTTP Range) do not burn multiple counts. Catch R2/S3 `NoSuchKey` cleanly (`503` without incrementing `downloadCount` + alert `super_admin`). |

---

## 5. Core User Workflows

### 5.1 Workflow 1: Automated Payment (or ৳0 Bypass), Cart & Fulfillment
1. **Discovery & Cart:** Visitor browses storefront in EN/BN (`PageView` / `ViewContent`), adds items to **Shopping Cart** (`AddToCart`), and enters checkout (`InitiateCheckout`).
2. **Coupon Validation:** Visitor applies promo code; discount applies to **regular-priced items only** (no stacking on `discountPrice` or bundles).
3. **Payment or ৳0 Bypass:**
   - If `totalAmount === 0`, skip gateway and fulfill immediately.
   - Otherwise, redirect to hosted MFS gateway (e.g., UddoktaPay / SSLCommerz / bKash). Unpaid `pending` orders allow **Retry Payment** until `expiresAt`.
4. **Server-Side Fulfillment:**
   - Webhook signature + server-to-server verification succeeds; atomic state guard prevents duplicate processing.
   - Generate `downloadTokens` (expanding bundles), log `Purchase` in `trackingEvents`, and enqueue `Purchase` (Meta CAPI) + `order_confirmation` email in **BullMQ** (with MongoDB fallback if Redis is down).

### 5.2 Workflow 2: Manual MFS Payment, Verification & Automatic Coupon Release
1. **Checkout:** Visitor selects Manual bKash / Nagad / Rocket, transfers exact discounted BDT amount, and submits BD-validated `senderNumber` + uppercase `transactionId`.
2. **Atomic Creation:** Inside a MongoDB transaction, backend verifies `transactionId` uniqueness, reserves `coupons.usedCount`, creates order as `pending_verification` with `orderAccessTokenHash`, and alerts Staff/Admin.
3. **Staff / Admin Review:** `staff_verifier` or `super_admin` reviews TrxID in `/admin`:
   - **Approve:** Atomic guard transitions order to `paid`/`completed`, generates `downloadTokens`, enqueues CAPI `Purchase` + `order_confirmation` email.
   - **Reject / Auto-Expire:** Order transitions to `cancelled`/`failed`, **automatically releasing** `coupons.usedCount`, and sends `order_rejected`/`order_expired` email to customer.

---

## 6. System Architecture & Tech Stack

### 6.1 Architecture Diagram

```mermaid
flowchart LR
    User["Customer / Visitor Browser (EN/BN + Pixel)"] -->|SSR / CSR| Next["Next.js App Router (Storefront, Cart, /account, /admin)"]
    User -->|POST /api/track| Express["Express.js Backend API"]
    Next -->|REST API + HttpOnly JWT| Express
    Express -->|Mongoose + Transactions| Mongo[("MongoDB Atlas")]
    Express -->|BullMQ Enqueue| Redis[("Redis Queue + DLQ")]
    Express -->|Pre-signed PUT/GET URLs| Storage[("Cloudflare R2 / AWS S3 Private Bucket")]
    Express -->|Server-to-Server Verify| Gateway["BD MFS Gateways (UddoktaPay / SSLCommerz / bKash)"]
    Redis -->|CAPI Worker + SHA-256 PII| Meta["Meta Graph API (Conversions API)"]
    Redis -->|Mail Worker + Nodemailer| Mail["AWS SES / Postmark / Custom SMTP"]
```

### 6.2 Tech Stack

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router) + Tailwind CSS + `next-intl` | Bilingual (EN + BN) SEO storefront (SSR/ISR), Shopping Cart, `/order-lookup`, `/account`, browser Pixel, and protected `/admin`. |
| **Backend** | Express.js (Node.js) + Zod | REST API, RBAC Admin/Staff & Customer auth, cart/coupon/bundle pricing engine, payment verification, download token service, and `/api/track`. |
| **Database** | MongoDB Atlas (Mongoose) | 12 core collections with multi-document transactions for order/coupon atomicity. |
| **Queue & Workers** | Redis + BullMQ | Async queues (5 retries + exponential backoff + DLQ) for Meta CAPI, Email delivery, abandoned checkout delays, and order auto-expiry. |
| **Payments (BD)** | UddoktaPay / SSLCommerz / Direct bKash & Nagad + Manual MFS | Automated MFS/card checkout with server-to-server verification + Staff/Admin manual TrxID approval. |
| **Custom Mail Engine** | Nodemailer + AWS SES / Postmark / SMTP + Handlebars/EJS | Self-hosted bilingual HTML template compilation, compile validation, and delivery via BullMQ. |
| **PDF Receipts** *(Phase 2)* | `PDFKit` | Server-side PDF order receipt generation for `/account`. |
| **Analytics & Ads** | Express.js `/api/track` + Direct Meta Graph API + Lightweight Pixel | First-party attribution cookies, MongoDB funnel storage, SHA-256 PII hashing, and `event_id` deduplication. |
| **File Storage** | Cloudflare R2 / AWS S3 | Private object storage; policy-restricted pre-signed PUT uploads and range-safe pre-signed GET downloads. |

---

## 7. High-Level Database Structure (MongoDB Atlas)

| Collection | Key Fields & Indexes |
| :--- | :--- |
| **`admins`** | `_id`, `email` (unique), `passwordHash`, `name`, `role` (`super_admin` \| `staff_verifier`), `tokenVersion`, `isActive`, `lastLogin`, `createdAt` |
| **`customers`** | `_id`, `email` (unique), `passwordHash` (nullable), `name`, `phone`, `preferredLocale` (`en` \| `bn`), `marketingOptIn`, `isSuppressed`, `lastLogin`, `createdAt` |
| **`sessions`** | `_id`, `userId`, `userType` (`admin` \| `customer`), `refreshTokenHash` (unique), `userAgent`, `ip`, `expiresAt` (TTL index), `isRevoked`, `createdAt` |
| **`authTokens`** | `_id`, `email`, `userType` (`admin` \| `customer`), `purpose` (`magic_link` \| `password_reset`), `tokenHash` (unique), `expiresAt` (TTL index), `usedAt`, `createdAt` |
| **`products`** | `_id`, `title`, `titleBn`, `slug` (unique), `description`, `descriptionBn`, `productType` (`single` \| `bundle`), `bundleProductIds` (`[ObjectId]`), `crossSellProductIds` (`[ObjectId]`), `price`, `discountPrice`, `category`, `tags`, `version`, `demoUrl` (nullable), `thumbnailUrl`, `thumbnailAlt`, `thumbnailAltBn`, `galleryUrls`, `faqs`, `metaTitle`, `metaTitleBn`, `metaDescription`, `metaDescriptionBn`, `ogImageUrl`, `fileKey`, `fileSize`, `isActive`, `createdAt`, `updatedAt` |
| **`landingPages`** | `_id`, `title`, `titleBn`, `slug` (unique), `targetProductId` (ref `products`), `autoCouponCode` (nullable), `sections` (`[{type, order, isEnabled, content}]`), `hideHeaderFooter`, `metaTitle`, `metaTitleBn`, `metaDescription`, `metaDescriptionBn`, `ogImageUrl`, `noIndex`, `isActive`, `createdAt`, `updatedAt` |
| **`carts`** *(Phase 2)* | `_id`, `customerId` (unique ref), `items` (`[{productId, addedAt}]`), `updatedAt` |
| **`reviews`** *(Phase 2)* | `_id`, `productId`, `customerId`, `orderId`, `rating` (1–5), `comment`, `isApproved`, `createdAt` |
| **`auditLogs`** | `_id`, `actorId`, `actorRole`, `action`, `targetType`, `targetId`, `metadata`, `ip`, `createdAt` |
| **`coupons`** | `_id`, `code` (unique uppercase), `discountType` (`percentage` \| `fixed`), `discountValue`, `maxDiscountAmount` (nullable), `minOrderAmount`, `applicableProductIds`, `applicableCategories`, `usageLimitTotal` (nullable), `usageLimitPerUser` (default `1`), `usedCount`, `startDate`, `expiresAt`, `isActive`, `createdAt` |
| **`orders`** | `_id`, `orderNumber` (unique), `orderAccessTokenHash`, `customerId` (nullable ref), `customerName`, `customerEmail`, `customerPhone`, `locale` (`en` \| `bn`), `items` (`[{productId, title, originalPrice, price, isDiscounted, isBundle}]`), `subtotalAmount`, `couponCode` (nullable), `discountAmount`, `totalAmount`, `paymentMode` (`automated` \| `manual` \| `free`), `paymentMethod`, `senderNumber`, `transactionId` (unique sparse index), `gatewayTrxRef`, `paymentStatus`, `orderStatus`, `rejectionReason` (nullable), `expiresAt`, `trackingMeta` (`{fbp, fbc, clientIp, userAgent, purchaseEventId, capiSent}`), `verifiedBy`, `verifiedAt`, `createdAt` |
| **`emailTemplates`** | `_id`, `triggerKey` (unique: `order_confirmation`, `order_rejected`, `order_expired`, `magic_link`, `abandoned_checkout`, `post_purchase_cross_sell`, `product_update`), `name`, `subject`, `subjectBn`, `htmlBody`, `htmlBodyBn`, `delayMinutes`, `isEnabled`, `updatedAt` |
| **`emailLogs`** | `_id`, `recipientEmail`, `triggerKey`, `orderId` (nullable), `subject`, `status` (`queued` \| `sent` \| `failed` \| `bounced`), `providerMessageId`, `errorMessage`, `retryCount`, `sentAt`, `createdAt` |
| **`abandonedCheckouts`** | `_id`, `customerEmail`, `customerName`, `items`, `totalAmount`, `recoveryToken`, `reminderSent`, `recoveredOrderId`, `createdAt` |
| **`integrationSettings`** | `_id`, `paymentProviders`, `metaPixelId`, `capiAccessTokenEncrypted`, `testEventCode`, `isCapiEnabled`, `mailTransport` (`ses` \| `smtp` \| `postmark`), `smtpHost`, `smtpPort`, `smtpUser`, `smtpPassEncrypted`, `senderName`, `senderEmail`, `updatedAt` |
| **`capiEventLogs`** | `_id`, `eventName`, `eventId`, `orderId`, `status`, `metaResponse`, `createdAt` |
| **`trackingEvents`** | `_id`, `eventName`, `eventId`, `sessionId`, `customerId` (nullable), `orderId` (nullable), `productId` (nullable), `landingPageId` (nullable), `utmParams`, `fbp`, `fbc`, `clientIp`, `userAgent`, `capiStatus` (`pending` \| `sent` \| `failed`), `createdAt` |
| **`downloadTokens`** | `_id`, `orderId`, `productId`, `tokenHash` (unique), `expiresAt`, `maxDownloads`, `downloadCount`, `isRevoked`, `regenerationStatus` (`none` \| `requested` \| `approved` \| `denied`), `createdAt` |

---

## 8. Security, Validation & Fault-Tolerance Requirements

### 8.1 Authentication & Secret Protection
- Strict middleware separation between Customer (`/account`) and Admin (`/admin`) JWTs, plus RBAC (`super_admin` vs `staff_verifier`) and `tokenVersion` revocation.
- Passwords hashed with `bcrypt`/`argon2`; JWTs in `HttpOnly`, `Secure`, `SameSite` cookies; rate limiting on login, magic-link, and `/api/track`.
- `capiAccessToken`, `smtpPassEncrypted`, and gateway secrets encrypted at rest with AES-256-GCM; stripped from all non-super-admin DTOs.

### 8.2 Input Validation & Integrity
- **Zod/Joi Schema Validation:** BD mobile regex (`^(?:\+88)?01[3-9]\d{8}$`), normalized uppercase `transactionId` (`^[A-Z0-9]{6,30}$`), coupon bounds, non-nested bundle validation, and Handlebars/EJS compile-test on template save.
- **Promotion & Payment Integrity:** Server-side price/no-stacking coupon computation, MongoDB multi-document transactions, atomic coupon reservation & automatic release on rejection/expiry, server-to-server webhook verification, and unique `transactionId` index.

### 8.3 Email Security & Deliverability
- HTML-escape user-supplied merge tags; sandboxed preview `<iframe>`; SPF/DKIM/DMARC; verified bounce/complaint webhooks; HMAC-SHA256 signed `unsubscribeUrl`.

### 8.4 Privacy, Anti-Piracy & Fault Tolerance
- SHA-256 hash PII before Meta Graph API dispatch; strict CORS, Helmet, and NoSQL injection sanitization.
- Never expose `fileKey`; verify `tokenHash`, `isRevoked`, `expiresAt`, `downloadCount`, `orderStatus`, and `orderAccessToken` on access.
- **Fault Tolerance & Observability:** If Redis is down, fallback to MongoDB (`queued`/`pending`) and reconcile via sweep; BullMQ jobs use 5 retries with exponential backoff + DLQ; `/api/health` monitors MongoDB, Redis, and SMTP; daily MongoDB backups and R2/S3 versioning; `Asia/Dhaka` (UTC+6) timezone alignment for reporting.

---

## 9. Phased Implementation Plan

### Phase 1: MVP (Launch-Ready Core)
- Bilingual (**EN + BN**) responsive Next.js storefront (catalog, search/filter, product & bundle detail pages, **Shopping Cart**, checkout with non-stacking coupon input + ৳0 bypass, `/order-lookup`, token-gated order confirmation, and Legal pages).
- Floating WhatsApp button with product/bundle-aware pre-filled messages.
- Admin Panel with **RBAC** (`super_admin` & `staff_verifier`), `tokenVersion` revocation, password reset, product & bundle CRUD, policy-restricted direct-to-R2/S3 uploads, and order dashboard.
- Discount coupon engine (regular-price-only rule, atomic reservation + automatic release on reject/expire).
- Manual MFS payment (bKash, Nagad, Rocket with Staff/Admin approval & rejection emails) + 1 automated local gateway (UddoktaPay or SSLCommerz) with payment retry.
- Tokenized, expiring, range-safe download links.
- **Redis + BullMQ** (with MongoDB fallback & DLQ) powering `/api/track` + Meta CAPI dispatch and custom HTML `order_confirmation` / `order_rejected` / `order_expired` emails.

### Phase 2: Customer Retention & Self-Hosted Email Flows
- Personal Account Portal (`/account`) with password/magic-link login, password reset, auto-linked guest orders, download library, link regeneration request workflow, and `PDFKit` receipts.
- Full Custom Email Template Studio in `/admin` (EN + BN templates, compile validation, sandboxed preview, test email sender).
- BullMQ scheduled/delayed jobs for `abandoned_checkout` recovery, `post_purchase_cross_sell`, `product_update` broadcasts (including bundle buyers), and bounce/suppression handling.

### Phase 3: Scale & Advanced Analytics
- Direct bKash & Nagad merchant API integrations.
- Automated WhatsApp Business API / SMS download link delivery.
- Advanced first-party coupon, bundle, and campaign ROAS attribution dashboards in `/admin`.
- Optional international currency and Stripe card support.
