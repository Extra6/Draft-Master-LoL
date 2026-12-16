/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Match History:
 *  - Historial de drafts guardados desde Sandbox, partidas manuales, JSON compatible e ingesta honesta de .rofl
 *  - Filtros por etiqueta (Scrim | Official | Untagged) y buscador
 *  - Sin inventar datos al subir archivos .rofl cuando el parser binario aún no está habilitado
 */

import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, History, Plus, Save, Trash2 } from 'lucide-react';
import { Champion, DraftState, Role, Side } from '../../types';
import {
  createMatchRecordFromRoflMetadata,
  inspectRoflFile,
} from '../../teamPrep/roflIntake';
import {
  promoteSavedDraftToPlayedMatch,
  upsertSandboxDraftToHistory,
} from '../../teamPrep/sandboxBridge';
import { useTranslation, type TranslationKey } from '../../i18n';
import { compareRecords } from '../../teamPrep/compareRecords';
import { ROLES_ORDER, createId, normalizeMatchRecord } from '../../teamPrep/storage';
import {
  MatchParticipant,
  MatchRecord,
  MatchRecordKind,
  MatchTag,
  MatchVerificationStatus,
  TeamPrepWorkspaceState,
} from '../../teamPrep/types';

interface MatchHistoryViewProps {
  workspace: TeamPrepWorkspaceState;
  champions: Champion[];
  currentSandboxDraft: DraftState | null;
  sandboxSessionId?: string;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
}

const KIND_BADGE: Record<MatchRecordKind, { label: TranslationKey; cls: string }> = {
  PLAYED_MATCH: { label: 'teamPrep.mh.kind.played', cls: 'border-emerald-500/35 text-emerald-300 bg-emerald-500/10' },
  SAVED_DRAFT: { label: 'teamPrep.mh.kind.savedDraft', cls: 'border-cyan-500/35 text-cyan-300 bg-cyan-500/10' },
  IMPORTED_REPLAY: { label: 'teamPrep.mh.kind.replay', cls: 'border-amber-500/35 text-amber-300 bg-amber-500/10' },
};

const VERIFICATION_LABEL: Record<MatchVerificationStatus, TranslationKey> = {
  VERIFIED_STATS: 'teamPrep.mh.ver.verified',
  PARTIAL_DATA: 'teamPrep.mh.ver.partial',
  DRAFT_ONLY: 'teamPrep.mh.ver.draftOnly',
  UNPARSED_REPLAY: 'teamPrep.mh.ver.unparsed',
};

