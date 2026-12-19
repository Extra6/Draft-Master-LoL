import { useEffect, useMemo, useState } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import { getAllChampions } from '../services/lolService';
import type { Champion } from '../types';
import type { HistoryEntry } from './historyStore';
import { buildQuestion, gradeAnswer, practiceCandidates, type PracticeQuestion } from './practiceDraft';

/** Modo práctica: con partidas tuyas ya jugadas, elegís el último pick y se compara con el motor y con lo que hiciste. */
export default function PracticePanel({ entries }: { entries: HistoryEntry[] }) {
  const { t } = useTranslation();
  const [champs, setChamps] = useState<Champion[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [score, setScore] = useState({ asked: 0, top3: 0, best: 0 });
  useEffect(() => { let on = true; getAllChampions().then((c) => { if (on) setChamps(c); }).catch(() => { if (on) setChamps([]); }); return () => { on = false; }; }, []);

  const candidates = useMemo(() => practiceCandidates(entries), [entries]);
  const questions = useMemo(() => {
    if (!champs?.length) return [] as PracticeQuestion[];
    const out: PracticeQuestion[] = [];
    for (const e of candidates) { const q = buildQuestion(e, champs); if (q) out.push(q); if (out.length >= 30) break; }
    return out;
  }, [candidates, champs]);
  const byId = useMemo(() => new Map((champs ?? []).map((c) => [c.id, c])), [champs]);
  const name = (id: string) => byId.get(id)?.name ?? id;
  const icon = (id: string, size = 32) => { const c = byId.get(id); return c ? <img src={c.image} alt="" width={size} height={size} className="rounded border border-white/20" draggable={false} /> : <span className="inline-block rounded bg-white/10" style={{ width: size, height: size }} />; };

  if (!champs) return <div className="text-xs text-lo-silver" data-testid="practice-loading">{t('practice.loading')}</div>;
  if (questions.length === 0) return <div className="text-xs text-lo-silver space-y-1" data-testid="practice-empty"><div className="font-bold text-lo-gold">{t('practice.title')}</div><div>{t('practice.empty')}</div></div>;

  const q = questions[idx % questions.length];
  const res = chosen ? gradeAnswer(q, chosen) : null;
  const answer = (id: string) => {
    if (chosen) return;
    const r = gradeAnswer(q, id); setChosen(id);
    setScore((s) => ({ asked: s.asked + 1, top3: s.top3 + (r.verdict !== 'BELOW' ? 1 : 0), best: s.best + (r.verdict === 'BEST' ? 1 : 0) }));
  };
  const next = () => { setChosen(null); setIdx((i) => i + 1); };

  return (
    <div className="space-y-3 text-xs" data-testid="practice-panel">
      <div className="flex items-center justify-between">
        <div className="font-bold text-lo-gold uppercase">{t('practice.title')}</div>
        <div className="text-lo-silver/80" data-testid="practice-score">{t('practice.score', { a: score.asked, t: score.top3, b: score.best })}</div>
      </div>
      <div className="text-lo-silver">{t('practice.intro', { role: q.myRole, date: new Date(q.ts).toLocaleDateString() })}</div>
      <div className="grid grid-cols-2 gap-3">
        {([['practice.yourTeam', q.allies], ['practice.enemyTeam', q.enemies]] as const).map(([label, list]) => (
          <div key={label} className="rounded border border-white/10 bg-black/30 p-2">
            <div className="text-[10px] uppercase text-lo-silver/70 mb-1">{t(label as TranslationKey)}</div>
            <div className="flex flex-wrap gap-1.5">{list.map((p, i) => <span key={i} title={`${p.role ?? ''} ${name(p.championId)}`} className="inline-flex flex-col items-center text-[9px] text-lo-silver/80">{icon(p.championId, 30)}{p.role ?? '?'}</span>)}
              {label === 'practice.yourTeam' && <span className="inline-flex flex-col items-center text-[9px] text-lo-gold"><span className="inline-flex items-center justify-center w-[30px] h-[30px] rounded border border-lo-gold/60 font-bold">?</span>{q.myRole}</span>}</div>
          </div>
        ))}
      </div>
      <div className="text-lo-silver">{t('practice.ask')}</div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {q.options.map((o) => {
          const isChosen = chosen === o.championId; const isTop = res && o.championId === res.best.championId; const isActual = res && o.championId === q.actualPick;
          return (
            <button key={o.championId} type="button" data-testid={`practice-opt-${o.championId}`} disabled={!!chosen} onClick={() => answer(o.championId)}
              className={`rounded border p-2 flex flex-col items-center gap-1 ${isChosen ? 'border-lo-gold bg-lo-gold/10' : 'border-white/15 hover:border-lo-gold/60'} ${isTop ? 'ring-1 ring-emerald-400/70' : ''}`}>
              {icon(o.championId, 40)}<span className="font-bold text-lo-silver">{name(o.championId)}</span>
              {res && <span className="text-[10px] text-lo-silver/80">{o.engineRank ? t('practice.rank', { n: o.engineRank }) : t('practice.unranked')}{o.score !== null ? ` · ${o.score}` : ''}{isActual ? ` · ${t('practice.yourPick')}` : ''}</span>}
            </button>
          );
        })}
      </div>
      {res && (
        <div data-testid="practice-result" className="rounded border border-white/15 bg-black/30 p-2 space-y-1">
          <div className={`font-bold ${res.verdict === 'BELOW' ? 'text-amber-300' : 'text-emerald-300'}`}>{t(`practice.verdict.${res.verdict}` as TranslationKey)}</div>
          <div className="text-lo-silver">{t('practice.engineSays', { c: name(res.best.championId), s: res.best.score ?? '-' })}</div>
          <div className="text-lo-silver">{t(q.won ? 'practice.actualWon' : 'practice.actualLost', { c: name(q.actualPick) })}</div>
          <div className="text-[10px] text-lo-silver/60">{t('practice.note')}</div>
          <button type="button" data-testid="practice-next" onClick={next} className="mt-1 px-2 py-1 rounded border border-lo-gold/50 text-lo-gold text-[11px]">{t('practice.next')}</button>
        </div>
      )}
    </div>
  );
}
