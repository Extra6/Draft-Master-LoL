/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Calendar (ligero y práctico):
 *  - Scrims, entrenamientos y partidos oficiales vinculados a rivales o series de Draft Prep
 */

import React, { useState } from 'react';
import { Calendar as CalendarIcon, Plus, Trash2 } from 'lucide-react';
import { createId } from '../../teamPrep/storage';
import { useTranslation } from '../../i18n';
import {
  CalendarEvent,
  CalendarEventType,
  TeamPrepWorkspaceState,
} from '../../teamPrep/types';

interface CalendarViewProps {
  workspace: TeamPrepWorkspaceState;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
  onOpenSeriesPrep: (seriesId: string) => void;
}

export default function CalendarView({
  workspace,
  onUpdateWorkspace,
  onOpenSeriesPrep,
}: CalendarViewProps) {
  const { t: tr } = useTranslation();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<CalendarEventType>('Scrim');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('19:00');
  const [opponentTeamId, setOpponentTeamId] = useState('');
  const [seriesPrepId, setSeriesPrepId] = useState('');
  const [notes, setNotes] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !opponentTeamId) return;
    const opp = workspace.teams.find((t) => t.id === opponentTeamId);
    const ev: CalendarEvent = {
      id: createId('cal'),
      title: title.trim() || tr('teamPrep.calendar.defaultTitle', { type, rival: opp?.name || tr('teamPrep.calendar.rivalFallback') }),
      type,
      date,
      time: time || undefined,
      opponentTeamId: opponentTeamId || null,
      seriesPrepId: seriesPrepId || null,
      notes: notes.trim() || undefined,
    };
    onUpdateWorkspace((prev) => ({
      ...prev,
      calendar: [...prev.calendar, ev].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    setTitle('');
    setNotes('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleAdd}
        className="lg:col-span-4 p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3 text-xs h-fit"
      >
        <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" />
          {tr('teamPrep.calendar.scheduleHeading')}
        </h3>
        <input
          type="text"
          aria-label={tr('teamPrep.calendar.titlePlaceholder')} placeholder={tr('teamPrep.calendar.titlePlaceholder')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
        />
        <div className="grid grid-cols-3 gap-2">
          <select aria-label={tr('teamPrep.a11y.eventType')}
            value={type}
            onChange={(e) => setType(e.target.value as CalendarEventType)}
            className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
          >
            <option value="Scrim">Scrim</option>
            <option value="Practice">Practice</option>
            <option value="Official">Official</option>
          </select>
          <input aria-label={tr('teamPrep.a11y.date')}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
          />
          <input aria-label={tr('teamPrep.a11y.time')}
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
          />
        </div>
        <select aria-label={tr('teamPrep.calendar.optionalRival')}
          value={opponentTeamId}
          onChange={(e) => setOpponentTeamId(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
        >
          <option value="">{tr('teamPrep.calendar.optionalRival')}</option>
          {workspace.teams
            .filter((t) => t.sideType === 'RIVAL')
            .map((t) => (
              <option key={t.id} value={t.id}>
                [{t.tag}] {t.name}
              </option>
            ))}
        </select>
        <select aria-label={tr('teamPrep.calendar.linkSeries')}
          value={seriesPrepId}
          onChange={(e) => setSeriesPrepId(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
        >
          <option value="">{tr('teamPrep.calendar.linkSeries')}</option>
          {workspace.series.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <textarea
          rows={2}
          placeholder={tr('teamPrep.calendar.notesPlaceholder')}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
        />
        <button
          type="submit"
          className="w-full py-2 rounded bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-[11px] hover:bg-white transition-colors cursor-pointer"
        >
          {tr('teamPrep.calendar.save')}
        </button>
      </form>

      <div className="lg:col-span-8 p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5" />
            {tr('teamPrep.calendar.agenda')}
          </h3>
          <span className="text-[11px] font-mono text-lo-silver tabular-nums">
            {tr('teamPrep.calendar.eventsCount', { n: workspace.calendar.length })}
          </span>
        </div>

        {workspace.calendar.length === 0 ? (
          <div className="py-10 text-center text-xs text-lo-silver">
            {tr('teamPrep.calendar.empty')}
          </div>
        ) : (
          <div className="space-y-2">
            {workspace.calendar.map((ev) => {
              const opp = workspace.teams.find((t) => t.id === ev.opponentTeamId);
              return (
                <div
                  key={ev.id}
                  className="p-3 rounded border border-white/10 bg-black/25 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lo-gold tabular-nums">
                        {ev.date} {ev.time || ''}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-cyan-300">
                        {ev.type}
                      </span>
                      <span className="font-semibold text-lo-beige">{ev.title}</span>
                    </div>
                    <div className="text-[11px] text-lo-silver">
                      {opp ? tr('teamPrep.calendar.rivalLine', { tag: opp.tag, name: opp.name }) : tr('teamPrep.calendar.internal')}
                      {ev.notes ? ` · ${ev.notes}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {ev.seriesPrepId && (
                      <button
                        type="button"
                        onClick={() => onOpenSeriesPrep(ev.seriesPrepId!)}
                        className="px-2.5 py-1 rounded border border-lo-gold/35 text-[11px] text-lo-gold hover:bg-lo-gold/10 cursor-pointer"
                      >
                        {tr('teamPrep.calendar.openDraftPrep')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          calendar: prev.calendar.filter((x) => x.id !== ev.id),
                        }))
                      }
                      className="p-1.5 text-lo-silver hover:text-lo-red cursor-pointer"
                      aria-label={tr('teamPrep.calendar.deleteEvent', { title: ev.title })}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
