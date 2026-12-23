# Evaluación del recomendador del overlay (eval_recommender)

Workflow: `recommender-eval.yml`. Corte temporal: los baselines entrenan con el 80 % más antiguo de las partidas y se evalúa el resto (sin solapamiento; `splitTrainTest`). Métrica clave: **Δ percentil = percentil medio de los picks reales de equipos ganadores − perdedores**, pareado por partida, IC95 %. Si el recomendador fuera informativo, los ganadores deberían rankear más alto. Todas las cifras son de la muestra de desarrollo (Diamante+, parches 16.23–16.24).

## Resultados (2026-12-21)

| Ranker | Δ percentil (ganador − perdedor) | Lectura |
|---|---|---|
| Motor actual | +0,46 pp [−0,11, +1,04] (n=3000) · +0,32 pp [−0,39, +1,03] (n=2000) | Sin señal demostrada |
| Winrate de rol (contraído) | +1,47 pp [+0,78, +2,16] (n=3000) · +2,13 pp [+1,24, +3,03] (n=2000) | Señal real, chica |
| Azar / popularidad | ≈ 0 | Sin señal |
| Híbrido 50 % winrate + 50 % motor (rangos sobre todo el pool) | +1,50 pp [+0,78, +2,22] (n=3000) · +2,05 pp [+1,17, +2,93] (n=2000) | Igual que el winrate solo; mayor acuerdo con picks reales (percentil 61–63 % vs 56–58 %) |
| Motor con `winrateBlend` integrado (0,25 / 0,5) | +0,37 / +0,46 pp, no significativo | No reproduce el híbrido (ver abajo) |

## Conclusiones

1. **La única señal que separa picks ganadores de perdedores es la fuerza del campeón en su rol.** El puntaje contextual del motor (composición, matchup, necesidades) no agrega discriminación medible.
2. **El pre-screen limita la evaluación**: el motor solo puntúa 26 candidatos y el pick real cae en ese listado el ≈ 36 % de las veces; fuera del listado cuenta como posición neutra, y por eso el `winrateBlend` integrado no capta la señal que el híbrido sobre todo el pool sí capta. Para aprovechar el winrate hay que puntuar todo el pool (≈ 136 campeones; costo estimado ~0,3–0,5 s por actualización) o ranquear el resto por winrate.
3. **Error corregido:** la primera corrida de CI mostró Δ = +32 pp para el winrate de rol: era fuga (los baselines entrenaban con las mismas partidas de prueba). Corregido en `5c10649`; ahora hay un test de no solapamiento.
4. **Features por atributos (H1/H3, `src/research/attributeFeatures.ts`)**: log-loss +0,0011 ± 0,0020 contra el motor recalibrado, es decir no mejoran (hipótesis refutada con su propio criterio de falsación).

## Lo que sigue
- Probar el híbrido sobre pool completo con el motor puntuando todos los candidatos (con presupuesto de latencia) y con un holdout nuevo.
- `winrateBlend` queda **apagado por defecto** (salida idéntica verificada). No activar hasta que una variante supere al winrate solo con IC.

## Experimento final: motor puntuando todo el pool (n=800, run 50848490044)

Opción opt-in `prescreenSize=173` (default 26): el motor puntúa los 173 campeones (256 ms/pick, 99 % cobertura).

| Ranker | Δpct [IC95] |
|---|---|
| Motor, pool completo | +0,32 [−1,24, +1,88] n.s. |
| Winrate por rol (solo) | +2,24 [+0,64, +3,84] |
| Híbrido 25 % WR | +0,92 n.s. |
| Híbrido 50 % WR | +1,57 [+0,08, +3,06] |
| Híbrido 75 % WR | +2,02 [+0,45, +3,59] |

Conclusión: aun puntuando todo el pool, el score contextual del motor no separa picks ganadores de perdedores; solo el winrate por rol lo hace (efecto pequeño, ~+1,5 a +2 pp). `winrateBlend` y `prescreenSize` siguen apagados por defecto. El overlay muestra el winrate de rol como dato observacional (chip `overlay-role-wr`), sin reordenar.

