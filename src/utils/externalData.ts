/**
 * Lectura segura de datos EXTERNOS (Riot Match-V5, timeline, gameflow/LCU). Política única de los límites de la aplicación:
 *  - Solo se aceptan conversiones inequívocas: un número finito, o un texto que sea ÍNTEGRAMENTE un número decimal ("12", "-3.5").
 *    "12abc", "", " ", "1e999", true, [], {} o null NO se convierten (devuelven undefined): nunca se produce un dato válido distinto del recibido.
 *  - Un valor incompatible se trata como CAMPO AUSENTE; quien lo consume decide: opcional ⇒ fallback explícito; obligatorio ⇒ rechazar el objeto.
 *  - Booleanos: solo `true`/`false` (no "false", 0, 1 ni objetos). Texto: solo `string`.
 *  - Los arreglos/objetos inesperados degradan a vacío; los elementos que no son objetos se descartan sin afectar a los demás.
 */
export type Rec = Record<string, unknown>;
const DECIMAL = /^[+-]?\d+(\.\d+)?$/;

export function asNum(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string') { const s = v.trim(); if (!DECIMAL.test(s)) return undefined; const n = Number(s); return Number.isFinite(n) ? n : undefined; }
  return undefined;
}
/** Contador no negativo (kills, oro, daño…): negativo = valor fuera de rango = ausente. */
export function asCount(v: unknown): number | undefined { const n = asNum(v); return n !== undefined && n >= 0 ? n : undefined; }
export const asStr = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
export const asBool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
export const asTeamId = (v: unknown): 100 | 200 | undefined => { const n = asNum(v); return n === 100 || n === 200 ? n : undefined; };
export const isRec = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
export const asRec = (v: unknown): Rec => (isRec(v) ? v : {});
/** Arreglo de objetos; lo que no sea arreglo → []; elementos no-objeto → se omiten (sin reindexar: usar `asArr` si importa la posición). */
export const asRecs = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter(isRec) : []);
export const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/**
 * Lector de contadores con contrato explícito. Distingue tres casos que NO deben confundirse:
 *  - ausente (`undefined`/`null`): la fuente no informa el campo ⇒ 0 por contrato (Riot/LCU omiten contadores en cero en algunos endpoints);
 *  - valor legítimo (incluido 0);
 *  - presente pero inválido (texto no numérico, negativo, objeto…): se registra en `bad` y quien lo use rechaza el objeto, en vez de
 *    mostrar un 0 que no vino de la fuente.
 */
export function countReader() {
  const bad: string[] = [];
  const cnt = (v: unknown, label: string): number => {
    if (v === undefined || v === null) return 0;
    const n = asCount(v);
    if (n === undefined) { bad.push(label); return 0; }
    return n;
  };
  return { bad, cnt };
}
