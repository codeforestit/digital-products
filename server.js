const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { createRequire } = require("node:module");

const port = parseInt(process.env.PORT || "3000", 10);
const dev = process.env.NODE_ENV !== "production";

async function startUnifiedServer() {
    // 1. Load Express API & DB/Redis from built apps/api/dist
    const apiDist = path.join(__dirname, "apps", "api", "dist");
    const { app: apiApp } = await import(pathToFileURL(path.join(apiDist, "app.js")).href);
    const { connectDB } = await import(pathToFileURL(path.join(apiDist, "config", "db.js")).href);
    const { connectRedis } = await import(pathToFileURL(path.join(apiDist, "config", "redis.js")).href);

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
        console.log(`> DigiPerch Unified Server ready on port ${port} (${process.env.NODE_ENV})`);
    });
}

startUnifiedServer().catch((err) => {
    console.error("Failed to start unified server:", err);
    process.exit(1);
});