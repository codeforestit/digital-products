# Digital Product E-Commerce Platform (Bangladesh) — Project Specification

## 1. Project Overview

A dedicated e-commerce web application built for selling digital products in Bangladesh with protected file delivery, local MFS payment processing, promotional coupon and bundle deals, customer self-service, a self-hosted custom HTML email automation engine, and a 100% first-party server-side conversion tracking engine. The platform eliminates third-party tracking wrappers, GTM server containers, and analytics SaaS fees by processing events directly via the **Express.js** backend.

The platform consists of a fast, SEO-friendly public storefront and **Customer Account Portal** paired with a restricted **Admin Panel** for managing inventory, promotions, payments, orders, first-party tracking configuration, custom email templates, and secure downloads. A persistent floating WhatsApp button provides direct communication between customers and the store admin.

### Core Objectives
- Enable seamless product discovery, low-friction guest checkout, and self-service purchase history access via a **Personal Account Portal**.
- Support local Bangladeshi payment methods (**bKash**, **Nagad**, **Rocket**) through both automated payment gateways (instant delivery) and manual MFS verification (zero gateway dependency at launch).
- Boost average order value and conversion rates with a configurable **Discount Coupon & Bundle Deals System** featuring percentage/fixed discounts, usage limits, and time constraints.
- Eliminate recurring third-party ESP SaaS fees by running an in-house **Automated Custom-Coded Email Template & Transactional Mail Engine** directly on the Express.js backend using custom HTML/CSS templates and SMTP/AWS SES/Postmark.
- Capture high-accuracy ad attribution and conversion events using a custom **Server-Side Tracking & First-Party Analytics Engine** integrated directly into Express.js, transmitting events directly to **Meta Pixel + Facebook Conversions API (Server-Side Tracking)** with event deduplication and zero third-party tracking middleware fees.
- Restrict store management strictly to authenticated admin access and prevent unauthorized file sharing via tokenized, expiring download links.

---

## 2. User Roles & Permissions

| Role | Access Level | Core Capabilities |
| :--- | :--- | :--- |
| **Visitor (Guest)** | Public Storefront | Browse products and bundle offers, view product details, search/filter catalog, apply promo coupon codes, complete guest checkout, access immediate download links, and contact admin via floating WhatsApp button. |
| **Registered Customer** | Personal Account Portal | Log in via password or magic link, view complete order history, re-access active secure download links, download invoices/receipts, manage profile/marketing preferences, and request link regeneration. |
| **Admin** | Protected Admin Panel | Dedicated admin login, add/edit/delete products and bundles, create/manage discount coupons, attach private digital files, manage custom HTML email templates and SMTP/SES credentials, configure first-party server-side tracking and Meta CAPI, verify manual payments, and manage orders/downloads. |

> **Hybrid Guest & Account Flow:** Customers can check out immediately as guests without mandatory registration, while automatic order-to-email linking allows them to sign in to their Personal Account Portal anytime to view past purchases and re-download files. Admin routes remain strictly isolated under `/admin`.

---

## 3. Core Features & Functional Requirements

### A. Customer Storefront & Personal Account Portal (Frontend)
- **Homepage & Product Catalog:** Responsive product grid displaying thumbnails, titles, short descriptions, pricing (in BDT), bundle badges, and instant call-to-action buttons.
- **Search & Category Filtering:** Filter products by category, price range, or search keywords.
- **Product Detail Page:** Displays full product description, preview images/demo details, file specifications, pricing, included bundle items (if applicable), and an **Order Now / Buy Now** button.
- **Checkout Page with Promo Code Input:** Captures customer details (name, email, phone/WhatsApp number), marketing opt-in checkbox, interactive **Apply Coupon** box with real-time discount calculation, and active payment method selection.
- **Order Confirmation & Download Page:** Displays payment status, order reference number, and unlocks the secure download link immediately upon payment confirmation.
- **Personal Account Portal (`/account`):**
  - **Frictionless Login:** Supports email/password authentication or one-time email magic-link verification, automatically linking all prior guest orders matching the customer's verified email address.
  - **My Purchases & Download Library:** Centralized dashboard listing all purchased digital products, remaining download counts, token expiration timers, and one-click secure download triggers.
  - **Order History & Receipts:** View payment statuses (`Pending Verification`, `Paid`, `Completed`), TrxID records, applied discounts, and downloadable PDF order receipts.
  - **Profile & Subscription Settings:** Update contact details and toggle promotional/product-update email preferences.

