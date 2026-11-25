/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { exec } from "child_process";
import rateLimit from "express-rate-limit";
import { dispatchGeminiRequest } from "./server/geminiHttp";
import { dispatchLolRequest } from "./server/lolHttp";
import {
  getCapabilitiesPayload,
  dispatchRiotApiRequest,
  getSharedRiotService,
} from "./server/riotHttp";

dotenv.config();

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  // Reduced request body limit from 5mb to 500kb to mitigate DoS
  app.use(express.json({ limit: "500kb" }));

  // Rate limiters for AI endpoints
  const geminiGeneralLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // 30 requests per minute
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many AI requests. Please wait a moment before trying again." },
    statusCode: 429,
  });

  const geminiHeavyLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 15, // 15 requests per minute for complex operations
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many complex strategic AI requests. Please wait a moment before trying again." },
    statusCode: 429,
  });

  // Apply general rate limiter to all gemini routes
  app.use("/api/gemini", geminiGeneralLimiter);
  // Apply heavier limits to resource-intensive analysis and debate endpoints
  app.use("/api/gemini/analyzeComposition", geminiHeavyLimiter);
  app.use("/api/gemini/generateScenario", geminiHeavyLimiter);
  app.use("/api/gemini/handleDebate", geminiHeavyLimiter);

  const riotService = getSharedRiotService();
  const riotLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      code: "CLIENT_RATE_LIMITED",
      error: "Demasiadas solicitudes a Riot API desde este cliente. Esperá un momento.",
    },
    statusCode: 429,
  });
  app.use("/api/riot", riotLimiter);

  // Server integration capabilities (never leaks secrets)
  app.get("/api/capabilities", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json(getCapabilitiesPayload(riotService));
  });

  // Official Riot Games API endpoints (server-side RIOT_API_KEY only). Misma capa HTTP que la función serverless api/riot.
  app.use("/api/riot", (req, res) => {
    void dispatchRiotApiRequest(req, res, riotService);
  });

  // Proxy de Data Dragon (respaldo del cliente) y proxies de Gemini: misma capa HTTP que las funciones serverless.
  app.use("/api/lol", (req, res) => {
    void dispatchLolRequest(req, res);
  });
  app.use("/api/gemini", (req, res) => {
    void dispatchGeminiRequest(req, res);
  });

  // Determine if running in bundled production mode
  const isBundled = !(process.argv[1] && process.argv[1].endsWith("server.ts"));
  const isProduction = process.env.NODE_ENV === "production" || isBundled;

  // Vite middleware for development
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Only serve client static assets from dist/ (backend bundle lives in dist-server/)
    const distPath = (process as any).pkg 
      ? path.join(__dirname, "dist") 
      : path.join(process.cwd(), "dist");
    app.use(express.static(distPath, { dotfiles: "ignore" }));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Environment GEMINI_API_KEY presence: ${!!process.env.GEMINI_API_KEY}`);
    console.log(`Environment RIOT_API_KEY presence: ${riotService.isConfigured()}`);
    
    // Automatically open browser on standalone execution
    if ((process as any).pkg) {
      const url = `http://localhost:${PORT}`;
      setTimeout(() => {
        console.log(`\n======================================================`);
        console.log(`DraftMaster Companion is running fully packaged!`);
        console.log(`Launching secure local web interface: ${url}`);
        console.log(`======================================================\n`);
        if (process.platform === "win32") {
          exec(`start ${url}`);
        } else if (process.platform === "darwin") {
          exec(`open ${url}`);
        } else {
          exec(`xdg-open ${url}`);
        }
      }, 1000);
    }
  });
}

startServer();
