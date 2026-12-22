# Diagnóstico de huecos de runas (T1)

Generado con `scripts/diagnose_rune_gaps.ts` sobre `src/data/ladderBuilds.json` y `public/data/en_US/runesReforged.json` (sin modificar lógica de producción).

## Resumen de los pares `emptyDespiteGames` (`n ≥ 25`, `recommendRunes = []`)

- **Total pares diagnosticados (1:1 con `audit_coverage.ts`):** 48 (43 viables/ladder-viable + 5 off-meta en `ladderBuilds.json`)
- **Causa A (muestra repartida / top keystone < 25):** 48 (47 cumplen `n_ks ≥ 8 && share ≥ 30%`; 1 no la cumplen y deben caer a fallback al rol principal)
- **Causa B (dato presente en pages/runes pero no leído como keystone):** 0
- **Causa C (dato ausente):** 0
- **Pares de causa A que SÍ tienen una página completa en `b.pages`:** 46 / 48

## Resumen de opciones con `pageIds: null` (en una sola situación representativa)

- **Opciones sin página completa:** 115
- **Por tope top-6 de `b.pages` (compacted):** 115
- **Por menos de 6 páginas (keystone secundaria sin página guardada ≥ minEff):** 0
- **Presentes en `b.runes` (dato parcial disponible):** 111

Nota técnica: `src/ladder/builds.ts` guarda hasta 6 `pages` (`top(..., 6, ...)`) y hasta 24 `runes`. Cuando un campeón tiene ≥6 variantes de su keystone principal, las keystones secundarias quedan en `b.keystones` (y a veces en `b.runes` / `b.shards`) pero sin página completa en `b.pages`. Es un dato legítimamente ausente en el compactado (Causa C para página completa) con **dato parcial disponible** en `b.runes` / `b.shards` / `b.pages` de otros slots.

## Tabla completa de los pares `emptyDespiteGames`

