# Auditoría global de supuestos sobre roles y caso Brand Support (Tanda 4 · U2, U4, U7)

## 1. Inventario de supuestos estructurales encontrados

| Archivo / función | Supuesto actual | Comportamiento producido | Evidencia real (`ladderMeta.json`) | Evaluación |
| --- | --- | --- | --- | --- |
| `src/utils/championRoles.ts:255–275` (`withProEvidence`) | Si `pro[0].share >= 0.6` (`Oracle's Elixir` 2024–2026), sobrescribe `primaryRole` del catálogo. | Cambia `Brand` de `primaryRole: 'SUPPORT'` a `'JUNGLE'` (`64.7%` pro vs `0.1%` pro). | En Diamante 4+ (`26.22–26.24`), Brand juega **31.6% ADC**, **28.3% SUPPORT**, **17.1% MID**, **14.3% JUNGLE**, **8.8% TOP**. | **Incorrecto** para SoloQ: datos pro antiguos sobrescriben la asignación habitual de SoloQ. |
| `src/utils/championRoles.ts:363–372` (`structuralRoleViability`) | `isPrimary && profile.isFlex` devuelve tier `VIABLE_FLEX` (`"Flex viable"`). | **57 roles principales** (p. ej. `Lux@SUPPORT`, `Morgana@SUPPORT`, `Aatrox@TOP`, `Brand@JUNGLE`) se etiquetan como flex en lugar de distinguir rol principal habitual. | Distorsiona cualquier lógica que diferencie `PRIMARY_STANDARD` de `VIABLE_FLEX` (incluido `strictSupportViability`). | **Incorrecto** (taxonomía ambigua). |
| `src/utils/championRoles.ts:726–745, 788` (`blockedByProAbsence`) | Si `proGames >= 30 && proShare < 0.02`, bloquea la elevación por datos reales de ladder D4+. | **41 pares** con `>= 20` partidas y `>= 7%` de cuota en D4+ quedan degradados a `OFF_META_PLAYABLE`. | Ejemplos: `Pantheon@TOP` (`2310.4` juegos, `39.2%`, `50.5%` WR), `Sion@JUNGLE` (`1836.3`, `36.6%`, `51.6%` WR), `Qiyana@MID` (`1463.8`, `18.5%`, `51.1%` WR), `Pantheon@MID` (`917.7`, `15.6%`, `53.5%` WR), `Gwen@MID` (`748.0`, `19.8%`, `52.4%` WR), `Xerath@SUPPORT` (`463.5`, `14.6%`), `TwistedFate@ADC` (`313.0`, `7.2%`, `53.0%` WR), `Annie@SUPPORT` (`277.3`, `11.1%`, `54.9%` WR). | **Incorrecto** para SoloQ. *(Alineado con `test_focus_roles.ts:29–46`, que debe actualizarse junto con Claude al migrar la regla baseline).* |
| `src/utils/championRoles.ts:397–579` (`structuralRoleViability`) | Clasifica **105 pares** como `NON_VIABLE` por reglas de kit/rol. | **60 de esos pares** tienen partidas reales en D4+. | `Katarina@ADC` (`937.1`, `19.0%`, `53.0%` WR), `Yone@ADC` (`413.6`, `4.2%`, `52.8%` WR), `Riven@ADC` (`351.6`, `8.4%`, `52.5%` WR), `Ekko@ADC` (`285.2`, `54.6%` WR), `Olaf@ADC` (`155.7`, `54.1%` WR), `Irelia@ADC` (`144.1`, `54.4%` WR). | **Incorrecto** frente al principio *"cualquier campeón puede jugar cualquier rol"*. |
| `src/utils/ladderMeta.ts:232–254` (`ladderRoleTier`) | `CORE` = top 85% acumulado del **rol global**, `FRINGE` = 85%–97%, `RARE` = resto. | Clasifica como `FRINGE` a `Morgana@SUPPORT` (`1035.0`, `70.8%`), `Lux@SUPPORT` (`1282.6`, `30.6%`), `Velkoz@SUPPORT` (`1229.0`, `29.8%`), `Swain@SUPPORT` (`902.2`, `31.9%`), `Zyra@SUPPORT` (`526.0`, `19.8%`), `Xerath@SUPPORT` (`463.5`, `14.6%`) y `Brand@SUPPORT` (`352.9`, `28.3%`). | Confunde popularidad global relativa con si un pick es habitual en el rol. | **Indeterminado / riesgoso** si se usa para penalizar (`roleFitPenalty` y `strictSupportViability`). |
| `src/engines/autonomousDraftEngine.ts:912, 918–928` | Descarta `NON_VIABLE` y suma `+18` a `VIABLE_FLEX`, `+10` a `PRIMARY_STANDARD`/`SITUATIONAL_FLEX`, `-18` a `STRUCTURALLY_COSTLY`. | Excluye candidatos antes de evaluar matchup/composición y sesga el pre-screen a favor de flex sobre primarios. | Con la nueva opción OFF por defecto `universalRoles: true`, todos los campeones se evalúan desde `screenScore = 50` neutral. | **Incorrecto** en baseline; mitigado vía flag opt-in `universalRoles`. |
| `src/engines/autonomousDraftEngine.ts:2163, 2189` (`findCounterpicksDeterministic`) | Descarta `NON_VIABLE` y resta `roleFitPenalty = (FRINGE ? 6 : 0) + (ownShare < 0.2 ? 2 : 0)`. | Penaliza `-6` a cualquier support habitual en el tramo 85–97% (incluidos Brand, Lux, Morgana, Vel'Koz, Swain, Zyra). | Sin justificación empírica en el `laneValue`. | **Incorrecto** como penalización automática de rol. |
| `src/research/recommenderEval.ts:354, 490` | `filterViablePool` por defecto `true` (oculta `NON_VIABLE` en evaluación). | Excluye picks off-meta reales del pool evaluado en benchmarks. | Puede pasarse `filterViablePool: false` para evaluar los 173 campeones. | **Documentar** y reportar siempre con `filterViablePool: false`. |
| `scripts/test_recommender_sanity.ts:475, 629` | Prohibía `Brand` y `Xerath` en `SUP-09` junto a `Pyke` y ocultaba el fallo con `KNOWN_FAILURES`. | Perpetuaba prejuicio contra magos support y devolvía `EXIT=0` con fallo real. | **Corregido** en Tanda 4: `forbidTop5: ['Pyke']` (coincide con el criterio *"asesino AD puro"*) y `KNOWN_FAILURES` eliminado (`process.exitCode = 1` ante cualquier fallo). | **Corregido**. |
| `scripts/test_focus_roles.ts:29–46` | Exige que ningún rol con `< 2%` pro sea flex aunque tenga alta cuota en SoloQ. | Impide corregir `blockedByProAbsence` sin actualizar este contrato. | **Pendiente de decisión con Claude** al sincronizar el repo. | **Conflitca con SoloQ**. |
| `scripts/test_audit_global_engine.ts:109–136` | Exige `OFF_META_PLAYABLE` para `Varus@MID`, `Karma@MID`, `Syndra@TOP` y `NON_VIABLE`/`COSTLY` para `Karma@JUNGLE`. | Ata los tests a la taxonomía estática heredada. | **Pendiente de decisión con Claude** al migrar el baseline. | **Taxonomía rígida**. |

*Conteo global `getRoleViabilityAssessment` (865 pares):* `OFF_META_PLAYABLE: 369`, `VIABLE_FLEX: 121`, `PRIMARY_STANDARD: 116`, `NON_VIABLE: 105`, `STRUCTURALLY_COSTLY: 81`, `SITUATIONAL_FLEX: 73`.

## 2. Caso Brand Support (U4)

- **Fuente estática:** `CHAMPION_ROLE_PROFILES.brand` (`src/utils/championRoles.ts:123`) ya declara `primaryRole: 'SUPPORT'`, `plausibleRoles: ['SUPPORT', 'MID', 'JUNGLE']`, `isFlex: true`.
- **Por qué quedó como `VIABLE_FLEX`:**
  1. `withProEvidence` (`line 264`) lo cambió a `primaryRole: 'JUNGLE'` porque en competitivo pro (`2024–2026`) Brand jugó `64.7%` Jungle y `0.1%` Support.
  2. `structuralRoleViability` (`line 363`) clasifica todo rol primario flexible como `VIABLE_FLEX`.
  3. `ladderRoleTier` lo etiqueta `FRINGE` (`352.9` juegos ponderados = `28.3%` de Brand; WR `46.6%`, IC95 Wilson `[41.5%, 51.8%]`) por estar en el tramo 85–97% del volumen global de Support (igual que Morgana, Lux, Vel'Koz, Swain, Zyra y Xerath).
- **Por qué apareció en SUP-09 con 58 puntos:** `laneValue +7.56` vs Rell + `compDelta +2.4` − `CONTRADICTION_PENALTY -4` (la penalización `-4` es por **falta de peel ante dive rival contra Kog'Maw**, NO por rol).
- **Decisión sobre `strictSupportViability`:** **no activar por defecto** ni conservar como filtro de roles; elimina a Brand únicamente por penalizar `FRINGE` en pre-screen y altera 32/36 drafts golden con SUPPORT abierto.

## 3. Deuda de builds y etiquetas de daño (U7 — 10 pares)

Diferencia entre **daño intrínseco del kit** (`championCapabilities`) y **daño dominante de la build** en `ladderBuilds.json`:

| Par | Kit | Build dominante (ladder) | `n` (raw) | Ítems principales (`26.22–26.24`) |
| --- | --- | --- | ---: | --- |
| `Kennen@ADC` | MAGIC | PHYSICAL | 471.5 (510) | Yun Tal Wildarrows, Infinity Edge, Doran's Bow, Runaan's Hurricane |
| `MissFortune@SUPPORT` | PHYSICAL | MAGIC | 59.3 (66) | Zaz'Zak's Realmspike, Blackfire Torch, Liandry's Torment |
| `Nidalee@TOP` | MAGIC | PHYSICAL | 76.9 (86) | Trinity Force, Doran's Blade, Plated Steelcaps |
| `Shen@TOP` | MAGIC | PHYSICAL | 2496.3 (2841) | Titanic Hydra, Plated Steelcaps, Dusk and Dawn |
| `Shen@MID` | MAGIC | PHYSICAL | 85.1 (94) | Titanic Hydra, Armored Advance, Doran's Shield |
| `Shen@ADC` | MAGIC | PHYSICAL | 41.3 (51) | Titanic Hydra, Doran's Helm, Dusk and Dawn |
| `TwistedFate@TOP` | MAGIC | PHYSICAL | 376.6 (429) | Kraken Slayer, Rapid Firecannon, Yun Tal Wildarrows |
| `TwistedFate@ADC` | MAGIC | PHYSICAL | 364.7 (434) | Kraken Slayer, Yun Tal Wildarrows, Guinsoo's Rageblade |
| `Twitch@MID` | PHYSICAL | MAGIC | 174.2 (192) | Nashor's Tooth, Dark Seal, Rabadon's Deathcap |
| `Twitch@SUPPORT` | PHYSICAL | MAGIC | 112.1 (132) | Nashor's Tooth, Bloodsong, Dark Seal |

- `useLadderDamageLabel` permanece **OFF por defecto**. El daño físico/mágico de una build no reemplaza el daño intrínseco del kit: conviene exponer ambos por separado en una migración futura validada con `engine-compare`.

## 4. Ampliación de auditoría y remediación (Tanda 4B)

### 4.1 Superficie oculta de restricciones de rol inventariada (no modificada en baseline)
- `src/engines/decision/candidates.ts` (`lines 117, 121, 233, 305`): filtra `NON_VIABLE`, `OFF_META_PLAYABLE`, `STRUCTURALLY_COSTLY`.
- `src/engines/decision/evaluatorFlex.ts` (`lines 65, 66, 99, 113, 169, 177`): trata `NON_VIABLE`/`STRUCTURALLY_COSTLY` como `INCOMPATIBLE`.
- `src/engines/decision/rivalModel.ts` (`lines 242, 252, 261`): filtra `NON_VIABLE`.
- `src/engines/decision/decisionEngine.ts` (`lines 466, 513`): filtra `NON_VIABLE` (y `OFF_META_PLAYABLE` cuando `competitiveMode` está activo).
- `src/engines/decision/evaluator.ts` (`lines 191, 632, 694, 722, 782, 800, 1432, 2003, 2085`): 9 sitios de filtrado/penalización.
- `src/utils/draftEvidenceBuilder.ts` (`lines 955, 959, 1006–1019`): penaliza `ladTier === 'RARE'` con `-15` / `-18` y filtra `NON_VIABLE` / `STRUCTURALLY_COSTLY`.
- `src/utils/dynamicRoleResolver.ts` (`lines 116, 309, 312, 322, 326`) y `src/engines/strategicReasoningEngine.ts` (`line 139`).
- `src/engines/autonomousDraftEngine.ts` (`line 1668`): descarta `NON_VIABLE` al predecir asignaciones en simulación.

### 4.2 Conteos verificados sobre 173×5 = 865 pares (`ladderMeta.json`, `26.22–26.24`, 83,887 partidas)
- `NON_VIABLE` con `games > 0`: **74 pares** (`>= 30` partidas ponderadas: **24 pares**, ej. `Katarina@ADC` 937.1, `Riven@ADC` 351.6, `Ekko@ADC` 285.2, `Olaf@ADC` 155.7, `Irelia@ADC` 144.1, `Yone@ADC` 413.6).
- `OFF_META_PLAYABLE` con `>= 100` partidas ponderadas: **95 pares** (ej. `Pantheon@TOP` 2310.4, `Sion@JUNGLE` 1836.3, `Ezreal@MID` 1708, `Qiyana@MID` 1463.8, `Pantheon@MID` 917.7, `Annie@SUPPORT` 277.3).
- `OFF_META_PLAYABLE` con `proGames >= 30`, `proShare < 2%` y `games >= 30` en ladder D4+: **143 pares**.
- Caso `NEGATIVE_EVIDENCE` real: `Karma@MID` (`200.8` partidas, `3.0%` propia, `39.8%` WR, IC95 Wilson `[33.3%, 46.7%]` — cota superior `< 48%`).
- Caso alta incertidumbre (NO `NEGATIVE_EVIDENCE`): `Varus@MID` (`93.4` partidas, `3.3%`, `49.1%` WR, IC95 `[39.2%, 59.1%]`).

### 4.3 Remediaciones implementadas (aditivas / OFF por defecto)
- `src/utils/championRoles.ts`: corregido `classifyUniversalRoleEvidence` para llamar `ladderChampionStats` (antes llamaba `ladderRoleShare` y devolvía siempre `winRate = null` / `winRateCI95 = null`). Añade `confidenceTier` (`STRONG | MODERATE | SCARCE | NONE | NEGATIVE_EVIDENCE`) y `patchProvenance`.
- `src/utils/ladderMeta.ts`: añadido helper puro `ladderOwnRoleHabituality` que separa habitualidad dentro de las partidas propias del campeón de la etiqueta global `FRINGE`.
- `src/utils/compositionValueTypes.ts` + `src/utils/compositionValueEngine.ts`: añadida opción OFF por defecto `disableRoleCost?: boolean` que desactiva `ROLE_COST` (`-4/-6/-8`) solo cuando se solicita explícitamente.
- `src/engines/autonomousDraftEngine.ts`: `universalRoles: true` ahora también propaga `disableRoleCost: true`; además `findCounterpicksDeterministic` acepta `universalRoles?: boolean` (OFF por defecto, bit-idéntico) omitiendo descartes `NON_VIABLE`/`RARE`/sin datos y anulando `roleFitPenalty`.
- `src/engines/causalBasis.ts`: añadido helper puro `extractDamageIdentityComparison` para distinguir `kitDamageStyle` vs `buildDamageStyle` sin sobrescribir la identidad mecánica del kit.
- `scripts/test_role_universality.ts`: ampliado a **10/10** checks cubriendo los casos representativos, `NEGATIVE_EVIDENCE`, `disableRoleCost`, `findCounterpicksDeterministic`, `ladderOwnRoleHabituality`, `extractDamageIdentityComparison` y ausencia de hardcodes para Brand.

