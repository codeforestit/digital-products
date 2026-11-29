import { Schema, model, type Document } from "mongoose";
import { emailTriggerKeys, type EmailTriggerKey } from "@digital-product/shared";

export interface IEmailTemplate extends Document {
  triggerKey: EmailTriggerKey;
  name: string;
  subject: string;
  subjectBn?: string;
  htmlBody: string;
  htmlBodyBn?: string;
  delayMinutes: number;
  isEnabled: boolean;
  updatedAt: Date;
}

const emailTemplateSchema = new Schema<IEmailTemplate>(
  {
    triggerKey: { type: String, required: true, unique: true, enum: emailTriggerKeys },
    name: { type: String, required: true, trim: true },
    subject: { type: String, required: true },
    subjectBn: { type: String },
    htmlBody: { type: String, required: true },
    htmlBodyBn: { type: String },
    delayMinutes: { type: Number, default: 0, min: 0 },
    isEnabled: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const EmailTemplateModel = model<IEmailTemplate>("EmailTemplate", emailTemplateSchema);
