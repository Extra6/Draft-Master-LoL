# Protocolo congelado de la evaluación sellada del modelo unificado

Estado: **CONGELADO el 2026-12-27** (commit de congelación: el que contenga este archivo; el hash de cada archivo de código relevante queda en `sealed_prereq.json` al verificar los prerrequisitos). Una sola ejecución autorizada. Complementa `docs/validation_protocol.md`.
Nada de este documento puede cambiarse después de ver cualquier resultado sellado; un cambio posterior invalida la evaluación (ver §9).

## 1. Qué se mide
- **Unidad:** pick oculto de un jugador en una partida sellada (se ocultan uno a uno los 10 picks; los otros 9 quedan visibles; mismas reglas que la cohorte común de `evaluateCommonCohort`: `filterViablePool:false`, `strictNoHiddenPoolInjection:true`).
- **Métrica primaria (histórica, sin cambios): Δpct.** Para cada observación, `pct = percentil del pick real dentro del ranking del sistema` (0 = peor, 100 = mejor, empates por rango medio). Por partida: `m_W` = media de `pct` de los 5 picks del equipo ganador, `m_L` = ídem del perdedor; `Δpct_partida = m_W − m_L`. `Δpct = media de Δpct_partida` en puntos porcentuales de percentil. Interpretación: cuánto más alto rankea el sistema, en promedio, a los picks que terminaron ganando. **No es accuracy ni mejora de win rate.** Limitaciones: asociacional (los ganadores eligieron mejor *o* tuvieron mejor contexto no observado), no mide la calidad de una decisión concreta ni el efecto de recomendar.
- **Diferencias:** `D_CA = Δpct(C) − Δpct(A)`, `D_CB = Δpct(C) − Δpct(B)`, calculadas **pareadas por partida** sobre exactamente las mismas observaciones.
- **Métricas complementarias (se reportan aparte, no deciden):** predicción de ganador del draft completo (log loss, Brier, ECE de 10 bins, AUC) contra la constante; Δpct por rol del pick oculto; Δpct por parche; discriminación de ranking (AUC por pares ganador/perdedor).

## 2. Sistemas (todos sobre la MISMA cohorte)
- **A — baseline:** winrate de rol contraído (`winrate` de `recommenderEval`, estadísticas solo del entrenamiento).
- **B — baseline + línea:** winrate de rol + cruce de línea (`wr+lane`), mismo código.
- **C — candidato:** `UNIFICADO sin historia de jugador (usable en partida)` (`src/research/unifiedRecommender.ts`, `zero:[HISTORY_FEATURE_INDEX]`). Es la variante desplegable; la variante «con historia propia» se reporta solo como secundaria.
- **Características de C (13, la de historia anulada):** rol WR, línea, sinergia (media/suma), cruce (media/suma), BT fuerza (estática y con recencia 14 d), pares BT sinergia/cruces (estático y con recencia). Regresión logística ridge sobre características estandarizadas; filas de entrenamiento fuera de pliegue (5 pliegos por hash del id; reveals 0,3,6,9).
- **Hiperparámetros:** NO se fijan a mano: se seleccionan con el procedimiento ya implementado y **solo con datos de entrenamiento** (λ de BT por rejilla [5,20,80,320], λ de pares [100,400,1600], λ final ∈ {10,1000,100000} por validación temporal interna 75/25). Procedimiento y rejillas congelados; ver `scripts/eval_recommender.ts` líneas del bloque «UNIFICADO».
- **Datos ausentes:** si un sistema falla en una observación, esa observación se descarta **para los tres**; > 2 % descartadas ⇒ evaluación inválida.
- **Condicionamiento:** rol del pick oculto fijo; estadísticas de entrenamiento por campeón×rol (sin condicionar por parche; el sellado cae en parches distintos ⇒ deriva esperada y reportada por parche). `proMeta` desactivado (`--disable-pro-meta`).

