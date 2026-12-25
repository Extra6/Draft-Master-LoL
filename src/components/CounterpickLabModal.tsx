/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useTranslation } from '../i18n';
import type { TranslationKey } from '../i18n/es';
import {
  X,
  Swords,
  Shield,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Search,
} from 'lucide-react';
import { Champion, Role } from '../types';
import { ALL_ROLES } from '../utils/championRoles';
import { sortChamps, champsPlayedInRole, CHAMP_SORT_KEYS, type ChampSortKey } from '../utils/championListSort';
import { ladderRolePickRate, ladderMatchup } from '../utils/ladderMeta';
import { loadLadderRelations } from '../utils/ladderRelations';
import { computeBlindPickSafety } from '../companion/blindPickSafety';
import { ladderEvidenceLookup, reorderByEvidence, type EvidenceScoreBreakdown } from '../companion/recommendMode';
import MatchupCoachCard from '../matchup/MatchupCoachCard';
import { getChampIconUrl, handleChampIconError } from '../services/lolService';
import {
  findCounterpicksDeterministic,
  CounterpickLabCandidate,
} from '../engines/autonomousDraftEngine';

interface CounterpickLabModalProps {
  isOpen: boolean;
  onClose: () => void;
  allChampions: Champion[];
}

export default function CounterpickLabModal({
  isOpen,
  onClose,
  allChampions,
}: CounterpickLabModalProps) {
  const { t } = useTranslation();
  const [role, setRole] = useState<Role>('TOP');
  const [enemyChampionId, setEnemyChampionId] = useState<string>(() => {
    return allChampions.find((c) => c.id === 'Aatrox')?.id || allChampions[0]?.id || 'Aatrox';
  });
  const [allyBotPartnerId, setAllyBotPartnerId] = useState<string>('');
  const [enemyBotPartnerId, setEnemyBotPartnerId] = useState<string>('');
  const [enemySearch, setEnemySearch] = useState<string>('');
  const [selectedCandidate, setSelectedCandidate] = useState<CounterpickLabCandidate | null>(null);
  const [onlyRolePlayers, setOnlyRolePlayers] = useState(true);
  const [enemySort, setEnemySort] = useState<ChampSortKey>('META_POPULAR');
  const [enemySortDesc, setEnemySortDesc] = useState(true);
  const [candSort, setCandSort] = useState<'SCORE' | 'EVIDENCE' | 'HYBRID' | 'PICKRATE' | 'WINRATE'>('SCORE');
  const [relReady, setRelReady] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    loadLadderRelations().then(() => { if (alive) setRelReady(true); }).catch(() => {});
    return () => { alive = false; };
  }, [isOpen]);

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  const isBotLane = role === 'ADC' || role === 'SUPPORT';

  const partnerRole: Role = role === 'ADC' ? 'SUPPORT' : 'ADC';

  // Rivales posibles: por defecto solo quienes se juegan de ese rol en Diamante 4+, ordenados según el criterio elegido (sin cortar la lista).
  const filteredEnemyList = useMemo(() => {
    const q = enemySearch.trim().toLowerCase();
    const pool = onlyRolePlayers ? champsPlayedInRole(allChampions, role, 0.3) : allChampions;
    const found = pool.filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
    return sortChamps(found, enemySort, enemySortDesc, role);
  }, [allChampions, enemySearch, onlyRolePlayers, role, enemySort, enemySortDesc]);

  // Compañeros de línea: los que de verdad juegan ese rol, del más al menos frecuente (el elegido siempre figura).
  const partnerOptions = useMemo(() => {
    const base = sortChamps(champsPlayedInRole(allChampions, partnerRole, 0.5), 'META_POPULAR', true, partnerRole);
    return base;
  }, [allChampions, partnerRole]);
  const withSelected = (list: Champion[], id: string) => (!id || list.some((c) => c.id === id) ? list : [...list, ...allChampions.filter((c) => c.id === id)]);

  const candidates = useMemo(() => {
    const res = findCounterpicksDeterministic({
      role,
      enemyChampionId,
      allyBotPartnerId: isBotLane && allyBotPartnerId ? allyBotPartnerId : undefined,
      enemyBotPartnerId: isBotLane && enemyBotPartnerId ? enemyBotPartnerId : undefined,
      limit: 30,
    });
    return res;
  }, [role, enemyChampionId, isBotLane, allyBotPartnerId, enemyBotPartnerId]);

  const sortedWithEvidence = useMemo((): Array<{ cand: CounterpickLabCandidate; evidence?: EvidenceScoreBreakdown }> => {
    if (candSort === 'SCORE') return candidates.map((cand) => ({ cand }));
    if (candSort === 'EVIDENCE' || candSort === 'HYBRID') {
      const lookup = ladderEvidenceLookup({
        blindScoreOf: (id, r) => (relReady ? computeBlindPickSafety(id, r)?.score ?? null : null),
      });
      const allies = isBotLane && allyBotPartnerId ? [{ championId: allyBotPartnerId, role: partnerRole }] : [];
      const enemies: Array<{ championId: string; role: Role }> = [{ championId: enemyChampionId, role }];
      if (isBotLane && enemyBotPartnerId) enemies.push({ championId: enemyBotPartnerId, role: partnerRole });
      const alpha = candSort === 'EVIDENCE' ? 1 : 0.75;
      type WrappedCand = { championId: string; overallScore: number; cand: CounterpickLabCandidate };
      const wrapped: WrappedCand[] = candidates.map((cand) => ({
        championId: cand.champion.id,
        overallScore: cand.rankScore,
        cand,
      }));
      return reorderByEvidence<WrappedCand>(
        wrapped,
        role,
        alpha,
        { allies, enemies, enemyPickCount: enemies.length },
        lookup,
      ).map((w) => ({ cand: w.cand, evidence: w.evidence }));
    }
    const key: ChampSortKey = candSort === 'PICKRATE' ? 'META_POPULAR' : 'META_WINRATE';
    type Wrapped = { id: string; name: string; cand: CounterpickLabCandidate };
    const wrapped: Wrapped[] = candidates.map((c) => ({ id: c.champion.id, name: c.champion.name, cand: c }));
    return sortChamps<Wrapped>(wrapped, key, true, role).map((w) => ({ cand: w.cand }));
  }, [candidates, candSort, role, relReady, isBotLane, allyBotPartnerId, enemyBotPartnerId, enemyChampionId, partnerRole]);

  const sortedCandidates = useMemo(() => sortedWithEvidence.map((x) => x.cand), [sortedWithEvidence]);
  const evidenceByCand = useMemo(() => {
    const m = new Map<string, EvidenceScoreBreakdown>();
    for (const x of sortedWithEvidence) {
      if (x.evidence) m.set(x.cand.champion.id, x.evidence);
    }
    return m;
  }, [sortedWithEvidence]);

  const activeCandidate =
    selectedCandidate && sortedCandidates.some((c) => c.champion.id === selectedCandidate.champion.id)
      ? selectedCandidate
      : sortedCandidates[0] || null;

  const enemyChamp = useMemo(
    () => allChampions.find((c) => c.id === enemyChampionId) || allChampions[0],
    [allChampions, enemyChampionId]
  );

  if (!isOpen) return null;

  return (
    <div
      id="counterpick-lab-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t('labs.cp.title')}
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} tabIndex={-1} className="w-full max-w-6xl max-h-[92vh] bg-lo-deep border border-lo-gold/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-lo-beige">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lo-gold/20 flex items-center justify-between bg-black/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-lo-red/15 border border-lo-red/30 flex items-center justify-center text-[#ee5a5a]">
              <Swords className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif italic text-lo-gold">
                {t('labs.cp.title')}
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-widest text-lo-silver/75">
                {t('labs.cp.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('labs.cp.closeAria')}
            className="p-2 rounded-full hover:bg-white/10 text-lo-silver transition-colors"
            title={t('labs.cp.close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
          {/* Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white/[0.03] border border-white/10 rounded-2xl p-4">
            {/* Role Selector */}
            <div className="lg:col-span-4 space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold block">
                {t('labs.cp.step1')}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_ROLES.map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      if (r === role) return;
                      setRole(r);
                      setSelectedCandidate(null);
                      // Los compañeros de línea pertenecen al rol anterior: se reinician (si no, un support pasaría a contar como ADC).
                      setAllyBotPartnerId('');
                      setEnemyBotPartnerId('');
                      // Si el rival actual no se juega en el nuevo rol, se salta al más habitual de ese rol.
                      const played = champsPlayedInRole(allChampions, r, 0.3);
                      if (!played.some((c) => c.id === enemyChampionId)) {
                        const top = sortChamps(played, 'META_POPULAR', true, r)[0];
                        if (top) setEnemyChampionId(top.id);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-bold uppercase border transition-all ${
                      role === r
                        ? 'bg-lo-gold text-lo-deep border-lo-gold'
                        : 'bg-white/5 text-lo-silver border-white/10 hover:border-white/25'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              {isBotLane && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                  <div>
                    <label className="text-[9px] font-mono uppercase text-lo-silver/70 block mb-1">
                      {t('labs.cp.allyPartner', { role: role === 'ADC' ? 'SUPPORT' : 'ADC' })}
                    </label>
                    <select
                      value={allyBotPartnerId}
                      onChange={(e) => setAllyBotPartnerId(e.target.value)}
                      className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-[11px] text-lo-beige"
                    >
                      <option value="">{t('labs.cp.optionalUnknown')}</option>
                      {withSelected(partnerOptions, allyBotPartnerId).map((c) => {
                        const pr = ladderRolePickRate(c.id, partnerRole);
                        return (
                          <option key={c.id} value={c.id}>
                            {c.name}{pr ? ` · ${pr.toFixed(1)}%` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-mono uppercase text-lo-silver/70 block mb-1">
                      {t('labs.cp.enemyPartner', { role: role === 'ADC' ? 'SUPPORT' : 'ADC' })}
                    </label>
                    <select
                      value={enemyBotPartnerId}
                      onChange={(e) => setEnemyBotPartnerId(e.target.value)}
                      className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-[11px] text-lo-beige"
                    >
                      <option value="">{t('labs.cp.optionalUnknown')}</option>
                      {withSelected(partnerOptions, enemyBotPartnerId).map((c) => {
                        const pr = ladderRolePickRate(c.id, partnerRole);
                        return (
                          <option key={c.id} value={c.id}>
                            {c.name}{pr ? ` · ${pr.toFixed(1)}%` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <p className="col-span-2 text-[10px] text-lo-silver/75" data-testid="cp-bot-hint">
                    {!allyBotPartnerId && !enemyBotPartnerId
                      ? t('labs.cp.botHintNone')
                      : !allyBotPartnerId || !enemyBotPartnerId
                      ? t('labs.cp.botHintPartial')
                      : t('labs.cp.botHintFull')}
                  </p>
                </div>
              )}
            </div>

            {/* Enemy Target */}
            <div className="lg:col-span-8 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
                  {t('labs.cp.step2', { role })}{' '}
                  <span className="text-[#ee5a5a]">{enemyChamp?.name}</span>
                </label>
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-lo-silver/75 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={enemySearch}
                    onChange={(e) => setEnemySearch(e.target.value)}
                    placeholder={t('labs.cp.filterPlaceholder')}
                    className="w-full bg-black/40 border border-white/15 rounded-lg pl-8 pr-2 py-1 text-[11px] text-lo-beige focus:outline-none focus:border-lo-gold/50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[10px]" data-testid="cp-enemy-controls">
                <label className="flex items-center gap-1 text-lo-silver">
                  {t('labs.cp.sortEnemy')}
                  <select
                    value={enemySort}
                    onChange={(e) => { setEnemySort(e.target.value as ChampSortKey); setEnemySortDesc(true); }}
                    className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-lo-beige"
                    data-testid="cp-enemy-sort"
                  >
                    {CHAMP_SORT_KEYS.map((k) => (<option key={k} value={k}>{t(`labs.cp.sort.${k}` as TranslationKey)}</option>))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setEnemySortDesc((d) => !d)}
                  title={t('labs.cp.reverse')}
                  aria-label={t('labs.cp.reverse')}
                  className="px-2 py-1 rounded-lg border border-white/15 text-lo-silver hover:text-lo-beige"
                >
                  {enemySortDesc ? '↓' : '↑'}
                </button>
                <label className="flex items-center gap-1 text-lo-silver cursor-pointer">
                  <input type="checkbox" checked={onlyRolePlayers} onChange={(e) => setOnlyRolePlayers(e.target.checked)} data-testid="cp-only-role" />
                  {t('labs.cp.onlyRolePlayers', { role })}
                </label>
                <span className="text-lo-silver/70">{t('labs.cp.enemyCount', { n: filteredEnemyList.length })}</span>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pb-2 custom-scrollbar" data-testid="cp-enemy-list">
                {filteredEnemyList.map((c) => {
                  const selected = c.id === enemyChampionId;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        setEnemyChampionId(c.id);
                        setSelectedCandidate(null);
                      }}
                      className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] transition-all ${
                        selected
                          ? 'bg-lo-red/25 border-lo-red text-white shadow-[0_0_12px_rgba(238,90,90,0.25)]'
                          : 'bg-white/5 border-white/10 text-lo-silver hover:border-white/25'
                      }`}
                    >
                      <img
                        src={getChampIconUrl(c.id)}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, c.id)}
                        className="w-5 h-5 rounded"
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Results Grid + Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Ranked Counterpicks */}
            <div className="lg:col-span-6 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
                  {t('labs.cp.bestAnswers', { role, enemy: enemyChamp?.name ?? '' })}
                </div>
                <select
                  value={candSort}
                  onChange={(e) => setCandSort(e.target.value as 'SCORE' | 'EVIDENCE' | 'HYBRID' | 'PICKRATE' | 'WINRATE')}
                  aria-label={t('labs.cp.candSort')}
                  data-testid="cp-cand-sort"
                  className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-[10px] text-lo-beige"
                >
                  <option value="SCORE">{t('labs.cp.candSort.SCORE')}</option>
                  <option value="EVIDENCE">{t('labs.cp.candSort.EVIDENCE')}</option>
                  <option value="HYBRID">{t('labs.cp.candSort.HYBRID')}</option>
                  <option value="PICKRATE">{t('labs.cp.candSort.PICKRATE')}</option>
                  <option value="WINRATE">{t('labs.cp.candSort.WINRATE')}</option>
                </select>
              </div>
              {candidates.length < 5 && (
                <div className="text-[10px] text-amber-300/90 bg-amber-500/[0.06] border border-amber-500/20 rounded-lg p-2" data-testid="cp-few-answers">
                  {candidates.length === 0 ? t('labs.cp.noAnswers') : t('labs.cp.fewAnswers', { n: candidates.length })}
                </div>
              )}
              <div data-testid="cp-candidates" className="space-y-2 max-h-[52vh] overflow-y-auto custom-scrollbar pr-1">
                {sortedCandidates.map((cand, idx) => {
                  const isSelected = activeCandidate?.champion.id === cand.champion.id;
                  const scoreColor =
                    cand.rankScore >= 62
                      ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10'
                      : cand.rankScore >= 52
                      ? 'text-lo-gold border-lo-gold/30 bg-lo-gold/10'
                      : 'text-amber-300 border-amber-500/30 bg-amber-500/10';
                  return (
                    <button
                      key={cand.champion.id}
                      onClick={() => setSelectedCandidate(cand)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center gap-3 ${
                        isSelected
                          ? 'bg-lo-gold/15 border-lo-gold shadow-[0_0_18px_rgba(155, 140, 255,0.2)]'
                          : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span className="text-xs font-mono font-bold text-lo-silver/75 w-5">
                        #{idx + 1}
                      </span>
                      <img
                        src={getChampIconUrl(cand.champion.id)}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, cand.champion.id)}
                        className="w-10 h-10 rounded-lg border border-lo-gold/30 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-lo-beige truncate">
                            {cand.champion.name}
                          </span>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-lo-silver">
                            {cand.counterVerdictLabel ?? cand.viabilityTier}
                          </span>
                          {(() => {
                            const lm = ladderMatchup(role, cand.champion.id, enemyChampionId);
                            if (!lm) return null;
                            const cls = lm.winRate >= 0.52 ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' : lm.winRate <= 0.48 ? 'text-rose-300 border-rose-500/30 bg-rose-500/10' : 'text-lo-silver border-white/15 bg-white/5';
                            return (
                              <span data-testid="cp-empirical-wr" className={`text-[9px] font-mono px-1.5 py-0.5 rounded border tabular-nums ${cls}`}>
                                {t('modals.counterpick.empirical', { wr: (lm.winRate * 100).toFixed(1), n: Math.round(lm.games) })}
                              </span>
                            );
                          })()}
                          {(() => {
                            const ev = evidenceByCand.get(cand.champion.id);
                            if (!ev) return null;
                            const pts = `${ev.totalEvidencePts >= 0 ? '+' : ''}${ev.totalEvidencePts.toFixed(1)}`;
                            const cls = ev.totalEvidencePts > 0.3 ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' : ev.totalEvidencePts < -0.3 ? 'text-rose-300 border-rose-500/30 bg-rose-500/10' : 'text-lo-silver border-white/15 bg-white/5';
                            return (
                              <span data-testid="cp-evidence-pts" className={`text-[9px] font-mono px-1.5 py-0.5 rounded border tabular-nums ${cls}`}>
                                {t('labs.cp.evPts', { pts })}
                              </span>
                            );
                          })()}
                        </div>
                        <div className="text-[10px] text-lo-silver/75 truncate">
                          {cand.advantages[0] || cand.matchupExplanation}
                        </div>
                        {cand.mechanicalEdges.length > 0 && (
                          <div className="text-[9px] font-mono text-emerald-300 mt-0.5">
                            {t('labs.cp.kitEdges', { n: cand.mechanicalEdges.length })}
                          </div>
                        )}
                      </div>
                      <div className={`px-2.5 py-1 rounded-lg border font-mono text-xs font-bold ${scoreColor}`}>
                        {cand.rankScore}/100
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Candidate Deep Dive */}
            <div className="lg:col-span-6">
              {activeCandidate ? (
                <div className="bg-white/[0.03] border border-lo-gold/25 rounded-2xl p-4 space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-3">
                      <img
                        src={getChampIconUrl(activeCandidate.champion.id)}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, activeCandidate.champion.id)}
                        className="w-12 h-12 rounded-xl border border-lo-gold/40"
                      />
                      <div>
                        <h3 className="text-base font-serif italic text-lo-gold">
                          {activeCandidate.champion.name} ({role}) vs {enemyChamp?.name}
                        </h3>
                        <div className="flex flex-wrap gap-2 text-[10px] font-mono text-lo-silver">
                          <span>{t('labs.cp.verdict', { verdict: activeCandidate.counterVerdictLabel ?? activeCandidate.verdict, tier: activeCandidate.viabilityTier })}</span>
                          <span>·</span>
                          <span>{t('labs.cp.volatility', { v: activeCandidate.volatility })}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-mono font-bold text-lo-gold">
                        {activeCandidate.rankScore}
                      </div>
                      <div className="text-[9px] font-mono uppercase text-lo-silver/70">
                        {t('labs.cp.laneValue')}
                      </div>
                      {activeCandidate.roleFitPenalty > 0 && (
                        <div className="text-[9px] text-amber-300/90 max-w-[11rem] ml-auto" data-testid="cp-rolefit-note">
                          {t('labs.cp.roleFitNote', { lane: activeCandidate.laneValue, pen: activeCandidate.roleFitPenalty })}
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-lo-beige/90 leading-relaxed font-serif italic bg-black/30 p-3 rounded-xl border border-white/5">
                    {activeCandidate.matchupExplanation}
                  </p>

                  <MatchupCoachCard
                    role={role}
                    you={activeCandidate.champion.id}
                    enemy={enemyChampionId}
                    allyPartner={isBotLane && allyBotPartnerId ? allyBotPartnerId : undefined}
                    enemyPartner={isBotLane && enemyBotPartnerId ? enemyBotPartnerId : undefined}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-emerald-500/[0.06] border border-emerald-500/20 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-emerald-300 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {t('labs.cp.advantages')}
                      </div>
                      <ul className="space-y-1 text-[11px] text-lo-beige/85">
                        {(activeCandidate.advantages.length > 0
                          ? activeCandidate.advantages
                          : [t('labs.cp.noDeficit')]
                        ).map((adv, i) => (
                          <li key={i}>• {adv}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-amber-500/[0.06] border border-amber-500/20 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-300 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" /> {t('labs.cp.risks')}
                      </div>
                      <ul className="space-y-1 text-[11px] text-lo-beige/85">
                        {(activeCandidate.disadvantages.length > 0
                          ? activeCandidate.disadvantages
                          : [t('labs.cp.noVulns')]
                        ).map((dis, i) => (
                          <li key={i}>• {dis}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {activeCandidate.mechanicalEdges.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-lo-gold font-bold">
                        <Sparkles className="w-3.5 h-3.5" /> {t('labs.cp.favorableMech')}
                      </div>
                      <div className="space-y-1.5">
                        {activeCandidate.mechanicalEdges.map((edge, eIdx) => (
                          <div
                            key={eIdx}
                            className="p-2.5 rounded-lg bg-black/35 border border-white/10 text-[11px] text-lo-beige/90"
                          >
                            <span className="font-mono text-[10px] text-lo-gold uppercase block mb-0.5">
                              {edge.sourceAbility || edge.interactionType.replace(/_/g, ' ')} (
                              {edge.isConditional ? t('labs.cp.conditional') : t('labs.cp.confirmed')})
                            </span>
                            {edge.description}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeCandidate.counterplay.length > 0 && (
                    <div className="bg-lo-blue/10 border border-lo-blue/25 rounded-xl p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-[#00a3db] font-bold">
                        <Shield className="w-3.5 h-3.5" /> {t('labs.cp.counterplay')}
                      </div>
                      <ul className="space-y-1 text-[11px] text-lo-beige/85">
                        {activeCandidate.counterplay.map((cp, i) => (
                          <li key={i}>• {cp}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-lo-silver/75 italic p-8 border border-white/10 rounded-2xl">
                  {t('labs.cp.selectEnemy', { role })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
