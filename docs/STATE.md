# Estado real de Draftmaster LoL (`STATE.md`)

Prioridad permanente: **app de escritorio** (`desktop/` + overlay en `src/companion/`). Sin modo móvil/PWA. Sin timers de cooldown enemigos ni automatización in-game.

## 1. Qué está garantizado por test

- **Determinismo y snapshot dorado:** `scripts/test_engine_golden.ts` (360/360 casos idénticos con ladder apagado).
- **Traducciones ES/EN:** `scripts/test_i18n.ts` (paridad completa de claves, sin claves faltantes ni sin usar).
- **Bundles serverless al día:** `node scripts/build_api.mjs --check`.
- **Sanidad de builds y runas (173 campeones × roles):** 0 ítems no comprables, 0 pares excluyentes/no acumulables en la misma build (`test_build_sanity_all.ts`), 0 runas sin descripción o sin clasificación (`test_rune_sanity_all.ts`), `BuildDataState` unificado (`DATOS`, `MUESTRA_BAJA`, `FALLBACK`, `SIN_BUILD_FIABLE`).
- **Presentación honesta de probabilidad (T1):** `OverlayWinProbCard` muestra siempre `orientativo` (tooltip con rendimiento histórico), rango obligatorio con `confidence === 'LOW'`, y `Draft incompleto` con `<6` picks conocidos (`test_overlay_winprob_render.tsx`).
- **Resiliencia de escritorio (T5/U8):** máquina de estados de auto-update con `offline`, backoff exponencial, diferir reinicio durante champ select/partida, redacción de secretos en logs, 5 escenarios de reconexión LCU (cerrado, `DEGRADED_LCU`, cierre/reapertura en champ select y entre partidas, cambio de token), y `fetchClientVersion` (en producción devuelve `null` hasta verificar el endpoint real del cliente) (`test_desktop_resilience.ts`, `test_desktop_lifecycle.ts`).
- **Error Boundary del overlay (U9):** `OverlayErrorBoundary` envuelve `OverlayApp` con UI de recuperación ("Reintentar" y "Copiar informe de diagnóstico") y redacción de secretos (`test_overlay_error_boundary.tsx`).
- **Latencia híbrida (U1):** `ladderTopBotPartner` ahora usa caché `O(1)` por referencia de `pairs` (antes escaneaba todo `pairs` en cada llamada; 56% del CPU), manteniendo salida idéntica (verificado en 60 drafts y barrido exhaustivo de 173 campeones × ADC/SUPPORT). Presupuesto warm `<400 ms` mediana en `test_overlay_mode_cache.ts` (saltable solo con `DM_SKIP_LATENCY_BUDGET=1`).
- **Counterpick Lab (U2):** `scripts/test_autonomous_evolution.ts` (6/6, incluido ahora en `npm test`) valida el orden descendente deliberado por `rankScore` en `findCounterpicksDeterministic`.
- **Razones coherentes en modo híbrido/winrate (U5) y procedencia visible (U6):** `resolveVisibleRecReason` en `RecList` (sin filas extra) y `overlay-runes-provenance` / `overlay-items-provenance` verificados sobre los `796` pares y `7` `SIN_BUILD_FIABLE` (`test_overlay_recommend_mode_render.tsx`, `test_build_rune_provenance.tsx`).
- **Presupuesto de bundle y datos (T8):** `scripts/check_bundle_budget.ts` contra `docs/bundle-budget.json`.
- **Overlay (2026-12-23):** pestaña «Cruces» (`OverlayVs`, winrate real de cada aliado vs cada enemigo, «–» sin datos; `test_overlay_vs_render.tsx`); en partida la build y el orden de compra/habilidades van primero (`OverlayOrders`, `InGamePanel`; `test_overlay_orders_render.tsx`, e2e 32b); sin datos suficientes (<20 partidas) se muestra un aviso, nunca un orden inventado.
- **Datos nuevos (pipeline, `test_ladder_orders.ts`, `test_ladder.ts`):** el timeline v2 guarda compras y subidas de habilidad → `src/data/ladderOrders.json` (se llena con el refresco semanal); el caché crudo guarda el rango individual (`dmRanks`) de cada participante al recolectar.
- **Evaluación:** exportador por pick (`--export-picks`), 12 shards con cohorte común y manifiestos SHA-256, regresión logística experimental L2 (apagada, `test_logistic_recommender.ts`, `test_merge_eval_shards.ts`).
- **Mejoras verificadas localmente (`test_sprint_improvements.ts`, 10/10; `test_ladder_orders.ts`, 13/13):** `personalizeRecommendations(..., { preserveModeOrder })` evita que el motor sobrescriba `hybrid`/`winrate` cuando hay perfil del jugador; contracción bayesiana en `comfortFrom` (`RECENT_WR_SHRINK_K = 6`); evidencia continua logit (`reorderByEvidence`); banderas opt-in en `logisticRecommender.ts` (`fullAttributeFeatures`, `allSynergyPairs`, `recencyHalfLifeDays`) y recencia en `bradleyTerry.ts`; señal continua `@10` (`src/research/laneSignals.ts`); inferencia exacta de roles enemigos (`inferEnemyRoles`); seguridad en blind pick (`blindPickSafety.ts`); bans por impacto (`impactBans.ts`); probabilidad empírica en log-odds (`estimateEmpiricalWinProbabilityWithConfidence`); tips in-game internacionalizados; recuperación ante fallos de import dinámico en `ladderOrders`/`ladderTimeline`; referencias empíricas en Counterpick Lab, Decision Center y Practice Challenge; filtro de trinkets y mapeo de ítems evolucionados en `src/ladder/orders.ts`; errores transitorios en `build_ladder_timeline.ts` sin fijar `v2`; protección contra degradación de rango en `src/ladder/collector.ts`. **No evaluado en CI** (sin `.git`, `gh`, `.cache/` ni `RIOT_API_KEY`).

