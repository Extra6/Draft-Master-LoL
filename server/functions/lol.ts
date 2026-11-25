/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Function: /api/lol/* (proxy de Data Dragon, solo GET).
 */

import type { ServerResponse } from 'node:http';
import { dispatchLolRequest } from '../lolHttp';
import { HttpLikeRequest } from '../riotHttp';

export default async function handler(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  await dispatchLolRequest(req, res);
}
