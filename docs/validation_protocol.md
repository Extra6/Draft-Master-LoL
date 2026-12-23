# Protocolo definitivo de validación, comparabilidad y aislamiento temporal

Estado: **vigente desde 2026-12-23**. Complementa `AGENTS.md`, `docs/recommender_eval.md` y `docs/logistic_recommender_spec.md`.

## 1. Referencia congelada

- Commit de referencia citado históricamente: **`3cc53c5`** (nota: en entornos sin `.git`, este hash **no** puede verificarse localmente y debe comprobarse en CI antes de publicar conclusiones).
- Resultados históricos registrados (run `51346093819`, corte `2026-12-04`, 22.479 train / 9.709 test, 9.600 nivel motor):
  - Δpct: winrate de rol `+1,28 [+0,95; +1,62]`; motor completo `+0,14 [−0,17; +0,45]` (n.s.); híbrido 75/25 vs winrate `−0,04` (n.s.); `edgeShrink k=100` sobre híbrido `+0,27 [+0,18; +0,37]`.
  - Predicción de ganador del draft completo (`n=9.709`): accuracy `51,66 %`, Brier `0,24992` vs constante `0,24974`, log loss `0,69300`.
- **Importante:** ese conjunto ya influyó en decisiones de diseño (`k=100`, mezcla `75/25`). **No es un conjunto sellado.**

## 2. Comparabilidad estricta: cohorte común y manifiesto SHA-256

Problema resuelto: previamente, los baselines simples (`winrate`, `wr+lane`, `wr+lane+syn`, `logistic_L2`) se evaluaban sobre `testCount` (`maxFast`), mientras que `engine` y `hybrid 75%` se evaluaban sobre `engineTestCount` (`max × shards`). Además, con `filterViablePool: true`, un pick oculto off-meta se inyectaba individualmente en `availableCandidates`.

Política definitiva implementada en `src/research/recommenderEval.ts` (`evaluateCommonCohort`):
1. **Observaciones congeladas compartidas:** se construyen una sola vez para `engineEntries` con:
   - `filterViablePool: false` (los 173 campeones menos picks visibles y bans).
   - `strictNoHiddenPoolInjection: true` (cero inyección del pick oculto en el pool).
   - `availableCandidates` copiado defensivamente para cada sistema (ningún ranker puede mutar el pool de otro).
2. **Intersección explícita:** si algún sistema lanza una excepción o devuelve un valor inválido en una observación, esa observación se registra en `dropped` (`key`, `matchId`, `side`, `role`, `failedSystem`, `reason`) y se excluye de **todos** los sistemas. Nunca se elimina en silencio para uno solo. Al fusionar shards (`scripts/merge_eval_shards.ts`), `dropped[]` se preserva íntegro adjuntando `shardIndex` y se aborta (exit `2`) si `dropped.length !== droppedObservationCount`.
3. **Manifiesto común (`EvaluationManifest`) y fusión entre shards:**
   - En cada shard individual, registra `conditions`, `matchIds` ordenados, `matchIdsSha256`, `observationCount`, `droppedObservationCount` y `observationsSha256` (sobre hash individual de `key`, pick oculto, lado, rol, estado visible, bans y hash de candidatos elegibles).
   - Al fusionar shards (`merge_eval_shards.ts`), se validan de forma fail-fast (exit `2`): `supportSource`, `trainManifest.sha256`, `ladderMeta.envOverride`, `ladderMeta.allowGlobalMeta`, `ladderMeta.sha256`, `ladderRelations.sha256`, `proMeta.disabled`, `evalConfig`, `testCount`, `commonCohort.manifest.conditions`, `commonCohort.systemNames` y ausencia total de `matchIds` repetidos.
   - En el JSON fusionado, el campo agregado se denomina honestamente **`shardObservationManifestsSha256`** (SHA-256 sobre los hashes `observationsSha256` de cada shard ordenados por `shard.index`). **No** se reutiliza el nombre `observationsSha256` porque los shards no exportan hashes por observación y ese hash depende del particionado.
