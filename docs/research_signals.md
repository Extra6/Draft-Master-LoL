# Pre-registro de señales predictivas de DraftMaster (H1–H5)

> **Estado**: Pre-registrado antes de implementar código ni evaluar contra el dataset de CI (`9.709` partidas Diamante+, parches `16.23–16.24`).
> **Alcance**: Investigación pura (`src/research/`, `scripts/test_*.ts`, `docs/`). No modifica motores de producción (`src/engines/`), golden ni lockfiles.
> **Métrica primaria**: **Brier score** y **log loss** en evaluación temporal fuera de muestra (entrenar en lo viejo, evaluar en lo nuevo). La accuracy se informa solo como métrica secundaria.

---

## 1. Línea base conocida y diagnóstico

Datos de CI informados previamente (muestra de desarrollo, `9.709` partidas Diamante+, parches `16.23–16.24`):

- Motor actual: accuracy ≈ `51,6 %`, **Brier = `0,24992`**, peor que predecir siempre la tasa constante de victoria azul (**Brier = `0,24974`**).
- El acierto crece con el respaldo muestral (`≈50,2 %` bajo respaldo vs. `≈52,6 %` alto respaldo) y es mayor en partidas de `25–32` min.
- Hipótesis ya descartadas por sobreajuste:
  - pesos distintos por línea;
  - features ponderadas por respaldo de support.
- Sospecha principal: **dispersión de datos** (`~173` campeones × `5` roles). Los cruces campeón-vs-campeón y las sinergias campeón+campeón tienen conteos bajos y dominan el error cuando no se contraen jerárquicamente o cuando no se proyectan sobre atributos compartidos.

---

## 2. Regla anti-fuga de información (data leakage)

- **La duración real de la partida (`gameDuration`) es información post-draft y NO puede usarse como feature predictiva.**
- Solo se permite usar `gameDuration` para **cortes diagnósticos** (por ejemplo `<25`, `25–32`, `≥32` min) o estimar una *curva temporal esperada* únicamente a partir de atributos observables antes del minuto 0.
- Toda estadística de campeones o pares en evaluación temporal debe calcularse exclusivamente sobre partidas estrictamente anteriores al bloque evaluado (o con `leaveOneOut` en diagnósticos internos).
- Cualquier calibración (Platt / isotónica) debe ajustarse fuera del bloque final de test.

---

## 3. Hipótesis pre-registradas (H1–H5)

### H1 — Representación compacta por atributos de equipo (14 features)

- **Predicción**: Sustituir/complementar pares ralos por **14 diferencias antisimétricas (`azul − rojo`)** de atributos mecánicos canónicos (`CanonicalChampionIR`) reduce varianza fuera de muestra y mejora Brier respecto a la constante azul y al motor actual sin calibrar.
- **Dirección esperada**:
  - Positiva (`+`) cuando el equipo azul tiene ventaja en `hard_engage`, `peel_disengage`, `frontline_tank`, `ally_rescue`, `hard_cc_chain`, `anti_tank_threat`, `sustained_dps`, `dive_access`, `effective_range`, `waveclear` y `poke` en un modelo lineal regularizado (los coeficientes exactos se estiman en entrenamiento, no se fijan a mano).
  - En `physical_share` y `magic_share`, el signo individual puede ser cercano a `0` o débil; su señal principal aparece en el balance mixto contra frontline (ver H3).
  - En `scaling_late_minus_early`, el signo esperado depende del meta/parche (positivo en metas lentos, negativo en metas de bola de nieve temprana).
- **Lista exacta (14 features, `azul − rojo`, sin pares de campeones)**:
  1. `attr_diff_hard_engage`: conteo de herramientas de iniciación dura (`isHardEngageToolFromIR`).
  2. `attr_diff_peel_disengage`: conteo de peel/desenganche confiable (`isCanonicalPeeler || isTeamDisengageOrPeelToolFromIR`).
  3. `attr_diff_frontline_tank`: conteo de tanques reales de primera línea (`survivability.inflatedResistancesTank`).
  4. `attr_diff_ally_rescue`: conteo de rescates aliados contra dive/burst (`hasAllyDiveRescueAbility || hasAllySpellShield || hasAllyDeathPreventionAbility`).
  5. `attr_diff_hard_cc_chain`: suma normalizada `[0,1]` por campeón de amplitud de CC duro (`knockup`, `suppression`, `hook`, `wallStun`, `perimeterStun`, `pointAndClickCC`, `hasHardCcUlt`).
  6. `attr_diff_physical_share`: proporción ponderada de perfil físico (`PHYSICAL = 1`, `MIXED = 0,5`, `MAGIC = 0`).
  7. `attr_diff_magic_share`: proporción ponderada de perfil mágico (`MAGIC = 1`, `MIXED = 0,5`, `PHYSICAL = 0`).
  8. `attr_diff_anti_tank_threat`: conteo de amenazas anti-tanque (`isMajorTrueDamageThreatFromIR || sustainedAntiTank || resistanceShredOrSteal`).
  9. `attr_diff_sustained_dps`: conteo de fuentes de DPS sostenido (`isSustainedCarryDpsKitFromIR`).
  10. `attr_diff_dive_access`: conteo de amenazas de dive duro (`isHardDiveThreatFromIR`).
  11. `attr_diff_effective_range`: promedio del alcance efectivo/de pelea en rango normalizado `[0,4]`.
  12. `attr_diff_waveclear`: promedio de limpieza de oleadas (`macroAndTemporal.waveclear`, `0..4`).
  13. `attr_diff_poke`: promedio de hostigamiento a distancia (`macroAndTemporal.poke`, `0..4`).
  14. `attr_diff_scaling_late_minus_early`: promedio de `(latePower − earlyPower)` en `[-4, +4]`.