## Opciones opt-in de Gemini (n=800, run 50918995270, parches 16.23/16.24)

| Variante | Δpct [IC95] |
|---|---|
| Motor actual | +0,76 [−0,34, +1,85] n.s. |
| Motor + noDoubleCount | +0,73 [−0,36, +1,82] n.s. |
| Motor + smoothComposition | +0,75 [−0,34, +1,85] n.s. |
| Motor + ambas | +0,75 [−0,34, +1,83] n.s. |
| Winrate de rol | +2,24 [+0,64, +3,84] |

Conclusión: ninguna de las dos opciones cambia el resultado (diferencia ≤0,03 pp, muy por dentro del IC). No hay evidencia para activarlas; siguen OFF. Tampoco empeoran. Su justificación, si la hay, es de coherencia (doble conteo, escalones), no de predicción. Nota: el motor solo tiene señal significativa en ADC (+2,99 [+0,65, +5,32]); en los demás roles el IC cruza 0.

## Señal por componente y por rol (role-signal, run 50977409935, n≈400 por rol, prescreenSize=173)

Δpct (ganador−perdedor) con IC95 pareado. El motor completo (TOTAL_SORT_SCORE) no es significativo en ningún rol: TOP −0,57, JUNGLE −1,16, MID −2,23, ADC −0,53, SUPPORT +2,00 (todos con IC que cruza 0). El +2,99 que se vio en ADC con el top-26 no se sostiene al puntuar el pool completo.

Único componente con IC que no cruza 0: MID COMP_VALUE/COMP_DELTA = −3,78 [−7,25, −0,30] (señal inversa). Con ~30 comparaciones (6 componentes × 5 roles) se espera ~1,5 falsos positivos al 95 %: es una pista a replicar en una muestra aparte, no una conclusión. No se cambió nada por esto.

## engine-research (run 50977413071, 2026-12-22)

Backtest sin fuga: acierto 51,6 % ± 1,0 (n=9709), señal significativa contra 50 %. Ninguna de las 10 variantes de ideas supera al motor actual (varias son "PEOR" por z). Pesos línea/composición: 52,6–53,0 % en prueba para todos los pesos, empate estadístico.

## Opciones de Gemini, ronda 2 (n=800, run 50984246684)

| Variante | Δpct [IC95] |
|---|---|
| Motor actual | +0,76 [−0,34, +1,85] |
| + strictAoeInitiation | +0,69 [−0,40, +1,79] |
| + flexRolesFromLadder (41 pares) | −0,08 [−1,06, +0,91] |
| + flexRolesFromLadder + secundarios (69 pares) | −0,34 [−1,31, +0,63] |

Ninguna mejora al motor; los dos flex lo dejan en cero o ligeramente peor (no significativo). Siguen OFF y no hay evidencia para activarlas. Híbridos: sin cambios respecto de lo ya documentado (50 % sobre pool completo +1,57; 75 % +2,02; top-26 +2,19 a +2,23).

## Ronda 3 (n=800, run 51008428975, 22/12)

| Variante | Δpct [IC95] |
|---|---|
| Winrate de rol (referencia) | +2,24 [+0,64, +3,84] |
| + cruce directo de línea | +2,64 [+0,67, +4,60] |
| + sinergia con aliados | +2,54 [+0,66, +4,42] |
| + cruce + sinergia | +2,98 [+0,92, +5,04] |
| Motor + compWeight MID=0 / MID=0,5 / todos=0,5 | +0,73 / +0,75 / +0,75 (n.s.) |

