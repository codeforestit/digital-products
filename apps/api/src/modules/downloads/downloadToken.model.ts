import { Schema, model, type Document, type Types } from "mongoose";

export interface IDownloadToken extends Document {
  orderId: Types.ObjectId;
  productId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  maxDownloads: number;
  downloadCount: number;
  isRevoked: boolean;
  regenerationStatus: "none" | "requested" | "approved" | "denied";
  createdAt: Date;
  updatedAt: Date;
}

const downloadTokenSchema = new Schema<IDownloadToken>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    maxDownloads: { type: Number, default: 5, min: 1 },
    downloadCount: { type: Number, default: 0, min: 0 },
    isRevoked: { type: Boolean, default: false },
    regenerationStatus: {
      type: String,
      enum: ["none", "requested", "approved", "denied"],
      default: "none",
    },
  },
  { timestamps: true }
);

downloadTokenSchema.index({ orderId: 1, productId: 1 });

export const DownloadTokenModel = model<IDownloadToken>("DownloadToken", downloadTokenSchema);
