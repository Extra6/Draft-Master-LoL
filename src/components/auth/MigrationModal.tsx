/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Modal de resolución de conflictos / migración segura desde localStorage
 * hacia la cuenta persistente en el servidor.
 */

import React, { useRef, useState } from 'react';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';
import { Cloud, GitMerge, HardDrive, Loader2, RefreshCw } from 'lucide-react';
import type { TeamPrepWorkspaceState } from '../../teamPrep/types';
import type { SavedComposition, TacticalDecisionRecord } from '../../types';

interface MigrationModalProps {
  isOpen: boolean;
  localWorkspace: TeamPrepWorkspaceState;
  localTacticalCount: number;
  localCompositionsCount: number;
  cloudWorkspace: TeamPrepWorkspaceState | null;
  cloudTacticalCount: number;
  cloudCompositionsCount: number;
  hasMeaningfulCloudData: boolean;
  onChooseStrategy: (strategy: 'MERGE' | 'KEEP_CLOUD' | 'REPLACE_CLOUD') => Promise<void>;
}

export default function MigrationModal({
  isOpen,
  localWorkspace,
  localTacticalCount,
  localCompositionsCount,
  cloudWorkspace,
  cloudTacticalCount,
  cloudCompositionsCount,
  hasMeaningfulCloudData,
  onChooseStrategy,
}: MigrationModalProps) {
  const [busyStrategy, setBusyStrategy] = useState<'MERGE' | 'KEEP_CLOUD' | 'REPLACE_CLOUD' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    containerRef: modalRef,
    closeOnEscape: false,
  });

  if (!isOpen) return null;

  const run = async (strategy: 'MERGE' | 'KEEP_CLOUD' | 'REPLACE_CLOUD') => {
    setError(null);
    setBusyStrategy(strategy);
    try {
      await onChooseStrategy(strategy);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : 'Error al migrar datos a tu cuenta.');
    } finally {
      setBusyStrategy(null);
    }
  };

  const localPlayersWithData = localWorkspace.teams.reduce(
    (acc, t) =>
      acc +
      t.roster.filter((p) => p.displayName.trim() || p.riotAccount || p.pool.length > 0).length,
    0
  );

  const cloudPlayersWithData = (cloudWorkspace?.teams || []).reduce(
    (acc, t) =>
      acc +
      t.roster.filter((p) => p.displayName.trim() || p.riotAccount || p.pool.length > 0).length,
    0
  );

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Sincronizar datos locales con tu cuenta"
      data-testid="migration-modal"
    >
      <div ref={modalRef} tabIndex={-1} className="w-full max-w-lg bg-[#07111d] border border-lo-gold/40 rounded-2xl p-5 space-y-4 shadow-2xl text-xs">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-lo-gold">
            Migración segura a tu cuenta
          </div>
          <h2 className="text-base font-bold text-lo-beige mt-0.5">
            Encontramos datos guardados en este navegador
          </h2>
          <p className="text-[11px] text-lo-silver mt-1">
            Elegí cómo sincronizar tu información de este dispositivo con tu cuenta en el servidor sin duplicar equipos ni partidas.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
          <div className="p-3 rounded-lg border border-cyan-500/30 bg-cyan-500/5 space-y-1">
            <div className="font-semibold text-cyan-200 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5" />
              En este navegador
            </div>
            <div className="text-[11px] font-mono text-lo-silver">
              {localWorkspace.teams.length} equipo(s) · {localPlayersWithData} jugador(es)
            </div>
            <div className="text-[11px] font-mono text-lo-silver">
              {localWorkspace.series.length} serie(s) · {localWorkspace.matches.length} partida(s)
            </div>
            <div className="text-[11px] font-mono text-lo-silver">
              {localTacticalCount} dec. tácticas · {localCompositionsCount} comps
            </div>
          </div>

          <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 space-y-1">
            <div className="font-semibold text-emerald-200 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" />
              En tu cuenta (nube)
            </div>
            {hasMeaningfulCloudData && cloudWorkspace ? (
              <>
                <div className="text-[11px] font-mono text-lo-silver">
                  {cloudWorkspace.teams.length} equipo(s) · {cloudPlayersWithData} jugador(es)
                </div>
                <div className="text-[11px] font-mono text-lo-silver">
                  {cloudWorkspace.series.length} serie(s) · {cloudWorkspace.matches.length} partida(s)
                </div>
                <div className="text-[11px] font-mono text-lo-silver">
                  {cloudTacticalCount} dec. tácticas · {cloudCompositionsCount} comps
                </div>
              </>
            ) : (
              <div className="text-[11px] text-lo-silver/80 pt-1">
                Tu cuenta aún no tiene datos guardados en la nube.
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded border border-lo-red/40 bg-lo-red/10 text-red-200 text-[11px]">
            {error}
          </div>
        )}

        <div className="space-y-2">
          <button
            type="button"
            disabled={Boolean(busyStrategy)}
            onClick={() => run('MERGE')}
            className="w-full p-3 rounded-lg bg-lo-gold text-lo-deep font-bold flex items-center justify-between hover:bg-white transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {busyStrategy === 'MERGE' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <GitMerge className="w-4 h-4" />
              )}
              <span>Combinar ambos sin duplicar (Recomendado)</span>
            </span>
          </button>

          {hasMeaningfulCloudData && (
            <button
              type="button"
              disabled={Boolean(busyStrategy)}
              onClick={() => run('KEEP_CLOUD')}
              className="w-full p-2.5 rounded-lg border border-white/15 bg-black/25 text-lo-beige hover:border-lo-gold/40 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {busyStrategy === 'KEEP_CLOUD' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Cloud className="w-4 h-4 text-emerald-300" />
              )}
              <span>Usar solo lo guardado en mi cuenta (descartar locales de este navegador)</span>
            </button>
          )}

          {hasMeaningfulCloudData && (
            <button
              type="button"
              disabled={Boolean(busyStrategy)}
              onClick={() => run('REPLACE_CLOUD')}
              className="w-full p-2.5 rounded-lg border border-amber-500/35 bg-amber-500/5 text-amber-200 hover:bg-amber-500/15 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {busyStrategy === 'REPLACE_CLOUD' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>Sobrescribir la nube con los datos de este navegador</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
