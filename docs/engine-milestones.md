# Registro de milestones del motor

Una fila por cada comparación `engine-compare` (regla en `AGENTS.md`). Cómo usarlo:

1. Actions → «Comparar dos versiones del motor» → indicar `base` (SHA completo del commit de referencia), `tipo` (`refactor` o `estrategico`) y `milestone`.
2. Copiar la «Fila para docs/engine-milestones.md» del final del log (también queda en el artefacto `engine-compare-resultado`) y pegarla abajo.
3. La muestra dice si es **desarrollo** o **holdout**. El holdout no se usa para ajustar el motor ni se reutiliza en cada iteración: una mejora solo es predictiva si se reproduce ahí.

Precisión, Brier y log loss se calculan sobre la misma muestra (partidas en común donde ambos motores predicen y tienen probabilidad), diferencias pareadas ± IC95%. Brier y log loss: menor es mejor. La probabilidad es la que muestra el producto (`winProbability.ts`).

| Fecha | Milestone | Commit base | Commit nuevo | Tipo | Muestra | Accuracy (viejo → nuevo, dif ± IC95) | Brier | Log loss | Veredicto |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12 | Refactor de Gemini (c1f0892/506d763) | — | — | refactor | desarrollo, n=9709 | dif +0,01 ± 0,07 pts | — (aún no se medía) | — (aún no se medía) | Neutral; golden regenerado |
| 2026-12-20 | M6 mechanicalInteractions (migración a IR canónica) | e3a7970 | 3530d31 | refactor | desarrollo, n=9129 (9709 en común, 580 empates excluidos), parches 16.23/16.24 | 51.63% → 51.66% (+0.03 ± 0.10) | 0.24993 → 0.24992 (-0.00000 ± 0.00004) | 0.69300 → 0.69300 (-0.00001 ± 0.00008) | OK: sin regresión ni mejora significativa; ECE 1.75% → 1.79%; cambió el ganador predicho en 21 partidas (0.23%) |
| pendiente | Opción opt-in `noDoubleCount` (off por defecto) | pendiente de medir | pendiente de medir | estrategico | desarrollo + holdout CI (`engine-compare`, n=9709) y `eval_recommender` (n=800, sin fuga temporal) | eval_recommender n=800 (run 50918995270): Δpct +0,73 [−0,36, +1,82] vs motor +0,76 [−0,34, +1,85]: sin efecto medible; engine-compare pendiente | pendiente de medir (Brier) | pendiente de medir (log loss) | pendiente de medir (no activada por defecto) |
| pendiente | Opción opt-in `smoothComposition` (off por defecto) | pendiente de medir | pendiente de medir | estrategico | desarrollo + holdout CI (`engine-compare`, n=9709) y `eval_recommender` (n=800, sin fuga temporal) | eval_recommender n=800 (run 50918995270): Δpct +0,75 [−0,34, +1,85] vs motor +0,76 [−0,34, +1,85]: sin efecto medible; engine-compare pendiente | pendiente de medir (Brier) | pendiente de medir (log loss) | pendiente de medir (no activada por defecto) |
| pendiente | Opción opt-in `winProbShrink` (off por defecto, `shrink=0`) y UI `showWinProbRange` (off por defecto) | pendiente de medir | pendiente de medir | estrategico | desarrollo + holdout CI (`engine-compare`, n=9709) | pendiente de medir (accuracy ± IC95%, invariante con shrink) | pendiente de medir (Brier) | pendiente de medir (log loss y ECE) | pendiente de medir (no activada por defecto) |
| pendiente | Opción opt-in `lowSampleRunes` (off por defecto en API; activa en `OverlayBuild` solo con badge `MUESTRA BAJA`) | pendiente de medir | pendiente de medir | estrategico | roles secundarios con `n_ks < 25` (`n≥8 && share≥30%`) | pendiente de medir (cobertura verificada; efecto en winrate no medido) | pendiente de medir (no aplica a winProb) | pendiente de medir (no aplica) | pendiente de medir (cobertura 90 pares rescatados con aviso explícito) |
| pendiente | Opción opt-in `ladderDamageOverride` en `extractCanonicalBasis` (off por defecto) | pendiente de medir | pendiente de medir | estrategico | 10 pares con discrepancia daño `canonicalIR` vs `ladderBuilds` | pendiente de medir (no cambia puntajes) | pendiente de medir | pendiente de medir | pendiente de medir (no activada por defecto) |
| pendiente | Opción opt-in `strictAoeInitiation` en `scenarioContext` (off por defecto, T2) | pendiente de medir | pendiente de medir | estrategico | CI (`engine-compare`, n=9709) y `eval_recommender` (n=800) | pendiente de medir (solo quita bonus de iniciación AoE a R sin CC duro) | pendiente de medir | pendiente de medir | pendiente de medir (no activada por defecto) |
| pendiente | Opción opt-in `useLadderDamageLabel` + `ladderDamageLabels` (off por defecto, T2) | pendiente de medir | pendiente de medir | estrategico | 10 pares con discrepancia daño `canonicalIR` vs `ladderBuilds` (cliente/overlay) | pendiente de medir (no cambia puntajes ni infla `api/*.js`) | pendiente de medir | pendiente de medir | pendiente de medir (no activada por defecto) |
| pendiente | Opción opt-in `flexRolesFromLadder` (+ `flexRolesIncludeSecondary`, off por defecto, T3) | pendiente de medir | pendiente de medir | estrategico | CI (`engine-compare`, n=9709) + `eval_recommender` (n=800) | pendiente de medir (41 `JUGADA_REAL` / +28 `FLEX_SECUNDARIO`) | pendiente de medir | pendiente de medir | pendiente de medir (no activada por defecto) |

