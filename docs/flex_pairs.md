# Clasificación de los 69 pares `ladderRoleViable && !plausibleRoles` (T6)

Generado con `scripts/classify_flex_pairs.ts` sobre `src/data/ladderMeta.json` (solo campeones con `n_total ≥ 120`).

## Umbrales explícitos

- **JUGADA_REAL:** `share ≥ 8%` y `games ≥ 60`
- **FLEX_SECUNDARIO:** `share ≥ 5%` y `games ≥ 30`
- **RUIDO_O_ESCASA:** resto

## Conteos

- **Total analizados:** 69
- **JUGADA_REAL:** 41
- **FLEX_SECUNDARIO:** 28
- **RUIDO_O_ESCASA:** 0

> **Decisión sobre `championRoles.ts`:** NO se aplicó automáticamente porque modificar `plausibleRoles` afecta `engine_golden.json` y el resolvedor de roles rivales. Se deja listado abajo como propuesta de parche separado para medir con `engine-compare` en CI.

## Tabla completa

| Campeón | Rol faltante | Principal | `plausibleRoles` actual | Tier | Partidas | Total | Share | Clasificación |
|---|---|---|---|---|---:|---:|---:|---|
| AurelionSol | ADC | MID | [MID] | VIABLE_FLEX | 1269 | 2511 | 50.6% | JUGADA_REAL |
| Hwei | ADC | MID | [MID, SUPPORT] | VIABLE_FLEX | 1463 | 3889 | 37.6% | JUGADA_REAL |
| Sion | JUNGLE | TOP | [TOP] | OFF_META_PLAYABLE | 1836 | 5015 | 36.6% | JUGADA_REAL |
| Quinn | JUNGLE | TOP | [TOP, ADC] | VIABLE_FLEX | 582 | 1620 | 35.9% | JUGADA_REAL |
| Riven | MID | TOP | [TOP] | VIABLE_FLEX | 1418 | 4176 | 34.0% | JUGADA_REAL |
| Heimerdinger | ADC | SUPPORT | [SUPPORT, MID, TOP] | VIABLE_FLEX | 352 | 1159 | 30.4% | JUGADA_REAL |
| Fiddlesticks | SUPPORT | JUNGLE | [JUNGLE] | VIABLE_FLEX | 339 | 1591 | 21.3% | JUGADA_REAL |
| Gwen | MID | TOP | [TOP, JUNGLE] | OFF_META_PLAYABLE | 748 | 3775 | 19.8% | JUGADA_REAL |
| Cassiopeia | ADC | MID | [MID] | SITUATIONAL_FLEX | 492 | 2488 | 19.8% | JUGADA_REAL |
| Zoe | SUPPORT | MID | [MID] | OFF_META_PLAYABLE | 784 | 4042 | 19.4% | JUGADA_REAL |
| Cassiopeia | TOP | MID | [MID] | OFF_META_PLAYABLE | 481 | 2488 | 19.3% | JUGADA_REAL |
| Kennen | ADC | TOP | [TOP, MID] | OFF_META_PLAYABLE | 468 | 2463 | 19.0% | JUGADA_REAL |
| Katarina | ADC | MID | [MID] | NON_VIABLE | 937 | 4941 | 19.0% | JUGADA_REAL |
| Skarner | SUPPORT | JUNGLE | [JUNGLE, TOP] | OFF_META_PLAYABLE | 293 | 1621 | 18.1% | JUGADA_REAL |
| Azir | TOP | MID | [MID] | OFF_META_PLAYABLE | 307 | 1873 | 16.4% | JUGADA_REAL |
| Garen | MID | TOP | [TOP] | SITUATIONAL_FLEX | 541 | 3318 | 16.3% | JUGADA_REAL |
| Fizz | JUNGLE | MID | [MID] | SITUATIONAL_FLEX | 339 | 2079 | 16.3% | JUGADA_REAL |
| Singed | MID | TOP | [TOP] | SITUATIONAL_FLEX | 356 | 2194 | 16.2% | JUGADA_REAL |
| Quinn | MID | TOP | [TOP, ADC] | SITUATIONAL_FLEX | 258 | 1620 | 15.9% | JUGADA_REAL |
| Taliyah | ADC | MID | [MID, JUNGLE] | SITUATIONAL_FLEX | 1102 | 7576 | 14.5% | JUGADA_REAL |
| Anivia | SUPPORT | MID | [MID, TOP] | SITUATIONAL_FLEX | 467 | 3309 | 14.1% | JUGADA_REAL |
| Ivern | TOP | JUNGLE | [JUNGLE, SUPPORT] | OFF_META_PLAYABLE | 246 | 1754 | 14.0% | JUGADA_REAL |
| Lissandra | TOP | MID | [MID] | SITUATIONAL_FLEX | 380 | 2855 | 13.3% | JUGADA_REAL |
| Nunu | MID | JUNGLE | [JUNGLE] | SITUATIONAL_FLEX | 218 | 1643 | 13.3% | JUGADA_REAL |
| Ezreal | MID | ADC | [ADC] | OFF_META_PLAYABLE | 1708 | 13864 | 12.3% | JUGADA_REAL |
| Zed | TOP | MID | [MID, JUNGLE] | OFF_META_PLAYABLE | 764 | 6439 | 11.9% | JUGADA_REAL |
| Zoe | TOP | MID | [MID] | OFF_META_PLAYABLE | 420 | 4042 | 10.4% | JUGADA_REAL |
| Gangplank | MID | TOP | [TOP] | OFF_META_PLAYABLE | 335 | 3269 | 10.2% | JUGADA_REAL |
| Mordekaiser | JUNGLE | TOP | [TOP] | SITUATIONAL_FLEX | 194 | 1904 | 10.2% | JUGADA_REAL |
| Fiddlesticks | TOP | JUNGLE | [JUNGLE] | SITUATIONAL_FLEX | 155 | 1591 | 9.8% | JUGADA_REAL |
| Malzahar | TOP | MID | [MID] | SITUATIONAL_FLEX | 139 | 1479 | 9.4% | JUGADA_REAL |
| Briar | MID | JUNGLE | [JUNGLE] | SITUATIONAL_FLEX | 128 | 1397 | 9.2% | JUGADA_REAL |
| Sion | MID | TOP | [TOP] | SITUATIONAL_FLEX | 455 | 5015 | 9.1% | JUGADA_REAL |
| Brand | TOP | JUNGLE | [JUNGLE, SUPPORT, MID, ADC] | SITUATIONAL_FLEX | 109 | 1248 | 8.8% | JUGADA_REAL |
| Sylas | SUPPORT | MID | [MID, TOP, JUNGLE] | OFF_META_PLAYABLE | 822 | 9656 | 8.5% | JUGADA_REAL |
| Zyra | ADC | JUNGLE | [JUNGLE, SUPPORT] | OFF_META_PLAYABLE | 225 | 2651 | 8.5% | JUGADA_REAL |
| Rammus | SUPPORT | JUNGLE | [JUNGLE] | SITUATIONAL_FLEX | 36 | 424 | 8.5% | FLEX_SECUNDARIO |
| Leblanc | SUPPORT | MID | [MID] | OFF_META_PLAYABLE | 301 | 3571 | 8.4% | JUGADA_REAL |
| Riven | ADC | TOP | [TOP] | NON_VIABLE | 352 | 4176 | 8.4% | JUGADA_REAL |
| Annie | TOP | MID | [MID, SUPPORT] | OFF_META_PLAYABLE | 209 | 2505 | 8.4% | JUGADA_REAL |
| Trundle | SUPPORT | JUNGLE | [JUNGLE, TOP] | STRUCTURALLY_COSTLY | 89 | 1108 | 8.1% | JUGADA_REAL |
| Yorick | MID | TOP | [TOP] | OFF_META_PLAYABLE | 90 | 1114 | 8.1% | JUGADA_REAL |
| Kled | MID | TOP | [TOP] | OFF_META_PLAYABLE | 137 | 1719 | 8.0% | FLEX_SECUNDARIO |
| Neeko | TOP | SUPPORT | [SUPPORT, MID] | OFF_META_PLAYABLE | 210 | 2650 | 7.9% | FLEX_SECUNDARIO |
| Leblanc | TOP | MID | [MID] | OFF_META_PLAYABLE | 265 | 3571 | 7.4% | FLEX_SECUNDARIO |
| KogMaw | TOP | ADC | [ADC, MID] | OFF_META_PLAYABLE | 200 | 2767 | 7.2% | FLEX_SECUNDARIO |
| Kassadin | TOP | MID | [MID] | SITUATIONAL_FLEX | 203 | 3140 | 6.5% | FLEX_SECUNDARIO |
| Veigar | TOP | MID | [MID, SUPPORT, ADC] | SITUATIONAL_FLEX | 126 | 1980 | 6.4% | FLEX_SECUNDARIO |
| Teemo | JUNGLE | TOP | [TOP] | NON_VIABLE | 105 | 1657 | 6.4% | FLEX_SECUNDARIO |
| Vex | TOP | MID | [MID] | SITUATIONAL_FLEX | 91 | 1455 | 6.3% | FLEX_SECUNDARIO |
| Azir | ADC | MID | [MID] | OFF_META_PLAYABLE | 114 | 1873 | 6.1% | FLEX_SECUNDARIO |
| Riven | JUNGLE | TOP | [TOP] | OFF_META_PLAYABLE | 252 | 4176 | 6.0% | FLEX_SECUNDARIO |
| Karthus | MID | JUNGLE | [JUNGLE, ADC] | OFF_META_PLAYABLE | 200 | 3313 | 6.0% | FLEX_SECUNDARIO |
| Zac | MID | JUNGLE | [JUNGLE, TOP, SUPPORT] | OFF_META_PLAYABLE | 140 | 2362 | 5.9% | FLEX_SECUNDARIO |
| Briar | TOP | JUNGLE | [JUNGLE] | OFF_META_PLAYABLE | 80 | 1397 | 5.7% | FLEX_SECUNDARIO |
| Renekton | MID | TOP | [TOP] | OFF_META_PLAYABLE | 217 | 3811 | 5.7% | FLEX_SECUNDARIO |
| Kalista | TOP | ADC | [ADC] | OFF_META_PLAYABLE | 238 | 4190 | 5.7% | FLEX_SECUNDARIO |
| XinZhao | TOP | JUNGLE | [JUNGLE] | OFF_META_PLAYABLE | 106 | 1881 | 5.6% | FLEX_SECUNDARIO |
| XinZhao | MID | JUNGLE | [JUNGLE] | OFF_META_PLAYABLE | 106 | 1881 | 5.6% | FLEX_SECUNDARIO |
| Anivia | ADC | MID | [MID, TOP] | OFF_META_PLAYABLE | 184 | 3309 | 5.6% | FLEX_SECUNDARIO |
| AurelionSol | TOP | MID | [MID] | SITUATIONAL_FLEX | 139 | 2511 | 5.5% | FLEX_SECUNDARIO |
| Fizz | TOP | MID | [MID] | SITUATIONAL_FLEX | 114 | 2079 | 5.5% | FLEX_SECUNDARIO |
| Sejuani | SUPPORT | JUNGLE | [JUNGLE, TOP] | OFF_META_PLAYABLE | 59 | 1090 | 5.4% | FLEX_SECUNDARIO |
| Nidalee | SUPPORT | JUNGLE | [JUNGLE, TOP] | OFF_META_PLAYABLE | 168 | 3116 | 5.4% | FLEX_SECUNDARIO |
| Kindred | ADC | JUNGLE | [JUNGLE] | SITUATIONAL_FLEX | 149 | 2775 | 5.4% | FLEX_SECUNDARIO |
| Akshan | ADC | MID | [MID, TOP] | SITUATIONAL_FLEX | 171 | 3195 | 5.4% | FLEX_SECUNDARIO |
| Corki | TOP | ADC | [ADC, MID] | OFF_META_PLAYABLE | 411 | 7870 | 5.2% | FLEX_SECUNDARIO |
| Mordekaiser | MID | TOP | [TOP] | SITUATIONAL_FLEX | 98 | 1904 | 5.2% | FLEX_SECUNDARIO |
| Ahri | TOP | MID | [MID] | OFF_META_PLAYABLE | 358 | 6979 | 5.1% | FLEX_SECUNDARIO |

