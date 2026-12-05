/**
 * Importar el draft de una partida real (Match-V5) al tablero libre para analizarlo con el motor.
 * Solo se descargan campeones, roles y bans: no se guarda ni muestra ningún dato de los jugadores.
 */
import React, { useRef, useState } from 'react';
import { X, Download, Loader2 } from 'lucide-react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useTranslation } from '../i18n';
import { extractMatchId } from '../utils/matchDraftImport';
import type { ImportedMatchDraft } from '../utils/matchDraftImport';
import { fetchMatchDraft } from '../services/riotClient';

interface Props { isOpen: boolean; onClose: () => void; onImport: (draft: ImportedMatchDraft) => void }

export default function ImportMatchModal({ isOpen, onClose, onImport }: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useAccessibleDialog({ isOpen, onClose, containerRef: ref });
  if (!isOpen) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const id = extractMatchId(value);
    if (!id) { setError(t('importMatch.invalid')); return; }
    setBusy(true); setError(null);
    try {
      const draft = await fetchMatchDraft(id);
      onImport(draft);
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('importMatch.failed'));
    } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4" role="presentation">
      <div ref={ref} role="dialog" aria-modal="true" aria-label={t('importMatch.title')} data-testid="import-match-modal" className="w-full max-w-md rounded-xl border border-white/10 bg-lo-deep p-4 text-lo-beige">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-lo-gold">{t('importMatch.title')}</h2>
          <button type="button" onClick={onClose} aria-label={t('importMatch.close')} className="p-1 text-lo-silver hover:text-lo-beige"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-xs text-lo-silver mb-3">{t('importMatch.help')}</p>
        <form onSubmit={submit} className="space-y-2">
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('importMatch.placeholder')}
            aria-label={t('importMatch.placeholder')}
            data-testid="import-match-input"
            className="w-full rounded-md bg-black/30 border border-white/10 px-2 py-1.5 text-xs font-mono"
          />
          {error && <div role="alert" data-testid="import-match-error" className="text-[11px] text-lo-red">{error}</div>}
          <button type="submit" disabled={busy || !value.trim()} className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-lo-gold/20 hover:bg-lo-gold/30 border border-lo-gold/40 px-3 py-1.5 text-xs font-bold uppercase tracking-wider disabled:opacity-50">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            {t('importMatch.submit')}
          </button>
        </form>
        <p className="mt-3 text-[10px] text-lo-silver/70">{t('importMatch.privacy')}</p>
      </div>
    </div>
  );
}
