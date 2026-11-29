import crypto from "node:crypto";
import { BadGatewayError } from "../../../utils/errors";

export interface NagadGatewayConfig {
  baseUrl: string;
  merchantId: string;
  merchantPrivateKeyPem: string;
  nagadPublicKeyPem: string;
  callbackUrl: string;
}

export function signNagadPayload(payload: string, privateKeyPem: string): string {
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(payload, "utf8");
  signer.end();
  return signer.sign(privateKeyPem, "base64");
}

export function verifyNagadSignature(
  payload: string,
  signatureBase64: string,
  publicKeyPem: string
): boolean {
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(payload, "utf8");
  verifier.end();
  return verifier.verify(publicKeyPem, signatureBase64, "base64");
}

export async function initializeNagadPayment(
  params: {
    orderNumber: string;
    amount: number;
    clientIp: string;
  },
  config: NagadGatewayConfig
): Promise<{ callBackUrl: string; paymentReferenceId: string }> {
  const datetime = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const sensitiveObj = {
    merchantId: config.merchantId,
    datetime,
    orderId: params.orderNumber,
    challenge: crypto.randomBytes(16).toString("hex"),
  };

  const sensitiveJson = JSON.stringify(sensitiveObj);
  const encryptedSensitiveData = crypto
    .publicEncrypt(
      { key: config.nagadPublicKeyPem, padding: crypto.constants.RSA_PKCS1_PADDING },
      Buffer.from(sensitiveJson, "utf8")
    )
    .toString("base64");

  const signature = signNagadPayload(sensitiveJson, config.merchantPrivateKeyPem);

  const initRes = await fetch(
    `${config.baseUrl.replace(/\/$/, "")}/api/dfs/check-out/initialize/${config.merchantId}/${params.orderNumber}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-KM-Api-Version": "v-0.2.0",
        "X-KM-IP-V4": params.clientIp || "127.0.0.1",
        "X-KM-Client-Type": "PC_WEB",
      },
      body: JSON.stringify({
        dateTime: datetime,
        sensitiveData: encryptedSensitiveData,
        signature,
      }),
    }
  );

  const initData = (await initRes.json()) as {
    sensitiveData?: string;
    callBackUrl?: string;
    paymentReferenceId?: string;
    message?: string;
  };

  if (!initRes.ok) {
    throw new BadGatewayError(initData.message || "Nagad initialization failed");
  }

  return {
    callBackUrl: initData.callBackUrl ?? config.callbackUrl,
    paymentReferenceId: initData.paymentReferenceId ?? "",
  };
}

export async function verifyNagadPayment(
  paymentRefId: string,
  config: NagadGatewayConfig
): Promise<{
  verified: boolean;
  issuerPaymentRefNo: string | null;
  amount: number;
  orderId: string | null;
}> {
  const res = await fetch(
    `${config.baseUrl.replace(/\/$/, "")}/api/dfs/verify/payment/${encodeURIComponent(paymentRefId)}`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
    }
  );

  const data = (await res.json()) as {
    status?: string;
    issuerPaymentRefNo?: string;
    amount?: string;
    orderId?: string;
  };

  if (!res.ok) {
    throw new BadGatewayError("Nagad payment verification failed");
  }

  return {
    verified: data.status === "Success",
    issuerPaymentRefNo: data.issuerPaymentRefNo ?? null,
    amount: Number(data.amount ?? 0),
    orderId: data.orderId ?? null,
  };
}
