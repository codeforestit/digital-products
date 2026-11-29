# PRD Analysis & Gap Assessment

**Reviewed Document:** [prd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prd.md)  
**Review Perspective:** Senior Product Analyst & Business Analyst  
**Review Date:** 2026-11-25  

---

## 1. Executive Overview & Strategic Assessment

### 1.1 Overall Verdict
The PRD defines a well-scoped, commercially pragmatic digital product e-commerce platform tailored specifically for the **Bangladesh market**. Its strongest architectural advantage is **unit-economics optimization**:
- **Zero Gateway Dependency at Launch:** Manual bKash/Nagad/Rocket verification lets the store launch immediately, while automated MFS gateways (UddoktaPay, SSLCommerz, aamarPay, direct bKash/Nagad) enable 24/7 instant fulfillment at scale.
- **Zero Recurring SaaS Overhead:** Replacing Klaviyo/Mailchimp/Brevo with a self-hosted Express.js HTML email engine and replacing Stape/GTM Server/PixelYourSite with a first-party `/api/track` + direct Meta CAPI dispatcher keeps fixed monthly costs near zero.
- **Anti-Piracy by Design:** Private R2/S3 storage paired with hashed, expiring, download-capped tokens protects digital IP without hurting legitimate buyer UX.

### 1.2 Document Maturity
| Area | Status | Notes |
| :--- | :--- | :--- |
| **Problem & Solution Fit** | Strong | Clearly addresses BD MFS reality, piracy, and SaaS cost. |
| **Core Features (FR-A to FR-H)** | Comprehensive | Good coverage of storefront, promos, email, CAPI, and admin. |
| **Database Schema** | Solid Foundation | 12 collections cover most entities, with a few minor schema gaps. |
| **Edge Cases & Error Flows** | Needs Clarification | Several business logic edge cases (coupon release, cart vs. buy-now, Redis dependency) are currently undefined. |
| **Measurable KPIs & NFRs** | Incomplete | Objectives lack numeric targets; operational NFRs (backups, Redis, monitoring, legal pages) are missing. |

---

## 2. Product Goals & Success Metrics Analysis

Currently, **Section 2 (Core Objectives)** lists *capabilities* (`OBJ-1` to `OBJ-6`) rather than *measurable product goals*. To track whether the product is succeeding post-launch, the following KPIs should be added:

| Objective | Suggested Measurable KPI / Target |
| :--- | :--- |
| **OBJ-1 (Discovery & Self-Service)** | Checkout completion rate (target: `>= 60%` of `InitiateCheckout`); `< 10%` support tickets for lost download links after `/account` launch. |
| **OBJ-2 (Manual + Automated MFS)** | Manual payment verification SLA (e.g., `< 15–30 min` during business hours); Automated webhook-to-download latency `< 5 seconds`. |
| **OBJ-3 (Coupons & Bundles)** | Average Order Value (AOV) lift from bundles (`+25%` vs. single items); `0` over-redemption incidents beyond `usageLimitTotal`. |
| **OBJ-4 (Self-Hosted Email)** | Email delivery rate `>= 98%`; bounce/complaint rate `< 0.5%`; abandoned checkout recovery rate `>= 8–12%`. |
| **OBJ-5 (First-Party CAPI)** | Meta CAPI `Purchase` deduplication rate `>= 95%`; Event Match Quality (EMQ) score `>= 6.5/10`. |
| **OBJ-6 (Security & Anti-Piracy)** | `0` unauthorized direct R2/S3 file accesses; `100%` server-side price/coupon enforcement. |

---

## 3. User Types & Permissions Analysis

### 3.1 Current Roles
1. **Visitor (Guest):** Public storefront browsing, coupon application, guest checkout, immediate download, WhatsApp support.
2. **Registered Customer (`/account`):** Password or magic-link login, auto-linked guest orders, download library, PDF receipts, profile/opt-in settings.
3. **Admin (`/admin`):** Full control over catalog, bundles, coupons, orders, manual verification, email studio, tracking/CAPI, and credentials.

