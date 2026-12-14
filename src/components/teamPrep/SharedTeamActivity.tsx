/** Historial, comentarios y asistencia (RSVP) de un equipo compartido. */
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from '../../i18n';
import { teamsApi, type TeamActivityItem, type TeamComment, type TeamRsvp } from '../../services/teamsClient';
import type { CalendarEvent } from '../../teamPrep/types';

const btn = 'px-2 py-1 rounded border border-white/15 text-[11px] text-lo-silver hover:text-lo-gold hover:border-lo-gold/40';
const btnOn = 'px-2 py-1 rounded border border-lo-gold/60 bg-lo-gold/10 text-[11px] text-lo-gold';

type Tr = ReturnType<typeof useTranslation>['t'];
const rsvpLabel = (tr: Tr, s: 'YES' | 'NO' | 'MAYBE') => (s === 'YES' ? tr('team.shared.rsvp.YES') : s === 'NO' ? tr('team.shared.rsvp.NO') : tr('team.shared.rsvp.MAYBE'));
function describe(a: TeamActivityItem, tr: Tr): string {
  const d = a.detail as Record<string, unknown>;
  switch (a.kind) {
    case 'TEAM_CREATED': return tr('team.shared.act.created', { n: a.by });
    case 'MEMBER_JOINED': return tr('team.shared.act.joined', { n: a.by });
    case 'MEMBER_LEFT': return tr('team.shared.act.left', { n: a.by });
    case 'MEMBER_REMOVED': return tr('team.shared.act.removed', { n: a.by, t: String(d.target ?? '?') });
    case 'INVITE_SENT': return tr('team.shared.act.invited', { n: a.by, t: String(d.target ?? '') });
    case 'ROLE_CHANGED': return tr('team.shared.act.role', { n: a.by, t: String(d.target ?? '?'), r: String(d.to ?? '') });
    case 'POOL_UPDATED': return tr('team.shared.act.pool', { n: a.by });
    case 'DATA_UPDATED': {
      const parts: string[] = [];
      if (d.roster) parts.push(tr('team.shared.act.roster'));
      if (d.notes) parts.push(tr('team.shared.act.notes'));
      for (const k of ['series', 'matches', 'calendar']) {
        const c = Number(d[`${k}Added`] ?? 0) + Number(d[`${k}Changed`] ?? 0) + Number(d[`${k}Removed`] ?? 0);
        if (c) parts.push(k === 'series' ? tr('team.shared.act.series', { c }) : k === 'matches' ? tr('team.shared.act.matches', { c }) : tr('team.shared.act.calendar', { c }));
      }
      return tr('team.shared.act.edited', { n: a.by, p: parts.join(', ') || '…' });
    }
    default: return `${a.by}: ${a.kind}`;
  }
}

export default function SharedTeamActivity({ sharedId, events }: { sharedId: string; events: CalendarEvent[] }) {
  const { t: tr } = useTranslation();
  const [acts, setActs] = useState<TeamActivityItem[]>([]);
  const [comments, setComments] = useState<TeamComment[]>([]);
  const [rsvps, setRsvps] = useState<TeamRsvp[]>([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const [a, c, r] = await Promise.all([teamsApi.activity(sharedId), teamsApi.comments(sharedId), teamsApi.rsvps(sharedId)]);
      setActs(a.items); setComments(c.items.filter((x) => x.scope === 'TEAM')); setRsvps(r.items); setErr('');
    } catch (e) { setErr((e as Error).message); }
  }, [sharedId]);
  useEffect(() => { void load(); const id = setInterval(() => void load(), 20_000); return () => clearInterval(id); }, [load]);

  const send = async () => { const b = text.trim(); if (!b) return; try { await teamsApi.addComment(sharedId, b); setText(''); await load(); } catch (e) { setErr((e as Error).message); } };
  const vote = async (eventId: string, status: 'YES' | 'NO' | 'MAYBE' | null) => { try { await teamsApi.setRsvp(sharedId, eventId, status); await load(); } catch (e) { setErr((e as Error).message); } };
  const upcoming = [...events].filter((e) => e.date >= new Date().toISOString().slice(0, 10)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const fmt = (t: number) => new Date(t).toLocaleString();

  return (
    <div className="space-y-3" data-testid="shared-activity">
      {err && <p className="text-xs text-red-300">{err}</p>}
      <div>
        <h4 className="text-[11px] font-semibold text-lo-beige mb-1">{tr('team.shared.rsvpHeading')}</h4>
        {upcoming.length === 0 ? <p className="text-xs text-lo-silver">{tr('team.shared.rsvpNone')}</p> : (
          <ul className="space-y-1">
            {upcoming.map((ev) => {
              const mine = rsvps.find((r) => r.eventId === ev.id && r.mine)?.status ?? null;
              const all = rsvps.filter((r) => r.eventId === ev.id);
              return (
                <li key={ev.id} className="text-xs p-1.5 rounded border border-white/10 bg-black/20 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lo-beige">{ev.date}{ev.time ? ` ${ev.time}` : ''} · {ev.title}</span>
                    <span className="flex gap-1">
                      {(['YES', 'MAYBE', 'NO'] as const).map((s) => (
                        <button key={s} type="button" className={mine === s ? btnOn : btn} onClick={() => void vote(ev.id, mine === s ? null : s)}>{rsvpLabel(tr, s)}</button>
                      ))}
                    </span>
                  </div>
                  {all.length > 0 && <p className="text-[11px] text-lo-silver">{all.map((r) => `${r.by}: ${rsvpLabel(tr, r.status)}`).join(' · ')}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div>
        <h4 className="text-[11px] font-semibold text-lo-beige mb-1">{tr('team.shared.commentsHeading')}</h4>
        <div className="flex gap-2 mb-1">
          <input aria-label={tr('team.shared.commentPlaceholder')} placeholder={tr('team.shared.commentPlaceholder')} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void send(); }} className="flex-1 px-2 py-1 rounded bg-black/40 border border-white/15 text-xs text-lo-beige" />
          <button type="button" className={btn} disabled={!text.trim()} onClick={() => void send()}>{tr('team.shared.commentSend')}</button>
        </div>
        <ul className="space-y-1 max-h-40 overflow-y-auto">
          {comments.map((c) => (
            <li key={c.id} className="text-xs flex justify-between gap-2 p-1.5 rounded border border-white/10 bg-black/20">
              <span><b className="text-lo-gold">{c.by}</b> <span className="text-lo-silver">{fmt(c.at)}</span><br /><span className="text-lo-beige">{c.body}</span></span>
              {c.canDelete && <button type="button" className={btn} onClick={() => void teamsApi.deleteComment(sharedId, c.id).then(load)}>×</button>}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h4 className="text-[11px] font-semibold text-lo-beige mb-1">{tr('team.shared.activityHeading')}</h4>
        <ul className="space-y-0.5 max-h-40 overflow-y-auto" data-testid="shared-activity-list">
          {acts.map((a) => <li key={a.id} className="text-[11px] text-lo-silver"><span className="text-lo-silver/60">{fmt(a.at)}</span> · {describe(a, tr)}</li>)}
        </ul>
      </div>
    </div>
  );
}
