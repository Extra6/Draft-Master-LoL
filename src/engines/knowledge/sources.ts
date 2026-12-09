/**
 * Registro de fuentes del pipeline de conocimiento:
 * fuentes originales → extracción → normalización → propiedades → inferencia → validación → inteligencia competitiva.
 */
export interface KnowledgeSourceInfo {
  id: 'DATA_DRAGON' | 'COMMUNITY_DRAGON' | 'PERFIL_MECANICO' | 'ENRIQUECIMIENTO_MANUAL';
  version: string;
  status: 'INTEGRADA' | 'NO_DISPONIBLE';
  note: string;
}

export const KNOWLEDGE_SOURCES: KnowledgeSourceInfo[] = [
  { id: 'DATA_DRAGON', version: '16.24.1', status: 'INTEGRADA', note: 'public/data/en_US/champion/*.json → src/data/ddragonAbilityFacts.json (scripts/build_ddragon_knowledge.ts). Originales sin modificar.' },
  { id: 'PERFIL_MECANICO', version: 'local', status: 'INTEGRADA', note: 'abilityProfilesData.ts: estados aplicados/reaccionados; se contrasta contra Data Dragon (ddragonDiscrepancies.json).' },
  { id: 'ENRIQUECIMIENTO_MANUAL', version: '16.23.1', status: 'INTEGRADA', note: 'Geometría/dirección por habilidad (CURATED en abilityModels.ts), marcada NO_VERIFICADO.' },
  { id: 'COMMUNITY_DRAGON', version: 'n/a', status: 'NO_DISPONIBLE', note: 'No se pudo acceder a raw.communitydragon.org desde el entorno de desarrollo (proxy 403). Sin datos extraídos: ninguna propiedad se atribuye a esta fuente.' },
];
