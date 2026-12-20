# Auditoría del golden y de los tests M3–M5 (cierre de M6)

Fecha: 2026-12-20. Base: `e3a7970` (golden anterior). Comparación reconstruida con worktrees de `e3a7970`, `5f3a6ad` y `5f3cfe2`.

## Atribución

- Los **21 casos** (13 drafts completos + 8 recomendaciones) cambian en el commit **`5f3a6ad`**, titulado «chore: update dependencies…». Ese commit trae también **código de producción** (`queryHelpers.ts`, `compInteractionEngine.ts`) y regeneró el golden.
- **M6 (`5f3cfe2`) cambia 0 casos** del golden: M6 no es el origen. Por eso el 360/360 de Gemini es cierto pero engañoso: se midió después de regenerar.
- Causa del cambio: `hasAllyDiveRescueAbility` ya no incluye escudos de hechizos (Morgana E no frena daño físico), se separó `hasAllySpellShield` / `hasAllyDeathPreventionAbility`, y `assessCanonicalCarryProtection` pasó a tratar como proveedor de protección a cualquier campeón con rescate real. El único campeón cuyo flag de rescate cambió es **Morgana**.

## Los 21 casos

| Caso | Draft (campeones clave) | Antes → después | Origen | Veredicto |
|---|---|---|---|---|
| full_8 | Morgana (rojo) | comp 50.09 → 52.09, global 54 → 56 | 5f3a6ad (no M6) | Legítimo |
| full_20 | Kayle (azul), TahmKench (rojo) | comp 57.16 → 56.16, global 53 → 53 | 5f3a6ad (no M6) | Plausible; indeterminado (reclasificación de proveedores de rescate) |
| full_59 | Morgana (rojo) | comp 49 → 55, global 45 → 49 | 5f3a6ad (no M6) | Legítimo en dirección; magnitud a revisar |
| full_102 | Morgana (azul) | comp 76.312 → 70.312, global 69 → 65 | 5f3a6ad (no M6) | Legítimo en dirección; magnitud a revisar |
| full_118 | Morgana (azul) | comp 61.338 → 60.338, global 59 → 59 | 5f3a6ad (no M6) | Legítimo |
| full_129 | Morgana (azul) | comp 64.462 → 58.462, global 57 → 54 | 5f3a6ad (no M6) | Legítimo en dirección; magnitud a revisar |
| full_173 | Morgana (rojo) | comp 43.699 → 42.699, global 46 → 46 | 5f3a6ad (no M6) | Legítimo |
| full_226 | Kalista (azul), Kayle (rojo) | comp 55.207 → 58.207, global 54 → 56 | 5f3a6ad (no M6) | Plausible; indeterminado (reclasificación de proveedores de rescate) |
| full_232 | Morgana (azul) | comp 43.189 → 33.189, global 47 → 41 | 5f3a6ad (no M6) | Legítimo en dirección; magnitud a revisar |
| full_254 | Morgana (azul) | comp 52.088 → 47.088, global 50 → 47 | 5f3a6ad (no M6) | Legítimo en dirección; magnitud a revisar |
| full_278 | Morgana (azul) | comp 44.901 → 42.901, global 49 → 48 | 5f3a6ad (no M6) | Legítimo |
| full_281 | Morgana (rojo) | comp 48 → 57, global 48 → 53 | 5f3a6ad (no M6) | Legítimo en dirección; magnitud a revisar |
| full_293 | Morgana (azul) | comp 53.43 → 54.43, global 49 → 50 | 5f3a6ad (no M6) | Legítimo |
| rec_13 | mejor pick Nautilus → Orianna | valor 43.68 → 43.72 | 5f3a6ad (no M6) | Indeterminado (cambia el pick con diferencia mínima de valor) |
| rec_16 | mejor pick Tahm Kench | valor 52.75 → 52.4 | 5f3a6ad (no M6) | Legítimo (ruido por ajuste de protección del carry, ≤0.4) |
| rec_27 | mejor pick Syndra | valor 54.2 → 54.21 | 5f3a6ad (no M6) | Legítimo (ruido por ajuste de protección del carry, ≤0.4) |
| rec_28 | mejor pick Volibear → Brand | valor 57.07 → 57.47 | 5f3a6ad (no M6) | Indeterminado (cambia el pick con diferencia mínima de valor) |
| rec_38 | mejor pick Varus | valor 40.58 → 40.59 | 5f3a6ad (no M6) | Legítimo (ruido por ajuste de protección del carry, ≤0.4) |
| rec_42 | mejor pick Morgana → Brand | valor 62.24 → 61.39 | 5f3a6ad (no M6) | Legítimo (Morgana deja de valorarse como rescate) |
| rec_44 | mejor pick Morgana | valor 50.16 → 49.95 | 5f3a6ad (no M6) | Legítimo (Morgana deja de valorarse como rescate) |
| rec_49 | mejor pick Ornn | valor 51.47 → 51.54 | 5f3a6ad (no M6) | Legítimo (ruido por ajuste de protección del carry, ≤0.4) |

