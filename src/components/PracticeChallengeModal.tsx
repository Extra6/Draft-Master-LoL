import React, { useMemo, useRef, useState } from 'react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { X, Dumbbell } from 'lucide-react';
import type { Champion } from '../types';
import drafts from '../data/ladderDrafts.json';
import type { CompactDraft } from '../ladder/aggregate';
import { loadAttempts, recordAttempt, clearAttempts, summarize, type PracticeAttempt } from '../utils/practiceProgress';
import { buildChallenge, gradeChoice, scoreChoices, ROLES, type Challenge } from '../utils/practiceChallenge';

const DATA = (drafts as unknown as { drafts: CompactDraft[] }).drafts;
const ROLE_ES: Record<string, string> = { TOP: 'Top', JUNGLE: 'Jungla', MID: 'Mid', ADC: 'ADC', SUPPORT: 'Support' };

interface Props { isOpen: boolean; onClose: () => void; champions: Champion[] }

const PracticeChallengeModal: React.FC<Props> = ({ isOpen, onClose, champions }) => {
  const [seed, setSeed] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [attempts, setAttempts] = useState<PracticeAttempt[]>(() => loadAttempts());
  const stats = useMemo(() => summarize(attempts), [attempts]);
  const name = (id: string | null) => (id ? champions.find((c) => c.id === id)?.name ?? id : '—');

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  const challenge: Challenge | null = useMemo(() => {
    if (!DATA.length) return null;
    return buildChallenge(DATA[Math.floor(Math.random() * DATA.length)]);
  }, [seed]);
  const scored = useMemo(() => (challenge && picked ? scoreChoices(challenge, champions) : []), [challenge, picked, champions]);
  const grade = challenge && picked ? gradeChoice(challenge, picked, scored) : null;
  if (!isOpen) return null;

  const taken = new Set(challenge ? [...challenge.draft.bluePicks, ...challenge.draft.redPicks].map((s) => s.championId) : []);
  const options = champions.filter((c) => !taken.has(c.id) && c.name.toLowerCase().includes(q.toLowerCase())).slice(0, 24);
  const pick = (id: string) => {
    setPicked(id);
    if (!challenge) return;
    const sc = scoreChoices(challenge, champions); const g = gradeChoice(challenge, id, sc);
    setAttempts(recordAttempt({ t: Date.now(), rank: g.yourRank, total: g.total, matchedReal: g.matchedReal, realRank: g.realRank }));
  };
  const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
  const next = () => { setPicked(null); setQ(''); setSeed((s) => s + 1); };

  const Side = ({ title, color, slots }: { title: string; color: string; slots: { role: string | null; championId: string | null }[] }) => (
    <div className="flex-1 min-w-[180px]">
      <div className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${color}`}>{title}</div>
      {ROLES.map((r) => {
        const s = slots.find((x) => x.role === r);
        const hidden = !s?.championId;
        return (
          <div key={r} className={`flex justify-between px-3 py-2 mb-1 rounded-lg border ${hidden ? 'border-lo-gold/60 bg-lo-gold/10' : 'border-white/10 bg-white/[0.03]'}`}>
            <span className="text-[10px] uppercase tracking-widest text-lo-silver">{ROLE_ES[r]}</span>
            <span className="text-sm font-semibold">{hidden ? (picked ? name(picked) : '¿?') : name(s!.championId)}</span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/70 flex items-center justify-center p-4"
      data-testid="practice-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Modo práctica de draft real"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} tabIndex={-1} className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-lo-gold/30 bg-[#0a1220] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-lo-gold"><Dumbbell className="w-4 h-4" /> Modo práctica · draft real de Master+</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar"><X className="w-5 h-5 text-lo-silver" /></button>
        </div>
        {!challenge ? (
          <p className="text-sm text-lo-silver">Todavía no hay drafts de ladder cargados. Generalos con <code>npm run build:ladder</code> y subí <code>src/data/ladderDrafts.json</code>.</p>
        ) : (
          <>
            <p className="text-sm text-lo-beige/90 mb-4">
              Sos el equipo <b>{challenge.side === 'BLUE' ? 'azul' : 'rojo'}</b> y te falta elegir el <b>{ROLE_ES[challenge.role]}</b>. ¿Qué jugás?
            </p>
            {stats.attempts > 0 && (
              <div data-testid="practice-progress" className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-lo-silver">
                <span><b className="text-lo-beige">{stats.attempts}</b> retos</span>
                <span>Percentil medio del motor: <b className="text-lo-beige">{pct(stats.avgPercentile)}</b></span>
                <span>En el top 10: <b className="text-lo-beige">{pct(stats.top10Rate)}</b></span>
                <span>Coincidís con la partida real: <b className="text-lo-beige">{pct(stats.matchedRate)}</b></span>
                {stats.trend != null && <span>Tendencia (últimos 10): <b className={stats.trend >= 0 ? 'text-emerald-300' : 'text-amber-300'}>{stats.trend >= 0 ? '+' : ''}{Math.round(stats.trend * 100)} pts</b></span>}
                <button type="button" onClick={() => { clearAttempts(); setAttempts([]); }} className="ml-auto text-lo-silver/75 hover:text-lo-gold" data-testid="practice-reset">Reiniciar</button>
              </div>
            )}
            <div className="flex flex-wrap gap-4 mb-5">
              <Side title="Lado azul" color="text-sky-400" slots={challenge.draft.bluePicks} />
              <Side title="Lado rojo" color="text-rose-400" slots={challenge.draft.redPicks} />
            </div>
            {!grade ? (
              <>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar campeón…" className="w-full mb-3 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm" />
                <div className="flex flex-wrap gap-2">
                  {options.map((c) => (
                    <button key={c.id} onClick={() => pick(c.id)} data-testid={`practice-pick-${c.id}`} className="px-3 py-1.5 rounded-lg text-xs border border-white/10 hover:border-lo-gold/60 bg-white/[0.03]">{c.name}</button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-3 text-sm" data-testid="practice-result">
                <p>Elegiste <b>{name(picked)}</b>. En la partida real se jugó <b>{name(challenge.hiddenId)}</b>{grade.matchedReal ? ' — ¡coincidís!' : ''}.</p>
                <p>El motor ubica tu elección en el puesto <b>{grade.yourRank} de {grade.total}</b> (valor {grade.yourValue.toFixed(1)})
                  {grade.realRank ? <> y la jugada real en el puesto <b>{grade.realRank}</b> ({grade.realValue?.toFixed(1)})</> : null}.</p>
                <p>Mejores opciones según el motor: {grade.top.map((t) => `${name(t.id)} (${t.value.toFixed(1)})`).join(', ')}.</p>
                <p className="text-lo-silver">Ese equipo {grade.pickedIsWinner ? 'ganó' : 'perdió'} la partida real. El valor mide encaje de línea y composición, no garantiza el resultado.</p>
                <button onClick={next} className="settings-action" data-testid="practice-next">Otro reto</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
export default PracticeChallengeModal;
