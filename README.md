# 🏆 DraftMaster LoL - AI-Powered Draft Coach

DraftMaster LoL is an advanced, high-fidelity draft simulation and strategic matching companion designed for competitive League of Legends players. It features real-time drafting layouts, an interactive Freeform Sandbox Coach, team composition synergy matching, and deep tactical analytics driven by Gemini AI models.

---

## ✨ Features
- **Guided Tactical Tournament Draft**: Simulate real-cut draft phases following professional team orders (Picks and Bans).
- **Freeform Sandbox Mode**: Experiment with any champion combinations on blue/red sides to model competitive team matchups manually.
- **AI Coach & Strategic Counsel**: Real-time drafting tips, synergy scores, counter-logic explanations, and objective control analysis tailored to active selections or previews.
- **Synergy Maps Overlay**: Deep-dive visuals highlighting relationships between selected champions.
- **Local Persistence & Settings**: Customize your player profile, preferred roles, and champion comfort pools.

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

## 🛠️ Project Architecture Brief
- **Front-end**: React 19, Tailwind CSS, Vite client bundler, and Lucide icons.
- **Back-end Server**: Node.js Express server (`server.ts`) which acts as the secure proxy route handler for external APIs, ensuring safe server-agent communications.
- **AI Integrations**: Native `@google/genai` TypeScript SDK utilizing the secure, server-side `GEMINI_API_KEY`.

## Datos de ladder (Riot API, Master+)
`RIOT_API_KEY=RGAPI-... npm run build:ladder -- --region LAS --players 150 --days 14` descarga partidas SoloQ de Master+ (Match-V5; varias regiones separadas por coma), las agrega por campeón+rol (ponderadas por recencia) y escribe `src/data/ladderMeta.json`. La caché reanudable queda en `.cache/ladder/` (fuera de git). La clave de desarrollo dura 24 h y admite ~100 req/2 min: una corrida grande tarda; si se corta, volver a ejecutar reanuda.

### Backtest del motor con partidas reales
`npm run backtest:ladder` (en tu PC, después de `build:ladder`) evalúa las partidas guardadas en `.cache/ladder/` y mide cuántas veces el valor global del motor coincide con el ganador. Para una cifra sin fuga de datos usá `$env:DM_DISABLE_LADDER="1"` antes de correrlo (PowerShell). ~50% = azar.

### Reprocesar la caché sin llamar a Riot
`npm run reprocess:ladder -- --inspect` muestra los formatos reales de la caché y por qué se descarta cada partida. `npm run reprocess:ladder -- --patch 26.23 --dry-run` valida sin escribir; sin `--dry-run` escribe `ladderMeta.json` y `ladderDrafts.json`. `--patch` acepta `26.23` (nombre de temporada) o `16.23` (versión interna que devuelve Riot en `gameVersion`).
