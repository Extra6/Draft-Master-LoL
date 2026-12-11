/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { normalizeTags, allTags, filterSavedComps } from '../utils/savedCompsFilter';
import React, { useMemo, useRef, useState } from 'react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useTranslation, type TranslationKey } from '../i18n';
import { sortChamps, champsPlayedInRole, CHAMP_SORT_KEYS, type ChampSortKey } from '../utils/championListSort';
import {
  X,
  Layers,
  Save,
  Trash2,
  GitCompare,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Copy,
  Check,
} from 'lucide-react';
import { Champion, DraftSlot, Role, SavedComposition } from '../types';
import { ALL_ROLES, getRoleViabilityAssessment } from '../utils/championRoles';
import { getChampIconUrl, handleChampIconError } from '../services/lolService';
import {
  evaluateCompositionValue,
  identifyTeamWinConditions,
  WinConditionType,
} from '../utils/compositionValueEngine';
import { WIN_CONDITION_CATALOG } from '../engines/autonomousDraftEngine';

import { SAVED_COMPOSITIONS_STORAGE_KEY, loadSavedComps, persistSavedComps } from '../utils/savedCompsStorage';

interface CompositionBuilderLabModalProps {
  isOpen: boolean;
  onClose: () => void;
  allChampions: Champion[];
  savedCompositions?: SavedComposition[];
  onSavedCompositionsChange?: (list: SavedComposition[]) => void;
}

export { SAVED_COMPOSITIONS_STORAGE_KEY, loadSavedComps, persistSavedComps };

function emptyTeamMap(): Record<Role, string> {
  return { TOP: '', JUNGLE: '', MID: '', ADC: '', SUPPORT: '' };
}