### B. Discount Coupon & Bundle Deals System
A flexible promotional engine managed from the Admin Panel to run flash sales, influencer/ad campaigns, and multi-product package offers.

- **Discount Types:**
  - **Percentage Discount:** Deducts a percentage (e.g., `10%`, `25%`, `50%`) from eligible items or cart subtotal, with an optional maximum discount cap (e.g., up to ৳500).
  - **Fixed Amount Discount:** Deducts a flat BDT amount (e.g., ৳100 OFF, ৳250 OFF) when minimum order value requirements are met.
- **Product Bundle Deals:**
  - Group multiple digital products into a single discounted Combo / Bundle Package (e.g., *"Complete Marketing Template Pack — 3 Products for ৳999"*).
  - Purchasing a bundle automatically issues separate, individual secure download tokens for every digital product included in that bundle.
- **Usage Limits & Eligibility Rules:**
  - **Global Redemption Limit:** Cap total uses across the store (e.g., first 50 or 100 buyers only).
  - **Per-Customer Limit:** Restrict redemptions per customer email or phone number (e.g., 1 use per customer) to prevent promo abuse.
  - **Minimum Spend & Product Scope:** Require a minimum cart subtotal and restrict coupons to all products, specific categories, or selected product IDs.
  - **Time Constraints & Scheduling:** Configure exact `startDate` and `expiresAt` timestamps for scheduled campaigns and flash sales, plus a manual active/paused toggle.
- **Server-Side Price & Coupon Re-Validation:** The Express.js backend strictly re-validates coupon eligibility, expiration, and atomic usage counters during order creation so client-side price tampering is impossible.

### C. Payment System & Methods (Bangladesh MFS Focus)
The platform supports a hybrid payment architecture focused on Bangladeshi mobile financial services (**bKash**, **Nagad**, and **Rocket**), configurable from the Admin Panel.

- **Automated Payment Gateways (Instant Delivery):** Supports local MFS & card aggregators (UddoktaPay, SSLCommerz, aamarPay) or direct merchant APIs (bKash Tokenized Checkout, Nagad). The Express.js backend validates gateway webhooks/IPN callbacks server-to-server, marks the order paid, generates the download token(s), fires the server-side `Purchase` event, and triggers automated custom-coded email delivery.
- **Manual MFS Payment (Admin-Verified):** Supports bKash, Nagad, and Rocket (Send Money / Payment). Displays step-by-step instructions and the store account number with one-click copy. Customer submits their **Sender Phone Number** and **Transaction ID (TrxID)**; order saves as `pending_verification` until approved by the Admin.
- **Payment Safeguards & Controls:** Enforces unique TrxID validation to prevent reuse across orders, increments coupon usage atomically, and automatically revokes active download tokens if an order is marked `cancelled` or `refunded`.

### D. Automated Custom-Coded Email Engine & Transactional Mail Service
Instead of relying on expensive third-party email marketing platforms (such as Klaviyo, Mailchimp, or Brevo), the Express.js backend includes a built-in **Custom HTML Email Template & Automation Engine** connected directly to a transactional mail relay (AWS SES, Postmark, ZeptoMail, or custom SMTP via Nodemailer).