## 2. Qué está medido (CI, muestra de desarrollo Diamante+, parches 16.23–16.24)

- **Backtest de drafts completos (n=9709, M6):** accuracy `51.66%` (vs `51.63%` previo, `+0.03 ± 0.10`), Brier `0.24992` vs constante `0.24974`, log loss `0.69300`.
- **Recomendador (`eval_recommender`, n=800, split temporal sin fuga):**
  - Motor actual: Δpct `+0.76 [−0.34, +1.85]` (no concluyente).
  - Winrate por rol (contraído): Δpct `+2.24 [+0.64, +3.84]` (significativo).
  - Por rol, el motor solo es significativo en **ADC** (`+2.99 [+0.65, +5.32]`); TOP `−1.26`, JUNGLE `+1.16`, MID `−0.02`, SUPPORT `+0.91` (todos cruzan 0).
  - `noDoubleCount`: `+0.73 [−0.36, +1.82]` (sin efecto medible).
  - `smoothComposition`: `+0.75 [−0.34, +1.85]` (sin efecto medible; en estabilidad empeora de `20/40` a `25/40`).
- **Set de prueba completo (run 51346093819, corte temporal 2026-12-04, 22.479 entrenamiento / 9.709 prueba; 9.600 en el nivel del motor):** Δpct winrate de rol `+1.28 [+0.95, +1.62]`; motor completo `+0.14 [−0.17, +0.45]` (n.s.); motor con pool completo `+0.57`; híbrido 75/25 vs winrate `−0.04` (n.s.); contracción `edgeShrink k=100` sobre el híbrido `+0.27 [+0.18, +0.37]` (adoptada en el overlay). Top-K (winrate del equipo cuando su pick real está en el top K): top-1 46,8–54,6 % con IC anchos; top-10 ≈ 50–52 %. En el parche más nuevo la señal es ~3× menor que en el anterior. **El 60 % de acierto no está respaldado por estos datos.** Este conjunto ya influyó en decisiones de diseño (k=100, 75/25): no es independiente; ver `docs/validation_protocol.md` (referencia congelada `3cc53c5`, conjunto sellado = parches nuevos).
- **Cobertura (`audit_coverage.ts`):** `173/173` campeones completos en rol principal. De `796` pares: `DATOS=516`, `MUESTRA_BAJA=52`, `FALLBACK=188`, `SIN_BUILD_FIABLE=7`; `198` pares sin runas propias (con `lowSampleRunes`); `KogMaw@SUPPORT` único `emptyDespiteGames`.
- (2026-12-25) 25 métodos de ranking medidos en la cohorte común (ver `docs/eval_results_2026-12.md`): techo ≈ +1,8 pp; mejoras sobre wr+lane solo de la personalización por historia propia (λ=1,5: +0,22 pp). Predicción del ganador por draft: 51,53 % (≈ lado mayoritario 51,46 %). Nada adoptado en el overlay: falta reproducir en el conjunto sellado (≥ 2026-12-22, una sola ejecución).
- Modo `evidence` del overlay (probabilidad empírica, bans por impacto, chip blind, orden sin maestría): experimental, sin medición fuera de muestra; fuera de `evidence` el comportamiento es el previo.

