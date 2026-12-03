/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Serverless Function: POST /api/client-errors
 */

import type { ServerResponse } from 'node:http';
import { dispatchClientErrorRequest } from '../observability';
import type { HttpLikeRequest } from '../riotHttp';

export default async function handler(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  await dispatchClientErrorRequest(req, res);
}
