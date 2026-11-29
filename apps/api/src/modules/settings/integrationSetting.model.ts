import { Schema, model, type Document } from "mongoose";

export interface IIntegrationSetting extends Document {
  paymentProviders: Record<string, unknown>;
  metaPixelId: string | null;
  capiAccessTokenEncrypted: string | null;
  testEventCode: string | null;
  isCapiEnabled: boolean;
  mailTransport: "ses" | "smtp" | "postmark";
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpPassEncrypted: string | null;
  senderName: string | null;
  senderEmail: string | null;
  defaultDownloadExpiryHours: number;
  defaultMaxDownloads: number;
  updatedAt: Date;
}

const integrationSettingSchema = new Schema<IIntegrationSetting>(
  {
    paymentProviders: { type: Schema.Types.Mixed, required: true, default: {} },
    metaPixelId: { type: String, default: null },
    capiAccessTokenEncrypted: { type: String, default: null },
    testEventCode: { type: String, default: null },
    isCapiEnabled: { type: Boolean, default: false },
    mailTransport: { type: String, enum: ["ses", "smtp", "postmark"], default: "smtp" },
    smtpHost: { type: String, default: null },
    smtpPort: { type: Number, default: null },
    smtpUser: { type: String, default: null },
    smtpPassEncrypted: { type: String, default: null },
    senderName: { type: String, default: null },
    senderEmail: { type: String, default: null },
    defaultDownloadExpiryHours: { type: Number, default: 48, min: 1 },
    defaultMaxDownloads: { type: Number, default: 5, min: 1 },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

export const IntegrationSettingModel = model<IIntegrationSetting>(
  "IntegrationSetting",
  integrationSettingSchema
);
