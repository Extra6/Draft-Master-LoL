import React, { useMemo, useState } from 'react';
import { DraftState, Side } from '../types';
import { scanBoardInteractions, type CausalInteraction } from '../engines/interactions';

const TIER_LABEL: Record<number, string> = {
  1: 'Confirmada', 2: 'Condicional ejecutable', 3: 'Situacional', 4: 'Hipótesis (faltan datos)', 5: 'Inexistente',
};
const TIER_STYLE: Record<number, string> = {
  1: 'text-emerald-300 border-emerald-500/30', 2: 'text-sky-300 border-sky-500/30', 3: 'text-amber-300 border-amber-500/30',
  4: 'text-lo-silver border-white/15', 5: 'text-lo-silver border-white/10',
};

interface Props { draft: DraftState; perspective: Side | 'BOTH' }

/** Interacciones relevantes del tablero: pocas, ordenadas por peso causal; el detalle se abre a demanda. */
export default function InteractionsPanel({ draft, perspective }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const scan = useMemo(() => {
    const ids = (picks: DraftState['bluePicks']) => picks.filter(p => p.championId).map(p => p.championId as string);
    const blue = ids(draft.bluePicks), red = ids(draft.redPicks);
    if (perspective === 'BOTH') {
      // Vista de Sandbox sin espacio activo: interacciones de ambos equipos, sin sesgo de perspectiva
      const a = scanBoardInteractions(blue, red, { max: 8 }), b = scanBoardInteractions(red, blue, { max: 8 });
      const seen = new Set<string>();
      const relevant = [...a.relevant, ...b.relevant].filter(i => (seen.has(i.id) ? false : (seen.add(i.id), true))).sort((x, y) => y.weight - x.weight || x.id.localeCompare(y.id)).slice(0, 5);
      return { ...a, relevant };
    }
    const mine = perspective === 'BLUE' ? blue : red;
    const theirs = perspective === 'BLUE' ? red : blue;
    return scanBoardInteractions(mine, theirs, { max: 4 });
  }, [draft.bluePicks, draft.redPicks, perspective]);

  if (!scan.relevant.length) return null;
  const rows: CausalInteraction[] = scan.relevant;
  return (
    <div className="rounded-xl border border-white/10 bg-black/25 p-3 space-y-2" id="interactions-panel">
      <div className="text-[10px] font-bold uppercase tracking-wider text-lo-gold">Interacciones relevantes</div>
      {rows.map(i => {
        const hasPendingVerif = i.sources.some(s => s.validation === 'NO_VERIFICADO' && s.source !== 'ENRIQUECIMIENTO_MANUAL');
        const hasManualUnverif = i.sources.some(s => s.validation === 'NO_VERIFICADO' && s.source === 'ENRIQUECIMIENTO_MANUAL');
        return (
          <div key={i.id} className="text-[11px] text-white/90">
            <button type="button" onClick={() => setOpen(open === i.id ? null : i.id)} className="text-left w-full cursor-pointer">
              <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border mr-2 ${TIER_STYLE[i.tier]}`}>{TIER_LABEL[i.tier]}</span>
              {(hasPendingVerif || hasManualUnverif) && (
                <span className="text-[8.5px] font-mono px-1 py-0.5 rounded border border-amber-500/30 text-amber-300/90 mr-2">
                  {hasPendingVerif ? 'Pendiente DD' : 'No verificado'}
                </span>
              )}
              {i.relation === 'ENEMY' ? 'Vs rival · ' : ''}{i.headline}
            </button>
            {open === i.id && (
              <div className="mt-1 ml-1 pl-3 border-l border-white/10 space-y-1 text-[10.5px] text-lo-silver">
                <p>{i.chain.join(' → ')}</p>
                {i.preconditions.length > 0 && <p><b>Requiere:</b> {i.preconditions.join('; ')}</p>}
                {i.window && <p><b>Ventana:</b> {i.window}</p>}
                {i.executability && <p><b>Trayectoria:</b> {i.executability.trajectory}. <b>Inmunidad:</b> {i.executability.immunity}. <b>Evitable:</b> {i.executability.avoidability}.</p>}
                {i.responses.length > 0 && <p><b>Respuestas:</b> {i.responses.join('; ')}</p>}
                {i.limitations.length > 0 && <p className="text-amber-300/85"><b>Limitaciones:</b> {i.limitations.join('; ')}</p>}
                <p className="text-[9px] font-mono text-lo-silver/70">Capa: {i.layer === 'MECANICA_CONFIRMADA' ? 'mecánica confirmada' : 'inferencia mecánica'}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
