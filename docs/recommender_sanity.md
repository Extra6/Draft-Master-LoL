# Sensatez del recomendador, auditorías (T1–T6) y límites actuales

Este documento registra los hallazgos reales verificados localmente con `npx tsx` sobre el motor determinista y el compilador canónico del repositorio (sin datos de ladder inventados ni cambios de pesos activos por defecto).

## 1. T1 — Banco de sensatez (`scripts/test_recommender_sanity.ts`)

- **Cobertura:** 64 escenarios manuales (TOP, JUNGLE, MID, ADC, SUPPORT; lados BLUE y RED; fases PICK y BAN).
- **Resultado real:** **63/64 pasaron, 1 fallo** (`EXIT_SANITY=1`).

### Escenarios fallidos

| ID | Lado / Rol | Escenario | Resultado real | Clasificación | Causa observada |
|---|---|---|---|---|---|
| `SUP-09` | `BLUE` / `SUPPORT` | Aliados `KSante/Viego/Azir/KogMaw` vs rivales `Camille/Khazix/Akali/Samira/Rell`, objetivo `peel protect disengage`. Prohibido `Brand` en top-5. | `top5=[Poppy, Zilean, Brand, Seraphine, TahmKench]` | **(3) limitación conocida** | `Brand` (`peel: false`, `enchanter: false`, `antiDash: false`) sí recibió `−4.0 pts` por contradicción estructural (`KogMaw` con 33% de cobertura frente al dive rival), pero terminó #3 (`overall=58, sort=56.4`) porque `lane=69/100 (+7.6 pts)` vs `Rell` y `compDeltaBonus (+2.4 pts)` superaron la penalización. Además `hasAOEInitiation: true` lo hace entrar al pre-screen de 26 candidatos. No se modificaron pesos para no ocultar el fallo ni romper `R4`. |

