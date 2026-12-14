# 🏆 DraftMaster LoL - Entrenador de Draft con IA

DraftMaster LoL es un simulador de draft y compañero estratégico para League of Legends competitivo. Combina un motor de decisión determinista (siempre disponible, sin red) con análisis opcional de Gemini y datos reales de ladder Master+ obtenidos de la Riot API.

---

## ✨ Funcionalidades

**Modos (todos se abren desde la barra lateral; cada modo tiene un solo acceso)**
- **Sandbox de Draft** (pantalla de inicio): tablero libre/guiado para probar cualquier combinación de campeones en ambos lados, con evaluación en vivo.
- **Modo Competitivo**: draft turno a turno en el formato oficial, con selector de lado y asistencia del Coach.
- **Torneo y Escenarios Tácticos** (sala de preparación): *Tournament Scratch Draft* (10 bans, contra el Coach IA) y *Tactical Scenario Challenge* (tableros preconfigurados con dilemas de counterpick y sinergia).
- **Team Prep**: preparación del equipo propio y rival con cuentas Riot vinculadas (historial, maestría).
- **Laboratorios**: Mecánicas, Counterpicks, Constructor 5v5, Progreso Táctico y Replay del Draft.

**Análisis y motor**
- Valor global del draft = 0.4·líneas + 0.6·composición, con sinergias, counters, condiciones de victoria y análisis estructural.
- Evidencia estadística de **ladder Master+** (Riot Match-V5, ponderada por recencia, con filtro estricto de parche) y de meta profesional: viabilidad de rol, matchups de línea, dúos (ADC+Support, Jungla+Mid, Top+Jungla, Jungla+Support), prioridad de bans.
- Análisis final del draft con coach local-first (funciona sin Gemini) y Gemini opcional.
- **Compartir drafts** por enlace (`#d=`) o imagen PNG, y **Modo Práctica**: reto de drafts reales de ladder.

**Cuentas y persistencia**: login (usuario/contraseña y Google), perfil, pool de campeones y workspace en la nube (Neon Postgres en producción, SQLite en local).

---

## Instalar la app de escritorio (con overlay)

> **Importante:** el botón "Instalar app" del navegador (PWA) solo crea un acceso directo a la web, con la barra del navegador (extensiones y menú ⋮). **No tiene overlay** ni lee el cliente de LoL. Para el overlay hay que instalar **Draftmaster Companion**, que es una app normal de Windows.

**Opción A — instalador `.exe` (recomendada)**

1. En GitHub: pestaña **Actions → Companion (Windows) → Run workflow** (o descargá el `.exe` de la última *Release* `companion-v*`).
2. Cuando termine, bajá el artefacto `draftmaster-companion-windows`, descomprimilo y ejecutá el instalador.
3. Abrí **Draftmaster Companion**. Queda en la bandeja del sistema (junto al reloj).

**Opción B — compilarlo en tu PC (PowerShell)**

```powershell
git clone https://github.com/Extra6/Draft-Master-LoL.git
cd Draft-Master-LoL
npm install
npm run desktop:dist      # genera el instalador en desktop\release\
```

Para probarlo sin instalar: `npm run desktop:start`.

**Cómo saber que funciona**

- Con LoL cerrado la app queda en la bandeja; hacé clic derecho en el ícono para ver las opciones.
- Abrí League of Legends y entrá a un champ select: el overlay aparece solo (Ctrl+Mayús+O lo muestra u oculta, Ctrl+Mayús+C deja pasar el mouse).
- Se conecta solo, incluso si LoL corre como administrador o está instalado en otro disco. No necesita tu usuario, contraseña ni clave de Riot, y no modifica nada del juego (solo lectura).
- Se actualiza sola: el overlay carga la última versión desplegada de la web; solo hace falta reinstalar si cambia el proceso principal.
- Ver el overlay sin LoL (demo): `npm run dev` y abrir `http://localhost:3000/?overlay=1`; para la pantalla de runas e ítems, `?overlay=1&build=1`.

## 🧪 Calidad y pruebas
- `npm test`: integridad de datos, interacciones, motor de decisión (incluye fuzzing), hooks, Riot, auth/persistencia, seguridad HTTP (`test:security`), integridad/migraciones de DB (`test:db`), observabilidad (`test:observability`), i18n (`test:i18n`) y funciones serverless.
- `npm run test:e2e` (requiere `npm run build` y el servidor en `PORT=3111 npm start`): recorrido completo en Chrome headless. `npm run test:monkey`: pruebas aleatorias de interacción.
- Seguridad: las claves solo viven en el servidor (nunca con prefijo `VITE_`; hay pruebas que verifican que no aparezcan en el bundle). Dependencias auditadas (`npm audit` sin vulnerabilidades).
- Observabilidad y PWA: `GET /api/health` verifica estado del servidor y DB; `POST /api/client-errors` registra errores de cliente con límite de tasa; la app funciona como PWA instalable con caché offline de assets estáticos (`NetworkOnly` para `/api/*`).

