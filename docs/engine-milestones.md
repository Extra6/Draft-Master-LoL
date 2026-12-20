# Registro de milestones del motor

Una fila por cada comparación `engine-compare` (regla en `AGENTS.md`). Cómo usarlo:

1. Actions → «Comparar dos versiones del motor» → indicar `base` (SHA completo del commit de referencia), `tipo` (`refactor` o `estrategico`) y `milestone`.
2. Copiar la «Fila para docs/engine-milestones.md» del final del log (también queda en el artefacto `engine-compare-resultado`) y pegarla abajo.
3. La muestra dice si es **desarrollo** o **holdout**. El holdout no se usa para ajustar el motor ni se reutiliza en cada iteración: una mejora solo es predictiva si se reproduce ahí.

Precisión, Brier y log loss se calculan sobre la misma muestra (partidas en común donde ambos motores predicen y tienen probabilidad), diferencias pareadas ± IC95%. Brier y log loss: menor es mejor. La probabilidad es la que muestra el producto (`winProbability.ts`).

| Fecha | Milestone | Commit base | Commit nuevo | Tipo | Muestra | Accuracy (viejo → nuevo, dif ± IC95) | Brier | Log loss | Veredicto |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12 | Refactor de Gemini (c1f0892/506d763) | — | — | refactor | desarrollo, n=9709 | dif +0,01 ± 0,07 pts | — (aún no se medía) | — (aún no se medía) | Neutral; golden regenerado |
