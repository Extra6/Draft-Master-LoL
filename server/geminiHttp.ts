/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Capa HTTP compartida de `/api/gemini/*` (Express y Vercel). GEMINI_API_KEY solo se lee en `geminiService` (servidor).
 * Un fallo del backend se devuelve como error real; el cliente decide su degradación al motor determinista.
 */

import type { ServerResponse } from 'node:http';
import * as geminiService from './geminiService';
import { HttpLikeRequest, readJsonBody, sendJson } from './riotHttp';
import { RiotApiError } from './riotService';

type Handler = (body: any) => Promise<unknown> | unknown;

class GeminiBadRequest extends Error {}

export const GEMINI_ENDPOINTS: Record<string, { fail: string; run: Handler }> = {
  analyzeComposition: {
    fail: 'Failed to analyze composition',
    run: (b) => geminiService.analyzeComposition(b.state, b.scenario),
  },
  simulateAiTurn: {
    fail: 'Failed to simulate AI turn',
    run: (b) => geminiService.simulateAiTurn(b.state, b.allChampions, b.scenario, b.settings, b.teamPrep),
  },
  evaluateBan: {
    fail: 'Failed to evaluate ban',
    run: (b) => geminiService.evaluateBan(b.state, b.bannedChamp, b.allChampions),
  },
  getBuilderRecommendations: {
    fail: 'Failed to get recommendations',
    run: (b) =>
      geminiService.getBuilderRecommendations(b.state, b.targetSlot, b.allChampions, b.settings, b.targetSide, b.scenarioContext),
  },
  evaluateDraft: {
    fail: 'Failed to evaluate draft pick',
    run: (b) => {
      if (typeof b.goal === 'string' && b.goal.length > 500) {
        throw new GeminiBadRequest('Goal exceeds maximum allowed length of 500 characters.');
      }
      return geminiService.evaluateDraft(b.state, b.selectedChamp, b.role, b.goal, b.allChampions, b.settings);
    },
  },
  generateScenario: {
    fail: 'Failed to generate scenario',
    run: (b) => geminiService.generateScenario(b.allChampions, b.playerSide, b.decisionType, b.phase),
  },
  handleDebate: {
    fail: 'Failed to handle strategic debate',
    run: (b) => {
      if (typeof b.userDefense === 'string' && b.userDefense.length > 300) {
        throw new GeminiBadRequest('User defense exceeds maximum allowed length of 300 characters.');
      }
      return geminiService.handleDebate(b.state, b.selectedChamp, b.userDefense, b.originalEvaluation);
    },
  },
  generateDraftLearningSummary: {
    fail: 'Failed to generate draft learning summary',
    run: (b) => geminiService.generateDraftLearningSummary(b.history, b.finalDraftState, b.allChampions),
  },
};

function resolveEndpoint(req: HttpLikeRequest): string {
  const q = req.query?.__geminiPath;
  if (typeof q === 'string' && q.trim()) return q.trim().replace(/^\/+|\/+$/g, '');
  if (Array.isArray(q) && q[0]) return String(q[0]).replace(/^\/+|\/+$/g, '');
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  return pathname.replace(/^\/api\/gemini\/?/, '').replace(/^\/+|\/+$/g, '');
}

export async function dispatchGeminiRequest(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá POST.' });
    return;
  }
  const name = resolveEndpoint(req);
  const endpoint = Object.prototype.hasOwnProperty.call(GEMINI_ENDPOINTS, name) ? GEMINI_ENDPOINTS[name] : null;
  if (!endpoint) {
    sendJson(res, 404, { code: 'GEMINI_ROUTE_NOT_FOUND', error: 'Endpoint de IA no encontrado.' });
    return;
  }
  try {
    const body = await readJsonBody(req, 500 * 1024);
    sendJson(res, 200, await endpoint.run(body));
  } catch (err) {
    if (err instanceof GeminiBadRequest) {
      sendJson(res, 400, { error: err.message });
    } else if (err instanceof RiotApiError && (err.status === 400 || err.status === 413)) {
      sendJson(res, err.status, { error: err.message });
    } else {
      console.error(`Error in /api/gemini/${name}`);
      sendJson(res, 500, { error: endpoint.fail });
    }
  }
}
