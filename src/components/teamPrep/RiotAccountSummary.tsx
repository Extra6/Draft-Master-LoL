/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Resumen honesto de una cuenta Riot vinculada. Tres fuentes distintas, siempre rotuladas:
 *  - Récord oficial por cola (League-V4)
 *  - Partidas descargadas y acumuladas (Match-V5), por cola
 *  - Maestría de por vida (Champion-Mastery-V4)
 */
import { computeMasteryProfile, countMasteryLevel4 } from '../../teamPrep/masteryProfile';
import React from 'react';
import { QUEUE_GROUPS, QUEUE_GROUP_LABEL, summarizeLogByQueue } from '../../teamPrep/riotLog';
import { RiotAccountRef, RiotRankedEntry } from '../../teamPrep/types';
import { useTranslation } from '../../i18n';

type TFn = ReturnType<typeof useTranslation>['t'];

function rankedLine(t: TFn, label: string, e: RiotRankedEntry | null | undefined) {
  if (!e) return <div>{t('teamPrep.riot.unranked', { label })}</div>;
  const total = e.wins + e.losses;
  const wr = total > 0 ? Math.round((e.wins / total) * 100) : null;
  return (
    <div>
      {label}: {e.tier} {e.rank} ({e.leaguePoints} LP) · {e.wins}W-{e.losses}L{wr !== null ? ` (${wr}%)` : ''}
    </div>
  );
}

export default function RiotAccountSummary({ account }: { account: RiotAccountRef | null | undefined }) {
  const { t } = useTranslation();
  if (!account?.puuid) return null;
  const log = account.matchLog || [];
  const q = summarizeLogByQueue(log);
  const champsWithGames = new Set(log.map((m) => m.championId.toLowerCase())).size;
  return (
    <div className="mt-1 space-y-1 text-[11px] font-mono" data-testid="riot-account-summary">
      <div className="text-cyan-300">
        <div className="text-[10px] uppercase text-lo-silver">{t('teamPrep.riot.officialRecord')}</div>
        {rankedLine(t, 'SoloQ/DuoQ', account.rankedSolo)}
        {rankedLine(t, 'Flex', account.rankedFlex)}
      </div>
      <div className="text-lo-beige">
        <div className="text-[10px] uppercase text-lo-silver">
          {t('teamPrep.riot.downloaded', { games: log.length, champs: champsWithGames })}
        </div>
        <div className="flex flex-wrap gap-x-3">
          {QUEUE_GROUPS.filter((g) => q[g].games > 0 || g !== 'CLASH').map((g) => (
            <span key={g}>
              {QUEUE_GROUP_LABEL[g]}: {q[g].wins}W-{q[g].losses}L ({t('teamPrep.riot.gamesShort', { n: q[g].games })})
            </span>
          ))}
        </div>
        {(account.backlogRemaining || 0) > 0 || account.moreHistoryPossible ? (
          <div className="text-amber-300">
            {account.backlogRemaining
              ? t('teamPrep.riot.incompleteWithBacklog', { n: account.backlogRemaining })
              : t('teamPrep.riot.incomplete')}
          </div>
        ) : null}
      </div>
      <div className="text-lo-silver">
        {(() => {
          const mp = account.masteryProfile ?? (account.masteries?.length ? computeMasteryProfile(account.masteries) : null);
          if (!mp) return <>{t('teamPrep.riot.masteryNoData')}</>;
          return (
            <>
              {t('teamPrep.riot.masteryRelevant', { n: mp.relevant })}
              {mp.totalPoints > 0 ? t('teamPrep.riot.masteryShare', { pct: mp.relevantSharePct }) : ''}
              {t('teamPrep.riot.masteryWithPoints', { n: countMasteryLevel4(account.masteries, account.totalMasteryCount) ?? mp.withPoints })}
            </>
          );
        })()}
      </div>
    </div>
  );
}