## Parche sugerido separado (NO aplicado en esta tanda)

Añadir los pares `JUGADA_REAL` a `plausibleRoles` en `src/utils/championRoles.ts` detrás de una auditoría de `engine_golden.json` + CI `engine-compare`:

- `AurelionSol`: agregar `'ADC'` a `plausibleRoles` (1269/2511 = 50.6%, tier actual `VIABLE_FLEX`)
- `Hwei`: agregar `'ADC'` a `plausibleRoles` (1463/3889 = 37.6%, tier actual `VIABLE_FLEX`)
- `Sion`: agregar `'JUNGLE'` a `plausibleRoles` (1836/5015 = 36.6%, tier actual `OFF_META_PLAYABLE`)
- `Quinn`: agregar `'JUNGLE'` a `plausibleRoles` (582/1620 = 35.9%, tier actual `VIABLE_FLEX`)
- `Riven`: agregar `'MID'` a `plausibleRoles` (1418/4176 = 34.0%, tier actual `VIABLE_FLEX`)
- `Heimerdinger`: agregar `'ADC'` a `plausibleRoles` (352/1159 = 30.4%, tier actual `VIABLE_FLEX`)
- `Fiddlesticks`: agregar `'SUPPORT'` a `plausibleRoles` (339/1591 = 21.3%, tier actual `VIABLE_FLEX`)
- `Gwen`: agregar `'MID'` a `plausibleRoles` (748/3775 = 19.8%, tier actual `OFF_META_PLAYABLE`)
- `Cassiopeia`: agregar `'ADC'` a `plausibleRoles` (492/2488 = 19.8%, tier actual `SITUATIONAL_FLEX`)
- `Zoe`: agregar `'SUPPORT'` a `plausibleRoles` (784/4042 = 19.4%, tier actual `OFF_META_PLAYABLE`)
- `Cassiopeia`: agregar `'TOP'` a `plausibleRoles` (481/2488 = 19.3%, tier actual `OFF_META_PLAYABLE`)
- `Kennen`: agregar `'ADC'` a `plausibleRoles` (468/2463 = 19.0%, tier actual `OFF_META_PLAYABLE`)
- `Katarina`: agregar `'ADC'` a `plausibleRoles` (937/4941 = 19.0%, tier actual `NON_VIABLE`)
- `Skarner`: agregar `'SUPPORT'` a `plausibleRoles` (293/1621 = 18.1%, tier actual `OFF_META_PLAYABLE`)
- `Azir`: agregar `'TOP'` a `plausibleRoles` (307/1873 = 16.4%, tier actual `OFF_META_PLAYABLE`)
- `Garen`: agregar `'MID'` a `plausibleRoles` (541/3318 = 16.3%, tier actual `SITUATIONAL_FLEX`)
- `Fizz`: agregar `'JUNGLE'` a `plausibleRoles` (339/2079 = 16.3%, tier actual `SITUATIONAL_FLEX`)
- `Singed`: agregar `'MID'` a `plausibleRoles` (356/2194 = 16.2%, tier actual `SITUATIONAL_FLEX`)
- `Quinn`: agregar `'MID'` a `plausibleRoles` (258/1620 = 15.9%, tier actual `SITUATIONAL_FLEX`)
- `Taliyah`: agregar `'ADC'` a `plausibleRoles` (1102/7576 = 14.5%, tier actual `SITUATIONAL_FLEX`)
- `Anivia`: agregar `'SUPPORT'` a `plausibleRoles` (467/3309 = 14.1%, tier actual `SITUATIONAL_FLEX`)
- `Ivern`: agregar `'TOP'` a `plausibleRoles` (246/1754 = 14.0%, tier actual `OFF_META_PLAYABLE`)
- `Lissandra`: agregar `'TOP'` a `plausibleRoles` (380/2855 = 13.3%, tier actual `SITUATIONAL_FLEX`)
- `Nunu`: agregar `'MID'` a `plausibleRoles` (218/1643 = 13.3%, tier actual `SITUATIONAL_FLEX`)
- `Ezreal`: agregar `'MID'` a `plausibleRoles` (1708/13864 = 12.3%, tier actual `OFF_META_PLAYABLE`)
- `Zed`: agregar `'TOP'` a `plausibleRoles` (764/6439 = 11.9%, tier actual `OFF_META_PLAYABLE`)
- `Zoe`: agregar `'TOP'` a `plausibleRoles` (420/4042 = 10.4%, tier actual `OFF_META_PLAYABLE`)
- `Gangplank`: agregar `'MID'` a `plausibleRoles` (335/3269 = 10.2%, tier actual `OFF_META_PLAYABLE`)
- `Mordekaiser`: agregar `'JUNGLE'` a `plausibleRoles` (194/1904 = 10.2%, tier actual `SITUATIONAL_FLEX`)
- `Fiddlesticks`: agregar `'TOP'` a `plausibleRoles` (155/1591 = 9.8%, tier actual `SITUATIONAL_FLEX`)
- `Malzahar`: agregar `'TOP'` a `plausibleRoles` (139/1479 = 9.4%, tier actual `SITUATIONAL_FLEX`)
- `Briar`: agregar `'MID'` a `plausibleRoles` (128/1397 = 9.2%, tier actual `SITUATIONAL_FLEX`)
- `Sion`: agregar `'MID'` a `plausibleRoles` (455/5015 = 9.1%, tier actual `SITUATIONAL_FLEX`)
- `Brand`: agregar `'TOP'` a `plausibleRoles` (109/1248 = 8.8%, tier actual `SITUATIONAL_FLEX`)
- `Sylas`: agregar `'SUPPORT'` a `plausibleRoles` (822/9656 = 8.5%, tier actual `OFF_META_PLAYABLE`)
- `Zyra`: agregar `'ADC'` a `plausibleRoles` (225/2651 = 8.5%, tier actual `OFF_META_PLAYABLE`)
- `Leblanc`: agregar `'SUPPORT'` a `plausibleRoles` (301/3571 = 8.4%, tier actual `OFF_META_PLAYABLE`)
- `Riven`: agregar `'ADC'` a `plausibleRoles` (352/4176 = 8.4%, tier actual `NON_VIABLE`)
- `Annie`: agregar `'TOP'` a `plausibleRoles` (209/2505 = 8.4%, tier actual `OFF_META_PLAYABLE`)
- `Trundle`: agregar `'SUPPORT'` a `plausibleRoles` (89/1108 = 8.1%, tier actual `STRUCTURALLY_COSTLY`)
- `Yorick`: agregar `'MID'` a `plausibleRoles` (90/1114 = 8.1%, tier actual `OFF_META_PLAYABLE`)
