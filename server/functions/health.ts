/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Serverless Function: GET /api/health
 */

import type { ServerResponse } from 'node:http';
import { dispatchHealthRequest } from '../observability';
import type { HttpLikeRequest } from '../riotHttp';

export default async function handler(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  await dispatchHealthRequest(req, res);
}
