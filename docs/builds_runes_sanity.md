# Garantías y límites de builds, runas y cobertura (T1–T8)

Verificación ejecutada localmente con los datos reales del repositorio (`public/data/item.fallback.json` `16.24.1`, `public/data/en_US/runesReforged.json`, `public/data/en_US/summoner.json`, `src/data/ladderBuilds.json`, `src/data/ladderMeta.json`, `src/data/ladderDrafts.json`, `src/data/patchChanges.json` y `OFFICIAL_173_CHAMPIONS`).

## Qué SÍ se garantiza (verificado por tests)

- **B1 (existencia y comprabilidad):** cada ítem recomendado en `describeLadderBuild`, `buildAdvice` y `recommendBuilds` existe en el catálogo `16.24.1`, es comprable (`purchasable: true`) y está disponible en la Grieta del Invocador (`onSummonersRift: true`).
- **B2 (coherencia de daño en ajustes):** `buildAdvice` y los ítems añadidos por `need` en `recommendBuilds` no recomiendan ítems puramente AP a un campeón físico ni puramente AD a un campeón mágico.
- **B3 (sin duplicados ni excluyentes):** máximo 1 bota, máximo 6 ítems totales (botas + 5), sin IDs repetidos y sin pares incompatibles o con pasiva única no acumulable (`LIFELINE`, `ARMOR_PEN_PCT`, `MAGIC_PEN_PCT`, `TEAR`, `HYDRA`, `IMMOLATE`, `SPELLBLADE`).
- **B4 (adaptación justificada):** cada `NeedReport` incluye `provenance` (`DATA` | `READING`) y razón no vacía; `ANTI_CC` ahora detecta CC duro real (incluyendo `hasPointAndClickCC` y texto DDragon).
- **B5 (fallback explícito y sin invención):** si un rol no tiene build propia, `resolveBuildSource` cae explícitamente al rol principal (`isFallbackToPrimary: true`) y la UI lo rotula; si `n < 30`, marca `lowSample: true`; si ninguna keystone alcanza 25 partidas (`Akshan@SUPPORT`), devuelve `[]` y avisa en UI.
- **R-a / R-c (runas):** todas las páginas completas devueltas tienen árboles distintos, 4 runas primarias (1 por slot), 2 secundarias (slots distintos != 0), fragmentos válidos y `WhyCode[]` con `evidence` (y `lowSample` si `n < 40`). Las 62 runas del catálogo coinciden con al menos un regex descriptivo de `runeTraits`.
- **C1 (cobertura 173):** los 173 campeones son viables en su `primaryRole` y tienen cobertura completa en él (pool + build + runas, 0 excepciones).

## Qué NO se garantiza

- **No se demuestra que estas builds, runas o picks sean "las mejores" ni que mejoren el winrate.** El motor de picks acierta ~51.6% y su Brier no supera a la constante azul (`0.24992` vs `0.24974`).
- **No hay winrate causal por ítem.** Los ajustes de `buildAdvice` son reglas de lectura/datos de kit (`DATA`/`READING`), no causalidad estimada.
- **690 opciones de runas sin página completa (`pageIds: null`)** en `ladderBuilds.json`: se muestran degradadas sin inventar runas ni habilitar botón de importación.
- **10 pares donde el daño de `canonicalIR` difiere del `ladderBuild` real** (ej. `TwistedFate@TOP` juega AD con `n=377`, `Shen@TOP` juega AD con `n=2496`).
- **69 pares `ladderRoleViable=true` pero ausentes de `plausibleRoles` (`n≥120`)**: no se modificó `championRoles.ts` porque altera `engine_golden.json` y el resolvedor de roles rivales; requiere flag OFF y medición en CI.
- **Prescreen de 26 candidatos:** los pools viables reales tienen entre 112 y 173 campeones por rol; la fase profunda del recomendador sigue evaluando ~26.

## Resumen de resultados T1–T7

