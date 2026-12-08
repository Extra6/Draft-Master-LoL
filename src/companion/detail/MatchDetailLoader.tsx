import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from '../../i18n';
import { fetchMatchAnalysis } from '../../services/riotClient';
import { analyzePostGame, type PostGameMatchInput } from '../postGame';
import { demoRiotMatch } from '../demoRiotMatch';
import { toHistoryEntry, type HistoryEntry } from '../historyStore';
import { MatchDetailView } from './MatchDetailView';
import { cacheMatch, getCachedMatch } from './matchDetailStore';

/** ¿Se puede pedir el detalle completo a Riot? Solo partidas con id Riot y dueño conocido (o demo). */
export const canLoadDetail = (e: HistoryEntry, demo: boolean) => demo || (!!e.puuid && e.matchId.includes('_') && !e.matchId.startsWith('LCU_') && !e.matchId.startsWith('EOG_'));

export function MatchDetailLoader({ entry, demo, onAnalyzed }: { entry: HistoryEntry; demo: boolean; onAnalyzed: (e: HistoryEntry) => void }) {
  const { t } = useTranslation();
  const [match, setMatch] = useState<PostGameMatchInput | null>(() => (demo ? demoRiotMatch() : entry.puuid ? getCachedMatch(entry.matchId, entry.puuid) : null));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (match || demo || !entry.puuid) return;
    let on = true;
    fetchMatchAnalysis(entry.matchId, entry.puuid)
      .then((m) => { if (!on) return; cacheMatch(entry.matchId, entry.puuid!, m); setMatch(m); })
      .catch((e) => { if (on) setError(e instanceof Error ? e.message : 'error'); });
    return () => { on = false; };
  }, [entry.matchId, entry.puuid, demo, match]);
  const analysis = useMemo(() => (match ? analyzePostGame(match) : null), [match]);
  // Si la partida estaba sin análisis (resumen parcial), el detalle lo completa y lo guarda en el historial.
  useEffect(() => {
    if (!match || !analysis || demo || entry.analysis) return;
    onAnalyzed({ ...toHistoryEntry(match, analysis), matchId: entry.matchId, puuid: entry.puuid, playerName: entry.playerName });
  }, [match, analysis, demo, entry.analysis, entry.matchId, entry.puuid, entry.playerName, onAnalyzed]);
  if (error) return <div className="text-red-300 text-xs" data-testid="md-error">{t('md.loadFail', { e: error })}</div>;
  if (!match) return <div className="text-lo-silver text-xs" data-testid="md-loading">{t('md.loading')}</div>;
  return <MatchDetailView match={match} analysis={analysis} />;
}