> Nota adicional observada en `SUP-09`: `TahmKench` (#5) también recibió la penalización de cobertura sobre `KogMaw` pese a tener `Rescate aliado`.

## 2. T3 — Auditoría de razones causales (`src/engines/causalBasis.ts`)

- Se corrigieron **9 etiquetas mecánicas falsas positivas**:
  - **8 de `"Peel/desenganche"`** (auto-peel clasificado como peel de equipo): `Caitlyn (ADC)`, `Draven (ADC)`, `Gragas (TOP)`, `Jayce (TOP)`, `LeeSin (JUNGLE)`, `Quinn (TOP)`, `Tristana (ADC)`, `Vayne (TOP)`. Ahora se usa `isTeamDisengageOrPeelToolFromIR(ir, roleInfo)`.
  - **1 de `"Rescate aliado"`** (`deathPrevention` propio): `Tryndamere (TOP)`. Ahora se usa únicamente `ir.survivability.allyRescue`.
- Se corrigió además el llamado a `resolveParticipantRoleInfo` en `extractCanonicalBasis` (detectado por `npx tsc --noEmit`), que recibía argumentos sueltos en lugar del objeto `{ championId, role, roleConfirmed }`.
- **Casos verdaderos conservados:** `Lulu`, `Janna`, `Poppy` (`Peel/desenganche`); `Zilean`, `Renata` (`Rescate aliado`).
- **Quirks de capacidades documentados sin tocar IR/puntajes (para no mover el golden):**
  - `Fizz` tiene `inflatedResistancesTank = true` (se etiqueta como `"Frontline tanque"`).
  - `hasAOEInitiation` marca ~40 campeones incluyendo ultimates de daño en área puras (`Brand`, `MissFortune`, `Samira`, `Viktor`, `Vladimir`, `AurelionSol`).

## 3. T4 — Estabilidad de ranking (`scripts/test_ranking_stability.ts`)

40 drafts base perturbados:

| Perturbación | Resultado real | Diagnóstico |
|---|---|---|
| Intercambiar orden de 2 aliados | **0/40** violaciones | Invarianza exacta al orden de picks aliados. |
| Ban irrelevante fuera del top-5 | **5/40** cambios (`poke-jng-BLUE`, ban `Aatrox`) | Banear `Aatrox` (#6) desplaza el corte `prescreenSize = 26` en 1 puesto y mete a `Fizz` (con `inflatedResistancesTank = true`) directo en #3 (`[Poppy,Amumu,Malphite,Maokai,Volibear] → [Poppy,Amumu,Fizz,Malphite,Maokai]`, y en 1 variante `[...,Maokai] → [...,Nunu]`). |
| Pick rival extra asignado (umbral `≤2/5`) | OFF: **20/40** (media `2.73/5`) · `smoothComposition` ON: **25/40** (media `2.73/5`) | `smoothComposition` reduce la amplitud ante 1 support (`28.0 → 15.0 pts`), pero no reduce el recambio del top-5 cuando se agrega un cruce de línea rival real. |

- Observación arquitectónica: `getBuilderRecommendationsDeterministic` ignora picks rivales con `isAssigned: false`, que es como el mapeo LCU real suele entregar los picks enemigos sin rol confirmado.

## 4. T5 — Invariantes de rol y viabilidad (`scripts/test_role_viability_invariants.ts`)

Auditoría sobre `173 × 5 = 865` pares con el `ladderMeta.json` del repo:

- Invariantes duros en **PASS**: `0` picks `NON_VIABLE` recomendados; todo `primaryRole ∈ plausibleRoles`; ningún `plausibleRole` marcado `NON_VIABLE`.
- Inconsistencias entre tiers estructurales y `ladderMeta.json` (reportadas sin forzar cambios):
  - `ladderRoleViable=true` pero `NON_VIABLE` (**3**): `Katarina@ADC` (`937.1 / 4940.8`, `19.0%`), `Riven@ADC` (`351.6 / 4175.6`, `8.4%`), `Teemo@JUNGLE` (`105.4 / 1656.6`, `6.4%`). Posible ruido/lane-swap de ladder vs tier estructural.
  - `VIABLE_FLEX` con `ladderRoleWeight=0` (`n≥120`, **3**): `Malphite@JUNGLE` (`4.4%`), `Nasus@JUNGLE` (`2.4%`), `Nidalee@TOP` (`2.2%`).
  - `ladderRoleViable=true` pero ausente de `plausibleRoles` (`n≥120`, **69** pares, p. ej. `Ahri@TOP`, `Akshan@ADC`, `Anivia@ADC`, `Anivia@SUPPORT`, `Annie@TOP`, `Azir@TOP`, `Brand@TOP`).

## 5. Qué NO puede garantizar el motor con los datos actuales

- **No garantiza mayor tasa de victoria real.** En CI (`n=9709`, parches 16.23–16.24, muestra de desarrollo) la probabilidad actual acierta ~51.6% y su Brier (`0.24992`) no supera a predecir la tasa constante azul (`0.24974`).
- **El score contextual no separa picks ganadores de perdedores.** En `eval_recommender` (`n=800`, split temporal) `Δpct = +0.32 [−1.24, +1.88]`; solo el winrate del rol mostró señal (`+2.24 [+0.64, +3.84]`).
- **Las penalizaciones estructurales pueden ser tapadas por cruce de línea + `compDeltaBonus`** (como en `SUP-09` con `Brand`).
- **El pre-screen de 26 candidatos tiene efecto escalón**: un ban fuera del top-5 puede alterar el top-5 si hace entrar a un campeón con flag mecánico ruidoso (como `Fizz`).
- **Las asignaciones de rol rival con `isAssigned: false` no entran al cálculo del recomendador** hasta confirmarse el rol.
- **Ninguna mejora de `winProbShrink`, `noDoubleCount` ni `smoothComposition` está demostrada**: siguen desactivadas por defecto y pendientes de medición en CI (`docs/engine-milestones.md`).
