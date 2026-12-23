# Protocolo de validación independiente, aislamiento temporal y referencia congelada

Estado: **vigente desde 2026-12-23**. Complementa `AGENTS.md`, `docs/recommender_eval.md` y `docs/logistic_recommender_spec.md`.

## 1. Referencia congelada

- Commit de referencia citado históricamente: **`3cc53c5`** (nota: en entornos sin `.git`, este hash **no** puede verificarse localmente y debe verificarse en CI antes de publicar conclusiones).
- Resultados históricos registrados (run `51346093819`, corte `2026-12-04`, 22.479 train / 9.709 test, 9.600 nivel motor):
  - Δpct: winrate de rol `+1,28 [+0,95; +1,62]`; motor completo `+0,14 [−0,17; +0,45]` (n.s.); híbrido 75/25 vs winrate `−0,04` (n.s.); `edgeShrink k=100` sobre híbrido `+0,27 [+0,18; +0,37]`.
  - Predicción de ganador del draft completo (`n=9.709`): accuracy `51,66 %`, Brier `0,24992` vs constante `0,24974`, log loss `0,69300`.
- **Importante:** ese conjunto de prueba **ya influyó en decisiones de diseño** (`k=100`, mezcla `75/25`). **No es un conjunto sellado.**

## 2. Definición operativa del conjunto sellado

> **Regla fundamental:** un conjunto cuyas métricas se revisan semanalmente para decidir cambios, umbrales o features **NO es un conjunto sellado**. Se degrada inmediatamente a *validación de desarrollo*.

| Parámetro | Definición operativa |
|---|---|
| **Parches incluidos** | Los próximos **2 parches completos nuevos** posteriores al congelamiento del candidato (no usados en ningún ajuste previo; p. ej. si el congelamiento ocurre en `26.24`, los parches sellados son `26.25` y `26.26`). |
| **Fecha de inicio** | Primer `gameEndTimestamp` del primer parche sellado posterior al timestamp de congelamiento (`>= 2026-12-22T00:00:00Z` o la fecha exacta del congelamiento registrado). |
| **Fecha de finalización** | Último `gameEndTimestamp` incluido al alcanzar la cuota objetivo de ambos parches (se cierra antes de consultar métricas). |
| **Criterios de elegibilidad** | SoloQ (`queueId === 420`), `gameDuration >= 900s`, sin `gameEndedInEarlySurrender`, exactamente 10 participantes con roles únicos válidos (`TOP/JUNGLE/MID/ADC/SUPPORT`), `timestampMs > 0` finito, campeones resueltos, `masterCount >= 6/10` (lista Diamante IV+ capturada al ingestar), sin duplicados por `matchId`. |
| **Cantidad objetivo** | Mínimo **5.000 partidas** elegibles por parche (**≥ 10.000 partidas** en total distribuidas en al menos 2 parches nuevos) para lograr IC95% estrecho en diferencias pareadas `Δpct`. |
| **Método de selección** | **100 %** de las partidas elegibles dentro de la ventana temporal `[startMs, endMs]` (sin muestreo por nombre de archivo ni selección manual). Si se acota con `--max-fast`, se ordena primero cronológicamente `(timestampMs, matchId)` y luego se aplica el límite. |
| **Identificación** | Lista ordenada lexicográficamente de `metadata.matchId` de Riot (ej. `["EUW1_...", "KR_...", "LA2_..."]`). |
| **Manifiesto inmutable** | Archivo JSON `sealed_manifest.json` con `{ manifest: { count, minTimestampMs, maxTimestampMs, patches, sha256 }, matchIds: [...] }`, donde `sha256` es el hash SHA-256 de `matchIds.join('\n')` calculado con `computeSealedManifest`. |
| **Guardia automatizada** | Pasar `--sealed-manifest <ruta>` a `scripts/eval_recommender.ts`. `assertNoSealedOverlap` bloquea **tanto** coincidencia de `sha256` **como** solapamiento parcial de **1 sola partida** durante `selectLambdaTemporalCV`, entrenamiento y ablaciones. |

### Procedimiento operativo de aislamiento

1. Antes de recolectar el set sellado, congelar el candidato (código, hiperparámetros, `featureConfig`, `lambda`, y modelo serializado si aplica) y registrar su commit.
2. Recolectar los 2 parches sellados y generar `sealed_manifest.json` **sin** ejecutar ningún script de tuning sobre ellos.
3. Guardar el manifiesto SHA-256 fuera del flujo de entrenamiento y verificarlo antes de evaluar.
4. Ejecutar **una única corrida de evaluación final** sobre el set sellado comparando los 6 sistemas y ablaciones pre-registradas.
5. **Si tras mirar los resultados se ajusta cualquier cosa**, ese conjunto deja de estar sellado y se requiere una ventana futura nueva.

### Limitación de infraestructura actual

Hoy no existe almacenamiento separado con control de acceso (permisos IAM / repositorio privado aparte) que impida técnicamente a un desarrollador abrir `.cache/ladder` en CI. Mientras tanto, la protección realista consiste en:
- `assertNoSealedOverlap` (guardia por `sha256` + `matchId` en `trainLogisticRecommender` y `selectLambdaTemporalCV`).
- Obligatoriedad de `DM_LADDER_META_FILE` cuando se usa `--holdout-dir` (falla con código 2 en lugar de recurrir a `src/data/ladderMeta.json` global).
- Disciplina de congelar y evaluar el set sellado en un `workflow_dispatch` explícito y único, distinto del cron semanal.

