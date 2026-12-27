# Evaluación previa al sellado: integridad de datos y dependencia (ref. 001ed13)

**Estado (2026-12-27 15:07 UTC): NO ejecutable todavía.** El refresh semanal corre el lunes 28‑dic 06:00 UTC (último: 21‑dic) y la caché de partidas no existe en el entorno de Claude (`.cache/` ausente; la caché de Actions no se puede descargar desde aquí). Por eso **no se ejecutó `sealed_prereq_check` ni `audit_dependence` sobre datos reales** y no hay resultado que informar. Esta tarea no concede la evaluación sellada.

## Protocolo de ejecución (lunes, sobre la caché real, sin escribir en `src/data`)
1. `npx tsx scripts/sealed_prereq_check.ts --dir .cache/ladder --out /tmp/sealed_prereq.json --manifest-out /tmp/sealed_manifest.json` (parámetros preregistrados; cualquier otro se rechaza). Un PASS no se acepta sin revisar: cantidad (≥16 000), distribución por parche y cola (`counts.otherQueue`, `queueMissing`), duplicados, campos faltantes, embargo (`embargo`), solape train∩sellado = 0, `sealedMinTs > trainMaxTs`, hashes (`sealedIdsSha256` = SHA‑256 de los ids ordenados del manifiesto) y que `matchIds` del manifiesto sea exactamente el conjunto contado.
2. `npx tsx scripts/audit_dependence.ts --dir .cache/ladder --out /tmp/dep.json` (solo ts ≤ corte; las partidas posteriores se saltan y se cuentan).

## Identificadores y qué se puede medir
- La caché guarda el JSON completo de Match‑V5; `audit_dependence` lee `metadata.participants` (puuids) y, si falta, `info.participants[].puuid` (igual que el filtro Diamante 4+ del proyecto). Es **probable** que el puuid exista, pero está sin comprobar contra la caché real; si no existe, el diagnóstico devuelve `players = 0` y eso significa «no medido», no «sin dependencia».
- Con puuid se mide: jugadores únicos, apariciones máximas, proporción de partidas que comparten ≥1 jugador, componentes conexos partida–jugador y tamaño del mayor. Pendiente de agregar si hace falta: distribución completa de apariciones y concentración en jugadores de alta frecuencia (es un cálculo de conteo sobre los mismos datos; no cambia ningún método).
- Sin puuid, proxies posibles y límites: bloques temporales (día/hora de `gameEndTimestamp`: capturan sesiones/meta del día, no personas), región/shard, parche, autocorrelación lag‑1 del Δpct ordenado en el tiempo (solo captura dependencia serial). **Queda sin identificar** la dependencia por jugador/equipo/dúo.
- Aviso de diseño: la caché se construye rastreando historiales de jugadores de alto rango; es **a priori** plausible que haya recurrencia apreciable. Es una razón para medir, no una medición.

## Sensibilidad por clúster (secundaria; el método primario NO cambia)
- Clúster candidato 1: componente conexo partida–jugador. Unidad de remuestreo: componente completo. Captura: toda dependencia mediada por jugadores compartidos (directa o encadenada). No captura: dependencia entre jugadores distintos (meta, estilo de equipo), tendencias temporales. Riesgo: con solapamiento alto aparece un **componente gigante** (percolación) → pocos clústeres efectivos, IC inestable o degenerado; con <~30–50 clústeres efectivos el bootstrap por clúster no es fiable (criterio de viabilidad técnica, no umbral de decisión sobre los datos).
- Clúster candidato 2: bloque de 1 día. Captura sesiones/meta diaria; no captura jugadores recurrentes entre días. Pocos días en la cohorte ⇒ pocos clústeres.
- Efecto esperado: SE_clúster ≥ SE_partida si hay correlación positiva intraclúster; la razón `SE_clúster/SE_partida` (`dependenceReport`) cuantifica cuánto se ensancharían los IC de `D_CA`, `D_CB`.
- Viabilidad hoy: la herramienta existe y está probada con datos sintéticos; **no se puede declarar viable en datos reales** hasta tener puuid y los tamaños de clúster reales. La sensibilidad **no se ejecuta sobre el período sellado** salvo con autorización posterior y declarada de antemano como secundaria.

## Clasificación del diagnóstico (sin umbral numérico inventado a posteriori)
La regla de interpretación queda fijada ANTES de ver los datos; el diagnóstico real se ubica en uno de estos cuatro casos:
1. **Dependencia aparentemente baja** (la gran mayoría de partidas no comparte jugadores y no hay componente dominante): el bootstrap por partida es una aproximación defendible; informar la medición.
2. **Dependencia observable que requiere sensibilidad**: informar junto al análisis primario el IC por clúster como sensibilidad declarada; si ambos concluyen lo mismo, el resultado es robusto; si el IC por clúster incluye 0 donde el primario no, el resultado se informa como **no robusto a la dependencia** (no se elige el más favorable).
3. **Dependencia importante que compromete el método primario** (componente gigante o recurrencia que haga inverosímil la independencia): **no basta anotar una limitación**. Recomendación: detener la evaluación, revisar el protocolo y preregistrar un método válido (p. ej. bootstrap por clúster o bloques) antes de cualquier ejecución; el veredicto sellado con el método actual no sería interpretable como inferencia sobre partidas independientes.
4. **Dependencia no identificable** (sin puuid u otros identificadores): se declara explícitamente; la inferencia primaria queda condicionada a un supuesto no verificado y el informe sellado debe decirlo en su primera línea; si además la dependencia plausible es alta por diseño del muestreo, tratar como caso 3 hasta tener datos.
La corrección del texto anterior («si el solapamiento es alto, queda como limitación y el veredicto no cambia») es esta: **un solapamiento alto puede invalidar la inferencia primaria**.

## Dictamen actual
**NOT READY para autorizar** (por no haber podido ejecutar aún los chequeos de datos reales; no por un defecto detectado). Pasaría a READY WITH CONDITIONS si el lunes: el chequeo da PASS con manifiesto revisado, y el diagnóstico cae en el caso 1 (o 2 con sensibilidad viable).
