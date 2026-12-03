/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import {
  X,
  Search,
  Sparkles,
  Swords,
  Shield,
  Plus,
  Trash2,
  GitBranch,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ArrowLeftRight,
} from 'lucide-react';
import { Champion, Role } from '../types';
import { getChampIconUrl, handleChampIconError } from '../services/lolService';
import { ALL_ROLES, getChampionRoleProfile } from '../utils/championRoles';
import { getChampionCapabilities } from '../utils/championCapabilities';
import { getAbilityEffectProfile } from '../utils/abilityEffectProfiles';
import {
  evaluateAllMechanicalInteractions,
  MechanicalInteractionResult,
} from '../utils/mechanicalInteractions';

interface MechanicalLabModalProps {
  isOpen: boolean;
  onClose: () => void;
  allChampions: Champion[];
}

interface LabSlot {
  champion: Champion;
  side: 'ALLY' | 'ENEMY';
  role: Role;
}

const INTERACTION_TYPE_LABELS: Record<string, string> = {
  MECHANICAL_UPGRADE: 'Mejora Mecánica de Kit',
  STATE_REACTION: 'Reacción a Estado Aplicado',
  TERRAIN_COMBO: 'Combo con Terreno Creado',
  DUAL_POKE_SIEGE: 'Asedio y Desgaste Dual',
  SPELL_SHIELD_COUNTER: 'Absorción por Escudo Antihechizos',
  BASIC_ATTACK_DENIAL: 'Negación de Ataques Básicos',
  BLIND_ANTI_ATTACK: 'Ceguera contra Ataques Básicos',
  CC_IMMUNITY_COUNTER: 'Inmunidad / Ruptura de CC',
  SILENCE_CHANNEL_INTERRUPT: 'Silencio sobre Canalización',
  SILENCE_LINEAR_CHARGE: 'Silencio sobre Carga Lineal',
  PERIMETER_STUN_VS_CHARGE: 'Aturdimiento Perimetral vs Carga',
  ALLY_RESCUE_VS_SUPPRESSION: 'Rescate Aliado contra Supresión',
  RANGE_SPACING_ADVANTAGE: 'Ventaja de Rango y Espaciado',
  GROUNDING_ANTI_DASH: 'Anclaje / Zona Anti-Desplazamiento',
  PROJECTILE_INTERCEPTION: 'Muro Interceptor de Proyectiles',
  INVULNERABILITY_BURST_COUNTER: 'Invulnerabilidad contra Ráfaga',
  UNTARGETABILITY_ACCESS: 'Intargetabilidad y Esquive',
  TRUE_SIGHT_STEALTH_REVEAL: 'Visión Verdadera vs Sigilo',
  RESISTANCE_SHRED_TANK: 'Reducción de Resistencias',
  PERCENT_TRUE_DAMAGE_COUNTER: 'Daño Porcentual / Verdadero',
  TANK_BUSTING_COUNTER: 'Perforación Anti-Tanques',
  ANTI_HEAL_COUNTER: 'Heridas Graves / Anti-Curación',
  MOBILITY_RESET_INTERRUPTION: 'Corte de Resets / Movilidad',
  BRUSH_CREATION_LEAP_SYNERGY: 'Sinergia Maleza + Salto',
  BALL_DELIVERY_SYNERGY: 'Entrega de Esfera / Iniciación',
  RAPID_ON_HIT_SYNERGY: 'Sinergia Rápida de Impacto',
  CONCUSSIVE_STACKING_SYNERGY: 'Acumulación de Cargas Aturdidoras',
  RANGE_EXTENSION_SYNERGY: 'Extensión de Alcance',
  RANGE_AMPLIFICATION_SYNERGY: 'Amplificación de Alcance',
  TETHERED_DELIVERY_SYNERGY: 'Entrega Vinculada',
  DEATH_DELAY_CHAIN_SYNERGY: 'Cadena de Prevención de Muerte',
  ENCHANTER_HYPERCARRY_SYNERGY: 'Sinergia Encantador + Hipercarry',
  LOVERS_DUO_SYNERGY: 'Sinergia de Dúo Dedicado',
  LOCK_AND_BURST_SYNERGY: 'Fijación de Objetivo + Ráfaga',
  AOE_WOMBO_SYNERGY: 'Wombo Combo en Área',
  ULTIMATE_STEAL_THREAT: 'Robo Estratégico de Definitiva',
  POINT_CLICK_DIVE_THREAT: 'Iniciación Dirigida a Retaguardia',
  POINT_CLICK_SKIRMISHER_LOCKDOWN: 'Fijación Puntual vs Movilidad',
  MOBILITY_COUNTER: 'Control sobre Desplazamientos',
  CHANNEL_INTERRUPT: 'Interrupción de Canalización',
  SHIELD_BREAK_COUNTER: 'Ruptura de Escudos',
  BACKLINE_DIVE_THREAT: 'Acceso Directo a Retaguardia',
  GLOBAL_INTERVENTION_COUNTER: 'Respuesta Global de Mapa',
};

