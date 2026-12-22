# Cobertura 173 campeones × roles (T1 / T8)

Generado con `scripts/audit_coverage.ts` usando catálogo DDragon `16.24.1`, `ladderBuilds.json` (601 pares, refDate `2026-12-21`) y `patchChanges.json`.

## ANTES / DESPUÉS (T8: modo estricto OFF vs overlay con `lowSampleRunes` + `BuildDataState`)

| Métrica | ANTES (umbral estricto ≥25) | DESPUÉS (overlay `lowSampleRunes`) |
|---|---:|---:|
| Pares sin build propia | 195 | 195 *(cubiertos por `FALLBACK`: 188; `SIN_BUILD_FIABLE`: 7)* |
| Pares sin runas propias | 275 | **198** *(rescatados con aviso `MUESTRA BAJA`: 77)* |
| Builds con `n < 30` | 63 | 63 *(rotuladas `MUESTRA BAJA`)* |
| `runes.emptyDespiteGames` (`n≥25`) | 48 | **1** *(solo `KogMaw@SUPPORT`, share <30%)* |
| Campos inválidos totales | 48 | **1** |

Estados `BuildDataState` (pares viables/ladder): `DATOS=516`, `MUESTRA_BAJA=52`, `FALLBACK=188`, `SIN_BUILD_FIABLE=7`.

## Resumen ejecutivo

- **Campeones en roster:** 173
- **Pares campeón×rol evaluados (viables, plausibles o con dato ladder):** 796
- **Campeones con rol principal completo (pool + build + runas sin error):** 173 / 173
- **Campeones con al menos un rol secundario cubierto solo por fallback del rol principal:** 150
- **Campeones con al menos un rol viable con hueco SIN fallback:** 0
- **Pares viables/ladder sin build propia:** 195 (275 pares totales con hueco tienen fallback de rol principal; 0 sin fallback)
- **Pares viables/ladder sin runas propias (estricto / overlay):** 275 / 198
- **Pares con build de muestra baja (n < 30):** 63
- **Excepciones lanzadas:** 0
- **Filas con campos inválidos / NaN / undefined / #id (estricto / overlay):** 48 / 1
- **Campeones con cambios registrados en `patchChanges.json`:** 38

## Huecos y roles sin datos completos (sin ocultar ninguno)

| Campeón | Rol | Tier | Ladder viable | Build n | Build OK | Runas OK | Fallback rol principal | Error / Campos |
|---|---|---|---|---:|:---:|:---:|---|---|
| Aatrox | SUPPORT | OFF_META_PLAYABLE | No | 20 | Baja | No | Sí (TOP, n=3261) | — |
| Ahri | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=7186) | — |
| Akali | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=4570) | — |
| Akali | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=4570) | — |
| Akshan | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=2880) | — |
| Akshan | SUPPORT | OFF_META_PLAYABLE | No | 37 | Sí | No | Sí (MID, n=2880) | runes.emptyDespiteGames |
| Alistar | TOP | OFF_META_PLAYABLE | No | 19 | Baja | No | Sí (SUPPORT, n=9292) | — |
| Alistar | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=9292) | — |
| Alistar | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=9292) | — |
| Ambessa | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=5074) | — |
| Amumu | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=480) | — |
| Amumu | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=480) | — |
| Amumu | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=480) | — |
| Annie | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=2114) | — |
| Aphelios | TOP | OFF_META_PLAYABLE | No | 20 | Baja | No | Sí (ADC, n=4033) | — |
| Aphelios | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (ADC, n=4033) | — |
| Aphelios | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=4033) | — |
| Ashe | TOP | OFF_META_PLAYABLE | No | 18 | Baja | No | Sí (ADC, n=2394) | — |
| Ashe | MID | OFF_META_PLAYABLE | No | 19 | Baja | No | Sí (ADC, n=2394) | — |
| AurelionSol | SUPPORT | OFF_META_PLAYABLE | No | 15 | Baja | No | Sí (MID, n=1129) | — |
| Aurora | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=2982) | — |
| Azir | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=1614) | — |
| Bard | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5014) | — |
| Bard | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=5014) | — |
| Bard | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5014) | — |
| Bard | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5014) | — |
| Belveth | TOP | OFF_META_PLAYABLE | No | 27 | Baja | No | Sí (JUNGLE, n=2169) | runes.emptyDespiteGames |
| Belveth | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=2169) | — |
| Belveth | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=2169) | — |
| Blitzcrank | TOP | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=4801) | — |
| Blitzcrank | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=4801) | — |
| Blitzcrank | MID | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=4801) | — |
| Braum | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=3463) | — |
| Braum | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=3463) | — |
| Braum | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=3463) | — |
| Briar | SUPPORT | OFF_META_PLAYABLE | No | 22 | Baja | No | Sí (JUNGLE, n=1265) | — |
| Caitlyn | TOP | OFF_META_PLAYABLE | No | 33 | Sí | No | Sí (ADC, n=4192) | runes.emptyDespiteGames |
| Caitlyn | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=4192) | — |
| Cassiopeia | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=1693) | — |
| Corki | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=7389) | — |
| Darius | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=3512) | — |
| Diana | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=2251) | — |
| Draven | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=3810) | — |
| DrMundo | ADC | STRUCTURALLY_COSTLY | No | 20 | Baja | No | Sí (TOP, n=2489) | — |
| DrMundo | SUPPORT | OFF_META_PLAYABLE | No | 23 | Baja | No | Sí (TOP, n=2489) | — |
| Elise | MID | OFF_META_PLAYABLE | No | 36 | Sí | No | Sí (SUPPORT, n=1147) | runes.emptyDespiteGames |
| Elise | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=1147) | — |
| Evelynn | TOP | OFF_META_PLAYABLE | No | 30 | Sí | No | Sí (JUNGLE, n=1606) | runes.emptyDespiteGames |
| Evelynn | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=1606) | — |
| Evelynn | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=1606) | — |
| Fiddlesticks | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=1161) | — |
| Fiora | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=4775) | — |
| Fizz | SUPPORT | OFF_META_PLAYABLE | No | 17 | Baja | No | Sí (MID, n=1721) | — |
| Galio | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=4410) | — |
| Gangplank | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=3244) | — |
| Gangplank | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=3244) | — |
| Garen | JUNGLE | OFF_META_PLAYABLE | No | 22 | Baja | No | Sí (TOP, n=3031) | — |
| Garen | SUPPORT | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=3031) | — |
| Gnar | JUNGLE | OFF_META_PLAYABLE | No | 24 | Baja | No | Sí (TOP, n=3627) | — |
| Gnar | MID | OFF_META_PLAYABLE | No | 26 | Baja | No | Sí (TOP, n=3627) | runes.emptyDespiteGames |
| Gnar | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=3627) | — |
| Gnar | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=3627) | — |
| Graves | MID | OFF_META_PLAYABLE | No | 27 | Baja | No | Sí (JUNGLE, n=5944) | runes.emptyDespiteGames |
| Graves | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=5944) | — |
| Graves | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=5944) | — |
| Gwen | SUPPORT | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=2206) | — |
| Hecarim | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=5518) | — |
| Hecarim | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=5518) | — |
| Hecarim | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=5518) | — |
| Heimerdinger | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=85) | — |
| Hwei | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=2330) | — |
| Illaoi | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=947) | — |
| Irelia | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=3256) | — |
| Irelia | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=3256) | — |
| Janna | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5831) | — |
| Janna | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5831) | — |
| JarvanIV | TOP | OFF_META_PLAYABLE | No | 17 | Baja | No | Sí (JUNGLE, n=7543) | — |
| JarvanIV | MID | OFF_META_PLAYABLE | No | 38 | Sí | No | Sí (JUNGLE, n=7543) | runes.emptyDespiteGames |
| Jayce | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=5581) | — |
| Jhin | JUNGLE | STRUCTURALLY_COSTLY | No | 22 | Baja | No | Sí (ADC, n=11946) | — |
| Jhin | SUPPORT | OFF_META_PLAYABLE | No | 27 | Baja | No | Sí (ADC, n=11946) | runes.emptyDespiteGames |
| Jinx | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=4124) | — |
| Jinx | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (ADC, n=4124) | — |
| Jinx | MID | OFF_META_PLAYABLE | No | 19 | Baja | No | Sí (ADC, n=4124) | — |
| Jinx | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=4124) | — |
| Kaisa | JUNGLE | STRUCTURALLY_COSTLY | No | 22 | Baja | No | Sí (ADC, n=6768) | — |
| Kaisa | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=6768) | — |
| Kalista | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (ADC, n=4174) | — |
| Kalista | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=4174) | — |
| Karma | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=7112) | — |
| Kassadin | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=3225) | — |
| Kassadin | SUPPORT | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=3225) | — |
| Katarina | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=4178) | — |
| Kayle | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=1740) | — |
| Kayle | SUPPORT | STRUCTURALLY_COSTLY | No | 23 | Baja | No | Sí (TOP, n=1740) | — |
| Kayn | MID | OFF_META_PLAYABLE | No | 29 | Baja | No | Sí (JUNGLE, n=2955) | runes.emptyDespiteGames |
| Kayn | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=2955) | — |
| Khazix | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=5375) | — |
| Khazix | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=5375) | — |
| Khazix | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=5375) | — |
| Kindred | TOP | OFF_META_PLAYABLE | No | 31 | Sí | No | Sí (JUNGLE, n=2859) | runes.emptyDespiteGames |
| Kindred | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=2859) | — |
| Kindred | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=2859) | — |
| Kled | JUNGLE | OFF_META_PLAYABLE | No | 18 | Baja | No | Sí (TOP, n=1677) | — |
| Kled | SUPPORT | OFF_META_PLAYABLE | No | 35 | Sí | No | Sí (TOP, n=1677) | runes.emptyDespiteGames |
| KogMaw | SUPPORT | OFF_META_PLAYABLE | No | 35 | Sí | No | Sí (ADC, n=2234) | runes.emptyDespiteGames |
| KSante | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=4246) | — |
| KSante | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=4246) | — |
| Leblanc | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=3310) | — |
| Leona | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=3825) | — |
| Leona | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=3825) | — |
| Leona | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=3825) | — |
| Lillia | TOP | OFF_META_PLAYABLE | No | 22 | Baja | No | Sí (JUNGLE, n=3393) | — |
| Lillia | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=3393) | — |
| Lillia | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=3393) | — |
| Lillia | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=3393) | — |
| Lissandra | ADC | OFF_META_PLAYABLE | No | 35 | Sí | No | Sí (MID, n=2620) | runes.emptyDespiteGames |
| Lucian | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=4743) | — |
| Lulu | MID | OFF_META_PLAYABLE | No | 25 | Baja | No | Sí (SUPPORT, n=9785) | runes.emptyDespiteGames |
| Lulu | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=9785) | — |
| Lux | TOP | OFF_META_PLAYABLE | No | 40 | Sí | No | Sí (SUPPORT, n=1434) | runes.emptyDespiteGames |
| Lux | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=1434) | — |
| Malphite | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=4165) | — |
| Malphite | SUPPORT | OFF_META_PLAYABLE | No | 28 | Baja | No | Sí (TOP, n=4165) | runes.emptyDespiteGames |
| Malzahar | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=1387) | — |
| Maokai | MID | OFF_META_PLAYABLE | No | 18 | Baja | No | Sí (JUNGLE, n=242) | — |
| Maokai | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (JUNGLE, n=242) | — |
| MasterYi | SUPPORT | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (JUNGLE, n=2052) | — |
| Mel | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=1390) | — |
| Milio | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=2881) | — |
| Milio | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=2881) | — |
| Milio | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=2881) | — |
| MissFortune | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=2370) | — |
| MissFortune | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=2370) | — |
| MonkeyKing | MID | OFF_META_PLAYABLE | No | 31 | Sí | No | Sí (JUNGLE, n=2186) | runes.emptyDespiteGames |
| MonkeyKing | SUPPORT | OFF_META_PLAYABLE | No | 27 | Baja | No | Sí (JUNGLE, n=2186) | runes.emptyDespiteGames |
| Mordekaiser | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=1771) | — |
| Morgana | TOP | OFF_META_PLAYABLE | No | 24 | Baja | No | Sí (SUPPORT, n=1158) | — |
| Naafiri | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=3831) | — |
| Nami | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=8612) | — |
| Nami | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=8612) | — |
| Nami | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=8612) | — |
| Nasus | JUNGLE | VIABLE_FLEX | No | 43 | Sí | No | Sí (TOP, n=1306) | runes.emptyDespiteGames |
| Nasus | SUPPORT | STRUCTURALLY_COSTLY | No | 21 | Baja | No | Sí (TOP, n=1306) | — |
| Nautilus | TOP | OFF_META_PLAYABLE | No | 26 | Baja | No | Sí (SUPPORT, n=10421) | runes.emptyDespiteGames |
| Nautilus | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=10421) | — |
| Nautilus | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=10421) | — |
| Nidalee | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=3097) | — |
| Nilah | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=589) | — |
| Nilah | JUNGLE | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=589) | — |
| Nilah | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=589) | — |
| Nilah | SUPPORT | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (ADC, n=589) | — |
| Nocturne | MID | OFF_META_PLAYABLE | No | 22 | Baja | No | Sí (JUNGLE, n=1361) | — |
| Nocturne | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=1361) | — |
| Nunu | TOP | OFF_META_PLAYABLE | No | 25 | Baja | No | Sí (JUNGLE, n=1504) | runes.emptyDespiteGames |
| Nunu | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (JUNGLE, n=1504) | — |
| Olaf | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=4179) | — |
| Orianna | ADC | OFF_META_PLAYABLE | No | 67 | Sí | No | Sí (MID, n=4155) | runes.emptyDespiteGames |
| Orianna | SUPPORT | OFF_META_PLAYABLE | No | 31 | Sí | No | Sí (MID, n=4155) | runes.emptyDespiteGames |
| Ornn | JUNGLE | OFF_META_PLAYABLE | No | 23 | Baja | No | Sí (TOP, n=2948) | — |
| Ornn | MID | OFF_META_PLAYABLE | No | 44 | Sí | No | Sí (TOP, n=2948) | runes.emptyDespiteGames |
| Ornn | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=2948) | — |
| Ornn | SUPPORT | OFF_META_PLAYABLE | No | 40 | Sí | No | Sí (TOP, n=2948) | runes.emptyDespiteGames |
| Poppy | MID | OFF_META_PLAYABLE | No | 23 | Baja | No | Sí (JUNGLE, n=174) | — |
| Poppy | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (JUNGLE, n=174) | — |
| Pyke | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=4491) | — |
| Pyke | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=4491) | — |
| Quinn | ADC | SITUATIONAL_FLEX | No | 46 | Sí | No | Sí (TOP, n=764) | runes.emptyDespiteGames |
| Rakan | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5442) | — |
| Rakan | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=5442) | — |
| Rakan | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5442) | — |
| Rakan | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5442) | — |
| Rammus | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=415) | — |
| Rammus | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=415) | — |
| Rammus | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (JUNGLE, n=415) | — |
| RekSai | MID | OFF_META_PLAYABLE | No | 30 | Sí | No | Sí (JUNGLE, n=2228) | runes.emptyDespiteGames |
| Rell | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5445) | — |
| Rell | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=5445) | — |
| Rell | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5445) | — |
| Rell | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=5445) | — |
| Renata | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=2044) | — |
| Renata | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=2044) | — |
| Renata | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=2044) | — |
| Renekton | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=3987) | — |
| Rengar | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=4026) | — |
| Riven | SUPPORT | OFF_META_PLAYABLE | No | 21 | Baja | No | Sí (TOP, n=2381) | — |
| Rumble | SUPPORT | OFF_META_PLAYABLE | No | 29 | Baja | No | Sí (TOP, n=1639) | runes.emptyDespiteGames |
| Ryze | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=1931) | — |
| Ryze | ADC | OFF_META_PLAYABLE | No | 30 | Sí | No | Sí (MID, n=1931) | runes.emptyDespiteGames |
| Ryze | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=1931) | — |
| Samira | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=1794) | — |
| Samira | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (ADC, n=1794) | — |
| Samira | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=1794) | — |
| Samira | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=1794) | — |
| Sejuani | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (JUNGLE, n=805) | — |
| Senna | TOP | OFF_META_PLAYABLE | No | 19 | Baja | No | Sí (ADC, n=304) | — |
| Senna | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=304) | — |
| Seraphine | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=3131) | — |
| Sett | JUNGLE | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=1587) | — |
| Shaco | TOP | OFF_META_PLAYABLE | No | 20 | Baja | No | Sí (JUNGLE, n=1815) | — |
| Shaco | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=1815) | — |
| Shyvana | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=1514) | — |
| Shyvana | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=1514) | — |
| Singed | JUNGLE | OFF_META_PLAYABLE | No | 40 | Sí | No | Sí (TOP, n=1833) | runes.emptyDespiteGames |
| Sion | ADC | STRUCTURALLY_COSTLY | No | 31 | Sí | No | Sí (TOP, n=2790) | runes.emptyDespiteGames |
| Sivir | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=2951) | — |
| Sivir | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (ADC, n=2951) | — |
| Sivir | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=2951) | — |
| Skarner | MID | OFF_META_PLAYABLE | No | 16 | Baja | No | Sí (JUNGLE, n=1284) | — |
| Skarner | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (JUNGLE, n=1284) | — |
| Smolder | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=1855) | — |
| Sona | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=5413) | — |
| Sona | MID | OFF_META_PLAYABLE | No | 15 | Baja | No | Sí (SUPPORT, n=5413) | — |
| Sona | ADC | OFF_META_PLAYABLE | No | 25 | Baja | No | Sí (SUPPORT, n=5413) | runes.emptyDespiteGames |
| Soraka | MID | OFF_META_PLAYABLE | No | 22 | Baja | No | Sí (SUPPORT, n=3376) | — |
| Swain | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=1005) | — |
| Syndra | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=5343) | — |
| TahmKench | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=781) | — |
| Talon | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=1124) | — |
| Taric | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=1248) | — |
| Taric | JUNGLE | OFF_META_PLAYABLE | No | 26 | Baja | No | Sí (SUPPORT, n=1248) | runes.emptyDespiteGames |
| Taric | MID | OFF_META_PLAYABLE | No | 16 | Baja | No | Sí (SUPPORT, n=1248) | — |
| Taric | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=1248) | — |
| Teemo | MID | OFF_META_PLAYABLE | No | 32 | Sí | No | Sí (TOP, n=1589) | runes.emptyDespiteGames |
| Teemo | ADC | OFF_META_PLAYABLE | No | 34 | Sí | No | Sí (TOP, n=1589) | runes.emptyDespiteGames |
| Thresh | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=6790) | — |
| Thresh | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=6790) | — |
| Thresh | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (SUPPORT, n=6790) | — |
| Tristana | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (ADC, n=3587) | — |
| Tristana | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=3587) | — |
| Trundle | MID | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=334) | — |
| Tryndamere | SUPPORT | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=2364) | — |
| TwistedFate | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=3880) | — |
| Udyr | MID | SITUATIONAL_FLEX | No | 36 | Sí | No | Sí (TOP, n=493) | runes.emptyDespiteGames |
| Udyr | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=493) | — |
| Udyr | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=493) | — |
| Urgot | JUNGLE | OFF_META_PLAYABLE | No | 30 | Sí | No | Sí (TOP, n=2141) | runes.emptyDespiteGames |
| Urgot | ADC | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=2141) | — |
| Urgot | SUPPORT | OFF_META_PLAYABLE | No | 18 | Baja | No | Sí (TOP, n=2141) | — |
| Varus | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=2518) | — |
| Vayne | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=1810) | — |
| Veigar | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=1055) | — |
| Velkoz | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (SUPPORT, n=1351) | — |
| Vex | ADC | OFF_META_PLAYABLE | No | 52 | Sí | No | Sí (MID, n=1413) | runes.emptyDespiteGames |
| Vex | SUPPORT | OFF_META_PLAYABLE | No | 46 | Sí | No | Sí (MID, n=1413) | runes.emptyDespiteGames |
| Vi | TOP | OFF_META_PLAYABLE | No | 25 | Baja | No | Sí (JUNGLE, n=3099) | runes.emptyDespiteGames |
| Vi | MID | OFF_META_PLAYABLE | No | 22 | Baja | No | Sí (JUNGLE, n=3099) | — |
| Viego | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=4422) | — |
| Viktor | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=4524) | — |
| Viktor | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=4524) | — |
| Vladimir | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=3070) | — |
| Volibear | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=1583) | — |
| Volibear | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=1583) | — |
| Warwick | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=677) | — |
| Xayah | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=6030) | — |
| Xayah | MID | OFF_META_PLAYABLE | No | 26 | Baja | No | Sí (ADC, n=6030) | runes.emptyDespiteGames |
| Xayah | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=6030) | — |
| Xerath | TOP | OFF_META_PLAYABLE | No | 16 | Baja | No | Sí (MID, n=2050) | — |
| XinZhao | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=1851) | — |
| Yasuo | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=4442) | — |
| Yasuo | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=4442) | — |
| Yone | JUNGLE | STRUCTURALLY_COSTLY | No | 34 | Sí | No | Sí (MID, n=5842) | runes.emptyDespiteGames |
| Yone | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (MID, n=5842) | — |
| Yorick | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (TOP, n=1111) | — |
| Yorick | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (TOP, n=1111) | — |
| Yunara | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=8507) | — |
| Yunara | MID | OFF_META_PLAYABLE | No | 17 | Baja | No | Sí (ADC, n=8507) | — |
| Yunara | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=8507) | — |
| Zaahen | SUPPORT | OFF_META_PLAYABLE | No | 16 | Baja | No | Sí (TOP, n=2740) | — |
| Zac | ADC | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (JUNGLE, n=1826) | — |
| Zeri | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=6181) | — |
| Ziggs | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=1556) | — |
| Ziggs | SUPPORT | OFF_META_PLAYABLE | No | 0 | No | No | Sí (ADC, n=1556) | — |
| Zoe | JUNGLE | STRUCTURALLY_COSTLY | No | 0 | No | No | Sí (MID, n=2975) | — |
| Zyra | TOP | OFF_META_PLAYABLE | No | 0 | No | No | Sí (JUNGLE, n=2032) | — |

