/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Menú secundario discreto e inicialmente oculto para Team Prep y herramientas tácticas.
 * El Sandbox permanece como superficie principal inmediata.
 */

import { ladderSummary } from '../utils/ladderMeta';
import React, { useEffect } from 'react';
import {
  BarChart3,
  Calendar,
  Clock,
  Compass,
  Cpu,
  History,
  Layers,
  Shield,
  Swords,
  TrendingUp,
  Users,
  X,
  ClipboardList,
  BookOpen,
  User,
  Cloud,
} from 'lucide-react';
import { AppSection, AuthUser } from '../teamPrep/types';

interface SecondaryNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeSection: AppSection;
  isLobbyOpen: boolean;
  isCompetitiveMode: boolean;
  onOpenSandbox: () => void;
  onOpenCompetitive: () => void;
  onSelectSection: (section: AppSection) => void;
  onOpenDraftLobby: () => void;
  onOpenMechanicalLab: () => void;
  onOpenCounterpickLab: () => void;
  onOpenCompBuilderLab: () => void;
  onOpenTacticalProgress: () => void;
  onOpenDraftReplay: () => void;
  onOpenAccount?: () => void;
  authUser?: AuthUser | null;
  canOpenReplay: boolean;
  activeSeriesTitle?: string | null;
  activeOwnTeamName?: string | null;
}

const TEAM_PREP_ITEMS: {
  id: Exclude<AppSection, 'SANDBOX'>;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'DRAFT_PREP', label: 'Preparación de Draft', hint: 'Series y Fearless', icon: ClipboardList },
  { id: 'TEAM', label: 'Equipo', hint: 'Miembros, roles y permisos', icon: Shield },
  { id: 'ROSTER', label: 'Plantel', hint: 'Titulares, Riot ID y staff', icon: Users },
  { id: 'CHAMPION_POOLS', label: 'Pools de Campeones', hint: 'Jugador, equipo y scouting', icon: BookOpen },
  { id: 'MATCH_HISTORY', label: 'Historial de Partidas', hint: 'Scrims, oficiales y ROFL', icon: History },
  { id: 'STATS', label: 'Estadísticas', hint: 'Pools, scouting y matches', icon: BarChart3 },
  { id: 'CALENDAR', label: 'Calendario', hint: 'Scrims y agenda', icon: Calendar },
];