4. **Verificador de comparabilidad (`assertComparableManifests`):** lanza error explícito si dos manifiestos difieren en condiciones, Match IDs, cantidad de observaciones, estados visibles, pools de candidatos, roles o lados.
5. **Comparación pareada unificada y fusión ponderada exacta (A2 / M3):** todos los pares `A − B` entre los 5 sistemas (o 6 con `--experimental-logistic`) se calculan sobre exactamente la misma intersección común con `pairedDiffCI95`. Al fusionar shards, `byRole`, `byPatch`, `bySupport` y `avgLatencyMs` se combinan entre **todos** los shards ponderando por sus denominadores reales (`picks`, `poolPairedDiffCI`), nunca copiando el shard 0 ni promediando sin peso. `winnerMeanPct` y `loserMeanPct` se ponderan por `winnerPicks` / `loserPicks` exactos; si un shard legado carece de esos conteos y existieron descartes parciales, el resultado se marca `NaN` (no se aproxima con `matches`).
6. **Nota transparente sobre el prescreen del motor:** el motor de producción (`getBuilderRecommendationsDeterministic`) mantiene su comportamiento interno (`maxPickRecs=26`, `prescreenSize=26`). Los candidatos fuera del top 26 quedan en la cola no rankeada sobre el **mismo** `available.length`, con percentil medio insesgado. En paralelo, el reporte conserva `fullPoolRanker` (`prescreenSize=173`) para distinguir efecto de recorte vs efecto de scoring.
7. **Coexistencia con bloques legados (M2):** `commonCohort` es la **única fuente principal comparativa**. Los bloques `reports[]`, `partialSweep`, `temporalSummary` y el nivel rápido (`testCount`) se conservan únicamente como diagnóstico separado / legado (etiquetados explícitamente en la salida) con sus propios denominadores y pools; **nunca** deben mezclarse ni compararse directamente contra `commonCohort`.

## 3. Auditoría de `proMeta.json` (prioridades profesionales)

Hechos verificados en el repositorio:
- **Origen:** `scripts/build_pro_meta.ts` procesa CSV locales de Oracle's Elixir (competitivo profesional, **no SoloQ**) → `src/data/proMeta.json`.
- **Volumen y ventana:** `30.198` partidas (`weightedGames: 4.677,78`), `69` parches, años `2024–2026`, `dateRange: ["2024-01-01", "2026-11-21"]`, decaimiento exponencial `halfLifeDays: 120`, `refDate: "2026-11-21"`.
- **Solapamiento temporal real detectado:** `src/data/ladderMeta.json` cubre `["2026-11-10", "2026-12-21"]` (`26.22`: 5.149, `26.23`: 38.250, `26.24`: 40.488). Existe un solapamiento de **11 días (`2026-11-10 → 2026-11-21`)** con el parche `26.22`.
  - Para evaluaciones históricas que incluyan partidas `<= 2026-11-21`, `proMeta.json` puede introducir **leakage temporal** desde partidas profesionales futuras respecto del draft evaluado.
  - Para el conjunto sellado futuro (`>= 2026-12-22`, parches `26.25+`), no es futuro en calendario, pero sigue siendo una señal externa que los baselines y la logística no reciben.
- **Sistemas que lo consumen:** `src/utils/proMeta.ts` es importado por `autonomousDraftEngine.ts` (vía `proPriority`), `decisionEngine.ts`, `evaluator.ts`, `evaluatorFlex.ts`, `candidates.ts`, `rivalModel.ts`, `explain.ts`, `banEvaluationEngine.ts`, `laneValueEngine.ts`, `dynamicRoleResolver.ts`, `championRoles.ts`, `contextualLaneProfile.ts` y `statisticalEvidenceEngine.ts` (único que tenía `disableProPrior`). No lo usan `winrate`, `wr+lane`, `wr+lane+syn` ni `logistic_L2`.
- **Mitigación segura implementada (sin alterar producción):**
  - Interruptor opt-in `DM_DISABLE_PRO_META=1` en `src/utils/proMeta.ts` (apagado por defecto; `eval_recommender.ts --disable-pro-meta` y `recommender-eval.yml` lo fijan en `env:` del job `evaluate` **antes** de iniciar Node). `proFirstRotationBaseline()` devuelve `0.5` sin envenenar caché cuando está desactivado, y `getProBlueWinRate()` respeta el mismo interruptor.
  - `eval_recommender.ts` audita automáticamente `minTestTs <= proMeta.dateRange[1]` y emite `AVISO DE SOLAPAMIENTO PRO-META` + `metadataAudit.proMeta.temporalOverlapWithTest`.
  - `merge_eval_shards.ts` prohíbe fusionar shards que mezclen `proMeta` habilitado y deshabilitado.
- **Diseño futuro recomendado:** versionar `proMeta_<patch>.json` generado únicamente con partidas profesionales estrictamente anteriores al corte temporal de cada experimento.

## 4. Auditoría de atributos históricos (`CanonicalChampionIR`)