- **Justificación causal**: Agrega información entre campeones que comparten la misma función táctica (por ejemplo, si dos campeones distintos proveen disengage real o daño verdadero), multiplicando el respaldo efectivo por grado de libertad sin depender de conteos `n < 20` por pareja.
- **Criterio de falsación**: Rechazar H1 si en evaluación temporal (L2 logistic sobre estas 14 features) **no** reduce Brier ni log loss frente a la tasa constante azul (IC95% pareado incluye `0` hacia el lado malo o ΔBrier ≥ `0`).

### H2 — Estimadores jerárquicos con contracción (Empirical Bayes) y residuales de par

- **Predicción**: Estimar la fuerza de cada `(campeón, rol)` contrayéndola hacia la media de su rol (ajustada por lado) y estimar sinergias/enfrentamientos **solo como residual** sobre la suma/diferencia de fuerzas individuales (contraído hacia `0`) supera a promedios crudos y evita doble conteo.
- **Dirección esperada**:
  - Menor Brier y log loss frente a retadores basados en winrate crudo o adición directa de cruces/sinergias sin descontar fuerza individual.
  - Cuando no existe interacción real entre dos campeones, el residual estimado debe converger a `≈ 0`.
- **Formulación exacta**:
  - Nivel 0: tasa base de victoria del lado azul `p_blue`.
  - Nivel 1: media residual por rol `μ_role` respecto a `p_side = isBlue ? p_blue : 1 − p_blue`.
  - Nivel 2: fuerza campeón-rol `θ(k) = (Σ w·(y − p_side) + K_champ·μ_role) / (Σ w + K_champ)`.
  - Nivel 3 (solo como residual, nunca sumando fuerza individual dos veces):
    - Aliado `(a, b)`: `e = (y − p_side) − clamp(θ(a) + θ(b), −0.45, +0.45)`, contraído hacia `0` con `K_pair`.
    - Enemigo `(a vs b)` visto desde `a`: `e = (y_a − p_side_a) − clamp(θ(a) − θ(b), −0.45, +0.45)`, contraído hacia `0` con `K_pair`.
  - Soporte explícito de `leaveOneOut` para evitar autofuga en validación interna.
  - Hiperparámetros candidatos a validar sin filtrar test: `K_champ ∈ {20, 40, 80, 150}`, `K_pair ∈ {40, 80, 160, 300}`.
- **Criterio de falsación**: Rechazar H2 si al reemplazar estimadores crudos/no residuales por estimadores jerárquicos en `backtest_ladder.ts` el Brier y el log loss fuera de muestra empeoran o quedan dentro de ruido (IC95% pareado cruza `0` sin mejora puntual ≥ `0,0002`).

### H3 — Interacciones antisimétricas entre atributos (6 features, sin pares de campeones)

- **Predicción**: El valor de un atributo depende del atributo opuesto del rival. Modelar **6 interacciones cruzadas de equipo** (no de campeones) captura matchups estructurales con muy pocos grados de libertad.
- **Presupuesto total de features**: **14 (H1) + 6 (H3) = 20 features exactas** (cumple límite `≤ 20`, cero features de pares de campeones).
- **Lista exacta (6 features, todas satisfacen `f(B, R) = −f(R, B)`)**:
  15. `int_engage_vs_unpeeled`: `B.hardEngage * (1 − clamp01(R.peelDisengage / 2)) − simétrico`.
      *Causalidad*: La iniciación dura rinde más cuando el rival carece de peel/disengage confiable.
  16. `int_dive_vs_unrescued_carries`: `B.diveAccess * R.squishyCarries * (1 − clamp01(R.allyRescue / 2)) − simétrico`.
      *Causalidad*: El dive castiga carries frágiles cuando no hay rescates aliados (`dive rescue`, `spell shield`, `death prevention`).
  17. `int_mixed_damage_vs_frontline`: `B.mixedDamageBalance * R.frontlineTank − simétrico`, donde `mixedDamageBalance = 4 * physShare * magShare ∈ [0, 1]`.
      *Causalidad*: Un perfil AD+AP balanceado dificulta itemizar resistencias contra una frontline tanque.
  18. `int_anti_tank_vs_frontline`: `B.antiTankThreat * R.frontlineTank − simétrico`.
      *Causalidad*: El daño verdadero/anti-tanque/shred cobra valor proporcional a los tanques rivales.
  19. `int_poke_vs_low_sustain_engage`: `B.poke * (1 − R.sustainNorm) * (1 − clamp01(R.hardEngage / 2)) − simétrico`.
      *Causalidad*: El poke desgasta si el rival no puede curarse ni forzar pelea rápida.
  20. `int_early_pressure_vs_late_scaling`: `B.earlyPower * R.lateScalingGap − simétrico`.
      *Causalidad*: Una composición temprana fuerte busca cerrar antes de que el rival escale desde una base débil en early.
