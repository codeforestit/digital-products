import mongoose from "mongoose";
import { env } from "./env";
import { logger } from "./logger";

let listenersAttached = false;

export async function connectDB(): Promise<typeof mongoose> {
  if (!listenersAttached) {
    mongoose.connection.on("connected", () => {
      logger.info("MongoDB Atlas connected");
    });
    mongoose.connection.on("error", (err) => {
      logger.error("MongoDB connection error", { error: err.message });
    });
    mongoose.connection.on("disconnected", () => {
      logger.warn("MongoDB disconnected");
    });
    listenersAttached = true;
  }

  return mongoose.connect(env.MONGO_URI, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
  });
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info("MongoDB disconnected gracefully");
  }
}

export function getMongoStatus(): "up" | "down" {
  return mongoose.connection.readyState === 1 ? "up" : "down";
}
