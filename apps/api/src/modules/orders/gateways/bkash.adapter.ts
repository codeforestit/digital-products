import { BadGatewayError } from "../../../utils/errors";
import { logger } from "../../../config/logger";

export interface BkashGatewayConfig {
  baseUrl: string; // e.g. https://tokenized.pay.bka.sh/v1.2.0-beta
  appKey: string;
  appSecret: string;
  username: string;
  password: string;
  callbackUrl: string;
}

export async function grantBkashToken(config: BkashGatewayConfig): Promise<string> {
  const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/tokenized/checkout/token/grant`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      username: config.username,
      password: config.password,
    },
    body: JSON.stringify({
      app_key: config.appKey,
      app_secret: config.appSecret,
    }),
  });

  const data = (await res.json()) as { id_token?: string; statusMessage?: string };
  if (!res.ok || !data.id_token) {
    logger.error("bKash grantToken failed", { status: res.status, message: data.statusMessage });
    throw new BadGatewayError(data.statusMessage || "bKash token grant failed");
  }
  return data.id_token;
}

export async function createBkashPayment(
  params: {
    orderNumber: string;
    amount: number;
    payerReference: string;
  },
  config: BkashGatewayConfig
): Promise<{ paymentID: string; bkashURL: string }> {
  const idToken = await grantBkashToken(config);
  const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/tokenized/checkout/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: idToken,
      "X-APP-Key": config.appKey,
    },
    body: JSON.stringify({
      mode: "0011",
      payerReference: params.payerReference,
      callbackURL: config.callbackUrl,
      amount: params.amount.toFixed(2),
      currency: "BDT",
      intent: "sale",
      merchantInvoiceNumber: params.orderNumber,
    }),
  });

  const data = (await res.json()) as {
    paymentID?: string;
    bkashURL?: string;
    statusMessage?: string;
  };

  if (!res.ok || !data.paymentID || !data.bkashURL) {
    throw new BadGatewayError(data.statusMessage || "bKash create payment failed");
  }

  return { paymentID: data.paymentID, bkashURL: data.bkashURL };
}

export async function executeBkashPayment(
  paymentID: string,
  config: BkashGatewayConfig
): Promise<{
  verified: boolean;
  trxID: string | null;
  amount: number;
  merchantInvoiceNumber: string | null;
}> {
  const idToken = await grantBkashToken(config);
  const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/tokenized/checkout/execute`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: idToken,
      "X-APP-Key": config.appKey,
    },
    body: JSON.stringify({ paymentID }),
  });

  const data = (await res.json()) as {
    transactionStatus?: string;
    trxID?: string;
    amount?: string;
    merchantInvoiceNumber?: string;
  };

  if (!res.ok) {
    throw new BadGatewayError("bKash execute payment failed");
  }

  return {
    verified: data.transactionStatus === "Completed",
    trxID: data.trxID ?? null,
    amount: Number(data.amount ?? 0),
    merchantInvoiceNumber: data.merchantInvoiceNumber ?? null,
  };
}

export async function queryBkashPayment(
  paymentID: string,
  config: BkashGatewayConfig
): Promise<{ transactionStatus: string; trxID: string | null; amount: number }> {
  const idToken = await grantBkashToken(config);
  const res = await fetch(
    `${config.baseUrl.replace(/\/$/, "")}/tokenized/checkout/payment/status`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: idToken,
        "X-APP-Key": config.appKey,
      },
      body: JSON.stringify({ paymentID }),
    }
  );

  const data = (await res.json()) as {
    transactionStatus?: string;
    trxID?: string;
    amount?: string;
  };

  if (!res.ok) {
    throw new BadGatewayError("bKash payment status query failed");
  }

  return {
    transactionStatus: data.transactionStatus ?? "Unknown",
    trxID: data.trxID ?? null,
    amount: Number(data.amount ?? 0),
  };
}