### 3.2 Identified Role & Permission Gaps
1. **Missing Admin Sub-Roles (RBAC):** The `admins` schema includes a `role` field, but Section 3 only defines one super-admin role. If the store hires a **Support / Payment Verifier**, they should be able to verify manual TrxIDs (`FR-G4`) *without* accessing `integrationSettings` (encrypted SMTP/CAPI keys) or deleting products.
2. **Guest-to-Customer Conversion Flow:** If a guest checks out without an account, how do they know `/account` exists to re-download later? Should the confirmation page/email prompt them with a one-click **"Access your purchase library via Magic Link"**?
3. **Password Reset Flow:** `FR-A6` supports email/password login for customers, but there is **no Forgot/Reset Password requirement** defined (for either Customers or Admins).

---

## 4. Functional Requirements Analysis (Gaps & Edge Cases)

### 4.1 Storefront & Checkout (`FR-A`)
- **Missing Shopping Cart vs. Direct Buy-Now Clarification:** `orders.items` is an array (`[{productId, title, price, isBundle}]`) and `FR-B3` references "cart subtotal", yet `FR-A1`/`FR-A3` only mention "Order Now / Buy Now" CTAs. There is **no Shopping Cart requirement** (add/remove/persist cart items).
- **Mandatory Legal & Compliance Pages Missing:** Bangladeshi payment gateways (**SSLCommerz, UddoktaPay, aamarPay**) strictly require **Terms & Conditions, Privacy Policy, Refund/Return Policy, and Contact/About pages** to approve a merchant account. These are not listed in `FR-A`.
- **100% Discount / Free Product Orders (`totalAmount === 0`):** If a coupon or promotional item results in `৳0` payable, checkout should bypass payment gateways/MFS TrxID and fulfill immediately—this edge case is not specified.
- **PDF Receipt Generation (`FR-A6`):** Downloadable PDF receipts are required, but no PDF engine (e.g., `PDFKit`, `Puppeteer`, or client-side print-to-PDF) is specified in the Tech Stack.
- **Link Regeneration Request (`FR-A6`):** Registered customers can "request link regeneration", but there is no `regenerationRequests` state, API, or Admin notification defined for how that request reaches the Admin.

### 4.2 Coupons & Bundles (`FR-B`)
- **Coupon Reservation & Release on Manual Reject/Expiry (Critical Business Logic Gap):** Workflow 2 states the backend *"reserves coupon usage"* when a manual order is created as `pending_verification`. However, if the Admin **rejects** the fake/invalid TrxID or the order **expires/cancels**, there is **no requirement to decrement/release `usedCount`**. Without this, fake orders can permanently exhaust a limited coupon (`usageLimitTotal`).
- **Coupon Stacking with `discountPrice` & Bundles:** Can a promo coupon be applied on top of a product that already has a `discountPrice`, or on top of a discounted **Bundle**? Business rule is undefined.
- **Category-Level Coupon Scope Missing in Schema:** `FR-B3` / `idea.md` mention restricting coupons to *specific categories*, but `coupons` collection only has `applicableProductIds` (no `applicableCategories` field).
- **Per-User Limit Bypass:** `usageLimitPerUser` checks `customerEmail` and `customerPhone`. Is it an `OR` check (blocks if *either* email or phone was used) or `AND` check?

### 4.3 Payment System (`FR-C`)
- **Manual MFS Amount Mismatch & Correction:** What if a customer accidentally sends `৳480` instead of `৳500`, or enters a typo in `transactionId`? Currently there is no partial-payment handling, admin note/reason on rejection, or customer TrxID re-submission flow.
- **Pending Verification Timeout:** How long does a `pending_verification` or unpaid automated `pending` order stay open before auto-cancelling?
- **Automated Gateway Failure & Retry:** If an automated gateway payment fails or is abandoned mid-way, can the customer retry payment on the same `orderNumber` without creating duplicate orders?

### 4.4 Custom Email Engine (`FR-D`)
- **Abandoned Checkout Capture Trigger (`FR-D2`):** When is `abandonedCheckouts` recorded—on email field blur via AJAX, or only after clicking "Place Order" without completing gateway payment?
- **Cross-Sell Targeting (`FR-D2`):** How does `post_purchase_cross_sell` select recommended products (manual mapping per product, same category, or global bestseller)?
- **Product Update Broadcast Opt-Out (`FR-D2`):** Should `product_update` emails be sent to *all* verified buyers (transactional/service notice) or only `marketingOptIn === true`?
- **Template Fallback Safety:** What happens if an Admin accidentally deletes/corrupts HTML or breaks a Handlebars/EJS variable in `emailTemplates`? Need syntax validation on save + fallback default template.

