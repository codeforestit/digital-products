# Database Design Specification (MongoDB Atlas)

**Based On:** [dfd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/dfd.md) (Finalized v1.1) & [prd.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/prd.md) (Finalized v1.3)  
**Database Engine:** MongoDB Atlas (Replica Set — required for Multi-Document ACID Transactions)  
**ODM:** Mongoose (TypeScript)  

---

## 1. Collection List

All **18 MongoDB Atlas collections** mapped to DFD Data Stores (`D1`–`D9`):

| # | Collection Name | DFD Store | Phase | Primary Purpose |
| :---: | :--- | :---: | :---: | :--- |
| 1 | `admins` | `D5` | Phase 1 | Super Admin & Staff Verifier accounts, `tokenVersion` revocation |
| 2 | `customers` | `D5` | Phase 1/2 | Customer profiles, `marketingOptIn`, `isSuppressed` bounce flag |
| 3 | `sessions` | `D6` | Phase 1/2 | Hashed Refresh Tokens for rotation, logout & reuse detection (TTL) |
| 4 | `authTokens` | `D6` | Phase 1/2 | One-time Magic Link & Password Reset token hashes (TTL) |
| 5 | `products` | `D1` | Phase 1 | Single digital products & multi-item Bundles (EN + BN + SEO + FAQs) |
| 6 | `landingPages` | `D1` | Phase 1 | Modular sales landing pages (`/[locale]/lp/[slug]`) with embedded checkout |
| 6 | `carts` | `D1` | Phase 2 | Server-synced Shopping Cart for logged-in customers |
| 7 | `reviews` | `D9` | Phase 2 | Verified buyer product ratings & reviews |
| 8 | `coupons` | `D2` | Phase 1 | Promo codes, non-stacking rules, limits & schedules |
| 9 | `orders` | `D3` | Phase 1 | Guest/Customer orders, MFS TrxID, `orderAccessTokenHash`, CAPI meta |
| 10 | `downloadTokens` | `D4` | Phase 1 | Expiring, download-capped, range-safe file access tokens |
| 11 | `emailTemplates` | `D7` | Phase 1/2 | Bilingual custom HTML/CSS templates & automation delays |
| 12 | `emailLogs` | `D7` | Phase 1 | Outgoing email audit trail, retries & bounce status |
| 13 | `abandonedCheckouts` | `D7` | Phase 2 | Unpaid checkout recovery sessions & recovery tokens |
| 14 | `trackingEvents` | `D8` | Phase 1 | First-party funnel events (`PageView` → `Purchase`) & attribution |
| 15 | `capiEventLogs` | `D8` | Phase 1 | Meta Graph API (CAPI) request/response & retry logs |
| 16 | `integrationSettings` | `D9` | Phase 1 | Singleton config: MFS gateways, AES-256-GCM encrypted SMTP & CAPI keys |
| 17 | `auditLogs` | `D9` | Phase 1 | Immutable Admin & Staff action trail (`ORDER_APPROVED`, etc.) |

---

## 2. Schema

### 2.1 `admins` (`D5`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `email` | `String` | Required, Unique, Lowercase | Login email |
| `passwordHash` | `String` | Required | `bcrypt`/`argon2` hash |
| `name` | `String` | Required | Display name |
| `role` | `String` | Enum: `super_admin` \| `staff_verifier` | RBAC role |
| `tokenVersion` | `Number` | Default: `0` | Incremented to revoke active JWTs |
| `isActive` | `Boolean` | Default: `true` | Soft disable flag |
| `lastLogin` | `Date` | Nullable | Last login timestamp |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

### 2.2 `customers` (`D5`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `email` | `String` | Required, Unique, Lowercase | Primary identifier |
| `passwordHash` | `String` | Nullable | Null for magic-link-only users |
| `name` | `String` | Required | Customer full name |
| `phone` | `String` | Required | Normalized BD phone (`01XXXXXXXXX`) |
| `preferredLocale` | `String` | Enum: `en` \| `bn`, Default: `en` | UI & email language |
| `marketingOptIn` | `Boolean` | Default: `false` | Promotional email consent |
| `isSuppressed` | `Boolean` | Default: `false` | Set `true` on hard bounce/complaint |
| `lastLogin` | `Date` | Nullable | Last `/account` login |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

