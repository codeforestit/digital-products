import { Schema, model, type Document } from "mongoose";

export interface IAuthToken extends Document {
  email: string;
  userType: "admin" | "customer";
  purpose: "magic_link" | "password_reset";
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

const authTokenSchema = new Schema<IAuthToken>(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    userType: { type: String, enum: ["admin", "customer"], required: true },
    purpose: { type: String, enum: ["magic_link", "password_reset"], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

authTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthTokenModel = model<IAuthToken>("AuthToken", authTokenSchema);
