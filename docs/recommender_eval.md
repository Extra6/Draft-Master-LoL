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
