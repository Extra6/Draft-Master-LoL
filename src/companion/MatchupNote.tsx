import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../i18n';
import { MAX_NOTE_CHARS, loadNotes, noteKey, saveNotes, setNote } from './matchupNotes';

/** Nota personal del cruce actual (tu campeón vs el rival de tu línea): se guarda sola y vuelve a aparecer en el próximo cruce igual. */
export default function MatchupNote({ you, enemy }: { you: string; enemy: string }) {
  const { t } = useTranslation();
  const key = noteKey(you, enemy);
  const [text, setText] = useState(() => loadNotes()[key]?.text ?? '');
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ key, text });
  latest.current = { key, text };

  useEffect(() => { setText(loadNotes()[key]?.text ?? ''); setSaved(false); }, [key]);
  const flush = () => { clearTimeout(timer.current); saveNotes(setNote(loadNotes(), latest.current.key, latest.current.text)); setSaved(true); };
  useEffect(() => () => { clearTimeout(timer.current); }, []);

  return (
    <label className="block" data-testid="matchup-note">
      <div className="flex justify-between text-[10px] uppercase text-lo-silver/80 mb-0.5">
        <span>{t('ovl.note.title')}</span>
        <span className="normal-case text-lo-silver/60" aria-live="polite">{saved ? t('ovl.note.saved') : `${text.length}/${MAX_NOTE_CHARS}`}</span>
      </div>
      <textarea data-testid="matchup-note-input" value={text} maxLength={MAX_NOTE_CHARS} rows={2} placeholder={t('ovl.note.placeholder', { you, enemy })}
        onChange={(e) => { setText(e.target.value); setSaved(false); clearTimeout(timer.current); timer.current = setTimeout(flush, 600); }}
        onBlur={() => { if (!saved) flush(); }}
        className="w-full resize-none rounded border border-white/15 bg-black/40 px-2 py-1 text-[11px] text-lo-silver placeholder:text-lo-silver/40 focus:border-lo-gold/60 focus:outline-none" />
    </label>
  );
}