### T1 — Cobertura (`scripts/audit_coverage.ts` → `docs/coverage_173.md`)
- 173 campeones, 796 pares evaluados.
- Principal completo (pool + build + runas): **173 / 173**.
- Pares con hueco cubiertos por fallback al principal: **275** (0 sin fallback).
- Sin build propia: **195** · Sin runas propias: **275** · Muestra baja (`n < 30`): **63**.
- Excepciones: **0** · `runes.emptyDespiteGames` (`n ≥ 25` sin keystone `≥ 25`): **48** (se muestran sin inventar runas).

### T2 — Builds antes vs después (`scripts/test_build_sanity_all.ts`)

| Violación | Antes | Después | Arreglo |
|---|---:|---:|---|
| `B1_UNPURCHASABLE` (`Slightly Magical Footwear #2422`) | 1 | **0** | `describeLadderBuild` y `bestBoots` exigen `purchasable && onSummonersRift`. |
| `B3_REC_EXCLUSIVE_ARMOR_PEN_PCT` (`LDR + Mortal Reminder`, etc.) | 294 | **0** | `itemExclusiveGroup` + `pickUniqueItems` en `recommendBuilds`. |
| `B3_REC_EXCLUSIVE_SPELLBLADE` | 258 | **0** | `itemExclusiveGroup` + `pickUniqueItems`. |
| `B3_REC_EXCLUSIVE_IMMOLATE` (`Sunfire + Hollow Radiance`) | 162 | **0** | `itemExclusiveGroup` + `pickUniqueItems`. |
| `B3_REC_EXCLUSIVE_HYDRA` (`Ravenous + Titanic Hydra`) | 50 | **0** | `itemExclusiveGroup` + `pickUniqueItems`. |
| `B3_REC_EXCLUSIVE_LIFELINE` (`Maw + Sterak` / `Shieldbow`) | 10 | **0** | `itemExclusiveGroup` + `pickUniqueItems`. |
| `B3_REC_EXCLUSIVE_IE_NAVORI` *(falso positivo de regex en test)* | 228 | **N/A** | En `16.24.1` no son excluyentes; se quitó del test. |
| `B4_MISSING_NEED` (`ANTI_CC` vs Ornn/Sejuani/Lissandra/Ashe/Leona) | 760 | **0** | `enemyTraits().hardCc` incluye `hasPointAndClickCC` y texto DDragon. |
| `B4_UNEXPECTED_NEED` *(escenario `mixto` mal balanceado en test)* | 760 | **0** | Escenario `mixto` corregido a 2.5 AD / 2.5 AP (`Kaisa` en vez de `Jinx`). |

### T3 — Runas antes vs después (`scripts/test_rune_sanity_all.ts`)

| Métrica | Antes | Después |
|---|---:|---:|
| Runas sin regex (solo prior de árbol) | 12 / 62 | **0 / 62** |
| Violaciones estructurales (`R-a` / `R-c`) | 0 *(690 `pageIds: null` reportadas aparte)* | **0** *(690 sin página degradadas honestamente)* |
| Pares sin ninguna keystone `≥ 25` | 80 | 80 *(no se inventan runas)* |

### T4 / T5 — Fallbacks y frescura (`scripts/test_build_fallbacks_and_freshness.ts`)
- 5/5 checks PASS: fallbacks rotulados al rol principal, `lowSample` en `n < 30`, `Akshan@SUPPORT` devuelve `[]` sin inventar runas, 5 campeones reales de `patchChanges.json` (`Mel` con `big: ["26.22"]` → `confidence: 'LOW'`, `Ryze`, `Leona`, `Kaisa`, `Ekko`), y campeón sin cambios → `NORMAL`.
- Indicadores añadidos en `src/companion/OverlayBuild.tsx` y `src/builds/BuildAdvisorCard.tsx` con claves ES/EN.

### T6 — Coherencia pick ↔ build ↔ runas (`scripts/test_pick_build_rune_consistency.ts`)
- **30/30 drafts reales** de `ladderDrafts.json` evaluados.
- **Inconsistencia real detectada (1/30, reportada sin ocultar):**
  - `Draft#0 [BLUE TOP] TwistedFate`: pick etiquetado `[Daño mágico]` pero `build estándar = AD (n=377)`.
