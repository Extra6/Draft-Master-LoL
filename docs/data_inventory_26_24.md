# Inventario de datos agregados del ladder (Tanda 4 · U1)

> **Alcance honesto:** en este entorno **no existe `.cache/`** ni las partidas crudas individuales. Este inventario describe exclusivamente los archivos agregados versionados en `src/data/`. No equivale a haber auditado partidas crudas una por una ni a conocer duplicados o partidas descartadas en la ingestión original.

## 1. Fuentes disponibles en `src/data/`

| Archivo | Tamaño | Parches / origen | Volumen declarado | Limitaciones |
| --- | --- | --- | --- | --- |
| `ladderMeta.json` | 1.5 MB | `26.22` (5.149), `26.23` (38.250), `26.24` (40.488) · Riot Match-V5 Diamante 4+ | `games`: **83.887**, `weightedGames`: **66.627,37** (ponderación exponencial: vida media 1,5 parches para winrate/meta, 3 para builds/relaciones) | Mezcla 3 parches ponderados; no hay partidas individuales. Rango de fechas: `2026-11-10` a `2026-12-21`. Regiones: `BR+EUNE+EUW+JP+KR+LAN+LAS+NA+OCE+TR`. |
| `ladderBuilds.json` | 1.6 MB | `26.22`, `26.23`, `26.24` (ventana 6 parches ponderada) | `601` pares campeón+rol (`535` con `n >= 30`, `66` con `n < 30`, `0` sin runas) | Ítems finales (inventario al terminar), no orden de compra. |
| `ladderRelations.json` | 3.2 MB | `26.22`, `26.23`, `26.24` (vida media 3) | `42.594` entradas (`minRaw: 41`) | Cruces y sinergias filtrados por volumen mínimo. |
| `ladderItemContext.json` | 3.5 MB | `26.22`, `26.23`, `26.24` (vida media 3) | `16.130` entradas (`minRaw: 18`) | Ítems finales por contexto (`ed/ad/el/ec/ac`). |
| `ladderTimeline.json` | 833 KB | Acumulado sin ponderar | `12.824` partidas, `545` líneas, marcas `[5, 10, 15, 20, 25]` | Sin ponderación por parche ni separación por parche. |
| `ladderDrafts.json` | 50 KB | `26.22/26.23/26.24` (sin campo `patch` por draft) | `400` drafts (`216` azules, `184` rojos; `2026-12-21T11:56Z` a `14:35Z`) | Sin bans y sin parche individual por partida. Solo apto para validación de pipeline, no inferencia estadística. |
| `proMeta.json` | 238 KB | Oracle's Elixir `2024–2026` (69 parches) | `30.198` partidas (`weightedGames`: `4.677,78`, vida media 120 días) | Competitivo profesional, **no SoloQ**. |

*Nota sobre los 83.887 juegos:* esa cifra es el total combinado de `26.22` + `26.23` + `26.24`, **no** 83.887 partidas del último parche (`26.24` aporta `40.488`). Además, no es el `n` de ningún campeón individual.

## 2. Cobertura efectiva por campeón × rol (`ladderMeta.json`)

- Campeones: **173** (pares teóricos `173 × 5 = 865`).
- Pares con al menos 1 observación: **807** (`58` con `0` observaciones).
- Partidas ponderadas de jugador: **656.695** (`avgWR = 0.5000`); bans ponderados: **635.305**.
- Matchups de línea (`lm.lane`): **20.380**. Sinergias (`lm.pairs`): **15.497**.

**Distribución por tamaño de muestra ponderada (`n`):**
- `n >= 200` (suficiente): **322** pares
- `50 <= n < 200` (moderada): **153** pares
- `30 <= n < 50` (mínima): **48** pares
- `10 <= n < 30` (limitada): **101** pares
- `0 < n < 10` (insuficiente): **183** pares
- `n = 0` (ausente): **58** pares

**Cobertura por rol:**
| Rol | Pares con datos | `n >= 30` | `n >= 100` | Partidas ponderadas | WR medio |
| --- | ---: | ---: | ---: | ---: | ---: |
| TOP | 172 | 128 | 106 | 132.412 | 50.01% |
| JUNGLE | 140 | 81 | 74 | 130.944 | 49.99% |
| MID | 167 | 124 | 93 | 131.421 | 50.00% |
| ADC | 159 | 95 | 68 | 130.055 | 50.00% |
| SUPPORT | 169 | 95 | 62 | 131.862 | 50.00% |

## 3. Qué se puede y qué NO se puede concluir

- **Sí soportado:** cobertura agregada, winrate con intervalo de confianza de Wilson por campeón+rol, cuotas propias por rol, procedencia de builds/runas (`DATOS` / `MUESTRA_BAJA` / `FALLBACK` / `SIN_BUILD_FIABLE`), y validación mecánica/SSR.
- **No soportado en este entorno:** conteo de duplicados o partidas descartadas en la descarga, evaluación estrictamente aislada por parche `26.24` (sin mezcla con `26.22/26.23`), y evaluación predictiva con potencia estadística sobre partidas crudas (`.cache/` ausente).
