import { describe, it, expect } from "vitest";
import { app } from "../server";
import { ERROR_CODES, BD_PHONE_REGEX, normalizeBdPhone, TRX_ID_REGEX } from "@digital-product/shared";

describe("API Starter & Shared Module Integration", () => {
  it("should have app defined", () => {
    expect(app).toBeDefined();
  });

  it("should correctly import error codes from shared package", () => {
    expect(ERROR_CODES.VALIDATION_ERROR).toBe("VALIDATION_ERROR");
    expect(ERROR_CODES.RESOURCE_NOT_FOUND).toBe("RESOURCE_NOT_FOUND");
  });

  it("should validate and normalize Bangladeshi phone numbers", () => {
    const raw = "+8801712345678";
    expect(BD_PHONE_REGEX.test(raw)).toBe(true);
    expect(normalizeBdPhone(raw)).toBe("01712345678");
  });

  it("should validate transaction IDs", () => {
    expect(TRX_ID_REGEX.test("BL94K82MXP")).toBe(true);
    expect(TRX_ID_REGEX.test("bad-trx!")).toBe(false);
  });
});
