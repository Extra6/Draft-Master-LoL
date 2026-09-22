/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { motion } from "motion/react";
import {
  X,
  Shield,
  Zap,
  Sparkles,
  Trophy,
  Brain,
  Info,
  TrendingUp,
} from "lucide-react";
import { Champion } from "../types";
import { getChampionCodexDetails } from "../utils/codexData";
import { getChampIconUrl, getChampionSplash } from "../services/lolService";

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
  const details = getChampionCodexDetails(champion);

  // Stats max ranges for styling percentage bars guide:
  const statMax = {
    hp: 750,
    armor: 50,
    mr: 45,
    attackRange: 650,
  };

  const getStatPercent = (val: number, max: number) => {
    return Math.min(100, Math.max(10, (val / max) * 100));
  };

  const difficultyColor = {
    Easy: "bg-green-500/20 text-green-400 border-green-500/30",
    Medium: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    Hard: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    Extreme: "bg-red-500/20 text-red-400 border-red-500/30",
    Vanguard: "bg-lo-gold/20 text-lo-gold border-lo-gold/30",
  }[details.difficulty] || "bg-lo-gold/20 text-lo-gold border-lo-gold/30";

  const difficultyTranslation: Record<string, string> = {
    Easy: "Fácil",
    Medium: "Medio",
    Hard: "Difícil",
    Extreme: "Extremo",
    Vanguard: "Vanguardia",
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 30 }}
        transition={{ type: "spring", damping: 25, stiffness: 180 }}
        className="relative w-full max-w-5xl bg-lo-deep border border-lo-gold/40 rounded-3xl overflow-hidden shadow-[0_0_60px_rgba(200,170,110,0.15)] my-8"
      >
        {/* Background Artwork Panel */}
        <div className="absolute inset-0 h-[280px] overflow-hidden z-0">
          <img
            src={getChampionSplash(champion.id)}
            alt=""
            className="w-full h-full object-cover object-[center_20%] opacity-25 filter blur-[2px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-lo-deep/80 to-lo-deep" />
        </div>

        {/* Close Button Header */}
        <div className="relative z-10 flex items-center justify-between p-6 pb-0">
          <div className="flex items-center gap-2 px-3 py-1 bg-lo-gold/10 border border-lo-gold/30 rounded-full">
            <Sparkles className="w-3.5 h-3.5 text-lo-gold animate-pulse" />
            <span className="text-[9px] font-bold text-lo-gold uppercase tracking-[0.2em] font-mono">
              CÓDEX COMPETITIVO DE CAMPEONES
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-lo-deep/80 border border-white/10 flex items-center justify-center text-lo-silver hover:text-white hover:border-lo-gold transition-all"
            title="Volver al Draft"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Info Grid Content */}
        <div className="relative z-10 p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 max-h-[80vh] overflow-y-auto custom-scrollbar">
          
          {/* Column A: Left overview & Stats (Lg Space 5) */}
          <div className="col-span-1 lg:col-span-5 space-y-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
              <div className="w-24 h-24 lg:w-32 lg:h-32 rounded-2xl border-2 border-lo-gold overflow-hidden shrink-0 shadow-[0_0_30px_rgba(200,170,110,0.3)] bg-lo-deep">
                <img
                  src={getChampIconUrl(champion.id)}
                  className="w-full h-full object-cover"
                  alt=""
                />
              </div>
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                  <span className={`px-2.5 py-0.5 rounded-full border text-[8px] font-bold lowercase font-mono ${difficultyColor}`}>
                    {difficultyTranslation[details.difficulty] || details.difficulty}
                  </span>
                  <span className="text-[9px] font-bold text-lo-blue/80 uppercase font-mono tracking-wider">
                    {details.laneRole}
                  </span>
                </div>
                <h2 className="text-3xl lg:text-4xl font-serif italic text-lo-gold tracking-tighter">
                  {champion.name}
                </h2>
                <p className="text-lo-silver/60 text-[10px] lg:text-xs uppercase tracking-widest font-mono">
                  {champion.title}
                </p>
                <div className="flex items-center gap-3 mt-1 justify-center sm:justify-start">
                  <span className="text-[10px] text-lo-silver/50">
                    Win Rate: <strong className="text-green-400">{champion.winRate || 50}%</strong>
                  </span>
                  <div className="w-1 h-1 bg-white/10 rounded-full" />
                  <span className="text-[10px] text-lo-silver/50">
                    Pick Rate: <strong className="text-lo-gold">{champion.pickRate || 5}%</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Strategic Attributes Matrix */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3.5">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                Estadísticas Base & Escalado
              </h3>
              
              <div className="space-y-3 font-mono text-[9px] text-lo-silver">
                {/* HP */}
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-[10px]">
                    <span>Vida Base</span>
                    <span className="text-lo-beige font-bold">{details.stats.baseHp} HP</span>
                  </div>
                  <div className="h-1.5 bg-lo-deep rounded-full overflow-hidden border border-white/5">
                    <div 
                      className="h-full bg-green-500 rounded-full" 
                      style={{ width: `${getStatPercent(details.stats.baseHp, statMax.hp)}%` }}
                    />
                  </div>
                </div>

                {/* Armor & MR grid */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[10px]">
                      <span className="flex items-center gap-1">
                        <Shield className="w-3 h-3 text-lo-blue" /> Armadura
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
                        <Shield className="w-3 h-3 text-purple-400" /> Resistencia Mágica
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

                {/* Attack Range */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between items-center text-[10px]">
                    <span>Rango de Ataque</span>
                    <span className="text-lo-gold font-bold">{details.stats.attackRange}</span>
                  </div>
                  <div className="h-1.5 bg-lo-deep rounded-full overflow-hidden border border-white/5">
                    <div 
                      className="h-full bg-lo-gold rounded-full" 
                      style={{ width: `${getStatPercent(details.stats.attackRange, statMax.attackRange)}%` }}
                    />
                  </div>
                </div>

                {/* Resource Type */}
                <div className="flex items-center justify-between pt-1 font-mono">
                  <span>Recurso</span>
                  <span className={`px-2 py-0.5 rounded font-black uppercase text-[8px] tracking-widest ${details.stats.resourceType === "Mana" ? "bg-lo-blue/20 text-[#00a3db] border border-lo-blue/20" : details.stats.resourceType === "Energy" ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/20" : "bg-neutral-800 text-neutral-400 border border-neutral-700"}`}>
                    {details.stats.resourceType === "Mana" ? "Maná" : details.stats.resourceType === "Energy" ? "Energía" : details.stats.resourceType}
                  </span>
                </div>
              </div>
            </div>

            {/* Tactical drafting correlations */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-4">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                Relaciones Estratégicas en Draft
              </h3>
              
              <div className="space-y-3 text-[10px]">
                {/* Synergies */}
                <div>
                  <div className="text-lo-gold font-bold font-mono tracking-wider uppercase mb-1.5 text-[8.5px]">Sinergia Directa:</div>
                  <div className="flex flex-wrap gap-2">
                    {details.synergizesWith.map((c) => {
                      const found = allChampions.find((item) => item.id === c);
                      return found ? (
                        <div key={c} className="flex items-center gap-1 bg-white/5 border border-white/10 p-1.5 rounded-lg pr-2 text-[9px] text-lo-silver hover:border-lo-gold/30 transition-all">
                          <img src={getChampIconUrl(found.id)} className="w-4 h-4 rounded-md object-cover" alt="" />
                          <span>{found.name}</span>
                        </div>
                      ) : null;
                    })}
                  </div>
                </div>

                {/* Strong Against */}
                <div>
                  <div className="text-green-400 font-bold font-mono tracking-wider uppercase mb-1.5 text-[8.5px]">Ventaja Táctica / Counter Sobre:</div>
                  <div className="flex flex-wrap gap-2">
                    {details.counters.map((c) => {
                      const found = allChampions.find((item) => item.id === c);
                      return found ? (
                        <div key={c} className="flex items-center gap-1 bg-green-500/5 border border-green-500/20 p-1.5 rounded-lg pr-2 text-[9px] text-green-300 hover:border-green-400 transition-all">
                          <img src={getChampIconUrl(found.id)} className="w-4 h-4 rounded-md object-cover" alt="" />
                          <span>{found.name}</span>
                        </div>
                      ) : null;
                    })}
                  </div>
                </div>

                {/* Countered By */}
                <div>
                  <div className="text-lo-red font-bold font-mono tracking-wider uppercase mb-1.5 text-[8.5px]">Vulnerable Frente a / Amenazas:</div>
                  <div className="flex flex-wrap gap-2">
                    {details.counteredBy.map((c) => {
                      const found = allChampions.find((item) => item.id === c);
                      return found ? (
                        <div key={c} className="flex items-center gap-1 bg-red-500/5 border border-red-500/20 p-1.5 rounded-lg pr-2 text-[9px] text-red-300 hover:border-red-400 transition-all">
                          <img src={getChampIconUrl(found.id)} className="w-4 h-4 rounded-md object-cover" alt="" />
                          <span>{found.name}</span>
                        </div>
                      ) : null;
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Column B: Abilities description detail cards & Mastery tips (Lg Space 7) */}
          <div className="col-span-1 lg:col-span-7 space-y-6">
            
            {/* Ability Grid Stack */}
            <div className="bg-white/5 border border-white/15 rounded-3xl p-5 space-y-4">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5 border-b border-white/5 pb-2">
                <Brain className="w-4 h-4 text-lo-gold animate-pulse" />
                Habilidades & Mecánicas del Kit
              </h3>
              
              <div className="space-y-3.5">
                {/* Passive */}
                <div className="bg-white/5 hover:bg-white/10 p-3 rounded-2xl border border-white/5 transition-all flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-950 flex items-center justify-center border border-indigo-400/30 text-indigo-400 font-mono text-[10px] uppercase font-black shrink-0">
                    P
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-[10px] font-bold uppercase text-lo-gold">{details.abilities.passive.name}</h5>
                    <p className="text-[9px] leading-relaxed text-lo-silver/80 mt-0.5">{details.abilities.passive.description}</p>
                  </div>
                </div>

                {/* Q */}
                <div className="bg-white/5 hover:bg-white/10 p-3 rounded-2xl border border-white/5 transition-all flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-orange-950 flex items-center justify-center border border-orange-400/30 text-orange-400 font-mono text-[10px] uppercase font-black shrink-0">
                    Q
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-[10px] font-bold uppercase text-lo-gold">{details.abilities.q.name}</h5>
                    <p className="text-[9px] leading-relaxed text-lo-silver/80 mt-0.5">{details.abilities.q.description}</p>
                  </div>
                </div>

                {/* W */}
                <div className="bg-white/5 hover:bg-white/10 p-3 rounded-2xl border border-white/5 transition-all flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-950 flex items-center justify-center border border-emerald-400/30 text-emerald-400 font-mono text-[10px] uppercase font-black shrink-0">
                    W
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-[10px] font-bold uppercase text-lo-gold">{details.abilities.w.name}</h5>
                    <p className="text-[9px] leading-relaxed text-lo-silver/80 mt-0.5">{details.abilities.w.description}</p>
                  </div>
                </div>

                {/* E */}
                <div className="bg-white/5 hover:bg-white/10 p-3 rounded-2xl border border-white/5 transition-all flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-cyan-950 flex items-center justify-center border border-cyan-400/30 text-cyan-400 font-mono text-[10px] uppercase font-black shrink-0">
                    E
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-[10px] font-bold uppercase text-lo-gold">{details.abilities.e.name}</h5>
                    <p className="text-[9px] leading-relaxed text-lo-silver/80 mt-0.5">{details.abilities.e.description}</p>
                  </div>
                </div>

                {/* Ultimate */}
                <div className="bg-lo-gold/5 hover:bg-lo-gold/10 p-3.5 rounded-2xl border border-lo-gold/20 transition-all flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-yellow-950 flex items-center justify-center border border-lo-gold/40 text-lo-gold font-mono text-[10px] uppercase font-black shrink-0 shadow-[0_0_10px_rgba(200,170,110,0.2)]">
                    R
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-[10px] font-black uppercase text-lo-gold">{details.abilities.r.name}</h5>
                    <p className="text-[9px] leading-relaxed text-lo-silver/80 mt-0.5">{details.abilities.r.description}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Coach Mastery Directives */}
            <div className="bg-lo-border border border-lo-gold/30 rounded-3xl p-5 space-y-4">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-lo-gold font-mono flex items-center gap-1.5">
                <Info className="w-4 h-4 text-lo-gold animate-bounce" />
                Consejos Clave del Coach Táctico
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

            {/* Draft lock in option directly from details codex */}
            {canDraft && onSelectAsDraft && (
              <div className="pt-2">
                <button
                  onClick={() => {
                    onSelectAsDraft(champion);
                    onClose();
                  }}
                  className="w-full py-4 bg-lo-gold text-lo-deep font-black uppercase tracking-[0.25em] text-xs rounded-2xl hover:bg-white hover:scale-[1.01] active:scale-95 transition-all shadow-[0_0_30px_rgba(200,170,110,0.25)] flex items-center justify-center gap-2.5"
                >
                  <Sparkles className="w-4 h-4 animate-spin-slow" />
                  Confirmar {champion.name} en el Tablero
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
