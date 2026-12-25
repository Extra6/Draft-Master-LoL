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

## Corridas 3–5 (2026-12-25): métodos alternativos, combinaciones y personalización

Misma cohorte común (9.600 partidas / 96.000 observaciones, mismo conjunto de test ya observado → NO independiente). Familia de métodos declarada antes de medir; cero ajuste con el test. Con 25 sistemas hay muchas comparaciones: un IC que excluye 0 aislado no es evidencia; solo vale lo que se reproduzca en parches nuevos.

Δpct (W−L), ordenados (referencia: winrate +1,33; wr+lane +1,55; motor +0,03):

| Sistema | Δpct [IC95] | vs winrate | vs wr+lane |
|---|---|---|---|
| fs: equipo-vs-equipo (suma por par) | +1,83 [+1,16, +2,51] | +0,51 n.s. | +0,28 n.s. |
| BT+línea+sinergia+cruce | +1,82 [+1,15, +2,49] | +0,49 n.s. | +0,27 n.s. |
| combo: wr+lane & equipo-vs-equipo & BT | +1,81 | +0,48 n.s. | +0,25 n.s. |
| personal λ1,5: wr+lane | +1,77 [+1,21, +2,33] | +0,44 n.s. | **+0,22 [+0,09, +0,34]** |
| personal λ1,5: combo wr+lane & BT+línea | +1,77 | +0,44 n.s. | +0,22 [+0,07, +0,36] |
| BT: solo fuerza | +1,60 [+1,17, +2,04] | **+0,28 [+0,11, +0,45]** | +0,05 n.s. |
| fs: rol+cruce-todos-enemigos | +1,71 | **+0,38 [+0,10, +0,66]** | +0,16 n.s. |
| fs: solo aliados (sin rol) | +0,38 [−0,27, +1,02] | −0,95 (peor) | −1,18 (peor) |
| fs: solo enemigos (sin rol) | +1,12 | n.s. | −0,44 (peor) |

Lecturas honestas:
- Todos los métodos razonables caen entre +1,5 y +1,85 pp; el techo medible con estos datos es ≈ +1,8 pp. Ninguna combinación (Borda) supera a sus mejores miembros.
- La sinergia de aliados sola casi no discrimina (+0,38); la información útil está en el rol y en el cruce contra todos los enemigos.
- Bradley–Terry (fuerza desconfundida) mejora al winrate crudo (+0,28, IC excluye 0) y empata con wr+lane.
- Personalización por historia propia (λ=1,5): única mejora significativa sobre wr+lane (+0,22). 39,9 % de los picks reales tenían ≥3 partidas propias del jugador con ese campeón (3.194/8.000 en el shard). Los top-K rate suben mucho (top1 8,3 % vs 1,3 %) porque los jugadores eligen lo que ya juegan: NO usar top-K como evidencia de calidad.
- Predicción del ganador con el draft completo (logística): accuracy 51,53 % [50,53, 52,53] vs 51,46 % de siempre-el-lado-mayoritario; Brier 0,24943 vs 0,24993 constante; ECE 0,012. Prácticamente sin señal (el draft solo explica muy poco del resultado).
- Sin cambios en el overlay ni en el motor por estos resultados; para adoptar algo hace falta reproducir en parches posteriores a 2026-12-21 (protocolo).
