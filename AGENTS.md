# Reglas para asistentes de IA y colaboradores (Gemini, Claude, etc.)

- **No modificar `package-lock.json` ni `desktop/package-lock.json`** salvo que cambies dependencias a propósito. Revertirlos reintroduce vulnerabilidades (protobufjs) y rompe el build de escritorio. `npm test` incluye una guarda (`scripts/test_lockfile_guard.ts`) que falla si no coinciden con `package.json`.
- **Antes de cambiar el motor de recomendación** (`src/engines/`, puntajes de líneas/composición) correr el workflow `engine-compare` y no mergear si la diferencia no es estadísticamente significativa; regenerar el golden con `npx tsx scripts/test_engine_golden.ts --update` solo si el cambio es intencional.
- No commitear secretos (`.env`, `RIOT_API_KEY`, claves de Neon). Las claves solo viven en variables de entorno.
- La app de escritorio (Electron: `desktop/` + overlay en `src/companion/`) es la prioridad; no trabajar en modo móvil ni PWA.
- Validar antes de subir: `npx tsc --noEmit`, `npm test`, y `npm run build && npm run test:e2e` si tocás UI.
