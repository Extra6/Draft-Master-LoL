/**
 * Compartir un draft: enlace (estado compacto en el hash de la URL, sin servidor) e imagen PNG (canvas, sin dependencias).
 * Solo viajan campeones, roles y bans; nada personal.
 */
import type { DraftState, DraftSlot, Role } from '../types';
import { DRAFT_ORDER } from '../types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
interface Compact { v: 1; b: (string | null)[]; r: (string | null)[]; bb: string[]; rb: string[]; t: number; s: 'BLUE' | 'RED' }

const b64 = {
  enc: (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))),
};

export function encodeDraft(d: DraftState): string {
  const c: Compact = {
    v: 1,
    b: ROLES.map((role) => d.bluePicks.find((p) => p.role === role)?.championId ?? null),
    r: ROLES.map((role) => d.redPicks.find((p) => p.role === role)?.championId ?? null),
    bb: d.blueBans.filter(Boolean), rb: d.redBans.filter(Boolean), t: d.turnIndex, s: d.playerSide,
  };
  return b64.enc(JSON.stringify(c));
}

/** Devuelve un DraftState válido o null si el texto es inválido/manipulado. `known` = ids de campeones existentes. */
export function decodeDraft(text: string, known: Set<string>): DraftState | null {
  try {
    const c = JSON.parse(b64.dec(text)) as Compact;
    if (c?.v !== 1 || c.b?.length !== 5 || c.r?.length !== 5) return null;
    const ok = (id: unknown): id is string | null => id === null || (typeof id === 'string' && known.has(id.toLowerCase()));
    const ids = [...c.b, ...c.r, ...(c.bb ?? []), ...(c.rb ?? [])];
    if (!ids.every(ok)) return null;
    const filled = ids.filter(Boolean) as string[];
    if (new Set(filled.map((x) => x.toLowerCase())).size !== filled.length) return null; // sin repetidos
    const slots = (arr: (string | null)[]): DraftSlot[] => ROLES.map((role, i) => ({ championId: arr[i], role, isAssigned: Boolean(arr[i]) }));
    const turnIndex = Math.max(0, Math.min(DRAFT_ORDER.length, Number.isInteger(c.t) ? c.t : 0));
    return { bluePicks: slots(c.b), redPicks: slots(c.r), blueBans: c.bb ?? [], redBans: c.rb ?? [], turnIndex, playerSide: c.s === 'RED' ? 'RED' : 'BLUE' };
  } catch { return null; }
}

export const shareUrl = (d: DraftState, base = location.origin + location.pathname) => `${base}#d=${encodeDraft(d)}`;

/** Resumen en texto plano (para pegar en Discord/WhatsApp). */
export function draftSummaryText(d: DraftState, name: (id: string) => string): string {
  const side = (picks: DraftSlot[]) => ROLES.map((r) => `${r}: ${picks.find((p) => p.role === r)?.championId ? name(picks.find((p) => p.role === r)!.championId!) : '—'}`).join(' · ');
  const bans = (b: string[]) => (b.length ? b.map(name).join(', ') : '—');
  return `Azul — ${side(d.bluePicks)}\nBans azul: ${bans(d.blueBans)}\nRojo — ${side(d.redPicks)}\nBans rojo: ${bans(d.redBans)}`;
}

/** PNG del draft dibujado con canvas (nombres, sin imágenes remotas → sin problemas de CORS). */
export async function renderDraftPng(d: DraftState, name: (id: string) => string): Promise<Blob | null> {
  const W = 1200, H = 640;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); if (!g) return null;
  g.fillStyle = '#060c14'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c8aa6e'; g.font = '600 28px Georgia, serif'; g.fillText('Draftmaster LoL', 40, 56);
  g.fillStyle = '#7d8a99'; g.font = '14px sans-serif'; g.fillText(new Date().toLocaleDateString('es-AR'), W - 130, 52);
  const col = (x: number, title: string, color: string, picks: DraftSlot[], bans: string[]) => {
    g.fillStyle = color; g.font = '700 18px sans-serif'; g.fillText(title, x, 110);
    ROLES.forEach((role, i) => {
      const y = 140 + i * 78;
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x, y, 520, 64);
      g.fillStyle = color; g.fillRect(x, y, 4, 64);
      g.fillStyle = '#7d8a99'; g.font = '700 12px sans-serif'; g.fillText(role, x + 18, y + 24);
      const id = picks.find((p) => p.role === role)?.championId;
      g.fillStyle = id ? '#f0e6d2' : '#4a5563'; g.font = '600 24px sans-serif'; g.fillText(id ? name(id) : '—', x + 18, y + 52);
    });
    g.fillStyle = '#7d8a99'; g.font = '13px sans-serif';
    g.fillText('Bans: ' + (bans.length ? bans.map(name).join(', ') : '—'), x, 560);
  };
  col(40, 'LADO AZUL', '#4aa8ff', d.bluePicks, d.blueBans);
  col(640, 'LADO ROJO', '#ff5a6e', d.redPicks, d.redBans);
  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}
