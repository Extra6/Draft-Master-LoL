# Contratos externos y estado Live/Post-game

Documento de referencia de las decisiones de resiliencia (no toca modelos, builds ni evaluación sellada).

## 1. Política de datos externos (`src/utils/externalData.ts`)

| Caso | Tratamiento | Motivo |
|---|---|---|
| Número finito o texto íntegramente decimal (`"12"`) | se acepta | conversión inequívoca |
| Texto no numérico, `true/false`, objeto, `NaN`, `1e999`, negativo en un contador | **inválido** | nunca se produce un dato distinto del recibido |
| `undefined` / `null` en un contador | **ausente** ⇒ 0 por contrato de la fuente | la fuente omite contadores en cero |
| `0` explícito | valor legítimo (se conserva) | |
| Contador **presente pero inválido** (kills, oro, daño, CS, visión, objetivos…) | **se rechaza la partida** | un 0 que no vino de la fuente sería información falsa en el marcador y en el análisis |
| Campo opcional del modelo inválido (`soloKills`, `timeCcOthers`, xp, nivel) | queda `undefined` (ausente) | no se inventa 0 ni nivel 1; los consumidores devuelven `null` |
| `teamId` / `win` obligatorios | se rechaza si no se puede determinar | no se asume “equipo azul / derrota” |
| Sin `matchId` y sin `gameCreation` (Riot) / sin `gameId` y `gameCreation` (LCU) | se rechaza | un id sintético común (`MATCH_0`, `LCU_0`) colisionaría en la deduplicación de post-game |

### `win`: política explícita de coherencia
* `win` del participante y `win` del equipo presentes y **distintos** ⇒ se rechaza la partida (fuente incoherente; no se elige un lado).
* Falta uno ⇒ se deriva del otro. Falta `team.win` ⇒ el resultado que comparten **todos** sus participantes; sin ninguno de los dos, el equipo se omite.
* EOG: `stats.WIN` del jugador local debe coincidir con `isWinningTeam` de su equipo; si falta `isWinningTeam` en ambos equipos se deriva del jugador local solo con exactamente 2 equipos.

### Fallbacks conservados (con su semántica)
* `killerId ?? 0`: en Riot `0` significa «sin participante» (ejecución, torre, súbdito, monstruo). Ausente o inválido se mapea al **mismo centinela**: no se atribuye la muerte/objetivo a nadie (los consumidores usan `killerId > 0` / `participantTeams.get(id)`). No se descarta el evento porque la muerte de la víctima sí es real y alimenta el análisis de muertes.
* Timeline: contador de CS ausente = 0 (contrato); presente e inválido ⇒ ese participante se **omite en ese frame**; oro inválido ⇒ ídem. xp y nivel (`level ≥ 1`) inválidos o ausentes ⇒ `undefined`. Las métricas de línea (`csDiffAt10/14`, `xpDiffAt14`, `levelDiffAt14`) devuelven `null` si falta el frame de cualquiera de los dos participantes (antes un frame ausente contaba como 0 CS).

## 2. Máquina de estados Live/Post-game

Piezas: `liveSignal.ts` (puro), `liveController.ts` (cableado sin Electron que usa `desktop/src/main.ts`), `lcuClient.ts` (origen del post-game).

### Origen del post-game
`onPostGame` solo se emite desde (a) la fase `PreEndOfGame/WaitingForStats/EndOfGame` del gameflow, o (b) el fallback al historial **solo si la fase es observable y no es `GameStart/InProgress/Reconnect`** (`gameNotInProgress`). Antes, un fallo suelto de `/gameflow/session` en plena partida disparaba el fallback y emitía como post-game la partida anterior (defecto demostrado por `test_lcu_watcher`).

### Reapertura (reemplaza el umbral fijo de 10 s)
Tras `markGameEnded` (`endedAt` = último reloj visto):
1. reloj `< endedAt − 2 s` ⇒ partida nueva (reinicio del reloj) ⇒ reabre;
2. reloj **estrictamente creciente en 3 lecturas consecutivas** y por encima de `endedAt` ⇒ hay una partida viva (el servidor de una partida terminada solo repite su último reloj) ⇒ reabre;
3. payload con evento `GameEnd` ⇒ no reabre por avance;
4. lectura repetida, decreciente o ilegible ⇒ reinicia la cuenta; nunca reabre.
`REOPEN_PROGRESS = 3` reutiliza la convención de 3 observaciones (≈ 6 s) de la confirmación de fallos; no es un umbral temporal sino un conteo de evidencia.

### Tabla de transiciones (cubierta por `test_live_signal.ts` + `test_live_controller.ts`)
| Escenario | Resultado esperado |
|---|---|
| Partida nueva (primer payload) | publica |
| Polling normal | publica por cambio de cubeta de 2 s |
| 1–2 fallos de API | no borra datos |
| 3 fallos consecutivos | publica `null` |
| Respuesta en vuelo de época anterior | descartada (época capturada **antes** del `await`) |
| Post-game legítimo | limpia Live una vez; la misma partida no reaparece aunque la API repita datos |
| API sigue respondiendo reloj congelado tras el fin | ignorada indefinidamente |
| Post-game espurio en partida activa | Live reabre en la 3.ª lectura creciente |
| Partida nueva tras post-game (reloj menor) | abre Live sin heredar estado terminal |
| Respuesta de la partida cerrada llega tras abrirse la nueva | no pisa el estado nuevo |
| Remake (partida < 20 s) | la siguiente abre |

### Incertidumbres abiertas
* No se verificó con una partida real que la API 2999 repita un reloj congelado (o deje de responder) tras el fin; si siguiera avanzando unos segundos sin `GameEnd`, podría reabrir Live brevemente (el renderer mantiene la precedencia del post-game visible).
* El evento `GameEnd` está documentado por Riot pero no se probó contra un cliente real.
