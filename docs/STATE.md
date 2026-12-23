# Estado real de Draftmaster LoL (`STATE.md`)

Prioridad permanente: **app de escritorio** (`desktop/` + overlay en `src/companion/`). Sin modo móvil/PWA. Sin timers de cooldown enemigos ni automatización in-game.

## 1. Qué está garantizado por test

- **Determinismo y snapshot dorado:** `scripts/test_engine_golden.ts` (360/360 casos idénticos con ladder apagado).
- **Traducciones ES/EN:** `scripts/test_i18n.ts` (paridad completa de claves, sin claves faltantes ni sin usar).
- **Bundles serverless al día:** `node scripts/build_api.mjs --check`.
- **Sanidad de builds y runas (173 campeones × roles):** 0 ítems no comprables, 0 pares excluyentes/no acumulables en la misma build (`test_build_sanity_all.ts`), 0 runas sin descripción o sin clasificación (`test_rune_sanity_all.ts`), `BuildDataState` unificado (`DATOS`, `MUESTRA_BAJA`, `FALLBACK`, `SIN_BUILD_FIABLE`).
- **Presentación honesta de probabilidad (T1):** `OverlayWinProbCard` muestra siempre `orientativo` (tooltip con rendimiento histórico), rango obligatorio con `confidence === 'LOW'`, y `Draft incompleto` con `<6` picks conocidos (`test_overlay_winprob_render.tsx`).
- **Resiliencia de escritorio (T5):** máquina de estados de auto-update con `offline`, backoff exponencial, diferir reinicio durante champ select/partida, redacción de secretos en logs, y modo degradado `DEGRADED_LCU` (`test_desktop_resilience.ts`, `test_desktop_lifecycle.ts`).
- **Flujo de overlay (T6):** recorrido de 12 pasos (ban → pick → finalización) estable ante polling sin cambios, sin campeones baneados/pickeados filtrados y sin razones vacías (`test_overlay_12step_draft.ts`).
- **Coherencia visual y caché por modo (`recommendMode`, T1/T2):** `RecList` en modo `engine` es idéntico al markup histórico; en `hybrid`/`winrate` destaca `overlay-role-wr`, etiqueta el puntaje numérico como `"Motor {s}"`/`"Engine {s}"` y marca cambios `>=3` puestos respecto del motor (`test_overlay_recommend_mode_render.tsx`). `createModePickCache` dispara `0` llamadas extra al alternar `hybrid ↔ winrate` o en polling sin cambios (`test_overlay_mode_cache.ts`).
- **Diagnóstico, atajos y estados vacíos (T4–T6):** redacción de secretos/PUUID/Riot ID/rutas y lectura acotada del log vía IPC solo lectura (`test_desktop_log.ts`, `test_diagnostics.ts`); registro y alternativas de atajos globales (`test_shortcuts.ts`); 6 estados vacíos con guía en ES/EN (`test_overlay_empty_states_render.tsx`).
- **Presupuesto de bundle y datos (T8):** `scripts/check_bundle_budget.ts` contra `docs/bundle-budget.json`.

## 2. Qué está medido (CI, muestra de desarrollo Diamante+, parches 16.23–16.24)

- **Backtest de drafts completos (n=9709, M6):** accuracy `51.66%` (vs `51.63%` previo, `+0.03 ± 0.10`), Brier `0.24992` vs constante `0.24974`, log loss `0.69300`.
- **Recomendador (`eval_recommender`, n=800, split temporal sin fuga):**
  - Motor actual: Δpct `+0.76 [−0.34, +1.85]` (no concluyente).
  - Winrate por rol (contraído): Δpct `+2.24 [+0.64, +3.84]` (significativo).
  - Por rol, el motor solo es significativo en **ADC** (`+2.99 [+0.65, +5.32]`); TOP `−1.26`, JUNGLE `+1.16`, MID `−0.02`, SUPPORT `+0.91` (todos cruzan 0).
  - `noDoubleCount`: `+0.73 [−0.36, +1.82]` (sin efecto medible).
  - `smoothComposition`: `+0.75 [−0.34, +1.85]` (sin efecto medible; en estabilidad empeora de `20/40` a `25/40`).
- **Cobertura (`audit_coverage.ts`):** `173/173` campeones completos en rol principal. De `796` pares: `DATOS=516`, `MUESTRA_BAJA=52`, `FALLBACK=188`, `SIN_BUILD_FIABLE=7`; `198` pares sin runas propias (con `lowSampleRunes`); `KogMaw@SUPPORT` único `emptyDespiteGames`.

## 3. Qué NO está demostrado

- El score contextual del motor **no separa ganadores de perdedores** fuera de ADC.
- La probabilidad de victoria estimada **no supera a predecir la constante azul (~50 %)** en Brier.
- Ninguna opción experimental nueva (`strictAoeInitiation`, `useLadderDamageLabel`, `flexRolesFromLadder`, `lowSampleRunes`) ha demostrado mejora predictiva en CI.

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
| `strictAoeInitiation` | `scenarioContext` (T2) | Pendiente de medir | `engine-compare` + `eval_recommender` |
| `useLadderDamageLabel` | `scenarioContext` (T2) | Pendiente de medir | 10 pares discrepancia daño (sin inflar `api/`) |
| `flexRolesFromLadder` | `scenarioContext` (T3) | Pendiente de medir | `engine-compare` (n=9709) + `eval_recommender` (n=800) |
| `smoothRescueProvider` | `scenarioContext` / `compositionValue` (T7) | Pendiente de medir (`117/300` full golden cambian en `[−3, +3]` pts) | `eval_recommender` (n=800) + `engine-compare` |
| `recommendMode` | `overlaySettings.ts` | Default `hybrid` (75% WR + 25% motor; usuario puede elegir `engine` o `winrate`) | `eval_recommender` pareado (`engine vs hybrid 75% vs winrate`) |

## 5. Deuda conocida

- **SUP-09:** `Brand` entra #3 en escenario peel support porque `VIABLE_FLEX` (`flexScore=82 + 18 = 100`) supera en pre-screen a supports puros `PRIMARY_STANDARD` (`Janna`/`Lulu`/`Braum`, `52 + 10 + 14 = 76`).
- **Etiqueta de daño (10 pares):** con `useLadderDamageLabel` OFF, `TwistedFate@TOP` (y otros 9 pares) se etiquetan por `canonicalIR` en vez de su build de ladder.
- **Roles ambiguos (69 pares):** `41 JUGADA_REAL` + `28 FLEX_SECUNDARIO` listos detrás de `flexRolesFromLadder` (OFF).
- **Magnitud de rescate en golden (T7):** `full_232` (−10 pts), `full_281` (+9 pts) y `full_129` (−6 pts) muestran saltos cuando un equipo pierde su único proveedor de rescate. `smoothRescueProvider` (OFF) suaviza `rescueMitigation`, `ALLY_RESCUE_DENIES_DIVE_BURST` y `PROTECTED_HYPERCARRY` (sin tocar los drafts donde la diferencia proviene de `DIVE_BURSTS_UNPROTECTED_CARRY` activo/inactivo). Ver `docs/audit_golden_m6.md`.
- **Herramienta lista para investigar ADC vs otros roles:** `scripts/analyze_role_signal.ts` + `.github/workflows/role-signal.yml` (pendiente de correr en CI con `.cache/ladder`).