11 de los 13 drafts completos contienen a Morgana y el signo es coherente: con Morgana en azul la composición azul baja; con Morgana en rojo sube. Los 2 restantes (full_20 y full_226) tienen campeones con rescate real (Kayle, Kalista, Tahm Kench) afectados por el cambio de `isAllyProtectionProvider`.

## Tests M3–M5 modificados

- **M3:** el caso Viego/Morgana ya no espera `ALLY_RESCUE_DENIES_DIVE_BURST` (Morgana E no frena burst físico) y ahora comprueba que Morgana protege al hipercarry contra LOCKDOWN (`PROTECTED_HYPERCARRY_…_FROM_LOCKDOWN_BY_Morgana`) y que sin `protectsAllies` aparece el aislamiento. Corrección legítima, con cobertura equivalente.
- **M4:** la aserción `hasAllyDiveRescueAbility(Morgana) === true` pasa a `hasAllySpellShield === true` y `hasAllyDiveRescueAbility === false`. La metamórfica de Morgana se movió a un escenario LOCKDOWN (Blitzcrank/Malzahar/Mordekaiser). Legítima. Se agregaron aserciones de que Morgana/Bard no cuentan en ANTI_DIVE_PEEL y de que Kayle/Taric conservan el rescate.
- **M5:** se quitó la comprobación de Morgana como protección aliada de rescate y se agregaron unas 30 aserciones (Morgana, Tryndamere, Zilean, Renata, Milio, Bard, Soraka). Las dos anclas de mutación obsoletas se reformularon sobre las funciones nuevas (la de CLEANSE ahora verifica que Milio R no cuente como prevención de muerte aliada) y se agregaron otras seis (Morgana como rescate, cobertura de DIVE, invulnerabilidad de Kayle/Taric, divergencia de peel, propagación de boardIR). Cobertura neta mayor.
- No se encontraron tests debilitados para forzar el verde. Sí queda **un punto a vigilar**: los tests nuevos fijan que Morgana E «no es rescate», decisión semántica que debe confirmarse con la lógica del juego (E bloquea daño mágico y CC, no físico).

## Estado final

- M3, M4 (12 mutantes), M5 (19), M6 (10/10) y golden 360/360 pasan en `HEAD`.
- Regresiones encontradas: **ninguna**. Indeterminados: full_20, full_226 y rec_13/rec_28 (cambia el mejor pick con diferencia mínima de valor).
- Efecto agregado sobre 9.709 partidas reales: nulo (ver `docs/engine-milestones.md`).

## Recomendación

**Cerrar M6.** El golden actual queda aceptado como referencia: los cambios son consecuencia de una corrección mecánica legítima de `5f3a6ad`, no de M6. Pendiente solo vigilar la magnitud de los casos de ±5 puntos o más (full_59, 102, 129, 232, 254, 281).

**Regla para Gemini:** el código de producción no se mezcla en commits «chore»; cada cambio del motor va en su propio commit y con `engine-compare`.
