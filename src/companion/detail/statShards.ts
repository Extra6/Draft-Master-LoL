/** Fragmentos de estadísticas (ids fijos de Riot): fila ofensiva/flex/defensiva con sus opciones, nombre e icono. */
export interface Shard { id: number; icon: string; name: string; desc: string }
const ic = (f: string) => `perk-images/StatMods/${f}.png`;
export const SHARDS: Record<number, Shard> = {
  5008: { id: 5008, icon: ic('StatModsAdaptiveForceIcon'), name: 'Fuerza adaptable', desc: 'Daño adaptable: te da AD o AP según cuál de las dos bonificaciones sea mayor.' },
  5005: { id: 5005, icon: ic('StatModsAttackSpeedIcon'), name: 'Velocidad de ataque', desc: 'Un poco de velocidad de ataque extra.' },
  5007: { id: 5007, icon: ic('StatModsCDRScalingIcon'), name: 'Aceleración de habilidad', desc: 'Un poco de aceleración de habilidad extra (recargas más cortas).' },
  5010: { id: 5010, icon: ic('StatModsMovementSpeedIcon'), name: 'Velocidad de movimiento', desc: 'Un poco de velocidad de movimiento extra.' },
  5001: { id: 5001, icon: ic('StatModsHealthScalingIcon'), name: 'Vida por nivel', desc: 'Vida extra que crece con tu nivel.' },
  5011: { id: 5011, icon: ic('StatModsHealthPlusIcon'), name: 'Vida', desc: 'Vida extra fija.' },
  5013: { id: 5013, icon: ic('StatModsTenacityIcon'), name: 'Tenacidad y resistencia a ralentizaciones', desc: 'Reduce la duración de los controles de masas y ralentizaciones.' },
  5002: { id: 5002, icon: ic('StatModsArmorIcon'), name: 'Armadura', desc: 'Armadura extra.' },
  5003: { id: 5003, icon: ic('StatModsMagicResIcon'), name: 'Resistencia mágica', desc: 'Resistencia mágica extra.' },
};
/** Opciones por fila, en el orden del juego. */
export const SHARD_ROWS: number[][] = [[5008, 5005, 5007], [5008, 5010, 5001], [5011, 5013, 5001]];
export const shardUrl = (id: number) => (SHARDS[id] ? `https://ddragon.leagueoflegends.com/cdn/img/${SHARDS[id].icon}` : null);