## 3. Qué NO está demostrado

- El score contextual del motor **no separa ganadores de perdedores** fuera de ADC.
- La probabilidad de victoria estimada **no supera a predecir la constante azul (~50 %)** en Brier.
- Ninguna opción experimental nueva (`strictAoeInitiation`, `useLadderDamageLabel`, `flexRolesFromLadder`, `lowSampleRunes`, `edgeShrinkK`, `strictSupportViability`) ha demostrado mejora predictiva en CI.

## 4. Opciones OFF por defecto y estado de medición

| Opción | Ubicación | Estado | Métrica para medir en CI |
|---|---|---|---|
| `winrateBlend` | `scenarioContext` | Medido (0.25/0.5): n.s. en pool=26 | `eval_recommender` (pool=173) |
| `prescreenSize` | `scenarioContext` | Medido (173): `+0.32 [−1.24, +1.88]` n.s. | `eval_recommender` |
| `noDoubleCount` | `scenarioContext` | Medido (n=800): `+0.73` (sin efecto) | `engine-compare` + `eval_recommender` |
| `smoothComposition` | `scenarioContext` | Medido (n=800): `+0.75` (sin efecto) | `engine-compare` + `eval_recommender` |
| `winProbShrink` | `winProbability.ts` | Pendiente de medir | `engine-compare` (Brier, log loss, ECE) |
| `showWinProbRange` | `overlaySettings.ts` | Presentación (LOW ya muestra rango siempre) | N/A |
| `lowSampleRunes` | `draftBuildReasoner.ts` | OFF en API; ON en `OverlayBuild` con badge | Cobertura (`90` pares rescatados) |
| `ladderDamageOverride` | `causalBasis.ts` | Pendiente de medir | 10 pares discrepancia daño |
| `strictAoeInitiation` | `scenarioContext` (T2) | Medido (n=800): `+0.69` n.s. | `engine-compare` + `eval_recommender` |
| `useLadderDamageLabel` | `scenarioContext` (T2) | Pendiente de medir (10/10 pares coherentes) | 10 pares discrepancia daño (sin inflar `api/`) |
| `flexRolesFromLadder` | `scenarioContext` (T3) | Medido (n=800): `−0.08` / `−0.34` n.s. | `engine-compare` (n=9709) + `eval_recommender` (n=800) |
| `smoothRescueProvider` | `scenarioContext` / `compositionValue` (T7) | Pendiente de medir (`117/300` full golden cambian en `[−3, +3]` pts) | `eval_recommender` (n=800) + `engine-compare` |
| `edgeShrinkK` | `recommendMode.ts` / `recommenderEval.ts` (U3) | Pendiente de medir (`k ∈ {10, 30, 100}`, `totalK = 40 + k`) | `eval_recommender` pareado vs `hybrid 75%` |
| `strictSupportViability` | `scenarioContext` (U7) | **No activar**: penaliza `FRINGE` global en SUPPORT y altera `32/36` golden; no resuelve la causa raíz | `eval_recommender` + `engine-compare` |
| `universalRoles` | `scenarioContext` / `findCounterpicksDeterministic` (Tanda 4 / 4B) | OFF por defecto (bit-idéntico); evalúa los 173 campeones sin descarte `NON_VIABLE`, sin sesgo de pre-screen, sin `ROLE_COST` (`disableRoleCost: true`) y sin penalización `FRINGE` en counterpicks | `eval_recommender` (`filterViablePool: false`) + `engine-compare` |
| `recommendMode` | `overlaySettings.ts` | Default `hybrid` (75% WR + 25% motor; usuario puede elegir `engine` o `winrate`) | `eval_recommender` pareado (`engine vs hybrid 75% vs winrate`) |