### 2.3 `sessions` (`D6`) & `authTokens` (`D6`)
- **`sessions`:** `_id`, `userId` (`ObjectId`), `userType` (`admin` \| `customer`), `refreshTokenHash` (`String`, Unique), `userAgent` (`String`), `ip` (`String`), `expiresAt` (`Date`, TTL), `isRevoked` (`Boolean`, default `false`), `createdAt`.
- **`authTokens`:** `_id`, `email` (`String`), `userType` (`admin` \| `customer`), `purpose` (`magic_link` \| `password_reset`), `tokenHash` (`String`, Unique), `expiresAt` (`Date`, TTL), `usedAt` (`Date`, nullable), `createdAt`.

### 2.4 `products` (`D1`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `title` / `titleBn` | `String` | `title` Required | English & Bangla titles |
| `slug` | `String` | Required, Unique | SEO URL slug |
| `description` / `descriptionBn` | `String` | `description` Required | Rich-text descriptions |
| `productType` | `String` | Enum: `single` \| `bundle` | Single item or Combo |
| `bundleProductIds` | `[ObjectId]` | Ref: `products` | Non-empty if `bundle` (`>= 2` single items) |
| `crossSellProductIds` | `[ObjectId]` | Ref: `products` | Recommended items for `post_purchase_cross_sell` |
| `price` | `Number` | Required, `> 0` | Regular price in BDT |
| `discountPrice` | `Number` | Nullable, `< price` | Sale price in BDT (blocks coupon stacking) |
| `category` | `String` | Required | Category slug/name |
| `version` | `String` | Default: `"1.0"` | Digital asset version |
| `demoUrl` | `String` | Nullable | Live demo / preview video URL |
| `thumbnailUrl` | `String` | Required | Public R2 CDN URL |
| `galleryUrls` | `[String]` | Default: `[]` | Public R2 CDN URLs |
| `fileKey` | `String` | Nullable (Required if `single`) | Private R2 object key (stripped from public DTOs) |
| `fileSize` | `Number` | Nullable | File size in bytes |
| `isActive` | `Boolean` | Default: `true` | Active/Draft visibility |
| `createdAt` / `updatedAt` | `Date` | Auto | Mongoose timestamps |

### 2.5 `coupons` (`D2`)
- `_id`, `code` (Unique, Uppercase), `discountType` (`percentage` \| `fixed`), `discountValue` (`Number`), `maxDiscountAmount` (`Number`, nullable), `minOrderAmount` (`Number`, default `0`), `applicableProductIds` (`[ObjectId]`), `applicableCategories` (`[String]`), `usageLimitTotal` (`Number`, nullable), `usageLimitPerUser` (`Number`, default `1`), `usedCount` (`Number`, default `0`), `startDate` (`Date`), `expiresAt` (`Date`), `isActive` (`Boolean`), `createdAt`.

### 2.6 `orders` (`D3`)
- `_id`, `orderNumber` (Unique, e.g. `ORD-20261125-XXXX`), `orderAccessTokenHash` (`String`, Required), `customerId` (`ObjectId`, nullable), `customerName`, `customerEmail`, `customerPhone`, `locale` (`en` \| `bn`), `items` (`[{ productId, title, originalPrice, price, isDiscounted, isBundle }]`), `subtotalAmount`, `couponCode` (nullable), `discountAmount` (default `0`), `totalAmount` (`>= 0`), `paymentMode` (`automated` \| `manual` \| `free`), `paymentMethod` (`bkash` \| `nagad` \| `rocket` \| `uddoktapay` \| `sslcommerz` \| `aamarpay` \| `free`), `senderNumber` (nullable), `transactionId` (Unique Sparse, Uppercase), `gatewayTrxRef` (nullable), `paymentStatus` (`pending` \| `pending_verification` \| `paid` \| `failed` \| `refunded`), `orderStatus` (`pending` \| `completed` \| `cancelled`), `rejectionReason` (nullable), `expiresAt` (`Date`), `trackingMeta` (`{ fbp, fbc, clientIp, userAgent, purchaseEventId, capiSent }`), `verifiedBy` (`ObjectId` ref `admins`, nullable), `verifiedAt` (`Date`, nullable), `createdAt`.

