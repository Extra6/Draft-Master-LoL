# Guía de sincronización para asistentes de IA (`CONTRIBUTING-AI.md`)

Objetivo: evitar reversiones accidentales de lockfiles, bundles generados (`api/*.js`) y fixtures dorados entre el workspace de trabajo del asistente y `main`.

## 1. Antes de cada tanda (sincronizar desde `main`)

Copiar desde `main` recién actualizado, en este orden:

1. Manifiestos y lockfiles (solo lectura — **NO modificar**):
   - `package.json`
   - `package-lock.json`
   - `desktop/package.json`
   - `desktop/package-lock.json`
2. Bundles serverless generados:
   - `api/*.js` (o regenerar tras bajar `main` con `npm run build:api`)
3. Workflows y documentación de estado:
   - `.github/workflows/*.yml`
   - `docs/engine-milestones.md`
   - `docs/recommender_eval.md`
4. Código fuente (`src/`, `desktop/src/`, `server/`, `scripts/`) y datos (`src/data/*.json`, `public/data/`).

## 2. Qué NO entregar nunca en un diff/PR de IA

- **`package-lock.json`** ni **`desktop/package-lock.json`** (salvo actualización explícita de dependencias pedida por el mantenedor).
- **`package.json`** ni **`desktop/package.json`** (salvo añadir un script nuevo a la línea `"test"` si se pidió explícitamente).
- **`api/*.js`** modificados a mano (si se tocó código usado por `server/functions/*.ts`, regenerar con `npm run build:api` y verificar con `node scripts/build_api.mjs --check`; si no se pudo regenerar, indicar qué archivo quedó desactualizado).
- **`scripts/fixtures/engine_golden.json`** u otros fixtures regenerados sin auditoría caso por caso.
- Secretos (`.env`, `RIOT_API_KEY`, tokens, URLs con credenciales).

## 3. Verificación previa (una sola corrida)

```bash
npx tsx scripts/preflight.ts --lock-hashes <archivo-hashes.json>
```

Generar `<archivo-hashes.json>` desde `main` antes de empezar:

```bash
node -e "const fs=require('fs'),c=require('crypto');const o={};for(const f of ['package.json','package-lock.json','desktop/package.json','desktop/package-lock.json'])o[f]=c.createHash('sha256').update(fs.readFileSync(f)).digest('hex');console.log(JSON.stringify(o,null,2))" > /tmp/lock-hashes.json
```

Además, en el repo local del asistente puede no existir `.git` ni `.cache/ladder`. En ese caso:
- No afirmar diffs literales contra `main` ni mejoras predictivas.
- Ejecutar los tests con salida literal y dejar `engine-compare` / `eval_recommender` / `analyze_role_signal` para CI.
- Las advertencias de `protobufjs` en `test_lockfile_guard.ts` sobre un lockfile local viejo se ignoran sin correr `npm update`.
- **Cómo detectar una copia local vieja (mirror desincronizado):** si `npx tsx scripts/test_lockfile_guard.ts` falla reportando `protobufjs 7.6.5 < 7.6.6` (o no existe `.git`), la copia de los lockfiles es anterior al merge de seguridad de `main`. **NO** corras `npm install`/`npm update`/`npm audit fix` ni entregues `package-lock.json`, `desktop/package-lock.json` o `desktop/package.json` modificados: reportá literalmente el fallo de `test_lockfile_guard` y dejá los lockfiles de `main` intactos.

## 4. Convención de commits

- Un commit = un tipo de cambio (`feat`, `fix`, `test`, `docs`, `refactor`, `build`).
- Nunca mezclar código de producción bajo `chore`.
- Toda opción que altere puntajes o selección del motor de picks va **OFF por defecto** con salida bit-idéntica cuando está apagada.

## 5. Presupuesto de overlay (R10) y bundle (T8)

- **Overlay `480×820` sin scroll:** las pantallas de draft, build, bienvenida y post-partida deben entrar en `480×820` con margen `>=24 px` sin scroll vertical (ver escenario `28c`/`28e` en `scripts/e2e_sandbox_chrome.mjs`).
- **Presupuesto de bundle y datos:** correr `npm run build && npm run check:bundle`. El checker falla si algún chunk JS o JSON de `src/data/` supera `docs/bundle-budget.json` +10%. Para actualizar el presupuesto tras un cambio justificado: `npx tsx scripts/check_bundle_budget.ts --init` (documentar el motivo en el commit).

## 6. Política universal de roles y exit codes honestos (Tanda 4)
- **Cualquier campeón puede jugar cualquier rol:** no agregar listas prohibidas arbitrarias por campeón ni parches individuales (p. ej. para Brand). Distinguir rol habitual, empíricamente viable, situacional y no demostrado (`classifyUniversalRoleEvidence`), usando intervalos de Wilson al 95%.
- **Exit codes honestos:** ningún script de test debe ocultar fallos conocidos devolviendo `EXIT=0` (ver `test_recommender_sanity.ts` y `test_pick_build_rune_consistency.ts`).

