> **PRELIMINAR / SUPERADO.** Esta tabla se calculó sobre 112,329 partidas SIN filtros de calidad (incluye remakes, abandonos, sin timeline) y con IC por partida (asumen independencia). No es resultado final. La evaluación vigente es `scripts/research/eval_models.ts` (sólo dataset competitivo válido, IC por clúster de jugador); se publicará aquí cuando el backfill de timelines termine.

# Comparación temporal de modelos de draft (datos reales)

Fuente: dataset granular (`research-data`, capa core): 112,329 partidas utilizables (16.22: 5,292; 16.23: 39,533; 16.24: 67,504).
Split temporal: entrena 16.22+16.23 (λ elegido en 20 % interno de 16.23, luego reentrena), test de desarrollo = 16.24 (67,504).
NO es la cohorte sellada (parche ≥ 26.25); no se ejecutó evaluación sellada. Reproducir: `npx tsx scripts/research/train_eval.ts --core <dir con drafts-*.jsonl.gz> --write docs/research/model_comparison.json`.

| Modelo | Logloss | Accuracy (IC95) | AUC | ECE | Δlogloss vs M2 (IC95) |
|---|---|---|---|---|---|
| M0 constante (WR azul) | 0.69210 | 0.523 (0.519–0.527) | 0.498 | 0.003 | +0.0024 (0.0017–0.0031) |
| M1 WR campeón-rol sumado | 0.68962 | 0.535 (0.532–0.539) | 0.544 | 0.012 | −0.0001 (−0.0006–+0.0005) |
| M2 campeón-rol logístico | 0.68971 | 0.534 | 0.543 | 0.016 | — |
| M3 M2 + cruces de línea | 0.69199 | 0.535 | 0.545 | 0.027 | +0.0023 (0.0017–0.0029) |
| M4 M3 + sinergias de dúo | 0.69212 | 0.536 | 0.545 | 0.027 | +0.0024 (0.0018–0.0030) |
| M5 M2 + sinergias (sin cruces) | 0.69208 | 0.535 | 0.545 | 0.028 | +0.0024 (0.0018–0.0029) |

Lectura (sólo lo que los datos sostienen):
- La fuerza campeón-rol aporta una señal real pero pequeña sobre la constante (accuracy ≈ +1.1 pp, AUC ≈ 0.54, Δlogloss ≈ −0.0024 vs M0).
- Cruces de línea y sinergias de dúo NO mejoran fuera de muestra sobre campeón-rol; empeoran el logloss (IC que excluye 0) incluso con regularización fuerte elegida en dev. Con este volumen de datos no hay evidencia predictiva para ellos; se mantienen sólo como contexto explicativo con shrinkage (no reordenan).
- M1 y M2 son indistinguibles (IC incluye 0): no se afirma equivalencia, sólo que no se detecta diferencia.
- M3–M5 usaron λ_main=100 fijo (M2 eligió 1e4): comparación ligeramente confundida; el efecto no cambia el signo de la conclusión sobre cruces/sinergias (M5 vs M2 compara el mismo principal con más términos).
- Dependencia: 56,112 jugadores únicos, máximo 682 partidas de uno solo, el 1 % de jugadores concentra 12.9 % de los slots; los IC por bootstrap de partidas son optimistas. Lado azul gana 47.8 %.
- Sin orden de pick (Match-V5 no lo expone): no se modela secuencia de picks.