- **Custom HTML/CSS Template Manager:**
  - Admin can paste, edit, and preview custom-coded responsive HTML email templates directly inside the Admin Panel (or load versioned `.html`/Handlebars/EJS template files).
  - Supports dynamic merge-tag variables (e.g., `{{customerName}}`, `{{orderNumber}}`, `{{productTitle}}`, `{{downloadLink}}`, `{{expiresAt}}`, `{{couponCode}}`, `{{unsubscribeUrl}}`) injected server-side before dispatch.
  - Includes a **Live Desktop/Mobile Preview** and **Send Test Email** button in the Admin Panel.
- **Automated Event-Driven Email Flows (Background Job Queue):**
  - **Order Confirmation & Secure Download Delivery:** Automatically renders and sends the custom order receipt + tokenized download link template immediately upon automated payment verification or Admin manual TrxID approval.
  - **Magic-Link Login & Account Alerts:** Dispatches branded one-time login links for the Personal Account Portal.
  - **Abandoned Checkout Recovery:** A scheduled background worker (`node-cron` / `BullMQ`) checks unpaid checkout sessions after a configurable delay (e.g., 30–60 minutes) and sends a custom recovery email with a direct checkout resume link.
  - **Post-Purchase Follow-Up & Cross-Sell:** Automatically sends a delayed follow-up email (e.g., 24–72 hours post-purchase) recommending related products or bundle upgrades.
  - **Product Version Update Broadcasts:** When the Admin uploads an updated digital file, sends a custom update notification email to all verified buyers of that product.
- **Deliverability, Bounce & Unsubscribe Handling:**
  - Supports SPF, DKIM, and DMARC authenticated domain sending via AWS SES/SMTP.
  - Processes bounce/complaint webhooks to automatically suppress invalid addresses and includes one-click signed unsubscribe links for promotional/follow-up emails while keeping transactional purchase receipts unaffected.
  - Logs every outgoing email (recipient, template key, status, message ID, error details, and retry count) in MongoDB Atlas.

### E. Custom Server-Side Tracking & First-Party Analytics Engine
To overcome browser ad-blockers, iOS privacy restrictions, and cookie limitations while guaranteeing 100% data ownership without recurring SaaS or middleware fees, the Express.js backend includes a dedicated in-house **Server-Side Tracking & First-Party Analytics Engine**.

- **Zero Third-Party Tracking Wrappers:** Eliminates external plugins (PixelYourSite), GTM server containers, and third-party tracking SaaS (Stape). The Next.js frontend dispatches lightweight first-party event payloads directly to an Express.js endpoint (`/api/track`) hosted on the store's own primary domain or subdomain.
- **First-Party Cookie & Session Attribution:** Express.js sets and manages `HttpOnly` first-party attribution cookies (`_fpt_id`, `_fbp`, `_fbc`, UTM parameters, and HTTP referrer) server-side to bypass browser ITP restrictions, maintaining persistent multi-touch funnel attribution directly inside MongoDB Atlas.
- **Direct Meta Graph API (Conversions API) Dispatcher:** Express.js normalizes and SHA-256 hashes PII (`em`, `ph`, `fn`, `ln`), attaches shared `event_id` UUIDs for browser Pixel deduplication, and transmits events directly to Meta's Graph API (`https://graph.facebook.com/v21.0/{PIXEL_ID}/events`) using an asynchronous queue with automatic retry logic.
- **First-Party Funnel Analytics & Webhook Extensibility:** Logs all raw funnel events (`PageView`, `ViewContent`, `InitiateCheckout`, and `Purchase`) in MongoDB Atlas for in-house conversion and ROAS dashboards in the Admin Panel, while offering configurable outbound webhooks for custom analytics endpoints.
- **Admin Tracking Studio & Event Logs:** Configure Meta Pixel ID, Conversions API Access Token, Test Event Code, and first-party tracking toggles directly in the Admin Panel, with real-time inspection of dispatch and retry logs.

