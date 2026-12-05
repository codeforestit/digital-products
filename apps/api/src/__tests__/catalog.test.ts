import { describe, it, expect, afterEach, vi } from "vitest";
import { ERROR_CODES } from "@digital-product/shared";
import {
  MAX_PRIVATE_FILE_SIZE,
  MAX_PUBLIC_MEDIA_SIZE,
  createPresignedUploadUrl,
} from "../adapters/r2.adapter";
import { ProductModel } from "../modules/catalog/product.model";
import {
  createProduct,
  deleteProduct,
  toPublicProductDTO,
} from "../modules/catalog/catalog.service";
import { ConflictError, ValidationError } from "../utils/errors";

describe("Step 5: Cloudflare R2 Storage & Catalog CRUD", () => {
  const actor = {
    actorId: "6744f1a2c8a1b20012345601",
    actorRole: "super_admin" as const,
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should enforce R2 upload size and public MIME type limits and generate pre-signed PUT URLs", async () => {
    await expect(
      createPresignedUploadUrl({
        bucketType: "private",
        fileName: "huge.zip",
        contentType: "application/zip",
        fileSize: MAX_PRIVATE_FILE_SIZE + 1,
      })
    ).rejects.toThrow(ValidationError);

    await expect(
      createPresignedUploadUrl({
        bucketType: "public",
        fileName: "script.exe",
        contentType: "application/octet-stream",
        fileSize: 1024,
      })
    ).rejects.toThrow(ValidationError);

    await expect(
      createPresignedUploadUrl({
        bucketType: "public",
        fileName: "big.png",
        contentType: "image/png",
        fileSize: MAX_PUBLIC_MEDIA_SIZE + 1,
      })
    ).rejects.toThrow(ValidationError);

    const { env } = await import("../config/env");
    const prevDriver = env.STORAGE_DRIVER;
    env.STORAGE_DRIVER = "r2";
    try {
      const publicRes = await createPresignedUploadUrl({
        bucketType: "public",
        fileName: "thumb.webp",
        contentType: "image/webp",
        fileSize: 50_000,
      });
      expect(publicRes.uploadUrl).toContain("r2.cloudflarestorage.com");
      expect(publicRes.fileKey).toMatch(/^media\/.+-thumb\.webp$/);
      expect(publicRes.publicUrl).toContain(publicRes.fileKey);
    } finally {
      env.STORAGE_DRIVER = prevDriver;
    }
  });

  it("should reject nested bundles when creating a bundle product", async () => {
    vi.spyOn(ProductModel, "find").mockReturnValue({
      select: () => ({
        lean: async () => [
          { _id: "6744f1a2c8a1b20012345501", productType: "single" },
          { _id: "6744f1a2c8a1b20012345502", productType: "bundle" },
        ],
      }),
    } as never);

    await expect(
      createProduct(
        {
          title: "Nested Bundle Test",
          slug: "nested-bundle-test",
          description: "Testing nested bundle prevention",
          productType: "bundle",
          bundleProductIds: ["6744f1a2c8a1b20012345501", "6744f1a2c8a1b20012345502"],
          crossSellProductIds: [],
          price: 1000,
          category: "templates",
          tags: [],
          version: "1.0",
          thumbnailUrl: "https://cdn.test.local/thumb.webp",
          galleryUrls: [],
          faqs: [],
          isActive: true,
        },
        actor
      )
    ).rejects.toThrow("Nested bundles are not allowed");
  });

  it("should block deleting a single product referenced by an active bundle (409 BUNDLE_PRODUCT_IN_USE)", async () => {
    vi.spyOn(ProductModel, "exists").mockResolvedValue({ _id: "bundle123" } as never);

    await expect(deleteProduct("6744f1a2c8a1b20012345501", actor)).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.BUNDLE_PRODUCT_IN_USE,
    } satisfies Partial<ConflictError>);
  });

  it("should strip fileKey from public product DTOs", () => {
    const dto = toPublicProductDTO({
      _id: "123",
      title: "UI Kit",
      fileKey: "products/secret-file.zip",
      price: 500,
    });
    expect(dto).not.toHaveProperty("fileKey");
    expect(dto.title).toBe("UI Kit");
  });
});
