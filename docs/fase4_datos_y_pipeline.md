# Fase 4 — datos granulares, pipeline persistente y hallazgos

## Qué existe realmente (inspección del código de CI)
- `.cache/ladder/<REGION>/<matchId>.json`: **Match-V5 completo** (participantes, stats finales, ítems, runas, spells, bans con `pickTurn`). Vive solo en la caché de Actions (clave `ladder-*`), y `reprocess --prune` la poda.
- `.cache/timeline/<REGION>/<matchId>.json`: **no** es la timeline cruda: es un snapshot compacto (`TimelineSnap` v1/v2) con oro/xp/cs por participante en los minutos 5/10/15/20/25 (+ compras y orden de habilidades). Los frames completos nunca se conservaron.
- Los JSON de `src/data` son agregados; `ladderDrafts.json` solo tiene 400 drafts (campeones por rol + ganador).
- Pick order: Match-V5 **no lo expone** (solo `pickTurn` de bans). No se infiere; `pickOrderAvailable=false` en todo el dataset hasta que exista una fuente legítima.
- Desde el sandbox de desarrollo los artifacts (181 listados) y caches no se pueden descargar (host de blobs bloqueado). Por eso la recuperación corre **dentro de Actions**.

## Qué se implementó
- `scripts/pipeline/` (estados DISCOVERED→…→VALIDATED/FAILED en SQLite, dedupe, idempotencia, reanudación, shards JSONL.gz, manifiestos con sha256, validación y cobertura por columna). Se copia cada partida al store propio antes de la poda.
- Capas: raw / norm (matches, participants, bans, timeline_frames, timeline_events) / features (`lane_diffs` a 5–25 min vs. rival de línea) / core.
- PII: `puuid` → `playerKey` (sha256 con sal fija del proyecto); sin nombres. Permite medir dependencia entre partidas del mismo jugador.
- Publicación: rama huérfana `research-data` (manifiestos+core+features) y Release `research-<datasetId>` (raw+norm).
- `recover-research-data.yml` (manual): restaura la caché `ladder-*` más reciente, inventaría/descarga los artifacts con `GITHUB_TOKEN`, ingiere cualquier Match-V5 completo hallado, corre el pipeline y publica.
- `refresh-ladder.yml`: ingesta antes de la poda, pipeline+publicación tras el timeline, y `npm run build:api` + `git add api/gemini.js` (causa raíz del desfase de `api/gemini.js`).
- Prueba: `scripts/test_data_pipeline.ts` con datos **sintéticos** (contratos: idempotencia, dedupe, reanudación, no-reproceso, PII, validación); no es evidencia predictiva.

## Tamaño muestral efectivo y K
Σw (partidas ponderadas) no es el N efectivo: ESS=(Σw)²/Σw² ≥ Σw (ratio global 1,125). Usar Σw sobreestimaba K entre 3 % y 9 % (TOP 1030→946, MID 963→890, ADC 975→914, SUPPORT 735→704, JUNGLE 905→863). Corregido (`effectiveGames`, exacto con conteos por parche; factor global si no). Sensibilidad (`docs/research/k_sensitivity.json`): con K×0,5…×2 el top-10 por rol cambia 0–3 campeones y Spearman ≥ 0,986; ESS vs sin ESS: top-10 idéntico.

## Proxy de calidad de picks (exploratorio, en muestra)
Percentil del pick real del azul en el ranking v2: ganadores 0,783 vs perdedores 0,783 (IC95 de la diferencia −0,028…+0,029; 500 slots). Hit@10 legacy: 0,125 vs 0,146 (IC −0,089…+0,041). No se detecta diferencia: el efecto del pick individual es chico frente al ruido de partida; **no** se puede concluir ni equivalencia ni superioridad.