### F. Floating WhatsApp Button
- Fixed-position floating widget visible across all public storefront pages (bottom-right corner) opening a direct chat (`https://wa.me/ADMIN_NUMBER`).
- **Context-Aware Pre-Filled Messages:** On product or bundle pages, automatically pre-fills the product title and URL (e.g., `"Hi, I have a question about [Product Name]"`).

### G. Admin Panel (Admin-Only Access)
- **Strict Admin Authentication:** Dedicated login route (`/admin/login`) isolated from customer accounts, protected by hashed credentials, HTTP-only JWT cookies, and role-based route guards.
- **Dashboard Overview:** Summary metrics for total products, registered customers, total orders, pending verifications, completed orders, total revenue, active coupon redemptions, email delivery health, first-party funnel analytics, and CAPI sync status.
- **Product & Bundle Management (CRUD):** Add/edit individual digital products or multi-item bundles, upload private files, and trigger one-click **Notify Buyers of Update** emails when uploading revised versions.
- **Custom Email Template Studio:** Create/edit raw HTML/CSS email templates per trigger event, preview variable rendering, send test emails, configure automation delays, and inspect email delivery/bounce logs.
- **Coupons & Promotions Manager:** Create/edit/pause coupon codes, set percentage or fixed discounts, configure start/expiry dates, set total and per-user usage caps, and monitor redemption counts.
- **Order & Payment Management:** Filter orders by status, inspect payment mode, applied coupon code, and TrxID, one-click **Approve & Deliver** or **Reject**, and regenerate or revoke download links.
- **Integrations & Settings Panel:** Manage bKash/Nagad/Rocket settings, custom SMTP / AWS SES credentials, and Facebook Pixel / CAPI keys from a unified UI.

### H. Secure Download Link System
- **Private File Storage:** Product files reside in a private cloud bucket (Cloudflare R2 or AWS S3) with public access disabled; raw storage paths are never exposed to the client.
- **Tokenized & Expiring Links:** Cryptographically signed download tokens tied to `orderId` and `productId` (issuing one token per included item for bundle purchases), accessible from both the confirmation email and the customer's Personal Account Portal.
- **Access Controls:** Enforces configurable expiration windows (e.g., 24–72 hours), download caps (e.g., max 3–5 downloads per purchase), and server-side order status checks before issuing short-lived pre-signed URLs.

---

## 4. Core User Workflows

### Workflow 1: Automated Payment, Coupon Validation, Tracking & Custom Email Delivery
1. Visitor browses products or bundle deals (`PageView` / `ViewContent` dispatched to Express.js `/api/track`) and enters checkout (`InitiateCheckout` logged).
2. Visitor enters a promo code; frontend previews the discount while the backend validates coupon active window, minimum spend, and usage limits.
3. Customer completes payment via an automated MFS gateway (e.g., UddoktaPay, SSLCommerz, or bKash).
4. Gateway notifies Express.js backend via webhook; backend verifies transaction authenticity, atomically increments coupon redemption count, marks order `paid`/`completed`, generates secure download token(s), logs first-party analytics event in MongoDB Atlas, dispatches a deduplicated server-side `Purchase` event directly to Meta Graph API, and renders/sends custom HTML confirmation + download link email via transactional mail server.
5. Customer downloads the file(s) immediately or logs into the Personal Account Portal anytime to re-download.

### Workflow 2: Manual MFS Payment & Admin Verification
1. Visitor selects a manual MFS option (bKash/Nagad/Rocket), transfers the final payable amount (after any coupon/bundle discount), and submits their **Sender Number** and **TrxID**.
2. Backend validates uniqueness of TrxID, reserves coupon usage, dispatches first-party `InitiateCheckout` to `/api/track`, and stores order as `pending_verification` with captured attribution metadata (`_fpt_id`, `_fbp`, `_fbc`).
3. Admin verifies receipt of funds in the Admin Panel and clicks **Approve**.
4. Backend updates order to `paid` and `completed`, generates secure download token(s), logs first-party `Purchase` event in MongoDB, transmits deduplicated event directly to Meta Graph API, dispatches custom HTML download email, and unlocks item(s) inside customer Personal Account Portal.