### 2.7 `downloadTokens` (`D4`)
- `_id`, `orderId` (`ObjectId` ref `orders`), `productId` (`ObjectId` ref `products`), `tokenHash` (`String`, Unique), `expiresAt` (`Date`), `maxDownloads` (`Number`, default `5`), `downloadCount` (`Number`, default `0`), `isRevoked` (`Boolean`, default `false`), `regenerationStatus` (`none` \| `requested` \| `approved` \| `denied`, default `none`), `createdAt`.

### 2.8 Remaining Collections (`D1`, `D7`, `D8`, `D9`)
- **`carts` (`D1`):** `_id`, `customerId` (Unique ref `customers`), `items` (`[{ productId, addedAt }]`), `updatedAt`.
- **`reviews` (`D9`):** `_id`, `productId`, `customerId`, `orderId`, `rating` (`1..5`), `comment`, `isApproved` (`Boolean`), `createdAt`.
- **`emailTemplates` (`D7`):** `_id`, `triggerKey` (Unique: `order_confirmation` \| `order_rejected` \| `order_expired` \| `magic_link` \| `abandoned_checkout` \| `post_purchase_cross_sell` \| `product_update`), `name`, `subject`, `subjectBn`, `htmlBody`, `htmlBodyBn`, `delayMinutes` (`Number`), `isEnabled` (`Boolean`), `updatedAt`.
- **`emailLogs` (`D7`):** `_id`, `recipientEmail`, `triggerKey`, `orderId` (nullable), `subject`, `status` (`queued` \| `sent` \| `failed` \| `bounced`), `providerMessageId`, `errorMessage`, `retryCount`, `sentAt`, `createdAt`.
- **`abandonedCheckouts` (`D7`):** `_id`, `customerEmail`, `customerName`, `items`, `totalAmount`, `recoveryToken`, `reminderSent` (`Boolean`), `recoveredOrderId` (`ObjectId`, nullable), `createdAt`.
- **`trackingEvents` (`D8`):** `_id`, `eventName`, `eventId` (`String`), `sessionId` (`String`), `customerId` (nullable), `orderId` (nullable), `productId` (nullable), `utmParams` (`Object`), `fbp`, `fbc`, `clientIp`, `userAgent`, `capiStatus` (`pending` \| `sent` \| `failed`), `createdAt`.
- **`capiEventLogs` (`D8`):** `_id`, `eventName`, `eventId`, `orderId` (nullable), `status`, `metaResponse` (`Mixed`), `createdAt`.
- **`integrationSettings` (`D9`):** `_id` (Singleton), `paymentProviders` (`Mixed`), `metaPixelId`, `capiAccessTokenEncrypted`, `testEventCode`, `isCapiEnabled`, `mailTransport` (`ses` \| `smtp` \| `postmark`), `smtpHost`, `smtpPort`, `smtpUser`, `smtpPassEncrypted`, `senderName`, `senderEmail`, `updatedAt`.
- **`auditLogs` (`D9`):** `_id`, `actorId` (`ObjectId` ref `admins`), `actorRole`, `action`, `targetType`, `targetId`, `metadata` (`Mixed`), `ip`, `createdAt`.

---

## 3. Relationships

| Parent Collection | Child / Target Collection | Cardinality | Reference Key & Integrity Rule |
| :--- | :--- | :---: | :--- |
| `products` (Bundle) | `products` (Single) | `M:N` | `bundleProductIds[]` — Cannot delete a single product if referenced by an active bundle. |
| `customers` | `orders` | `1:N` | `orders.customerId` (nullable for guests; auto-linked on verified email login). |
| `customers` | `carts` | `1:1` | `carts.customerId` (unique). |
| `orders` | `downloadTokens` | `1:N` | `downloadTokens.orderId` (1 token per item; bundles expand to N tokens). |
| `products` | `downloadTokens` | `1:N` | `downloadTokens.productId`. |
| `admins` | `orders` | `1:N` | `orders.verifiedBy` (records which Staff/Admin approved manual MFS). |
| `admins` | `auditLogs` | `1:N` | `auditLogs.actorId` (immutable audit trail). |
| `orders` | `reviews` | `1:1` per item | `reviews.orderId` + `reviews.productId` (ensures verified purchase). |