### 4.5 First-Party Tracking & Meta CAPI (`FR-E`)
- **Bot & Spam Protection on `/api/track`:** A public `/api/track` endpoint can be flooded by bots, inflating `trackingEvents` and wasting Meta CAPI quota. Requires rate limiting, origin validation, and basic bot user-agent filtering.
- **Schema Overlap (`trackingEvents` vs. `capiEventLogs`):** Both collections store `eventName`, `eventId`, `orderId`, and CAPI status. Clarify whether `capiEventLogs` is strictly for Meta API HTTP request/response audit trails while `trackingEvents` is for raw funnel analytics.
- **Consent / Cookie Notice:** Meta CAPI and first-party cookies typically require a Privacy Policy disclosure (and optional cookie banner depending on target audience).

### 4.6 Secure Download System (`FR-H`)
- **Upload Size & Format Limits:** No maximum file size (e.g., 100MB vs. 5GB) or allowed MIME types are defined. Large files (>100MB) should use **direct-to-R2/S3 pre-signed PUT uploads** from the Admin UI rather than proxying through Express.js memory/disk.
- **Bundle Token Expiration Consistency:** When a bundle generates multiple `downloadTokens`, do all tokens share the same `expiresAt` and `maxDownloads`?

---

## 5. Non-Functional Requirements & Architecture Gaps

| Category | Gap Identified | Impact & Recommendation |
| :--- | :--- | :--- |
| **Missing Infrastructure (Redis)** | `FR-D2` and Section 6.2 list `BullMQ`, which **requires Redis**, yet Redis is absent from the Tech Stack and Architecture Diagram. | Either add **Redis** (e.g., Upstash / self-hosted) to the stack, or use a **MongoDB-backed job queue** (e.g., Agenda / `node-cron` + MongoDB polling) for MVP simplicity. |
| **Observability & Alerting** | No structured logging, error tracking (e.g., Sentry), or admin alerts for failed gateway webhooks, failed CAPI calls, or SMTP outages. | Add health-check endpoints, structured JSON logs, and admin dashboard/email alerts on critical failures. |
| **Backup & Disaster Recovery** | No MongoDB Atlas backup policy or R2/S3 versioning/lifecycle rules defined. | Define daily automated MongoDB snapshots and R2/S3 object versioning for paid digital assets. |
| **Localization (EN / BN)** | Target market is Bangladesh, but UI language (English only, Bangla only, or bilingual EN/BN toggle) is unspecified. | Clarify language scope early, as it affects Next.js routing, fonts, and email templates. |
| **Phase 1 vs. Phase 2 Alignment** | `FR-A6` (Account Portal) and `FR-H2` (tokens accessible in Account Portal) are written as core FRs, but Section 9 defers `/account` to Phase 2. | Explicitly mark Phase 1 vs. Phase 2 scope on each `FR` row (e.g., in Phase 1, confirmation page + email are the only download surfaces). |

---

## 6. Clarifying Questions — Resolved Decisions

The following product & business decisions were confirmed and incorporated into **PRD v1.1** ([prd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prd.md)):

1. **Cart vs. Single-Item Checkout:** **Shopping Cart enabled** — customers can add multiple products/bundles to a cart and check out together.
2. **Manual MFS Reject/Expire Coupon Release:** **Automatic release** — if a manual MFS order is rejected or auto-expires, reserved `usedCount` is automatically decremented.
3. **Coupon Stacking Rules:** **No stacking** — promo coupons apply only to regular-priced items (excluded for products with `discountPrice` and Bundles).
4. **Queue Infrastructure (Email/CAPI):** **Redis + BullMQ** included from Phase 1 to power both Email and Meta CAPI background jobs/retries.
5. **Storefront & Email Language:** **Bilingual (EN + BN)** across storefront UI and email templates.
6. **Admin Sub-Roles:** **RBAC enabled (`super_admin` + `staff_verifier`)** — Staff/Verifiers can review and approve/reject manual MFS payments without accessing `integrationSettings` or deleting products.
7. **Legal Pages for BD Gateways:** Terms, Privacy Policy, Refund Policy, and Contact pages included in Phase 1 for SSLCommerz/UddoktaPay compliance.