---

## 5. System Architecture & Tech Stack

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router) + Tailwind CSS | Public SEO-friendly storefront (SSR/ISR), bundle displays, checkout UI with coupon validation, Personal Account Portal, browser Meta Pixel, and protected Admin Panel. |
| **Backend** | Express.js (Node.js) | RESTful API, separate Admin & Customer auth, coupon/bundle pricing engine, order/payment verification, download token service, Meta CAPI dispatcher, and custom HTML email scheduler. |
| **Database** | MongoDB Atlas (Mongoose) | Cloud NoSQL database storing admins, customers, products, bundles, coupons, orders, custom email templates, email logs, abandoned checkouts, integration settings, and download tokens. |
| **Payments (BD)** | UddoktaPay / SSLCommerz / Direct bKash & Nagad + Manual MFS | Local bKash, Nagad, and Rocket checkout with server-to-server webhook verification and manual TrxID approval workflows. |
| **Custom Mail Engine** | Nodemailer + AWS SES / Postmark / Custom SMTP + Handlebars/EJS | Self-hosted template compiler and job queue dispatching Admin's custom-coded HTML emails for receipts, magic links, abandoned carts, cross-sells, and product updates. |
| **Analytics & Ads** | Custom Tracking Engine (Express.js `/api/track` + Direct Meta Graph API + Lightweight Browser Pixel) | Zero third-party tracking SaaS or GTM server containers; first-party MongoDB event storage, SHA-256 user-data hashing, and `event_id` deduplication. |
| **File Storage** | Cloudflare R2 / AWS S3 | Private cloud storage for digital product files; issues short-lived pre-signed download URLs on backend approval. |

---

## 6. High-Level Database Structure (MongoDB Atlas)

- **`admins`**: `_id`, `email`, `passwordHash`, `name`, `role`, `lastLogin`, `createdAt`
- **`customers`**: `_id`, `email` (unique), `passwordHash` (nullable for magic-link users), `name`, `phone`, `marketingOptIn`, `isSuppressed` (bounce/complaint flag), `lastLogin`, `createdAt`
- **`products`**: `_id`, `title`, `slug`, `description`, `productType` (`single`, `bundle`), `bundleProductIds` (array of refs for bundles), `price`, `discountPrice`, `category`, `version`, `thumbnailUrl`, `galleryUrls`, `fileKey` (private storage path for single items), `fileSize`, `isActive`, `createdAt`, `updatedAt`
- **`coupons`**: `_id`, `code` (unique uppercase), `discountType` (`percentage`, `fixed`), `discountValue`, `maxDiscountAmount` (nullable), `minOrderAmount`, `applicableProductIds` (empty = all), `usageLimitTotal` (nullable), `usageLimitPerUser` (default 1), `usedCount`, `startDate`, `expiresAt`, `isActive`, `createdAt`
- **`orders`**: `_id`, `orderNumber`, `customerId` (nullable ref), `customerName`, `customerEmail`, `customerPhone`, `items` (`productId`, `title`, `price`, `isBundle`), `subtotalAmount`, `couponCode` (nullable), `discountAmount`, `totalAmount`, `paymentMode` (`automated`, `manual`), `paymentMethod`, `senderNumber`, `transactionId` (unique sparse index), `gatewayTrxRef`, `paymentStatus`, `orderStatus`, `trackingMeta` (`fbp`, `fbc`, `clientIp`, `userAgent`, `purchaseEventId`, `capiSent`), `verifiedBy`, `verifiedAt`, `createdAt`
- **`emailTemplates`**: `_id`, `triggerKey` (unique: `order_confirmation`, `magic_link`, `abandoned_checkout`, `post_purchase_cross_sell`, `product_update`), `name`, `subject`, `htmlBody`, `delayMinutes`, `isEnabled`, `updatedAt`
- **`emailLogs`**: `_id`, `recipientEmail`, `triggerKey`, `orderId` (nullable), `subject`, `status` (`queued`, `sent`, `failed`, `bounced`), `providerMessageId`, `errorMessage`, `retryCount`, `sentAt`, `createdAt`
- **`abandonedCheckouts`**: `_id`, `customerEmail`, `customerName`, `items`, `totalAmount`, `recoveryToken`, `reminderSent`, `recoveredOrderId`, `createdAt`
- **`integrationSettings`**: `_id`, `paymentProviders`, `metaPixelId`, `capiAccessToken` (encrypted), `testEventCode`, `isCapiEnabled`, `mailTransport` (`ses`, `smtp`, `postmark`), `smtpHost`, `smtpPort`, `smtpUser`, `smtpPassEncrypted`, `senderName`, `senderEmail`, `updatedAt`
- **`capiEventLogs`**: `_id`, `eventName`, `eventId`, `orderId`, `status`, `metaResponse`, `createdAt`
- **`trackingEvents`**: `_id`, `eventName`, `eventId`, `sessionId`, `customerId` (nullable ref), `orderId` (nullable ref), `productId` (nullable ref), `utmParams`, `fbp`, `fbc`, `clientIp`, `userAgent`, `capiStatus` (`pending`, `sent`, `failed`), `createdAt`
- **`downloadTokens`**: `_id`, `orderId`, `productId`, `tokenHash`, `expiresAt`, `maxDownloads`, `downloadCount`, `isRevoked`, `createdAt`

