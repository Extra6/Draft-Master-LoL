/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { exec } from "child_process";
import { rateLimit } from "express-rate-limit";
import { dispatchAuthRequest } from "./server/auth/http";
import { getDatabaseConfigurationState } from "./server/db/client";
import { dispatchGeminiRequest } from "./server/geminiHttp";
import { applySecurityHeaders, handleApiCors, redactSensitiveText } from "./server/httpSecurity";
import { dispatchLolRequest } from "./server/lolHttp";
import {
  getCapabilitiesPayload,
  dispatchRiotApiRequest,
  getSharedRiotService,
  sendJson,
} from "./server/riotHttp";
import { dispatchWorkspaceRequest } from "./server/workspace/http";
import {
  dispatchClientErrorRequest,
  dispatchHealthRequest,
  logStructured,
} from "./server/observability";

dotenv.config();

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  // Cabeceras de seguridad globales + CORS restrictivo en /api/*
  app.use((req, res, next) => {
    const isApi = req.path.startsWith("/api/");
    applySecurityHeaders(res, {
      isApi,
      isHtml: !isApi && (!req.path.includes(".") || req.path.endsWith(".html")),
      preserveCacheControl: req.path.startsWith("/api/lol/") || !isApi,
    });
    if (isApi && handleApiCors(req, res)) {
      return;
    }
    if (isApi && req.path !== "/api/health") {
      const startedAt = Date.now();
      res.on("finish", () => {
        if (res.statusCode >= 500 || (process.env.DM_LOG_ALL_API === "1" && res.statusCode >= 200)) {
          logStructured({
            level: res.statusCode >= 500 ? "error" : "info",
            event: "api_request",
            method: req.method,
            route: req.path,
            status: res.statusCode,
            durationMs: Date.now() - startedAt,
          });
        }
      });
    }
    next();
  });

  // Workspace payloads with match logs can reach 2MB; keep 500kb cap on other routes
  app.use(["/api/workspace", "/api/user"], express.json({ limit: "4mb" }));
  app.use("/api/auth", express.json({ limit: "64kb" }));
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
    sendJson(res, 200, getCapabilitiesPayload(riotService));
  });
  app.all("/api/capabilities", (_req, res) => {
    res.setHeader("Allow", "GET, HEAD");
    sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Método no permitido. Usá GET." });
  });

  app.all("/api/health", (req, res) => {
    void dispatchHealthRequest(req, res);
  });
  app.all("/api/client-errors", (req, res) => {
    void dispatchClientErrorRequest(req, res);
  });

  // Auth, accounts, OAuth/RSO & user-scoped workspace persistence (shared HTTP layer with Vercel)
  app.use("/api/auth", (req, res) => {
    void dispatchAuthRequest(req, res);
  });
  app.use(["/api/workspace", "/api/user"], (req, res) => {
    void dispatchWorkspaceRequest(req, res);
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
    app.use(express.static(distPath, {
      dotfiles: "ignore",
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(`${path.sep}sw.js`) || filePath.endsWith("/sw.js")) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        }
      },
    }));
    app.get("/{*splat}", (req, res) => {
      if (req.path.startsWith("/api/")) {
        sendJson(res, 404, { code: "API_ROUTE_NOT_FOUND", error: "Ruta de API no encontrada." });
        return;
      }
      applySecurityHeaders(res, { isHtml: true, preserveCacheControl: true });
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Manejador global de errores: nunca expone stack traces ni secretos al cliente
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err?.type === "entity.too.large" || err?.status === 413) {
      sendJson(res, 413, {
        code: "PAYLOAD_TOO_LARGE",
        error: "El cuerpo de la solicitud excede el límite permitido.",
      });
      return;
    }
    if (err instanceof SyntaxError && (err as { status?: number }).status === 400) {
      sendJson(res, 400, {
        code: "INVALID_JSON",
        error: "JSON inválido en el cuerpo de la solicitud.",
      });
      return;
    }
    const safeMsg = redactSensitiveText(err instanceof Error ? err.message : "unknown");
    logStructured({
      level: "error",
      event: "unhandled_express_error",
      message: safeMsg,
      status: 500,
    });
    sendJson(res, 500, {
      code: "INTERNAL_SERVER_ERROR",
      error: "Error interno del servidor.",
    });
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Environment GEMINI_API_KEY presence: ${!!process.env.GEMINI_API_KEY}`);
    console.log(`Environment RIOT_API_KEY presence: ${riotService.isConfigured()}`);
    console.log(`Database mode: ${getDatabaseConfigurationState().mode}`);
    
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
