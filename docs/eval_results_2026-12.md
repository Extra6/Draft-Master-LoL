# Resultados de la cohorte común (diciembre 2026)

Referencia: motor en `3cc53c5`; corridas del workflow `recommender-eval.yml` con 12 shards × 800 partidas (9.600 partidas, 96.000 observaciones), `proMeta` desactivado, cohorte común con manifiesto SHA-256. **Es el mismo conjunto de prueba que ya influyó en decisiones de diseño (no es una validación independiente).** La validación independiente son las partidas de parches nuevos (ver `docs/validation_protocol.md`).

## Corrida 51490565858 (diseño original del modelo logístico)

Δpct (W−L) con IC95:

| Sistema | Δpct |
| --- | --- |
| winrate de rol | +1,33 [+0,98; +1,68] |
| winrate + cruce de línea | +1,55 [+0,99; +2,11] |
| winrate + cruce + sinergia | +1,58 [+0,99; +2,17] |
| motor determinista | +0,03 [−0,29; +0,34] |
| híbrido 75/25 | +1,28 [+0,94; +1,62] |
| regresión logística L2 (λ=100) | +1,65 [+1,18; +2,11] |

- El motor determinista es **significativamente peor** que el winrate de rol solo (+1,30 [+0,82; +1,78]); el híbrido 75/25 no se distingue del winrate (+0,05, n.s.).
- La logística tiene el mejor Δpct, pero su ventaja sobre el winrate de rol (+0,32 [−0,65; +0,01]) y sobre winrate+cruce (+0,09) **no es significativa**; sobre el motor sí (+1,62).
- Probabilidad (separada, por pick): Brier 0,24758 y log loss 0,68829 frente a 0,25000 y 0,69315 de predecir 50 %; ECE 0,021. No comparable con el Brier del draft completo (0,24992).
- Top-K winrate condicional: nadie supera de forma clara 52–53 % con n suficiente.
- Parche más nuevo (16.24): la señal baja a ~+0,4 (winrate) y +0,3 (winrate+cruce).

## Corrida 51647923173 (variantes de entrenamiento activadas)

`--logistic-oof-folds 5` y `--logistic-reveal-ks 0,3,6,9` (declaradas antes de ver el resultado de la primera corrida; commit `5768d5c`). Resultado **casi idéntico**: logística +1,65 [+1,19; +2,11]; vs winrate +0,31 [−0,00; +0,62]; Brier 0,24759; log loss 0,68833; ECE 0,0268. En validación interna el log loss casi no cambia entre λ=0,1 y 100 (0,69237 contra 0,69315 constante).

Lectura: el sesgo del leave-one-out y entrenar solo con 9 picks visibles no limitaban al modelo. Su señal por encima del winrate de rol es chica y no se distingue del azar con este conjunto; la complejidad no está justificada frente a winrate + cruce de línea (+0,04, n.s.).

## Decisiones derivadas

- El motor determinista no es el camino principal de recomendación: no aporta sobre el winrate de rol.
- Candidatos a producción, a confirmar con parches nuevos: winrate de rol + cruce de línea (con contracción) o la regresión logística; hasta entonces no se reemplaza nada en producción.
- Nada de esto prueba un porcentaje de acierto de "60 %".
