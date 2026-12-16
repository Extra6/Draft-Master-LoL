/**
 * Tarjetas y paneles del tablero extraídos de App.tsx (sin cambios de comportamiento).
 */
import React from "react";
import { motion } from "motion/react";
import { X } from "lucide-react";
import { useTranslation } from "../../i18n";
import { Champion, Role, DraftSlot, Side, TeamAnalysis, SynergyIndicator } from "../../types";
import { getChampionSplash, getChampIconUrl, handleChampIconError, handleChampSplashError } from "../../services/lolService";
import { ResolvedRoleConstraint } from "../../engines/decision";
import { resolveTeamPickNumber } from "../../utils/draftTimeline";

export function CompSummaryCard({ team, data }: { team: string; data: TeamAnalysis }) {
  const { t } = useTranslation();
  const isBlue = team === "Azul" || team === "Blue";
  return (
    <div
      className={`p-5 rounded-2xl border ${isBlue ? "bg-lo-blue/5 border-lo-blue/20" : "bg-lo-red/5 border-lo-red/20"}`}
    >
      <div className="flex items-center justify-between mb-4">
        <h4
          className={`text-xs font-bold uppercase tracking-widest ${isBlue ? "text-lo-blue" : "text-lo-red"}`}
        >
          {t('labs.draft.teamComp', { team })}
        </h4>
        <span className="px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest bg-white/5 border border-white/10 text-lo-silver">
          {data.archetype}
        </span>
      </div>

      <p className="text-xs text-lo-beige/80 italic mb-6 leading-relaxed">
        "{data.synergy}"
      </p>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <h5 className="text-[9px] font-bold uppercase tracking-widest text-green-400/70 mb-2">
            {t('labs.draft.strengths')}
          </h5>
          <ul className="space-y-1.5">
            {data.strengths.map((s: string, i: number) => (
              <li key={i} className="text-[10px] text-lo-beige/60 flex gap-2">
                <span className="text-green-500">•</span>
                {s}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h5 className="text-[9px] font-bold uppercase tracking-widest text-lo-red/70 mb-2">
            {t('labs.draft.vulnerabilities')}
          </h5>
          <ul className="space-y-1.5">
            {data.weaknesses.map((w: string, i: number) => (
              <li key={i} className="text-[10px] text-lo-beige/60 flex gap-2">
                <span className="text-lo-red">•</span>
                {w}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {data.pairSynergies && data.pairSynergies.length > 0 && (
        <div className="border-t border-white/5 pt-4">
          <h5 className="text-[9px] font-bold uppercase tracking-widest text-lo-gold/70 mb-3">
            {t('labs.draft.interconnection')}
          </h5>
          <div className="space-y-2">
            {data.pairSynergies.map((synergy: SynergyIndicator, i: number) => (
              <div
                key={i}
                className="flex items-center gap-3 bg-white/5 p-2 rounded-lg border border-white/5"
              >
                <div className="flex -space-x-2">
                  <div className="w-6 h-6 rounded-full border border-lo-gold/30 overflow-hidden bg-lo-deep">
                    <img
                      src={getChampIconUrl(synergy.champA)}
                      alt={synergy.champA}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleChampIconError(e, synergy.champA)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="w-6 h-6 rounded-full border border-lo-gold/30 overflow-hidden bg-lo-deep">
                    <img
                      src={getChampIconUrl(synergy.champB)}
                      alt={synergy.champB}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleChampIconError(e, synergy.champB)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[8px] font-bold uppercase text-lo-gold">
                      {synergy.type}
                    </span>
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`w-1 h-1 rounded-full ${idx < synergy.intensity ? (synergy.type === "SYNERGY" ? "bg-green-500" : "bg-lo-red") : "bg-white/10"}`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-[8px] text-lo-silver/80 italic line-clamp-1">
                    {synergy.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AnalysisPanel({
  title,
  items,
  icon,
  color,
}: {
  title: string;
  items: string[];
  icon: React.ReactNode;
  color: "green" | "red";
}) {
  return (
    <div
      className={`bg-lo-border border border-lo-gray/50 p-4 lg:p-6 rounded-2xl space-y-4`}
    >
      <div className="flex items-center gap-3 border-b border-lo-border pb-3">
        {icon}
        <h4 className="text-[9px] lg:text-[10px] font-bold uppercase tracking-widest text-lo-silver">
          {title}
        </h4>
      </div>
      <ul className="space-y-3">
        {items.map((item, i) => (
          <li
            key={i}
            className="text-xs lg:text-sm text-lo-beige/70 flex gap-3 leading-relaxed"
          >
            <div
              className={`w-1 h-1 rounded-full mt-2 shrink-0 ${color === "green" ? "bg-green-500" : "bg-lo-red"}`}
            />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DraftCard({
  slot,
  side,
  isActive,
  onClick,
  previewChamp,
  champions,
  isThinking,
  isBuilderMode,
  canClear,
  competitiveEnemyHidden = false,
  roleConstraint,
  onClear,
  isDraftComplete,
  index,
  playerSide,
  revealEnemyRole = false,
  onRoleSwap,
  onToggleRoleConfirmed,
}: {
  slot: DraftSlot;
  side: "blue" | "red";
  isActive?: boolean;
  onClick?: () => void;
  previewChamp?: Champion;
  champions: Champion[];
  isThinking?: boolean;
  isBuilderMode?: boolean;
  canClear?: boolean;
  competitiveEnemyHidden?: boolean;
  roleConstraint?: ResolvedRoleConstraint;
  onClear?: (e: React.MouseEvent) => void;
  isDraftComplete?: boolean;
  index: number;
  playerSide: "BLUE" | "RED";
  revealEnemyRole?: boolean;
  onRoleSwap?: (newRole: Role) => void;
  onToggleRoleConfirmed?: () => void;
}) {
  const { t } = useTranslation();
  const isFilled = slot.championId !== null;
  const champId = slot.championId;
  const showPreview = isActive && previewChamp && !isFilled;

  const isOurTeam = side.toUpperCase() === playerSide;
  // Durante el draft el rival solo muestra "Pick N": el rol (asignado, deducido o flex) se revela únicamente al terminar.
  const enemyBlind = !isBuilderMode && !isOurTeam && !isDraftComplete;
  const canSeeRole = enemyBlind ? false : competitiveEnemyHidden && slot.isAssigned === false
    ? false
    : Boolean(
        isBuilderMode ||
        isOurTeam ||
        isDraftComplete ||
        (revealEnemyRole && slot.isAssigned !== false)
      );

  const displayRoleLabel = () => {
    if (enemyBlind) return t('labs.draft.pick', { n: index + 1 });
    if (competitiveEnemyHidden) {
      if (!isFilled) return t('labs.draft.pick', { n: index + 1 });
      if (slot.isAssigned === false) {
        if (roleConstraint?.determinedRole) {
          return t('labs.draft.pickDeduced', { n: index + 1, role: roleConstraint.determinedRole });
        }
        const possible = roleConstraint?.possibleRoles?.length
          ? roleConstraint.possibleRoles
          : slot.typicalRoles || [];
        return possible.length
          ? t('labs.draft.pickFlex', { n: index + 1, roles: possible.join(" / ") })
          : t('labs.draft.pickFlexHidden', { n: index + 1 });
      }
      return slot.role;
    }
    if (canSeeRole) {
      if (isFilled && slot.isAssigned === false) {
        return t('labs.draft.roleUnconfirmed', { role: slot.role });
      }
      if (isDraftComplete && !isBuilderMode && !isOurTeam && typeof slot.pickNumber === "number") {
        const teamPickNum = resolveTeamPickNumber(slot.pickNumber, side.toUpperCase() as Side);
        if (teamPickNum !== undefined) {
          return t('labs.draft.rolePick', { role: slot.role, n: teamPickNum });
        }
      }
      return slot.role;
    }
    if (isFilled && slot.isAssigned === false) {
      return t('labs.draft.flexHidden');
    }
    return t('labs.draft.pick', { n: index + 1 });
  };

  return (
    <div
      onClick={onClick}
      className={`relative h-12 lg:h-24 xl:h-full min-h-[40px] rounded-lg lg:rounded-xl overflow-hidden border transition-all duration-500 cursor-pointer ${
        isFilled
          ? "border-lo-border bg-lo-border shadow-lg"
          : isActive
            ? "border-lo-gold bg-lo-gold/15 shadow-[0_0_20px_rgba(155, 140, 255,0.35)] opacity-100 scale-[1.02] ring-2 ring-lo-gold/60 z-10"
            : isThinking
              ? "border-lo-red/50 bg-lo-red/5 shadow-[0_0_15px_rgba(238,90,90,0.2)] opacity-80"
              : "border-lo-border/30 border-dashed bg-transparent opacity-75 hover:opacity-100"
      }`}
    >
      {(isBuilderMode || canClear) && isFilled && onClear && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClear(e);
          }}
          className="absolute top-1 right-1 lg:top-2 lg:right-2 z-30 w-4 h-4 lg:w-5 lg:h-5 bg-lo-red/80 hover:bg-lo-red text-white flex items-center justify-center rounded-full transition-all border border-white/20 shadow-md hover:scale-110 active:scale-95"
          title={t('labs.draft.clearSelection')}
          aria-label={t('labs.draft.clearSelectionOf', { what: champId || slot.role || t('labs.draft.slot') })}
        >
          <X className="w-2.5 h-2.5 lg:w-3" />
        </button>
      )}
      {isThinking && !isFilled && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="absolute inset-0 bg-lo-red/10 overflow-hidden"
        >
          <motion.div
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent w-1/2 -skew-x-12"
          />
        </motion.div>
      )}

      {isActive && !isFilled && (
        <motion.div
          layoutId="active-bracket"
          className="absolute inset-0 border border-lo-gold/80 ring-1 ring-lo-gold/30 rounded-lg lg:rounded-xl z-20 pointer-events-none"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}

      {((isFilled && champId) || showPreview) && (
        <>
          <motion.img
            initial={{ opacity: 0, x: side === "blue" ? -15 : 15 }}
            animate={{ opacity: isFilled ? 0.4 : 0.2, x: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
            key={isFilled ? champId! : previewChamp!.id}
            src={getChampionSplash(isFilled ? champId! : previewChamp!.id)}
            alt=""
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover object-[center_20%] group-hover:scale-105 transition-transform duration-700`}
            onError={handleChampSplashError}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-lo-deep via-lo-deep/60 to-transparent" />
        </>
      )}

      <div
        className={`relative z-10 h-full flex items-center px-2 lg:px-4 gap-2 lg:gap-4 ${side === "red" ? "flex-row-reverse text-right" : ""}`}
      >
        <div
          className={`w-8 h-8 lg:w-12 lg:h-12 rounded overflow-hidden border shadow-xl ${isFilled ? "border-lo-gold/30" : showPreview ? "border-lo-gold/50" : "border-lo-gray/30 bg-lo-deep/80"} shrink-0`}
        >
          {((isFilled && champId) || showPreview) && (
            <motion.img
              initial={{ scale: 0.1, rotate: -15, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 14 }}
              key={isFilled ? champId! : previewChamp!.id}
              src={getChampIconUrl(isFilled ? champId! : previewChamp!.id)}
              alt={isFilled ? champId! : previewChamp!.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => handleChampIconError(e, isFilled ? champId! : previewChamp!.id)}
            />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div
            data-testid="draft-card-label"
            data-side={side}
            data-own-team={isOurTeam ? '1' : '0'}
            className={`text-[7px] lg:text-[9px] font-bold uppercase tracking-[0.15em] ${
              side === "blue"
                ? "text-lo-blue"
                : "text-lo-red"
            }`}
          >
            {displayRoleLabel()}
          </div>
          <div
            className={`font-bold truncate tracking-tight uppercase text-[10px] lg:text-sm ${showPreview ? "text-lo-gold animate-pulse" : isFilled ? "text-lo-beige" : "text-lo-silver/75 font-medium"}`}
          >
            {isFilled && champId
              ? champions.find(
                  (c) => c.id.toLowerCase() === champId.toLowerCase(),
                )?.name || champId
              : showPreview
                ? previewChamp!.name
                : t('labs.draft.waiting')}
          </div>
        </div>
      </div>

      {isFilled && canSeeRole && (isBuilderMode || (!isDraftComplete && isOurTeam)) && (
        <div
          className="absolute bottom-1 right-2 left-2 z-20 flex gap-1 justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          {isBuilderMode && onToggleRoleConfirmed && (
            <button
              type="button"
              onClick={() => onToggleRoleConfirmed()}
              data-testid="toggle-role-confirmed"
              className={`text-[8px] font-bold h-4 px-1 flex items-center justify-center rounded border transition-all ${
                slot.isAssigned === false
                  ? "bg-amber-400 text-lo-deep border-amber-400 font-black"
                  : "bg-lo-deep/80 text-lo-silver/75 hover:bg-lo-deep hover:text-lo-beige hover:border-white/20 border-white/5"
              }`}
              title={slot.isAssigned === false ? t('labs.draft.markConfirmed') : t('labs.draft.markUnconfirmedLong')}
              aria-label={slot.isAssigned === false ? t('labs.draft.markConfirmed') : t('labs.draft.markUnconfirmed')}
            >
              ?
            </button>
          )}
          {(["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"] as Role[]).map((r) => {
            const isCurrent = slot.role === r;
            return (
              <button
                type="button"
                key={r}
                onClick={() => onRoleSwap?.(r)}
                className={`text-[8px] font-bold h-4 w-4 flex items-center justify-center rounded border transition-all ${
                  isCurrent
                    ? "bg-lo-gold text-lo-deep border-lo-gold font-black scale-105"
                    : "bg-lo-deep/80 text-lo-silver/75 hover:bg-lo-deep hover:text-lo-beige hover:border-white/20 border-white/5"
                }`}
                title={t('labs.draft.changeRole', { role: r })}
                aria-label={t('labs.draft.changeRole', { role: r })}
              >
                {r[0]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

