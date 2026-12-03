/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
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
  const [role, setRole] = useState<Role>('TOP');
  const [enemyChampionId, setEnemyChampionId] = useState<string>(() => {
    return allChampions.find((c) => c.id === 'Aatrox')?.id || allChampions[0]?.id || 'Aatrox';
  });
  const [allyBotPartnerId, setAllyBotPartnerId] = useState<string>('');
  const [enemyBotPartnerId, setEnemyBotPartnerId] = useState<string>('');
  const [enemySearch, setEnemySearch] = useState<string>('');
  const [selectedCandidate, setSelectedCandidate] = useState<CounterpickLabCandidate | null>(null);

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  const isBotLane = role === 'ADC' || role === 'SUPPORT';

  const filteredEnemyList = useMemo(() => {
    const q = enemySearch.trim().toLowerCase();
    return allChampions
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      .slice(0, 40);
  }, [allChampions, enemySearch]);

  const candidates = useMemo(() => {
    const res = findCounterpicksDeterministic({
      role,
      enemyChampionId,
      allyBotPartnerId: isBotLane && allyBotPartnerId ? allyBotPartnerId : undefined,
      enemyBotPartnerId: isBotLane && enemyBotPartnerId ? enemyBotPartnerId : undefined,
      limit: 12,
    });
    return res;
  }, [role, enemyChampionId, isBotLane, allyBotPartnerId, enemyBotPartnerId]);

  const activeCandidate =
    selectedCandidate && candidates.some((c) => c.champion.id === selectedCandidate.champion.id)
      ? selectedCandidate
      : candidates[0] || null;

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
      aria-label="Laboratorio de Counterpicks Directos"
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
                Laboratorio de Counterpicks Directos
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-widest text-lo-silver/75">
                Evaluación 100% Determinista sobre 173 Campeones · Rango, Ventajas de Kit y Presión de Línea
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar laboratorio de counterpicks"
            className="p-2 rounded-full hover:bg-white/10 text-lo-silver transition-colors"
            title="Cerrar laboratorio"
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
                1. Carril del Enfrentamiento
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_ROLES.map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      setRole(r);
                      setSelectedCandidate(null);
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
                      Tu Compañero ({role === 'ADC' ? 'SUPPORT' : 'ADC'})
                    </label>
                    <select
                      value={allyBotPartnerId}
                      onChange={(e) => setAllyBotPartnerId(e.target.value)}
                      className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-[11px] text-lo-beige"
                    >
                      <option value="">Opcional / Desconocido</option>
                      {allChampions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-mono uppercase text-lo-silver/70 block mb-1">
                      Par Rival ({role === 'ADC' ? 'SUPPORT' : 'ADC'})
                    </label>
                    <select
                      value={enemyBotPartnerId}
                      onChange={(e) => setEnemyBotPartnerId(e.target.value)}
                      className="w-full bg-black/40 border border-white/15 rounded-lg px-2 py-1.5 text-[11px] text-lo-beige"
                    >
                      <option value="">Opcional / Desconocido</option>
                      {allChampions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Enemy Target */}
            <div className="lg:col-span-8 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
                  2. Campeón Rival en {role}:{' '}
                  <span className="text-[#ee5a5a]">{enemyChamp?.name}</span>
                </label>
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-lo-silver/75 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={enemySearch}
                    onChange={(e) => setEnemySearch(e.target.value)}
                    placeholder="Filtrar rival..."
                    className="w-full bg-black/40 border border-white/15 rounded-lg pl-8 pr-2 py-1 text-[11px] text-lo-beige focus:outline-none focus:border-lo-gold/50"
                  />
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-2 custom-scrollbar">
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
                        alt={c.name}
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
              <div className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
                Mejores Respuestas Deterministas en {role} vs {enemyChamp?.name}
              </div>
              <div className="space-y-2 max-h-[52vh] overflow-y-auto custom-scrollbar pr-1">
                {candidates.map((cand, idx) => {
                  const isSelected = activeCandidate?.champion.id === cand.champion.id;
                  const scoreColor =
                    cand.laneValue >= 62
                      ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10'
                      : cand.laneValue >= 52
                      ? 'text-lo-gold border-lo-gold/30 bg-lo-gold/10'
                      : 'text-amber-300 border-amber-500/30 bg-amber-500/10';
                  return (
                    <button
                      key={cand.champion.id}
                      onClick={() => setSelectedCandidate(cand)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center gap-3 ${
                        isSelected
                          ? 'bg-lo-gold/15 border-lo-gold shadow-[0_0_18px_rgba(200,170,110,0.2)]'
                          : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <span className="text-xs font-mono font-bold text-lo-silver/75 w-5">
                        #{idx + 1}
                      </span>
                      <img
                        src={getChampIconUrl(cand.champion.id)}
                        alt={cand.champion.name}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, cand.champion.id)}
                        className="w-10 h-10 rounded-lg border border-lo-gold/30 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-lo-beige truncate">
                            {cand.champion.name}
                          </span>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-lo-silver">
                            {cand.counterVerdictLabel ?? cand.viabilityTier}
                          </span>
                        </div>
                        <div className="text-[10px] text-lo-silver/75 truncate">
                          {cand.advantages[0] || cand.matchupExplanation}
                        </div>
                        {cand.mechanicalEdges.length > 0 && (
                          <div className="text-[9px] font-mono text-emerald-300 mt-0.5">
                            +{cand.mechanicalEdges.length} ventaja(s) mecánica(s) de kit
                          </div>
                        )}
                      </div>
                      <div className={`px-2.5 py-1 rounded-lg border font-mono text-xs font-bold ${scoreColor}`}>
                        {cand.laneValue}/100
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
                        alt={activeCandidate.champion.name}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, activeCandidate.champion.id)}
                        className="w-12 h-12 rounded-xl border border-lo-gold/40"
                      />
                      <div>
                        <h3 className="text-base font-serif italic text-lo-gold">
                          {activeCandidate.champion.name} ({role}) vs {enemyChamp?.name}
                        </h3>
                        <div className="flex flex-wrap gap-2 text-[10px] font-mono text-lo-silver">
                          <span>Veredicto: {activeCandidate.counterVerdictLabel ?? activeCandidate.verdict} · {activeCandidate.viabilityTier}</span>
                          <span>·</span>
                          <span>Volatilidad: {activeCandidate.volatility}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-mono font-bold text-lo-gold">
                        {activeCandidate.laneValue}
                      </div>
                      <div className="text-[9px] font-mono uppercase text-lo-silver/70">
                        Valor de Línea
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-lo-beige/90 leading-relaxed font-serif italic bg-black/30 p-3 rounded-xl border border-white/5">
                    {activeCandidate.matchupExplanation}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-emerald-500/[0.06] border border-emerald-500/20 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-emerald-300 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ventajas en Emparejamiento
                      </div>
                      <ul className="space-y-1 text-[11px] text-lo-beige/85">
                        {(activeCandidate.advantages.length > 0
                          ? activeCandidate.advantages
                          : ['Estabilidad base sin déficit estructural crítico.']
                        ).map((adv, i) => (
                          <li key={i}>• {adv}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-amber-500/[0.06] border border-amber-500/20 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-300 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" /> Riesgos y Fricciones
                      </div>
                      <ul className="space-y-1 text-[11px] text-lo-beige/85">
                        {(activeCandidate.disadvantages.length > 0
                          ? activeCandidate.disadvantages
                          : ['Sin vulnerabilidades críticas confirmadas en línea directa.']
                        ).map((dis, i) => (
                          <li key={i}>• {dis}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {activeCandidate.mechanicalEdges.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-lo-gold font-bold">
                        <Sparkles className="w-3.5 h-3.5" /> Interacciones Mecánicas Favorables
                      </div>
                      <div className="space-y-1.5">
                        {activeCandidate.mechanicalEdges.map((edge, eIdx) => (
                          <div
                            key={eIdx}
                            className="p-2.5 rounded-lg bg-black/35 border border-white/10 text-[11px] text-lo-beige/90"
                          >
                            <span className="font-mono text-[10px] text-lo-gold uppercase block mb-0.5">
                              {edge.sourceAbility || edge.interactionType.replace(/_/g, ' ')} (
                              {edge.isConditional ? 'Condicional' : 'Confirmada'})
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
                        <Shield className="w-3.5 h-3.5" /> Cómo Ejecutar y Responder al Counterplay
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
                  Selecciona un campeón rival para calcular sus counterpicks viables en {role}.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
