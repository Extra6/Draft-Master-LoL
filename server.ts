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
import * as geminiService from "./server/geminiService";
import { createRiotService, RiotApiError } from "./server/riotService";

dotenv.config();

const VERSION_REGEX = /^\d+(\.\d+)+$/;
const CHAMP_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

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

  const riotService = createRiotService();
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

  const sendRiotError = (res: express.Response, err: unknown) => {
    if (err instanceof RiotApiError) {
      res.status(err.status).json({
        code: err.code,
        error: err.message,
        ...(err.retryAfterSec ? { retryAfterSec: err.retryAfterSec } : {}),
      });
      return;
    }
    console.error("Unexpected Riot API route error");
    res.status(500).json({
      code: "RIOT_INTERNAL_ERROR",
      error: "Error interno al procesar la consulta a Riot API.",
    });
  };

  // Server integration capabilities (never leaks secrets)
  app.get("/api/capabilities", (_req, res) => {
    res.json({
      googleOAuthConfigured: false,
      riotApiConfigured: riotService.isConfigured(),
      roflBinaryParserConfigured: false,
      workspaceStorageMode: "LOCAL_BROWSER_STORAGE",
    });
  });

  // Official Riot Games API endpoints (server-side RIOT_API_KEY only)
  app.post("/api/riot/resolve-account", async (req, res) => {
    try {
      const { gameName, tagLine, puuid, region, forceRefresh } = req.body ?? {};
      const result = await riotService.resolveAccount({
        gameName,
        tagLine,
        puuid,
        region,
        forceRefresh: Boolean(forceRefresh),
      });
      res.json(result);
    } catch (err) {
      sendRiotError(res, err);
    }
  });

  app.post("/api/riot/sync-player", async (req, res) => {
    try {
      const { gameName, tagLine, puuid, region, matchCount, forceRefresh } = req.body ?? {};
      const parsedCount =
        typeof matchCount === "number" && Number.isFinite(matchCount) ? matchCount : undefined;
      const result = await riotService.syncPlayer({
        gameName,
        tagLine,
        puuid,
        region,
        matchCount: parsedCount,
        forceRefresh: Boolean(forceRefresh),
      });
      res.json(result);
    } catch (err) {
      sendRiotError(res, err);
    }
  });

  app.get("/api/riot/account/by-puuid/:region/:puuid", async (req, res) => {
    try {
      const result = await riotService.resolveAccount({
        region: req.params.region,
        puuid: req.params.puuid,
      });
      res.json(result);
    } catch (err) {
      sendRiotError(res, err);
    }
  });

  app.get("/api/riot/mastery/:region/:puuid", async (req, res) => {
    try {
      const masteries = await riotService.getChampionMasteriesByPuuid(
        req.params.puuid,
        req.params.region
      );
      res.json({ masteries });
    } catch (err) {
      sendRiotError(res, err);
    }
  });

  app.get("/api/riot/mastery/:region/:puuid/:championId", async (req, res) => {
    try {
      const mastery = await riotService.getChampionMasteryByChampion(
        req.params.puuid,
        req.params.region,
        req.params.championId
      );
      if (!mastery) {
        res.status(404).json({ code: "RIOT_NOT_FOUND", error: "Sin maestría para ese campeón." });
        return;
      }
      res.json(mastery);
    } catch (err) {
      sendRiotError(res, err);
    }
  });

  app.get("/api/riot/ranked/:region/:puuid", async (req, res) => {
    try {
      const entries = await riotService.getLeagueEntriesByPuuid(
        req.params.puuid,
        req.params.region
      );
      res.json({ entries });
    } catch (err) {
      sendRiotError(res, err);
    }
  });

  app.get("/api/riot/matches/:region/:puuid", async (req, res) => {
    try {
      const countRaw = typeof req.query.count === "string" ? Number(req.query.count) : undefined;
      const queueRaw = typeof req.query.queue === "string" ? Number(req.query.queue) : undefined;
      const ids = await riotService.getMatchIdsByPuuid(req.params.puuid, req.params.region, {
        count: Number.isFinite(countRaw) ? countRaw : undefined,
        queue: Number.isFinite(queueRaw) ? queueRaw : undefined,
      });
      res.json({ matchIds: ids });
    } catch (err) {
      sendRiotError(res, err);
    }
  });

  // API Proxy for LoL Data Dragon to avoid CORS/Network issues in client
  app.get("/api/lol/versions", async (req, res) => {
    try {
      const response = await fetch("https://ddragon.leagueoflegends.com/api/versions.json");
      if (!response.ok) {
        res.status(response.status).json({ error: "Failed to fetch versions from upstream" });
        return;
      }
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Proxy error fetching versions:", error);
      res.status(500).json({ error: "Failed to fetch versions" });
    }
  });

  app.get("/api/lol/champions/:version", async (req, res) => {
    const { version } = req.params;
    if (!VERSION_REGEX.test(version)) {
      res.status(400).json({ error: "Invalid version format" });
      return;
    }

    try {
      const response = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`);
      if (!response.ok) {
        res.status(response.status).json({ error: "Failed to fetch champions from upstream" });
        return;
      }
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error(`Proxy error fetching champions for version ${version}:`, error);
      res.status(500).json({ error: "Failed to fetch champions" });
    }
  });

  // Proxy champion icons to prevent raw CORS iframe blocks
  app.get("/api/lol/img/champion/:version/:champId", async (req, res) => {
    const { version, champId } = req.params;
    if (!VERSION_REGEX.test(version)) {
      res.status(400).send("Invalid version format");
      return;
    }
    if (!CHAMP_ID_REGEX.test(champId)) {
      res.status(400).send("Invalid champion ID format");
      return;
    }

    try {
      const response = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champId}.png`);
      if (!response.ok) {
        throw new Error(`Riot API returned status ${response.status}`);
      }
      res.setHeader("Content-Type", response.headers.get("content-type") || "image/png");
      res.setHeader("Cache-Control", "public, max-age=86400"); // cache 1 day
      
      const buffer = await response.arrayBuffer();
      res.send(Buffer.from(buffer));
    } catch (error) {
      console.error(`Proxy error fetching icon for ${champId}:`, error);
      res.status(404).send("Image not found");
    }
  });

  // Proxy champion splashes to prevent raw CORS iframe blocks
  app.get("/api/lol/img/splash/:champId", async (req, res) => {
    const { champId } = req.params;
    if (!CHAMP_ID_REGEX.test(champId)) {
      res.status(400).send("Invalid champion ID format");
      return;
    }

    try {
      const response = await fetch(`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champId}_0.jpg`);
      if (!response.ok) {
        throw new Error(`Riot API returned status ${response.status}`);
      }
      res.setHeader("Content-Type", response.headers.get("content-type") || "image/jpeg");
      res.setHeader("Cache-Control", "public, max-age=86400"); // cache 1 day
      
      const buffer = await response.arrayBuffer();
      res.send(Buffer.from(buffer));
    } catch (error) {
      console.error(`Proxy error fetching splash for ${champId}:`, error);
      res.status(404).send("Splash not found");
    }
  });

  // Secure Server-side Gemini API Proxies
  app.post("/api/gemini/analyzeComposition", async (req, res) => {
    try {
      const { state, scenario } = req.body;
      const result = await geminiService.analyzeComposition(state, scenario);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/gemini/analyzeComposition:", error);
      res.status(500).json({ error: "Failed to analyze composition" });
    }
  });

  app.post("/api/gemini/simulateAiTurn", async (req, res) => {
    try {
      const { state, allChampions, scenario, settings } = req.body;
      const result = await geminiService.simulateAiTurn(state, allChampions, scenario, settings);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/gemini/simulateAiTurn:", error);
      res.status(500).json({ error: "Failed to simulate AI turn" });
    }
  });

  app.post("/api/gemini/evaluateBan", async (req, res) => {
    try {
      const { state, bannedChamp, allChampions } = req.body;
      const result = await geminiService.evaluateBan(state, bannedChamp, allChampions);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/gemini/evaluateBan:", error);
      res.status(500).json({ error: "Failed to evaluate ban" });
    }
  });

  app.post("/api/gemini/getBuilderRecommendations", async (req, res) => {
    try {
      const { state, targetSlot, allChampions, settings, targetSide, scenarioContext } = req.body;
      const result = await geminiService.getBuilderRecommendations(state, targetSlot, allChampions, settings, targetSide, scenarioContext);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/gemini/getBuilderRecommendations:", error);
      res.status(500).json({ error: "Failed to get recommendations" });
    }
  });

  app.post("/api/gemini/evaluateDraft", async (req, res) => {
    try {
      const { state, selectedChamp, role, goal, allChampions, settings } = req.body;
      const goalLength = typeof goal === "string" ? goal.length : 0;
      console.log(`[Server evaluateDraft] Goal received - length: ${goalLength} chars`);

      if (typeof goal === "string" && goal.length > 500) {
        console.warn(`[Server evaluateDraft] Goal rejected: ${goalLength} chars exceeds 500 chars limit.`);
        res.status(400).json({ error: "Goal exceeds maximum allowed length of 500 characters." });
        return;
      }

      const result = await geminiService.evaluateDraft(state, selectedChamp, role, goal, allChampions, settings);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/gemini/evaluateDraft:", error);
      res.status(500).json({ error: "Failed to evaluate draft pick" });
    }
  });

  app.post("/api/gemini/generateScenario", async (req, res) => {
    try {
      const { allChampions, playerSide, decisionType, phase } = req.body;
      const result = await geminiService.generateScenario(allChampions, playerSide, decisionType, phase);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/gemini/generateScenario:", error);
      res.status(500).json({ error: "Failed to generate scenario" });
    }
  });

  app.post("/api/gemini/handleDebate", async (req, res) => {
    try {
      const { state, selectedChamp, userDefense, originalEvaluation } = req.body;
      if (typeof userDefense === "string" && userDefense.length > 300) {
        res.status(400).json({ error: "User defense exceeds maximum allowed length of 300 characters." });
        return;
      }

      const result = await geminiService.handleDebate(state, selectedChamp, userDefense, originalEvaluation);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/gemini/handleDebate:", error);
      res.status(500).json({ error: "Failed to handle strategic debate" });
    }
  });

  app.post("/api/gemini/generateDraftLearningSummary", async (req, res) => {
    try {
      const { history, finalDraftState, allChampions } = req.body;
      const result = await geminiService.generateDraftLearningSummary(history, finalDraftState, allChampions);
      res.json(result);
    } catch (error: any) {
      console.error("Error in /api/gemini/generateDraftLearningSummary:", error);
      res.status(500).json({ error: "Failed to generate draft learning summary" });
    }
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
