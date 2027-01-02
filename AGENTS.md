# Reglas para asistentes de IA y colaboradores (Gemini, Claude, etc.)

- **No modificar `package-lock.json` ni `desktop/package-lock.json`** salvo que cambies dependencias a propósito. Revertirlos reintroduce vulnerabilidades (protobufjs) y rompe el build de escritorio. `npm test` incluye una guarda (`scripts/test_lockfile_guard.ts`) que falla si no coinciden con `package.json`.
- No commitear secretos (`.env`, `RIOT_API_KEY`, claves de Neon). Las claves solo viven en variables de entorno.
- La app de escritorio (Electron: `desktop/` + overlay en `src/companion/`) es la prioridad; no trabajar en modo móvil ni PWA.
- Validar antes de subir: `npx tsc --noEmit`, `npm test`, y `npm run build && npm run test:e2e` si tocás UI.

## Regla obligatoria para toda milestone que modifique el motor

Aplica a cualquier cambio en `src/engines/`, puntajes, pesos, migraciones a `CanonicalChampionIR` / `DraftBoardIR` y refactors del motor (M6 en adelante).

1. **Antes de tocar código:** anotar el commit de referencia (`git rev-parse HEAD`) y correr `engine-compare` para registrar las métricas baseline (accuracy, Brier Score, log loss).
2. **Después de la milestone:** volver a correr `engine-compare` contra ese commit y comparar accuracy, Brier Score y log loss.
3. **Sin regresiones injustificadas.** Dos tipos de cambio, con tolerancias distintas:
   - *Refactor / migración* (no debería cambiar el comportamiento): las métricas deben quedar dentro de la tolerancia (accuracy y Brier dentro del intervalo de confianza de `engine-compare`; ninguna caída significativa).
   - *Cambio estratégico* (busca modificar resultados): debe demostrar mejora, o justificar por escrito una corrección necesaria aunque alguna métrica secundaria cambie.
4. **Golden tests:** auditar cada diferencia individualmente. Nunca regenerar el golden de forma indiscriminada; si se regenera, explicar en el commit qué casos cambiaron y por qué.
5. **Trazabilidad:** guardar el resultado de cada comparación en `docs/engine-milestones.md` (fecha, milestone, commit base, commit nuevo, métricas antes/después, veredicto) para saber cuándo y por qué cambió el comportamiento.
6. **Una mejora cuenta como predictiva solo si se reproduce en datos reservados o validación temporal.** Si no, no se presenta como mejora demostrada.
7. **Lockfiles:** no tocar `package-lock.json` ni `desktop/package-lock.json`, ni indirectamente (`npm update`, `npm install` sin necesidad). No mostrar su contenido.
8. **Correcciones sin mejora de métricas:** si una milestone no mejora las métricas pero resuelve un bug mecánico o arquitectónico necesario, documentar la justificación y no atribuirle mejora predictiva. Esto no habilita justificar a posteriori cualquier regresión.

**Puntos de decisión:** después de M6 y después de M8, evaluar si la migración aporta algo medible o verificable (consistencia, bugs eliminados). Si tras varias migraciones no hay beneficio medible ni funcional, detener la migración y volver a la investigación de señales. El objetivo no es completar milestones: es que DraftMaster decida mejor el draft, explique bien por qué y sea útil durante la partida.

## Mantenimiento de dependencias
- Dependabot revisa npm (raíz y `desktop/`) y las GitHub Actions cada dos semanas (días 1 y 15, `.github/dependabot.yml`), agrupando los PRs. Revisar y mergear esos PRs.
- Dependabot no actualiza `node-version` de los workflows ni `engines`: al salir una versión LTS nueva de Node, cambiar `node-version` en `.github/workflows/*.yml` y `engines.node` en `package.json` (y su copia en `package-lock.json`), probando con CI antes.