## 3. Datos y cohortes
- **Corte de entrenamiento:** partidas con fin ≤ **2026-12-21T23:59:59Z**.
- **Embargo:** nada entre el corte y +24 h (se descarta de ambos lados).
- **Cohorte sellada:** fin ≥ corte + 24 h, parche ≥ **26.25**, cola **420**, id único, campos completos. Debe tener **≥ 16 000 partidas** (potencia, §5); si no, se espera otro refresco semanal (el corte NO se mueve) y se vuelve a verificar. No se evalúa con menos.
- **Verificación obligatoria previa:** `npx tsx scripts/sealed_prereq_check.ts --dir .cache/ladder` ⇒ `PASS`; genera `sealed_prereq.json` (hashes SHA-256 de ids de entrenamiento y sellado, hash de cada archivo congelado, `git rev-parse HEAD`) y `sealed_manifest.json` (formato `--sealed-manifest`, que bloquea entrenar con esos ids). Cualquier `BLOCKED` ⇒ se informa el bloqueo y **no** se corre nada.
- **Construcción del entrenamiento:** `npx tsx scripts/reprocess_ladder_cache.ts --cut-ms 1797897599000 --out-dir .cache/holdout_sealed` (corte explícito; `ladderMeta`/`ladderRelations` se calculan **solo** con partidas anteriores al corte ⇒ las estadísticas históricas nunca ven partidas posteriores a la predicción; la marca de tiempo de cada partida es su fin). Preprocesamiento (medias/desvíos de estandarización, λ) ajustado solo en entrenamiento.
- **Ingesta del lunes:** el refresco puede traer partidas ya vistas o duplicadas entre shards ⇒ `sealed_prereq_check` bloquea ante duplicados de `matchId`. El workflow `recommender-eval.yml` **ya no se dispara solo** tras el refresco (usaba el 30 % más nuevo de la caché y habría consumido la cohorte sellada).

## 4. Estadística (fijada de antemano)
- IC95 % de cada `Δpct` y de `D_CA`, `D_CB`: **bootstrap pareado por partida**, 2 000 remuestras, semilla 20261228. Con dos contrastes primarios se usa **corrección de Holm** (IC al 97,5 % para decidir).
- Prueba de permutación pareada (cambio de signo por partida, 10 000 permutaciones) para `D_CA` y `D_CB`.
- Tamaño del efecto: `D` en pp y `D / DE(Δpct_partida)`.
- Por rol y por parche: `D_CA`, `D_CB` con IC (exploratorio; no decide, salvo la regla de regresión por rol de §6).
- Sensibilidad de cohorte: repetir con la mitad temprana vs tardía del sellado (consistencia temporal).

## 5. Potencia (calculada de antemano con la corrida 7, no con el sellado)
Errores estándar pareados en la cohorte de 9 600 partidas: `D_CA ≈ 0,23 pp` (IC [0,32; 1,23]), `D_CB ≈ 0,27 pp` (IC [0,02; 1,07]). Con `n` partidas selladas `EE(n) = EE · √(9 600 / n)`; el efecto mínimo detectable al 80 % de potencia es `2,8 · EE(n)`. Con **n = 16 000**: MDE(D_CA) ≈ 0,50 pp, MDE(D_CB) ≈ 0,58 pp. Las estimaciones de la corrida 7 están infladas por selección (maldición del ganador): un efecto real de ~0,3 pp frente a B exigiría ≳ 60 000 partidas. **Si el efecto real es menor que el MDE, el resultado esperable es «no concluyente», y eso no es un fallo del modelo ni autoriza repetir la prueba.**

## 6. Criterios de aceptación (definidos antes de ejecutar)
Sea `IC97,5 %` el intervalo bootstrap pareado.
- **Mejora estadísticamente respaldada:** `IC97,5 %(D_CA)` > 0 **y** `IC97,5 %(D_CB)` > 0 (y las dos pruebas de permutación con p < 0,025).
- **Mejora prácticamente relevante (única que habilita reemplazar al híbrido):** respaldada **y** `D_CA ≥ +0,50 pp` y `D_CB ≥ +0,30 pp` **y** signo positivo de `D_CA` en ≥ 4 de 5 roles **y** ningún rol con `IC95 %` superior de `D_CA` < −0,5 pp **y** calibración de la probabilidad de ganador no peor que la de A (ECE de C ≤ ECE de A + 0,01; log loss ≤ constante) **y** consistencia temporal (mismo signo en ambas mitades).
- **No concluyente:** cualquiera de los dos IC97,5 % contiene 0, sin cumplir regresión. (Incluye el caso «respaldada pero no relevante».)
- **Regresión:** `IC97,5 %(D_CA)` < 0 o `IC97,5 %(D_CB)` < 0, o un rol con `IC95 %` superior de `D_CA` < −0,5 pp.
- **Evaluación inválida:** algún prerrequisito de §3 falla; las observaciones difieren entre sistemas; > 2 % descartadas; hash de un archivo congelado distinto del de `sealed_prereq.json`; cualquier acceso previo a resultados sellados; ejecución repetida.
- **Regla de promoción:** solo «prácticamente relevante» autoriza reemplazar el híbrido por el unificado, en un commit aparte con los resultados completos. «Respaldada pero no relevante» ⇒ el híbrido se mantiene y se documenta. No se promueve por un punto estimado mayor.

