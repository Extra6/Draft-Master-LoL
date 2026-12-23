# Especificación técnica: Modelo experimental de regresión logística por candidato

Estado: **experimental / aislado / apagado por defecto** (`src/research/logisticRecommender.ts`).
No modifica el motor de producción (`src/engines/autonomousDraftEngine.ts`), el overlay ni el modo híbrido 75/25.

## 1. Pregunta de investigación y alcance

¿Puede un modelo supervisado simple (regresión logística regularizada L2) entrenado solo con partidas históricas distinguir mejores decisiones de draft que el baseline de winrate de rol contraído, o solo reproduce esa señal con mayor complejidad?

**Límite epistemológico (obligatorio):** la probabilidad predicha
$$\hat{p}(y = 1 \mid S_{\text{vis}}, s, r, c) = \sigma\!\big(w^\top \phi(x) + b\big)$$
es **asociacional**, NO causal. Refleja la frecuencia observada de victoria en partidas históricas donde el tablero visible era $S_{\text{vis}}$ y se eligió el campeón $c$ en lado $s$, rol $r$. Está sujeta a sesgo de selección (habilidad del jugador/OTP, orden real de draft no observado, meta de parche) y **no** equivale al efecto contrafactual $\mathbb{E}[Y(\text{do}(c)) - Y(\text{do}(c'))]$.

## 2. Arquitectura de simulación del próximo pick

Para cada partida de entrenamiento con resultado conocido y cada observación enmascarada $(S_{\text{vis}}, s, r, c^*, y)$:
1. $S_{\text{vis}}$ contiene únicamente los bans y los otros $k \in \{0, \dots, 9\}$ picks visibles en ese momento. El pick objetivo $(s, r)$ está enmascarado (`null`).
2. **Entrenamiento (una fila por pick observado):** se construye el vector $x = f(\mathcal{T}, S_{\text{vis}}, s, r, c^*)$ con etiqueta $y = \mathbb{1}[\text{equipo } s \text{ ganó}]$, usando **solo** estadísticas $\mathcal{T}$ calculadas sobre `trainEntries` (nunca sobre la propia partida si se usa validación temporal interna).
   - Para evitar fuga de la misma partida dentro de los conteos de $\mathcal{T}$ al construir la matriz de diseño de entrenamiento, se aplica **leave-one-out exacto** (se descuenta la observación `(won, 1)` del contador de campeón-rol, cruce de línea y par aliado antes de calcular los log-odds de esa fila).
3. **Inferencia / ranking (simulación de cada candidato):** dado $S_{\text{vis}}$ y el pool disponible $\mathcal{C}$, para cada candidato $c \in \mathcal{C}$ se evalúa el tablero hipotético con $c$ colocado en $(s, r)$, se calcula $\hat{p}(y = 1 \mid S_{\text{vis}}, s, r, c)$ y se ordena $\mathcal{C}$ de mayor a menor (desempate determinista por soporte y luego `localeCompare`).
4. **Barrera antifuga:** la función de inferencia solo recibe `(artifacts, draft, side, role, candidateId)`. Nunca recibe `entry.blue`, `entry.red` ni `entry.blueWon`.

## 3. Vector de características $x$

Todos los grupos pueden activarse/desactivarse mediante `LogisticFeatureConfig` para estudios de ablación fuera de muestra.

Sea $\text{logit}(p) = \ln\frac{\text{clip}(p, \varepsilon, 1-\varepsilon)}{1 - \text{clip}(p, \varepsilon, 1-\varepsilon)}$ con $\varepsilon = 10^{-4}$, y $p_0$ la tasa base de victoria en entrenamiento.

| Grupo | Característica | Definición (solo desde $\mathcal{T}$ y $S_{\text{vis}} \cup \{c\}$) |
|---|---|---|
| `roleWR` | `role_wr_logit_residual` | $\text{logit}(\hat{p}_{c,r}) - \text{logit}(p_0)$, con $\hat{p}_{c,r} = \frac{w_{c,r} + K_{\text{role}} p_0}{n_{c,r} + K_{\text{role}}}$ |
| `supportFeature` *(opt-in, default `false`)* | `role_wr_log_support` | $\frac{\ln(1 + n_{c,r})}{\ln(1 + n_{c,r}) + 3}$ (confianza muestral acotada en $[0, 1)$, separada de `roleWR` para evitar confusión entre winrate puro y popularidad/tamaño muestral) |
| `laneMatchup` | `lane_matchup_logit_residual` | Si el rival directo $(s', r)$ es visible: $\text{logit}\!\left(\frac{w_{c,r,o} + K_{\text{lane}} \hat{p}_{c,r}}{n_{c,r,o} + K_{\text{lane}}}\right) - \text{logit}(\hat{p}_{c,r})$; si no, `0` |
| `allySynergy` | `ally_synergy_logit_residual` | Media sobre los aliados visibles en los pares relevantes (`ADC-SUP`, `JG-MID`, `TOP-JG`, `JG-SUP`) de $\text{logit}\!\left(\frac{w_{c,r,a} + K_{\text{syn}} \hat{p}_{c,r}}{n_{c,r,a} + K_{\text{syn}}}\right) - \text{logit}(\hat{p}_{c,r})$; si no hay pares visibles o con muestra, `0` |
| `crossEnemy` | `cross_enemy_logit_residual` | Media sobre enemigos visibles fuera de línea directa de residual de cruce cruzado contraído hacia $\hat{p}_{c,r}$ con $K_{\text{cross}}$ (opcional, apagada por defecto en la configuración base) |
| `compFeatures` | `comp_diff_hard_engage` | Diferencia (mi equipo con $c$ menos rival visible) en iniciación dura, vía `teamAttributeFeatures` de `src/research/attributeFeatures.ts` (solo lectura de `CanonicalChampionIR`) |
| `compFeatures` | `comp_diff_peel_disengage` | Diferencia en peel/desenganche |
| `compFeatures` | `comp_diff_frontline_tank` | Diferencia en frontline tanque |
| `compFeatures` | `comp_diff_mixed_dmg_balance` | Balance físico/mágico ($4 \cdot \text{share}_{\text{AD}} \cdot \text{share}_{\text{AP}}$) |
| `compFeatures` | `comp_diff_hard_cc` | Diferencia en amplitud de CC duro |
| `compFeatures` | `comp_diff_early_minus_late` | Diferencia en perfil temporal (`earlyPower - latePower`) |
| `side` | `is_blue_side` | `+0.5` si `BLUE`, `-0.5` si `RED` |
| `interactions` | `role_wr_x_visible_frac` | `role_wr_logit_residual` $\times \frac{\text{picks visibles}}{9}$ |

Notas sobre composición: las features de `compFeatures` se reutilizan de `src/research/attributeFeatures.ts` **orientadas desde la perspectiva del lado del candidato** (si `side === 'RED'`, se invierte el signo de la diferencia azul−rojo). No se modifica `src/engines/` ni `CanonicalChampionIR`.

## 4. Tratamiento de muestras pequeñas y contracción

- Hiperparámetros por defecto: $K_{\text{role}} = 40$, $K_{\text{lane}} = 30$, $K_{\text{syn}} = 30$, $K_{\text{cross}} = 60$.
- Campeón/rol nunca visto ($n_{c,r} = 0$): `role_wr_logit_residual = 0` (y `role_wr_log_support = 0` si `supportFeature: true`), residuales de par = `0`. La predicción cae suavemente a la tasa base + atributos canónicos (si están activos) + efecto de lado.
- Pares con $n = 1\text{..}3$: la contracción hacia $\hat{p}_{c,r}$ limita automáticamente el ajuste (no puede producir probabilidades extremas como `0.01` o `0.99`).
- Salida acotada numéricamente mediante `clamp(p, 0.01, 0.99)` y metadata `support` (`roleGames`, `laneGames`, `synergyGames`, `crossGames`) expuesta por cada predicción.

## 5. Optimización, estandarización y regularización L2

- Cada feature continua se estandariza **usando solo media y desviación estándar de entrenamiento**; si `std <= 1e-2` (feature casi constante), se fija en `0` para evitar amplificar ruido. Además, los valores estandarizados se acotan en `[-5, 5]` tanto en entrenamiento como en inferencia para que un candidato nunca visto o atípico no extrapole a logits extremos.
- Función objetivo (no penaliza el sesgo $b$):
  $$J(w, b) = -\frac{1}{N} \sum_{i=1}^{N} \left[y_i \ln p_i + (1-y_i)\ln(1-p_i)\right] + \frac{\lambda}{2N} \|w\|_2^2$$
- Solver determinista puro en TypeScript (cero dependencias nuevas): **Newton-Raphson / IRLS** con eliminación gaussiana (pivoteo parcial) sobre el hessiano regularizado $H = \frac{1}{N} X^\top W X + \frac{\lambda}{N} I_{\text{sin } b}$ y búsqueda de línea Armijo (`step *= 0.5`). Si el hessiano es mal condicionado, usa paso de gradiente descendente amortiguado.
- Convergencia garantizada por convexidad estricta ($\lambda > 0$); criterio de parada: $\|\nabla J\|_\infty < 10^{-7}$ o `maxIter`.

## 6. Protocolo de validación, ablación y conjunto sellado

1. **Partición temporal estricta:**
   - `trainEntries`: partidas anteriores al corte temporal (`timestampMs < cutMs`).
   - **Validación interna temporal** (dentro de `trainEntries`, p. ej. 75% antiguo / 25% reciente): única fuente permitida para elegir $\lambda \in \{0.1, 1, 10, 100\}$ y ejecutar ablaciones.
   - **Conjunto sellado (`sealed`):** partidas de parches nuevos posteriores al congelamiento del candidato.
2. **Manifiesto inmutable (`computeSealedManifest` + `assertNoSealedOverlap`):** registra `count`, `minTimestampMs`, `maxTimestampMs`, lista ordenada de `patches` y `sha256` sobre la lista ordenada de `matchId`. Además de rechazar coincidencia exacta de SHA-256, `trainLogisticRecommender` y `selectLambdaTemporalCV` rechazan solapamiento parcial de incluso un solo `matchId` cuando se pasa `sealedMatchIds`, y rechazan `matchId` duplicados dentro de `trainEntries` para preservar el *leave-one-out* exacto.
3. **Ablación obligatoria:** se evalúan grupos de características de forma aditiva/sustractiva **fuera de muestra**:
   - Solo `roleWR`
   - `roleWR + supportFeature`
   - `roleWR + laneMatchup`
   - `roleWR + allySynergy`
   - `roleWR + laneMatchup + allySynergy`
   - `roleWR + laneMatchup + allySynergy + compFeatures`
   - `roleWR + laneMatchup + allySynergy + compFeatures + side + interactions`
   Ninguna feature se conserva o descarta por el p-valor de su coeficiente individual.

## 7. Separación estricta de métricas

Las métricas de **ranking** y las métricas **probabilísticas** se reportan en secciones separadas y nunca se mezclan:

- **Ranking (decisión de pick):**
  - **Principal:** $\Delta\text{pct} = \text{mean}(\text{pct ganadores}) - \text{mean}(\text{pct perdedores})$, pareado por partida con IC95% (también diferencia pareada A−B contra cada baseline).
  - **Complementaria:** `Top-1 / Top-3 / Top-5`, percentil medio y `topKWinRate` con IC95% de Wilson (correlación, **no** accuracy del modelo).
- **Probabilísticas (calibración de $P(\text{win})$):**
  - `Brier Score` (y comparación contra predictor constante $p_0$).
  - `Log Loss` (entropía cruzada binaria, y comparación contra $p_0$).
  - `ECE` (Expected Calibration Error en 10 bins) + tabla de bins (`count`, `meanPred`, `obsRate`).
  - Se reutilizan `brierScore`, `logLoss`, `expectedCalibrationError` y `pairedDiffCI95` de `src/research/hierarchicalEstimates.ts`.

## 8. Limitación de Match-V5 (orden real de picks)

`Match-V5` no devuelve el orden en que se eligieron los 10 campeones.
- Por defecto el entrenamiento y la evaluación usan `pickOrderMode: 'simulated'` (visibilidad parcial `revealK` con semilla determinista por partida).
- La interfaz incluye el campo opcional `pickOrder?: Array<{ side: Side; role: Role; championId: string }>` y `pickOrderMode: 'simulated' | 'real'` para poder conectar logs reales de draft (p. ej. desde LCU o drafts competitivos) sin reescribir el modelo.

## 9. Limitación de rango individual en Riot API

Verificado en `src/ladder/collector.ts` y `src/ladder/aggregate.ts`:
- Hoy solo se guarda una lista plana de `puuid` en `.cache/master/<REGION>.json` (`{ region, fetchedAt, puuids }`) y se exige `masterCount >= min` (por defecto 6/10). **No** se guarda `tier`, `division` ni `leaguePoints` por jugador.
- `Match-V5` (`/lol/match/v5/matches/{matchId}`) **no** incluye el rango histórico del jugador al momento de la partida.
- Consultar `league-v4` después de los hechos devuelve el rango **actual**, no el rango en el instante del match (sesgo de *lookahead* / deriva de rango).
- Esquema recomendado para captura futura (sin implementar todavía en producción): guardar un *snapshot* al momento de ingesta con `{ puuid, tier, division, lp, rankSnapshotAtMs, rankAgeMs }` y dejarlo `null` cuando falte o supere un umbral de antigüedad. Nunca sustituir rango histórico por pertenencia a la lista general Diamante IV+.

## 10. Criterio de promoción

El modelo experimental permanece apagado por defecto. Solo podrá considerarse para una prueba piloto si, sobre el **conjunto sellado**:
1. Supera al baseline de winrate de rol contraído con diferencia pareada $\Delta\text{pct}$ e IC95% inferior $> 0$.
2. Reproduce la mejora en **al menos 2 parches nuevos**.
3. No degrada gravemente ningún segmento (`revealK`, rol, parche, nivel de soporte).
4. Mejora (o no empeora de forma relevante) Brier / Log Loss frente al predictor constante y presenta calibración razonable.
