import { useMemo } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Role } from '../types';
import { buildMatchupCoach, type CoachLine, type Provenance } from './matchupCoach';

const PROV_STYLE: Record<Provenance, string> = { DATA: 'text-emerald-300', READING: 'text-lo-silver', MECHANIC: 'text-sky-300' };
const PROV_KEY: Record<Provenance, TranslationKey> = { DATA: 'coach.prov.DATA', READING: 'coach.prov.READING', MECHANIC: 'coach.prov.MECHANIC' };
const PHASE_KEY = { EARLY: 'coach.phase.EARLY', MID: 'coach.phase.MID', LATE: 'coach.phase.LATE' } as const;
const EDGE_KEY = { YOU: 'coach.edge.YOU', ENEMY: 'coach.edge.ENEMY', EVEN: 'coach.edge.EVEN' } as const;
const EDGE_STYLE = { YOU: 'text-emerald-300', ENEMY: 'text-amber-300', EVEN: 'text-lo-silver' } as const;

export default function MatchupCoachCard({ role, you, enemy, allyPartner, enemyPartner, compact = false }: {
  role: Role; you: string; enemy: string; allyPartner?: string; enemyPartner?: string; compact?: boolean;
}) {
  const { t } = useTranslation();
  const report = useMemo(() => buildMatchupCoach(role, you, enemy, { allyPartner, enemyPartner }), [role, you, enemy, allyPartner, enemyPartner]);
  const Line = ({ title, line }: { title: string; line: CoachLine }) => (
    <div className="text-[11px] leading-snug">
      <span className="text-lo-gold font-bold">{title}: </span>
      <span className="text-lo-beige/90">{line.text}</span>
      <span className={`ml-1 text-[9px] uppercase ${PROV_STYLE[line.provenance]}`}>[{t(PROV_KEY[line.provenance])}]</span>
    </div>
  );
  return (
    <div data-testid="matchup-coach" className="rounded-xl border border-lo-gold/25 bg-black/30 p-3 space-y-2">
      <div className="text-[10px] font-mono uppercase text-lo-gold font-bold">{t('coach.title')} · {you} vs {enemy}</div>
      <div className="flex flex-wrap gap-2" data-testid="coach-windows">
        {report.windows.map((w) => (
          <div key={w.phase} className="px-2 py-1 rounded border border-white/10 text-[10px]">
            <span className="text-lo-silver">{t(PHASE_KEY[w.phase])}: </span>
            <span className={`font-bold ${EDGE_STYLE[w.edge]}`}>{t(EDGE_KEY[w.edge])}</span>
          </div>
        ))}
      </div>
      <Line title={t('coach.trades')} line={report.trades} />
      <Line title={t('coach.allIn')} line={report.allIn} />
      <Line title={t('coach.waves')} line={report.waves} />
      <Line title={t('coach.tempo')} line={report.tempo} />
      {!compact && (
        <>
          <div>
            <div className="text-[10px] uppercase text-lo-silver/80">{t('coach.intervention')}</div>
            {report.intervention.map((l, i) => <div key={i} className="text-[11px] text-lo-beige/85">• {l.text}</div>)}
          </div>
          {(report.mechanics.length > 0 || report.risks.length > 0) && (
            <div>
              <div className="text-[10px] uppercase text-lo-silver/80">{t('coach.mechanics')}</div>
              {[...report.mechanics, ...report.risks].map((l, i) => (
                <div key={i} className="text-[11px] text-lo-beige/85">• {l.text} <span className={`text-[9px] uppercase ${PROV_STYLE[l.provenance]}`}>[{t(PROV_KEY[l.provenance])}]</span></div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