## Notas

- **M6 (2026-12-20):** `engine-compare` real (run 50664074723, caché de 9709 partidas) → refactor sin regresión estadística. Las filas previas «NO disponible» que dejó Gemini se reemplazaron por esta medición.
- **Golden de M6:** el informe de Gemini dice «360/360 idéntico, golden sin modificar», pero `scripts/fixtures/engine_golden.json` ya había sido regenerado en el commit `5f3a6ad` («chore: update dependencies…»), antes de comparar. Contra el golden previo a M6 (`e3a7970`) difieren 21 de 360 casos (la composición se mueve hasta ±6 puntos y el valor global hasta ±4). El efecto agregado sobre partidas reales es nulo (ver fila), pero revisados en `docs/audit_golden_m6.md`: los 21 provienen de `5f3a6ad` (no de M6), sin regresiones; M6 cambia 0 casos del golden.
- **Referencia:** en esta muestra el Brier del motor (0.24992) no supera al de predecir siempre la tasa azul (0.24974): la probabilidad del producto no tiene todavía poder predictivo demostrado.
- **Builds/runas (T1–T8):** se corrigieron defectos de corrección (botas no comprables, pares excluyentes/no acumulables, detección de `hardCc`, clasificación regex de 12 runas, fallbacks rotulados, detección `SIN_BUILD_FIABLE` para 7 cores letalidad→SUPPORT, y aviso de cambios de parche) sin alterar pesos del motor de picks ni el golden. Ver `docs/coverage_173.md`, `docs/rune_gaps.md`, `docs/flex_pairs.md` y `docs/builds_runes_sanity.md`.

| Opción / ranker (22/12) | Estado | Métrica |
|---|---|---|
| `compWeight` (scenarioContext, default undefined = idéntico) | medido (run 51008428975): sin efecto, Δpct +0,73 a +0,75 vs motor +0,76; señal inversa de MID no replicada | n=800, todas n.s. |
| Rankers cruce directo / sinergia / ambos (solo investigación, sin fuga: estadísticas solo de entrenamiento) | medido: +2,64 / +2,54 / +2,98 vs winrate +2,24; IC solapados, sin evidencia de superar al winrate; pendiente comparación pareada | limitación: la métrica enmascara 1 pick de un draft completo, el rival de línea casi siempre está visible |
| `recommendMode` en overlay (`hybrid` por defecto: 75% WR + 25% motor; `engine` y `winrate` seleccionables) | disponible en overlay (default `hybrid`) | evidencia: híbridos sobre pool completo +1,57 (50 %) y +2,02 (75 %), winrate +2,24; pendiente comparación pareada en CI |
| `smoothRescueProvider` (`scenarioContext` / `compositionValue`, off por defecto, T7) | pendiente de medir | `117/300` drafts golden cambian en `[−3, +3]` pts; `full_129`, `full_232`, `full_281` sin cambio (`delta=0`, ver informe T7); medir en `eval_recommender` + `engine-compare` |
| Comparaciones pareadas (`evaluatePaired`, T3) | pendiente de medir | 5 pares: `winrate vs wr+lane`, `winrate vs wr+synergy`, `winrate vs wr+lane+synergy`, `engine vs hybrid 75%`, `hybrid 75% vs winrate` (`eval_recommender` en CI) |
| Visibilidad parcial (`revealK` ∈ `{0, 3, 6, 9}`, T3) | pendiente de medir | semilla determinista por partida (`ladderDrafts.json` sin orden real de picks); medir en CI con `.cache/ladder` |