---

## 4. Indexes

| Collection | Index Definition | Type | Rationale |
| :--- | :--- | :--- | :--- |
| `admins` | `{ email: 1 }` | Unique | Fast login lookup & unique constraint |
| `customers` | `{ email: 1 }` | Unique | Guest-to-account linking & uniqueness |
| `sessions` | `{ refreshTokenHash: 1 }` | Unique | Refresh token lookup |
| `sessions` | `{ expiresAt: 1 }` | TTL (`expireAfterSeconds: 0`) | Auto-purge expired sessions |
| `authTokens` | `{ tokenHash: 1 }` | Unique | Magic-link / reset verification |
| `authTokens` | `{ expiresAt: 1 }` | TTL (`expireAfterSeconds: 0`) | Auto-purge expired one-time tokens |
| `products` | `{ slug: 1 }` | Unique | SEO detail page lookup |
| `products` | `{ isActive: 1, category: 1, productType: 1 }` | Compound | Fast storefront filtering |
| `products` | `{ bundleProductIds: 1 }` | Multikey | Fast bundle-child deletion guard & `product_update` broadcast lookup |
| `products` | `{ title: "text", titleBn: "text", description: "text", tags: "text" }` | Text | Keyword catalog search |
| `landingPages` | `{ slug: 1 }` | Unique | Fast `/[locale]/lp/[slug]` SSR/ISR lookup |
| `coupons` | `{ code: 1 }` | Unique | Case-normalized promo validation |
| `orders` | `{ orderNumber: 1 }` | Unique | Order lookup & confirmation |
| `orders` | `{ transactionId: 1 }` | **Unique Sparse** | Prevents duplicate MFS TrxID reuse while allowing `null` on automated/free orders |
| `orders` | `{ paymentStatus: 1, expiresAt: 1 }` | Compound | Fast BullMQ / 5-min cron auto-expiry sweep |
| `orders` | `{ customerEmail: 1, createdAt: -1 }` | Compound | Guest order history & per-user coupon check |
| `orders` | `{ customerId: 1, createdAt: -1 }` | Compound | Phase 2 `/account` authenticated order history |
| `reviews` | `{ orderId: 1, productId: 1 }` | Unique Compound | Prevents duplicate reviews per purchased item |
| `downloadTokens` | `{ tokenHash: 1 }` | Unique | O(1) download verification |
| `downloadTokens` | `{ orderId: 1, productId: 1 }` | Compound | Idempotent bundle token creation & revocation |
| `trackingEvents` | `{ capiStatus: 1, createdAt: 1 }` | Compound | Redis outage reconciliation sweep |
| `trackingEvents` | `{ eventName: 1, createdAt: -1 }` | Compound | Funnel analytics aggregations |
| `auditLogs` | `{ actorId: 1, createdAt: -1 }` | Compound | Admin audit filtering |

---

## 5. Validation Rules

Enforced via **Zod** (in `packages/shared`) + **Mongoose Schema Validators**:
- **BD Phone (`customerPhone`, `senderNumber`):** `/^(?:\+88)?01[3-9]\d{8}$/` (normalized to `01XXXXXXXXX`).
- **MFS TrxID (`transactionId`):** `trim().toUpperCase()`, regex `/^[A-Z0-9]{6,30}$/`.
- **Product Pricing & Bundles:** `price > 0`; if `discountPrice != null`, `0 < discountPrice < price`; `bundleProductIds` cannot contain `self._id` or another `bundle` product.
- **Coupon Bounds:** `percentage` (`1 <= discountValue <= 100`), `fixed` (`discountValue > 0`), `expiresAt > startDate`, `totalAmount >= 0` (clamped).
- **Email Templates:** Handlebars syntax compile-check before saving `emailTemplates`.