---

## 7. Security & Non-Functional Requirements

- **Role Isolation & Secret Protection:** Strict separation between Customer (`/account`) and Admin (`/admin`) authentication guards; passwords hashed with `bcrypt`/`argon2`; JWT stored in `HttpOnly`, `Secure`, `SameSite` cookies; SMTP/SES credentials and CAPI tokens encrypted at rest.
- **Promotion & Payment Integrity:** Re-calculate all bundle prices and coupon discounts strictly server-side; use atomic MongoDB increments (`$inc` with conditional filter) so concurrent orders cannot exceed `usageLimitTotal`; validate all gateway webhooks server-to-server and enforce unique `transactionId` constraints.
- **Email Security, Deliverability & Compliance:** Sanitize dynamic template variables to prevent HTML/script injection; enforce SPF/DKIM/DMARC records; handle bounce/complaint suppression lists; include signed one-click unsubscribe links on automated marketing/follow-up emails.
- **Privacy-Compliant Tracking & Anti-Piracy:** Normalize and SHA-256 hash PII before calling Meta Graph API; process events through custom in-house Express.js tracking module; restrict CORS to Next.js domain, apply Helmet headers, validate inputs via Zod/Joi, and verify download tokens server-side.

---

## 8. Phased Implementation Plan

### Phase 1 (MVP)
- Responsive Next.js storefront, floating WhatsApp button, admin-only login, product & bundle CRUD, discount coupon engine, order dashboard, manual MFS (bKash/Nagad/Rocket) + 1 automated local gateway, tokenized secure download links, custom server-side tracking engine with first-party MongoDB event storage and direct Meta Graph API dispatch, and custom HTML transactional order confirmation emails via Nodemailer/AWS SES.

### Phase 2 (Customer Retention & Self-Hosted Email Flows)
- Personal Account Portal (magic-link/password login, purchase library, re-downloads, receipts) and full Custom Email Template Studio + background scheduler (abandoned checkout recovery, delayed cross-sell flows, product version update broadcasts, and bounce/suppression logs).

### Phase 3 (Scale & Analytics)
- Direct bKash/Nagad merchant APIs, automated WhatsApp/SMS download delivery, advanced coupon/campaign attribution analytics, and optional international currency/Stripe expansion.
