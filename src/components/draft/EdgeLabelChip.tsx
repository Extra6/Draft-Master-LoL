/**
 * Etiqueta cualitativa bajo el valor exacto (opcional, preferencia persistida) + interruptor.
 */
import React from "react";
import { useTranslation } from "../../i18n";
import { edgeLabel, readEdgeLabelPreference, writeEdgeLabelPreference, type EdgeTone } from "../../utils/edgeLabel";

const EVENT = "dm-edge-label-pref";

export function useEdgeLabelPreference(): [boolean, (on: boolean) => void] {
  const [on, setOn] = React.useState<boolean>(() => readEdgeLabelPreference());
  React.useEffect(() => {
    const sync = () => setOn(readEdgeLabelPreference());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  const set = React.useCallback((v: boolean) => {
    writeEdgeLabelPreference(v);
    setOn(v);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [on, set];
}

const TONE_CLASS: Record<EdgeTone, string> = {
  even: "text-lo-silver/70",
  slight: "text-lo-silver",
  clear: "text-lo-beige",
  strong: "text-lo-beige font-bold",
};

export function EdgeLabelChip({ value }: { value: number | null | undefined }) {
  const { t } = useTranslation();
  const [on] = useEdgeLabelPreference();
  const l = edgeLabel(value);
  if (!on || !l) return null;
  return (
    <span data-testid="edge-label" className={`text-[9px] uppercase tracking-wider font-mono ${TONE_CLASS[l.tone]}`} title={t("edge.tooltip")}>
      {t(l.labelKey)}
    </span>
  );
}

export function EdgeLabelToggle() {
  const { t } = useTranslation();
  const [on, set] = useEdgeLabelPreference();
  return (
    <button
      type="button"
      data-testid="edge-label-toggle"
      aria-pressed={on}
      onClick={() => set(!on)}
      className="text-[9px] uppercase tracking-wider font-mono text-lo-silver/60 hover:text-lo-beige underline-offset-2 hover:underline"
    >
      {t(on ? "edge.toggleOn" : "edge.toggleOff")}
    </button>
  );
}
