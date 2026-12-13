# Etapa 1B — Informe de Validación Universal del Corpus (173 Campeones)

**Estado:** Cierre de Etapa 1B (detenido antes de iniciar Etapa 2 / `CanonicalChampionIR` y refactors estratégicos).  
**Versión Data Dragon verificada:** `16.24.1` (`173` campeones, `865` slots `P/Q/W/E/R`).

---

## F. Separación Epistémica Obligatoria

Pasar pruebas estructurales y de invariantes **no** demuestra validez estratégica ni capacidad predictiva empírica. Cada afirmación de esta etapa queda estrictamente acotada a su capa:

1. **Cobertura de datos (`PARTIAL_WITH_EXPLICIT_GAPS`)**: Los 173 campeones y 865 habilidades disponen de registro verificable y trazabilidad de procedencia, pero **0** campeones están 100% verificados sin lagunas ni conflictos porque persisten variables `{{...}}` de tooltip sin evaluar, `roamPressure = UNKNOWN` en todo el corpus y `COMMUNITY_DRAGON` sigue `NO_DISPONIBLE`.
2. **Corrección mecánica (`VERIFIED_WITH_OPEN_CONFLICTS`)**: Las distinciones `DASH` vs `BLINK`, `CLEANSE` vs `UNSTOPPABLE` vs `TOTAL_IMMUNITY`, `SHIELD` vs `HEAL`, `SELF_PROTECTION` vs `ALLY_PROTECTION`, `ANTI_DASH_ZONE` vs `GROUNDING` y propagación conservadora de incertidumbre están verificadas en las 8 propiedades (`B1–B8`), las 6 relaciones metamórficas (`C1–C6`) y 7/7 mutantes eliminados. Persisten 71 contradicciones cruzadas abiertas documentadas sin ocultar.
3. **Corrección de interacciones (`VERIFIED_CAUSAL_CORE`)**: `deriver.ts` (`9/9` clases causales cubiertas) y `evaluateAllMechanicalInteractions` (`38` tipos observados) eliminan doble conteo, mantienen simetría Azul/Rojo e invariancia al orden de slots (`evaluateCompositionValue` y `scanBoardInteractions` canonizados en Etapa 1B) y degradan confianza cuando faltan fuentes.
4. **Corrección estratégica (`OUT_OF_SCOPE_IN_STAGE_1B`)**: La calibración estratégica de largo alcance entre arquetipos y valoraciones globales de draft corresponde a etapas posteriores y **no** se infiere de que los tests estructurales pasen.
5. **Capacidad predictiva empírica (`OUT_OF_SCOPE_IN_STAGE_1B`)**: No se afirma precisión predictiva de winrate real en partidas futuras a partir de propiedades mecánicas o cobertura combinatoria.

---

## G. Criterios de Aceptación y Resultados Verificados

### G.1 — Porcentaje del corpus verificado con precisión (`173` campeones / `865` habilidades)
- **Campeones auditados con registro completo:** `173 / 173` (`100%`).
- **Campeones 100% `VERIFIED` sin lagunas ni conflictos:** `0 / 173` (clasificación honesta: todos tienen campos parciales/pendientes).
- **Campeones parciales/pendientes:** `173 / 173`.
- **Campos de campeón (`12 categorías × 173 = 2076`):** `VERIFIED: 946 (45.6%)`, `PARTIALLY_VERIFIED: 894 (43.1%)`, `UNKNOWN: 173 (8.3% — roamPressure)`, `CONFLICTING: 63 (3.0%)`.
- **Slots de habilidad (`5 slots × 173 = 865`):** `VERIFIED: 1`, `PARTIALLY_VERIFIED: 735`, `UNKNOWN: 115`, `CONFLICTING: 14`.

