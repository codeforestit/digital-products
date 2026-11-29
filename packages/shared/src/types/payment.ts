export const PAYMENT_MODES = {
  AUTOMATED: "automated",
  MANUAL: "manual",
  FREE: "free",
} as const;

export type PaymentMode = (typeof PAYMENT_MODES)[keyof typeof PAYMENT_MODES];

export const PAYMENT_METHODS = {
  BKASH: "bkash",
  NAGAD: "nagad",
  ROCKET: "rocket",
  UDDOKTAPAY: "uddoktapay",
  SSLCOMMERZ: "sslcommerz",
  AAMARPAY: "aamarpay",
  FREE: "free",
} as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

export const PAYMENT_STATUSES = {
  PENDING: "pending",
  PENDING_VERIFICATION: "pending_verification",
  PAID: "paid",
  FAILED: "failed",
  REFUNDED: "refunded",
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[keyof typeof PAYMENT_STATUSES];

export interface ManualPaymentChannelDTO {
  provider: "bkash" | "nagad" | "rocket";
  accountNumber: string;
  accountType: "personal" | "merchant";
  instructions: string;
  instructionsBn?: string;
  isEnabled: boolean;
}

export interface ActivePaymentMethodsDTO {
  automated: {
    providers: PaymentMethod[];
  };
  manual: ManualPaymentChannelDTO[];
}
