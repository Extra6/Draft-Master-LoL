/** Enlaces a op.gg (solo navegación; no se consulta ni se importa nada automáticamente). */
const REGION_SLUG: Record<string, string> = {
  LA2: 'las', LA1: 'lan', NA1: 'na', BR1: 'br', EUW1: 'euw', EUN1: 'eune', KR: 'kr', JP1: 'jp', TR1: 'tr', RU: 'ru',
  OC1: 'oce', ME1: 'me', SG2: 'sg', TW2: 'tw', VN2: 'vn', PH2: 'ph', TH2: 'th',
};

export function opggRegionSlug(region: string): string | null {
  return REGION_SLUG[String(region || '').toUpperCase()] || null;
}

export function opggProfileUrl(region: string, gameName: string, tagLine: string): string | null {
  const slug = opggRegionSlug(region);
  if (!slug || !gameName.trim() || !tagLine.trim()) return null;
  return `https://op.gg/es/lol/summoners/${slug}/${encodeURIComponent(gameName.trim())}-${encodeURIComponent(tagLine.trim())}`;
}

export function opggMultisearchUrl(region: string, riotIds: Array<{ gameName: string; tagLine: string }>): string | null {
  const slug = opggRegionSlug(region);
  const list = riotIds.filter((r) => r.gameName.trim() && r.tagLine.trim());
  if (!slug || !list.length) return null;
  return `https://op.gg/es/lol/multisearch/${slug}?summoners=${list
    .map((r) => encodeURIComponent(`${r.gameName.trim()}#${r.tagLine.trim()}`))
    .join('%2C%2C')}`;
}
