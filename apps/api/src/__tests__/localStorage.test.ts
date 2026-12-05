import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createLocalPresignedDownloadUrl,
  createLocalPresignedUploadUrl,
  getLocalStorageRoot,
} from "../adapters/localStorage.adapter";

describe("cPanel Local Disk Storage Adapter", () => {
  const testPrivateFile = path.join(getLocalStorageRoot(), "private", "unit-test-bundle.zip");

  afterEach(() => {
    if (fs.existsSync(testPrivateFile)) {
      fs.unlinkSync(testPrivateFile);
    }
  });

  it("generates same-origin uploadUrl and full publicUrl for public media", () => {
    const res = createLocalPresignedUploadUrl(
      {
        bucketType: "public",
        fileName: "cover.png",
        contentType: "image/png",
        fileSize: 2048,
      },
      "media/abc123-cover.png"
    );

    expect(res.uploadUrl).toContain("/api/v1/admin/uploads/local?token=");
    expect(res.fileKey).toBe("media/abc123-cover.png");
    expect(res.publicUrl).toBe("http://localhost:3000/api/v1/uploads/public/abc123-cover.png");
  });

  it("throws 503 if private file is missing on disk and returns signed URL when present", () => {
    expect(() => createLocalPresignedDownloadUrl("products/unit-test-bundle.zip", "my-kit")).toThrow(
      "Digital file is temporarily unavailable"
    );

    fs.mkdirSync(path.dirname(testPrivateFile), { recursive: true });
    fs.writeFileSync(testPrivateFile, "PK-MOCK-ZIP");

    const url = createLocalPresignedDownloadUrl("products/unit-test-bundle.zip", "my-kit");
    expect(url).toContain("/api/v1/downloads/local-file?token=");
  });
});