export default function CompositionBuilderLabModal({
  isOpen,
  onClose,
  allChampions,
  savedCompositions,
  onSavedCompositionsChange,
}: CompositionBuilderLabModalProps) {
  const { t } = useTranslation();
  const [allyMap, setAllyMap] = useState<Record<Role, string>>({
    TOP: 'Ornn',
    JUNGLE: 'Sejuani',
    MID: 'Orianna',
    ADC: '',
    SUPPORT: '',
  });
  const [enemyMap, setEnemyMap] = useState<Record<Role, string>>(emptyTeamMap);
  const [targetWinCon, setTargetWinCon] = useState<WinConditionType>('WOMBO_COMBO');
  const [compName, setCompName] = useState<string>(() => t('labs.cb.defaultName'));
  const [localSavedComps, setLocalSavedComps] = useState<SavedComposition[]>(loadSavedComps);
  const savedComps = savedCompositions ?? localSavedComps;
  const [savedQuery, setSavedQuery] = useState('');
  const [savedTag, setSavedTag] = useState<string | null>(null);
  const [compTags, setCompTags] = useState('');
  const tagOptions = useMemo(() => allTags(savedComps), [savedComps]);
  const visibleComps = useMemo(() => filterSavedComps(savedComps, savedQuery, savedTag), [savedComps, savedQuery, savedTag]);
  const updateSavedComps = (next: SavedComposition[]) => {
    setLocalSavedComps(next);
    persistSavedComps(next);
    onSavedCompositionsChange?.(next);
  };
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [copiedComp, setCopiedComp] = useState<boolean>(false);
  const [champSort, setChampSort] = useState<ChampSortKey>('META_POPULAR');
  const [champSortDesc, setChampSortDesc] = useState(true);
  const [onlyRolePlayers, setOnlyRolePlayers] = useState(false);

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  const allyTeam = useMemo(
    () =>
      ALL_ROLES.filter((r) => Boolean(allyMap[r])).map((r) => ({
        championId: allyMap[r],
        role: r,
        roleConfirmed: true,
      })),
    [allyMap]
  );

  const enemyTeam = useMemo(
    () =>
      ALL_ROLES.filter((r) => Boolean(enemyMap[r])).map((r) => ({
        championId: enemyMap[r],
        role: r,
        roleConfirmed: true,
      })),
    [enemyMap]
  );

  const analysis = useMemo(() => {
    if (allyTeam.length === 0) return null;
    return evaluateCompositionValue({ allyTeam, enemyTeam });
  }, [allyTeam, enemyTeam]);

  const winConditionMatrix = useMemo(() => {
    if (allyTeam.length === 0) return [];
    return identifyTeamWinConditions(allyTeam, enemyTeam).sort((a, b) => b.score - a.score);
  }, [allyTeam, enemyTeam]);

  const nextOpenRole = useMemo(
    () => ALL_ROLES.find((r) => !allyMap[r]) || null,
    [allyMap]
  );

  const suggestedFills = useMemo(() => {
    if (!nextOpenRole) return [];
    const usedIds = new Set([
      ...Object.values(allyMap).filter(Boolean),
      ...Object.values(enemyMap).filter(Boolean),
    ]);
    const pool = allChampions
      .filter((c) => !usedIds.has(c.id))
      .filter((c) => {
        const tier = getRoleViabilityAssessment(c.id, nextOpenRole, c.tags).tier;
        return tier === 'PRIMARY_STANDARD' || tier === 'VIABLE_FLEX' || tier === 'SITUATIONAL_FLEX';
      });

    return pool
      .map((cand) => {
        const candidateAlly = [
          ...allyTeam,
          { championId: cand.id, role: nextOpenRole, roleConfirmed: true },
        ];
        const ev = evaluateCompositionValue({ allyTeam: candidateAlly, enemyTeam });
        const wcList = identifyTeamWinConditions(candidateAlly, enemyTeam);
        const targetWc = wcList.find((w) => w.winCondition === targetWinCon);
        const targetScore = targetWc ? targetWc.score : 0;
        return {
          champion: cand,
          compValue: ev.compositionValue,
          targetWinConScore: targetScore,
          primaryWinCon: ev.primaryWinCondition,
          combinedRank: ev.compositionValue * 0.55 + targetScore * 0.45,
        };
      })
      .sort((a, b) => b.combinedRank - a.combinedRank)
      .slice(0, 5);
  }, [nextOpenRole, allyMap, enemyMap, allChampions, allyTeam, enemyTeam, targetWinCon]);

  const comparedEvaluations = useMemo(() => {
    return compareIds
      .map((id) => savedComps.find((c) => c.id === id))
      .filter((c): c is SavedComposition => Boolean(c))
      .map((c) => {
        const aTeam = c.bluePicks
          .filter((p) => Boolean(p.championId && p.role))
          .map((p) => ({ championId: p.championId!, role: p.role!, roleConfirmed: true }));
        const eTeam = c.redPicks
          .filter((p) => Boolean(p.championId && p.role))
          .map((p) => ({ championId: p.championId!, role: p.role!, roleConfirmed: true }));
        return {
          saved: c,
          eval: aTeam.length > 0 ? evaluateCompositionValue({ allyTeam: aTeam, enemyTeam: eTeam }) : null,
        };
      });
  }, [compareIds, savedComps]);

  const optionsByRole = useMemo(() => {
    const map = {} as Record<Role, Champion[]>;
    for (const r of ALL_ROLES) {
      const pool = onlyRolePlayers ? champsPlayedInRole(allChampions, r, 0.3) : allChampions;
      map[r] = sortChamps(pool, champSort, champSortDesc, r);
    }
    return map;
  }, [allChampions, champSort, champSortDesc, onlyRolePlayers]);

  const optionsFor = (r: Role, selectedId: string) => {
    const base = optionsByRole[r];
    if (!selectedId || base.some((c) => c.id === selectedId)) return base;
    const picked = allChampions.find((c) => c.id === selectedId);
    return picked ? [picked, ...base] : base;
  };

  if (!isOpen) return null;

  const handleSave = () => {
    const bluePicks: DraftSlot[] = ALL_ROLES.map((r) => ({
      championId: allyMap[r] || null,
      role: r,
      isAssigned: Boolean(allyMap[r]),
    }));
    const redPicks: DraftSlot[] = ALL_ROLES.map((r) => ({
      championId: enemyMap[r] || null,
      role: r,
      isAssigned: Boolean(enemyMap[r]),
    }));
    const item: SavedComposition = {
      id: `comp_${Date.now()}`,
      name: compName.trim() || t('labs.cb.compN', { n: savedComps.length + 1 }),
      createdAt: new Date().toISOString(),
      bluePicks,
      redPicks,
      blueBans: [],
      redBans: [],
      tags: normalizeTags(compTags),
      overallVerdict: analysis
        ? `${analysis.primaryWinCondition} (${analysis.compositionValue}/100)`
        : t('labs.cb.underConstruction'),
    };
    const next = [item, ...savedComps];
    updateSavedComps(next);
    setCompTags('');
  };

  const handleLoad = (saved: SavedComposition) => {
    const nextAlly = emptyTeamMap();
    const nextEnemy = emptyTeamMap();
    saved.bluePicks.forEach((p) => {
      if (p.role && p.championId) nextAlly[p.role] = p.championId;
    });
    saved.redPicks.forEach((p) => {
      if (p.role && p.championId) nextEnemy[p.role] = p.championId;
    });
    setAllyMap(nextAlly);
    setEnemyMap(nextEnemy);
    setCompName(saved.name);
  };

  const handleDelete = (id: string) => {
    const next = savedComps.filter((c) => c.id !== id);
    updateSavedComps(next);
    setCompareIds((prev) => prev.filter((x) => x !== id));
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-2)
    );
  };

  const isPartial = (analysis?.draftCompleteness?.unknownSlots ?? 5 - allyTeam.length) > 0;

  return (
    <div
      id="comp-builder-lab-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t('labs.cb.title')}
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} tabIndex={-1} className="w-full max-w-6xl max-h-[92vh] bg-lo-deep border border-lo-gold/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-lo-beige">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lo-gold/20 flex items-center justify-between bg-black/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-lo-blue/15 border border-lo-blue/30 flex items-center justify-center text-[#00a3db]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif italic text-lo-gold">
                {t('labs.cb.title')}
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-widest text-lo-silver/70">
                {t('labs.cb.subtitle')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const lines = [
                  `### ${compName || t('labs.cb.md.defaultName')}`,
                  `- **${t('labs.cb.md.ally')}:** ${ALL_ROLES.map(r => `${r}: ${allyMap[r] || '—'}`).join(' · ')}`,
                  enemyTeam.length ? `- **${t('labs.cb.md.enemy')}:** ${ALL_ROLES.filter(r => enemyMap[r]).map(r => `${r}: ${enemyMap[r]}`).join(' · ')}` : '',
                  analysis ? `- **${t('labs.cb.md.value')}:** ${analysis.compositionValue}/100` : '',
                  winConditionMatrix.length ? `- **${t('labs.cb.md.winCons')}:** ${winConditionMatrix.slice(0, 3).map(w => `${w.type} (${w.score})`).join(', ')}` : '',
                ].filter(Boolean).join('\n');
                navigator.clipboard?.writeText(lines).then(() => {
                  setCopiedComp(true);
                  setTimeout(() => setCopiedComp(false), 1800);
                }).catch(() => {});
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/15 hover:border-lo-gold/50 text-[11px] font-mono text-lo-silver hover:text-lo-gold flex items-center gap-1.5 transition-colors cursor-pointer"
              title={t('labs.cb.copyTitle')}
            >
              {copiedComp ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedComp ? t('labs.cb.copied') : t('labs.cb.export')}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('labs.cb.closeAria')}
              className="p-2 rounded-full hover:bg-white/10 text-lo-silver transition-colors"
              title={t('labs.cb.close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
          {/* Save bar + Win Condition objective */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white/[0.03] border border-white/10 rounded-2xl p-4">
            <div className="lg:col-span-5 space-y-1.5">
              <label className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold block">
                {t('labs.cb.targetWinCon')}
              </label>
              <select
                value={targetWinCon}
                onChange={(e) => setTargetWinCon(e.target.value as WinConditionType)}
                className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs text-lo-beige"
              >
                {WIN_CONDITION_CATALOG.map((wc) => (
                  <option key={wc.id} value={wc.id}>
                    {wc.label}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-lo-silver/75 italic">
                {WIN_CONDITION_CATALOG.find((w) => w.id === targetWinCon)?.description}
              </p>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between gap-2">
              <label className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
                {t('labs.cb.saveSnapshot')}
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                  placeholder={t('labs.cb.namePlaceholder')}
                  className="flex-1 min-w-[180px] bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs text-lo-beige"
                />
                <input
                  type="text"
                  value={compTags}
                  onChange={(e) => setCompTags(e.target.value)}
                  placeholder={t('labs.cb.tagsPlaceholder')}
                  aria-label={t('labs.cb.tagsPlaceholder')}
                  className="flex-1 min-w-[140px] bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs text-lo-beige"
                />
                <button
                  onClick={handleSave}
                  disabled={allyTeam.length === 0}
                  className="px-4 py-2 rounded-xl bg-lo-gold text-lo-deep font-bold text-[11px] uppercase tracking-wider flex items-center gap-1.5 hover:bg-white transition-all disabled:opacity-40"
                >
                  <Save className="w-3.5 h-3.5" />
                  {t('labs.cb.saveComp')}
                </button>
                <button
                  onClick={() => {
                    setAllyMap(emptyTeamMap());
                    setEnemyMap(emptyTeamMap());
                  }}
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-lo-silver text-[11px] uppercase tracking-wider hover:bg-white/10"
                >
                  {t('labs.cb.clear')}
                </button>
              </div>
            </div>
          </div>

          {/* Team Pickers */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" data-testid="cb-selector-controls">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-widest text-lo-silver">
                {t('board.sortBy')}
              </span>
              <select
                data-testid="cb-champ-sort"
                value={champSort}
                onChange={(e) => { setChampSort(e.target.value as ChampSortKey); setChampSortDesc(true); }}
                aria-label={t('board.sortBy')}
                className="bg-black/40 border border-white/15 rounded-lg px-2.5 py-1 text-[11px] text-lo-beige"
              >
                {CHAMP_SORT_KEYS.map((k) => (
                  <option key={k} value={k}>{t(`board.sort.${k}` as TranslationKey)}</option>
                ))}
              </select>
              <button
                type="button"
                data-testid="cb-champ-sort-dir"
                onClick={() => setChampSortDesc((d) => !d)}
                aria-label={t('board.reverseOrder')}
                title={t('board.reverseOrder')}
                className="px-2 py-1 rounded-lg border border-white/15 text-lo-silver hover:text-lo-beige cursor-pointer"
              >
                {champSortDesc ? '↓' : '↑'}
              </button>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-lo-silver cursor-pointer">
              <input
                type="checkbox"
                checked={onlyRolePlayers}
                onChange={(e) => setOnlyRolePlayers(e.target.checked)}
                data-testid="cb-only-role"
              />
              {t('labs.cb.onlyRolePlayers')}
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Allied 5 roles */}
            <div className="bg-lo-blue/[0.06] border border-lo-blue/25 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#00a3db] font-bold">
                  {t('labs.cb.yourComp', { n: allyTeam.length })}
                </span>
                {analysis && (
                  <span className="text-xs font-mono font-bold text-lo-gold">
                    {t('labs.cb.compValue', { n: analysis.compositionValue })}
                  </span>
                )}
              </div>
              {ALL_ROLES.map((r) => (
                <div key={r} className="flex items-center gap-2.5">
                  <span className="w-16 text-[10px] font-mono font-bold text-lo-silver">{r}</span>
                  {allyMap[r] ? (
                    <img
                      src={getChampIconUrl(allyMap[r])}
                      alt={allyMap[r]}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleChampIconError(e, allyMap[r])}
                      className="w-7 h-7 rounded border border-lo-gold/30 shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded border border-dashed border-white/20 shrink-0" />
                  )}
                  <select
                    data-testid={`cb-ally-select-${r}`}
                    value={allyMap[r]}
                    onChange={(e) => setAllyMap((prev) => ({ ...prev, [r]: e.target.value }))}
                    className="flex-1 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-lo-beige"
                  >
                    <option value="">{t('labs.cb.vacant')}</option>
                    {optionsFor(r, allyMap[r]).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {/* Optional Enemy 5 roles */}
            <div className="bg-lo-red/[0.06] border border-lo-red/25 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#ee5a5a] font-bold">
                  {t('labs.cb.enemyComp', { n: enemyTeam.length })}
                </span>
                <span className="text-[10px] font-mono text-lo-silver/70">
                  {enemyTeam.length === 0 ? t('labs.cb.evalNeutral') : t('labs.cb.evalVsEnemy')}
                </span>
              </div>
              {ALL_ROLES.map((r) => (
                <div key={r} className="flex items-center gap-2.5">
                  <span className="w-16 text-[10px] font-mono font-bold text-lo-silver">{r}</span>
                  {enemyMap[r] ? (
                    <img
                      src={getChampIconUrl(enemyMap[r])}
                      alt={enemyMap[r]}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleChampIconError(e, enemyMap[r])}
                      className="w-7 h-7 rounded border border-lo-red/40 shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded border border-dashed border-white/20 shrink-0" />
                  )}
                  <select
                    data-testid={`cb-enemy-select-${r}`}
                    value={enemyMap[r]}
                    onChange={(e) => setEnemyMap((prev) => ({ ...prev, [r]: e.target.value }))}
                    className="flex-1 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-lo-beige"
                  >
                    <option value="">{t('labs.cb.unrevealed')}</option>
                    {optionsFor(r, enemyMap[r]).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Analysis + Suggested Fills */}
          {analysis && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-lo-gold font-bold block">
                      {t('labs.cb.diagnosis', { state: isPartial ? t('labs.cb.partial') : t('labs.cb.full') })}
                    </span>
                    <span className="text-sm font-serif italic text-lo-beige">
                      {t('labs.cb.mainPlan', { plan: analysis.primaryWinCondition, verdict: analysis.verdict })}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-lo-gold/10 border border-lo-gold/30 text-[10px] font-mono text-lo-gold">
                    {analysis.winConditionState || 'EVALUATED'}
                  </span>
                </div>

                {/* Role economy */}
                {analysis.roleEconomy && (
                  <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 text-xs space-y-1">
                    <div className="text-[10px] font-mono uppercase text-lo-silver/80">
                      {t('labs.cb.roleEconomy', { verdict: analysis.roleEconomy.coherenceVerdict })}
                    </div>
                    <p className="text-lo-beige/90">{analysis.roleEconomy.explanation}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                  <div className="p-3 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-emerald-300 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {t('labs.cb.confirmedAspects')}
                    </div>
                    {(analysis.confirmedAspects && analysis.confirmedAspects.length > 0
                      ? analysis.confirmedAspects
                      : analysis.strategicAdvantages
                    )
                      .slice(0, 4)
                      .map((item, i) => (
                        <div key={i} className="text-lo-beige/85">
                          • {item}
                        </div>
                      ))}
                  </div>

                  <div className="p-3 rounded-xl bg-amber-500/[0.06] border border-amber-500/20 space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-300 font-bold">
                      {isPartial ? (
                        <HelpCircle className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {isPartial ? t('labs.cb.toResolve') : t('labs.cb.vulnerabilities')}
                    </div>
                    {(isPartial
                      ? [...(analysis.unresolvedAspects || []), ...(analysis.conditionalRisks || [])]
                      : analysis.strategicDisadvantages
                    )
                      .slice(0, 4)
                      .map((item, i) => (
                        <div key={i} className="text-lo-beige/85">
                          • {item}
                        </div>
                      ))}
                  </div>
                </div>

                {/* Top Win Conditions */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-lo-silver/80">
                    {t('labs.cb.winConCompat')}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {winConditionMatrix.slice(0, 4).map((wc) => {
                      const label =
                        WIN_CONDITION_CATALOG.find((c) => c.id === wc.winCondition)?.label ||
                        wc.winCondition;
                      return (
                        <div
                          key={wc.winCondition}
                          className="p-2 rounded-lg bg-black/30 border border-white/10 flex items-center justify-between text-[11px]"
                        >
                          <span className="text-lo-beige truncate pr-2">{label}</span>
                          <span className="font-mono text-[10px] text-lo-gold shrink-0">
                            {wc.score}/100 ({wc.status})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Suggested next fills */}
              <div className="lg:col-span-5 bg-white/[0.03] border border-lo-gold/25 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase text-lo-gold font-bold">
                  <Sparkles className="w-4 h-4" />
                  {nextOpenRole
                    ? t('labs.cb.suggestionsFor', { role: nextOpenRole })
                    : t('labs.cb.allyComplete')}
                </div>
                {nextOpenRole ? (
                  <div className="space-y-2">
                    {suggestedFills.map((sug) => (
                      <button
                        key={sug.champion.id}
                        onClick={() =>
                          setAllyMap((prev) => ({ ...prev, [nextOpenRole]: sug.champion.id }))
                        }
                        className="w-full text-left p-2.5 rounded-xl bg-black/35 border border-white/10 hover:border-lo-gold/60 transition-all flex items-center gap-3"
                      >
                        <img
                          src={getChampIconUrl(sug.champion.id)}
                          alt={sug.champion.name}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, sug.champion.id)}
                          className="w-9 h-9 rounded-lg border border-lo-gold/30 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-lo-beige">
                            {sug.champion.name}
                          </div>
                          <div className="text-[10px] text-lo-silver/75 truncate">
                            {t('labs.cb.sugLine', { plan: sug.primaryWinCon, score: Math.round(sug.targetWinConScore) })}
                          </div>
                        </div>
                        <span className="px-2 py-1 rounded bg-lo-gold/15 border border-lo-gold/30 text-[11px] font-mono font-bold text-lo-gold">
                          {sug.compValue}/100
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-lo-silver/80 italic">
                    {t('labs.cb.allFilled')}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Saved Compositions & Side-by-Side Comparison */}
          {savedComps.length > 0 && (
            <div className="bg-white/[0.025] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold flex items-center gap-1.5">
                  <GitCompare className="w-3.5 h-3.5" />
                  {t('labs.cb.savedHeader', { n: savedComps.length })}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={savedQuery}
                  onChange={(e) => setSavedQuery(e.target.value)}
                  placeholder={t('labs.cb.search')}
                  aria-label={t('labs.cb.search')}
                  data-testid="saved-comps-search"
                  className="flex-1 min-w-[10rem] bg-black/30 border border-white/10 rounded-md px-2 py-1 text-[11px] text-lo-beige placeholder:text-lo-silver/50"
                />
                {tagOptions.map((tg) => (
                  <button
                    key={tg}
                    type="button"
                    onClick={() => setSavedTag(savedTag === tg ? null : tg)}
                    aria-pressed={savedTag === tg}
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${savedTag === tg ? 'bg-lo-gold text-lo-deep border-lo-gold font-bold' : 'bg-white/5 border-white/10 text-lo-silver hover:border-lo-gold/40'}`}
                  >
                    #{tg}
                  </button>
                ))}
              </div>

              {visibleComps.length === 0 && <div className="text-[11px] text-lo-silver/75">{t('labs.cb.noMatches')}</div>}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {visibleComps.map((sc) => {
                  const isComparing = compareIds.includes(sc.id);
                  return (
                    <div
                      key={sc.id}
                      className={`p-3 rounded-xl border space-y-2 ${
                        isComparing
                          ? 'bg-lo-gold/10 border-lo-gold/50'
                          : 'bg-black/30 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-lo-beige truncate">{sc.name}</span>
                        <button
                          type="button"
                          onClick={() => handleDelete(sc.id)}
                          aria-label={t('labs.cb.deleteAria', { name: sc.name })}
                          className="text-lo-silver/75 hover:text-lo-red p-1"
                          title={t('labs.cb.delete')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        {sc.bluePicks.map(
                          (p, i) =>
                            p.championId && (
                              <img
                                key={i}
                                src={getChampIconUrl(p.championId)}
                                alt={p.championId}
                                title={`${p.role}: ${p.championId}`}
                                referrerPolicy="no-referrer"
                                onError={(e) => handleChampIconError(e, p.championId!)}
                                className="w-6 h-6 rounded border border-white/15"
                              />
                            )
                        )}
                      </div>
                      <div className="text-[10px] text-lo-silver/75 truncate">
                        {sc.overallVerdict}
                      </div>
                      {(sc.tags?.length ?? 0) > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {sc.tags!.map((tg) => (<span key={tg} className="px-1.5 py-0.5 rounded-full bg-white/5 text-[9px] font-mono text-lo-silver/80">#{tg}</span>))}
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleLoad(sc)}
                          className="flex-1 py-1 rounded bg-white/5 border border-white/10 text-[10px] font-mono uppercase hover:bg-white/10"
                        >
                          {t('labs.cb.load')}
                        </button>
                        <button
                          onClick={() => toggleCompare(sc.id)}
                          className={`flex-1 py-1 rounded border text-[10px] font-mono uppercase ${
                            isComparing
                              ? 'bg-lo-gold text-lo-deep border-lo-gold font-bold'
                              : 'bg-white/5 border-white/10 text-lo-silver hover:border-lo-gold/40'
                          }`}
                        >
                          {isComparing ? t('labs.cb.comparing') : t('labs.cb.compare')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {comparedEvaluations.length === 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-white/10">
                  {comparedEvaluations.map(({ saved, eval: ev }) => (
                    <div
                      key={saved.id}
                      className="p-3 rounded-xl bg-black/40 border border-lo-gold/30 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-lo-gold">{saved.name}</span>
                        <span className="font-mono font-bold text-emerald-300">
                          {ev ? `${ev.compositionValue}/100` : 'N/A'}
                        </span>
                      </div>
                      {ev && (
                        <>
                          <div className="text-[11px] text-lo-silver">
                            {t('labs.cb.planLine', { plan: ev.primaryWinCondition, verdict: ev.verdict })}
                          </div>
                          <div className="text-[11px] text-emerald-300/90">
                            + {ev.strategicAdvantages[0] || t('labs.cb.stableBalance')}
                          </div>
                          <div className="text-[11px] text-amber-300/90">
                            - {ev.strategicDisadvantages[0] || ev.unresolvedAspects?.[0] || t('labs.cb.noSevereDeficits')}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