function formatInteractionType(type: string): string {
  return INTERACTION_TYPE_LABELS[type] || type.replace(/_/g, ' ');
}

export default function MechanicalLabModal({
  isOpen,
  onClose,
  allChampions,
}: MechanicalLabModalProps) {
  const [slots, setSlots] = useState<LabSlot[]>(() => {
    const yasuo = allChampions.find((c) => c.id === 'Yasuo') || allChampions[0];
    const malphite = allChampions.find((c) => c.id === 'Malphite') || allChampions[1];
    const poppy = allChampions.find((c) => c.id === 'Poppy') || allChampions[2];
    const initial: LabSlot[] = [];
    if (yasuo) initial.push({ champion: yasuo, side: 'ALLY', role: 'MID' });
    if (malphite) initial.push({ champion: malphite, side: 'ALLY', role: 'TOP' });
    if (poppy) initial.push({ champion: poppy, side: 'ENEMY', role: 'JUNGLE' });
    return initial;
  });

  const [search, setSearch] = useState('');
  const [pendingSide, setPendingSide] = useState<'ALLY' | 'ENEMY'>('ENEMY');
  const [filterMode, setFilterMode] = useState<'ALL' | 'CONFIRMED' | 'CONDITIONAL'>('ALL');

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    const chosenIds = new Set(slots.map((s) => s.champion.id));
    return allChampions
      .filter((c) => !chosenIds.has(c.id))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      .slice(0, 24);
  }, [allChampions, search, slots]);

  const pairwiseInteractions = useMemo(() => {
    const pairs: {
      slotA: LabSlot;
      slotB: LabSlot;
      relationshipType: 'ALLY' | 'ENEMY';
      interactions: MechanicalInteractionResult[];
    }[] = [];

    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const slotA = slots[i];
        const slotB = slots[j];
        const relationshipType: 'ALLY' | 'ENEMY' = slotA.side === slotB.side ? 'ALLY' : 'ENEMY';
        const raw = evaluateAllMechanicalInteractions(slotA.champion, slotB.champion, {
          relationshipType,
          roleA: slotA.role,
          roleB: slotB.role,
        });
        const filtered = raw.filter((rel) => {
          if (filterMode === 'CONFIRMED') return !rel.isConditional;
          if (filterMode === 'CONDITIONAL') return Boolean(rel.isConditional);
          return true;
        });
        pairs.push({
          slotA,
          slotB,
          relationshipType,
          interactions: filtered,
        });
      }
    }
    return pairs;
  }, [slots, filterMode]);

  const totalConfirmed = useMemo(
    () =>
      pairwiseInteractions.reduce(
        (acc, p) => acc + p.interactions.filter((i) => !i.isConditional).length,
        0
      ),
    [pairwiseInteractions]
  );

  const totalConditional = useMemo(
    () =>
      pairwiseInteractions.reduce(
        (acc, p) => acc + p.interactions.filter((i) => Boolean(i.isConditional)).length,
        0
      ),
    [pairwiseInteractions]
  );

  if (!isOpen) return null;

  const handleAddChampion = (champ: Champion) => {
    if (slots.length >= 6) return;
    const prof = getChampionRoleProfile(champ.id);
    setSlots((prev) => [...prev, { champion: champ, side: pendingSide, role: prof.primaryRole }]);
  };

  return (
    <div
      id="mechanical-lab-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Laboratorio de Mecánicas e Interacciones"
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} tabIndex={-1} className="w-full max-w-6xl max-h-[92vh] bg-lo-deep border border-lo-gold/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-lo-beige">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lo-gold/20 flex items-center justify-between bg-black/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-lo-gold/15 border border-lo-gold/30 flex items-center justify-center text-lo-gold">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif italic text-lo-gold">
                Laboratorio de Mecánicas e Interacciones
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-widest text-lo-silver/75">
                Cadena Causal Determinista · Campeón → Habilidad → Efecto → Condición → Consecuencia
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar laboratorio de mecánicas"
            className="p-2 rounded-full hover:bg-white/10 text-lo-silver transition-colors"
            title="Cerrar laboratorio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar">
          {/* Top bar: selected slots + add champion selector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Active Slots */}
            <div className="lg:col-span-7 bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
                  Sujetos de Análisis ({slots.length}/6)
                </span>
                <div className="flex items-center gap-2 text-[10px] font-mono">
                  <button
                    type="button"
                    onClick={() =>
                      setSlots((prev) =>
                        prev.map((s) => ({ ...s, side: s.side === 'ALLY' ? 'ENEMY' : 'ALLY' }))
                      )
                    }
                    disabled={slots.length === 0}
                    className="px-2 py-0.5 rounded bg-white/5 border border-white/15 hover:border-lo-gold/50 text-lo-silver hover:text-lo-gold flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors"
                    title="Invertir bandos Aliado ↔ Rival"
                  >
                    <ArrowLeftRight className="w-3 h-3" /> Invertir
                  </button>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                    Confirmadas: {totalConfirmed}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">
                    Condicionales: {totalConditional}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {slots.map((slot, idx) => {
                  const caps = getChampionCapabilities(slot.champion.id);
                  const eff = getAbilityEffectProfile(slot.champion.id, slot.champion.name);
                  return (
                    <div
                      key={slot.champion.id}
                      className={`p-3 rounded-xl border flex flex-col gap-2 ${
                        slot.side === 'ALLY'
                          ? 'bg-lo-blue/10 border-lo-blue/30'
                          : 'bg-lo-red/10 border-lo-red/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={getChampIconUrl(slot.champion.id)}
                            alt={slot.champion.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleChampIconError(e, slot.champion.id)}
                            className="w-9 h-9 rounded-lg border border-lo-gold/30 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-lo-beige truncate">
                              {slot.champion.name}
                            </div>
                            <div className="text-[9px] font-mono text-lo-silver/70">
                              Rango {caps.attackRange} · {caps.isMelee ? 'Mele' : 'Rango'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSlots((prev) => prev.filter((_, i) => i !== idx))}
                          disabled={slots.length <= 2}
                          aria-label={`Quitar a ${slot.champion.name} del análisis`}
                          className="p-1.5 rounded-lg hover:bg-white/10 text-lo-silver disabled:opacity-25"
                          title="Quitar campeón (mínimo 2)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                        <div className="flex gap-1">
                          {(['ALLY', 'ENEMY'] as const).map((side) => (
                            <button
                              key={side}
                              onClick={() =>
                                setSlots((prev) =>
                                  prev.map((s, i) => (i === idx ? { ...s, side } : s))
                                )
                              }
                              className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${
                                slot.side === side
                                  ? side === 'ALLY'
                                    ? 'bg-lo-blue text-white border-lo-blue'
                                    : 'bg-lo-red text-white border-lo-red'
                                  : 'bg-white/5 text-lo-silver border-white/10'
                              }`}
                            >
                              {side === 'ALLY' ? 'Aliado' : 'Rival'}
                            </button>
                          ))}
                        </div>
                        <select
                          value={slot.role}
                          onChange={(e) =>
                            setSlots((prev) =>
                              prev.map((s, i) =>
                                i === idx ? { ...s, role: e.target.value as Role } : s
                              )
                            )
                          }
                          className="bg-black/40 border border-white/15 rounded px-1.5 py-0.5 text-[10px] font-mono text-lo-gold"
                        >
                          {ALL_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Mechanical summary tags */}
                      <div className="flex flex-wrap gap-1">
                        {eff.appliesStates.slice(0, 3).map((st, sIdx) => (
                          <span
                            key={sIdx}
                            className="text-[9px] px-1.5 py-0.5 rounded bg-black/35 border border-white/10 text-lo-silver"
                            title={st.description}
                          >
                            {st.abilityKey}: {st.state}
                          </span>
                        ))}
                        {eff.antiDash && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300">
                            {eff.antiDash.abilityKey}: Anti-Dash
                          </span>
                        )}
                        {eff.projectileWall && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
                            {eff.projectileWall.abilityKey}: Muro Proyectiles
                          </span>
                        )}
                        {eff.ccImmunity && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 text-purple-300">
                            {eff.ccImmunity.abilityKey}: Inmunidad CC
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Champion picker */}
            <div className="lg:col-span-5 bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
                  Añadir Campeón
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => setPendingSide('ALLY')}
                    className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${
                      pendingSide === 'ALLY'
                        ? 'bg-lo-blue/25 border-lo-blue text-[#00a3db]'
                        : 'bg-white/5 border-white/10 text-lo-silver'
                    }`}
                  >
                    + Aliado
                  </button>
                  <button
                    onClick={() => setPendingSide('ENEMY')}
                    className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${
                      pendingSide === 'ENEMY'
                        ? 'bg-lo-red/25 border-lo-red text-[#ee5a5a]'
                        : 'bg-white/5 border-white/10 text-lo-silver'
                    }`}
                  >
                    + Rival
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-lo-silver/75 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar campeón por nombre..."
                  className="w-full bg-black/40 border border-white/15 rounded-xl pl-8 pr-3 py-2 text-xs text-lo-beige focus:outline-none focus:border-lo-gold/50"
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                {filteredRoster.map((c) => (
                  <button
                    key={c.id}
                    disabled={slots.length >= 6}
                    onClick={() => handleAddChampion(c)}
                    className="flex items-center gap-1.5 p-1.5 rounded-lg bg-white/5 border border-white/10 hover:border-lo-gold/50 text-left disabled:opacity-40 transition-all"
                  >
                    <img
                      src={getChampIconUrl(c.id)}
                      alt={c.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleChampIconError(e, c.id)}
                      className="w-6 h-6 rounded shrink-0"
                    />
                    <span className="text-[10px] truncate text-lo-beige">{c.name}</span>
                    <Plus className="w-3 h-3 text-lo-gold ml-auto shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Epistemic Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/10 py-3">
            <div className="flex items-center gap-2 text-xs text-lo-gold font-mono uppercase tracking-wider">
              <GitBranch className="w-4 h-4" />
              Matriz de Cadenas Causales Verificadas
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Todas' },
                  { id: 'CONFIRMED', label: 'Solo Confirmadas' },
                  { id: 'CONDITIONAL', label: 'Solo Condicionales' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-3 py-1 rounded-lg text-[10px] font-mono font-bold uppercase border transition-all ${
                    filterMode === tab.id
                      ? 'bg-lo-gold text-lo-deep border-lo-gold'
                      : 'bg-white/5 text-lo-silver border-white/10 hover:border-white/20'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pairwise Interaction Chains */}
          <div className="space-y-4">
            {pairwiseInteractions.map((pair, pIdx) => (
              <div
                key={pIdx}
                className="bg-white/[0.025] border border-white/10 rounded-2xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <img
                        src={getChampIconUrl(pair.slotA.champion.id)}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, pair.slotA.champion.id)}
                        className="w-7 h-7 rounded-md border border-white/20"
                        alt={pair.slotA.champion.name}
                      />
                      <span className="text-xs font-bold text-lo-beige">
                        {pair.slotA.champion.name} ({pair.slotA.role})
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-lo-gold px-2 py-0.5 rounded bg-lo-gold/10 border border-lo-gold/30">
                      {pair.relationshipType === 'ALLY' ? 'SINERGIA ALIADA' : 'DUELO / COUNTER'}
                    </span>
                    <div className="flex items-center gap-2">
                      <img
                        src={getChampIconUrl(pair.slotB.champion.id)}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, pair.slotB.champion.id)}
                        className="w-7 h-7 rounded-md border border-white/20"
                        alt={pair.slotB.champion.name}
                      />
                      <span className="text-xs font-bold text-lo-beige">
                        {pair.slotB.champion.name} ({pair.slotB.role})
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-lo-silver/70">
                    {pair.interactions.length} interacción(es) detectada(s)
                  </span>
                </div>

                {pair.interactions.length === 0 ? (
                  <p className="text-xs text-lo-silver/75 italic">
                    No hay interacciones mecánicas críticas registradas bajo este filtro entre{' '}
                    {pair.slotA.champion.name} y {pair.slotB.champion.name}; su interacción depende de
                    estadísticas de carril y posicionamiento estándar.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {pair.interactions.map((rel, rIdx) => {
                      const isCond = Boolean(rel.isConditional);
                      const actorName = rel.advantagedChampId || pair.slotA.champion.name;
                      return (
                        <div
                          key={rIdx}
                          className={`p-3 rounded-xl border space-y-2 ${
                            isCond
                              ? 'bg-amber-500/[0.06] border-amber-500/25'
                              : 'bg-emerald-500/[0.06] border-emerald-500/25'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {isCond ? (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              )}
                              <span className="text-xs font-bold text-lo-gold">
                                {formatInteractionType(rel.interactionType)}
                              </span>
                              <span
                                className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border ${
                                  isCond
                                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                }`}
                              >
                                {isCond ? 'Condicional' : 'Confirmada en Kit'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] font-mono text-lo-silver">
                              <span>Intensidad: {rel.intensity}/5</span>
                              <span>·</span>
                              <span>Peso: {rel.strategicWeight || 'MODERATE'}</span>
                              {rel.phaseScope && (
                                <>
                                  <span>·</span>
                                  <span>Fase: {rel.phaseScope}</span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* 7-step causal chain grid */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
                            <div className="bg-black/30 rounded-lg p-2 border border-white/5">
                              <span className="text-[9px] font-mono uppercase text-lo-silver/75 block">
                                Campeón → Habilidad → Efecto
                              </span>
                              <span className="text-lo-beige font-semibold">
                                {actorName} ({rel.sourceAbility || 'Kit Base'})
                              </span>
                            </div>
                            <div className="bg-black/30 rounded-lg p-2 border border-white/5">
                              <span className="text-[9px] font-mono uppercase text-lo-silver/75 block">
                                Condición / Mecánica Objetivo
                              </span>
                              <span className="text-lo-beige">
                                {rel.conditionalityDescription ||
                                  rel.targetCapability ||
                                  'Activación directa de habilidad sobre el objetivo'}
                              </span>
                            </div>
                            <div className="bg-black/30 rounded-lg p-2 border border-white/5">
                              <span className="text-[9px] font-mono uppercase text-lo-silver/75 block">
                                Frecuencia y Evitabilidad
                              </span>
                              <span className="text-lo-beige">
                                {rel.frequency || 'ROTATIONAL'}
                                {rel.avoidability ? ` · ${rel.avoidability}` : ''}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-lo-beige/90 leading-relaxed">
                            <span className="text-lo-gold font-semibold">Consecuencia: </span>
                            {rel.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