---

## 6. Aggregation Pipelines

### 6.1 Admin Revenue & Order KPIs (`Asia/Dhaka` UTC+6 Aligned)
```javascript
db.orders.aggregate([
  { $match: { paymentStatus: "paid" } },
  {
    $group: {
      _id: {
        $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Dhaka" }
      },
      dailyRevenue: { $sum: "$totalAmount" },
      orderCount: { $sum: 1 },
      avgOrderValue: { $avg: "$totalAmount" }
    }
  },
  { $sort: { _id: -1 } },
  { $limit: 30 }
]);
```

### 6.2 First-Party Funnel Conversion (`PageView` → `Purchase`)
```javascript
db.trackingEvents.aggregate([
  { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
  {
    $group: {
      _id: "$eventName",
      uniqueSessions: { $addToSet: "$sessionId" },
      totalEvents: { $sum: 1 }
    }
  },
  {
    $project: {
      eventName: "$_id",
      uniqueUsers: { $size: "$uniqueSessions" },
      totalEvents: 1,
      _id: 0
    }
  }
]);
```

### 6.3 Product Update Broadcast Recipients (Single + Bundle Buyers, Non-Suppressed)
```javascript
db.orders.aggregate([
  {
    $match: {
      paymentStatus: "paid",
      "items.productId": { $in: [targetProductId, ...parentBundleIds] }
    }
  },
  { $group: { _id: "$customerEmail", customerName: { $first: "$customerName" }, locale: { $first: "$locale" } } },
  {
    $lookup: {
      from: "customers",
      localField: "_id",
      foreignField: "email",
      as: "customerDoc"
    }
  },
  {
    $match: {
      $or: [{ customerDoc: { $size: 0 } }, { "customerDoc.isSuppressed": false }]
    }
  }
]);
```

---

## 7. Transactions (MongoDB Atlas Multi-Document ACID)

### 7.1 Order Creation + Atomic Coupon Reservation
```typescript
const now = new Date();
const session = await mongoose.startSession();
await session.withTransaction(async () => {
  if (couponCode) {
    const updatedCoupon = await CouponModel.findOneAndUpdate(
      {
        code: couponCode,
        isActive: true,
        startDate: { $lte: now },
        expiresAt: { $gte: now },
        $or: [{ usageLimitTotal: null }, { $expr: { $lt: ["$usedCount", "$usageLimitTotal"] } }]
      },
      { $inc: { usedCount: 1 } },
      { new: true, session }
    );
    if (!updatedCoupon) throw new ConflictError("COUPON_LIMIT_REACHED");
  }
  await OrderModel.create([orderPayload], { session });
  if (orderPayload.totalAmount === 0) {
    await DownloadTokenModel.insertMany(generatedTokens, { session });
  }
});
```

### 7.2 Manual Rejection / Auto-Expiry + Atomic Coupon Release
```typescript
await session.withTransaction(async () => {
  const expiredOrder = await OrderModel.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $in: ["pending", "pending_verification"] } },
    { $set: { paymentStatus: "failed", orderStatus: "cancelled", rejectionReason } },
    { new: true, session }
  );
  if (!expiredOrder) throw new ConflictError("ORDER_ALREADY_PROCESSED");

  if (expiredOrder.couponCode) {
    await CouponModel.updateOne(
      { code: expiredOrder.couponCode, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
      { session }
    );
  }
});
```

---

## 8. Sample Data