---

## 🚀 Step-by-Step Local Setup

To run DraftMaster LoL on your personal computer, follow these simple and comprehensive instructions:

### 🌟 Shortcut: Double-Click Launcher (Windows Users)
If you are on Windows, you don't need to manually type commands! We've provided a helper launcher script:
1. Double-click the **`Launch.bat`** file in the root folder.
2. The script will automatically check for Node.js, install all necessary packages, compile the application, launch your default browser to `http://localhost:3000`, and start the local server!
3. (If running for the first time, make sure to add your `GEMINI_API_KEY` to the `.env` file that gets generated).

---

### 💻 Manual Command Line Setup (All Platforms)
Ensure you have the following installed on your system:
* **Node.js** (v18.0.0 or higher is recommended)
* **npm** (usually bundled automatically with Node.js)

To verify your installations, open your terminal/command-prompt and run:
```bash
node -v
npm -v
```

---

### 2. Install the Project Dependencies
Clone this repository or download and extract the ZIP folder to your computer. Open your terminal, change the directory path to the project root folder, and run:
```bash
npm install
```
This will automatically parse `package.json` and download all necessary packages, utilities, and styling environments to your local `node_modules` directory safely.

---

### 3. Configure the Environment Secret Keys
1. In the root directory of the project, look for the file named `.env.example`.
2. Create a duplicate copy of this file and rename the new copy strictly to **`.env`** (with no other extension).
3. Open the newly created `.env` file in your favorite text editor (VS Code, Notepad, etc.).
4. Add your Gemini API Key directly next to the variable name:
   ```env
   GEMINI_API_KEY=your_actual_api_key_here
   ```

