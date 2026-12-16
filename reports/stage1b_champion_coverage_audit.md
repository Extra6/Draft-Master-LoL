# Stage 1B — Auditoría Universal de Cobertura (173 Campeones / 865 Habilidades)

- **Fecha:** 2026-12-16T03:27:11.924Z
- **Data Dragon:** 16.24.1
- **Campeones auditados (registro verificable):** 173 / 173
- **Habilidades auditadas (P/Q/W/E/R):** 865 / 865
- **1. Campeones 100% verificados sin lagunas ni conflictos:** 0
- **2. Campeones pendientes o parciales:** 173
- **3. Habilidades con discrepancias registradas:** 111
- **4. Contradicciones entre fuentes detectadas:** 92
- **5. Errores reales detectados y corregidos en Etapa 1B:** 14

## Totales por estado de clasificación

- **Campos de campeón (12 categorías × 173 = 2076):** {"VERIFIED":1032,"PARTIALLY_VERIFIED":787,"UNKNOWN":173,"CONFLICTING":84}
- **Slots de habilidad (5 slots × 173 = 865):** {"VERIFIED":1,"PARTIALLY_VERIFIED":736,"UNKNOWN":114,"CONFLICTING":14}

## Campos con evidencia insuficiente o parcial en el corpus

- `waveclearPrioritySiegeSplit`: 173 / 173 campeones
- `roamPressure`: 173 / 173 campeones
- `effectConditionsDurationRange`: 173 / 173 campeones
- `provenanceAndConfidence`: 173 / 173 campeones
- `durabilityHealingShields`: 129 / 173 campeones
- `damageProfile`: 108 / 173 campeones
- `appliedCC`: 62 / 173 campeones
- `protectionAndDefensiveStates`: 24 / 173 campeones
- `mobilityAndGeometry`: 22 / 173 campeones
- `peelDisengageAndRescue`: 7 / 173 campeones

## Errores detectados y corregidos en Etapa 1B

