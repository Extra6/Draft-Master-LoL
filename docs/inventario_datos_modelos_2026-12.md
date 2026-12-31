# Inventario de datos y modelos (2026-12-30, desarrollo; sin evaluación sellada)

Generado con `scripts/data_inventory.ts` (datos) y `scripts/compare_competitive_vs_bt.ts` (verificación cruzada). Todo lo que sigue sale de lo versionado en el repo; no se consultó el holdout sellado.

## Datos: qué hay realmente
| Fuente | Qué es | Granularidad |
|---|---|---|
| `ladderMeta.json` | 109.585 partidas reales (parches 26.22: 5.149 · 26.23: 38.616 · 26.24: 65.820; 2026-11-10 → 2026-12-28), 92.190 ponderadas por recencia | agregado por campeón+rol (818 filas), 23.902 cruces de línea, 17.829 sinergias; sin Σw², sin conteos por parche por campeón |
| `ladderDrafts.json` | 400 drafts reales (equipos, ganador, timestamp) | por partida, sin orden de picks ni bans; **ya incluidos en los agregados** → no es test independiente |
| `btArtifact.json` | Bradley–Terry entrenado por partida con las 109.585 partidas (λchamp=320) | solo coeficientes (814 campeón-rol, 1.600 sinergias, 2.400 cruces); las partidas no se reconstruyen |
| `ladderBuilds/ItemContext/Orders/Timeline` | builds, contexto de ítems, orden de compra, línea temporal agregados | agregados |
| Cachés de partidas, shards, artefactos de Actions | **no accesibles desde el sandbox** | — |

Respuestas: (1) El recomendador usa los agregados de las 109.585 partidas (`ladderMeta`, relaciones, builds); no se re-entrena nada por partida acá. (2) El refresh nuevo entró vía esos agregados y el artefacto BT. (3) Se pierde la partida individual, el orden de picks, los bans, la distribución por parche por campeón y Σw² (necesario para el tamaño de muestra efectivo). (4) La información granular no es recuperable desde lo disponible. (5) Con los agregados se pueden estimar fuerza por rol, contracción jerárquica y comparaciones entre modelos ya entrenados; (6) los modelos condicionados al draft, los splits temporales y el bootstrap pareado por partida necesitan datos por partida (los shards de Actions). (7) Mayor valor: Σw² y conteos por parche por campeón+rol (para K empírico-Bayes con N efectivo y estabilidad temporal), y estadísticos de línea (CS/oro a 10–15 min por campeón+rol) para medir "funciona en la fase de líneas". (8) No se desperdician partidas en el pipeline de agregación, pero el esquema descarta justo lo necesario para estimar incertidumbre efectiva y estabilidad.

`ladderRoleCounts` distingue picks habituales / ocasionales / experimentales (fracción de las partidas del campeón en el rol), pero **no** distingue "raro pero viable" de "incompatible con las responsabilidades del rol": para eso hace falta evidencia de funcionamiento (línea, economía), no frecuencia.

## Modelos: qué pasó con "~300"
- `docs/eval_results_2026-12.md` (Corrida 6) reporta **296 sistemas**: pool de 8 miembros (winrate, wr+lane, wr+lane+sinergia, fs rol+cruce, fs equipo-vs-equipo, BT fuerza, BT+línea+sinergia+cruce, BT-pairs) → 8 individuales + 247 combinaciones Borda (`allBordaCombos`, 2⁸−8−1) = 255, más variantes (personalización λ, recencia, híbridos, logística). El desglose exacto de los 41 restantes no es verificable sin ejecutar el workflow (los shards no están accesibles); no se afirma más.
- Son **configuraciones/combinaciones sobre ~8 componentes distintos**, no 296 modelos independientes. Código ejecutable en `src/research/*` (19 módulos) y `scripts/eval_recommender.ts`; el modelo unificado (Corrida 7) es una logística conjunta de 13 componentes.
- Resultados informados (cohorte común de 9.600 partidas, ya vista: **no independiente**): techo medible ≈ +2,0 pp Δpct; meseta ancha entre +1,9 y +2,1; Holm sobrevive solo vs winrate; ninguno supera a wr+lane. El motor determinista +0,03 no aporta.
- No se pudo reproducir ninguno de esos números en este entorno (sin datos por partida). No se afirma que sigan vigentes con el dataset actual.

## Verificación cruzada hecha (no es validación fuera de muestra)
Orden competitivo v2 (winrate contraído con K empírico-Bayes por rol y viabilidad) vs fuerza BT desconfundida del artefacto (mismas partidas, regularizada). Concordancia en el top-10 (v2 / heredado K=140): TOP 7/3 · JUNGLA 9/8 · MID 8/6 · ADC 9/6 · SUPPORT 9/5; Spearman 0,91–0,96 (heredado 0,90–0,95). Kindred queda primero en jungla en ambos y fuera del top de ADC; Karthus y Katarina quedan arriba en ADC también según BT (los datos lo respaldan). Ambos salen de los mismos datos: la coincidencia descarta que el orden v2 sea un artefacto de la contracción, no prueba que recomiende mejor.

## Qué no se puede responder con los datos actuales
Mejora real de las recomendaciones fuera de muestra, estabilidad temporal por campeón, efecto de personalización, calidad condicionada al draft (aliados/rivales/composición) con intervalos, orden de picks y bans.
