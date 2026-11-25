# Despliegue en Vercel

Arquitectura: frontend estático (`vite build` → `dist/`) + 4 funciones serverless en `api/` (`capabilities`, `riot`, `gemini`, `lol`).
La lógica HTTP vive una sola vez en `server/*Http.ts` y la usan tanto Express (`server.ts`, desarrollo/ejecutable local) como Vercel.

- Código fuente de las funciones: `server/functions/*.ts`. Los archivos `api/*.js` son **bundles generados** (`npm run build:api`, también parte de `npm run build`) y se versionan porque Vercel detecta las funciones antes del build y no resuelve imports sin extensión entre carpetas. `npm run test:serverless` falla si están desactualizados.
- Variables de entorno (Project Settings → Environment Variables; solo servidor, **sin prefijo `VITE_`**): `RIOT_API_KEY` (obligatoria para Team Prep con Riot) y `GEMINI_API_KEY` (opcional: sin ella la app usa el motor determinista local).
- Rate limit de las funciones: en memoria por instancia (best-effort).
- Una clave personal de Riot de desarrollo caduca cada 24 h; para producción solicitá una clave de producción en el portal de Riot.
