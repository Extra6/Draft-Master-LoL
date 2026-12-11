/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAccessibleDialog } from "../hooks/useAccessibleDialog";
import { motion } from "motion/react";
import {
  X,
  Shield,
  Sparkles,
  Trophy,
  Brain,
  Info,
  TrendingUp,
  Layers,
  Database,
} from "lucide-react";
import { Champion, Role } from "../types";
import type { ChampionDetails } from "../utils/codexData";
import {
  getChampIconUrl,
  getChampionSplash,
  getActivePatchVersionSync,
  handleChampIconError,
  handleChampSplashError,
  isRestrictedMode,
} from "../services/lolService";
import { getChampionCapabilities } from "../utils/championCapabilities";
import { getRoleViabilityAssessment, ALL_ROLES } from "../utils/championRoles";
import { evaluateAllMechanicalInteractions } from "../utils/mechanicalInteractions";
import { getDataProvenanceReport } from "../utils/patchKnowledgeService";
import { proChampion, PRO_SOURCE } from "../utils/proMeta";
import { useTranslation } from "../i18n";

interface CodexModalProps {
  champion: Champion;
  onClose: () => void;
  allChampions: Champion[];
  onSelectAsDraft?: (champ: Champion) => void;
  canDraft?: boolean;
}

export default function CodexModal({
  champion,
  onClose,
  allChampions,
  onSelectAsDraft,
  canDraft = false,
}: CodexModalProps) {
  const { t } = useTranslation();
  const [details, setDetails] = useState<ChampionDetails | null>(null);

  // Lazy-load 351KB codex dataset only when CodexModal opens
  useEffect(() => {
    let active = true;
    import("../utils/codexData").then((mod) => {
      if (active) {
        setDetails(mod.getChampionCodexDetails(champion));
      }
    });
    return () => {
      active = false;
    };
  }, [champion]);

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen: true,
    onClose,
    containerRef: modalRef,
  });

  const capabilities = useMemo(() => getChampionCapabilities(champion.id), [champion.id]);
  const proStats = useMemo(() => proChampion(champion.id), [champion.id]);

  const roleMatrix = useMemo(() => {
    return ALL_ROLES.map((r: Role) => ({
      role: r,
      assessment: getRoleViabilityAssessment(champion.id, r, champion.tags),
    }));
  }, [champion.id, champion.tags]);

  const mechanicalOverview = useMemo(() => {
    const synergies: { champ: Champion; description: string; intensity: number }[] = [];
    const counters: { champ: Champion; description: string; intensity: number }[] = [];
    const threats: { champ: Champion; description: string; intensity: number }[] = [];

    for (const peer of allChampions) {
      if (peer.id === champion.id) continue;
      const allyRels = evaluateAllMechanicalInteractions(champion, peer, "ALLY");
      if (allyRels[0] && allyRels[0].intensity >= 4) {
        synergies.push({
          champ: peer,
          description: allyRels[0].description,
          intensity: allyRels[0].intensity,
        });
      }
      const enemyRels = evaluateAllMechanicalInteractions(champion, peer, "ENEMY");
      for (const rel of enemyRels) {
        if (rel.intensity < 3) continue;
        const targetList =
          rel.advantagedChampId?.toLowerCase() === champion.id.toLowerCase() ? counters : threats;
        const existing = targetList.find((item) => item.champ.id === peer.id);
        if (!existing) {
          targetList.push({ champ: peer, description: rel.description, intensity: rel.intensity });
        } else if (rel.intensity > existing.intensity) {
          existing.intensity = rel.intensity;
          existing.description = rel.description;
        }
      }
    }

    return {
      synergies: synergies.sort((a, b) => b.intensity - a.intensity).slice(0, 5),
      counters: counters.sort((a, b) => b.intensity - a.intensity).slice(0, 5),
      threats: threats.sort((a, b) => b.intensity - a.intensity).slice(0, 5),
    };
  }, [champion, allChampions]);

  const provenance = useMemo(
    () => getDataProvenanceReport(getActivePatchVersionSync(), isRestrictedMode()),
    []
  );

  const statMax = {
    hp: 750,
    armor: 50,
    mr: 45,
    attackRange: 650,
  };

  const getStatPercent = (val: number, max: number) => {
    return Math.min(100, Math.max(10, (val / max) * 100));
  };

  const difficultyKey = details?.difficulty || "Medium";
  const difficultyColor =
    {
      Easy: "bg-green-500/20 text-green-400 border-green-500/30",
      Medium: "bg-blue-500/20 text-blue-400 border-blue-500/30",
      Hard: "bg-orange-500/20 text-orange-400 border-orange-500/30",
      Extreme: "bg-red-500/20 text-red-400 border-red-500/30",
      Vanguard: "bg-lo-gold/20 text-lo-gold border-lo-gold/30",
    }[difficultyKey] || "bg-lo-gold/20 text-lo-gold border-lo-gold/30";

  const difficultyTranslation: Record<string, string> = {
    Easy: t("modals.codex.difficulty.easy"),
    Medium: t("modals.codex.difficulty.medium"),
    Hard: t("modals.codex.difficulty.hard"),
    Extreme: t("modals.codex.difficulty.extreme"),
    Vanguard: t("modals.codex.difficulty.vanguard"),
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("modals.codex.ariaLabel", { name: champion.name })}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto"
    >
      <motion.div
        ref={modalRef}
        tabIndex={-1}
        initial={{ opacity: 0, scale: 0.9, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 30 }}
        transition={{ type: "spring", damping: 25, stiffness: 180 }}
        className="relative w-full max-w-5xl bg-lo-deep border border-lo-gold/40 rounded-3xl overflow-hidden shadow-[0_0_60px_rgba(155, 140, 255,0.15)] my-8"
      >
        {/* Background Artwork Panel */}
        <div className="absolute inset-0 h-[280px] overflow-hidden z-0">
          <img
            src={getChampionSplash(champion.id)}
            alt=""
            referrerPolicy="no-referrer"
            onError={handleChampSplashError}
            className="w-full h-full object-cover object-[center_20%] opacity-25 filter blur-[2px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-lo-deep/80 to-lo-deep" />
        </div>

        {/* Close Button Header */}
        <div className="relative z-10 flex items-center justify-between p-6 pb-0">
          <div className="flex items-center gap-2 px-3 py-1 bg-lo-gold/10 border border-lo-gold/30 rounded-lg">
            <Sparkles className="w-3.5 h-3.5 text-lo-gold" />
            <span className="text-[9px] font-bold text-lo-gold uppercase tracking-[0.2em] font-mono">
              {t("modals.codex.header", { patch: provenance.activePatchVersion })}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('modals.codex.close')}
            className="w-9 h-9 rounded-full bg-lo-deep/80 border border-white/10 flex items-center justify-center text-lo-silver hover:text-white hover:border-lo-gold transition-all"
            title={t('modals.codex.backToDraft')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Info Grid Content */}
        <div className="relative z-10 p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 max-h-[80vh] overflow-y-auto custom-scrollbar">
          {/* Column A: Left overview & Stats (Lg Space 5) */}
          <div className="col-span-1 lg:col-span-5 space-y-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
              <div className="w-24 h-24 lg:w-32 lg:h-32 rounded-2xl border-2 border-lo-gold overflow-hidden shrink-0 shadow-[0_0_30px_rgba(155, 140, 255,0.3)] bg-lo-deep">
                <img
                  src={getChampIconUrl(champion.id)}
                  referrerPolicy="no-referrer"
                  onError={(e) => handleChampIconError(e, champion.id)}
                  className="w-full h-full object-cover"
                  alt={champion.name}
                />
              </div>
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                  <span className={`px-2.5 py-0.5 rounded-full border text-[8px] font-bold lowercase font-mono ${difficultyColor}`}>
                    {difficultyTranslation[difficultyKey] || difficultyKey}
                  </span>
                  <span className="text-[9px] font-bold text-lo-blue/80 uppercase font-mono tracking-wider">
                    {details?.laneRole || champion.tags.join(" / ")}
                  </span>
                </div>
                <h2 className="text-3xl lg:text-4xl font-serif italic text-lo-gold tracking-tighter">
                  {champion.name}
                </h2>
                <p className="text-lo-silver/75 text-[10px] lg:text-xs uppercase tracking-widest font-mono">
                  {champion.title}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-1 justify-center sm:justify-start text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-cyan-300">
                    {t("modals.codex.damage", { style: capabilities.damageProfile.primaryStyle })}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-lo-silver">
                    {t("modals.codex.range", { range: capabilities.attackRange, type: capabilities.isMelee ? "Melee" : "Ranged" })}
                  </span>
                </div>
              </div>
            </div>

            {/* 5-Role Viability Matrix */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2.5">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                {t('modals.codex.roleViability')}
              </h3>
              <div className="grid grid-cols-5 gap-1.5 font-mono text-center">
                {roleMatrix.map(({ role, assessment }) => {
                  const tone =
                    assessment.tier === "PRIMARY_STANDARD"
                      ? "bg-sky-500/15 border-sky-500/30 text-sky-300"
                      : assessment.tier === "VIABLE_FLEX"
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                      : assessment.tier === "SITUATIONAL_FLEX"
                      ? "bg-cyan-500/15 border-cyan-500/30 text-cyan-300"
                      : assessment.tier === "OFF_META_PLAYABLE"
                      ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                      : "bg-white/5 border-white/10 text-lo-silver/75";
                  return (
                    <div
                      key={role}
                      className={`p-1.5 rounded-lg border ${tone}`}
                      title={assessment.justification}
                    >
                      <div className="text-[8px] font-bold">{role === "SUPPORT" ? "SUP" : role === "JUNGLE" ? "JGL" : role}</div>
                      <div className="text-[11px] font-black tabular-nums">{assessment.flexScore}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pro Meta Competitive Evidence */}
            {proStats && (
              <div className="bg-white/5 border border-lo-gold/25 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" />
                    {t("modals.codex.proEvidence", { count: proStats.n })}
                  </h3>
                  <span className="text-[9px] font-mono text-lo-silver/70">
                    {proStats.reliable ? t('modals.codex.sampleReliable') : t('modals.codex.sampleLimited')}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center font-mono">
                  <div className="p-2 rounded-lg bg-black/35 border border-white/10">
                    <div className="text-[8px] text-lo-silver uppercase">{t('modals.codex.presence')}</div>
                    <div className="text-xs font-bold text-lo-gold">{Math.round(proStats.presence * 100)}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-black/35 border border-white/10">
                    <div className="text-[8px] text-lo-silver uppercase">Pick</div>
                    <div className="text-xs font-bold text-lo-beige">{Math.round(proStats.pickRate * 100)}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-black/35 border border-white/10">
                    <div className="text-[8px] text-lo-silver uppercase">Ban</div>
                    <div className="text-xs font-bold text-rose-300">{Math.round(proStats.banRate * 100)}%</div>
                  </div>
                  <div className="p-2 rounded-lg bg-black/35 border border-white/10">
                    <div className="text-[8px] text-lo-silver uppercase">Winrate*</div>
                    <div className="text-xs font-bold text-emerald-300">{(proStats.winRate * 100).toFixed(1)}%</div>
                  </div>
                </div>
                <p className="text-[9px] text-lo-silver/70 leading-snug">
                  {t("modals.codex.proSource", { source: PRO_SOURCE.label })}
                </p>
              </div>
            )}

            {/* Strategic Attributes Matrix */}
            {details && (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3.5">
                <h3 className="text-[10px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  {t('modals.codex.baseStats')}
                </h3>

                <div className="space-y-3 font-mono text-[9px] text-lo-silver">
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[10px]">
                      <span>{t('modals.codex.baseHealth')}</span>
                      <span className="text-lo-beige font-bold">{details.stats.baseHp} HP</span>
                    </div>
                    <div className="h-1.5 bg-lo-deep rounded-full overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-green-500 rounded-full"
                        style={{ width: `${getStatPercent(details.stats.baseHp, statMax.hp)}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="flex items-center gap-1">
                          <Shield className="w-3 h-3 text-lo-blue" /> {t('modals.codex.armor')}
                        </span>
                        <span className="font-bold text-lo-beige">{details.stats.baseArmor}</span>
                      </div>
                      <div className="h-1 bg-lo-deep rounded-full overflow-hidden border border-white/5">
                        <div
                          className="h-full bg-lo-blue rounded-full"
                          style={{ width: `${getStatPercent(details.stats.baseArmor, statMax.armor)}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="flex items-center gap-1">
                          <Shield className="w-3 h-3 text-purple-400" /> {t('modals.codex.magicResist')}
                        </span>
                        <span className="font-bold text-lo-beige">{details.stats.baseMr}</span>
                      </div>
                      <div className="h-1 bg-lo-deep rounded-full overflow-hidden border border-white/5">
                        <div
                          className="h-full bg-purple-500 rounded-full"
                          style={{ width: `${getStatPercent(details.stats.baseMr, statMax.mr)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between items-center text-[10px]">
                      <span>{t('modals.codex.attackRange')}</span>
                      <span className="text-lo-gold font-bold">{details.stats.attackRange}</span>
                    </div>
                    <div className="h-1.5 bg-lo-deep rounded-full overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-lo-gold rounded-full"
                        style={{ width: `${getStatPercent(details.stats.attackRange, statMax.attackRange)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 font-mono">
                    <span>{t('modals.codex.resource')}</span>
                    <span className="px-2 py-0.5 rounded font-black uppercase text-[8px] tracking-widest bg-white/10 text-lo-beige border border-white/10">
                      {details.stats.resourceType === "Mana" ? t("modals.codex.mana") : details.stats.resourceType === "Energy" ? t("modals.codex.energy") : details.stats.resourceType}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Mechanical Interactions Overview (computed from real kit engine) */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-4">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                {t('modals.codex.mechInteractions')}
              </h3>

              <div className="space-y-3 text-[10px]">
                <div>
                  <div className="text-lo-gold font-bold font-mono tracking-wider uppercase mb-1.5 text-[8.5px]">
                    {t('modals.codex.synergies')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {mechanicalOverview.synergies.length > 0 ? (
                      mechanicalOverview.synergies.map(({ champ, description }) => (
                        <div
                          key={champ.id}
                          title={description}
                          className="flex items-center gap-1 bg-white/5 border border-white/10 p-1.5 rounded-lg pr-2 text-[9px] text-lo-silver"
                        >
                          <img src={getChampIconUrl(champ.id)} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, champ.id)} className="w-4 h-4 rounded-md object-cover" alt={champ.name} />
                          <span>{champ.name}</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-lo-silver/75 italic">{t('modals.codex.synergiesNone')}</span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-green-400 font-bold font-mono tracking-wider uppercase mb-1.5 text-[8.5px]">
                    {t('modals.codex.advantageOver')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {mechanicalOverview.counters.length > 0 ? (
                      mechanicalOverview.counters.map(({ champ, description }) => (
                        <div
                          key={champ.id}
                          title={description}
                          className="flex items-center gap-1 bg-green-500/5 border border-green-500/20 p-1.5 rounded-lg pr-2 text-[9px] text-green-300"
                        >
                          <img src={getChampIconUrl(champ.id)} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, champ.id)} className="w-4 h-4 rounded-md object-cover" alt={champ.name} />
                          <span>{champ.name}</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-lo-silver/75 italic">{t('modals.codex.advantageNone')}</span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-lo-red font-bold font-mono tracking-wider uppercase mb-1.5 text-[8.5px]">
                    {t('modals.codex.threats')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {mechanicalOverview.threats.length > 0 ? (
                      mechanicalOverview.threats.map(({ champ, description }) => (
                        <div
                          key={champ.id}
                          title={description}
                          className="flex items-center gap-1 bg-red-500/5 border border-red-500/20 p-1.5 rounded-lg pr-2 text-[9px] text-red-300"
                        >
                          <img src={getChampIconUrl(champ.id)} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, champ.id)} className="w-4 h-4 rounded-md object-cover" alt={champ.name} />
                          <span>{champ.name}</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-lo-silver/75 italic">{t('modals.codex.threatsNone')}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Data Provenance Transparency */}
            <div className="bg-black/30 border border-white/10 rounded-2xl p-3.5 space-y-1.5 text-[10px] font-mono">
              <div className="flex items-center gap-1.5 text-cyan-300 font-bold uppercase text-[9px]">
                <Database className="w-3.5 h-3.5" />
                {t('modals.codex.provenance')}
              </div>
              <p className="text-lo-silver/80">{t("modals.codex.officialData", { source: provenance.layers.officialData.source, patch: provenance.layers.officialData.patch })}</p>
              <p className="text-lo-silver/80">{t("modals.codex.mechCoverage", { covered: provenance.layers.mechanicalProfiles.coveredCount, total: provenance.layers.mechanicalProfiles.totalCount })}</p>
              <p className="text-amber-300/80">{t('modals.codex.externalStats')}</p>
            </div>
          </div>

          {/* Column B: Abilities description detail cards & Mastery tips (Lg Space 7) */}
          <div className="col-span-1 lg:col-span-7 space-y-6">
            {!details ? (
              <div className="bg-white/5 border border-white/10 rounded-3xl p-10 text-center font-mono text-xs text-lo-gold animate-pulse">
                {t('modals.codex.loading')}
              </div>
            ) : (
              <>
                <div className="bg-white/5 border border-white/15 rounded-3xl p-5 space-y-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5 border-b border-white/5 pb-2">
                    <Brain className="w-4 h-4 text-lo-gold" />
                    {t('modals.codex.abilities')}
                  </h3>

                  <div className="space-y-3.5">
                    {[
                      { key: "P", badge: "bg-indigo-950 border-indigo-400/30 text-indigo-400", data: details.abilities.passive },
                      { key: "Q", badge: "bg-orange-950 border-orange-400/30 text-orange-400", data: details.abilities.q },
                      { key: "W", badge: "bg-emerald-950 border-emerald-400/30 text-emerald-400", data: details.abilities.w },
                      { key: "E", badge: "bg-cyan-950 border-cyan-400/30 text-cyan-400", data: details.abilities.e },
                      { key: "R", badge: "bg-yellow-950 border-lo-gold/40 text-lo-gold", data: details.abilities.r },
                    ].map((ab) => (
                      <div key={ab.key} className="bg-white/5 hover:bg-white/10 p-3 rounded-2xl border border-white/5 transition-all flex gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center border font-mono text-[10px] uppercase font-black shrink-0 ${ab.badge}`}>
                          {ab.key}
                        </div>
                        <div className="min-w-0">
                          <h5 className="text-[10px] font-bold uppercase text-lo-gold">{ab.data.name}</h5>
                          <p className="text-[9px] leading-relaxed text-lo-silver/80 mt-0.5">{ab.data.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-lo-border border border-lo-gold/30 rounded-3xl p-5 space-y-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-lo-gold" />
                    {t('modals.codex.tips')}
                  </h3>
                  <ul className="space-y-3 font-serif">
                    {details.masteryTips.map((tip, i) => (
                      <li key={i} className="text-xs text-lo-silver flex gap-3.5 leading-relaxed">
                        <div className="w-5 h-5 rounded-full bg-lo-gold/10 border border-lo-gold/30 text-lo-gold text-[9.3px] font-mono flex items-center justify-center font-bold shrink-0">
                          {i + 1}
                        </div>
                        <span className="italic">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {canDraft && onSelectAsDraft && (
                  <div className="pt-2">
                    <button
                      onClick={() => {
                        onSelectAsDraft(champion);
                        onClose();
                      }}
                      className="w-full py-4 bg-lo-gold text-lo-deep font-black uppercase tracking-[0.25em] text-xs rounded-2xl hover:bg-white hover:scale-[1.01] active:scale-95 transition-all shadow-[0_0_30px_rgba(155, 140, 255,0.25)] flex items-center justify-center gap-2.5"
                    >
                      <Sparkles className="w-4 h-4" />
                      {t("modals.codex.confirm", { name: champion.name })}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