```json
// products (Bundle Example)
{
  "_id": "6744f1a2c8a1b20012345601",
  "title": "Complete Digital Marketing Pack",
  "titleBn": "কমপ্লিট ডিজিটাল মার্কেটিং প্যাক",
  "slug": "complete-digital-marketing-pack",
  "productType": "bundle",
  "bundleProductIds": ["6744f1a2c8a1b20012345501", "6744f1a2c8a1b20012345502"],
  "price": 1500,
  "discountPrice": 999,
  "category": "marketing-templates",
  "version": "1.0",
  "demoUrl": "https://youtu.be/demo123",
  "thumbnailUrl": "https://cdn.yourdomain.com/thumbs/marketing-pack.webp",
  "isActive": true
}

// orders (Manual bKash Example)
{
  "orderNumber": "ORD-20261125-8492",
  "customerName": "Tanvir Ahmed",
  "customerEmail": "tanvir@example.com",
  "customerPhone": "01712345678",
  "locale": "bn",
  "items": [{ "productId": "6744f1a2c8a1b20012345601", "title": "Complete Digital Marketing Pack", "price": 999, "isBundle": true }],
  "subtotalAmount": 999,
  "couponCode": null,
  "discountAmount": 0,
  "totalAmount": 999,
  "paymentMode": "manual",
  "paymentMethod": "bkash",
  "senderNumber": "01712345678",
  "transactionId": "BL94K82MXP",
  "paymentStatus": "pending_verification",
  "orderStatus": "pending"
}
```

---

## 9. Mongoose Schemas (Core Examples)

```typescript
// apps/api/src/modules/coupons/coupon.model.ts
import { Schema, model } from "mongoose";

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    discountType: { type: String, enum: ["percentage", "fixed"], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    maxDiscountAmount: { type: Number, default: null },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    applicableProductIds: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    applicableCategories: [{ type: String }],
    usageLimitTotal: { type: Number, default: null },
    usageLimitPerUser: { type: Number, default: 1, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const CouponModel = model("Coupon", couponSchema);
```

```typescript
// apps/api/src/modules/downloads/downloadToken.model.ts
import { Schema, model } from "mongoose";

const downloadTokenSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    maxDownloads: { type: Number, default: 5, min: 1 },
    downloadCount: { type: Number, default: 0, min: 0 },
    isRevoked: { type: Boolean, default: false },
    regenerationStatus: {
      type: String,
      enum: ["none", "requested", "approved", "denied"],
      default: "none"
    }
  },
  { timestamps: true }
);

downloadTokenSchema.index({ orderId: 1, productId: 1 });
export const DownloadTokenModel = model("DownloadToken", downloadTokenSchema);
```

---

## 10. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    ADMINS ||--o{ ORDERS : "verifies"
    ADMINS ||--o{ AUDIT_LOGS : "performs"
    CUSTOMERS ||--o| CARTS : "owns"
    CUSTOMERS ||--o{ ORDERS : "places"
    CUSTOMERS ||--o{ REVIEWS : "writes"
    PRODUCTS ||--o{ PRODUCTS : "bundles / cross-sells"
    PRODUCTS ||--o{ DOWNLOAD_TOKENS : "grants access"
    PRODUCTS ||--o{ REVIEWS : "receives"
    COUPONS ||--o{ ORDERS : "discounts"
    ORDERS ||--|{ DOWNLOAD_TOKENS : "issues"
    ORDERS ||--o{ EMAIL_LOGS : "triggers"
    ORDERS ||--o{ CAPI_EVENT_LOGS : "dispatches"
    ORDERS ||--o{ TRACKING_EVENTS : "records"
    EMAIL_TEMPLATES ||--o{ EMAIL_LOGS : "renders"

    ADMINS {
        ObjectId _id PK
        string email UK
        string role
        number tokenVersion
    }
    CUSTOMERS {
        ObjectId _id PK
        string email UK
        string phone
        boolean isSuppressed
    }
    PRODUCTS {
        ObjectId _id PK
        string slug UK
        string productType
        number price
        number discountPrice
        string fileKey
    }
    COUPONS {
        ObjectId _id PK
        string code UK
        string discountType
        number usedCount
        number usageLimitTotal
    }
    ORDERS {
        ObjectId _id PK
        string orderNumber UK
        string transactionId UK
        number totalAmount
        string paymentStatus
        string orderStatus
    }
    DOWNLOAD_TOKENS {
        ObjectId _id PK
        ObjectId orderId FK
        ObjectId productId FK
        string tokenHash UK
        number downloadCount
        boolean isRevoked
    }
```