## 7. Historia de selección de modelos (no es una estimación insesgada)
Las corridas 1–7 usaron la misma cohorte común de 9 600 partidas (ver auditoría de comparabilidad en `docs/engine-milestones.md`): sus resultados sirvieron para decidir qué familias seguir (`k=100`, mezcla 75/25, BT, pares, unificado); la corrida 6 eligió entre **296 sistemas**. Por eso `+2,10/+2,22 pp` describe el ajuste, no la generalización. La cohorte sellada es posterior a todas esas decisiones y no interviene en ninguna selección.

## 8. Reproducibilidad
- Congelados antes de ejecutar: candidato (§2), baselines, rejillas de λ, esquema de características, semillas (bootstrap 20261228; hash de pliegues = `fnv(id) % 5`), reglas de cohorte, estadística y criterios.
- Manifiesto: `sealed_prereq.json` (commit, SHA-256 de archivos congelados, SHA-256 de ids de entrenamiento y sellado, conteos). Se archiva junto con la salida completa JSON del evaluador y su `merge`.
- Revisión independiente: antes de ejecutar, un revisor que no escribió el protocolo audita (a) fuga temporal en `reprocess_ladder_cache --cut-ms`, (b) que A, B y C se evalúen con el mismo `EvaluationManifest`, (c) que los criterios no hayan cambiado. El evaluador no modifica C tras ver resultados.

## 8b. Pendiente antes de ejecutar (bloqueantes conocidos)
- `eval_recommender` ya produce Δpct pareado con IC bootstrap, manifiestos comunes y métricas de predicción; la prueba de permutación, la corrección de Holm (IC97,5 %), los cortes por rol/mitad temporal y la clasificación automática de §6 están implementados en `scripts/sealed_analyze.ts` (probado con datos sintéticos: `test_sealed_analyze`); **falta** el adaptador que extrae del JSON del evaluador los vectores pareados por partida (Δpct por partida y por rol para A, B y C, y ECE/log loss) — se escribirá y probará con la cohorte histórica, nunca con datos sellados, y se congelará con el resto.
- Revisión independiente del protocolo y de `reprocess_ladder_cache --cut-ms`.
- Refresco del 2026-12-28 con ≥ 16 000 partidas selladas verificadas (`PASS`).

## 9. Ejecución (solo con autorización explícita, después del refresco del 2026-12-28)
1. Verificar el refresco (`sealed_prereq_check`). Si `BLOCKED`, informar el bloqueo; no continuar.
2. Revisión independiente del diff entre este commit y el de ejecución (debe ser vacío en código/protocolo).
3. Construir el holdout con `--cut-ms`, correr `eval_recommender` (los tres sistemas, `--disable-pro-meta`, `--sealed-manifest sealed_manifest.json`) **una vez**.
4. Clasificar con §6, archivar todo, y decidir según la regla de promoción. Una nueva corrida sobre la misma cohorte solo sería una réplica exploratoria, nunca otra evaluación sellada.

