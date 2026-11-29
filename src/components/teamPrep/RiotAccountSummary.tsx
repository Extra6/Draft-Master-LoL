/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Resumen honesto de una cuenta Riot vinculada. Tres fuentes distintas, siempre rotuladas:
 *  - Récord oficial por cola (League-V4)
 *  - Partidas descargadas y acumuladas (Match-V5), por cola
 *  - Maestría de por vida (Champion-Mastery-V4)
 */
import { computeMasteryProfile } from '../../teamPrep/masteryProfile';
import React from 'react';
import { QUEUE_GROUPS, QUEUE_GROUP_LABEL, summarizeLogByQueue } from '../../teamPrep/riotLog';
import { RiotAccountRef, RiotRankedEntry } from '../../teamPrep/types';

function rankedLine(label: string, e: RiotRankedEntry | null | undefined) {
  if (!e) return <div>{label}: sin clasificar</div>;
  const total = e.wins + e.losses;
  const wr = total > 0 ? Math.round((e.wins / total) * 100) : null;
  return (
    <div>
      {label}: {e.tier} {e.rank} ({e.leaguePoints} LP) · {e.wins}W-{e.losses}L{wr !== null ? ` (${wr}%)` : ''}
    </div>
  );
}

export default function RiotAccountSummary({ account }: { account: RiotAccountRef | null | undefined }) {
  if (!account?.puuid) return null;
  const log = account.matchLog || [];
  const q = summarizeLogByQueue(log);
  const champsWithGames = new Set(log.map((m) => m.championId.toLowerCase())).size;
  return (
    <div className="mt-1 space-y-1 text-[11px] font-mono" data-testid="riot-account-summary">
      <div className="text-cyan-300">
        <div className="text-[10px] uppercase text-lo-silver">Récord oficial de la temporada (League-V4)</div>
        {rankedLine('SoloQ/DuoQ', account.rankedSolo)}
        {rankedLine('Flex', account.rankedFlex)}
      </div>
      <div className="text-lo-beige">
        <div className="text-[10px] uppercase text-lo-silver">
          Partidas descargadas (Match-V5): {log.length} · {champsWithGames} campeones
        </div>
        <div className="flex flex-wrap gap-x-3">
          {QUEUE_GROUPS.filter((g) => q[g].games > 0 || g !== 'CLASH').map((g) => (
            <span key={g}>
              {QUEUE_GROUP_LABEL[g]}: {q[g].wins}W-{q[g].losses}L ({q[g].games}J)
            </span>
          ))}
        </div>
        {(account.backlogRemaining || 0) > 0 || account.moreHistoryPossible ? (
          <div className="text-amber-300">
            Historial incompleto
            {account.backlogRemaining ? `: ${account.backlogRemaining}+ partidas pendientes` : ''}. Sincronizá de nuevo para
            seguir completándolo (Riot limita las consultas).
          </div>
        ) : null}
      </div>
      <div className="text-lo-silver">
        {(() => {
          const mp = account.masteryProfile ?? (account.masteries?.length ? computeMasteryProfile(account.masteries.map((m) => m.masteryPoints)) : null);
          if (!mp) return <>Maestría de por vida: sin datos.</>;
          return (
            <>
              Maestría relevante: <span className="text-lo-beige font-semibold">{mp.relevant}</span> campeones
              {mp.totalPoints > 0 ? ` (concentran el ${mp.relevantSharePct}% de tus puntos)` : ''} · {account.totalMasteryCount ?? mp.withPoints} con algún punto, que no implica dominarlos. Independiente del historial reciente.
            </>
          );
        })()}
      </div>
    </div>
  );
}
