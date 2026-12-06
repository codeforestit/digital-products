const http = require("node:http");
const path = require("node:path");
const { createRequire } = require("node:module");

const port = parseInt(process.env.PORT || "3000", 10);
const dev = process.env.NODE_ENV !== "production";

async function startUnifiedServer() {
  // Load apps/api/.env if environment variables are not already injected (e.g. local root run)
  if (!process.env.MONGO_URI) {
    try {
      const apiRequire = createRequire(path.join(__dirname, "apps", "api", "package.json"));
      const dotenv = apiRequire("dotenv");
      dotenv.config({ path: path.join(__dirname, "apps", "api", ".env") });
    } catch {
      // Ignore when running in environments with injected env vars (cPanel)
    }
  }

  // 1. Load bundled CommonJS Express API & DB/Redis entry
  const { app: apiApp, connectDB, connectRedis } = require("./apps/api/dist/cpanel-entry.cjs");

  await connectDB();

  try {
    await connectRedis();
  } catch (err) {
    console.warn("Starting without active Redis:", err.message);
  }

  // 2. Load Next.js safely from apps/web
  const webDir = path.join(__dirname, "apps", "web");
  const webRequire = createRequire(path.join(webDir, "package.json"));
  const next = webRequire("next");

  const nextApp = next({ dev, dir: webDir });
  const handle = nextApp.getRequestHandler();
  await nextApp.prepare();

  // 3. Route /api & /health to Express, everything else to Next.js
  const server = http.createServer((req, res) => {
    const url = req.url || "/";
    if (url.startsWith("/api") || url.startsWith("/health")) {
      return apiApp(req, res);
    }
    return handle(req, res);
  });

  server.listen(port, () => {
    const addr = server.address();
    const activePort = addr && typeof addr === "object" && addr.port ? addr.port : port;
    if (!process.env.API_INTERNAL_URL && typeof activePort === "number") {
      process.env.API_INTERNAL_URL = `http://127.0.0.1:${activePort}`;
    }
    console.log(`5. DigiPerch Server Ready! (port ${activePort}, ${process.env.NODE_ENV || "development"})`);
  });
}

startUnifiedServer().catch((err) => {
  console.error("Failed to start unified server:", err);
  process.exit(1);
});
