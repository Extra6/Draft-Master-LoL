/**
 * Servicio Gemini del servidor. La implementación está dividida en server/gemini/*; este archivo conserva la API pública.
 */
export { getChampRoles, getChampionRoleProfile, isChampionFlex, resolveTeamRoleAssignments, resolveTeamRoleAssignmentsWithSummary, formatCompositionForPrompt } from "../src/utils/championRoles";

export * from './gemini/core';
export * from './gemini/composition';
export * from './gemini/draftEvaluation';
export * from './gemini/scenarios';