## 3. Auditoría de aislamiento temporal por fuente de estadísticas

| Fuente / Feature | De qué partidas se construye | Período | Etapa de uso | ¿Puede contaminarse con val/test? | Mitigación implementada |
|---|---|---|---|---|---|
| `roleWR` (logística y baseline WR) | `trainEntries` (`ts < cutMs`) | Solo entrenamiento | Entrenamiento (LOO exacto) e inferencia | **No** | `assertNoSealedOverlap`, `matchId` único exigido para LOO, orden cronológico previo a `maxFast`. |
| `supportFeature` (`role_wr_log_support`) | `trainEntries` | Solo entrenamiento | Opcional (`false` por defecto) | **No** (riesgo de sesgo por popularidad, no temporal) | Separado de `roleWR` y desactivado por defecto. |
| `laneMatchup` (logística y `wr+lane`) | `trainEntries` | Solo entrenamiento | Entrenamiento (LOO exacto) e inferencia | **No** | Solo lee rivales **visibles** en `draft`; LOO exacto descuenta la partida en entrenamiento. |
| `allySynergy` (logística y `wr+lane+syn`) | `trainEntries` | Solo entrenamiento | Entrenamiento (LOO exacto) e inferencia | **No** | Solo lee aliados **visibles** en los 4 pares canónicos; LOO exacto. |
| `crossEnemy` (opcional, OFF) | `trainEntries` | Solo entrenamiento | Opcional en logística | **No** | LOO exacto; apagada por defecto. |
| `compFeatures` (`CanonicalChampionIR`) | Metadatos estáticos de habilidades/atributos de campeones | Estático (sin resultados de partidas) | Logística | **No** (verificado: 0 imports de `ladderMeta`/`ladderRelations`/`proMeta` en `src/engines/canonical/` y `src/research/attributeFeatures.ts`) | Riesgo residual menor si un parche futuro reworkea un campeón y se evalúan parches viejos con IR actual. |
| `bySupport` (`computeMatchSupport`) | `holdoutDir/ladderRelations.json` | Solo entrenamiento cuando existe | Solo corte de reporte (`bySupport`), nunca en rankers | **Antes sí (fallback silencioso a global)** → **Corregido** | Con `--holdout-dir`, si falta `holdoutDir/ladderRelations.json`, llama `setLadderRelationsForTest(null, null)` y desactiva `bySupport` explícitamente. |
| Motor determinista (`engineRanker`) y `hybrid75` | `DM_LADDER_META_FILE` (`holdoutDir/ladderMeta.json`) + `proMeta.json` estático | Solo entrenamiento si se define env var | Evaluación de motor e híbridos | **Antes sí (fallback a `src/data/ladderMeta.json` si faltaba env var)** → **Mitigado** | `eval_recommender.ts` exige `DM_LADDER_META_FILE` bajo `--holdout-dir` (falla con exit 2 salvo `--allow-global-meta`). **Riesgo residual:** `proMeta.json` es estático y podría solaparse temporalmente si no se filtra. |
| Contracción y priors (`p0`, `K`) | `p0` de `trainEntries`; `K` fijos pre-registrados (`40/30/30/60`) | Solo entrenamiento / fijos | Entrenamiento e inferencia | **No** | Sin ajuste con el set de test. |
| Selección de `λ` (`selectLambdaTemporalCV`) | Split cronológico interno dentro de `trainEntries` (75/25) | Solo entrenamiento | Previo al ajuste final | **No** | Propaga `sealedManifestGuard` y `sealedMatchIds` al CV interno. |

## 4. Reglas del modelo aprendido (experimental)

- Permanece **desactivado por defecto** (`--experimental-logistic`) y no reemplaza al motor de producción sin aprobación explícita.
- Las probabilidades predichas son **asociacionales**, no efectos causales de cambiar el pick.
- Las métricas de **ranking** (`Δpct` con IC95%, `Top-1/3/5/10`, y `topKWinRate` marcado como correlación) se reportan **siempre separadas** de las métricas **probabilísticas** (`Brier`, `Log Loss`, `ECE`, tabla de calibración).

## 5. Exportador por partida

`scripts/eval_recommender.ts --export-picks <archivo.jsonl>` usa escritura síncrona atómica (`openSync/writeSync/closeSync` en `try/finally`) y guarda por cada pick y sistema: `ranker`, `scope`, `matchId`, `patch`, `timestampMs`, `side`, `role`, `actualChampionId`, `visiblePicks`, `bans`, `visibleBlue`, `visibleRed`, `blueBans`, `redBans`, `inRanked`, `revealK`, `pickOrderMode`, `rank`, `poolSize`, `percentile`, `top5` y `won`. No altera ninguna métrica.

## 6. Pendiente

- Ejecutar evaluación real en CI con `.cache/ladder` y `--experimental-logistic` (solo tras verificar aislamiento de `holdoutDir`).
- Captura de *snapshots* de rango individual de `league-v4` al momento de ingesta (hoy solo se guarda pertenencia a Diamante IV+).
- Logs reales de orden de draft (`pickOrder`) para reemplazar `pickOrderMode: 'simulated'`.
