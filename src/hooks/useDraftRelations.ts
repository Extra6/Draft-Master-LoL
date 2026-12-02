/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo } from "react";
import type { Champion, DraftState } from "../types";
import { evaluateChampionRelation } from "../utils/relationshipEngine";

/** Relaciones derivadas del draft para el tablero: aliados del jugador, sinergias de la grilla y efecto de cada ban. */
export function useDraftRelations(
  draft: DraftState | null,
  champions: Champion[],
  showSynergyOverlay: boolean,
) {
  const teammateIds = useMemo(() => {
    const sidePicks =
      draft?.playerSide === "BLUE" ? draft?.bluePicks : draft?.redPicks;
    return (sidePicks || [])
      .map((p) => p.championId)
      .filter(Boolean) as string[];
  }, [draft, draft?.playerSide]);

  const gridChampSynergies = useMemo(() => {
    const mappings: Record<
      string,
      { teammate: Champion; description: string; intensity: number }[]
    > = {};
    if (!showSynergyOverlay || teammateIds.length === 0 || !champions.length)
      return mappings;

    const teammates = teammateIds
      .map((id) => champions.find((c) => c.id === id))
      .filter(Boolean) as Champion[];

    champions.forEach((champ) => {
      const list: {
        teammate: Champion;
        description: string;
        intensity: number;
      }[] = [];
      teammates.forEach((teammate) => {
        const rel = evaluateChampionRelation(champ, teammate, 'ALLY');
        if (rel.type === "SYNERGY") {
          list.push({
            teammate,
            description: rel.description,
            intensity: rel.intensity,
          });
        }
      });
      if (list.length > 0) {
        mappings[champ.id] = list;
      }
    });
    return mappings;
  }, [showSynergyOverlay, teammateIds, champions]);

  // Relation helper for banned champions and the main stage board
  const getBanRelations = useMemo(() => {
    return (
      banChampId: string,
      banSide: "BLUE" | "RED",
    ): {
      champ: Champion;
      side: "BLUE" | "RED";
      impactType: "PROTECTION" | "DENIAL";
      title: string;
      description: string;
    }[] => {
      if (!banChampId || !champions.length || !draft) return [];
      const banChamp = champions.find(
        (c) => c.id.toLowerCase() === banChampId.toLowerCase(),
      );
      if (!banChamp) return [];

      const impacts: {
        champ: Champion;
        side: "BLUE" | "RED";
        impactType: "PROTECTION" | "DENIAL";
        title: string;
        description: string;
      }[] = [];

      const allyPicks = banSide === "BLUE" ? draft.bluePicks : draft.redPicks;
      const enemyPicks = banSide === "BLUE" ? draft.redPicks : draft.bluePicks;
      const enemySide: "BLUE" | "RED" = banSide === "BLUE" ? "RED" : "BLUE";

      // 1. Protective ban: Did this ban eliminate a direct counter or threat to an active ally pick?
      allyPicks.forEach((p) => {
        if (p.championId) {
          const allyChamp = champions.find((c) => c.id === p.championId);
          if (allyChamp) {
            const rel = evaluateChampionRelation(banChamp, allyChamp, {
              relationshipType: "ENEMY",
              roleA: undefined,
              roleB: p.role,
              sideA: enemySide,
              sideB: banSide,
            });
            if (
              rel.type === "COUNTER" &&
              (rel.category === "MATCHUP" || rel.category === "THREAT")
            ) {
              impacts.push({
                champ: allyChamp,
                side: banSide,
                impactType: "PROTECTION",
                title: `Protege a ${allyChamp.name}`,
                description: `Elimina una amenaza directa para ${allyChamp.name}: ${rel.description}`,
              });
            }
          }
        }
      });

      // 2. Denial ban: Did this ban deny a strong synergy with an active enemy pick?
      enemyPicks.forEach((p) => {
        if (p.championId) {
          const enemyChamp = champions.find((c) => c.id === p.championId);
          if (enemyChamp) {
            const rel = evaluateChampionRelation(banChamp, enemyChamp, {
              relationshipType: "ALLY",
              roleA: undefined,
              roleB: p.role,
              sideA: enemySide,
              sideB: enemySide,
            });
            if (rel.type === "SYNERGY" && rel.intensity >= 3) {
              impacts.push({
                champ: enemyChamp,
                side: enemySide,
                impactType: "DENIAL",
                title: `Deniega combo con ${enemyChamp.name}`,
                description: `Impide que el rival combine a ${banChamp.name} con ${enemyChamp.name}: ${rel.description}`,
              });
            }
          }
        }
      });

      return impacts;
    };
  }, [champions, draft]);

  return { teammateIds, gridChampSynergies, getBanRelations };
}
