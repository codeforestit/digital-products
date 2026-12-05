import { Schema, model, type Document } from "mongoose";
import type { AdminRole } from "@digital-product/shared";

export interface IAdmin extends Document {
  email: string;
  passwordHash: string;
  name: string;
  role: AdminRole;
  avatarUrl: string | null;
  phone: string | null;
  designation: string | null;
  bio: string | null;
  tokenVersion: number;
  isActive: boolean;
  lastLogin: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const adminSchema = new Schema<IAdmin>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ["super_admin", "staff_verifier"], required: true },
    avatarUrl: { type: String, default: null },
    phone: { type: String, default: null, trim: true },
    designation: { type: String, default: null, trim: true },
    bio: { type: String, default: null, trim: true },
    tokenVersion: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date, default: null },
  },
  { timestamps: true }
);

export const AdminModel = model<IAdmin>("Admin", adminSchema);
