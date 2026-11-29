/**
 * Standard Bangladeshi Mobile Phone Regex
 * Accepts formats: 013XXXXXXXX, 014XXXXXXXX, 015XXXXXXXX, 016XXXXXXXX, 017XXXXXXXX, 018XXXXXXXX, 019XXXXXXXX
 * Also allows optional +88 or 88 prefix
 */
export const BD_PHONE_REGEX = /^(?:\+88)?01[3-9]\d{8}$/;

/**
 * Standard Transaction ID (TrxID) Regex
 * Uppercase alphanumeric, 6 to 30 characters
 */
export const TRX_ID_REGEX = /^[A-Z0-9]{6,30}$/;

/**
 * Helper to normalize BD Phone numbers to 01XXXXXXXXX
 */
export function normalizeBdPhone(phone: string): string {
  const cleaned = phone.trim().replace(/[\s-]/g, "");
  if (cleaned.startsWith("+88")) {
    return cleaned.slice(3);
  }
  if (cleaned.startsWith("88") && cleaned.length === 13) {
    return cleaned.slice(2);
  }
  return cleaned;
}

/**
 * Helper to normalize Transaction IDs (trim and uppercase)
 */
export function normalizeTrxId(trxId: string): string {
  return trxId.trim().toUpperCase();
}
