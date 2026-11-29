import { connectDB, disconnectDB } from "../config/db";
import { logger } from "../config/logger";
import { AdminModel } from "../modules/auth/admin.model";
import { IntegrationSettingModel } from "../modules/settings/integrationSetting.model";
import { seedDefaultEmailTemplates } from "../modules/emails/email.service";
import { hashPassword } from "../utils/crypto";

async function seedAdmin(): Promise<void> {
  await connectDB();

  const email = (process.env.SEED_ADMIN_EMAIL || "admin@digitalstore.local").toLowerCase().trim();
  const password = process.env.SEED_ADMIN_PASSWORD || "Admin@123456";
  const name = process.env.SEED_ADMIN_NAME || "Super Admin";

  const existingAdmin = await AdminModel.findOne({ email });
  if (existingAdmin) {
    logger.info("Initial super_admin already exists, skipping creation", { email });
  } else {
    const passwordHash = await hashPassword(password);
    await AdminModel.create({
      email,
      passwordHash,
      name,
      role: "super_admin",
      isActive: true,
      tokenVersion: 0,
    });
    logger.info("Provisioned initial super_admin", { email });
  }

  const existingSettings = await IntegrationSettingModel.findOne({});
  if (existingSettings) {
    logger.info("Default integrationSettings singleton already exists");
  } else {
    await IntegrationSettingModel.create({
      paymentProviders: {
        automated: {
          uddoktapay: { isEnabled: false },
        },
        manual: {
          bkash: { isEnabled: true, accountNumber: "", accountType: "personal", instructions: "" },
          nagad: { isEnabled: true, accountNumber: "", accountType: "personal", instructions: "" },
          rocket: { isEnabled: false, accountNumber: "", accountType: "personal", instructions: "" },
        },
      },
      isCapiEnabled: false,
      mailTransport: "smtp",
      defaultDownloadExpiryHours: 48,
      defaultMaxDownloads: 5,
    });
    logger.info("Provisioned default integrationSettings singleton");
  }

  const seededTemplates = await seedDefaultEmailTemplates();
  logger.info("Email template seed check complete", { seededTemplates });

  await disconnectDB();
}

seedAdmin()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    logger.error("Failed to run seedAdmin script", {
      error: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  });