export default function MatchHistoryView({
  workspace,
  champions,
  currentSandboxDraft,
  sandboxSessionId,
  onUpdateWorkspace,
}: MatchHistoryViewProps) {
  const { t: tr } = useTranslation();
  const [tagFilter, setTagFilter] = useState<MatchTag | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [roflStatus, setRoflStatus] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [fallbackSessionId] = useState<string>(() => createId('mh_sbx'));

  // Manual entry form
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualBlue, setManualBlue] = useState('');
  const [manualRed, setManualRed] = useState('');
  const [manualResult, setManualResult] = useState<MatchRecord['result']>('WIN');
  const [manualTag, setManualTag] = useState<MatchTag>('Scrim');
  const [manualOwnSide, setManualOwnSide] = useState<Side>('BLUE');
  const [manualDurationMin, setManualDurationMin] = useState('');
  const [manualPicks, setManualPicks] = useState<Record<string, { champ: string; kda: string }>>({});

  const ownTeam = workspace.teams.find((t) => t.id === workspace.activeOwnTeamId) || null;
  const rivalTeam = workspace.teams.find((t) => t.id === workspace.activeRivalTeamId) || null;
  const activeSeries = workspace.series.find((s) => s.id === workspace.activeSeriesId) || null;

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.matches.filter((m) => {
      if (tagFilter !== 'ALL' && m.tag !== tagFilter) return false;
      if (!q) return true;
      const inTeams =
        m.blueTeamName.toLowerCase().includes(q) || m.redTeamName.toLowerCase().includes(q);
      const inChamps = m.participants.some((p) => p.championId.toLowerCase().includes(q));
      const inRofl = m.roflMeta?.fileName.toLowerCase().includes(q);
      return inTeams || inChamps || Boolean(inRofl);
    });
  }, [workspace.matches, tagFilter, search]);

  const activeSessionId = sandboxSessionId || fallbackSessionId;

  const handleSaveSandboxDraft = () => {
    if (!currentSandboxDraft) return;
    const res = upsertSandboxDraftToHistory(workspace, currentSandboxDraft, {
      sandboxSessionId: activeSessionId,
      tag: 'Scrim',
    });
    const updatedExisting = res.updatedExisting;
    onUpdateWorkspace(() => res.workspace);
    setSaveFeedback(updatedExisting ? tr('teamPrep.mh.draftUpdated') : tr('teamPrep.mh.draftSaved'));
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  const handleRoflUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const inspection = await inspectRoflFile(file);
    if (!inspection.accepted || !inspection.metadata) {
      setRoflStatus(inspection.error || tr('teamPrep.mh.fileReadError'));
      return;
    }
    const record = createMatchRecordFromRoflMetadata(inspection.metadata, {
      blueTeamName: ownTeam?.name,
      redTeamName: rivalTeam?.name,
      tag: 'Untagged',
    });
    onUpdateWorkspace((prev) => ({
      ...prev,
      matches: [record, ...prev.matches],
    }));
    setRoflStatus(inspection.metadata.notice);
  };

  const handleJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setJsonError(null);
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const list: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
      const imported: MatchRecord[] = list
        .filter((item): item is Record<string, unknown> => {
          if (!item || typeof item !== 'object') return false;
          const rec = item as Record<string, unknown>;
          return Boolean(rec.blueTeamName || rec.participants);
        })
        .map((x) =>
          normalizeMatchRecord({
            id: createId('match_json'),
            date: typeof x.date === 'string' ? x.date : new Date().toISOString().slice(0, 10),
            tag: x.tag === 'Scrim' || x.tag === 'Official' ? x.tag : 'Untagged',
            source: 'COMPATIBLE_JSON',
            recordKind: x.recordKind as MatchRecord['recordKind'],
            verificationStatus: x.verificationStatus as MatchRecord['verificationStatus'],
            result: x.result === 'WIN' || x.result === 'LOSS' ? x.result : 'UNKNOWN',
            blueTeamName: String(x.blueTeamName || 'Equipo Azul'),
            redTeamName: String(x.redTeamName || 'Equipo Rojo'),
            ownSide: x.ownSide === 'BLUE' || x.ownSide === 'RED' ? x.ownSide : null,
            durationSec: typeof x.durationSec === 'number' ? x.durationSec : null,
            participants: Array.isArray(x.participants) ? (x.participants as MatchRecord['participants']) : [],
            blueBans: Array.isArray(x.blueBans) ? (x.blueBans as string[]) : [],
            redBans: Array.isArray(x.redBans) ? (x.redBans as string[]) : [],
            notes: typeof x.notes === 'string' ? x.notes : undefined,
            roflMeta: null,
          })
        );
      if (imported.length === 0) {
        setJsonError(tr('teamPrep.mh.jsonNoMatches'));
        return;
      }
      onUpdateWorkspace((prev) => ({
        ...prev,
        matches: [...imported, ...prev.matches],
      }));
    } catch {
      setJsonError(tr('teamPrep.mh.jsonParseError'));
    }
  };

  const handleCreateManualMatch = (e: React.FormEvent) => {
    e.preventDefault();
    const participants: MatchParticipant[] = [];
    (['BLUE', 'RED'] as Side[]).forEach((side) => {
      ROLES_ORDER.forEach((role: Role) => {
        const key = `${side}_${role}`;
        const entry = manualPicks[key];
        if (entry?.champ?.trim()) {
          const rawChamp = entry.champ.trim();
          const lowerChamp = rawChamp.toLowerCase();
          const resolvedChamp = champions.find(
            (c) => c.id.toLowerCase() === lowerChamp || c.name.toLowerCase() === lowerChamp
          );
          const [k, d, a] = (entry.kda || '').split('/').map((n) => {
            const parsed = Number(n.trim());
            return Number.isFinite(parsed) ? parsed : null;
          });
          participants.push({
            side,
            role,
            playerName: `${side === 'BLUE' ? 'Azul' : 'Rojo'} ${role}`,
            championId: resolvedChamp?.id || rawChamp,
            kills: k ?? null,
            deaths: d ?? null,
            assists: a ?? null,
          });
        }
      });
    });

    const durNum = Number(manualDurationMin);
    const durationSec = Number.isFinite(durNum) && durNum > 0 ? Math.round(durNum * 60) : null;
    const hasKda = participants.some((p) => p.kills !== null && p.kills !== undefined);
    const record: MatchRecord = {
      id: createId('match_manual'),
      date: manualDate,
      tag: manualTag,
      source: 'MANUAL_IMPORT',
      recordKind: 'PLAYED_MATCH',
      verificationStatus: durationSec && hasKda && participants.length >= 6 ? 'VERIFIED_STATS' : 'PARTIAL_DATA',
      result: manualResult,
      blueTeamName: manualBlue.trim() || ownTeam?.name || 'Equipo Azul',
      redTeamName: manualRed.trim() || rivalTeam?.name || 'Equipo Rojo',
      ownSide: manualOwnSide,
      durationSec,
      participants,
      blueBans: [],
      redBans: [],
      roflMeta: null,
    };

    onUpdateWorkspace((prev) => ({
      ...prev,
      matches: [record, ...prev.matches],
    }));
    setShowManualForm(false);
    setManualPicks({});
  };

  const formatDuration = (sec?: number | null) => {
    if (!sec) return '—';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const champNameOf = (id: string) =>
    champions.find((c) => c.id.toLowerCase() === id.toLowerCase())?.name || id;

  return (
    <div className="space-y-5">
      {/* Barra de acciones e ingesta */}
      <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {currentSandboxDraft && (
              <button
                type="button"
                onClick={handleSaveSandboxDraft}
                className="px-3 py-1.5 rounded bg-lo-gold text-lo-deep text-xs font-bold uppercase tracking-wider hover:bg-white transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {tr('teamPrep.mh.saveSandboxDraft')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowManualForm((v) => !v)}
              className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-beige hover:border-lo-gold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {tr('teamPrep.mh.registerManual')}
            </button>

            <label className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-beige hover:border-lo-gold flex items-center gap-1.5 cursor-pointer">
              <FileUp className="w-3.5 h-3.5" />
              {tr('teamPrep.mh.importJson')}
              <input aria-label={tr('teamPrep.mh.importJson')} type="file" accept=".json" onChange={handleJsonImport} className="hidden" />
            </label>

            <label className="px-3 py-1.5 rounded border border-cyan-500/35 text-xs text-cyan-300 hover:bg-cyan-500/10 flex items-center gap-1.5 cursor-pointer">
              <FileUp className="w-3.5 h-3.5" />
              {tr('teamPrep.mh.uploadRofl')}
              <input aria-label={tr('teamPrep.mh.uploadRofl')} type="file" accept=".rofl" onChange={handleRoflUpload} className="hidden" />
            </label>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono text-lo-silver tabular-nums">
            {saveFeedback && <span className="text-emerald-300">{saveFeedback}</span>}
            <span>{tr('teamPrep.mh.recordsCount', { n: workspace.matches.length })}</span>
          </div>
        </div>

        {roflStatus && (
          <div className="p-2.5 rounded border border-amber-500/30 bg-amber-500/5 text-[11px] text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{roflStatus}</span>
          </div>
        )}
        {jsonError && (
          <div className="p-2.5 rounded border border-lo-red/40 bg-lo-red/10 text-[11px] text-lo-red">
            {jsonError}
          </div>
        )}
      </div>

      {/* Formulario manual */}
      {showManualForm && (
        <form
          onSubmit={handleCreateManualMatch}
          className="p-4 rounded-lg border border-lo-gold/30 bg-[#060f19] space-y-4 text-xs"
        >
          <div className="font-semibold text-lo-gold">{tr('teamPrep.mh.manualHeading')}</div>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5">
            <input aria-label={tr('teamPrep.a11y.date')}
              type="date"
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
              className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
            />
            <input
              type="text"
              aria-label={tr('teamPrep.mh.blueTeam')} placeholder={tr('teamPrep.mh.blueTeam')}
              value={manualBlue}
              onChange={(e) => setManualBlue(e.target.value)}
              className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
            />
            <input
              type="text"
              aria-label={tr('teamPrep.mh.redTeam')} placeholder={tr('teamPrep.mh.redTeam')}
              value={manualRed}
              onChange={(e) => setManualRed(e.target.value)}
              className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
            />
            <select aria-label={tr('teamPrep.a11y.ownSide')}
              value={manualOwnSide}
              onChange={(e) => setManualOwnSide(e.target.value as Side)}
              className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
            >
              <option value="BLUE">{tr('teamPrep.mh.weAreBlue')}</option>
              <option value="RED">{tr('teamPrep.mh.weAreRed')}</option>
            </select>
            <select aria-label={tr('teamPrep.a11y.result')}
              value={manualResult}
              onChange={(e) => setManualResult(e.target.value as MatchRecord['result'])}
              className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
            >
              <option value="WIN">{tr('teamPrep.mh.resultWin')}</option>
              <option value="LOSS">{tr('teamPrep.mh.resultLoss')}</option>
              <option value="UNKNOWN">{tr('teamPrep.mh.resultUnknown')}</option>
            </select>
            <div className="flex gap-1.5">
              <select aria-label={tr('teamPrep.a11y.tag')}
                value={manualTag}
                onChange={(e) => setManualTag(e.target.value as MatchTag)}
                className="flex-1 px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
              >
                <option value="Scrim">Scrim</option>
                <option value="Official">Official</option>
                <option value="Untagged">Untagged</option>
              </select>
              <input
                type="number"
                aria-label={tr('teamPrep.mh.minutes')} placeholder={tr('teamPrep.mh.minutes')}
                value={manualDurationMin}
                onChange={(e) => setManualDurationMin(e.target.value)}
                className="w-16 px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['BLUE', 'RED'] as Side[]).map((side) => (
              <div key={side} className="space-y-1.5">
                <div className={`font-mono text-[11px] ${side === 'BLUE' ? 'text-lo-blue' : 'text-lo-red'}`}>
                  {side === 'BLUE' ? tr('teamPrep.mh.picksBlue') : tr('teamPrep.mh.picksRed')}
                </div>
                {ROLES_ORDER.map((role) => {
                  const key = `${side}_${role}`;
                  const val = manualPicks[key] || { champ: '', kda: '' };
                  return (
                    <div key={key} className="grid grid-cols-12 gap-2 items-center">
                      <span className="col-span-2 font-mono text-[10px] text-lo-silver">{role}</span>
                      <input
                        type="text"
                        placeholder={tr('teamPrep.mh.champion')}
                        value={val.champ}
                        onChange={(e) =>
                          setManualPicks((p) => ({
                            ...p,
                            [key]: { ...val, champ: e.target.value },
                          }))
                        }
                        className="col-span-6 px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige"
                      />
                      <input
                        type="text"
                        placeholder="K/D/A"
                        value={val.kda}
                        onChange={(e) =>
                          setManualPicks((p) => ({
                            ...p,
                            [key]: { ...val, kda: e.target.value },
                          }))
                        }
                        className="col-span-4 px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="px-3 py-1.5 rounded border border-white/15 text-lo-silver cursor-pointer"
            >
              {tr('teamPrep.mh.cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-lo-gold text-lo-deep font-bold cursor-pointer"
            >
              {tr('teamPrep.mh.saveMatch')}
            </button>
          </div>
        </form>
      )}

      {/* Filtros y tabla */}
      <div className="rounded-lg border border-lo-border bg-[#060f19] overflow-hidden">
        <div className="p-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['ALL', 'Scrim', 'Official', 'Untagged'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTagFilter(t)}
                className={`px-2.5 py-1 rounded border text-[11px] font-mono cursor-pointer ${
                  tagFilter === t
                    ? 'border-lo-gold/50 bg-lo-gold/12 text-lo-gold'
                    : 'border-white/10 text-lo-silver'
                }`}
              >
                {t === 'ALL' ? tr('teamPrep.mh.filterAll') : t}
              </button>
            ))}
          </div>
          <input
            type="text"
            aria-label={tr('teamPrep.mh.filterPlaceholder')} placeholder={tr('teamPrep.mh.filterPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:w-64 px-3 py-1.5 rounded bg-lo-deep border border-white/15 text-xs text-lo-beige"
          />
        </div>

        {compareIds.length === 2 && (() => {
          const ma = workspace.matches.find((x) => x.id === compareIds[0]), mb = workspace.matches.find((x) => x.id === compareIds[1]);
          const c = ma && mb ? compareRecords(ma, mb) : null;
          const sgn = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;
          return (
            <div data-testid="compare-panel" className="mx-3 mb-3 rounded-lg border border-lo-gold/30 bg-lo-gold/5 p-3 text-xs text-lo-beige">
              {!c ? <span className="text-lo-silver">{tr('teamPrep.mh.cmpCannotEval')}</span> : (
                <>
                  <div className="font-mono text-[10px] uppercase tracking-widest text-lo-gold mb-2">{tr('teamPrep.mh.cmpHeading')}</div>
                  <div className="overflow-x-auto">
                    <div className="grid grid-cols-3 gap-x-4 gap-y-1 tabular-nums min-w-[460px]">
                      <span className="text-lo-silver">&nbsp;</span><span className="font-semibold">{ma!.date} · {ma!.blueTeamName} vs {ma!.redTeamName}</span><span className="font-semibold">{mb!.date} · {mb!.blueTeamName} vs {mb!.redTeamName}</span>
                      <span className="text-lo-silver">{tr('teamPrep.mh.cmpOverall')}</span><span>{c.a.overall.toFixed(1)}</span><span>{c.b.overall.toFixed(1)} <b className={c.dOverall >= 0 ? 'text-emerald-300' : 'text-amber-300'}>({sgn(c.dOverall)})</b></span>
                      <span className="text-lo-silver">{tr('teamPrep.mh.cmpLanes')}</span><span>{c.a.lane.toFixed(1)}</span><span>{c.b.lane.toFixed(1)} ({sgn(c.dLane)})</span>
                      <span className="text-lo-silver">{tr('teamPrep.mh.cmpComp')}</span><span>{c.a.comp.toFixed(1)}</span><span>{c.b.comp.toFixed(1)} ({sgn(c.dComp)})</span>
                      <span className="text-lo-silver">{tr('teamPrep.mh.cmpBlue')}</span><span>{c.a.blue.map((x) => x ?? '—').join(' · ')}</span><span>{c.b.blue.map((x) => x ?? '—').join(' · ')}</span>
                      <span className="text-lo-silver">{tr('teamPrep.mh.cmpRed')}</span><span>{c.a.red.map((x) => x ?? '—').join(' · ')}</span><span>{c.b.red.map((x) => x ?? '—').join(' · ')}</span>
                    </div>
                  </div>
                  {c.shared.length > 0 && <div className="mt-2 text-[11px] text-lo-silver">{tr('teamPrep.mh.cmpShared', { list: c.shared.join(', ') })}</div>}
                  {!(c.a.complete && c.b.complete) && <div className="mt-1 text-[11px] text-amber-300/90">{tr('teamPrep.mh.cmpIncomplete')}</div>}
                </>
              )}
            </div>
          );
        })()}

        {filteredMatches.length === 0 ? (
          <div className="py-12 text-center space-y-2 px-4">
            <History className="w-6 h-6 text-lo-silver/40 mx-auto" />
            <p className="text-xs text-lo-silver">
              {tr('teamPrep.mh.emptyFiltered')}
            </p>
            <p className="text-[11px] text-lo-silver/70">
              {tr('teamPrep.mh.emptyHint')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver bg-black/20">
                  <th className="py-2.5 px-3 w-8" title={tr('teamPrep.mh.colCmpTitle')}>{tr('teamPrep.mh.colCmp')}</th>
                  <th className="py-2.5 px-3">{tr('teamPrep.mh.colDate')}</th>
                  <th className="py-2.5 px-3">{tr('teamPrep.mh.colTag')}</th>
                  <th className="py-2.5 px-3">{tr('teamPrep.mh.colTeams')}</th>
                  <th className="py-2.5 px-3">{tr('teamPrep.mh.colResult')}</th>
                  <th className="py-2.5 px-3">{tr('teamPrep.mh.colDuration')}</th>
                  <th className="py-2.5 px-3">{tr('teamPrep.mh.colDetail')}</th>
                  <th className="py-2.5 px-3 text-right">{tr('teamPrep.mh.colActions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredMatches.map((m) => (
                  <tr key={m.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        data-testid={`compare-check-${m.id}`}
                        aria-label={tr('teamPrep.mh.selectToCompare')}
                        checked={compareIds.includes(m.id)}
                        onChange={(e) => setCompareIds((cur) => e.target.checked ? [...cur, m.id].slice(-2) : cur.filter((x) => x !== m.id))}
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono text-lo-silver whitespace-nowrap">{m.date}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={m.tag}
                        onChange={(e) => {
                          const nextTag = e.target.value as MatchTag;
                          onUpdateWorkspace((prev) => ({
                            ...prev,
                            matches: prev.matches.map((x) =>
                              x.id === m.id ? { ...x, tag: nextTag } : x
                            ),
                          }));
                        }}
                        className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-[11px] font-mono text-lo-beige"
                      >
                        <option value="Scrim">Scrim</option>
                        <option value="Official">Official</option>
                        <option value="Untagged">Untagged</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <div>
                        <span className="text-lo-blue font-medium">{m.blueTeamName}</span>
                        <span className="text-lo-silver mx-1.5">{tr('teamPrep.mh.vs')}</span>
                        <span className="text-lo-red font-medium">{m.redTeamName}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${KIND_BADGE[m.recordKind].cls}`}>
                          {tr(KIND_BADGE[m.recordKind].label)}
                        </span>
                        <span className="text-[10px] font-mono text-lo-silver/80">
                          {tr(VERIFICATION_LABEL[m.verificationStatus])}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      {m.recordKind === 'SAVED_DRAFT' ? (
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateWorkspace((prev) =>
                                promoteSavedDraftToPlayedMatch(prev, m.id, { result: 'WIN' })
                              )
                            }
                            className="px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-[10px] font-mono text-emerald-300 hover:bg-emerald-500/20 cursor-pointer flex items-center gap-1"
                            title={tr('teamPrep.mh.promoteWinTitle')}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {tr('teamPrep.mh.regWin')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateWorkspace((prev) =>
                                promoteSavedDraftToPlayedMatch(prev, m.id, { result: 'LOSS' })
                              )
                            }
                            className="px-2 py-0.5 rounded border border-lo-red/40 bg-lo-red/10 text-[10px] font-mono text-lo-red hover:bg-lo-red/20 cursor-pointer"
                            title={tr('teamPrep.mh.promoteLossTitle')}
                          >
                            {tr('teamPrep.mh.regLoss')}
                          </button>
                        </div>
                      ) : m.recordKind === 'IMPORTED_REPLAY' ? (
                        <span className="text-[11px] font-mono text-amber-300">{tr('teamPrep.mh.unparsed')}</span>
                      ) : (
                        <select
                          value={m.result}
                          onChange={(e) => {
                            const nextRes = e.target.value as MatchRecord['result'];
                            onUpdateWorkspace((prev) => ({
                              ...prev,
                              matches: prev.matches.map((x) =>
                                x.id === m.id ? { ...x, result: nextRes } : x
                              ),
                            }));
                          }}
                          className={`px-2 py-1 rounded bg-lo-deep border border-white/15 text-[11px] font-mono ${
                            m.result === 'WIN'
                              ? 'text-emerald-300'
                              : m.result === 'LOSS'
                                ? 'text-lo-red'
                                : 'text-lo-silver'
                          }`}
                        >
                          <option value="WIN">WIN</option>
                          <option value="LOSS">LOSS</option>
                          <option value="UNKNOWN">{tr('teamPrep.mh.na')}</option>
                        </select>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-lo-silver">{formatDuration(m.durationSec)}</td>
                    <td className="py-2.5 px-3 max-w-[340px]">
                      {m.source === 'ROFL_METADATA_ONLY' && m.roflMeta ? (
                        <div className="text-[11px] text-amber-200">
                          <span className="font-mono">{m.roflMeta.fileName}</span>{' '}
                          {tr('teamPrep.mh.roflLine', { kb: Math.round(m.roflMeta.fileSizeBytes / 1024) })}
                        </div>
                      ) : (
                        <div className="text-[11px] text-lo-silver truncate">
                          {m.participants.length > 0
                            ? m.participants
                                .map((p) => {
                                  const kda =
                                    p.kills !== null && p.kills !== undefined
                                      ? ` ${p.kills}/${p.deaths ?? 0}/${p.assists ?? 0}`
                                      : '';
                                  return `${p.side === 'BLUE' ? 'B' : 'R'}-${p.role}: ${champNameOf(p.championId)}${kda}`;
                                })
                                .join(' · ')
                            : tr('teamPrep.mh.noParticipants')}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWorkspace((prev) => ({
                            ...prev,
                            matches: prev.matches.filter((x) => x.id !== m.id),
                          }))
                        }
                        className="p-1.5 text-lo-silver hover:text-lo-red cursor-pointer"
                        aria-label={tr('teamPrep.mh.deleteMatchAria', { blue: m.blueTeamName, red: m.redTeamName })}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
