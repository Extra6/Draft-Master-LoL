/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Capa HTTP compartida de `/api/gemini/*` (Express y Vercel). GEMINI_API_KEY solo se lee en `geminiService` (servidor).
 * Un fallo del backend se devuelve como error real; el cliente decide su degradación al motor determinista.
 */

import type { ServerResponse } from 'node:http';
import * as geminiService from './geminiService';
import { handleApiCors, redactSensitiveText } from './httpSecurity';
import { HttpLikeRequest, readJsonBody, sendJson } from './riotHttp';
import { RiotApiError } from './riotService';

type Handler = (body: any) => Promise<unknown> | unknown;

class GeminiBadRequest extends Error {}

const VALID_ROLES = new Set(['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']);
const VALID_SIDES = new Set(['BLUE', 'RED']);
const MAX_CHAMP_LIST = 250;

function assertObject(val: unknown, name: string): Record<string, unknown> {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    throw new GeminiBadRequest(`${name} must be a valid object.`);
  }
  return val as Record<string, unknown>;
}

function assertOptionalArray(val: unknown, name: string, maxLen: number): void {
  if (val === undefined) return;
  if (!Array.isArray(val)) {
    throw new GeminiBadRequest(`${name} must be an array.`);
  }
  if (val.length > maxLen) {
    throw new GeminiBadRequest(`${name} exceeds maximum length of ${maxLen}.`);
  }
}

function assertChampName(val: unknown, name: string): string {
  if (typeof val !== 'string' || !val.trim() || val.trim().length > 64) {
    throw new GeminiBadRequest(`${name} must be a valid champion identifier.`);
  }
  return val.trim();
}

export const GEMINI_ENDPOINTS: Record<string, { fail: string; run: Handler }> = {
  analyzeComposition: {
    fail: 'Failed to analyze composition',
    run: (b) => {
      if (b.state !== undefined && b.state !== null && (typeof b.state !== 'object' || Array.isArray(b.state))) {
        throw new GeminiBadRequest('state must be an object.');
      }
      return geminiService.analyzeComposition(b.state, b.scenario);
    },
  },
  simulateAiTurn: {
    fail: 'Failed to simulate AI turn',
    run: (b) => {
      assertObject(b.state, 'state');
      assertOptionalArray(b.allChampions, 'allChampions', MAX_CHAMP_LIST);
      return geminiService.simulateAiTurn(b.state, b.allChampions, b.scenario, b.settings, b.teamPrep);
    },
  },
  evaluateBan: {
    fail: 'Failed to evaluate ban',
    run: (b) => {
      assertObject(b.state, 'state');
      const bannedChamp = assertChampName(b.bannedChamp, 'bannedChamp');
      assertOptionalArray(b.allChampions, 'allChampions', MAX_CHAMP_LIST);
      return geminiService.evaluateBan(b.state, bannedChamp, b.allChampions);
    },
  },
  getBuilderRecommendations: {
    fail: 'Failed to get recommendations',
    run: (b) => {
      assertObject(b.state, 'state');
      if (b.targetSlot !== 'BAN' && (typeof b.targetSlot !== 'string' || !VALID_ROLES.has(b.targetSlot))) {
        throw new GeminiBadRequest('Invalid targetSlot.');
      }
      if (b.targetSide !== undefined && (typeof b.targetSide !== 'string' || !VALID_SIDES.has(b.targetSide))) {
        throw new GeminiBadRequest('Invalid targetSide.');
      }
      if (b.scenarioContext?.goal !== undefined && (typeof b.scenarioContext.goal !== 'string' || b.scenarioContext.goal.length > 500)) {
        throw new GeminiBadRequest('scenarioContext.goal exceeds maximum length.');
      }
      assertOptionalArray(b.allChampions, 'allChampions', MAX_CHAMP_LIST);
      return geminiService.getBuilderRecommendations(b.state, b.targetSlot, b.allChampions, b.settings, b.targetSide, b.scenarioContext);
    },
  },
  evaluateDraft: {
    fail: 'Failed to evaluate draft pick',
    run: (b) => {
      if (typeof b.goal === 'string' && b.goal.length > 500) {
        throw new GeminiBadRequest('Goal exceeds maximum allowed length of 500 characters.');
      }
      assertObject(b.state, 'state');
      const selectedChamp = assertChampName(b.selectedChamp, 'selectedChamp');
      if (typeof b.role !== 'string' || !VALID_ROLES.has(b.role)) {
        throw new GeminiBadRequest('Invalid role.');
      }
      if (b.goal !== undefined && typeof b.goal !== 'string') {
        throw new GeminiBadRequest('goal must be a string.');
      }
      assertOptionalArray(b.allChampions, 'allChampions', MAX_CHAMP_LIST);
      return geminiService.evaluateDraft(b.state, selectedChamp, b.role, b.goal ?? '', b.allChampions, b.settings);
    },
  },
  generateScenario: {
    fail: 'Failed to generate scenario',
    run: (b) => {
      assertOptionalArray(b.allChampions, 'allChampions', MAX_CHAMP_LIST);
      if (b.playerSide !== undefined && b.playerSide !== 'RANDOM' && !VALID_SIDES.has(b.playerSide)) {
        throw new GeminiBadRequest('Invalid playerSide.');
      }
      if (b.decisionType !== undefined && !['PICK', 'BAN', 'RANDOM'].includes(b.decisionType)) {
        throw new GeminiBadRequest('Invalid decisionType.');
      }
      if (b.phase !== undefined && !['EARLY', 'MID', 'LATE', 'RANDOM'].includes(b.phase)) {
        throw new GeminiBadRequest('Invalid phase.');
      }
      return geminiService.generateScenario(b.allChampions, b.playerSide, b.decisionType, b.phase);
    },
  },
  handleDebate: {
    fail: 'Failed to handle strategic debate',
    run: (b) => {
      if (typeof b.userDefense === 'string' && b.userDefense.length > 300) {
        throw new GeminiBadRequest('User defense exceeds maximum allowed length of 300 characters.');
      }
      assertObject(b.state, 'state');
      const selectedChamp = assertChampName(b.selectedChamp, 'selectedChamp');
      if (typeof b.userDefense !== 'string' || !b.userDefense.trim()) {
        throw new GeminiBadRequest('userDefense must be a non-empty string.');
      }
      assertObject(b.originalEvaluation, 'originalEvaluation');
      return geminiService.handleDebate(b.state, selectedChamp, b.userDefense, b.originalEvaluation);
    },
  },
  generateDraftLearningSummary: {
    fail: 'Failed to generate draft learning summary',
    run: (b) => {
      assertOptionalArray(b.history, 'history', 60);
      assertObject(b.finalDraftState, 'finalDraftState');
      assertOptionalArray(b.allChampions, 'allChampions', MAX_CHAMP_LIST);
      return geminiService.generateDraftLearningSummary(b.history || [], b.finalDraftState, b.allChampions);
    },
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
  if (handleApiCors(req, res)) return;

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
      sendJson(res, 400, { code: 'GEMINI_INVALID_INPUT', error: err.message });
    } else if (err instanceof RiotApiError && (err.status === 400 || err.status === 413)) {
      sendJson(res, err.status, { code: err.code, error: err.message });
    } else {
      const msg = err instanceof Error ? redactSensitiveText(err.message) : 'unknown';
      console.error(`Error in /api/gemini/${name}: ${msg}`);
      sendJson(res, 500, { code: 'GEMINI_INTERNAL_ERROR', error: endpoint.fail });
    }
  }
}