## Tabla completa (campeón × rol)

| Campeón | Rol | Pool | Tier | Build n | Build | Runas | Advice | Fallback | Parche Δ | Campos |
|---|---|:---:|---|---:|:---:|:---:|:---:|---|:---:|---|
| Aatrox | TOP | Sí | VIABLE_FLEX | 3261 | OK | OK(3) | OK | — | Sí | — |
| Aatrox | JUNGLE | Sí | VIABLE_FLEX | 1224 | OK | OK(2) | OK | — | Sí | — |
| Aatrox | MID | Sí | OFF_META_PLAYABLE | 95 | OK | OK(1) | OK | — | Sí | — |
| Aatrox | SUPPORT | Sí | OFF_META_PLAYABLE | 20 | BAJA | NO | OK | TOP(3261) | Sí | — |
| Ahri | TOP | Sí | OFF_META_PLAYABLE | 402 | OK | OK(2) | OK | — | No | — |
| Ahri | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(7186) | No | — |
| Ahri | MID | Sí | PRIMARY_STANDARD | 7186 | OK | OK(2) | OK | — | No | — |
| Ahri | ADC | Sí | OFF_META_PLAYABLE | 135 | OK | OK(1) | OK | — | No | — |
| Ahri | SUPPORT | Sí | OFF_META_PLAYABLE | 43 | OK | OK(1) | OK | — | No | — |
| Akali | TOP | Sí | SITUATIONAL_FLEX | 2284 | OK | OK(2) | OK | — | No | — |
| Akali | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(4570) | No | — |
| Akali | MID | Sí | PRIMARY_STANDARD | 4570 | OK | OK(3) | OK | — | No | — |
| Akali | ADC | No | NON_VIABLE | 53 | OK | OK(1) | OK | — | No | — |
| Akali | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(4570) | No | — |
| Akshan | TOP | Sí | SITUATIONAL_FLEX | 380 | OK | OK(1) | OK | — | No | — |
| Akshan | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(2880) | No | — |
| Akshan | MID | Sí | VIABLE_FLEX | 2880 | OK | OK(1) | OK | — | No | — |
| Akshan | ADC | Sí | SITUATIONAL_FLEX | 187 | OK | OK(1) | OK | — | No | — |
| Akshan | SUPPORT | Sí | OFF_META_PLAYABLE | 37 | OK | NO | OK | MID(2880) | No | runes.emptyDespiteGames |
| Alistar | TOP | Sí | OFF_META_PLAYABLE | 19 | BAJA | NO | OK | SUPPORT(9292) | No | — |
| Alistar | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(9292) | No | — |
| Alistar | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(9292) | No | — |
| Alistar | SUPPORT | Sí | PRIMARY_STANDARD | 9292 | OK | OK(4) | OK | — | No | — |
| Ambessa | TOP | Sí | PRIMARY_STANDARD | 5074 | OK | OK(4) | OK | — | No | — |
| Ambessa | JUNGLE | Sí | SITUATIONAL_FLEX | 1531 | OK | OK(2) | OK | — | No | — |
| Ambessa | MID | Sí | OFF_META_PLAYABLE | 528 | OK | OK(4) | OK | — | No | — |
| Ambessa | ADC | No | NON_VIABLE | 23 | BAJA | NO | OK | TOP(5074) | No | — |
| Ambessa | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(5074) | No | — |
| Amumu | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(480) | No | — |
| Amumu | JUNGLE | Sí | VIABLE_FLEX | 410 | OK | OK(2) | OK | — | No | — |
| Amumu | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(480) | No | — |
| Amumu | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(480) | No | — |
| Amumu | SUPPORT | Sí | VIABLE_FLEX | 480 | OK | OK(3) | OK | — | No | — |
| Anivia | TOP | Sí | VIABLE_FLEX | 1101 | OK | OK(3) | OK | — | No | — |
| Anivia | MID | Sí | VIABLE_FLEX | 1830 | OK | OK(3) | OK | — | No | — |
| Anivia | ADC | Sí | OFF_META_PLAYABLE | 207 | OK | OK(1) | OK | — | No | — |
| Anivia | SUPPORT | Sí | SITUATIONAL_FLEX | 518 | OK | OK(2) | OK | — | No | — |
| Annie | TOP | Sí | OFF_META_PLAYABLE | 226 | OK | OK(2) | OK | — | No | — |
| Annie | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(2114) | No | — |
| Annie | MID | Sí | PRIMARY_STANDARD | 2114 | OK | OK(2) | OK | — | No | — |
| Annie | ADC | Sí | OFF_META_PLAYABLE | 102 | OK | OK(2) | OK | — | No | — |
| Annie | SUPPORT | Sí | OFF_META_PLAYABLE | 307 | OK | OK(4) | OK | — | No | — |
| Aphelios | TOP | Sí | OFF_META_PLAYABLE | 20 | BAJA | NO | OK | ADC(4033) | No | — |
| Aphelios | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | ADC(4033) | No | — |
| Aphelios | MID | Sí | OFF_META_PLAYABLE | 55 | OK | OK(1) | OK | — | No | — |
| Aphelios | ADC | Sí | PRIMARY_STANDARD | 4033 | OK | OK(4) | OK | — | No | — |
| Aphelios | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(4033) | No | — |
| Ashe | TOP | Sí | OFF_META_PLAYABLE | 18 | BAJA | NO | OK | ADC(2394) | No | — |
| Ashe | MID | Sí | OFF_META_PLAYABLE | 19 | BAJA | NO | OK | ADC(2394) | No | — |
| Ashe | ADC | Sí | PRIMARY_STANDARD | 2394 | OK | OK(1) | OK | — | No | — |
| Ashe | SUPPORT | Sí | OFF_META_PLAYABLE | 127 | OK | OK(1) | OK | — | No | — |
| AurelionSol | TOP | Sí | SITUATIONAL_FLEX | 151 | OK | OK(2) | OK | — | No | — |
| AurelionSol | JUNGLE | Sí | STRUCTURALLY_COSTLY | 73 | OK | OK(1) | OK | — | No | — |
| AurelionSol | MID | Sí | PRIMARY_STANDARD | 1129 | OK | OK(2) | OK | — | No | — |
| AurelionSol | ADC | Sí | VIABLE_FLEX | 1400 | OK | OK(2) | OK | — | No | — |
| AurelionSol | SUPPORT | Sí | OFF_META_PLAYABLE | 15 | BAJA | NO | OK | MID(1129) | No | — |
| Aurora | TOP | Sí | VIABLE_FLEX | 1176 | OK | OK(1) | OK | — | No | — |
| Aurora | MID | Sí | VIABLE_FLEX | 2982 | OK | OK(1) | OK | — | No | — |
| Aurora | ADC | Sí | OFF_META_PLAYABLE | 165 | OK | OK(1) | OK | — | No | — |
| Aurora | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(2982) | No | — |
| Azir | TOP | Sí | OFF_META_PLAYABLE | 345 | OK | OK(3) | OK | — | Sí | — |
| Azir | MID | Sí | PRIMARY_STANDARD | 1614 | OK | OK(3) | OK | — | Sí | — |
| Azir | ADC | Sí | OFF_META_PLAYABLE | 131 | OK | OK(2) | OK | — | Sí | — |
| Azir | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(1614) | Sí | — |
| Bard | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5014) | No | — |
| Bard | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(5014) | No | — |
| Bard | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5014) | No | — |
| Bard | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5014) | No | — |
| Bard | SUPPORT | Sí | PRIMARY_STANDARD | 5014 | OK | OK(1) | OK | — | No | — |
| Belveth | TOP | Sí | OFF_META_PLAYABLE | 27 | BAJA | NO | OK | JUNGLE(2169) | No | runes.emptyDespiteGames |
| Belveth | JUNGLE | Sí | PRIMARY_STANDARD | 2169 | OK | OK(3) | OK | — | No | — |
| Belveth | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(2169) | No | — |
| Belveth | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(2169) | No | — |
| Blitzcrank | TOP | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(4801) | No | — |
| Blitzcrank | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(4801) | No | — |
| Blitzcrank | MID | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(4801) | No | — |
| Blitzcrank | SUPPORT | Sí | PRIMARY_STANDARD | 4801 | OK | OK(3) | OK | — | No | — |
| Brand | TOP | Sí | SITUATIONAL_FLEX | 124 | OK | OK(1) | OK | — | No | — |
| Brand | JUNGLE | Sí | VIABLE_FLEX | 197 | OK | OK(3) | OK | — | No | — |
| Brand | MID | Sí | VIABLE_FLEX | 236 | OK | OK(1) | OK | — | No | — |
| Brand | ADC | Sí | VIABLE_FLEX | 435 | OK | OK(1) | OK | — | No | — |
| Brand | SUPPORT | Sí | VIABLE_FLEX | 392 | OK | OK(3) | OK | — | No | — |
| Braum | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(3463) | No | — |
| Braum | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(3463) | No | — |
| Braum | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(3463) | No | — |
| Braum | SUPPORT | Sí | PRIMARY_STANDARD | 3463 | OK | OK(1) | OK | — | No | — |
| Briar | TOP | Sí | OFF_META_PLAYABLE | 86 | OK | OK(1) | OK | — | No | — |
| Briar | JUNGLE | Sí | PRIMARY_STANDARD | 1265 | OK | OK(2) | OK | — | No | — |
| Briar | MID | Sí | SITUATIONAL_FLEX | 138 | OK | OK(1) | OK | — | No | — |
| Briar | ADC | No | NON_VIABLE | 17 | BAJA | NO | OK | JUNGLE(1265) | No | — |
| Briar | SUPPORT | Sí | OFF_META_PLAYABLE | 22 | BAJA | NO | OK | JUNGLE(1265) | No | — |
| Caitlyn | TOP | Sí | OFF_META_PLAYABLE | 33 | OK | NO | OK | ADC(4192) | No | runes.emptyDespiteGames |
| Caitlyn | MID | Sí | OFF_META_PLAYABLE | 60 | OK | OK(1) | OK | — | No | — |
| Caitlyn | ADC | Sí | PRIMARY_STANDARD | 4192 | OK | OK(2) | OK | — | No | — |
| Caitlyn | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(4192) | No | — |
| Camille | TOP | Sí | VIABLE_FLEX | 5677 | OK | OK(3) | OK | — | No | — |
| Camille | JUNGLE | Sí | OFF_META_PLAYABLE | 120 | OK | OK(2) | OK | — | No | — |
| Camille | MID | Sí | OFF_META_PLAYABLE | 172 | OK | OK(4) | OK | — | No | — |
| Camille | SUPPORT | Sí | VIABLE_FLEX | 1952 | OK | OK(1) | OK | — | No | — |
| Cassiopeia | TOP | Sí | OFF_META_PLAYABLE | 535 | OK | OK(2) | OK | — | Sí | — |
| Cassiopeia | MID | Sí | PRIMARY_STANDARD | 1693 | OK | OK(2) | OK | — | Sí | — |
| Cassiopeia | ADC | Sí | SITUATIONAL_FLEX | 553 | OK | OK(2) | OK | — | Sí | — |
| Cassiopeia | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(1693) | Sí | — |
| Chogath | TOP | Sí | VIABLE_FLEX | 1654 | OK | OK(2) | OK | — | No | — |
| Chogath | JUNGLE | Sí | VIABLE_FLEX | 2581 | OK | OK(1) | OK | — | No | — |
| Chogath | MID | Sí | OFF_META_PLAYABLE | 611 | OK | OK(3) | OK | — | No | — |
| Chogath | ADC | Sí | STRUCTURALLY_COSTLY | 185 | OK | OK(2) | OK | — | No | — |
| Chogath | SUPPORT | Sí | OFF_META_PLAYABLE | 65 | OK | OK(1) | OK | — | No | — |
| Corki | TOP | Sí | OFF_META_PLAYABLE | 458 | OK | OK(2) | OK | — | No | — |
| Corki | JUNGLE | Sí | OFF_META_PLAYABLE | 41 | OK | OK(1) | OK | — | No | — |
| Corki | MID | Sí | SITUATIONAL_FLEX | 752 | OK | OK(3) | OK | — | No | — |
| Corki | ADC | Sí | PRIMARY_STANDARD | 7389 | OK | OK(1) | OK | — | No | — |
| Corki | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(7389) | No | — |
| Darius | TOP | Sí | VIABLE_FLEX | 3512 | OK | OK(2) | OK | — | Sí | — |
| Darius | JUNGLE | Sí | VIABLE_FLEX | 597 | OK | OK(2) | OK | — | Sí | — |
| Darius | MID | Sí | OFF_META_PLAYABLE | 70 | OK | OK(1) | OK | — | Sí | — |
| Darius | ADC | No | NON_VIABLE | 57 | OK | OK(1) | OK | — | Sí | — |
| Darius | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(3512) | Sí | — |
| Diana | TOP | Sí | SITUATIONAL_FLEX | 105 | OK | OK(2) | OK | — | No | — |
| Diana | JUNGLE | Sí | VIABLE_FLEX | 2251 | OK | OK(2) | OK | — | No | — |
| Diana | MID | Sí | VIABLE_FLEX | 1526 | OK | OK(3) | OK | — | No | — |
| Diana | ADC | No | NON_VIABLE | 28 | BAJA | NO | OK | JUNGLE(2251) | No | runes.emptyDespiteGames |
| Diana | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(2251) | No | — |
| Draven | TOP | Sí | OFF_META_PLAYABLE | 137 | OK | OK(1) | OK | — | Sí | — |
| Draven | JUNGLE | No | NON_VIABLE | 23 | BAJA | NO | OK | ADC(3810) | Sí | — |
| Draven | MID | Sí | OFF_META_PLAYABLE | 65 | OK | OK(1) | OK | — | Sí | — |
| Draven | ADC | Sí | PRIMARY_STANDARD | 3810 | OK | OK(2) | OK | — | Sí | — |
| Draven | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(3810) | Sí | — |
| DrMundo | TOP | Sí | VIABLE_FLEX | 2489 | OK | OK(1) | OK | — | No | — |
| DrMundo | JUNGLE | Sí | VIABLE_FLEX | 1039 | OK | OK(1) | OK | — | No | — |
| DrMundo | MID | Sí | OFF_META_PLAYABLE | 116 | OK | OK(1) | OK | — | No | — |
| DrMundo | ADC | Sí | STRUCTURALLY_COSTLY | 20 | BAJA | NO | OK | TOP(2489) | No | — |
| DrMundo | SUPPORT | Sí | OFF_META_PLAYABLE | 23 | BAJA | NO | OK | TOP(2489) | No | — |
| Ekko | TOP | Sí | SITUATIONAL_FLEX | 241 | OK | OK(1) | OK | — | Sí | — |
| Ekko | JUNGLE | Sí | VIABLE_FLEX | 2238 | OK | OK(2) | OK | — | Sí | — |
| Ekko | MID | Sí | PRIMARY_STANDARD | 3405 | OK | OK(1) | OK | — | Sí | — |
| Ekko | ADC | No | NON_VIABLE | 304 | OK | OK(1) | OK | — | Sí | — |
| Ekko | SUPPORT | Sí | OFF_META_PLAYABLE | 82 | OK | OK(1) | OK | — | Sí | — |
| Elise | TOP | Sí | OFF_META_PLAYABLE | 157 | OK | OK(3) | OK | — | Sí | — |
| Elise | JUNGLE | Sí | SITUATIONAL_FLEX | 2362 | OK | OK(3) | OK | — | Sí | — |
| Elise | MID | Sí | OFF_META_PLAYABLE | 36 | OK | NO | OK | SUPPORT(1147) | Sí | runes.emptyDespiteGames |
| Elise | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(1147) | Sí | — |
| Elise | SUPPORT | Sí | PRIMARY_STANDARD | 1147 | OK | OK(2) | OK | — | Sí | — |
| Evelynn | TOP | Sí | OFF_META_PLAYABLE | 30 | OK | NO | OK | JUNGLE(1606) | No | runes.emptyDespiteGames |
| Evelynn | JUNGLE | Sí | PRIMARY_STANDARD | 1606 | OK | OK(2) | OK | — | No | — |
| Evelynn | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(1606) | No | — |
| Evelynn | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(1606) | No | — |
| Ezreal | TOP | Sí | OFF_META_PLAYABLE | 110 | OK | OK(1) | OK | — | No | — |
| Ezreal | JUNGLE | No | NON_VIABLE | 47 | OK | NO | OK | ADC(13300) | No | runes.emptyDespiteGames |
| Ezreal | MID | Sí | OFF_META_PLAYABLE | 1921 | OK | OK(2) | OK | — | No | — |
| Ezreal | ADC | Sí | PRIMARY_STANDARD | 13300 | OK | OK(1) | OK | — | No | — |
| Ezreal | SUPPORT | Sí | OFF_META_PLAYABLE | 131 | OK | OK(1) | OK | — | No | — |
| Fiddlesticks | TOP | Sí | SITUATIONAL_FLEX | 166 | OK | OK(1) | OK | — | No | — |
| Fiddlesticks | JUNGLE | Sí | PRIMARY_STANDARD | 1161 | OK | OK(3) | OK | — | No | — |
| Fiddlesticks | MID | Sí | OFF_META_PLAYABLE | 56 | OK | OK(1) | OK | — | No | — |
| Fiddlesticks | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(1161) | No | — |
| Fiddlesticks | SUPPORT | Sí | VIABLE_FLEX | 367 | OK | OK(2) | OK | — | No | — |
| Fiora | TOP | Sí | PRIMARY_STANDARD | 4775 | OK | OK(4) | OK | — | Sí | — |
| Fiora | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(4775) | Sí | — |
| Fiora | MID | Sí | OFF_META_PLAYABLE | 158 | OK | OK(1) | OK | — | Sí | — |
| Fiora | ADC | No | NON_VIABLE | 132 | OK | OK(1) | OK | — | Sí | — |
| Fiora | SUPPORT | Sí | OFF_META_PLAYABLE | 59 | OK | OK(1) | OK | — | Sí | — |
| Fizz | TOP | Sí | SITUATIONAL_FLEX | 126 | OK | OK(1) | OK | — | No | — |
| Fizz | JUNGLE | Sí | SITUATIONAL_FLEX | 384 | OK | OK(1) | OK | — | No | — |
| Fizz | MID | Sí | PRIMARY_STANDARD | 1721 | OK | OK(2) | OK | — | No | — |
| Fizz | ADC | Sí | STRUCTURALLY_COSTLY | 36 | OK | OK(1) | OK | — | No | — |
| Fizz | SUPPORT | Sí | OFF_META_PLAYABLE | 17 | BAJA | NO | OK | MID(1721) | No | — |
| Galio | TOP | Sí | VIABLE_FLEX | 466 | OK | OK(3) | OK | — | No | — |
| Galio | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(4410) | No | — |
| Galio | MID | Sí | VIABLE_FLEX | 4410 | OK | OK(3) | OK | — | No | — |
| Galio | ADC | No | NON_VIABLE | 141 | OK | OK(2) | OK | — | No | — |
| Galio | SUPPORT | Sí | SITUATIONAL_FLEX | 953 | OK | OK(1) | OK | — | No | — |
| Gangplank | TOP | Sí | PRIMARY_STANDARD | 3244 | OK | OK(4) | OK | — | No | — |
| Gangplank | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(3244) | No | — |
| Gangplank | MID | Sí | OFF_META_PLAYABLE | 366 | OK | OK(4) | OK | — | No | — |
| Gangplank | ADC | No | NON_VIABLE | 22 | BAJA | NO | OK | TOP(3244) | No | — |
| Gangplank | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(3244) | No | — |
| Garen | TOP | Sí | PRIMARY_STANDARD | 3031 | OK | OK(2) | OK | — | No | — |
| Garen | JUNGLE | Sí | OFF_META_PLAYABLE | 22 | BAJA | NO | OK | TOP(3031) | No | — |
| Garen | MID | Sí | SITUATIONAL_FLEX | 610 | OK | OK(2) | OK | — | No | — |
| Garen | ADC | No | NON_VIABLE | 36 | OK | OK(1) | OK | — | No | — |
| Garen | SUPPORT | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(3031) | No | — |
| Gnar | TOP | Sí | PRIMARY_STANDARD | 3627 | OK | OK(2) | OK | — | No | — |
| Gnar | JUNGLE | Sí | OFF_META_PLAYABLE | 24 | BAJA | NO | OK | TOP(3627) | No | — |
| Gnar | MID | Sí | OFF_META_PLAYABLE | 26 | BAJA | NO | OK | TOP(3627) | No | runes.emptyDespiteGames |
| Gnar | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(3627) | No | — |
| Gnar | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(3627) | No | — |
| Gragas | TOP | Sí | PRIMARY_STANDARD | 2240 | OK | OK(3) | OK | — | No | — |
| Gragas | JUNGLE | Sí | OFF_META_PLAYABLE | 425 | OK | OK(3) | OK | — | No | — |
| Gragas | MID | Sí | SITUATIONAL_FLEX | 632 | OK | OK(3) | OK | — | No | — |
| Gragas | SUPPORT | Sí | SITUATIONAL_FLEX | 134 | OK | OK(2) | OK | — | No | — |
| Graves | TOP | Sí | OFF_META_PLAYABLE | 34 | OK | OK(1) | OK | — | No | — |
| Graves | JUNGLE | Sí | PRIMARY_STANDARD | 5944 | OK | OK(2) | OK | — | No | — |
| Graves | MID | Sí | OFF_META_PLAYABLE | 27 | BAJA | NO | OK | JUNGLE(5944) | No | runes.emptyDespiteGames |
| Graves | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(5944) | No | — |
| Graves | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(5944) | No | — |
| Gwen | TOP | Sí | PRIMARY_STANDARD | 2206 | OK | OK(3) | OK | — | No | — |
| Gwen | JUNGLE | Sí | SITUATIONAL_FLEX | 1093 | OK | OK(4) | OK | — | No | — |
| Gwen | MID | Sí | OFF_META_PLAYABLE | 818 | OK | OK(3) | OK | — | No | — |
| Gwen | ADC | No | NON_VIABLE | 82 | OK | OK(1) | OK | — | No | — |
| Gwen | SUPPORT | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(2206) | No | — |
| Hecarim | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(5518) | No | — |
| Hecarim | JUNGLE | Sí | PRIMARY_STANDARD | 5518 | OK | OK(2) | OK | — | No | — |
| Hecarim | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(5518) | No | — |
| Hecarim | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(5518) | No | — |
| Heimerdinger | TOP | Sí | VIABLE_FLEX | 636 | OK | OK(2) | OK | — | No | — |
| Heimerdinger | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(85) | No | — |
| Heimerdinger | MID | Sí | VIABLE_FLEX | 167 | OK | OK(2) | OK | — | No | — |
| Heimerdinger | ADC | Sí | VIABLE_FLEX | 392 | OK | OK(3) | OK | — | No | — |
| Heimerdinger | SUPPORT | Sí | VIABLE_FLEX | 85 | OK | OK(1) | OK | — | No | — |
| Hwei | TOP | Sí | OFF_META_PLAYABLE | 123 | OK | OK(1) | OK | — | No | — |
| Hwei | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(2330) | No | — |
| Hwei | MID | Sí | PRIMARY_STANDARD | 2330 | OK | OK(3) | OK | — | No | — |
| Hwei | ADC | Sí | VIABLE_FLEX | 1609 | OK | OK(4) | OK | — | No | — |
| Hwei | SUPPORT | Sí | OFF_META_PLAYABLE | 249 | OK | OK(2) | OK | — | No | — |
| Illaoi | TOP | Sí | PRIMARY_STANDARD | 947 | OK | OK(3) | OK | — | No | — |
| Illaoi | MID | Sí | SITUATIONAL_FLEX | 48 | OK | OK(1) | OK | — | No | — |
| Illaoi | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(947) | No | — |
| Irelia | TOP | Sí | VIABLE_FLEX | 3256 | OK | OK(1) | OK | — | No | — |
| Irelia | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(3256) | No | — |
| Irelia | MID | Sí | VIABLE_FLEX | 1766 | OK | OK(2) | OK | — | No | — |
| Irelia | ADC | No | NON_VIABLE | 168 | OK | OK(1) | OK | — | No | — |
| Irelia | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(3256) | No | — |
| Ivern | TOP | Sí | OFF_META_PLAYABLE | 262 | OK | OK(2) | OK | — | No | — |
| Ivern | JUNGLE | Sí | PRIMARY_STANDARD | 1410 | OK | OK(2) | OK | — | No | — |
| Ivern | MID | Sí | OFF_META_PLAYABLE | 64 | OK | OK(1) | OK | — | No | — |
| Ivern | SUPPORT | Sí | OFF_META_PLAYABLE | 159 | OK | OK(1) | OK | — | No | — |
| Janna | TOP | Sí | OFF_META_PLAYABLE | 99 | OK | OK(1) | OK | — | No | — |
| Janna | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5831) | No | — |
| Janna | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5831) | No | — |
| Janna | SUPPORT | Sí | PRIMARY_STANDARD | 5831 | OK | OK(2) | OK | — | No | — |
| JarvanIV | TOP | Sí | OFF_META_PLAYABLE | 17 | BAJA | NO | OK | JUNGLE(7543) | No | — |
| JarvanIV | JUNGLE | Sí | PRIMARY_STANDARD | 7543 | OK | OK(1) | OK | — | No | — |
| JarvanIV | MID | Sí | OFF_META_PLAYABLE | 38 | OK | NO | OK | JUNGLE(7543) | No | runes.emptyDespiteGames |
| JarvanIV | SUPPORT | Sí | OFF_META_PLAYABLE | 105 | OK | OK(2) | OK | — | No | — |
| Jax | TOP | Sí | PRIMARY_STANDARD | 5086 | OK | OK(3) | OK | — | No | — |
| Jax | JUNGLE | Sí | SITUATIONAL_FLEX | 250 | OK | OK(2) | OK | — | No | — |
| Jax | MID | Sí | OFF_META_PLAYABLE | 149 | OK | OK(1) | OK | — | No | — |
| Jax | ADC | Sí | OFF_META_PLAYABLE | 49 | OK | OK(1) | OK | — | No | — |
| Jax | SUPPORT | Sí | OFF_META_PLAYABLE | 98 | OK | OK(1) | OK | — | No | — |
| Jayce | TOP | Sí | VIABLE_FLEX | 5581 | OK | OK(4) | OK | — | No | — |
| Jayce | JUNGLE | Sí | SITUATIONAL_FLEX | 3772 | OK | OK(1) | OK | — | No | — |
| Jayce | MID | Sí | SITUATIONAL_FLEX | 1063 | OK | OK(3) | OK | — | No | — |
| Jayce | ADC | Sí | OFF_META_PLAYABLE | 48 | OK | OK(1) | OK | — | No | — |
| Jayce | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(5581) | No | — |
| Jhin | TOP | Sí | OFF_META_PLAYABLE | 48 | OK | OK(1) | OK | — | No | — |
| Jhin | JUNGLE | Sí | STRUCTURALLY_COSTLY | 22 | BAJA | NO | OK | ADC(11946) | No | — |
| Jhin | MID | Sí | OFF_META_PLAYABLE | 57 | OK | OK(1) | OK | — | No | — |
| Jhin | ADC | Sí | PRIMARY_STANDARD | 11946 | OK | OK(2) | OK | — | No | — |
| Jhin | SUPPORT | Sí | OFF_META_PLAYABLE | 27 | BAJA | NO | OK | ADC(11946) | No | runes.emptyDespiteGames |
| Jinx | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(4124) | Sí | — |
| Jinx | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | ADC(4124) | Sí | — |
| Jinx | MID | Sí | OFF_META_PLAYABLE | 19 | BAJA | NO | OK | ADC(4124) | Sí | — |
| Jinx | ADC | Sí | PRIMARY_STANDARD | 4124 | OK | OK(1) | OK | — | Sí | — |
| Jinx | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(4124) | Sí | — |
| Kaisa | TOP | Sí | OFF_META_PLAYABLE | 94 | OK | OK(2) | OK | — | Sí | — |
| Kaisa | JUNGLE | Sí | STRUCTURALLY_COSTLY | 22 | BAJA | NO | OK | ADC(6768) | Sí | — |
| Kaisa | MID | Sí | OFF_META_PLAYABLE | 173 | OK | OK(2) | OK | — | Sí | — |
| Kaisa | ADC | Sí | PRIMARY_STANDARD | 6768 | OK | OK(1) | OK | — | Sí | — |
| Kaisa | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(6768) | Sí | — |
| Kalista | TOP | Sí | OFF_META_PLAYABLE | 264 | OK | OK(1) | OK | — | No | — |
| Kalista | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | ADC(4174) | No | — |
| Kalista | MID | Sí | OFF_META_PLAYABLE | 206 | OK | OK(2) | OK | — | No | — |
| Kalista | ADC | Sí | PRIMARY_STANDARD | 4174 | OK | OK(1) | OK | — | No | — |
| Kalista | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(4174) | No | — |
| Karma | TOP | Sí | OFF_META_PLAYABLE | 182 | OK | OK(2) | OK | — | No | — |
| Karma | MID | Sí | OFF_META_PLAYABLE | 230 | OK | OK(2) | OK | — | No | — |
| Karma | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(7112) | No | — |
| Karma | SUPPORT | Sí | PRIMARY_STANDARD | 7112 | OK | OK(2) | OK | — | No | — |
| Karthus | TOP | Sí | OFF_META_PLAYABLE | 141 | OK | OK(1) | OK | — | No | — |
| Karthus | JUNGLE | Sí | VIABLE_FLEX | 1325 | OK | OK(2) | OK | — | No | — |
| Karthus | MID | Sí | OFF_META_PLAYABLE | 225 | OK | OK(1) | OK | — | No | — |
| Karthus | ADC | Sí | VIABLE_FLEX | 1981 | OK | OK(2) | OK | — | No | — |
| Karthus | SUPPORT | Sí | OFF_META_PLAYABLE | 36 | OK | OK(1) | OK | — | No | — |
| Kassadin | TOP | Sí | SITUATIONAL_FLEX | 222 | OK | OK(3) | OK | — | No | — |
| Kassadin | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(3225) | No | — |
| Kassadin | MID | Sí | PRIMARY_STANDARD | 3225 | OK | OK(4) | OK | — | No | — |
| Kassadin | ADC | No | NON_VIABLE | 19 | BAJA | NO | OK | MID(3225) | No | — |
| Kassadin | SUPPORT | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(3225) | No | — |
| Katarina | TOP | Sí | SITUATIONAL_FLEX | 191 | OK | OK(2) | OK | — | No | — |
| Katarina | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(4178) | No | — |
| Katarina | MID | Sí | PRIMARY_STANDARD | 4178 | OK | OK(3) | OK | — | No | — |
| Katarina | ADC | No | NON_VIABLE | 1033 | OK | OK(1) | OK | — | No | — |
| Katarina | SUPPORT | Sí | STRUCTURALLY_COSTLY | 68 | OK | OK(1) | OK | — | No | — |
| Kayle | TOP | Sí | PRIMARY_STANDARD | 1740 | OK | OK(2) | OK | — | Sí | — |
| Kayle | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(1740) | Sí | — |
| Kayle | MID | Sí | VIABLE_FLEX | 900 | OK | OK(1) | OK | — | Sí | — |
| Kayle | ADC | No | NON_VIABLE | 41 | OK | OK(1) | OK | — | Sí | — |
| Kayle | SUPPORT | Sí | STRUCTURALLY_COSTLY | 23 | BAJA | NO | OK | TOP(1740) | Sí | — |
| Kayn | TOP | Sí | SITUATIONAL_FLEX | 86 | OK | OK(1) | OK | — | No | — |
| Kayn | JUNGLE | Sí | PRIMARY_STANDARD | 2955 | OK | OK(3) | OK | — | No | — |
| Kayn | MID | Sí | OFF_META_PLAYABLE | 29 | BAJA | NO | OK | JUNGLE(2955) | No | runes.emptyDespiteGames |
| Kayn | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(2955) | No | — |
| Kennen | TOP | Sí | PRIMARY_STANDARD | 1757 | OK | OK(4) | OK | — | Sí | — |
| Kennen | MID | Sí | OFF_META_PLAYABLE | 284 | OK | OK(1) | OK | — | Sí | — |
| Kennen | ADC | Sí | OFF_META_PLAYABLE | 471 | OK | OK(1) | OK | — | Sí | — |
| Kennen | SUPPORT | Sí | OFF_META_PLAYABLE | 48 | OK | OK(1) | OK | — | Sí | — |
| Khazix | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(5375) | Sí | — |
| Khazix | JUNGLE | Sí | PRIMARY_STANDARD | 5375 | OK | OK(3) | OK | — | Sí | — |
| Khazix | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(5375) | Sí | — |
| Khazix | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(5375) | Sí | — |
| Kindred | TOP | Sí | OFF_META_PLAYABLE | 31 | OK | NO | OK | JUNGLE(2859) | No | runes.emptyDespiteGames |
| Kindred | JUNGLE | Sí | PRIMARY_STANDARD | 2859 | OK | OK(3) | OK | — | No | — |
| Kindred | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(2859) | No | — |
| Kindred | ADC | Sí | SITUATIONAL_FLEX | 167 | OK | OK(2) | OK | — | No | — |
| Kindred | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(2859) | No | — |
| Kled | TOP | Sí | PRIMARY_STANDARD | 1677 | OK | OK(2) | OK | — | No | — |
| Kled | JUNGLE | Sí | OFF_META_PLAYABLE | 18 | BAJA | NO | OK | TOP(1677) | No | — |
| Kled | MID | Sí | OFF_META_PLAYABLE | 151 | OK | OK(2) | OK | — | No | — |
| Kled | ADC | No | NON_VIABLE | 30 | OK | NO | OK | TOP(1677) | No | runes.emptyDespiteGames |
| Kled | SUPPORT | Sí | OFF_META_PLAYABLE | 35 | OK | NO | OK | TOP(1677) | No | runes.emptyDespiteGames |
| KogMaw | TOP | Sí | OFF_META_PLAYABLE | 224 | OK | OK(3) | OK | — | No | — |
| KogMaw | JUNGLE | No | NON_VIABLE | 21 | BAJA | NO | OK | ADC(2234) | No | — |
| KogMaw | MID | Sí | VIABLE_FLEX | 560 | OK | OK(3) | OK | — | No | — |
| KogMaw | ADC | Sí | VIABLE_FLEX | 2234 | OK | OK(4) | OK | — | No | — |
| KogMaw | SUPPORT | Sí | OFF_META_PLAYABLE | 35 | OK | NO | OK | ADC(2234) | No | runes.emptyDespiteGames |
| KSante | TOP | Sí | PRIMARY_STANDARD | 4246 | OK | OK(2) | OK | — | Sí | — |
| KSante | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(4246) | Sí | — |
| KSante | MID | Sí | OFF_META_PLAYABLE | 184 | OK | OK(2) | OK | — | Sí | — |
| KSante | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(4246) | Sí | — |
| KSante | SUPPORT | Sí | OFF_META_PLAYABLE | 69 | OK | OK(1) | OK | — | Sí | — |
| Leblanc | TOP | Sí | OFF_META_PLAYABLE | 295 | OK | OK(1) | OK | — | No | — |
| Leblanc | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(3310) | No | — |
| Leblanc | MID | Sí | PRIMARY_STANDARD | 3310 | OK | OK(1) | OK | — | No | — |
| Leblanc | ADC | Sí | OFF_META_PLAYABLE | 62 | OK | OK(1) | OK | — | No | — |
| Leblanc | SUPPORT | Sí | OFF_META_PLAYABLE | 337 | OK | OK(1) | OK | — | No | — |
| LeeSin | TOP | Sí | OFF_META_PLAYABLE | 179 | OK | OK(2) | OK | — | Sí | — |
| LeeSin | JUNGLE | Sí | PRIMARY_STANDARD | 9893 | OK | OK(1) | OK | — | Sí | — |
| LeeSin | MID | Sí | OFF_META_PLAYABLE | 77 | OK | OK(2) | OK | — | Sí | — |
| LeeSin | SUPPORT | Sí | OFF_META_PLAYABLE | 96 | OK | OK(1) | OK | — | Sí | — |
| Leona | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(3825) | Sí | — |
| Leona | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(3825) | Sí | — |
| Leona | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(3825) | Sí | — |
| Leona | SUPPORT | Sí | PRIMARY_STANDARD | 3825 | OK | OK(2) | OK | — | Sí | — |
| Lillia | TOP | Sí | OFF_META_PLAYABLE | 22 | BAJA | NO | OK | JUNGLE(3393) | Sí | — |
| Lillia | JUNGLE | Sí | PRIMARY_STANDARD | 3393 | OK | OK(1) | OK | — | Sí | — |
| Lillia | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(3393) | Sí | — |
| Lillia | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(3393) | Sí | — |
| Lillia | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(3393) | Sí | — |
| Lissandra | TOP | Sí | SITUATIONAL_FLEX | 422 | OK | OK(3) | OK | — | No | — |
| Lissandra | MID | Sí | PRIMARY_STANDARD | 2620 | OK | OK(3) | OK | — | No | — |
| Lissandra | ADC | Sí | OFF_META_PLAYABLE | 35 | OK | NO | OK | MID(2620) | No | runes.emptyDespiteGames |
| Lissandra | SUPPORT | Sí | OFF_META_PLAYABLE | 87 | OK | OK(3) | OK | — | No | — |
| Locke | TOP | Sí | OFF_META_PLAYABLE | 194 | OK | OK(3) | OK | — | Sí | — |
| Locke | JUNGLE | Sí | OFF_META_PLAYABLE | 776 | OK | OK(2) | OK | — | Sí | — |
| Locke | MID | Sí | PRIMARY_STANDARD | 5273 | OK | OK(3) | OK | — | Sí | — |
| Locke | ADC | No | NON_VIABLE | 192 | OK | OK(2) | OK | — | Sí | — |
| Locke | SUPPORT | Sí | OFF_META_PLAYABLE | 116 | OK | OK(1) | OK | — | Sí | — |
| Lucian | TOP | Sí | OFF_META_PLAYABLE | 114 | OK | OK(1) | OK | — | No | — |
| Lucian | MID | Sí | OFF_META_PLAYABLE | 437 | OK | OK(1) | OK | — | No | — |
| Lucian | ADC | Sí | PRIMARY_STANDARD | 4743 | OK | OK(1) | OK | — | No | — |
| Lucian | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(4743) | No | — |
| Lulu | TOP | Sí | OFF_META_PLAYABLE | 63 | OK | OK(1) | OK | — | No | — |
| Lulu | MID | Sí | OFF_META_PLAYABLE | 25 | BAJA | NO | OK | SUPPORT(9785) | No | runes.emptyDespiteGames |
| Lulu | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(9785) | No | — |
| Lulu | SUPPORT | Sí | PRIMARY_STANDARD | 9785 | OK | OK(2) | OK | — | No | — |
| Lux | TOP | Sí | OFF_META_PLAYABLE | 40 | OK | NO | OK | SUPPORT(1434) | No | runes.emptyDespiteGames |
| Lux | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(1434) | No | — |
| Lux | MID | Sí | VIABLE_FLEX | 1703 | OK | OK(3) | OK | — | No | — |
| Lux | ADC | Sí | SITUATIONAL_FLEX | 1505 | OK | OK(3) | OK | — | No | — |
| Lux | SUPPORT | Sí | VIABLE_FLEX | 1434 | OK | OK(3) | OK | — | No | — |
| Malphite | TOP | Sí | VIABLE_FLEX | 4165 | OK | OK(2) | OK | — | No | — |
| Malphite | JUNGLE | Sí | VIABLE_FLEX | 205 | OK | OK(1) | OK | — | No | — |
| Malphite | MID | Sí | SITUATIONAL_FLEX | 318 | OK | OK(2) | OK | — | No | — |
| Malphite | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(4165) | No | — |
| Malphite | SUPPORT | Sí | OFF_META_PLAYABLE | 28 | BAJA | NO | OK | TOP(4165) | No | runes.emptyDespiteGames |
| Malzahar | TOP | Sí | SITUATIONAL_FLEX | 151 | OK | OK(1) | OK | — | No | — |
| Malzahar | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(1387) | No | — |
| Malzahar | MID | Sí | PRIMARY_STANDARD | 1387 | OK | OK(3) | OK | — | No | — |
| Malzahar | ADC | Sí | OFF_META_PLAYABLE | 62 | OK | OK(1) | OK | — | No | — |
| Malzahar | SUPPORT | Sí | OFF_META_PLAYABLE | 41 | OK | OK(1) | OK | — | No | — |
| Maokai | TOP | Sí | SITUATIONAL_FLEX | 178 | OK | OK(1) | OK | — | No | — |
| Maokai | JUNGLE | Sí | VIABLE_FLEX | 242 | OK | OK(3) | OK | — | No | — |
| Maokai | MID | Sí | OFF_META_PLAYABLE | 18 | BAJA | NO | OK | JUNGLE(242) | No | — |
| Maokai | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | JUNGLE(242) | No | — |
| Maokai | SUPPORT | Sí | SITUATIONAL_FLEX | 1195 | OK | OK(1) | OK | — | No | — |
| MasterYi | TOP | Sí | OFF_META_PLAYABLE | 107 | OK | OK(1) | OK | — | No | — |
| MasterYi | JUNGLE | Sí | PRIMARY_STANDARD | 2052 | OK | OK(2) | OK | — | No | — |
| MasterYi | MID | Sí | OFF_META_PLAYABLE | 70 | OK | OK(1) | OK | — | No | — |
| MasterYi | ADC | No | NON_VIABLE | 53 | OK | OK(1) | OK | — | No | — |
| MasterYi | SUPPORT | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | JUNGLE(2052) | No | — |
| Mel | TOP | Sí | OFF_META_PLAYABLE | 89 | OK | OK(1) | OK | — | Sí | — |
| Mel | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(1390) | Sí | — |
| Mel | MID | Sí | VIABLE_FLEX | 1390 | OK | OK(3) | OK | — | Sí | — |
| Mel | ADC | Sí | VIABLE_FLEX | 2346 | OK | OK(3) | OK | — | Sí | — |
| Mel | SUPPORT | Sí | OFF_META_PLAYABLE | 116 | OK | OK(1) | OK | — | Sí | — |
| Milio | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(2881) | No | — |
| Milio | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(2881) | No | — |
| Milio | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(2881) | No | — |
| Milio | SUPPORT | Sí | PRIMARY_STANDARD | 2881 | OK | OK(2) | OK | — | No | — |
| MissFortune | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(2370) | No | — |
| MissFortune | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(2370) | No | — |
| MissFortune | ADC | Sí | PRIMARY_STANDARD | 2370 | OK | OK(2) | OK | — | No | — |
| MissFortune | SUPPORT | Sí | OFF_META_PLAYABLE | 59 | OK | OK(1) | OK | — | No | — |
| MonkeyKing | TOP | Sí | OFF_META_PLAYABLE | 497 | OK | OK(1) | OK | — | Sí | — |
| MonkeyKing | JUNGLE | Sí | PRIMARY_STANDARD | 2186 | OK | OK(1) | OK | — | Sí | — |
| MonkeyKing | MID | Sí | OFF_META_PLAYABLE | 31 | OK | NO | OK | JUNGLE(2186) | Sí | runes.emptyDespiteGames |
| MonkeyKing | ADC | No | NON_VIABLE | 34 | OK | OK(1) | OK | — | Sí | — |
| MonkeyKing | SUPPORT | Sí | OFF_META_PLAYABLE | 27 | BAJA | NO | OK | JUNGLE(2186) | Sí | runes.emptyDespiteGames |
| Mordekaiser | TOP | Sí | PRIMARY_STANDARD | 1771 | OK | OK(1) | OK | — | Sí | — |
| Mordekaiser | JUNGLE | Sí | SITUATIONAL_FLEX | 222 | OK | OK(1) | OK | — | Sí | — |
| Mordekaiser | MID | Sí | SITUATIONAL_FLEX | 108 | OK | OK(1) | OK | — | Sí | — |
| Mordekaiser | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(1771) | Sí | — |
| Morgana | TOP | Sí | OFF_META_PLAYABLE | 24 | BAJA | NO | OK | SUPPORT(1158) | No | — |
| Morgana | JUNGLE | Sí | VIABLE_FLEX | 231 | OK | OK(2) | OK | — | No | — |
| Morgana | MID | Sí | SITUATIONAL_FLEX | 164 | OK | OK(1) | OK | — | No | — |
| Morgana | ADC | Sí | OFF_META_PLAYABLE | 50 | OK | OK(1) | OK | — | No | — |
| Morgana | SUPPORT | Sí | VIABLE_FLEX | 1158 | OK | OK(3) | OK | — | No | — |
| Naafiri | TOP | Sí | OFF_META_PLAYABLE | 201 | OK | OK(3) | OK | — | No | — |
| Naafiri | JUNGLE | Sí | PRIMARY_STANDARD | 3831 | OK | OK(1) | OK | — | No | — |
| Naafiri | MID | Sí | OFF_META_PLAYABLE | 672 | OK | OK(4) | OK | — | No | — |
| Naafiri | ADC | No | NON_VIABLE | 85 | OK | OK(2) | OK | — | No | — |
| Naafiri | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(3831) | No | — |
| Nami | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(8612) | No | — |
| Nami | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(8612) | No | — |
| Nami | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(8612) | No | — |
| Nami | SUPPORT | Sí | PRIMARY_STANDARD | 8612 | OK | OK(1) | OK | — | No | — |
| Nasus | TOP | Sí | VIABLE_FLEX | 1306 | OK | OK(2) | OK | — | No | — |
| Nasus | JUNGLE | Sí | VIABLE_FLEX | 43 | OK | NO | OK | TOP(1306) | No | runes.emptyDespiteGames |
| Nasus | MID | Sí | SITUATIONAL_FLEX | 465 | OK | OK(2) | OK | — | No | — |
| Nasus | SUPPORT | Sí | STRUCTURALLY_COSTLY | 21 | BAJA | NO | OK | TOP(1306) | No | — |
| Nautilus | TOP | Sí | OFF_META_PLAYABLE | 26 | BAJA | NO | OK | SUPPORT(10421) | No | runes.emptyDespiteGames |
| Nautilus | JUNGLE | Sí | OFF_META_PLAYABLE | 32 | OK | OK(1) | OK | — | No | — |
| Nautilus | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(10421) | No | — |
| Nautilus | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(10421) | No | — |
| Nautilus | SUPPORT | Sí | PRIMARY_STANDARD | 10421 | OK | OK(2) | OK | — | No | — |
| Neeko | TOP | Sí | OFF_META_PLAYABLE | 229 | OK | OK(4) | OK | — | No | — |
| Neeko | JUNGLE | Sí | OFF_META_PLAYABLE | 127 | OK | OK(2) | OK | — | No | — |
| Neeko | MID | Sí | OFF_META_PLAYABLE | 494 | OK | OK(3) | OK | — | No | — |
| Neeko | ADC | Sí | OFF_META_PLAYABLE | 76 | OK | OK(2) | OK | — | No | — |
| Neeko | SUPPORT | Sí | PRIMARY_STANDARD | 1990 | OK | OK(1) | OK | — | No | — |
| Nidalee | TOP | Sí | VIABLE_FLEX | 77 | OK | OK(1) | OK | — | No | — |
| Nidalee | JUNGLE | Sí | VIABLE_FLEX | 3097 | OK | OK(2) | OK | — | No | — |
| Nidalee | MID | Sí | OFF_META_PLAYABLE | 79 | OK | OK(1) | OK | — | No | — |
| Nidalee | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(3097) | No | — |
| Nidalee | SUPPORT | Sí | OFF_META_PLAYABLE | 185 | OK | OK(1) | OK | — | No | — |
| Nilah | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(589) | No | — |
| Nilah | JUNGLE | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(589) | No | — |
| Nilah | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(589) | No | — |
| Nilah | ADC | Sí | PRIMARY_STANDARD | 589 | OK | OK(1) | OK | — | No | — |
| Nilah | SUPPORT | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | ADC(589) | No | — |
| Nocturne | TOP | Sí | OFF_META_PLAYABLE | 35 | OK | OK(1) | OK | — | Sí | — |
| Nocturne | JUNGLE | Sí | PRIMARY_STANDARD | 1361 | OK | OK(3) | OK | — | Sí | — |
| Nocturne | MID | Sí | OFF_META_PLAYABLE | 22 | BAJA | NO | OK | JUNGLE(1361) | Sí | — |
| Nocturne | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(1361) | Sí | — |
| Nunu | TOP | Sí | OFF_META_PLAYABLE | 25 | BAJA | NO | OK | JUNGLE(1504) | No | runes.emptyDespiteGames |
| Nunu | JUNGLE | Sí | PRIMARY_STANDARD | 1504 | OK | OK(4) | OK | — | No | — |
| Nunu | MID | Sí | SITUATIONAL_FLEX | 251 | OK | OK(1) | OK | — | No | — |
| Nunu | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | JUNGLE(1504) | No | — |
| Nunu | SUPPORT | Sí | SITUATIONAL_FLEX | 58 | OK | OK(1) | OK | — | No | — |
| Olaf | TOP | Sí | VIABLE_FLEX | 4179 | OK | OK(2) | OK | — | No | — |
| Olaf | JUNGLE | Sí | SITUATIONAL_FLEX | 391 | OK | OK(1) | OK | — | No | — |
| Olaf | MID | Sí | OFF_META_PLAYABLE | 114 | OK | OK(2) | OK | — | No | — |
| Olaf | ADC | No | NON_VIABLE | 179 | OK | OK(1) | OK | — | No | — |
| Olaf | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(4179) | No | — |
| Orianna | TOP | Sí | OFF_META_PLAYABLE | 71 | OK | OK(1) | OK | — | Sí | — |
| Orianna | MID | Sí | PRIMARY_STANDARD | 4155 | OK | OK(3) | OK | — | Sí | — |
| Orianna | ADC | Sí | OFF_META_PLAYABLE | 67 | OK | NO | OK | MID(4155) | Sí | runes.emptyDespiteGames |
| Orianna | SUPPORT | Sí | OFF_META_PLAYABLE | 31 | OK | NO | OK | MID(4155) | Sí | runes.emptyDespiteGames |
| Ornn | TOP | Sí | PRIMARY_STANDARD | 2948 | OK | OK(2) | OK | — | No | — |
| Ornn | JUNGLE | Sí | OFF_META_PLAYABLE | 23 | BAJA | NO | OK | TOP(2948) | No | — |
| Ornn | MID | Sí | OFF_META_PLAYABLE | 44 | OK | NO | OK | TOP(2948) | No | runes.emptyDespiteGames |
| Ornn | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(2948) | No | — |
| Ornn | SUPPORT | Sí | OFF_META_PLAYABLE | 40 | OK | NO | OK | TOP(2948) | No | runes.emptyDespiteGames |
| Pantheon | TOP | Sí | OFF_META_PLAYABLE | 2572 | OK | OK(3) | OK | — | No | — |
| Pantheon | JUNGLE | Sí | PRIMARY_STANDARD | 711 | OK | OK(2) | OK | — | No | — |
| Pantheon | MID | Sí | OFF_META_PLAYABLE | 1022 | OK | OK(4) | OK | — | No | — |
| Pantheon | ADC | No | NON_VIABLE | 119 | OK | OK(1) | OK | — | No | — |
| Pantheon | SUPPORT | Sí | SITUATIONAL_FLEX | 2149 | OK | OK(3) | OK | — | No | — |
| Poppy | TOP | Sí | VIABLE_FLEX | 983 | OK | OK(1) | OK | — | No | — |
| Poppy | JUNGLE | Sí | VIABLE_FLEX | 174 | OK | OK(1) | OK | — | No | — |
| Poppy | MID | Sí | OFF_META_PLAYABLE | 23 | BAJA | NO | OK | JUNGLE(174) | No | — |
| Poppy | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | JUNGLE(174) | No | — |
| Poppy | SUPPORT | Sí | VIABLE_FLEX | 1842 | OK | OK(4) | OK | — | No | — |
| Pyke | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(4491) | No | — |
| Pyke | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(4491) | No | — |
| Pyke | MID | Sí | OFF_META_PLAYABLE | 45 | OK | OK(1) | OK | — | No | — |
| Pyke | SUPPORT | Sí | PRIMARY_STANDARD | 4491 | OK | OK(1) | OK | — | No | — |
| Qiyana | TOP | Sí | OFF_META_PLAYABLE | 334 | OK | OK(2) | OK | — | No | — |
| Qiyana | JUNGLE | Sí | PRIMARY_STANDARD | 6613 | OK | OK(2) | OK | — | No | — |
| Qiyana | MID | Sí | OFF_META_PLAYABLE | 1631 | OK | OK(2) | OK | — | No | — |
| Qiyana | ADC | No | NON_VIABLE | 111 | OK | OK(2) | OK | — | No | — |
| Qiyana | SUPPORT | Sí | OFF_META_PLAYABLE | 122 | OK | OK(1) | OK | — | No | — |
| Quinn | TOP | Sí | VIABLE_FLEX | 764 | OK | OK(3) | OK | — | No | — |
| Quinn | JUNGLE | Sí | VIABLE_FLEX | 639 | OK | OK(3) | OK | — | No | — |
| Quinn | MID | Sí | SITUATIONAL_FLEX | 283 | OK | OK(1) | OK | — | No | — |
| Quinn | ADC | Sí | SITUATIONAL_FLEX | 46 | OK | NO | OK | TOP(764) | No | runes.emptyDespiteGames |
| Quinn | SUPPORT | Sí | OFF_META_PLAYABLE | 40 | OK | OK(1) | OK | — | No | — |
| Rakan | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5442) | No | — |
| Rakan | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(5442) | No | — |
| Rakan | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5442) | No | — |
| Rakan | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5442) | No | — |
| Rakan | SUPPORT | Sí | PRIMARY_STANDARD | 5442 | OK | OK(3) | OK | — | No | — |
| Rammus | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(415) | No | — |
| Rammus | JUNGLE | Sí | PRIMARY_STANDARD | 415 | OK | OK(1) | OK | — | No | — |
| Rammus | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(415) | No | — |
| Rammus | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | JUNGLE(415) | No | — |
| Rammus | SUPPORT | Sí | SITUATIONAL_FLEX | 39 | OK | OK(1) | OK | — | No | — |
| RekSai | TOP | Sí | VIABLE_FLEX | 197 | OK | OK(2) | OK | — | No | — |
| RekSai | JUNGLE | Sí | VIABLE_FLEX | 2228 | OK | OK(2) | OK | — | No | — |
| RekSai | MID | Sí | OFF_META_PLAYABLE | 30 | OK | NO | OK | JUNGLE(2228) | No | runes.emptyDespiteGames |
| RekSai | SUPPORT | Sí | OFF_META_PLAYABLE | 34 | OK | OK(1) | OK | — | No | — |
| Rell | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5445) | No | — |
| Rell | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(5445) | No | — |
| Rell | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5445) | No | — |
| Rell | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(5445) | No | — |
| Rell | SUPPORT | Sí | PRIMARY_STANDARD | 5445 | OK | OK(2) | OK | — | No | — |
| Renata | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(2044) | No | — |
| Renata | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(2044) | No | — |
| Renata | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(2044) | No | — |
| Renata | SUPPORT | Sí | PRIMARY_STANDARD | 2044 | OK | OK(2) | OK | — | No | — |
| Renekton | TOP | Sí | PRIMARY_STANDARD | 3987 | OK | OK(2) | OK | — | No | — |
| Renekton | MID | Sí | OFF_META_PLAYABLE | 237 | OK | OK(2) | OK | — | No | — |
| Renekton | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(3987) | No | — |
| Rengar | TOP | Sí | SITUATIONAL_FLEX | 344 | OK | OK(2) | OK | — | No | — |
| Rengar | JUNGLE | Sí | VIABLE_FLEX | 4026 | OK | OK(3) | OK | — | No | — |
| Rengar | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(4026) | No | — |
| Rengar | ADC | No | NON_VIABLE | 49 | OK | OK(1) | OK | — | No | — |
| Rengar | SUPPORT | Sí | OFF_META_PLAYABLE | 149 | OK | OK(1) | OK | — | No | — |
| Riven | TOP | Sí | PRIMARY_STANDARD | 2381 | OK | OK(1) | OK | — | No | — |
| Riven | JUNGLE | Sí | OFF_META_PLAYABLE | 279 | OK | OK(1) | OK | — | No | — |
| Riven | MID | Sí | VIABLE_FLEX | 1592 | OK | OK(1) | OK | — | No | — |
| Riven | ADC | No | NON_VIABLE | 387 | OK | OK(1) | OK | — | No | — |
| Riven | SUPPORT | Sí | OFF_META_PLAYABLE | 21 | BAJA | NO | OK | TOP(2381) | No | — |
| Rumble | TOP | Sí | PRIMARY_STANDARD | 1639 | OK | OK(3) | OK | — | No | — |
| Rumble | JUNGLE | Sí | OFF_META_PLAYABLE | 138 | OK | OK(2) | OK | — | No | — |
| Rumble | MID | Sí | OFF_META_PLAYABLE | 194 | OK | OK(3) | OK | — | No | — |
| Rumble | SUPPORT | Sí | OFF_META_PLAYABLE | 29 | BAJA | NO | OK | TOP(1639) | No | runes.emptyDespiteGames |
| Ryze | TOP | Sí | OFF_META_PLAYABLE | 449 | OK | OK(2) | OK | — | Sí | — |
| Ryze | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(1931) | Sí | — |
| Ryze | MID | Sí | PRIMARY_STANDARD | 1931 | OK | OK(2) | OK | — | Sí | — |
| Ryze | ADC | Sí | OFF_META_PLAYABLE | 30 | OK | NO | OK | MID(1931) | Sí | runes.emptyDespiteGames |
| Ryze | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(1931) | Sí | — |
| Samira | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(1794) | No | — |
| Samira | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | ADC(1794) | No | — |
| Samira | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(1794) | No | — |
| Samira | ADC | Sí | PRIMARY_STANDARD | 1794 | OK | OK(1) | OK | — | No | — |
| Samira | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(1794) | No | — |
| Sejuani | TOP | Sí | OFF_META_PLAYABLE | 292 | OK | OK(3) | OK | — | No | — |
| Sejuani | JUNGLE | Sí | PRIMARY_STANDARD | 805 | OK | OK(1) | OK | — | No | — |
| Sejuani | MID | Sí | OFF_META_PLAYABLE | 53 | OK | OK(1) | OK | — | No | — |
| Sejuani | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | JUNGLE(805) | No | — |
| Sejuani | SUPPORT | Sí | OFF_META_PLAYABLE | 67 | OK | OK(1) | OK | — | No | — |
| Senna | TOP | Sí | OFF_META_PLAYABLE | 19 | BAJA | NO | OK | ADC(304) | No | — |
| Senna | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(304) | No | — |
| Senna | ADC | Sí | VIABLE_FLEX | 304 | OK | OK(3) | OK | — | No | — |
| Senna | SUPPORT | Sí | VIABLE_FLEX | 4119 | OK | OK(2) | OK | — | No | — |
| Seraphine | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(3131) | No | — |
| Seraphine | MID | Sí | OFF_META_PLAYABLE | 91 | OK | OK(2) | OK | — | No | — |
| Seraphine | ADC | Sí | SITUATIONAL_FLEX | 742 | OK | OK(2) | OK | — | No | — |
| Seraphine | SUPPORT | Sí | PRIMARY_STANDARD | 3131 | OK | OK(3) | OK | — | No | — |
| Sett | TOP | Sí | VIABLE_FLEX | 1587 | OK | OK(3) | OK | — | No | — |
| Sett | JUNGLE | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(1587) | No | — |
| Sett | MID | Sí | SITUATIONAL_FLEX | 84 | OK | OK(1) | OK | — | No | — |
| Sett | SUPPORT | Sí | SITUATIONAL_FLEX | 93 | OK | OK(1) | OK | — | No | — |
| Shaco | TOP | Sí | OFF_META_PLAYABLE | 20 | BAJA | NO | OK | JUNGLE(1815) | Sí | — |
| Shaco | JUNGLE | Sí | VIABLE_FLEX | 1815 | OK | OK(3) | OK | — | Sí | — |
| Shaco | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(1815) | Sí | — |
| Shaco | SUPPORT | Sí | VIABLE_FLEX | 327 | OK | OK(2) | OK | — | Sí | — |
| Shen | TOP | Sí | VIABLE_FLEX | 2496 | OK | OK(1) | OK | — | No | — |
| Shen | JUNGLE | Sí | OFF_META_PLAYABLE | 147 | OK | OK(1) | OK | — | No | — |
| Shen | MID | Sí | OFF_META_PLAYABLE | 85 | OK | OK(1) | OK | — | No | — |
| Shen | ADC | Sí | OFF_META_PLAYABLE | 41 | OK | OK(1) | OK | — | No | — |
| Shen | SUPPORT | Sí | VIABLE_FLEX | 416 | OK | OK(4) | OK | — | No | — |
| Shyvana | TOP | Sí | VIABLE_FLEX | 166 | OK | OK(2) | OK | — | No | — |
| Shyvana | JUNGLE | Sí | VIABLE_FLEX | 1514 | OK | OK(2) | OK | — | No | — |
| Shyvana | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(1514) | No | — |
| Shyvana | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(1514) | No | — |
| Singed | TOP | Sí | PRIMARY_STANDARD | 1833 | OK | OK(3) | OK | — | No | — |
| Singed | JUNGLE | Sí | OFF_META_PLAYABLE | 40 | OK | NO | OK | TOP(1833) | No | runes.emptyDespiteGames |
| Singed | MID | Sí | SITUATIONAL_FLEX | 391 | OK | OK(2) | OK | — | No | — |
| Singed | ADC | Sí | STRUCTURALLY_COSTLY | 91 | OK | OK(1) | OK | — | No | — |
| Singed | SUPPORT | Sí | STRUCTURALLY_COSTLY | 90 | OK | OK(1) | OK | — | No | — |
| Sion | TOP | Sí | PRIMARY_STANDARD | 2790 | OK | OK(1) | OK | — | Sí | — |
| Sion | JUNGLE | Sí | OFF_META_PLAYABLE | 1935 | OK | OK(1) | OK | — | Sí | — |
| Sion | MID | Sí | SITUATIONAL_FLEX | 500 | OK | OK(3) | OK | — | Sí | — |
| Sion | ADC | Sí | STRUCTURALLY_COSTLY | 31 | OK | NO | OK | TOP(2790) | Sí | runes.emptyDespiteGames |
| Sion | SUPPORT | Sí | OFF_META_PLAYABLE | 226 | OK | OK(4) | OK | — | Sí | — |
| Sivir | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(2951) | No | — |
| Sivir | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | ADC(2951) | No | — |
| Sivir | MID | Sí | OFF_META_PLAYABLE | 34 | OK | OK(1) | OK | — | No | — |
| Sivir | ADC | Sí | PRIMARY_STANDARD | 2951 | OK | OK(1) | OK | — | No | — |
| Sivir | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(2951) | No | — |
| Skarner | TOP | Sí | SITUATIONAL_FLEX | 170 | OK | OK(2) | OK | — | No | — |
| Skarner | JUNGLE | Sí | PRIMARY_STANDARD | 1284 | OK | OK(1) | OK | — | No | — |
| Skarner | MID | Sí | OFF_META_PLAYABLE | 16 | BAJA | NO | OK | JUNGLE(1284) | No | — |
| Skarner | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | JUNGLE(1284) | No | — |
| Skarner | SUPPORT | Sí | OFF_META_PLAYABLE | 327 | OK | OK(2) | OK | — | No | — |
| Smolder | TOP | Sí | OFF_META_PLAYABLE | 88 | OK | OK(2) | OK | — | No | — |
| Smolder | MID | Sí | VIABLE_FLEX | 233 | OK | OK(2) | OK | — | No | — |
| Smolder | ADC | Sí | VIABLE_FLEX | 1855 | OK | OK(2) | OK | — | No | — |
| Smolder | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(1855) | No | — |
| Sona | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(5413) | No | — |
| Sona | MID | Sí | OFF_META_PLAYABLE | 15 | BAJA | NO | OK | SUPPORT(5413) | No | — |
| Sona | ADC | Sí | OFF_META_PLAYABLE | 25 | BAJA | NO | OK | SUPPORT(5413) | No | runes.emptyDespiteGames |
| Sona | SUPPORT | Sí | PRIMARY_STANDARD | 5413 | OK | OK(1) | OK | — | No | — |
| Soraka | TOP | Sí | OFF_META_PLAYABLE | 40 | OK | OK(1) | OK | — | No | — |
| Soraka | MID | Sí | OFF_META_PLAYABLE | 22 | BAJA | NO | OK | SUPPORT(3376) | No | — |
| Soraka | ADC | Sí | OFF_META_PLAYABLE | 37 | OK | OK(1) | OK | — | No | — |
| Soraka | SUPPORT | Sí | PRIMARY_STANDARD | 3376 | OK | OK(2) | OK | — | No | — |
| Swain | TOP | Sí | VIABLE_FLEX | 388 | OK | OK(3) | OK | — | Sí | — |
| Swain | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(1005) | Sí | — |
| Swain | MID | Sí | VIABLE_FLEX | 510 | OK | OK(4) | OK | — | Sí | — |
| Swain | ADC | Sí | SITUATIONAL_FLEX | 1271 | OK | OK(4) | OK | — | Sí | — |
| Swain | SUPPORT | Sí | VIABLE_FLEX | 1005 | OK | OK(4) | OK | — | Sí | — |
| Sylas | TOP | Sí | SITUATIONAL_FLEX | 747 | OK | OK(2) | OK | — | No | — |
| Sylas | JUNGLE | Sí | SITUATIONAL_FLEX | 4289 | OK | OK(2) | OK | — | No | — |
| Sylas | MID | Sí | VIABLE_FLEX | 4681 | OK | OK(2) | OK | — | No | — |
| Sylas | ADC | No | NON_VIABLE | 105 | OK | OK(2) | OK | — | No | — |
| Sylas | SUPPORT | Sí | OFF_META_PLAYABLE | 926 | OK | OK(1) | OK | — | No | — |
| Syndra | TOP | Sí | OFF_META_PLAYABLE | 110 | OK | OK(2) | OK | — | Sí | — |
| Syndra | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(5343) | Sí | — |
| Syndra | MID | Sí | PRIMARY_STANDARD | 5343 | OK | OK(4) | OK | — | Sí | — |
| Syndra | ADC | Sí | SITUATIONAL_FLEX | 1583 | OK | OK(2) | OK | — | Sí | — |
| Syndra | SUPPORT | Sí | OFF_META_PLAYABLE | 61 | OK | OK(1) | OK | — | Sí | — |
| TahmKench | TOP | Sí | VIABLE_FLEX | 584 | OK | OK(1) | OK | — | No | — |
| TahmKench | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(781) | No | — |
| TahmKench | MID | Sí | OFF_META_PLAYABLE | 39 | OK | OK(1) | OK | — | No | — |
| TahmKench | ADC | Sí | VIABLE_FLEX | 198 | OK | OK(1) | OK | — | No | — |
| TahmKench | SUPPORT | Sí | VIABLE_FLEX | 781 | OK | OK(2) | OK | — | No | — |
| Taliyah | TOP | Sí | OFF_META_PLAYABLE | 128 | OK | OK(1) | OK | — | No | — |
| Taliyah | JUNGLE | Sí | SITUATIONAL_FLEX | 3807 | OK | OK(2) | OK | — | No | — |
| Taliyah | MID | Sí | PRIMARY_STANDARD | 3034 | OK | OK(4) | OK | — | No | — |
| Taliyah | ADC | Sí | SITUATIONAL_FLEX | 1208 | OK | OK(4) | OK | — | No | — |
| Taliyah | SUPPORT | Sí | OFF_META_PLAYABLE | 275 | OK | OK(3) | OK | — | No | — |
| Talon | TOP | Sí | OFF_META_PLAYABLE | 44 | OK | OK(1) | OK | — | No | — |
| Talon | JUNGLE | Sí | VIABLE_FLEX | 6005 | OK | OK(4) | OK | — | No | — |
| Talon | MID | Sí | VIABLE_FLEX | 1124 | OK | OK(3) | OK | — | No | — |
| Talon | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(1124) | No | — |
| Taric | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(1248) | No | — |
| Taric | JUNGLE | Sí | OFF_META_PLAYABLE | 26 | BAJA | NO | OK | SUPPORT(1248) | No | runes.emptyDespiteGames |
| Taric | MID | Sí | OFF_META_PLAYABLE | 16 | BAJA | NO | OK | SUPPORT(1248) | No | — |
| Taric | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(1248) | No | — |
| Taric | SUPPORT | Sí | PRIMARY_STANDARD | 1248 | OK | OK(2) | OK | — | No | — |
| Teemo | TOP | Sí | PRIMARY_STANDARD | 1589 | OK | OK(3) | OK | — | No | — |
| Teemo | JUNGLE | No | NON_VIABLE | 119 | OK | OK(1) | OK | — | No | — |
| Teemo | MID | Sí | OFF_META_PLAYABLE | 32 | OK | NO | OK | TOP(1589) | No | runes.emptyDespiteGames |
| Teemo | ADC | Sí | OFF_META_PLAYABLE | 34 | OK | NO | OK | TOP(1589) | No | runes.emptyDespiteGames |
| Teemo | SUPPORT | Sí | OFF_META_PLAYABLE | 82 | OK | OK(1) | OK | — | No | — |
| Thresh | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(6790) | Sí | — |
| Thresh | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(6790) | Sí | — |
| Thresh | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | SUPPORT(6790) | Sí | — |
| Thresh | SUPPORT | Sí | PRIMARY_STANDARD | 6790 | OK | OK(3) | OK | — | Sí | — |
| Tristana | TOP | Sí | SITUATIONAL_FLEX | 213 | OK | OK(1) | OK | — | No | — |
| Tristana | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | ADC(3587) | No | — |
| Tristana | MID | Sí | VIABLE_FLEX | 782 | OK | OK(2) | OK | — | No | — |
| Tristana | ADC | Sí | VIABLE_FLEX | 3587 | OK | OK(1) | OK | — | No | — |
| Tristana | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(3587) | No | — |
| Trundle | TOP | Sí | SITUATIONAL_FLEX | 789 | OK | OK(2) | OK | — | No | — |
| Trundle | JUNGLE | Sí | PRIMARY_STANDARD | 334 | OK | OK(2) | OK | — | No | — |
| Trundle | MID | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(334) | No | — |
| Trundle | SUPPORT | Sí | STRUCTURALLY_COSTLY | 96 | OK | OK(1) | OK | — | No | — |
| Tryndamere | TOP | Sí | PRIMARY_STANDARD | 2364 | OK | OK(3) | OK | — | No | — |
| Tryndamere | JUNGLE | Sí | OFF_META_PLAYABLE | 83 | OK | OK(1) | OK | — | No | — |
| Tryndamere | MID | Sí | VIABLE_FLEX | 443 | OK | OK(3) | OK | — | No | — |
| Tryndamere | ADC | No | NON_VIABLE | 25 | BAJA | NO | OK | TOP(2364) | No | runes.emptyDespiteGames |
| Tryndamere | SUPPORT | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(2364) | No | — |
| TwistedFate | TOP | Sí | VIABLE_FLEX | 377 | OK | OK(3) | OK | — | No | — |
| TwistedFate | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(3880) | No | — |
| TwistedFate | MID | Sí | VIABLE_FLEX | 3880 | OK | OK(3) | OK | — | No | — |
| TwistedFate | ADC | Sí | OFF_META_PLAYABLE | 365 | OK | OK(2) | OK | — | No | — |
| TwistedFate | SUPPORT | Sí | OFF_META_PLAYABLE | 223 | OK | OK(3) | OK | — | No | — |
| Twitch | TOP | Sí | OFF_META_PLAYABLE | 55 | OK | OK(2) | OK | — | No | — |
| Twitch | JUNGLE | No | NON_VIABLE | 19 | BAJA | NO | OK | ADC(3220) | No | — |
| Twitch | MID | Sí | OFF_META_PLAYABLE | 174 | OK | OK(1) | OK | — | No | — |
| Twitch | ADC | Sí | PRIMARY_STANDARD | 3220 | OK | OK(2) | OK | — | No | — |
| Twitch | SUPPORT | Sí | OFF_META_PLAYABLE | 112 | OK | OK(2) | OK | — | No | — |
| Udyr | TOP | Sí | VIABLE_FLEX | 493 | OK | OK(3) | OK | — | No | — |
| Udyr | JUNGLE | Sí | VIABLE_FLEX | 1230 | OK | OK(4) | OK | — | No | — |
| Udyr | MID | Sí | SITUATIONAL_FLEX | 36 | OK | NO | OK | TOP(493) | No | runes.emptyDespiteGames |
| Udyr | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(493) | No | — |
| Udyr | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(493) | No | — |
| Urgot | TOP | Sí | PRIMARY_STANDARD | 2141 | OK | OK(2) | OK | — | No | — |
| Urgot | JUNGLE | Sí | OFF_META_PLAYABLE | 30 | OK | NO | OK | TOP(2141) | No | runes.emptyDespiteGames |
| Urgot | MID | Sí | SITUATIONAL_FLEX | 64 | OK | OK(1) | OK | — | No | — |
| Urgot | ADC | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(2141) | No | — |
| Urgot | SUPPORT | Sí | OFF_META_PLAYABLE | 18 | BAJA | NO | OK | TOP(2141) | No | — |
| Varus | TOP | Sí | VIABLE_FLEX | 488 | OK | OK(2) | OK | — | Sí | — |
| Varus | MID | Sí | OFF_META_PLAYABLE | 100 | OK | OK(1) | OK | — | Sí | — |
| Varus | ADC | Sí | VIABLE_FLEX | 2518 | OK | OK(3) | OK | — | Sí | — |
| Varus | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(2518) | Sí | — |
| Vayne | TOP | Sí | VIABLE_FLEX | 1810 | OK | OK(4) | OK | — | Sí | — |
| Vayne | JUNGLE | Sí | OFF_META_PLAYABLE | 138 | OK | OK(2) | OK | — | Sí | — |
| Vayne | MID | Sí | OFF_META_PLAYABLE | 211 | OK | OK(3) | OK | — | Sí | — |
| Vayne | ADC | Sí | SITUATIONAL_FLEX | 2077 | OK | OK(2) | OK | — | Sí | — |
| Vayne | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(1810) | Sí | — |
| Veigar | TOP | Sí | SITUATIONAL_FLEX | 138 | OK | OK(2) | OK | — | No | — |
| Veigar | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(1055) | No | — |
| Veigar | MID | Sí | VIABLE_FLEX | 1055 | OK | OK(4) | OK | — | No | — |
| Veigar | ADC | Sí | VIABLE_FLEX | 943 | OK | OK(4) | OK | — | No | — |
| Veigar | SUPPORT | Sí | SITUATIONAL_FLEX | 64 | OK | OK(1) | OK | — | No | — |
| Velkoz | TOP | Sí | OFF_META_PLAYABLE | 160 | OK | OK(1) | OK | — | Sí | — |
| Velkoz | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | SUPPORT(1351) | Sí | — |
| Velkoz | MID | Sí | VIABLE_FLEX | 891 | OK | OK(2) | OK | — | Sí | — |
| Velkoz | ADC | Sí | VIABLE_FLEX | 2126 | OK | OK(1) | OK | — | Sí | — |
| Velkoz | SUPPORT | Sí | VIABLE_FLEX | 1351 | OK | OK(2) | OK | — | Sí | — |
| Vex | TOP | Sí | SITUATIONAL_FLEX | 104 | OK | OK(2) | OK | — | No | — |
| Vex | MID | Sí | PRIMARY_STANDARD | 1413 | OK | OK(2) | OK | — | No | — |
| Vex | ADC | Sí | OFF_META_PLAYABLE | 52 | OK | NO | OK | MID(1413) | No | runes.emptyDespiteGames |
| Vex | SUPPORT | Sí | OFF_META_PLAYABLE | 46 | OK | NO | OK | MID(1413) | No | runes.emptyDespiteGames |
| Vi | TOP | Sí | OFF_META_PLAYABLE | 25 | BAJA | NO | OK | JUNGLE(3099) | Sí | runes.emptyDespiteGames |
| Vi | JUNGLE | Sí | PRIMARY_STANDARD | 3099 | OK | OK(2) | OK | — | Sí | — |
| Vi | MID | Sí | OFF_META_PLAYABLE | 22 | BAJA | NO | OK | JUNGLE(3099) | Sí | — |
| Vi | SUPPORT | Sí | OFF_META_PLAYABLE | 34 | OK | OK(1) | OK | — | Sí | — |
| Viego | TOP | Sí | OFF_META_PLAYABLE | 138 | OK | OK(1) | OK | — | No | — |
| Viego | JUNGLE | Sí | PRIMARY_STANDARD | 4422 | OK | OK(2) | OK | — | No | — |
| Viego | MID | Sí | OFF_META_PLAYABLE | 300 | OK | OK(3) | OK | — | No | — |
| Viego | ADC | No | NON_VIABLE | 28 | BAJA | NO | OK | JUNGLE(4422) | No | runes.emptyDespiteGames |
| Viego | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(4422) | No | — |
| Viktor | TOP | Sí | OFF_META_PLAYABLE | 193 | OK | OK(1) | OK | — | Sí | — |
| Viktor | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(4524) | Sí | — |
| Viktor | MID | Sí | PRIMARY_STANDARD | 4524 | OK | OK(1) | OK | — | Sí | — |
| Viktor | ADC | Sí | SITUATIONAL_FLEX | 1573 | OK | OK(1) | OK | — | Sí | — |
| Viktor | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(4524) | Sí | — |
| Vladimir | TOP | Sí | VIABLE_FLEX | 1357 | OK | OK(4) | OK | — | No | — |
| Vladimir | MID | Sí | VIABLE_FLEX | 3070 | OK | OK(3) | OK | — | No | — |
| Vladimir | ADC | Sí | VIABLE_FLEX | 876 | OK | OK(1) | OK | — | No | — |
| Vladimir | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(3070) | No | — |
| Volibear | TOP | Sí | VIABLE_FLEX | 1583 | OK | OK(4) | OK | — | No | — |
| Volibear | JUNGLE | Sí | VIABLE_FLEX | 287 | OK | OK(2) | OK | — | No | — |
| Volibear | MID | Sí | OFF_META_PLAYABLE | 73 | OK | OK(2) | OK | — | No | — |
| Volibear | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(1583) | No | — |
| Volibear | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(1583) | No | — |
| Warwick | TOP | Sí | VIABLE_FLEX | 1012 | OK | OK(1) | OK | — | No | — |
| Warwick | JUNGLE | Sí | VIABLE_FLEX | 677 | OK | OK(2) | OK | — | No | — |
| Warwick | MID | Sí | OFF_META_PLAYABLE | 50 | OK | OK(1) | OK | — | No | — |
| Warwick | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(677) | No | — |
| Xayah | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(6030) | No | — |
| Xayah | MID | Sí | OFF_META_PLAYABLE | 26 | BAJA | NO | OK | ADC(6030) | No | runes.emptyDespiteGames |
| Xayah | ADC | Sí | PRIMARY_STANDARD | 6030 | OK | OK(2) | OK | — | No | — |
| Xayah | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(6030) | No | — |
| Xerath | TOP | Sí | OFF_META_PLAYABLE | 16 | BAJA | NO | OK | MID(2050) | No | — |
| Xerath | MID | Sí | VIABLE_FLEX | 2050 | OK | OK(2) | OK | — | No | — |
| Xerath | ADC | Sí | VIABLE_FLEX | 942 | OK | OK(2) | OK | — | No | — |
| Xerath | SUPPORT | Sí | OFF_META_PLAYABLE | 522 | OK | OK(2) | OK | — | No | — |
| XinZhao | TOP | Sí | OFF_META_PLAYABLE | 115 | OK | OK(2) | OK | — | Sí | — |
| XinZhao | JUNGLE | Sí | PRIMARY_STANDARD | 1851 | OK | OK(1) | OK | — | Sí | — |
| XinZhao | MID | Sí | OFF_META_PLAYABLE | 110 | OK | OK(1) | OK | — | Sí | — |
| XinZhao | ADC | No | NON_VIABLE | 17 | BAJA | NO | OK | JUNGLE(1851) | Sí | — |
| XinZhao | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(1851) | Sí | — |
| Yasuo | TOP | Sí | VIABLE_FLEX | 1987 | OK | OK(1) | OK | — | No | — |
| Yasuo | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(4442) | No | — |
| Yasuo | MID | Sí | VIABLE_FLEX | 4442 | OK | OK(3) | OK | — | No | — |
| Yasuo | ADC | Sí | VIABLE_FLEX | 1750 | OK | OK(2) | OK | — | No | — |
| Yasuo | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(4442) | No | — |
| Yone | TOP | Sí | VIABLE_FLEX | 4492 | OK | OK(2) | OK | — | No | — |
| Yone | JUNGLE | Sí | STRUCTURALLY_COSTLY | 34 | OK | NO | OK | MID(5842) | No | runes.emptyDespiteGames |
| Yone | MID | Sí | VIABLE_FLEX | 5842 | OK | OK(2) | OK | — | No | — |
| Yone | ADC | No | NON_VIABLE | 465 | OK | OK(2) | OK | — | No | — |
| Yone | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | MID(5842) | No | — |
| Yorick | TOP | Sí | PRIMARY_STANDARD | 1111 | OK | OK(3) | OK | — | No | — |
| Yorick | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | TOP(1111) | No | — |
| Yorick | MID | Sí | OFF_META_PLAYABLE | 100 | OK | OK(1) | OK | — | No | — |
| Yorick | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | TOP(1111) | No | — |
| Yunara | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(8507) | No | — |
| Yunara | MID | Sí | OFF_META_PLAYABLE | 17 | BAJA | NO | OK | ADC(8507) | No | — |
| Yunara | ADC | Sí | PRIMARY_STANDARD | 8507 | OK | OK(1) | OK | — | No | — |
| Yunara | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(8507) | No | — |
| Yuumi | SUPPORT | Sí | PRIMARY_STANDARD | 2940 | OK | OK(1) | OK | — | Sí | — |
| Zaahen | TOP | Sí | VIABLE_FLEX | 2740 | OK | OK(3) | OK | — | Sí | — |
| Zaahen | JUNGLE | Sí | VIABLE_FLEX | 1053 | OK | OK(2) | OK | — | Sí | — |
| Zaahen | MID | Sí | OFF_META_PLAYABLE | 95 | OK | OK(2) | OK | — | Sí | — |
| Zaahen | SUPPORT | Sí | OFF_META_PLAYABLE | 16 | BAJA | NO | OK | TOP(2740) | Sí | — |
| Zac | TOP | Sí | VIABLE_FLEX | 501 | OK | OK(2) | OK | — | No | — |
| Zac | JUNGLE | Sí | VIABLE_FLEX | 1826 | OK | OK(2) | OK | — | No | — |
| Zac | MID | Sí | OFF_META_PLAYABLE | 157 | OK | OK(2) | OK | — | No | — |
| Zac | ADC | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | JUNGLE(1826) | No | — |
| Zac | SUPPORT | Sí | SITUATIONAL_FLEX | 150 | OK | OK(1) | OK | — | No | — |
| Zed | TOP | Sí | OFF_META_PLAYABLE | 838 | OK | OK(3) | OK | — | No | — |
| Zed | JUNGLE | Sí | VIABLE_FLEX | 1353 | OK | OK(3) | OK | — | No | — |
| Zed | MID | Sí | VIABLE_FLEX | 4779 | OK | OK(3) | OK | — | No | — |
| Zed | ADC | No | NON_VIABLE | 151 | OK | OK(2) | OK | — | No | — |
| Zed | SUPPORT | Sí | OFF_META_PLAYABLE | 44 | OK | OK(1) | OK | — | No | — |
| Zeri | TOP | Sí | OFF_META_PLAYABLE | 78 | OK | OK(1) | OK | — | No | — |
| Zeri | JUNGLE | Sí | OFF_META_PLAYABLE | 68 | OK | OK(1) | OK | — | No | — |
| Zeri | MID | Sí | OFF_META_PLAYABLE | 147 | OK | OK(1) | OK | — | No | — |
| Zeri | ADC | Sí | PRIMARY_STANDARD | 6181 | OK | OK(1) | OK | — | No | — |
| Zeri | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(6181) | No | — |
| Ziggs | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(1556) | Sí | — |
| Ziggs | MID | Sí | SITUATIONAL_FLEX | 211 | OK | OK(2) | OK | — | Sí | — |
| Ziggs | ADC | Sí | VIABLE_FLEX | 1556 | OK | OK(2) | OK | — | Sí | — |
| Ziggs | SUPPORT | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | ADC(1556) | Sí | — |
| Zilean | TOP | Sí | SITUATIONAL_FLEX | 330 | OK | OK(2) | OK | — | No | — |
| Zilean | MID | Sí | SITUATIONAL_FLEX | 327 | OK | OK(2) | OK | — | No | — |
| Zilean | ADC | Sí | OFF_META_PLAYABLE | 74 | OK | OK(1) | OK | — | No | — |
| Zilean | SUPPORT | Sí | VIABLE_FLEX | 2404 | OK | OK(4) | OK | — | No | — |
| Zoe | TOP | Sí | OFF_META_PLAYABLE | 473 | OK | OK(3) | OK | — | No | — |
| Zoe | JUNGLE | Sí | STRUCTURALLY_COSTLY | 0 | NO | NO | OK | MID(2975) | No | — |
| Zoe | MID | Sí | PRIMARY_STANDARD | 2975 | OK | OK(3) | OK | — | No | — |
| Zoe | ADC | Sí | OFF_META_PLAYABLE | 165 | OK | OK(2) | OK | — | No | — |
| Zoe | SUPPORT | Sí | OFF_META_PLAYABLE | 888 | OK | OK(3) | OK | — | No | — |
| Zyra | TOP | Sí | OFF_META_PLAYABLE | 0 | NO | NO | OK | JUNGLE(2032) | No | — |
| Zyra | JUNGLE | Sí | PRIMARY_STANDARD | 2032 | OK | OK(2) | OK | — | No | — |
| Zyra | MID | Sí | OFF_META_PLAYABLE | 68 | OK | OK(1) | OK | — | No | — |
| Zyra | ADC | Sí | OFF_META_PLAYABLE | 248 | OK | OK(2) | OK | — | No | — |
| Zyra | SUPPORT | Sí | SITUATIONAL_FLEX | 582 | OK | OK(3) | OK | — | No | — |