### G.2 — Errores reales detectados y corregidos (14 correcciones confirmadas)
1. **Extractor léxico (`textFacts.ts`)**: exclusión de tags de daño usados en aumentos de estadística, recuperación de maná, mitigación o autocoste (`Locke W`, `Nilah W`, `Yuumi E`, `Vayne R`, `Naafiri W`).
2. **Extractor léxico (`textFacts.ts`)**: ampliación de regla general `BLINKS_SELF` para `Ekko E/R`, `Evelynn R`, `Fiddlesticks R`, `Leblanc W`, `Lissandra E`, `Viego R`, `Zed W/R` sin confundir nombres propios ni teletransportes solo aliados.
3. **Semántica de zonas (`abilityModels.ts`)**: separación `ANTI_DASH_ZONE` (`Poppy W`, intercepta dashes en vuelo) vs `GROUNDING` (`Cassiopeia W`, `Singed W`, prohíbe iniciar desplazamiento).
4. **Silencios obsoletos (`kassadin`, `viktor`)**: eliminación de `SILENCE` / `hasSilence=true` en `Kassadin Q` y `Viktor R` (solo interrumpen canalizaciones).
5. **Rework de `Naafiri`**: actualización de `W=SLOW` obsoleto a `W=UNTARGETABLE` (*The Call of the Pack*) y `R=SLOW` + daño físico (*Hounds' Pursuit*).
6. **`Ivern`**: `utility.createsTerrain=false` (crea arbusto, no terreno sólido) y añadido `KNOCKUP` en `R` (*Daisy!*).
7. **`Darius`**: añadido `hasKnockup=true` conforme a *Apprehend (E)* en Data Dragon.
8. **Omisiones `ERROR_DEL_PERFIL` (`camille:R`, `karma:R`, `ornn:W`, `quinn:E`, `zac:R`)**: resueltas las 5 (`ERROR_DEL_PERFIL: 0`).
9. **Movilidad blink (`ambessa`, `aurora`, `masteryi`, `pyke`, `shen`, `twistedfate`, `yasuo`)**: `mobility.hasBlinks=true`.
10. **`Azir` alcance base**: corregido de `525` a `550` conforme a Data Dragon `16.24.1`.
11. **Perfiles de daño (`gwen`, `karma`, `shyvana`, `zaahen`)**: alineados tipos mágico/verdadero con Data Dragon.
12. **`Janna W` sentinel corrupto (`build_ddragon_knowledge.ts`)**: detectado por propiedad `B2` (`range=[4294967295,...]`, overflow `uint32` en Data Dragon `16.24.1`); suprimido el vector numérico inválido y marcado `rangeSentinelInvalid: true`.
13. **`Renata Glasc` rescate a aliados (`capabilities4.ts`)**: detectada por propiedad `B6` la ausencia de `hasDeathPrevention=true` y `hasAllyRescue=true` pese a *Bailout (W)*.
14. **Dependencia del orden de slots (`compositionValueEngine.ts` y `deriver.ts`)**: detectada por relación metamórfica `C2` variación de `compositionValue` (p. ej. `33` vs `34`, `39` vs `41`) y desempates en `scanBoardInteractions` al permutar el array de entrada; canonizado el orden de participantes y campeones antes de evaluar.

### G.3 — Discrepancias abiertas conocidas (sin ocultar)
- **110** habilidades con discrepancia documentada en `ddragonDiscrepancies.json` (`129` ítems totales: `0` `ERROR_DEL_PERFIL`, `0` `DATO_DESACTUALIZADO`, `14` `REQUIERE_VERIFICACION`, `51` `DIFERENCIA_DE_ALCANCE`, `52` `EFECTO_IMPLICITO_O_CONDICIONAL`, `12` `TOOLTIP_INCOMPLETO`).
- **71** contradicciones cruzadas abiertas entre `CAPABILITY_REGISTRY`, `ABILITY_PROFILES` y `DDRAGON_FACTS` (p. ej. `TahmKench R` supresión ausente en tag de tooltip DD, `Bard R`/`Lissandra R` invulnerabilidad/stasis vs self-cast, diferencias de fuentes por habilidad de daño en pasivas/formas).

### G.4 — Propiedades sin evidencia suficiente (`UNKNOWN` / parcial)
- `roamPressure`: `173 / 173` campeones explícitamente `UNKNOWN`.
- `durabilityHealingShields` y `effectConditionsDurationRange`: `173 / 173` parciales por placeholders `{{...}}` en tooltips oficiales y `COMMUNITY_DRAGON = NO_DISPONIBLE`.
- `waveclearPrioritySiegeSplit`: `173 / 173` parciales por depender de priors analíticos de línea + `roamPressure` vacío.
- `115 / 865` slots de habilidad marcados `UNKNOWN` (pasivas sin hechos mecánicos ni rango/CD estructurado en DD).

### G.5 — Propiedades invariantes y metamórficas cumplidas
- **Property-Based Suite (`B1–B8`)**: `8/8` propiedades verificadas (`173` campeones, `60` drafts 5v5 válidos aleatorios, `1500` pares mecánicos).
- **Metamorphic Suite (`C1–C6`)**: `6/6` relaciones metamórficas verificadas (`96` ejecuciones cubriendo inversión Azul/Rojo, invariancia a permutación de slots, degradación de confianza/eliminación de hechos sin certeza falsa, sustitución de perfil equivalente, perturbaciones cosméticas/bans en tableros cerrados y perturbaciones causales dirigidas).

### G.6 — Cobertura combinatoria (`Covering Arrays`)
- **Total ejecutado:** `2,184` drafts válidos (`2,104` completos + `80` parciales) generados por covering array greedy sin tope artificial de 300–350.
- **Dimensiones cubiertas:**
  - Campeones y slots viables: `235/235` (`100%`), `173/173` campeones.
  - Matchups de carril viables (`TOP/JUNGLE/MID/ADC/SUPPORT`): `5,617/5,617` (`100%`).
  - Sinergias `ADC+SUPPORT` viables: `1,327/1,328` (`99.92%`, único no cubierto: `Nilah+Velkoz`).
  - Pares de campeones aliados rol-compatibles: `12,131/13,487` (`89.95%`); enemigos: `13,979/14,878` (`93.96%`).
  - Interacciones causales (`deriver.ts`): `9/9` (`100%`) + `38` tipos en `mechanicalInteractions.ts`.
  - Amenazas y respuestas defensivas: `9/9` (`100%`).
  - Combinaciones de arquetipos: `49/49` enfrentamientos (`100%`) y `21/21` pares intra-equipo.
  - Drafts parciales: `4/4` profundidades (`2, 4, 6, 8` picks) con `22` flex sin asignar.
  - Flex picks en todos sus roles viables: `116/116` (`100%`).

### G.7 — Mutantes detectados vs sobrevivientes (en copias aisladas)
- **Aislamiento:** copias temporales en `os.tmpdir()` eliminadas en `finally {}` sin modificar código fuente de producción.
- **Resultado:** **`7 / 7` mutantes eliminados (`100%`)**, `0` sobrevivientes:
  - `M1_BLINK_TO_DASH`: KILLED
  - `M2_CLEANSE_TO_IMMUNE`: KILLED
  - `M3_SHIELD_TO_HEAL`: KILLED (requirió endurecer `B5` sobre `Soraka/Vladimir/Aatrox/Warwick/Zac` vs `Shen/Sett/TahmKench`)
  - `M4_UNSTOPPABLE_GLOBAL`: KILLED
  - `M5_ALTERED_RANGE`: KILLED (requirió añadir verificación cruzada triple en `B2` entre `CANONICAL_ATTACK_RANGES`, `CAPABILITY_REGISTRY` y Data Dragon)
  - `M6_DUPLICATE_INTERACTION`: KILLED
  - `M7_SELF_TO_ALLY_PROTECTION`: KILLED

---

## Veredicto de Cierre de Etapa 1B
**APROBADO PARA CERRAR ETAPA 1B.** Los entregables A–G están implementados, verificados sin falsificación de cobertura ni modificación de golden fixtures de Etapa 1A. El desarrollo queda detenido explícitamente antes de la **Etapa 2 (`CanonicalChampionIR` completo)**.