Hechos verificados en el repositorio:
- **`src/data/ddragonAbilityFacts.json`:** snapshot único estático **`16.24.1`** (`173` campeones, `en_US`).
- **`CAPABILITY_REGISTRY` (`src/utils/championCapabilitiesData/`):** flags manuales estáticos etiquetados **`16.19.1`** en `src/engines/canonical/compiler.ts` y `boardCompiler.ts`.
- **`TARGET_PATCH` (`src/engines/evidence/empiricalPolicy.ts`):** constante **`26.23`**.
- **Discrepancias registradas (`src/data/ddragonDiscrepancies.json`, `16.24.1`):** `131` en total (`DIFERENCIA_DE_ALCANCE: 52`, `EFECTO_IMPLICITO_O_CONDICIONAL: 53`, `REQUIERE_VERIFICACION: 14`, `TOOLTIP_INCOMPLETO: 12`).
- **Cambios de parche registrados (`src/data/patchChanges.json`):** rastrea `38` campeones modificados en `26.19–26.24` (`26.19: 9`, `26.20: 5`, `26.21: 12`, `26.22: 5`, `26.23: 4`, `26.24: 9`), pero **solo lista en qué parche cambió cada campeón**: no almacena kits, habilidades ni estadísticas anteriores al cambio.
- **Contaminación / desfase actual:** hoy **sí** existe desfase de versión (`CAPABILITY_REGISTRY 16.19.1` vs `TARGET_PATCH 26.23` vs `Data Dragon 16.24.1`) y se usa ese único snapshot para evaluar cualquier partida histórica, sin importar `entry.patch`.
- **Qué sistemas están expuestos:** el motor determinista (`engine`), `hybrid 75%`, y la regresión logística **cuando `compFeatures: true`** (que es el valor por defecto en `DEFAULT_LOGISTIC_FEATURE_CONFIG`). Los baselines `winrate`, `wr+lane` y `wr+lane+syn` no dependen de `CanonicalChampionIR`.
- **Solución propuesta (no inventar kits históricos):**
  1. Para experimentos históricos, incluir en la ablación la variante `compFeatures: false` (evaluación puramente empírica).
  2. Para evaluaciones futuras, archivar `ddragonAbilityFacts_<patch>.json` y `capabilityRegistry_<patch>.json` al cierre de cada parche junto con su SHA-256 en `metadataAudit`.
  3. Usar `patchChanges.json` para etiquetar como `patchDrift` los picks de campeones modificados entre `entry.patch` y `DATA_DRAGON_VERSION`.

## 5. Definición operativa del conjunto sellado

> **Regla fundamental:** un conjunto cuyas métricas se revisan semanalmente para decidir cambios **NO es un conjunto sellado**.

| Parámetro | Definición operativa |
|---|---|
| **Parches incluidos** | Los próximos **2 parches completos nuevos** posteriores al congelamiento (ej. `26.25` y `26.26`). |
| **Fecha de inicio / fin** | Primer `gameEndTimestamp` del primer parche sellado hasta el último incluido al cumplir la cuota (cerrado antes de consultar métricas). |
| **Criterios de elegibilidad** | SoloQ (`queueId === 420`), `gameDuration >= 900s`, sin early surrender, 10 roles únicos válidos, `timestampMs > 0` finito, campeones resueltos, `masterCount >= 6/10`, sin `matchId` duplicados. |
| **Cantidad objetivo** | Mínimo **5.000 partidas/parche** (**≥ 10.000 total**). |
| **Selección** | **100 %** de partidas elegibles en orden cronológico `(timestampMs, matchId)`. |
| **Manifiesto inmutable** | `sealed_manifest.json` con `{ manifest: { count, minTimestampMs, maxTimestampMs, patches, sha256 }, matchIds: [...] }`. |
| **Guardia automatizada** | `--sealed-manifest <ruta>` + `assertNoSealedOverlap`: rechaza tanto SHA-256 idéntico como solapamiento de **1 sola partida** en CV, entrenamiento y ablaciones. |

Limitación de infraestructura actual: sin almacenamiento separado con IAM dedicado, la protección se apoya en `assertNoSealedOverlap`, validación fail-fast bajo `--holdout-dir` (exit `2` si `DM_LADDER_META_FILE` falta, no existe físicamente, tiene JSON corrupto o carece de `meta` / `champions` no vacío, además de prohibir fallback silencioso a `ladderMeta.json` global en `loadRawBundledOrOverrideLadderData`), validación de `holdoutDir/ladderRelations.json` cuando existe (o desactivación explícita de `bySupport` si falta), registro de `ladderMeta.sha256` y `ladderRelations.sha256`, y disciplina de ejecución única separada del cron semanal.

## 6. Protocolo definitivo de métricas e integridad