- **textFacts.ts (extractFacts)** (EXTRACTOR_FALSE_POSITIVE): Excluded non-damage uses of Riot damage tags (stat gains like Attack Damage, Mana restoration, damage-taken reduction, and self-cost damage like Locke W / Nilah W / Yuumi E / Vayne R / Naafiri W).
- **textFacts.ts (extractFacts)** (EXTRACTOR_RECALL): Expanded general linguistic self-blink/teleport rules to cover Ekko E/R, Evelynn R, Fiddlesticks R, Leblanc W, Lissandra E, Viego R, and Zed W/R while excluding Flash Frost/Flash Bomb nouns and ally-only teleports.
- **abilityModels.ts (fromProfile)** (SEMANTIC_TAXONOMY): Separated ANTI_DASH_ZONE (mid-flight dash interception: Poppy W) from GROUNDING (blocks dash initiation in area: Cassiopeia W, Singed W) so grounding pools do not claim mid-flight dash interception.
- **kassadin (AP + CAP) & viktor (CAP)** (OUTDATED_KIT_FACT): Removed incorrect SILENCE / hasSilence=true from Kassadin Q and Viktor R; in Data Dragon 16.24.1 both abilities interrupt channels without applying Silence.
- **naafiri (AP + CAP)** (REWORK_MISMATCH): Updated Naafiri from pre-rework W=SLOW to 16.24.1 W=UNTARGETABLE (The Call of the Pack) and R=SLOW + physical damage (Hounds' Pursuit).
- **ivern (AP + CAP)** (KIT_OMISSION_AND_TERRAIN_ERROR): Set Ivern utility.createsTerrain=false (Brushmaker creates brush, not impassable terrain) and added Daisy! (R) KNOCKUP state to ability profile.
- **darius (CAP)** (CAPABILITY_OMISSION): Set Darius crowdControl.hasKnockup=true matching Apprehend (E) Data Dragon <status>Knocking Up</status>.
- **camille:R, karma:R, ornn:W, quinn:E, zac:R (AP)** (PROFILE_OMISSIONS): Resolved all 5 ERROR_DEL_PERFIL omissions flagged by audit_ddragon_discrepancies (DISPLACEMENT on Camille R, Ornn W Brittle, Quinn E, Zac R; conditional ROOT on Karma R).
- **ambessa, aurora, masteryi, pyke, shen, twistedfate, yasuo (CAP)** (MOBILITY_OMISSION): Set mobility.hasBlinks=true matching official teleport/blink abilities across Data Dragon.
- **azir (CAP + CANONICAL_ATTACK_RANGES)** (OUTDATED_STAT): Updated Azir base attackRange from 525 to 550 matching Data Dragon 16.24.1.
- **gwen, karma, shyvana, zaahen (CAP)** (DAMAGE_PROFILE_OMISSION): Aligned Gwen Q magic, Karma R magic, Shyvana Q Dragon Form true damage, and Zaahen E %HP magic damage with Data Dragon 16.24.1.
- **build_ddragon_knowledge.ts (Janna:W range sentinel)** (CORRUPT_NUMERIC_SENTINEL): Detected Janna W Zephyr raw range=[4294967295,...] (uint32 overflow sentinel in Data Dragon 16.24.1) via B2 property check; suppressed invalid numeric range array and flagged rangeSentinelInvalid instead of propagating corrupt range telemetry.
- **renata (CAP)** (ALLY_RESCUE_OMISSION): Detected missing defensive.hasDeathPrevention=true and defensive.hasAllyRescue=true on Renata Glasc via B6 property invariant (already flagged hasDeathDelay=true in AP and CURATED renata:W Bailout).
- **compositionValueEngine.ts (evaluateCompositionValue) & deriver.ts (scanBoardInteractions)** (ORDER_DEPENDENCE_BUG): Detected via C2 metamorphic testing that evaluateCompositionValue and scanBoardInteractions depended on input array order (changing compositionValue e.g. 33 vs 34 / 41 vs 39 and tie-break pair ordering on identical 5v5 rosters with permuted slot arrays); canonicalized participant/champion ordering before evaluation.

## Contradicciones abiertas entre fuentes (top 60 de 92)

- **Aatrox** [damageProfile]: magic: P presente en DD pero ausente en cap.damageProfile.sources
- **Ahri** [appliedCC]: discrepancias DD: E:SLOW:REQUIERE_VERIFICACION
- **Akali** [damageProfile]: physical: cap=[R] vs dd=[]
- **Akshan** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Amumu** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Aphelios** [appliedCC]: discrepancias DD: Q:SLOW:REQUIERE_VERIFICACION
- **Aphelios** [damageProfile]: physical: cap=[Q,R] vs dd=[R]
- **Aphelios** [damageProfile]: magic: cap=[Q] vs dd=[]
- **Azir** [appliedCC]: hasKnockup cap=true vs ap/dd
- **Bard** [protectionAndDefensiveStates]: hasInvulnerability cap=true vs ap=false dd=[]
- **Briar** [damageProfile]: physical: cap=[Q,W,R] vs dd=[Q,W]
- **Caitlyn** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Caitlyn** [damageProfile]: physical: cap=[Q,R] vs dd=[Q,W,R]
- **Corki** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Darius** [mobilityAndGeometry]: hasDashes cap=false (and hasLinearCharge=false) vs ddSelfDashSlots=[R]
- **Diana** [appliedCC]: hasKnockup cap=true vs ap/dd
- **Ekko** [damageProfile]: magic: cap=[Q,E,R] vs dd=[Q,W,E,R]
- **Evelynn** [damageProfile]: magic: cap=[Q,E,R] vs dd=[Q,W,E,R]
- **Gangplank** [damageProfile]: physical: cap=[Q,E] vs dd=[E]
- **Gangplank** [damageProfile]: true: cap=[] vs dd=[R]
- **Gnar** [damageProfile]: physical: cap=[Q,W,E,R] vs dd=[Q,E,R]
- **Heimerdinger** [damageProfile]: magic: cap=[Q,W,E,R] vs dd=[W,E,R]
- **Hwei** [damageProfile]: magic: cap=[Q,E,R] vs dd=[Q,W,E,R]
- **Illaoi** [damageProfile]: physical: cap=[Q,W,E,R] vs dd=[Q,W,R]
- **Jax** [damageProfile]: physical: cap=[Q,E] vs dd=[Q]
- **Jax** [damageProfile]: magic: cap=[W,R] vs dd=[W,E,R]
- **Jayce** [damageProfile]: physical: cap=[Q,W] vs dd=[Q]
- **Kalista** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Kalista** [appliedCC]: hasKnockup cap=true vs ap/dd
- **Kalista** [damageProfile]: magic: cap=[W,R] vs dd=[W]
- **Kled** [appliedCC]: hasKnockup cap=true vs ap/dd
- **Kled** [damageProfile]: physical: cap=[Q,W,E,R] vs dd=[Q,W,E]
- **Kled** [damageProfile]: magic: cap=[] vs dd=[R]
- **KSante** [appliedCC]: hasKnockup cap=true vs ap/dd
- **KSante** [damageProfile]: true: cap=[] vs dd=[W]
- **Lillia** [damageProfile]: magic: cap=[Q,W,E,R] vs dd=[Q,W,E]
- **Lissandra** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Lissandra** [protectionAndDefensiveStates]: hasInvulnerability cap=true vs ap=false dd=[]
- **Locke** [damageProfile]: magic: cap=[Q,W,E,R] vs dd=[Q,E,R]
- **Maokai** [appliedCC]: hasKnockup cap=true vs ap/dd
- **Mel** [damageProfile]: magic: cap=[Q,E,R] vs dd=[Q,W,E,R]
- **MonkeyKing** [damageProfile]: magic: cap=[W,E] vs dd=[E]
- **Mordekaiser** [damageProfile]: magic: cap=[Q,E,R] vs dd=[Q,E]
- **Nautilus** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Neeko** [mobilityAndGeometry]: hasDashes cap=false (and hasLinearCharge=false) vs ddSelfDashSlots=[R]
- **Nidalee** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Nidalee** [damageProfile]: magic: cap=[Q,W,E] vs dd=[Q,W]
- **Nocturne** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Orianna** [appliedCC]: discrepancias DD: R:KNOCKUP:REQUIERE_VERIFICACION
- **Pantheon** [damageProfile]: physical: cap=[Q,W,E] vs dd=[Q,W,E,R]
- **Poppy** [appliedCC]: discrepancias DD: E:DISPLACEMENT:REQUIERE_VERIFICACION
- **Pyke** [damageProfile]: physical: cap=[Q,E] vs dd=[Q,E,R]
- **Pyke** [damageProfile]: true: cap=[R] vs dd=[]
- **Qiyana** [damageProfile]: magic: cap=[] vs dd=[W]
- **Rakan** [appliedCC]: discrepancias DD: R:SLOW:REQUIERE_VERIFICACION
- **Rammus** [mobilityAndGeometry]: hasDashes cap=true vs ddSelfDashSlots=[] and modelSelfDash=false
- **Rammus** [damageProfile]: magic: cap=[Q,W,R] vs dd=[Q,W,E,R]
- **RekSai** [damageProfile]: physical: cap=[Q,W,E,R] vs dd=[Q,E,R]
- **RekSai** [damageProfile]: magic: cap=[Q] vs dd=[]
- **Rengar** [damageProfile]: physical: cap=[Q,E] vs dd=[Q,E,R]