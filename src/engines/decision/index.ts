/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Competitive Draft Decision Engine — punto de entrada.
 */
export * from './types';
export {
  buildCompetitiveState,
  applyAction,
  validateDraft,
  draftKey,
  getActiveTurn,
  openRolesOf,
  resolveSideRoleConstraints,
  getSideRoleConstraintMap,
  type ResolvedRoleConstraint,
} from './draftModel';
export { SEARCH_PRESETS, DEFAULT_SEARCH_OPTIONS } from './search';
export {
  recommendDecision,
  recommendDecisionAsync,
  compareCandidates,
  analyzeCounterfactual,
  type RecommendParams,
} from './decisionEngine';
export { buildTacticalView, type TacticalView, type TacticalAlternative } from './tacticalView';