- `compWeight` no cambia nada medible: la señal inversa de MID COMP_VALUE vista en role-signal no se replica como efecto sobre el ranking final. Se descarta como hipótesis accionable.
- Cruce y sinergia dan puntos centrales mayores que el winrate solo (+0,3 a +0,7 pp), pero los intervalos se solapan casi por completo: no hay evidencia de que superen al winrate de rol. No se comparó de forma pareada contra el winrate (pendiente).
- Limitación de la métrica para estos dos rankers: se enmascara 1 pick de un draft completo, así que el rival de línea y los aliados casi siempre están visibles; en un draft real esa información llega al final. El efecto en uso real será menor que el medido.
- No se conecta ninguno de los dos al producto.

## Evaluación pareada y visibilidad parcial (T3)

- **`evaluatePaired(nameA, nameB, ...)`** (`src/research/recommenderEval.ts`): calcula por partida la diferencia pareada `(Δpct_A − Δpct_B)` con IC95% reutilizando `pairedDiffCI95`. `scripts/eval_recommender.ts` reporta 5 comparaciones directas: `winrate vs wr+lane`, `winrate vs wr+synergy`, `winrate vs wr+lane+synergy`, `engine vs hybrid 75%`, y `hybrid 75% vs winrate`.
- **Visibilidad parcial (`revealK` ∈ `{0, 3, 6, 9}`):** `src/data/ladderDrafts.json` solo almacena `{b:[5], r:[5], w, t}` sin orden real de elecciones. Por eso `buildMaskedDraft` usa una máscara determinista `revealK` con semilla fija (`hashSeed(entry.id|side|role, seed)`) que revela exactamente `k` de los otros 9 picks y nunca revela el pick evaluado, permitiendo medir cuánto depende cada ranker del contexto visible del draft.
- **Limitación:** el orden sintético no replica el orden real de cola clasificatoria (bans, flex picks, respuesta al pick rival). Las cifras de `revealK` en `ladderDrafts.json` son solo validación de pipeline; las conclusiones requieren correr `eval_recommender` en CI con `.cache/ladder`.

## Contracción adicional y rankers híbridos con relaciones (U3 / U4, solo eval)

- **`edgeShrinkK` (OFF = `0`):** en `src/companion/recommendMode.ts` (`ladderChampionEdgeWithShrink`) y `src/research/recommenderEval.ts` (`makeRoleWinrateRanker(..., { extraShrinkK })`). Derivada de `ladderChampionEdge` (`K=40`, `minGames=30`), aplica `K_total = 40 + k` hacia `0.5`. En `scripts/eval_recommender.ts` se agregan variantes `k ∈ {10, 30, 100}` y `evaluatePaired` contra `hybrid 75%` base.
- **`hybrid75+lane` y `hybrid75+lane+synergy`:** combinan 75 % rango de `makeRelationRanker` / 25 % rango del motor. Se evalúan de forma pareada contra `hybrid 75%` y contra `winrate`, y se incluyen en el barrido `revealK ∈ {0, 3, 6, 9}`.
- **Ventanas temporales (`buildTemporalWindows`):** agrupa por parche cuando hay `≥2` parches con `≥10` partidas cada uno, o divide cronológicamente en hasta `3` ventanas no solapadas cuando hay un solo parche. Todo queda pendiente de correr en CI con `.cache/ladder`.



## Dos niveles de muestra (`--max` y `--max-fast`)

Subir n con el motor es caro (~100 ms por pick; 800 partidas ≈ 1 h 45 min, cerca del límite de 120 min del workflow). Los rankers **sin motor** (winrate de rol, +cruce, +sinergia, contracción, azar, popularidad) cuestan microsegundos, así que se evalúan con muchas más partidas:

- `--max N`: partidas para el motor y los híbridos (los que lo usan). Es una submuestra uniforme y determinista (`sampleEvenly`) del nivel rápido, no las primeras N, para cubrir todo el período de prueba.
- `--max-fast M` (por defecto = `--max`, comportamiento anterior): partidas para winrate, winrate+cruce, winrate+sinergia, ambos, azar, popularidad, y la variante sin motor del barrido `revealK`. Con ~24 000 partidas de prueba el IC95% baja de ±1,5 pp (n=800) a ~±0,3 pp, que es lo necesario para distinguir winrate de winrate+cruce/sinergia.
- Los pares que involucran motor/híbridos se comparan sobre la misma submuestra del motor; los pares sin motor, sobre todas las rápidas. Nunca se mezclan muestras distintas dentro de una comparación pareada.
- Ventanas temporales: hasta 6 con `--max-fast` > `--max`; el motor usa su propia submuestra por ventana.
- El workflow `recommender-eval` corre solo al terminar el refresco semanal del ladder (lunes) con `max=800`, `max_fast=20000`; también manual con esos inputs.

## Resultado con el set de prueba completo (run 51346093819, 12 shards, 2026-12-23)

Caché: 40.147 partidas crudas del ladder (parches 16.23 y 16.24 en el etiquetado de Riot = 26.23/26.24). Corte temporal: entrenamiento con las 22.479 partidas anteriores al 2026-12-04, prueba con las 9.709 posteriores (motor: 9.600, 12 shards disjuntos). Las "83.887 partidas" de `ladderMeta.json` son agregados de tres parches, no partidas crudas disponibles. Δpct = percentil medio de los picks de ganadores menos el de perdedores (pareado, IC95%).

| Ranker | Δpct (IC95%) |
|---|---|
| Motor actual | +0,14 pp [−0,17, +0,45] (no concluyente) |
| Motor, pool completo | +0,57 pp [+0,12, +1,02] |
| Winrate de rol | +1,28 pp [+0,95, +1,62] |
| Winrate + cruce de línea | +1,56 pp [+1,02, +2,11] |
| Winrate + sinergia | +1,08 pp [+0,57, +1,58] |
| Winrate + cruce + sinergia | +1,52 pp [+0,95, +2,09] |
| Híbrido 75 % (top-26) | +1,22 pp [+0,88, +1,57] |
| Híbrido 75 % + edgeShrink k=100 | +1,50 pp [+1,08, +1,91] |
| Azar / Popularidad | −0,00 / +0,04 (sin efecto, como se espera) |

Comparaciones pareadas (A − B):
- Híbrido 75 % vs motor: +1,08 pp [+0,72, +1,45] a favor del híbrido (significativo).
- Híbrido 75 % vs winrate: −0,04 pp [−0,13, +0,05]: indistinguibles. El motor no aporta nada medible sobre el winrate de rol.
- edgeShrink sobre híbrido 75 %: k=10 +0,06, k=30 +0,13, k=100 +0,27 pp [+0,18, +0,37] (significativo; k=100 es el valor del overlay).
- winrate vs +cruce / +sinergia / +ambos: −0,28 [−0,77, +0,21], +0,21, −0,24: no concluyente.
- Visibilidad parcial: la ventaja de +cruce y +sinergia crece con los picks visibles (k=0: igual al winrate; k=9: +0,27 pp), pero sigue sin ser concluyente.
- Ventanas por parche: 16.23 (n=8.149) winrate +1,45 pp, +cruce +1,80; 16.24 (n=1.560) winrate +0,41, +cruce +0,32. **El efecto en el parche más nuevo es ~3 veces menor**: la señal del winrate de rol no es estable entre parches.

Win rate del equipo según el rango de su pick real (criterio del benchmark de winrate.gg): top1 entre 46,8 % y 54,6 % según el ranker (n entre 216 y 7.828, IC95% de ±3 a ±7 pp), top10 entre 49,9 % y 51,9 %. Ningún ranker se acerca al 58,7 % que cita ese benchmark; las muestras de top1 son chicas y los intervalos amplios.

Lectura: lo que se puede afirmar es una mejora real pero chica (≈ +1,3 a +1,6 pp de Δpct) sobre azar y popularidad, atribuible al winrate de rol; el motor determinista no la mejora. Un objetivo de 60 % de aciertos no es alcanzable con esta métrica ni con estos datos.