## 5. Deuda conocida
- **SUP-09 y clasificación de roles (Tanda 4 / 4B):** `Brand@SUPPORT` (`352.9` juegos ponderados, `28.3%` de Brand, WR `46.6%` `[41.5%, 51.8%]`) es habitual en ladder D4+. `withProEvidence` lo cambiaba a `JUNGLE` por datos pro antiguos (`64.7%`), `structuralRoleViability` etiqueta 57 primarios como `VIABLE_FLEX`, y `ladderRoleTier` marca `FRINGE` a Brand, Morgana, Lux, Vel'Koz, Swain, Zyra, Xerath y Annie por usar cobertura global de rol. En Tanda 4B se corrigió `classifyUniversalRoleEvidence` (ahora expone `winRate`, IC95 Wilson, `confidenceTier` y `patchProvenance`), se añadió `ladderOwnRoleHabituality`, `disableRoleCost`, `universalRoles` en `findCounterpicksDeterministic` y `extractDamageIdentityComparison`. La superficie heredada en `src/engines/decision/`, `draftEvidenceBuilder.ts` y `dynamicRoleResolver.ts` sigue intacta y documentada para aprobación antes de migrar. Ver `docs/role_universality_audit.md` y `docs/data_inventory_26_24.md`.
- **Tests con supresión de fallos (Tanda 4 · U8):** corregidos `scripts/test_recommender_sanity.ts` (`64/64` tras alinear `SUP-09` con *"asesino AD puro"*) y `scripts/test_pick_build_rune_consistency.ts` (ahora sale `EXIT=1` ante `TwistedFate@TOP`).
- **Etiqueta de daño (10 pares):** `Kennen@ADC`, `MissFortune@SUPPORT`, `Nidalee@TOP`, `Shen@TOP/MID/ADC`, `TwistedFate@TOP/ADC`, `Twitch@MID/SUPPORT`. Con `useLadderDamageLabel` ON, `10/10` coinciden con la build de ladder (mantenido OFF).
- **Roles ambiguos (74 `NON_VIABLE` con `games > 0`, 24 con `>= 30`; 95 `OFF_META_PLAYABLE` con `>= 100`; 143 `OFF_META_PLAYABLE` pro-bloqueados con `>= 30`):** ver `docs/role_universality_audit.md`.
- **Endpoint de versión del cliente LCU:** `clientVersion` sigue en `null` (`LCU_CLIENT_VERSION_ENDPOINT = null`), pendiente de verificar con un cliente real de LoL.
- **Magnitud de rescate en golden (T7):** `full_232` (−10 pts), `full_281` (+9 pts) y `full_129` (−6 pts). `smoothRescueProvider` permanece OFF.
- **Herramienta lista para investigar ADC vs otros roles:** `scripts/analyze_role_signal.ts` + `.github/workflows/role-signal.yml` (pendiente de correr en CI con `.cache/ladder`).