- **Ranking — métrica principal (decisión de pick):** `Δpct (W − L)` con IC95% pareado por partida y diferencias pareadas `A − B` con IC95% sobre la **cohorte común** (`commonCohort`).
- **Hit-rate complementario (`topKRate`, bloque `[A]`):** `top1Rate`, `top3Rate`, `top5Rate` y `top10Rate` miden la **frecuencia con que el pick real aparece entre las primeras K recomendaciones**. **Nunca** debe etiquetarse ni interpretarse como "Top-K winrate".
- **Resultado condicional (`topKWinRate`, bloque `[B]`):** winrate de los equipos cuyo pick real cayó en el top K. Es una correlación condicional y **NO es accuracy convencional**.
- **Predicción probabilística (separada del ranking):** `Brier Score` (vs constante $p_0$), `Log Loss` (vs $p_0$), `ECE` (10 bins) y tabla de calibración.
- **Integridad registrada en `metadataAudit`:** `trainManifest`, `testManifest`, `evalConfig`, `commonEvalManifest` (`matchIdsSha256`, `observationsSha256` en shard / `shardObservationManifestsSha256` en fusionado, `conditions`), `sealedManifest`, versiones de `proMeta`, `ladderMeta` (incluyendo `sha256`, `envOverride`, `allowGlobalMeta`), `ladderRelations` (`supportSource`, `enabled`, `sha256` calculado sobre los bytes exactos de `holdoutDir/ladderRelations.json` o `null`/`enabled: false` cuando falta o está desactivado), `ddragonAbilityFacts`, `capabilityRegistry`, `empiricalTargetPatch` y `patchChanges`.

## 7. Orden de ejecución en CI (`.github/workflows/recommender-eval.yml`)

### Primera ejecución (línea base e integridad)
- Parámetros por defecto en el workflow: `experimental_logistic: false`, `disable_pro_meta: true`, `max: 800`, `shards: 12`, `max_fast: 20000`.
- El job previo `prepare_holdout` restaura la caché `ladder-*`, fija su `cache-matched-key` exacto, ejecuta `scripts/reprocess_ladder_cache.ts --train-frac 0.7 --out-dir .cache/holdout` **una sola vez**, genera `.cache/holdout/holdout_manifest.json` (`scripts/holdout_manifest.ts write`, con SHA-256 de bytes de los 3 archivos del holdout **y** de todos los archivos de `.cache/ladder`, `.cache/master` y `src/data/patchChanges.json` en `sourceData`) y sube el artefacto `recommender-holdout-<run_id>` (retención 90 días).
- Los 12 shards restauran **únicamente** la clave exacta `needs.prepare_holdout.outputs.cache_matched_key` (sin `restore-keys` y con `fail-on-cache-miss: true`), descargan el artefacto compartido y ejecutan `holdout_manifest.ts verify --require-source-data --expected-cache-key ...` recomputando los hashes de bytes de `.cache/ladder`, `.cache/master` y `patchChanges.json` **antes** de evaluar una sola partida.
- Verificar en el artefacto fusionado (`eval_rec_merged.json`):
  1. `supportSource` aislado (no global) y `metadataAudit.ladderRelations.sha256` coincidente entre shards.
  2. `metadataAudit.ladderMeta.envOverride` apunta a `.cache/holdout/ladderMeta.json` (`allowGlobalMeta: false`) y `metadataAudit.ladderMeta.sha256` coincide entre shards.
  3. `metadataAudit.holdoutArtifact` (`artifactName`, `workflowRunId`, `manifestSha256`) y `metadataAudit.holdoutArtifact.sourceData` (`cacheKey`, `digestSha256`, `ladderSha256`, `masterSha256`, `patchChangesSha256`) coinciden entre shards.
  4. `metadataAudit.proMeta.temporalOverlapWithTest === false` (o `disabled: true`).
  5. `commonCohort.manifest.droppedObservationCount === commonCohort.dropped.length` (idealmente `0`, o cada descarte auditado con su `shardIndex` y motivo).
  6. Shards sin solapamiento de `matchIds` y con `trainManifest.sha256`, `evalConfig`, `testCount` y `commonCohort.manifest.conditions` idénticos (validado automáticamente por `merge_eval_shards.ts`).
- **Compuerta:** si falla cualquiera de estos controles, **NO** ejecutar la segunda etapa.

### Segunda ejecución (modelo experimental y ablaciones)
- Parámetros: `experimental_logistic: true` (mismo `disable_pro_meta` que en la primera ejecución para comparabilidad).
- Revisa:
  - `commonCohort` (los **6 sistemas** sobre exactamente las mismas observaciones + todos los pares `A − B` con IC95%).
  - `experimentalLogistic.probabilistic` (cohorte común) separado de `experimentalLogistic.probabilisticFast` (nivel rápido).
  - Ablaciones sobre cohorte común, incluyendo `solo roleWR`, `roleWR + support` y variante sin `compFeatures`.
- El conjunto sellado permanece inaccesible para ajustes de hiperparámetros o features.