export default function SecondaryNavDrawer({
  isOpen,
  onClose,
  activeSection,
  isLobbyOpen,
  isCompetitiveMode,
  onOpenSandbox,
  onOpenCompetitive,
  onSelectSection,
  onOpenDraftLobby,
  onOpenMechanicalLab,
  onOpenCounterpickLab,
  onOpenCompBuilderLab,
  onOpenTacticalProgress,
  onOpenDraftReplay,
  onOpenAccount,
  authUser,
  canOpenReplay,
  activeSeriesTitle,
  activeOwnTeamName,
}: SecondaryNavDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex"
      role="dialog"
      aria-modal="true"
      aria-label="Menú de preparación y herramientas"
      id="secondary-nav-drawer"
    >
      <div
        className="fixed inset-0 bg-black/65"
        onClick={onClose}
      />
      <aside className="relative z-10 w-[264px] max-w-[85vw] h-full bg-[#060f19] border-r border-lo-border flex flex-col overflow-y-auto custom-scrollbar">
        <div className="px-4 py-3.5 border-b border-lo-border flex items-center justify-between">
          <div>
            <div className="text-xs font-bold tracking-wide text-lo-beige">
              Draftmaster
            </div>
            <div className="text-[10px] font-mono text-lo-silver">
              {activeOwnTeamName ? activeOwnTeamName : 'Preparación competitiva'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="p-1.5 rounded border border-white/10 text-lo-silver hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 space-y-5 flex-1">
          {/* Principal */}
          <div>
            <div className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-lo-silver/60">
              Principal
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                data-testid="nav-sandbox"
                onClick={() => {
                  onOpenSandbox();
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                  activeSection === 'SANDBOX' && !isLobbyOpen && !isCompetitiveMode
                    ? 'bg-lo-gold/12 text-lo-gold border border-lo-gold/30 font-semibold'
                    : 'text-lo-beige hover:bg-white/5 border border-transparent'
                }`}
              >
                <Compass className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div>Sandbox de Draft</div>
                  <div className="text-[10px] text-lo-silver/70 font-normal">
                    Espacio principal de decisión
                  </div>
                </div>
              </button>
              <button
                type="button"
                data-testid="nav-competitive"
                onClick={() => {
                  onOpenCompetitive();
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                  activeSection === 'SANDBOX' && !isLobbyOpen && isCompetitiveMode
                    ? 'bg-emerald-500/12 text-emerald-200 border border-emerald-400/40 font-semibold'
                    : 'text-lo-beige hover:bg-white/5 border border-transparent'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div>Modo Competitivo</div>
                  <div className="text-[10px] text-lo-silver/70 font-normal">
                    Asistente en vivo, rival oculto
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Team Prep */}
          <div>
            <div className="px-2 pb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-lo-silver/60">
                Preparación de Equipo
              </span>
              {activeSeriesTitle && (
                <span className="text-[9px] font-mono text-lo-gold truncate max-w-[120px]">
                  {activeSeriesTitle}
                </span>
              )}
            </div>
            <div className="space-y-0.5">
              {TEAM_PREP_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id && !isLobbyOpen;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`nav-${item.id.toLowerCase()}`}
                    onClick={() => {
                      onSelectSection(item.id);
                      onClose();
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-lo-gold/12 text-lo-gold border border-lo-gold/30 font-semibold'
                        : 'text-lo-beige/90 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-lo-silver" />
                    <div className="min-w-0 flex-1">
                      <div>{item.label}</div>
                      <div className="text-[10px] text-lo-silver/65">{item.hint}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modos y Laboratorios */}
          <div>
            <div className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-lo-silver/60">
              Modos y Laboratorios
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onOpenDraftLobby();
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs transition-colors cursor-pointer ${
                  isLobbyOpen
                    ? 'bg-lo-gold/12 text-lo-gold border border-lo-gold/30 font-semibold'
                    : 'text-lo-silver hover:text-lo-beige hover:bg-white/5 border border-transparent'
                }`}
              >
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span>Torneo y Escenarios Tácticos</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenMechanicalLab();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span>Lab. de Mecánicas</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenCounterpickLab();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span>Lab. de Counterpicks</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenCompBuilderLab();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Constructor 5v5</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenTacticalProgress();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span>Progreso Táctico</span>
              </button>
              {canOpenReplay && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenDraftReplay();
                    onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Replay del Draft</span>
                </button>
              )}
            </div>
          </div>

          <LadderEvidenceInfo />

          {onOpenAccount && (
            <div className="pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  onOpenAccount();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md border border-white/10 bg-black/25 hover:border-lo-gold/40 text-left text-xs transition-colors cursor-pointer"
              >
                {authUser ? (
                  <Cloud className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : (
                  <User className="w-4 h-4 text-lo-gold shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-lo-beige font-medium truncate">
                    {authUser ? `@${authUser.username}` : 'Iniciar sesión / Cuenta'}
                  </div>
                  <div className="text-[10px] text-lo-silver/70 truncate">
                    {authUser ? 'Sincronización activa en servidor' : 'Sincronizar entre dispositivos'}
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

/** Qué datos reales de ladder alimentan al motor: parche, tamaño de muestra, fechas y antigüedad. */
function LadderEvidenceInfo() {
  const s = ladderSummary();
  if (!s) return (
    <div data-testid="ladder-evidence" className="pt-2 border-t border-white/10 text-[10px] text-lo-silver/60">Sin datos de ladder: el motor usa solo su heurística.</div>
  );
  const multi = Object.keys(s.patches).length > 1;
  return (
    <div data-testid="ladder-evidence" className="pt-2 border-t border-white/10 text-[10px] leading-relaxed text-lo-silver/70">
      <div className="uppercase tracking-widest text-[9px] text-lo-silver/50 mb-1">Evidencia de ladder</div>
      <div className="text-lo-beige/90">{s.tier} · parche {s.mainPatch ?? '—'}{multi ? ` (+${Object.keys(s.patches).length - 1} más)` : ''}</div>
      <div>{s.games.toLocaleString('es-AR')} partidas · {s.regions.replace(/\+/g, ', ')}</div>
      {s.dateRange && <div>{s.dateRange[0]} → {s.dateRange[1]}{s.ageDays != null ? ` · hace ${s.ageDays} d` : ''}</div>}
      <div data-testid="ladder-master-status" className={s.masterVerified ? 'text-emerald-300/90' : 'text-amber-300/90'}>{s.masterVerified ? (s.masterMinPlayers != null && s.masterMinPlayers < 10 ? `Rango verificado: al menos ${s.masterMinPlayers} de los 10 jugadores de cada partida son Master+.` : 'Rango verificado: los 10 jugadores de cada partida son Master+.') : 'Rango sin verificar: puede incluir jugadores de menor rango. Regenerá con npm run master:ladder y reprocess:ladder.'}</div>
      <div data-testid="ladder-calibration-note" className="mt-1 text-lo-silver/55">Los valores del draft son una ventaja orientativa, no una probabilidad de ganar: en pruebas con partidas reales Master+ aún no se distinguen del azar.</div>
      {s.stale && <div className="text-amber-300/90">Datos con más de 3 semanas: pueden no reflejar el meta actual.</div>}
    </div>
  );
}
