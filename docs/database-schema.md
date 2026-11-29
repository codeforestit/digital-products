# Database Schema Specification (MongoDB Atlas)

**Source:** Extracted & Expanded from Section 2 of [database.md](file:///c:/Users/Code%20Forest%20IT/Documents/digital_product_business/database.md)  
**Total Collections:** 18  
**Database Engine:** MongoDB Atlas (Replica Set) · **ODM:** Mongoose (TypeScript)  

---

## 1. `admins` (`D5`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `email` | `String` | Required, Unique, Lowercase | Login email |
| `passwordHash` | `String` | Required | `bcrypt` / `argon2` hash |
| `name` | `String` | Required | Display name |
| `role` | `String` | Enum: `super_admin` \| `staff_verifier` | RBAC role |
| `tokenVersion` | `Number` | Default: `0` | Incremented to revoke active JWTs |
| `isActive` | `Boolean` | Default: `true` | Soft disable flag |
| `lastLogin` | `Date` | Nullable | Last login timestamp |
| `createdAt` | `Date` | Auto | Mongoose timestamp |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 2. `customers` (`D5`)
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
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 3. `sessions` (`D6`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Required | Ref to `admins` or `customers` |
| `userType` | `String` | Enum: `admin` \| `customer`, Required | Session owner context |
| `refreshTokenHash` | `String` | Required, Unique | SHA-256 hash of refresh token |
| `userAgent` | `String` | Nullable | Client user agent |
| `ip` | `String` | Nullable | Client IP address |
| `expiresAt` | `Date` | Required, TTL (`expireAfterSeconds: 0`) | Auto-purged expiration |
| `isRevoked` | `Boolean` | Default: `false` | Set `true` on logout or reuse detection |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

---

## 4. `authTokens` (`D6`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `email` | `String` | Required, Lowercase | Target account email |
| `userType` | `String` | Enum: `admin` \| `customer`, Required | Target user type |
| `purpose` | `String` | Enum: `magic_link` \| `password_reset`, Required | One-time token purpose |
| `tokenHash` | `String` | Required, Unique | SHA-256 hash of one-time token |
| `expiresAt` | `Date` | Required, TTL (`expireAfterSeconds: 0`) | Auto-purged expiration |
| `usedAt` | `Date` | Nullable | Timestamp when consumed |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

---

## 5. `products` (`D1`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `title` | `String` | Required | English product title |
| `titleBn` | `String` | Nullable | Bangla product title |
| `slug` | `String` | Required, Unique | SEO URL slug |
| `description` | `String` | Required | English rich-text description |
| `descriptionBn` | `String` | Nullable | Bangla rich-text description |
| `productType` | `String` | Enum: `single` \| `bundle`, Required | Single item or Combo |
| `bundleProductIds` | `[ObjectId]` | Ref: `products`, Default: `[]` | Required (`>= 2` single items) if `bundle` |
| `crossSellProductIds` | `[ObjectId]` | Ref: `products`, Default: `[]` | Recommended items for `post_purchase_cross_sell` |
| `price` | `Number` | Required, `> 0` | Regular price in BDT |
| `discountPrice` | `Number` | Nullable, `< price` | Sale price in BDT (blocks coupon stacking) |
| `category` | `String` | Required | Category slug/name |
| `tags` | `[String]` | Default: `[]` | Search & SEO tags |
| `version` | `String` | Default: `"1.0"` | Digital asset version |
| `demoUrl` | `String` | Nullable | Live demo / preview video URL |
| `thumbnailUrl` | `String` | Required | Public R2 CDN URL |
| `thumbnailAlt` | `String` | Nullable | English image `alt` text for SEO |
| `thumbnailAltBn` | `String` | Nullable | Bangla image `alt` text for SEO |
| `galleryUrls` | `[String]` | Default: `[]` | Public R2 CDN URLs |
| `faqs` | `[Object]` | `[{ question, questionBn, answer, answerBn }]` | Product FAQs for `FAQPage` JSON-LD |
| `metaTitle` | `String` | Nullable | Custom SEO title (EN) |
| `metaTitleBn` | `String` | Nullable | Custom SEO title (BN) |
| `metaDescription` | `String` | Nullable | Custom SEO description (EN) |
| `metaDescriptionBn` | `String` | Nullable | Custom SEO description (BN) |
| `ogImageUrl` | `String` | Nullable | Custom OpenGraph social preview image |
| `fileKey` | `String` | Nullable (Required if `single`) | Private R2 object key (stripped from public DTOs) |
| `fileSize` | `Number` | Nullable | File size in bytes |
| `isActive` | `Boolean` | Default: `true` | Active/Draft visibility |
| `createdAt` | `Date` | Auto | Mongoose timestamp |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 6. `carts` (`D1`) *(Phase 2)*
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `customerId` | `ObjectId` | Ref: `customers`, Required, Unique | Owner customer |
| `items` | `[Object]` | `[{ productId: ObjectId, addedAt: Date }]` | Synced cart items |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 7. `reviews` (`D9`) *(Phase 2)*
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `productId` | `ObjectId` | Ref: `products`, Required | Reviewed product |
| `customerId` | `ObjectId` | Ref: `customers`, Required | Verified buyer |
| `orderId` | `ObjectId` | Ref: `orders`, Required | Unique with `productId` |
| `rating` | `Number` | Required, `1..5` | Star rating |
| `comment` | `String` | Required | Review text |
| `isApproved` | `Boolean` | Default: `true` | Admin moderation flag |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

---

## 8. `coupons` (`D2`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `code` | `String` | Required, Unique, Uppercase | Promo code |
| `discountType` | `String` | Enum: `percentage` \| `fixed`, Required | Discount calculation mode |
| `discountValue` | `Number` | Required, `> 0` | `%` (`1–100`) or flat BDT |
| `maxDiscountAmount` | `Number` | Nullable | Max BDT cap for percentage coupons |
| `minOrderAmount` | `Number` | Default: `0`, `>= 0` | Minimum regular-priced eligible subtotal |
| `applicableProductIds` | `[ObjectId]` | Ref: `products`, Default: `[]` | Empty = all regular-priced products |
| `applicableCategories` | `[String]` | Default: `[]` | Category-level scope |
| `usageLimitTotal` | `Number` | Nullable | Global redemption cap |
| `usageLimitPerUser` | `Number` | Default: `1`, `>= 1` | Per-customer cap (email OR phone) |
| `usedCount` | `Number` | Default: `0`, `>= 0` | Atomically incremented/released count |
| `startDate` | `Date` | Required | Campaign start (UTC) |
| `expiresAt` | `Date` | Required, `> startDate` | Campaign end (UTC) |
| `isActive` | `Boolean` | Default: `true` | Manual active/pause toggle |
| `createdAt` | `Date` | Auto | Mongoose timestamp |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 9. `orders` (`D3`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `orderNumber` | `String` | Required, Unique | e.g., `ORD-20261125-XXXX` |
| `orderAccessTokenHash` | `String` | Required | Hash gating guest confirmation URL |
| `customerId` | `ObjectId` | Ref: `customers`, Nullable | Auto-linked on verified email login |
| `customerName` | `String` | Required | Buyer name |
| `customerEmail` | `String` | Required, Lowercase | Buyer email |
| `customerPhone` | `String` | Required | Normalized BD WhatsApp/phone |
| `locale` | `String` | Enum: `en` \| `bn`, Default: `en` | Checkout language |
| `items` | `[Object]` | `[{ productId, title, originalPrice, price, isDiscounted, isBundle }]` | Line-item price snapshot |
| `subtotalAmount` | `Number` | Required, `>= 0` | Sum of item `price` values |
| `couponCode` | `String` | Nullable | Applied coupon code |
| `discountAmount` | `Number` | Default: `0`, `>= 0` | Applied coupon discount |
| `totalAmount` | `Number` | Required, `>= 0` | Final payable BDT amount |
| `paymentMode` | `String` | Enum: `automated` \| `manual` \| `free`, Required | Payment flow type |
| `paymentMethod` | `String` | Enum: `bkash` \| `nagad` \| `rocket` \| `uddoktapay` \| `sslcommerz` \| `aamarpay` \| `free` | Selected channel |
| `senderNumber` | `String` | Nullable | Manual MFS sender phone |
| `transactionId` | `String` | Unique Sparse, Uppercase | Manual MFS TrxID |
| `gatewayTrxRef` | `String` | Nullable | Automated gateway reference |
| `paymentStatus` | `String` | Enum: `pending` \| `pending_verification` \| `paid` \| `failed` \| `refunded` | Payment state |
| `orderStatus` | `String` | Enum: `pending` \| `completed` \| `cancelled` | Fulfillment state |
| `rejectionReason` | `String` | Nullable | Reason shown if manual MFS rejected |
| `expiresAt` | `Date` | Required | Auto-expiry deadline for unpaid orders |
| `trackingMeta` | `Object` | `{ sessionId, fbp, fbc, clientIp, userAgent, purchaseEventId, capiSent }` | Attribution & CAPI metadata |
| `verifiedBy` | `ObjectId` | Ref: `admins`, Nullable | Staff/Admin who approved/rejected |
| `verifiedAt` | `Date` | Nullable | Verification timestamp |
| `createdAt` | `Date` | Auto | Mongoose timestamp |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 10. `downloadTokens` (`D4`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `orderId` | `ObjectId` | Ref: `orders`, Required | Parent order |
| `productId` | `ObjectId` | Ref: `products`, Required | Target single product |
| `tokenHash` | `String` | Required, Unique | SHA-256 hash of download token |
| `expiresAt` | `Date` | Required | Link expiration timestamp |
| `maxDownloads` | `Number` | Default: `5`, `>= 1` | Maximum allowed downloads |
| `downloadCount` | `Number` | Default: `0`, `>= 0` | Incremented once per pre-signed GET URL |
| `isRevoked` | `Boolean` | Default: `false` | Revoked on refund/cancel/admin action |
| `regenerationStatus` | `String` | Enum: `none` \| `requested` \| `approved` \| `denied`, Default: `none` | Customer regeneration workflow state |
| `createdAt` | `Date` | Auto | Mongoose timestamp |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 11. `emailTemplates` (`D7`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `triggerKey` | `String` | Unique, Enum: `order_confirmation` \| `order_rejected` \| `order_expired` \| `link_regenerated` \| `magic_link` \| `password_reset` \| `abandoned_checkout` \| `post_purchase_cross_sell` \| `product_update` | Automation trigger |
| `name` | `String` | Required | Human-readable template name |
| `subject` | `String` | Required | English subject line |
| `subjectBn` | `String` | Nullable | Bangla subject line |
| `htmlBody` | `String` | Required | English Handlebars/EJS HTML |
| `htmlBodyBn` | `String` | Nullable | Bangla Handlebars/EJS HTML |
| `delayMinutes` | `Number` | Default: `0`, `>= 0` | BullMQ delay for scheduled flows |
| `isEnabled` | `Boolean` | Default: `true` | Enable/disable trigger |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 12. `emailLogs` (`D7`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `recipientEmail` | `String` | Required | Recipient address |
| `triggerKey` | `String` | Required | Template trigger key |
| `orderId` | `ObjectId` | Ref: `orders`, Nullable | Related order |
| `subject` | `String` | Required | Rendered subject |
| `status` | `String` | Enum: `queued` \| `sent` \| `failed` \| `bounced`, Required | Delivery state |
| `providerMessageId` | `String` | Nullable | SES/Postmark/SMTP message ID |
| `errorMessage` | `String` | Nullable | Failure reason |
| `retryCount` | `Number` | Default: `0` | BullMQ attempt counter |
| `sentAt` | `Date` | Nullable | Successful dispatch time |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

---

## 13. `abandonedCheckouts` (`D7`) *(Phase 2)*
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `customerEmail` | `String` | Required | Captured email |
| `customerName` | `String` | Nullable | Captured name |
| `locale` | `String` | Enum: `en` \| `bn`, Default: `en` | Checkout language for recovery email |
| `items` | `[Object]` | Required | Cart snapshot |
| `totalAmount` | `Number` | Required | Checkout subtotal/total |
| `recoveryToken` | `String` | Required, Unique | Resume-checkout token |
| `reminderSent` | `Boolean` | Default: `false` | Whether recovery email was sent |
| `recoveredOrderId` | `ObjectId` | Ref: `orders`, Nullable | Linked order if recovered |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

---

## 14. `trackingEvents` (`D8`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `eventName` | `String` | Enum: `PageView` \| `ViewContent` \| `AddToCart` \| `InitiateCheckout` \| `Purchase` | Funnel event |
| `eventId` | `String` | Required | Shared UUID for Pixel/CAPI deduplication |
| `sessionId` | `String` | Required | First-party `_fpt_id` session ID |
| `customerId` | `ObjectId` | Ref: `customers`, Nullable | Logged-in customer |
| `orderId` | `ObjectId` | Ref: `orders`, Nullable | Linked order (for `Purchase`) |
| `productId` | `ObjectId` | Ref: `products`, Nullable | Linked product |
| `landingPageId` | `ObjectId` | Ref: `landingPages`, Nullable | Linked sales landing page for ROAS |
| `utmParams` | `Object` | Nullable | `{ source, medium, campaign, content, term }` |
| `fbp` | `String` | Nullable | First-party Meta browser cookie (`_fbp`) |
| `fbc` | `String` | Nullable | First-party Meta click cookie (`_fbc`) |
| `clientIp` | `String` | Nullable | Client IP for CAPI |
| `userAgent` | `String` | Nullable | Browser user agent |
| `capiStatus` | `String` | Enum: `pending` \| `sent` \| `failed`, Default: `pending` | CAPI sync state |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

---

## 15. `capiEventLogs` (`D8`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `eventName` | `String` | Required | Dispatched Meta event name |
| `eventId` | `String` | Required | Deduplication `event_id` |
| `trackingEventId` | `ObjectId` | Ref: `trackingEvents`, Nullable | Direct link to source funnel event |
| `orderId` | `ObjectId` | Ref: `orders`, Nullable | Related order |
| `status` | `String` | Enum: `sent` \| `failed`, Required | HTTP dispatch outcome |
| `metaResponse` | `Mixed` | Nullable | Raw Meta Graph API JSON response |
| `createdAt` | `Date` | Auto | Mongoose timestamp |

---

## 16. `integrationSettings` (`D9`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK (Singleton) | Single configuration document |
| `paymentProviders` | `Mixed` | Required | Enabled gateways, manual MFS numbers & instructions |
| `metaPixelId` | `String` | Nullable | Meta Pixel ID |
| `capiAccessTokenEncrypted` | `String` | Nullable | AES-256-GCM encrypted CAPI token |
| `testEventCode` | `String` | Nullable | Meta Events Manager test code |
| `isCapiEnabled` | `Boolean` | Default: `false` | Toggle server-side CAPI dispatch |
| `mailTransport` | `String` | Enum: `ses` \| `smtp` \| `postmark`, Default: `smtp` | Active mail provider |
| `smtpHost` | `String` | Nullable | SMTP host |
| `smtpPort` | `Number` | Nullable | SMTP port |
| `smtpUser` | `String` | Nullable | SMTP username |
| `smtpPassEncrypted` | `String` | Nullable | AES-256-GCM encrypted SMTP/API secret |
| `senderName` | `String` | Nullable | Verified From display name |
| `senderEmail` | `String` | Nullable | Verified From email address |
| `defaultDownloadExpiryHours` | `Number` | Default: `48`, `>= 1` | Default download token lifetime |
| `defaultMaxDownloads` | `Number` | Default: `5`, `>= 1` | Default download cap per purchase |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |

---

## 17. `auditLogs` (`D9`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `actorId` | `ObjectId` | Ref: `admins`, Required | Admin/Staff who performed action |
| `actorRole` | `String` | Enum: `super_admin` \| `staff_verifier`, Required | Role at action time |
| `action` | `String` | Required | e.g., `ORDER_APPROVED`, `ORDER_REJECTED`, `TOKEN_REVOKED`, `SETTINGS_UPDATED` |
| `targetType` | `String` | Required | e.g., `order`, `product`, `coupon`, `downloadToken`, `settings` |
| `targetId` | `String` | Nullable | Target document ID |
| `metadata` | `Mixed` | Nullable | Before/after summary or rejection reason |
---

## 18. `landingPages` (`D1`)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `title` | `String` | Required | English campaign title |
| `titleBn` | `String` | Nullable | Bangla campaign title |
| `slug` | `String` | Required, Unique | Public URL `/[locale]/lp/[slug]` |
| `targetProductId` | `ObjectId` | Ref: `products`, Required | Pre-selected product/bundle for express checkout |
| `autoCouponCode` | `String` | Nullable | Optional auto-applied coupon code |
| `sections` | `[Object]` | `[{ type, order, isEnabled, content }]` | Modular blocks (`hero`, `countdown`, `benefits`, `whats_inside`, `testimonials`, `faq`, `express_checkout`) |
| `hideHeaderFooter` | `Boolean` | Default: `true` | Distraction-free ad mode |
| `metaTitle` | `String` | Nullable | SEO title (EN) |
| `metaTitleBn` | `String` | Nullable | SEO title (BN) |
| `metaDescription` | `String` | Nullable | SEO description (EN) |
| `metaDescriptionBn` | `String` | Nullable | SEO description (BN) |
| `ogImageUrl` | `String` | Nullable | OpenGraph preview image |
| `noIndex` | `Boolean` | Default: `false` | Set `true` for paid-ad A/B pages (`noindex`) |
| `isActive` | `Boolean` | Default: `false` | Published visibility |
| `createdAt` | `Date` | Auto | Mongoose timestamp |
| `updatedAt` | `Date` | Auto | Mongoose timestamp |
