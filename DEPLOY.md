# Despliegue en Vercel

Arquitectura: frontend estático (`vite build` → `dist/`) + 4 funciones serverless en `api/` (`capabilities`, `riot`, `gemini`, `lol`).
La lógica HTTP vive una sola vez en `server/*Http.ts` y la usan tanto Express (`server.ts`, desarrollo/ejecutable local) como Vercel.

- Código fuente de las funciones: `server/functions/*.ts`. Los archivos `api/*.js` son **bundles generados** (`npm run build:api`, también parte de `npm run build`) y se versionan porque Vercel detecta las funciones antes del build y no resuelve imports sin extensión entre carpetas. `npm run test:serverless` falla si están desactualizados.
- Variables de entorno (Project Settings → Environment Variables; solo servidor, **sin prefijo `VITE_`**): `RIOT_API_KEY` (obligatoria para Team Prep con Riot) y `GEMINI_API_KEY` (opcional: sin ella la app usa el motor determinista local).
- Rate limit de las funciones: en memoria por instancia (best-effort).
- Una clave personal de Riot de desarrollo caduca cada 24 h; para producción solicitá una clave de producción en el portal de Riot.

## Variables de entorno completas (todas solo servidor)

| Variable | Para qué | Si falta |
|---|---|---|
| `RIOT_API_KEY` | Vincular cuentas, ranked, maestría e historial (Riot API) | Team Prep con Riot desactivado |
| `GEMINI_API_KEY` | Análisis estratégico con Gemini | Motor determinista local |
| `DATABASE_URL` | PostgreSQL (Neon/Supabase/Vercel Postgres) para cuentas y workspace en la nube | En Vercel no hay cuentas persistentes; en local usa SQLite en `.data/` |
| `APP_BASE_URL` | URL pública (callbacks OAuth, enlaces) | Login con Google no funciona |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Login con Google | Solo usuario/contraseña |
| `RIOT_RSO_CLIENT_ID` / `_SECRET` / `_REDIRECT_URI` | Verificar propiedad de la cuenta Riot (RSO, requiere aprobación de Riot) | La cuenta queda "vinculada sin verificar" |
| `RESEND_API_KEY` / `EMAIL_FROM` | Verificación de email y reseteo de contraseña | Sin envío de emails |

`GET /api/capabilities` informa qué está configurado en el despliegue (sin revelar valores).

## Sincronización de Riot

Al abrir Team Prep, las cuentas vinculadas se sincronizan solas (historial por rondas + maestría). Con clave de desarrollo Riot limita a 100 consultas / 2 min, por lo que cuentas con cientos de partidas tardan varios minutos; con clave de producción es mucho más rápido.
