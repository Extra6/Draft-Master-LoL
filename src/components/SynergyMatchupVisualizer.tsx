import React, { useState } from 'react';
import { useTranslation } from '../i18n';
import { motion, AnimatePresence } from 'motion/react';
import { DraftState, CompositionAnalysis, Champion, Side, DRAFT_ORDER } from '../types';
import { getChampIconUrl, handleChampIconError } from '../services/lolService';
import { Swords, Sparkles, ShieldCheck, Activity, ArrowRight, Layers, Zap, ShieldAlert, Target, Compass } from 'lucide-react';
import { getPairRelation, detectTeamWinConditions, RelationCategory } from '../utils/relationshipEngine';

interface SynergyMatchupVisualizerProps {
  draft: DraftState;
  analysis: CompositionAnalysis;
  champions: Champion[];
}

export function SynergyMatchupVisualizer({ draft, analysis, champions }: SynergyMatchupVisualizerProps) {
  const { t } = useTranslation();
  const [selectedChampId, setSelectedChampId] = useState<string | null>(null);

  // Helper to match champion safely
  const findChampion = (nameOrId: string | null): Champion | undefined => {
    if (!nameOrId) return undefined;
    return champions.find(
      c => c.id.toLowerCase() === nameOrId.toLowerCase() || 
           c.name.toLowerCase() === nameOrId.toLowerCase()
    );
  };

  const isDraftComplete = draft.turnIndex >= DRAFT_ORDER.length;
  const playerSide = draft.playerSide || 'BLUE';

  const bluePicks = draft.bluePicks.filter(p => p.championId).map(p => ({
    champ: findChampion(p.championId)!,
    role: p.isAssigned !== false ? p.role : null,
    isRoleHidden: p.isAssigned === false,
    side: 'BLUE' as Side
  })).filter(p => p.champ);

  const redPicks = draft.redPicks.filter(p => p.championId).map(p => ({
    champ: findChampion(p.championId)!,
    role: p.isAssigned !== false ? p.role : null,
    isRoleHidden: p.isAssigned === false,
    side: 'RED' as Side
  })).filter(p => p.champ);

  const allPicks = [...bluePicks, ...redPicks];

  // Selected champion details
  const selectedRecord = allPicks.find(p => p.champ.id === selectedChampId);
  const selectedChamp = selectedRecord?.champ;
  const selectedSide = selectedRecord?.side;

  // Find relationships for the selected champion dynamically using relationshipEngine + AI analysis
  const activeSynergies: {
    champA: string;
    champB: string;
    category: RelationCategory;
    intensity: number;
    description: string;
  }[] = [];
  const activeCounters: {
    champA: string;
    champB: string;
    category: RelationCategory;
    isSelfAdvantaged: boolean;
    intensity: number;
    description: string;
  }[] = [];

  if (selectedChampId && selectedChamp) {
    // 1. Calculate same-team synergies
    const sameTeamPicks = selectedSide === 'BLUE' ? bluePicks : redPicks;
    sameTeamPicks.forEach(p => {
      if (p.champ.id !== selectedChampId) {
        const rel = getPairRelation(selectedChamp, p.champ, {
          relationshipType: 'ALLY',
          roleA: selectedRecord?.role,
          roleB: p.role,
          sideA: selectedSide,
          sideB: selectedSide
        });
        if (rel.category === 'SYNERGY' && rel.intensity > 0) {
          activeSynergies.push({
            champA: selectedChamp.name,
            champB: p.champ.name,
            category: 'SYNERGY',
            intensity: rel.intensity,
            description: rel.description
          });
        }
      }
    });

    // 2. Calculate cross-team matchups and threats
    const opposingTeamPicks = selectedSide === 'BLUE' ? redPicks : bluePicks;
    const opposingSide: Side = selectedSide === 'BLUE' ? 'RED' : 'BLUE';
    opposingTeamPicks.forEach(p => {
      const rel = getPairRelation(selectedChamp, p.champ, {
        relationshipType: 'ENEMY',
        roleA: selectedRecord?.role,
        roleB: p.role,
        sideA: selectedSide,
        sideB: opposingSide
      });
      if ((rel.category === 'MATCHUP' || rel.category === 'THREAT') && rel.intensity > 0) {
        const isSelfAdvantaged = rel.advantagedChampId?.toLowerCase() === selectedChamp.id.toLowerCase();
        activeCounters.push({
          champA: selectedChamp.name,
          champB: p.champ.name,
          category: rel.category,
          isSelfAdvantaged,
          intensity: rel.intensity,
          description: rel.description
        });
      }
    });
  }

  // Calculate global active combos & threat vectors for the visual grid dashboard
  const activeTeamCombos: { side: Side; champA: Champion; champB: Champion; title: string; description: string; intensity: number }[] = [];
  const activeThreatVectors: { hunter: Champion; prey: Champion; hunterSide: Side; category: RelationCategory; description: string; intensity: number }[] = [];

  const scanTeamSynergies = (teamPicks: typeof bluePicks, side: Side) => {
    for (let i = 0; i < teamPicks.length; i++) {
      for (let j = i + 1; j < teamPicks.length; j++) {
        const cA = teamPicks[i].champ;
        const cB = teamPicks[j].champ;
        const rel = getPairRelation(cA, cB, {
          relationshipType: 'ALLY',
          roleA: teamPicks[i].role,
          roleB: teamPicks[j].role,
          sideA: side,
          sideB: side
        });
        if (rel.category === 'SYNERGY' && rel.intensity >= 3) {
          activeTeamCombos.push({
            side,
            champA: cA,
            champB: cB,
            title: `${cA.name} + ${cB.name}`,
            description: rel.description,
            intensity: rel.intensity
          });
        }
      }
    }
  };

  scanTeamSynergies(bluePicks, 'BLUE');
  scanTeamSynergies(redPicks, 'RED');

  // Cross-team matchup & threat scanner - guarantees each pair is evaluated once without contradictions
  const processedPairs = new Set<string>();
  bluePicks.forEach(bp => {
    redPicks.forEach(rp => {
      const pairKey = [bp.champ.id, rp.champ.id].sort().join('::');
      if (processedPairs.has(pairKey)) return;
      processedPairs.add(pairKey);

      const rel = getPairRelation(bp.champ, rp.champ, {
        relationshipType: 'ENEMY',
        roleA: bp.role,
        roleB: rp.role,
        sideA: 'BLUE',
        sideB: 'RED'
      });
      if ((rel.category === 'MATCHUP' || rel.category === 'THREAT') && rel.intensity >= 3 && rel.advantagedChampId) {
        const isBlueFavored = rel.advantagedChampId.toLowerCase() === bp.champ.id.toLowerCase();
        const hunter = isBlueFavored ? bp.champ : rp.champ;
        const prey = isBlueFavored ? rp.champ : bp.champ;
        const hunterSide: Side = isBlueFavored ? 'BLUE' : 'RED';

        activeThreatVectors.push({
          hunter,
          prey,
          hunterSide,
          category: rel.category,
          description: rel.description,
          intensity: rel.intensity
        });
      }
    });
  });

  // Calculate composition win conditions (preserving role context to avoid Support split-push artifacts)
  const teamWinConditions = detectTeamWinConditions(
    bluePicks,
    redPicks
  );

  const getIntensityStars = (intensity: number) => {
    return Array.from({ length: 5 }).map((_, i) => (
      <span 
        key={i} 
        className={`inline-block w-1.5 h-1.5 rounded-full mr-0.5 ${
          i < intensity ? 'bg-amber-400 shadow-[0_0_4px_rgba(245,158,11,0.6)]' : 'bg-white/10'
        }`}
      />
    ));
  };

  const hasPicks = allPicks.length > 0;

  return (
    <div id="synergy-matchup-panel" className="bg-[#121217] border border-white/15 rounded-2xl p-5 lg:p-7 shadow-2xl relative overflow-hidden my-6">
      <div className="absolute top-0 right-0 w-80 h-80 bg-radial from-lo-gold/5 via-transparent to-transparent opacity-40 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-radial from-lo-blue/5 via-transparent to-transparent opacity-20 pointer-events-none" />

      {/* Header section with instructions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 border-b border-white/5 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-lo-gold" />
            <h4 className="text-[14px] font-extrabold uppercase tracking-[0.22em] text-lo-gold">{t('labs.syn.title')}</h4>
          </div>
          <p className="text-[11px] text-lo-silver/80 mt-1 max-w-2xl leading-relaxed">
            {t('labs.syn.intro')}
          </p>
        </div>
        {hasPicks && (
          <span className="text-[10px] font-mono uppercase text-lo-gold bg-lo-gold/10 px-3 py-1.5 rounded-lg border border-lo-gold/20 flex items-center gap-2 self-start md:self-center shrink-0 whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5" />
            {t('labs.syn.operativeMatrix')}
          </span>
        )}
      </div>

      {!hasPicks ? (
        <div className="h-60 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-lo-silver/75">
            <Swords className="w-8 h-8" />
          </div>
          <p className="text-[12px] uppercase font-bold tracking-widest text-lo-silver">{t('labs.syn.noPicks')}</p>
          <p className="text-[10px] mt-1.5 text-lo-silver/75 max-w-xs leading-normal">
            {t('labs.syn.noPicksHint')}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          
          {/* Main Network Layout Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            
            {/* Left Column: Blue Team Node List */}
            <div className="lg:col-span-3 space-y-3">
              <div className="flex items-center justify-between px-1 mb-2">
                <span className="text-[10px] font-black uppercase tracking-[0.15em] text-lo-blue flex items-center gap-2">
                  {t('labs.syn.blueLineup')}
                </span>
                <span className="text-[9px] font-mono text-lo-blue bg-lo-blue/10 px-2 py-0.5 rounded border border-lo-blue/20 whitespace-nowrap">{t('labs.syn.blueSideTag')}</span>
              </div>
              
              <div className="space-y-2">
                {draft.bluePicks.map((slot, i) => {
                  const champ = findChampion(slot.championId);
                  const isSelected = champ?.id === selectedChampId;
                  
                  let relationship: 'SYNERGY' | 'COUNTER' | null = null;
                  let intensity = 0;
                  if (selectedChampId && champ && !isSelected) {
                    const syn = activeSynergies.find(s => 
                      findChampion(s.champA)?.id === champ.id || findChampion(s.champB)?.id === champ.id
                    );
                    const ctr = activeCounters.find(s => 
                      findChampion(s.champA)?.id === champ.id || findChampion(s.champB)?.id === champ.id
                    );
                    if (syn) {
                      relationship = 'SYNERGY';
                      intensity = syn.intensity;
                    } else if (ctr) {
                      relationship = 'COUNTER';
                      intensity = ctr.intensity;
                    }
                  }

                  return (
                    <button
                      key={`blue-${slot.championId || 'empty'}-${slot.role || i}-${i}`}
                      onClick={() => champ && setSelectedChampId(isSelected ? null : champ.id)}
                      disabled={!slot.championId}
                      className={`w-full text-left rounded-xl p-2.5 border transition-all flex items-center gap-3 relative overflow-hidden group ${
                        !slot.championId ? 'border-dashed border-white/5 bg-transparent opacity-30 cursor-not-allowed' :
                        isSelected ? 'bg-lo-blue/15 border-lo-blue shadow-[0_0_12px_rgba(0,163,219,0.2)]' :
                        relationship === 'SYNERGY' ? 'bg-emerald-500/5 border-emerald-500/40 hover:border-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.1)]' :
                        relationship === 'COUNTER' ? 'bg-rose-500/5 border-rose-500/40 hover:border-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.1)]' :
                        'bg-white/5 border-white/10 hover:border-lo-silver hover:bg-white/10'
                      }`}
                    >
                      {slot.championId ? (
                        <>
                          <div className="w-11 h-11 rounded-lg overflow-hidden border border-white/10 shrink-0 relative">
                            <img key={slot.championId} src={getChampIconUrl(slot.championId)} alt={slot.championId} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, slot.championId!)} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                            {isSelected && <div className="absolute inset-0 border-2 border-lo-blue rounded-lg z-10" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-extrabold text-lo-beige truncate uppercase tracking-tight">{champ?.name || slot.championId}</div>
                            <div className="text-[8px] font-mono uppercase text-lo-blue mt-0.5 font-bold">
                              {(playerSide === 'BLUE' || isDraftComplete || slot.isAssigned !== false) ? (slot.role || 'FLEX') : t('labs.syn.flexHidden')}
                            </div>
                          </div>
                          
                          {relationship && (
                            <div className={`text-[8px] font-mono font-bold uppercase px-2 py-0.5 rounded flex flex-col items-center shrink-0 ${
                              relationship === 'SYNERGY' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/25' : 'bg-rose-500/20 text-rose-400 border border-rose-500/25'
                            }`}>
                              <span>{relationship}</span>
                              <span className="text-[7px] text-white/50">{t('labs.syn.level', { n: intensity })}</span>
                            </div>
                          )}
                          
                          <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                            isSelected ? 'bg-lo-blue shadow-[0_0_8px_#00a3db]' :
                            relationship === 'SYNERGY' ? 'bg-emerald-500' :
                            relationship === 'COUNTER' ? 'bg-rose-500' : 'bg-transparent'
                          }`} />
                        </>
                      ) : (
                        <div className="flex items-center gap-3 py-1.5 opacity-60">
                          <div className="w-11 h-11 rounded-lg border border-dashed border-white/15 bg-white/5 flex items-center justify-center shrink-0">
                            <span className="text-[10px] text-lo-silver/75 font-mono">?</span>
                          </div>
                          <div className="text-[10px] text-lo-silver/75 font-mono uppercase italic">{t('labs.syn.waitingPick', { n: i + 1 })}</div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Central Interactive Decoder Core Panel */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 flex flex-col justify-between flex-1 min-h-[360px] relative overflow-hidden shadow-inner">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-lo-blue/20 via-lo-gold/30 to-lo-red/20" />
                
                <AnimatePresence mode="wait">
                  {!selectedChampId ? (
                    <motion.div 
                      key="no-selection"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      className="flex flex-col items-center justify-center text-center py-10 flex-grow h-full"
                    >
                      <div className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                        <Activity className="w-6 h-6 text-lo-gold stroke-[1.5]" />
                      </div>
                      <span className="text-[11px] uppercase font-black tracking-[0.2em] text-lo-gold/90 mb-2">{t('labs.syn.selectChamp')}</span>
                      <p className="text-[10px] text-lo-silver/70 leading-relaxed max-w-[280px]">
                        {t('labs.syn.selectChampHint')}
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={selectedChampId}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="flex flex-col flex-grow justify-between gap-5 h-full"
                    >
                      {/* Champion Header card */}
                      <div>
                        <div className="flex items-center gap-4 relative pb-4 border-b border-white/10">
                          <div className="w-14 h-14 rounded-xl overflow-hidden border border-white/15 bg-[#09090c] relative">
                            <img src={getChampIconUrl(selectedChampId)} alt={selectedChampId} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, selectedChampId)} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <div className="text-[13px] font-black text-lo-gold uppercase tracking-wider">{selectedChamp?.name}</div>
                              <span className={`text-[8px] font-black uppercase tracking-[0.1em] px-2 py-0.5 rounded border ${
                                selectedSide === 'BLUE' ? 'bg-lo-blue/15 text-lo-blue border-lo-blue/20' : 'bg-lo-red/15 text-lo-red border-lo-red/20'
                              }`}>
                                {selectedSide === 'BLUE' ? t('labs.syn.blueSideTag') : t('labs.syn.redSideTag')}
                              </span>
                            </div>
                            <div className="text-[10px] text-lo-silver/80 font-serif italic line-clamp-1 mt-0.5">{selectedChamp?.title}</div>
                            
                            <div className="flex flex-wrap gap-2 mt-2 text-[9px] font-mono text-lo-silver/80">
                              <span>
                                {t('labs.syn.roleLabel')}{" "}
                                <strong className="text-lo-gold">
                                  {selectedRecord?.isRoleHidden ? t('labs.syn.flexHidden') : (selectedRecord?.role || "FLEX")}
                                </strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Analysis Lists Scrollbar details */}
                        <div className="mt-4 space-y-4 max-h-[250px] overflow-y-auto custom-scrollbar pr-2">
                          
                          {/* Synergies subsection */}
                          <div>
                            <div className="text-[9px] font-extrabold uppercase tracking-widest text-emerald-400 mb-2.5 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
                              {t('labs.syn.lineupSynergies')}
                            </div>
                            
                            {activeSynergies.length > 0 ? (
                              <div className="space-y-2">
                                {activeSynergies.map((s, idx) => {
                                  const targetName = s.champA.toLowerCase() === selectedChamp?.name.toLowerCase() ? s.champB : s.champA;
                                  const targetChamp = findChampion(targetName);
                                  return (
                                    <div key={idx} className="bg-emerald-500/[0.03] border border-emerald-500/20 hover:border-emerald-500/40 transition-colors p-3 rounded-xl flex gap-3">
                                      {targetChamp && (
                                        <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/10 shrink-0 my-auto">
                                          <img src={getChampIconUrl(targetChamp.id)} alt={targetChamp.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, targetChamp.id)} className="w-full h-full object-cover" />
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between">
                                          <span className="text-[10px] font-black text-lo-beige uppercase tracking-tight truncate">{targetChamp?.name || targetName}</span>
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-[8px] text-lo-silver/75 font-mono">{t('labs.syn.synergy')}</span>
                                            <span className="flex items-center">{getIntensityStars(s.intensity)}</span>
                                          </div>
                                        </div>
                                        <p className="text-[9.5px] text-lo-silver/80 leading-relaxed font-sans mt-1 bg-white/[0.01] p-1.5 rounded border border-white/5">{s.description}</p>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-[9px] text-lo-silver/75 font-mono italic p-2 bg-white/5 border border-white/5 rounded-lg text-center">
                                {t('labs.syn.noDirectCombos')}
                              </p>
                            )}
                          </div>

                          {/* Matchups hazards (counters) section */}
                          <div>
                            <div className="text-[9px] font-extrabold uppercase tracking-widest text-amber-400 mb-2.5 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_#f59e0b]" />
                              {t('labs.syn.rivalThreats')}
                            </div>
                            
                            {activeCounters.length > 0 ? (
                              <div className="space-y-2">
                                {activeCounters.map((s, idx) => {
                                  const isAdvantaged = s.isSelfAdvantaged;
                                  const counterpartName = s.champB;
                                  const counterpartChamp = findChampion(counterpartName);
                                  return (
                                    <div key={idx} className={`border p-3 rounded-xl flex gap-3 hover:bg-white/[0.01] transition-colors ${
                                      isAdvantaged 
                                        ? 'bg-emerald-500/[0.03] border-emerald-500/20 hover:border-emerald-500/35' 
                                        : 'bg-amber-500/[0.03] border-amber-500/20 hover:border-amber-500/35'
                                    }`}>
                                      {counterpartChamp && (
                                        <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/10 shrink-0 my-auto">
                                          <img src={getChampIconUrl(counterpartChamp.id)} alt={counterpartChamp.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, counterpartChamp.id)} className="w-full h-full object-cover" />
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between">
                                          <span className="text-[10px] font-black text-lo-beige uppercase tracking-tight flex items-center gap-1.5">
                                            {isAdvantaged ? (
                                              <>
                                                <Zap className="w-3 h-3 text-emerald-400 shrink-0" />
                                                <span className="text-emerald-300">{t('labs.syn.advantageVs', { name: counterpartChamp?.name || counterpartName })}</span>
                                              </>
                                            ) : (
                                              <>
                                                <ShieldAlert className="w-3 h-3 text-amber-400 shrink-0" />
                                                <span className="text-amber-300">{t('labs.syn.disadvantageVs', { name: counterpartChamp?.name || counterpartName })}</span>
                                              </>
                                            )}
                                          </span>
                                          <div className="flex items-center gap-1.5">
                                            <span className="text-[8px] text-lo-silver/75 font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 bg-white/5 rounded border border-white/10">{s.category}</span>
                                            <span className="flex items-center">{getIntensityStars(s.intensity)}</span>
                                          </div>
                                        </div>
                                        <p className="text-[9.5px] text-lo-silver/80 leading-relaxed font-sans mt-1 bg-white/[0.01] p-1.5 rounded border border-white/5">{s.description}</p>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-[9px] text-lo-silver/75 font-mono italic p-2 bg-white/5 border border-white/5 rounded-lg text-center">
                                {t('labs.syn.noCriticalInteractions')}
                              </p>
                            )}
                          </div>

                        </div>
                      </div>

                      <button 
                        onClick={() => setSelectedChampId(null)}
                        className="w-full text-center py-2 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 hover:text-white text-lo-silver text-[10px] font-bold uppercase tracking-widest transition-all mt-2 cursor-pointer"
                      >
                        {t('labs.syn.clearSummary')}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Right Column: Red Team Node List */}
            <div className="lg:col-span-3 space-y-3">
              <div className="flex items-center justify-between px-1 mb-2">
                <span className="text-[9px] font-mono text-lo-red bg-lo-red/10 px-2 py-0.5 rounded border border-lo-red/20 whitespace-nowrap">{t('labs.syn.redSideTag')}</span>
                <span className="text-[10px] font-black uppercase tracking-[0.15em] text-lo-red flex items-center gap-2">
                  {t('labs.syn.redLineup')}
                </span>
              </div>
              
              <div className="space-y-2">
                {draft.redPicks.map((slot, i) => {
                  const champ = findChampion(slot.championId);
                  const isSelected = champ?.id === selectedChampId;

                  let relationship: 'SYNERGY' | 'COUNTER' | null = null;
                  let intensity = 0;
                  if (selectedChampId && champ && !isSelected) {
                    const syn = activeSynergies.find(s => 
                      findChampion(s.champA)?.id === champ.id || findChampion(s.champB)?.id === champ.id
                    );
                    const ctr = activeCounters.find(s => 
                      findChampion(s.champA)?.id === champ.id || findChampion(s.champB)?.id === champ.id
                    );
                    if (syn) {
                      relationship = 'SYNERGY';
                      intensity = syn.intensity;
                    } else if (ctr) {
                      relationship = 'COUNTER';
                      intensity = ctr.intensity;
                    }
                  }

                  return (
                    <button
                      key={`red-${slot.championId || 'empty'}-${slot.role || i}-${i}`}
                      onClick={() => champ && setSelectedChampId(isSelected ? null : champ.id)}
                      disabled={!slot.championId}
                      className={`w-full text-right rounded-xl p-2.5 border transition-all flex items-center gap-3 relative overflow-hidden group ${
                        !slot.championId ? 'border-dashed border-white/5 bg-transparent opacity-30 cursor-not-allowed' :
                        isSelected ? 'bg-lo-red/15 border-lo-red shadow-[0_0_12px_rgba(238,90,90,0.2)]' :
                        relationship === 'SYNERGY' ? 'bg-emerald-500/5 border-emerald-500/40 hover:border-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.1)]' :
                        relationship === 'COUNTER' ? 'bg-rose-500/5 border-rose-500/40 hover:border-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.1)]' :
                        'bg-white/5 border-white/10 hover:border-lo-silver hover:bg-white/10'
                      }`}
                    >
                      {slot.championId ? (
                        <>
                          <div className={`absolute right-0 top-0 bottom-0 w-1.5 ${
                            isSelected ? 'bg-lo-red shadow-[0_0_8px_#ee5a5a]' : 
                            relationship === 'SYNERGY' ? 'bg-emerald-500' : 
                            relationship === 'COUNTER' ? 'bg-rose-500' : 'bg-transparent'
                          }`} />
                          
                          {relationship && (
                            <div className={`text-[8px] font-mono font-bold uppercase px-2 py-0.5 rounded flex flex-col items-center shrink-0 ${
                              relationship === 'SYNERGY' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/25' : 'bg-rose-500/20 text-rose-400 border border-rose-500/25'
                            }`}>
                              <span>{relationship}</span>
                              <span className="text-[7px] text-white/50">{t('labs.syn.level', { n: intensity })}</span>
                            </div>
                          )}

                          <div className="min-w-0 flex-1 text-right">
                            <div className="text-[11px] font-extrabold text-lo-beige truncate uppercase tracking-tight">{champ?.name || slot.championId}</div>
                            <div className="text-[8px] font-mono uppercase text-lo-red font-bold mt-0.5">
                              {(playerSide === 'RED' || isDraftComplete || slot.isAssigned !== false) ? (slot.role || 'FLEX') : t('labs.syn.flexHidden')}
                            </div>
                          </div>
                          
                          <div className="w-11 h-11 rounded-lg overflow-hidden border border-white/10 shrink-0 relative">
                            <img key={slot.championId} src={getChampIconUrl(slot.championId)} alt={slot.championId} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, slot.championId!)} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                            {isSelected && <div className="absolute inset-0 border-2 border-lo-red rounded-lg z-10" />}
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center justify-end gap-3 py-1.5 opacity-60 w-full">
                          <div className="text-[10px] text-lo-silver/75 font-mono uppercase italic">{t('labs.syn.waitingPick', { n: i + 1 })}</div>
                          <div className="w-11 h-11 rounded-lg border border-dashed border-white/15 bg-white/5 flex items-center justify-center shrink-0">
                            <span className="text-[10px] text-lo-silver/75 font-mono">?</span>
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Expanded Bottom Dashboard: Matchups, Sinergias y Condiciones de Victoria */}
          <div className="border-t border-white/10 pt-6 space-y-6">
            <h5 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-lo-gold flex items-center gap-2">
              <Compass className="w-4 h-4 text-lo-gold" />
              {t('labs.syn.dynamics')}
            </h5>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              
              {/* Synergies detected */}
              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">{t('labs.syn.allySynergies', { n: activeTeamCombos.length })}</span>
                  </div>
                  <span className="text-[8px] font-bold uppercase tracking-wider text-emerald-400/80 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                    {t('labs.syn.tagSynergy')}
                  </span>
                </div>
                
                {activeTeamCombos.length > 0 ? (
                  <div className="space-y-3">
                    {activeTeamCombos.map((combo, idx) => (
                      <div key={idx} className="bg-emerald-500/[0.02] border border-emerald-500/10 p-3 rounded-xl flex items-start gap-3">
                        <div className="flex -space-x-2 border-r border-white/5 pr-2.5 shrink-0">
                          <img src={getChampIconUrl(combo.champA.id)} alt={combo.champA.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, combo.champA.id)} className="w-7 h-7 rounded-md object-cover border border-[#121217]" />
                          <img src={getChampIconUrl(combo.champB.id)} alt={combo.champB.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, combo.champB.id)} className="w-7 h-7 rounded-md object-cover border border-[#121217]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10.5px] font-extrabold text-lo-beige uppercase">{combo.title}</span>
                            <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${
                              combo.side === 'BLUE' ? 'bg-lo-blue/15 text-lo-blue' : 'bg-lo-red/15 text-lo-red'
                            }`}>
                              {t('labs.syn.team', { team: combo.side === 'BLUE' ? t('labs.syn.blue') : t('labs.syn.red') })}
                            </span>
                          </div>
                          <p className="text-[9.5px] text-lo-silver/80 leading-relaxed mt-1">{combo.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[9.5px] text-lo-silver/75 italic p-3 text-center bg-white/[0.02] border border-dashed border-white/5 rounded-xl">
                    {t('labs.syn.noIconicCombos')}
                  </p>
                )}
              </div>

              {/* Counter threats and matchups detected */}
              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
                  <div className="flex items-center gap-2">
                    <Swords className="w-4 h-4 text-amber-400" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">{t('labs.syn.rivalInteractions', { n: activeThreatVectors.length })}</span>
                  </div>
                  <span className="text-[8px] font-bold uppercase tracking-wider text-amber-400/80 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
                    {t('labs.syn.tagMatchup')}
                  </span>
                </div>
                
                {activeThreatVectors.length > 0 ? (
                  <div className="space-y-3">
                    {activeThreatVectors.map((threat, idx) => (
                      <div key={idx} className="bg-amber-500/[0.02] border border-amber-500/10 p-3 rounded-xl flex items-start gap-4">
                        <div className="flex items-center gap-1.5 border-r border-white/5 pr-2 shrink-0">
                          <img src={getChampIconUrl(threat.hunter.id)} alt={threat.hunter.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, threat.hunter.id)} className="w-7 h-7 rounded-md object-cover border border-[#121217]" />
                          <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
                          <img src={getChampIconUrl(threat.prey.id)} alt={threat.prey.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, threat.prey.id)} className="w-7 h-7 rounded-md object-cover border border-[#121217]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 uppercase tracking-wider border border-amber-500/30">
                              {threat.category}
                            </span>
                            <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${
                              threat.hunterSide === 'BLUE' ? 'bg-lo-blue/15 text-lo-blue' : 'bg-lo-red/15 text-lo-red'
                            }`}>
                              {t('labs.syn.sideAdvantage', { team: threat.hunterSide === 'BLUE' ? t('labs.syn.blueF') : t('labs.syn.redF') })}
                            </span>
                          </div>
                          <p className="text-[9.5px] text-lo-silver/80 leading-relaxed mt-1">
                            <span className="font-extrabold text-lo-beige">{threat.hunter.name}</span> vs <span className="font-extrabold text-lo-silver">{threat.prey.name}</span>: {threat.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[9.5px] text-lo-silver/75 italic p-3 text-center bg-white/[0.02] border border-dashed border-white/5 rounded-xl">
                    {t('labs.syn.noDominant')}
                  </p>
                )}
              </div>

            </div>

            {/* Strategic Win Conditions */}
            {teamWinConditions.length > 0 && (
              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-2">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-lo-gold" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-lo-gold">{t('labs.syn.stratWinCons')}</span>
                  </div>
                  <span className="text-[8px] font-bold uppercase tracking-wider text-lo-gold/80 bg-lo-gold/10 border border-lo-gold/20 px-2 py-0.5 rounded">
                    {t('labs.syn.tagWinCon')}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {teamWinConditions.map((cond, idx) => (
                    <div key={idx} className="bg-lo-gold/[0.02] border border-lo-gold/15 p-3.5 rounded-xl">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-black text-lo-beige uppercase">{cond.title}</span>
                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${
                          cond.side === 'BLUE' ? 'bg-lo-blue/15 text-lo-blue' : 'bg-lo-red/15 text-lo-red'
                        }`}>
                          {t('labs.syn.team', { team: cond.side === 'BLUE' ? t('labs.syn.blue') : t('labs.syn.red') })}
                        </span>
                      </div>
                      <p className="text-[9.5px] text-lo-silver/85 leading-relaxed">{cond.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