| Campeón | Rol | Viable | n | raw | Causa | Top keystone | n_ks | Share | ¿Página? | Shards | ¿Cumple n≥8 & ≥30%? |
|---|---|:---:|---:|---:|:---:|---|---:|---:|:---:|---:|:---:|
| Akshan | SUPPORT | Sí | 37 | 40 | A | Press the Attack | 24 | 65.4% | Sí | 2 | Sí |
| Belveth | TOP | Sí | 27 | 29 | A | Lethal Tempo | 24.4 | 88.9% | Sí | 2 | Sí |
| Caitlyn | TOP | Sí | 33 | 38 | A | Lethal Tempo | 16.4 | 49.4% | Sí | 2 | Sí |
| Diana | ADC | No | 28 | 31 | A | Stormraider's Surge | 17 | 60.2% | Sí | 2 | Sí |
| Elise | MID | Sí | 36 | 41 | A | Electrocute | 15.4 | 42.9% | No | 4 | Sí |
| Evelynn | TOP | Sí | 30 | 32 | A | Electrocute | 19.4 | 65.6% | Sí | 2 | Sí |
| Ezreal | JUNGLE | No | 47 | 53 | A | Dark Harvest | 14.3 | 30.3% | Sí | 3 | Sí |
| Gnar | MID | Sí | 26 | 29 | A | Lethal Tempo | 15 | 58.1% | Sí | 2 | Sí |
| Graves | MID | Sí | 27 | 32 | A | Fleet Footwork | 11 | 40.8% | No | 3 | Sí |
| JarvanIV | MID | Sí | 38 | 41 | A | Conqueror | 20.8 | 55.3% | Sí | 3 | Sí |
| Jhin | SUPPORT | Sí | 27 | 30 | A | Deathfire Touch | 12.4 | 46.8% | Sí | 1 | Sí |
| Kayn | MID | Sí | 29 | 32 | A | Dark Harvest | 13.4 | 46.7% | Sí | 2 | Sí |
| Kindred | TOP | Sí | 31 | 34 | A | Lethal Tempo | 17.8 | 56.9% | Sí | 2 | Sí |
| Kled | ADC | No | 30 | 37 | A | Conqueror | 18.4 | 60.6% | Sí | 3 | Sí |
| Kled | SUPPORT | Sí | 35 | 40 | A | Conqueror | 23.1 | 65.8% | Sí | 4 | Sí |
| KogMaw | SUPPORT | Sí | 35 | 40 | A | Arcane Comet | 10.2 | 29.3% | Sí | 4 | No |
| Lissandra | ADC | Sí | 35 | 41 | A | Electrocute | 19.8 | 55.9% | Sí | 4 | Sí |
| Lulu | MID | Sí | 25 | 28 | A | Summon Aery | 18.8 | 74.6% | Sí | 4 | Sí |
| Lux | TOP | Sí | 40 | 45 | A | Arcane Comet | 24.4 | 60.4% | Sí | 4 | Sí |
| Malphite | SUPPORT | Sí | 28 | 30 | A | Arcane Comet | 23.2 | 84.1% | Sí | 4 | Sí |
| MonkeyKing | MID | Sí | 31 | 47 | A | Conqueror | 21.7 | 71.2% | Sí | 3 | Sí |
| MonkeyKing | SUPPORT | Sí | 27 | 39 | A | Electrocute | 19.7 | 72.5% | Sí | 2 | Sí |
| Nasus | JUNGLE | Sí | 43 | 47 | A | Fleet Footwork | 24.2 | 56.7% | Sí | 4 | Sí |
| Nautilus | TOP | Sí | 26 | 32 | A | Grasp of the Undying | 17.8 | 67.5% | Sí | 4 | Sí |
| Nunu | TOP | Sí | 25 | 27 | A | Electrocute | 20.2 | 82.1% | Sí | 2 | Sí |
| Orianna | ADC | Sí | 67 | 77 | A | Arcane Comet | 24.4 | 36.3% | Sí | 4 | Sí |
| Orianna | SUPPORT | Sí | 31 | 33 | A | Summon Aery | 22.8 | 74.5% | Sí | 3 | Sí |
| Ornn | MID | Sí | 44 | 51 | A | Grasp of the Undying | 18.6 | 42.1% | Sí | 3 | Sí |
| Ornn | SUPPORT | Sí | 40 | 44 | A | Aftershock | 20.4 | 50.5% | Sí | 4 | Sí |
| Quinn | ADC | Sí | 46 | 51 | A | Press the Attack | 21.9 | 47.6% | Sí | 2 | Sí |
| RekSai | MID | Sí | 30 | 35 | A | Conqueror | 9.8 | 32.3% | Sí | 4 | Sí |
| Rumble | SUPPORT | Sí | 29 | 34 | A | Arcane Comet | 15.1 | 51.6% | Sí | 4 | Sí |
| Ryze | ADC | Sí | 30 | 44 | A | Deathfire Touch | 18.2 | 61.4% | Sí | 4 | Sí |
| Singed | JUNGLE | Sí | 40 | 46 | A | Deathfire Touch | 20.2 | 49.8% | Sí | 4 | Sí |
| Sion | ADC | Sí | 31 | 35 | A | Grasp of the Undying | 23.3 | 75.0% | Sí | 3 | Sí |
| Sona | ADC | Sí | 25 | 28 | A | Summon Aery | 12.8 | 50.4% | Sí | 2 | Sí |
| Taric | JUNGLE | Sí | 26 | 30 | A | Lethal Tempo | 10.8 | 42.2% | Sí | 1 | Sí |
| Teemo | ADC | Sí | 34 | 38 | A | Dark Harvest | 19.3 | 57.1% | Sí | 2 | Sí |
| Teemo | MID | Sí | 32 | 37 | A | Press the Attack | 12.5 | 38.8% | Sí | 2 | Sí |
| Tryndamere | ADC | No | 25 | 29 | A | Hail of Blades | 16.4 | 64.5% | Sí | 2 | Sí |
| Udyr | MID | Sí | 36 | 41 | A | Grasp of the Undying | 14.1 | 39.0% | Sí | 4 | Sí |
| Urgot | JUNGLE | Sí | 30 | 33 | A | Press the Attack | 17.4 | 58.8% | Sí | 2 | Sí |
| Vex | ADC | Sí | 52 | 57 | A | Electrocute | 21.1 | 40.9% | Sí | 3 | Sí |
| Vex | SUPPORT | Sí | 46 | 52 | A | Electrocute | 23.9 | 52.5% | Sí | 4 | Sí |
| Vi | TOP | Sí | 25 | 30 | A | Hail of Blades | 22 | 86.7% | Sí | 4 | Sí |
| Viego | ADC | No | 28 | 32 | A | Conqueror | 19.4 | 68.3% | Sí | 2 | Sí |
| Xayah | MID | Sí | 26 | 30 | A | Lethal Tempo | 13.2 | 51.2% | Sí | 2 | Sí |
| Yone | JUNGLE | Sí | 34 | 40 | A | Lethal Tempo | 24.1 | 71.8% | Sí | 2 | Sí |

## Muestra de opciones `pageIds: null`

- Aatrox@TOP Stormraider's Surge (n=189, pages=6, inRunes=true)
- Aatrox@TOP Electrocute (n=255, pages=6, inRunes=true)
- Akali@MID Fleet Footwork (n=274, pages=6, inRunes=true)
- Akali@MID Conqueror (n=239, pages=6, inRunes=true)
- Ambessa@TOP Electrocute (n=878, pages=6, inRunes=true)
- Ambessa@MID Stormraider's Surge (n=42, pages=6, inRunes=true)
- Ambessa@MID Grasp of the Undying (n=50, pages=6, inRunes=true)
- Amumu@SUPPORT Glacial Augment (n=27, pages=6, inRunes=true)
- Anivia@TOP Stormraider's Surge (n=70, pages=6, inRunes=true)
- Anivia@MID Arcane Comet (n=92, pages=6, inRunes=true)
- Aphelios@ADC Conqueror (n=264, pages=6, inRunes=true)
- Aphelios@ADC Fleet Footwork (n=265, pages=6, inRunes=true)
- Azir@TOP Fleet Footwork (n=41, pages=6, inRunes=true)
- Azir@MID Electrocute (n=83, pages=6, inRunes=true)
- Camille@TOP Press the Attack (n=295, pages=6, inRunes=true)
