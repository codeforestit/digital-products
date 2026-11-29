import nodemailer, { type Transporter } from "nodemailer";
import { IntegrationSettingModel } from "../settings/integrationSetting.model";
import { decryptSecret } from "../../utils/crypto";

export interface MailTransportContext {
  transporter: Transporter;
  fromAddress: string;
}

export async function createMailTransporter(): Promise<MailTransportContext> {
  const settings = await IntegrationSettingModel.findOne({}).lean();
  if (!settings || !settings.smtpHost || !settings.smtpUser || !settings.smtpPassEncrypted) {
    throw new Error("Mail transport credentials are not configured in integrationSettings");
  }

  const pass = decryptSecret(settings.smtpPassEncrypted);
  const port = settings.smtpPort ?? 587;

  const transporter = nodemailer.createTransport({
    host: settings.smtpHost,
    port,
    secure: port === 465,
    auth: {
      user: settings.smtpUser,
      pass,
    },
  });

  const senderName = settings.senderName || "Digital Product Store";
  const senderEmail = settings.senderEmail || settings.smtpUser;
  const fromAddress = `"${senderName}" <${senderEmail}>`;

  return { transporter, fromAddress };
}
