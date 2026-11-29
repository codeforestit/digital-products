import type { Request, Response } from "express";
import type { ApiResponse } from "@digital-product/shared";
import { getMongoStatus } from "../../config/db";
import { getRedisStatus } from "../../config/redis";

interface HealthData {
  status: "ok" | "degraded";
  mongo: "up" | "down";
  redis: "up" | "down";
  smtp: "configured" | "unconfigured";
}

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const mongo = getMongoStatus();
  const redis = await getRedisStatus();
  // SMTP credentials live in integrationSettings (configured in Step 4/9)
  const smtp: "configured" | "unconfigured" =
    process.env.SMTP_HOST ? "configured" : "unconfigured";

  const isHealthy = mongo === "up" && redis === "up";
  const payload: ApiResponse<HealthData> = {
    success: true,
    data: {
      status: isHealthy ? "ok" : "degraded",
      mongo,
      redis,
      smtp,
    },
  };

  res.status(200).json(payload);
}
