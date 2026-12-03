/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Serverless Function: GET /api/capabilities
 * Expone capacidades del entorno sin filtrar secretos.
 */

import { handleApiCors } from '../httpSecurity';
import {
  getCapabilitiesPayload,
  getSharedRiotService,
  HttpLikeRequest,
  sendJson,
} from '../riotHttp';
import type { ServerResponse } from 'node:http';

export default function handler(req: HttpLikeRequest, res: ServerResponse): void {
  if (handleApiCors(req, res)) return;
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
    return;
  }
  sendJson(res, 200, getCapabilitiesPayload(getSharedRiotService()));
}
