/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion } from '../types';
import { RelationDetails, RelationContext } from './relationshipEngine';
import { evaluateAllMechanicalInteractions } from './mechanicalInteractions';

/**
 * Dynamic Kit & Mechanics Evaluator.
 * Delegates cleanly to the unified mechanicalInteractions engine (Single Source of Truth)
 * across all 17 generalized mechanical families without duplicate rule heuristics.
 */
export function evaluateAllDynamicKitRelations(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): RelationDetails[] {
  if (!champA || !champB || champA.id === champB.id) {
    return [];
  }

  const mechanicalMatches = evaluateAllMechanicalInteractions(champA, champB, context);
  return mechanicalMatches.map((m) => ({
    type: m.category === 'SYNERGY' ? 'SYNERGY' : 'COUNTER',
    category: m.category,
    intensity: m.intensity,
    description: m.description,
    advantagedChampId: m.advantagedChampId
  }));
}

/**
 * Returns the primary (highest priority) dynamic kit relation between two champions.
 */
export function evaluateDynamicKitRelation(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): RelationDetails | null {
  const all = evaluateAllDynamicKitRelations(champA, champB, context);
  return all.length > 0 ? all[0] : null;
}