- No se aplicó parche ad-hoc por campeón ni se importó `item.fallback.json` al motor de picks para evitar hardcodeos y bloat del bundle; queda documentado junto con los 10 pares similares de T2.

### T7 — Pool de picks (`scripts/test_pick_pool_coverage.ts`)
- **4/4 checks PASS.**
- Pools elegibles con 5 bans + 5 picks: `TOP=162`, `JUNGLE=122`, `MID=162`, `ADC=105`, `SUPPORT=163`.
- Los 173 campeones son viables en su rol principal.
- Se mantienen los **69 pares** `ladderRoleViable && !plausibleRoles` (`n ≥ 120`) sin mutar `championRoles.ts` porque afectaría `engine_golden.json` y la predicción de roles rivales.

## Actualización de cierre de huecos secundarios (`docs/rune_gaps.md`, `docs/flex_pairs.md`)

- **Diagnóstico de runas (`diagnose_rune_gaps.ts`):** `48` pares `emptyDespiteGames` (`43` viables + `5` off-meta): **48 Causa A** (muestra repartida, `< 25` en la top keystone), **0 Causa B** (no hay campos sin leer), **0 Causa C** (dato ausente). `115` opciones (en 1 situación) tienen `pageIds: null` por tope top-6 de `b.pages` (`111` aparecen en `b.runes`).
- **Runas con muestra baja (`lowSampleRunes`):** OFF por defecto en la API; en `OverlayBuild.tsx` se activa mostrando siempre el badge `MUESTRA BAJA n=…` (umbrales `LOW_SAMPLE_RUNE_MIN_GAMES = 8`, `LOW_SAMPLE_RUNE_MIN_SHARE = 0.30`). Rescata **90 pares** en `ladderBuilds.json`; `KogMaw@SUPPORT` (29.1%) no se rescata ni se inventa.
- **Estados `BuildDataState` (760 pares viables):** `DATOS = 513` (`n≥30`), `MUESTRA_BAJA = 52` (`8≤n<30`), `FALLBACK = 188` (`n<8`, rol principal rotulado), `SIN_BUILD_FIABLE = 7` (`Graves`, `Jayce`, `Kayn`, `Khazix`, `Naafiri`, `Nocturne`, `Talon` en `SUPPORT`: core de letalidad incompatible).
- **Discrepancia de daño en 10 pares (T5):** `Kennen@ADC (AD)`, `MissFortune@SUPPORT (AP)`, `Nidalee@TOP (bruiser mixto)`, `Shen@TOP/MID/ADC (tanque con Titanic Hydra)`, `TwistedFate@TOP/ADC (AD)`, `Twitch@MID/SUPPORT (AP)`. Se agregó `ladderDamageOverride` (OFF por defecto) en `extractCanonicalBasis` para no alterar `engine_golden.json` ni hardcodear campeones.
- **Clasificación de 69 flex (`classify_flex_pairs.ts`):** `41 JUGADA_REAL`, `28 FLEX_SECUNDARIO`, `0 RUIDO_O_ESCASA`. Propuesta de parche separada en `docs/flex_pairs.md` (sin aplicar a `championRoles.ts`).
- **Renders SSR (`test_overlay_build_render.tsx`):** `12/12` OK en `OverlayBuild` y `BuildAdvisorCard`, `0 undefined`, `0 NaN`.

### Qué sigue sin garantizarse
- Ninguna mejora de winrate ni precisión está medida (`lowSampleRunes` y `ladderDamageOverride` solo mejoran cobertura/etiquetado cuando están activos).
- `690` opciones en 6 situaciones siguen sin página completa en `b.pages` (degradadas honestamente como `"Datos parciales"`).
- El motor de picks no lee aún `ladderBuilds` en línea por peso de bundle; `TwistedFate@TOP` seguirá etiquetándose `"Daño mágico"` hasta activar una fuente de daño real por rol detrás de flag y auditoría CI.