- **Dirección esperada**: Todas con signo positivo (`+`) cuando `B` explota la carencia de `R`, salvo que el meta de un parche invierta `int_early_pressure_vs_late_scaling` (por ejemplo, si el parche favorece el escalado aunque se pierda el early).
- **Criterio de falsación**: Rechazar H3 si agregar estas 6 interacciones sobre las 14 features de H1 aumenta Brier/log loss fuera de muestra (sobreajuste) o no supera al modelo solo-H1 con IC95% pareado favorable.

### H4 — Decaimiento por parche y recencia temporal

- **Predicción**: En un juego con cambios de balance continuos, ponderar partidas más recientes y de parches más cercanos mejora la calibración de fuerzas y atributos frente a ponderación uniforme.
- **Formulación**:
  - `patchDecayWeight(samplePatch, targetPatch, patchFactor)` = `patchFactor ^ max(0, |targetPatch − samplePatch|)` (en pasos ordinales de parche `major.minor` o distancia directa).
  - `recencyWeight(ageDays, halfLifeDays)` = `0.5 ^ (max(0, ageDays) / halfLifeDays)`.
  - Peso combinado = `patchDecay * recency` con piso/techo finitos.
- **Dirección esperada**: Leve mejora en Brier y log loss en evaluaciones que cruzan parches (`16.23 → 16.24` y parches posteriores); impacto cercano a cero si solo se evalúa un mismo parche homogéneo.
- **Criterio de falsación**: Rechazar H4 si el decaimiento aumenta varianza y empeora Brier fuera de muestra respecto a peso uniforme (`1.0`).

### H5 — Calibración de probabilidad (Platt / isotónica)

- **Predicción**: Aun cuando el ordenamiento (`ranking`) de un motor contenga señal, si sus probabilidades están sobreconfiadas o sesgadas respecto a `p_blue`, su Brier será peor que la constante. Una calibración logítica (Platt) o isotónica (PAV) entrenada fuera de muestra debe llevar el Brier al menos al nivel de la constante y reducir el ECE.
- **Dirección esperada**:
  - Reducción clara de ECE y eliminación de la penalización por sobreconfianza (`Brier_calibrado ≤ Brier_constante` en ausencia de señal; `< Brier_constante` si existe señal real).
  - Si tras recalibrar correctamente un predictor su ΔBrier contra la constante sigue siendo `≈ 0`, la conclusión es que ese predictor carece de señal de ranking adicional.
- **Criterio de falsación**: Rechazar H5 (para un modelo dado) si tras calibración Platt en un bloque de validación temporal, el Brier en el bloque de test no mejora respecto al puntaje sin calibrar ni respecto a la tasa constante azul.

---

## 4. Protocolo de evaluación en CI (sin ejecución local)

En `engine-research` (con el cache real `.cache/ladder`):

1. **Comparadores obligatorios**:
   - Constante azul (`p_blue` del set de entrenamiento).
   - Motor actual sin calibrar y motor actual **recalibrado con Platt** (mismo split).
   - Mejor retador actual en `src/research/challengerEngines.ts`.
   - Nuevos candidatos: `H1 (14)`, `H1+H3 (20)`, `H2 jerárquico`, `H1+H2+H3`, con y sin `H4`, todos calibrados con `H5`.
2. **Esquema de validación**:
   - Split temporal estricto (entrenar en lo antiguo, calibrar en ventana intermedia si aplica, evaluar en lo nuevo).
   - Reportar siempre: **Brier**, **log loss**, **ECE**, **ΔBrier e IC95% pareado** contra la constante azul y contra el motor recalibrado, además de **accuracy** solo como referencia.
3. **Cortes diagnósticos obligatorios (solo reporte, nunca como features)**:
   - Por parche (`16.23`, `16.24`, ...).
   - Por nivel de respaldo muestral (bajo / medio / alto).
   - Por duración real post-draft (`<25`, `25–32`, `≥32` min) **únicamente para diagnóstico**.
4. **Criterio de techo predictivo**:
   - Si tras probar H1–H5 correctamente regularizados y calibrados, la señal fuera de muestra en solo-Q Diamante+ se estanca cerca de `52–54 %` (con ΔBrier pequeño pero estable frente a la constante), **documentar explícitamente ese techo** en lugar de seguir agregando complejidad o pares ralos que sobreajusten. En ese escenario, el mayor valor de DraftMaster proviene de evitar drafts estructuralmente disfuncionales y de aportar calibración honesta de incertidumbre.
