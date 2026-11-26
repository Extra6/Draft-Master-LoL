/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Serverless Function: /api/workspace/* y /api/user/*
 * Persistencia en PostgreSQL estrictamente aislada por owner_user_id.
 */

import type { ServerResponse } from 'node:http';
import type { HttpLikeRequest } from '../server/riotHttp';
import { dispatchWorkspaceRequest } from '../server/workspace/http';

export default async function handler(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  await dispatchWorkspaceRequest(req, res);
}