#### 💡 How to Get a Free Gemini API Key:
1. Go to [Google AI Studio](https://aistudio.google.com/).
2. Log in using your Google Account.
3. Click on the **Get API Key** button on the top sidebar.
4. Click **Create API Key**, copy the key generated, and paste it inside your `.env` file.

---

### 4. Run the App in Developer Mode
To start the application locally with live updates and fast reloading, run:
```bash
npm run dev
```
Once initialized, the terminal will display the active local URL. Usually, this is:
👉 **`http://localhost:3000`**

Open that address in any modern web browser to begin managing your drafts.

---

### 5. Build and Run in Production Mode
If you are preparing to deploy this project to an online host (such as Cloud Run, Vercel, or Heroku), or want to run a fully optimized build locally, execute:

```bash
# Compile and bundle both the React frontend assets and the Express backend server
npm run build

# Start the optimized built production server
npm run start
```
The application will bundle all static assets into `dist/` and run the consolidated server on port `3000`.

---

## 🛠️ Arquitectura
- **Front-end**: React 19, Tailwind CSS, Vite. `src/App.tsx` orquesta; los paneles están en `src/components/` (en proceso de división).
- **Back-end**: Express (`server.ts`) en local; en producción, funciones serverless de Vercel (`api/*.js` generados con `npm run build:api`). La lógica HTTP vive en `server/*Http.ts`. Ver `DEPLOY.md`.
- **Motor**: `src/engines/decision/` (evaluador y decisiones), `src/engines/evidence/` (evidencia estadística), `src/utils/` (valor de líneas, roles, ladder).
- **IA**: `@google/genai` en el servidor (`GEMINI_API_KEY`, opcional).
- **Datos**: Neon Postgres (producción) / SQLite (local).

## Datos de ladder (Riot API, Master+)
`RIOT_API_KEY=RGAPI-... npm run build:ladder -- --region LAS --players 150 --days 14` descarga partidas SoloQ de Master+ (Match-V5; varias regiones separadas por coma), las agrega por campeón+rol (ponderadas por recencia) y escribe `src/data/ladderMeta.json`. La caché reanudable queda en `.cache/ladder/` (fuera de git). La clave de desarrollo dura 24 h y admite ~100 req/2 min: una corrida grande tarda; si se corta, volver a ejecutar reanuda.

### Solo Master+ (verificación de rango)
Match-V5 no informa el rango de cada jugador y una partida de un Master+ puede incluir jugadores de menor rango. Por eso el pipeline descarga la **lista completa** de Challenger/Grandmaster/Master de cada región (`.cache/master/<REGION>.json`, fuera de git) y **solo cuenta partidas donde al menos 6 de los 10 jugadores están en esas ligas** (mayoría de alto rango: `--min-master 6`, valor por defecto; `--min-master 10` es el modo estricto y `0` desactiva la verificación, no recomendado). `build:ladder` guarda las listas solo; para una caché ya descargada: `RIOT_API_KEY=... npm run master:ladder -- --region LAS,LAN,BR,NA,EUW,KR` (3 llamadas por región, sin bajar partidas) y luego `npm run reprocess:ladder -- --patch latest`. `ladderMeta.json` declara `masterPlus.verified` y la barra lateral lo muestra; `npm run check:ladder` también. El backtest aplica el mismo filtro. Cuanto más estricto el mínimo, más baja la muestra (sobre todo en regiones chicas): si quedan menos de 200 partidas válidas no se escribe nada.

### Backtest del motor con partidas reales
`npm run backtest:ladder` (en tu PC, después de `build:ladder`) evalúa las partidas guardadas en `.cache/ladder/` y mide cuántas veces el valor global del motor coincide con el ganador. Para una cifra sin fuga de datos usá `$env:DM_DISABLE_LADDER="1"` antes de correrlo (PowerShell). ~50% = azar.

### Reprocesar la caché sin llamar a Riot
`npm run reprocess:ladder -- --inspect` muestra los formatos reales de la caché y por qué se descarta cada partida. `npm run reprocess:ladder -- --patch 26.23 --dry-run` valida sin escribir; sin `--dry-run` escribe `ladderMeta.json` y `ladderDrafts.json`. `--patch` acepta `26.23` (nombre de temporada) o `16.23` (versión interna que devuelve Riot en `gameVersion`).

---

## 📊 Estado del motor (medido, no supuesto)
**Última medición sin fuga de datos (2026-12-03, Master+ ≥6/10, parche 26.23):** meta entrenada con 8.256 partidas anteriores al 27/11 y prueba sobre las 592 más nuevas. Acierto del valor global 52,5% ±4,1 (composición 51,9%, líneas 49,7%); indistinguible del azar. Por tramo de confianza el acierto no sube con la ventaja (56/52/48/53%), y ningún coeficiente del ajuste logístico (líneas, composición, fuerza de campeón) tiene IC95% que excluya 0. **El valor se debe leer como una ventaja de draft orientativa, no como probabilidad de ganar.** Con ~600 partidas de prueba solo se detectaría un efecto de ~8 puntos o más; más muestra (más regiones/semanas) es lo que permitiría confirmar o descartar una señal pequeña. Conclusiones vigentes:
- No hay evidencia para cambiar el reparto 0.4/0.6 entre líneas y composición (el barrido de pesos da 48.8–49.8% en las 900 partidas más recientes).
- La fuerza individual del campeón aporta señal; la señal específica de matchup de línea es casi nula una vez controlada.
- El valor de líneas sobrevalora picks tempranos/a distancia o fuera de rol (Jayce, Quinn, Varus) y subvalora escaladores.
- Riot no entrega el orden de picks, por lo que no se puede evaluar turno a turno.
- Regla de adopción: un término entra al motor solo si el IC95% de su coeficiente excluye 0 y mejora la precisión en datos no vistos.

## 🗺️ Hoja de ruta
**Hecho en esta ronda**
- Valor de líneas centrado por campeón: la correlación a nivel de cruce pasó de −0.115 a +0.012 (sin fuga, `npm run audit:lane`). El centrado se atenúa para campeones fuera de rol (peso por cuota de juego en ladder).
- Backtest sin fuga de datos: `npm run reprocess:ladder -- --train-frac 0.7 --out-dir .cache/holdout` construye la meta solo con el 70% más antiguo, y `DM_LADDER_META_FILE=... npm run backtest:ladder -- --holdout-dir .cache/holdout` prueba con el 30% más nuevo con el ladder encendido. Corrido con la caché real (ver Estado del motor): sin mejora detectable en acierto.
- `App.tsx` pasó de 5.616 a ~3.600 líneas (extraídos `ScenarioEvaluationPanel`, `ChampionPreviewBar`, `ChampionGridResults`, `ScenarioCompleteSummary`, `DraftBoardMain`, `BlueTeamAside`, `RedTeamAside` y `LobbyOptionsPanel`, y los hooks `useDraftRelations` y `useCloudSync`, más las utilidades puras `orderDraftPicks`, `autoFillRandomDraft` y `buildCompetitiveDraft`, con tests); los tipos de `compositionValueEngine` pasaron a `compositionValueTypes.ts`.
- Interfaz: junto al valor exacto de línea/composición se muestra una etiqueta cualitativa opcional (Parejo / Ligera, Clara, Marcada ventaja o desventaja; interruptor persistido) y un aviso de que no es una probabilidad de ganar.
- Historial de precisión: `npm run backtest:record` (y el workflow semanal) agrega una fila a `src/data/backtestHistory.json` con el backtest sin fuga; sirve para ver si con más muestra aparece una señal real.
- Red de seguridad del motor: `scripts/test_engine_golden.ts` compara 360 casos fijos (ladder apagado) contra `scripts/fixtures/engine_golden.json`; tras un cambio de motor intencional se regenera con `--update`.
- i18n (es/en, `src/i18n/` con diccionarios parciales `es|en.{teamPrep,labs,modals}.ts`, selector persistido): migrada toda la UI (tablero, lobby, evaluación, cuentas/migración, Team Prep, laboratorios, replay, progreso táctico, práctica, Codex, HUD estratégico, evidencia de ladder); `scripts/test_i18n.ts` exige claves idénticas es/en, sin claves sin usar y sin texto visible hardcodeado en todo componente que use `useTranslation`. **Pendiente:** los textos que genera el propio motor (siguen en español) y términos de juego en inglés (Scrim/Official/Practice).
- CI en GitHub Actions (`.github/workflows/ci.yml`): typecheck, `npm test`, build y auditoría de producción en cada push/PR.
- Dependencias: `ws` parcheado y `tar` forzado a ≥8.1 (0 vulnerabilidades en `npm audit`).
- Verificación de rango por mayoría Master+ (≥6 de 10 por partida; `--min-master` ajustable).
- `compositionValueEngine.ts` dividido (temporal/jungla en `compositionTemporal.ts`, reglas direccionales en 8 bloques en `compositionDirectional.ts`, ~1.060 líneas restantes); `decisionEngine.ts` dividido (`rivalBranches.ts`, `explain.ts`, `decisionHelpers.ts`); costo por rol fuera de meta sumado fuera del ledger. El golden snapshot (`test:decision`) garantiza que los refactors no cambian el motor.
- Workflow semanal endurecido (entradas por variables de entorno, incluye `ladderDrafts.json`, 10 regiones) — aún sin ejecutar con la clave real.
- e2e 14b con esperas activas en vez de pausas fijas.
- Interfaz unificada en español.
- Indicador de evidencia de ladder (parche, muestra, fechas, antigüedad) en la barra lateral.
- Modo Práctica con progreso persistente (percentil medio, top 10, coincidencias, tendencia).
- Comparador de drafts guardados en Historial de Partidas (los drafts guardados ya se sincronizan entre dispositivos con la cuenta).
- **Rendimiento (code-splitting)**: carga diferida (`React.lazy` + `Suspense`) de modales secundarios, laboratorios, `TeamPrepWorkspace`, `SecondaryNavDrawer`, `DraftReplayModal`, `DecisionCenter`, `LobbyOptionsPanel`, `ScenarioEvaluationPanel` y chunks dedicados en Vite (`index` inicial bajó de 532,07 kB / 104,84 kB gzip a 270,72 kB / 66,16 kB gzip).
- **Accesibilidad y diseño responsive**: hook `useAccessibleDialog` (atributos ARIA de diálogo, foco inicial, trampa de Tab, cierre con `Escape` y restauración de foco) aplicado a modales y cajón de navegación, ajustes de viewport móvil/tablet (`min-h-[100dvh]`) verificados con la suite E2E.
- **Robustez de UI y errores de API**: `SectionErrorBoundary` reutilizable en paneles/modales lazy con recuperación en español («Reintentar») y reporte explícito con reintento en `useCloudSync` y capacidades (`/api/capabilities`).
- **Tipado estricto y pruebas**: eliminados los `any` en el código de interfaz, hooks y servicios fuera del motor congelado (70 → 0 fuera de archivos congelados; reducidos en `scripts/`), más nuevas pruebas unitarias para `useDraftRelations`, `useCloudSync` y `SectionErrorBoundary` (`npm run test:hooks`).
- **Seguridad del servidor y DB**: validación estricta de entrada y tamaño de payload, rate limiting en auth/Riot/Gemini/diagnóstico, cabeceras CSP/CORS configurables (`ALLOWED_CORS_ORIGINS`, `ALLOWED_FRAME_ANCESTORS`), redacción automática de secretos en logs, migración v3 con índices de consulta, mutex de transacciones en SQLite y pruebas dedicadas (`test:security`, `test:db`).
- **PWA y observabilidad**: soporte offline e instalación mediante `vite-plugin-pwa` (Workbox precache + `NetworkOnly` en `/api/*` + banner de actualización), endpoint `GET /api/health`, reporte acotado `POST /api/client-errors`, logs JSON estructurados y modal de Diagnóstico.
- **Internacionalización mínima (ES/EN)**: soporte bilingüe (`src/i18n/`, español por defecto y selector `ES | EN` en Menú y Ajustes) verificado con `test:i18n`.

**Pendiente**
- Acumular más muestra Master+ (workflow semanal con la clave real) y repetir el backtest sin fuga: con ~600 partidas de prueba no se detectan efectos chicos.
- Selector de parche: descartado a propósito; la app siempre usa el parche más reciente disponible.
- Rangos por debajo de Master: descartados a propósito (solo Master+).
- Benchmark heurístico (`npm run benchmark:decision`, no forma parte de `npm test`): 19/22 escenarios, latencia media ~1,1 s (máx ~2,4 s, objetivo <3 s). Fallan, sin cambios respecto de antes de los refactors, los escenarios 08 (split push vs wombo), 13 (daño sin alcance/engage) y 19 (ban que interrumpe sinergia de condición de victoria). Son casos escritos a mano: dado que el backtest con partidas reales no distingue el motor del azar, no se ajustan pesos para forzarlos.
- Seguir dividiendo: `App.tsx` (~3.800 líneas, sobre todo estado/efectos entrelazados), `evaluator.ts` (~2.200; valoración de flex en `evaluatorFlex.ts`), `autonomousDraftEngine.ts` (~1.870) y `laneValueEngine.ts` (~1.620; helpers direccionales en `laneDirectionalShifts.ts`). Los módulos del motor comparten cachés de módulo: dividirlos con cuidado y validando con el golden snapshot.
- Ya divididos sin cambiar comportamiento: `server/geminiService.ts` → `server/gemini/*`; las tablas `championCapabilities`, `codexData` y `abilityProfilesData` → carpetas `*Data/*Parts` (verificado: JSON idéntico antes/después). Los generadores (`scripts/generate_*`) escriben el archivo monolítico y llaman solos a `scripts/split_data_tables.mjs` (idempotente) para dejar la estructura dividida.

**Workflow semanal:** las 10 regiones se descargan en paralelo (el límite de Riot es por región), con un tope blando de 5 h; la caché de partidas y de listas Master+ se guarda siempre (incluso si se corta) y `ladderMeta.json` se genera con `reprocess:ladder` a partir de lo que haya, de modo que una ejecución incompleta igual commitea y la siguiente continúa donde quedó. (La primera ejecución, en serie, superó el tope de 350 minutos y se canceló sin commitear.)

**Novedades de producto:** (1) *Precisión histórica* en el menú lateral, desde `src/data/backtestHistory.json` (veredicto contra el azar con IC95%); (2) aviso cuando el parche del juego (Data Dragon) es más nuevo que el de los datos de ladder; (3) *Importar partida real*: pegar un ID de Match-V5 (`LA2_1234567890`) carga sus picks y bans en el tablero libre (`GET /api/riot/match-draft/:region/:matchId`; solo campeones, roles y bans, sin PUUIDs ni invocadores; requiere `RIOT_API_KEY` en el servidor).


## Equipos compartidos (Mi equipo)

Un equipo puede compartirse entre cuentas de Draftmaster desde **Mi equipo → Equipo**:

- **Compartir:** el dueño comparte su equipo; queda guardado en el servidor con sus miembros y roles.
- **Invitar:** por nombre de usuario (la persona ve la invitación en su sección Mi equipo y la acepta o rechaza) o con un código `DM-XXXXX-XXXXX` de un solo uso que vence a los 7 días.
- **Roles:** Owner, Coach, Assistant Coach, Analyst, Manager, Player y View Only. El servidor aplica los permisos: solo Owner/Coach/Manager invitan y gestionan miembros, y solo el staff escribe datos (Player y View Only leen). Solo el Owner asigna roles que gestionan miembros, transfiere o elimina el equipo.
- **Sincronización:** roster, pools, rivales, series, partidas (scrims/oficiales o ligadas a series) y calendario se sincronizan cada ~15 s y al editar. Si dos personas editan a la vez gana la versión del servidor y se avisa. Lo demás de tu workspace sigue siendo privado.