## 10. Límites del motor de builds (no se toca en esta evaluación)
- **Confusión del win rate bruto por ítem:** lo que se compra depende de cómo va la partida (sesgo de supervivencia / selección del tratamiento): un ítem terminado se asocia a ir ganando. No se puede leer como efecto causal de comprarlo.
- **Wilson + contracción:** la salvaguarda actual compara el límite superior de Wilson del win rate **bruto** del candidato con el win rate **contraído** (k=25) de los ítems desplazados. Son dos estimadores distintos; es un filtro conservador de «no creíblemente peor», **no** una prueba inferencial de diferencia. Un reemplazo válido sería un bootstrap pareado por partida o un modelo jerárquico bayesiano de la diferencia.
- Otros límites: condicionamiento solo por campeón×rol (sin parche, estado de partida ni nivel), cambios de parche, incertidumbre en compras de baja frecuencia, sustituciones múltiples sin corrección conjunta. El ladder agregado no contiene el estado de la partida en cada compra.
- **Línea de investigación futura (no implementada):** decisión secuencial sobre timelines (estado = oro, inventario, tiempo, rivales), ponderación por propensión, estimadores doblemente robustos u otros métodos causales, solo con datos de timeline suficientes (el pipeline `ladderOrders` se llena desde el 2026-12-28). No se afirma ningún efecto causal de ítems con estadísticas observacionales de ladder.
- **Valor estratégico de un pick (idea abierta):** definir matemáticamente un valor de pick distinto de P(victoria) y su forma de validarse antes de cualquier algoritmo nuevo.

## Aclaraciones de auditoría independiente (2026-12-27) — sin cambios de métricas ni criterios

1. **Semántica del corte.** `--cut-ms C` = último ms INCLUIDO en entrenamiento (ts ≤ C, igual que `sealed_prereq_check`). `cut.json.cutMs` = C+1 (frontera exclusiva que consume `splitTrainTest`). `--cut-ms` fuerza la rama holdout (exige `--out-dir`, todos los parches, nunca escribe `src/data`). Sin timestamp y los ids duplicados (todas las copias) se excluyen y se cuentan en `cut.json.counts`.
2. **Prueba = cohorte exacta.** Con `--sealed-manifest`, `eval_recommender` evalúa EXACTAMENTE los `matchIds` del manifiesto (hash verificado, sin embargo/otros parches/otras colas, sin truncado por `maxFast`, sin muestreo); falla si falta o sobra algún id.
3. **Parche.** `gameVersion` "16.25.x" ≡ temporada 26.25; `patchKey` normaliza ambas formas. Partidas posteriores al embargo sin `queueId` BLOQUEAN el chequeo (antes se excluían en silencio).
4. **Unidad e inferencia.** Unidad independiente = la partida. Bootstrap: se remuestrean partidas completas (con reposición) sobre el vector pareado `d_i = Δpct_C,i − Δpct_X,i`. Permutación: cambio de signo de `d_i` por partida (nulo: media 0, simetría de la diferencia pareada). Los vectores por rol y mitades son descriptivos/reglas de aceptación, no contrastes del test.
5. **Familia y Holm.** Familia primaria = {D_CA, D_CB}, α = 0,05 bilateral. Se exige IC97,5 % > 0 y p < 0,025 en AMBOS (equivale a Bonferroni para m=2 y es más estricto o igual que Holm escalonado). No se hacen más contrastes confirmatorios.
6. **Potencia.** n = 16 000 detecta ≈0,50/0,58 pp con 80 % de potencia; efectos menores darán NO_CONCLUYENTE y esa conclusión se respeta (sin repetir, sin cambiar umbrales).
7. **Adaptador histórico** (`src/research/sealedAdapter.ts`, `scripts/historical_adapter.ts`): empareja por matchId; una partida entra solo si A, B y C tienen los mismos 10 picks, campeón, resultado y timestamp; si no, se excluye de los tres a la vez con motivo contado; guardas que lanzan error ante ids del manifiesto sellado o timestamps > corte.
8. **Otras rutas que tocaban la cohorte.** `recommender-eval.yml` (se quitó `workflow_run`) y el paso «Registrar backtest sin fuga» de `refresh-ladder.yml` (evalúa el 30 % más nuevo de la caché; suspendido con `if: false` hasta cerrar la evaluación sellada). El resto de pasos de ese workflow solo generan artefactos de producción (`src/data`), que la evaluación sellada no usa (usa `DM_LADDER_META_FILE` del holdout, obligatorio con `--holdout-dir`).
