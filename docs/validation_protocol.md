# Protocolo de validación independiente y referencia congelada

Estado: **vigente desde 2026-12-23**. Complementa `AGENTS.md` y `docs/recommender_eval.md`.

## 1. Referencia congelada

- Commit de referencia: **`3cc53c5`** (motor determinista, overlay en modo Híbrido 75/25 con `edgeShrink k=100`, opciones nuevas del motor APAGADAS).
- Resultados de referencia (run 51346093819, corte temporal 2026-12-04, 22.479 partidas de entrenamiento / 9.709 de prueba, 9.600 en el nivel del motor completo):
  - Δpct: winrate de rol +1,28 [+0,95; +1,62]; motor completo +0,14 [−0,17; +0,45] (n.s.); híbrido 75/25 vs winrate −0,04 (n.s.); edgeShrink k=100 sobre híbrido +0,27 [+0,18; +0,37].
  - Predicción de ganador del draft completo (n=9.709): accuracy 51,66 %, Brier 0,24992 vs constante 0,24974, log loss 0,69300.
- Cómo reproducir: `git checkout 3cc53c5`, caché de CI de la corrida indicada, `scripts/reprocess_ladder_cache.ts --train-frac 0.7 --out-dir .cache/holdout`, luego `scripts/eval_recommender.ts --holdout-dir .cache/holdout` (ver `.github/workflows/recommender-eval.yml`).
- Este conjunto de prueba **ya influyó en decisiones de diseño** (k=100, mezcla 75/25): no es independiente.

## 2. Conjunto sellado

- La evaluación independiente son las partidas de **parches nuevos posteriores al 2026-12-21** (corridas semanales de los lunes).
- Una vez congelado un modelo candidato (código, parámetros, estadísticos), no se ajusta nada mirando esas partidas.
- Una mejora solo se declara si: diferencia pareada significativa (IC95 > 0) sobre el baseline de winrate de rol, **reproducida en al menos 2 parches nuevos**, sin segmentos con degradación grave (por cantidad de picks visibles, rol, parche, región).

## 3. Reglas del modelo aprendido (experimental)

- No reemplaza al motor de producción hasta presentar resultados y aprobación explícita.
- Selección de características e hiperparámetros: solo con validación temporal dentro de entrenamiento; nunca con el set sellado.
- Una característica se retira solo tras ablación fuera de muestra, no por la significancia de su coeficiente.
- Las probabilidades por candidato son **asociativas**, no efectos causales de cambiar el pick; candidatos con poco soporte estadístico se contraen o se excluyen.
- Métricas de ranking (Δpct, top-K) y de probabilidad (Brier, log loss, calibración) se reportan por separado.

## 4. Exportador por partida

`scripts/eval_recommender.ts --export-picks <archivo.jsonl>` escribe un registro por pick evaluado y por sistema: partida, parche, fecha, lado, rol, campeón real, picks visibles, bans, rango, percentil, top-5 del sistema y resultado. No altera ninguna métrica (test en `scripts/test_eval_recommender.ts`).

## 5. Pendiente

- Guardar el rango individual de cada jugador (hoy solo se guarda la pertenencia a las listas Diamante 4+).
- Especificación matemática y experimento de regresión logística con simulación de cada candidato como próximo pick.
