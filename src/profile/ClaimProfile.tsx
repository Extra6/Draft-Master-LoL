/** Reclamar un perfil de Riot sin RSO: poner un ícono concreto en el cliente y verificarlo. */
import { useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
import { fetchProfileClaim, releaseProfileClaim, startIconChallenge, verifyIconChallenge, type IconChallenge, type ProfileClaimInfo } from '../services/authClient';
import type { AuthUser } from '../teamPrep/types';
import type { ProfileRef } from './profileStore';

export default function ClaimProfile({ active, authUser, version, onOpenAccount, onClaimChanged }: {
  active: ProfileRef; authUser: AuthUser | null; version: string | null; onOpenAccount: () => void; onClaimChanged: (claimed: boolean) => void;
}) {
  const { t } = useTranslation();
  const [info, setInfo] = useState<ProfileClaimInfo | null>(null);
  const [challenge, setChallenge] = useState<IconChallenge | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const puuid = active.puuid;
  useEffect(() => {
    let alive = true; setInfo(null); setChallenge(null); setMsg('');
    if (puuid) fetchProfileClaim(puuid).then((r) => { if (alive) setInfo(r); }).catch(() => { if (alive) setInfo(null); });
    return () => { alive = false; };
  }, [puuid, authUser?.id]);
  if (!puuid || !info) return null;

  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(''); try { await fn(); } catch (e) { setMsg(e instanceof Error ? e.message : 'error'); } finally { setBusy(false); } };
  const icon = (id: number) => version ? `https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${id}.png` : '';

  if (info.mine) return (
    <div className="flex flex-wrap items-center gap-2 text-[11px]" data-testid="claim-mine">
      <span className="px-2 py-0.5 rounded-full border border-emerald-400/50 text-emerald-300">✔ {t('claim.verifiedMine')}</span>
      <button type="button" disabled={busy} onClick={() => void run(async () => { await releaseProfileClaim(puuid); setInfo({ ...info, claimed: false, mine: false, username: null }); onClaimChanged(false); })} className="underline text-lo-silver hover:text-lo-gold">{t('claim.release')}</button>
      {msg && <span className="text-red-300">{msg}</span>}
    </div>
  );
  if (info.claimed) return <div className="text-[11px] text-lo-silver" data-testid="claim-other">✔ {t('claim.verifiedBy', { user: info.username ?? '?' })}</div>;
  if (!authUser) return (
    <div className="flex flex-wrap items-center gap-2 text-[11px] text-lo-silver" data-testid="claim-login">
      {t('claim.loginHint')}
      <button type="button" onClick={onOpenAccount} className="px-2 py-1 rounded border border-white/20 hover:text-lo-gold">{t('claim.login')}</button>
    </div>
  );
  if (!challenge) return (
    <div className="flex flex-wrap items-center gap-2 text-[11px]" data-testid="claim-start">
      <button type="button" data-testid="claim-start-btn" disabled={busy} onClick={() => void run(async () => setChallenge(await startIconChallenge({ gameName: active.gameName, tagLine: active.tagLine, region: active.region })))} className="px-3 py-1.5 rounded-lg border border-lo-gold/50 text-lo-gold font-bold hover:bg-lo-gold/10">{t('claim.start')}</button>
      <span className="text-lo-silver">{t('claim.why')}</span>
      {msg && <span className="text-red-300">{msg}</span>}
    </div>
  );
  return (
    <div className="rounded-xl border border-lo-gold/40 bg-lo-gold/5 p-3 text-xs space-y-2" data-testid="claim-challenge">
      <div className="font-bold text-lo-gold">{t('claim.stepsTitle')}</div>
      <div className="flex items-center gap-3">
        {version && <img src={icon(challenge.iconId)} alt={t('claim.iconAlt', { n: challenge.iconId })} width={56} height={56} className="rounded-lg border border-lo-gold/60" />}
        <ol className="list-decimal pl-4 space-y-0.5 text-lo-beige/90">
          <li>{t('claim.step1', { n: challenge.iconId })}</li>
          <li>{t('claim.step2')}</li>
          <li>{t('claim.step3')}</li>
        </ol>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" data-testid="claim-verify-btn" disabled={busy} onClick={() => void run(async () => { await verifyIconChallenge(challenge.token); setInfo({ claimed: true, mine: true, username: authUser.username, verifiedAt: new Date().toISOString() }); setChallenge(null); onClaimChanged(true); })} className="px-3 py-1.5 rounded-lg bg-lo-gold text-lo-deep font-bold disabled:opacity-50">{busy ? t('claim.checking') : t('claim.verify')}</button>
        <button type="button" onClick={() => { setChallenge(null); setMsg(''); }} className="underline text-lo-silver">{t('claim.cancel')}</button>
        <span className="text-[10px] text-lo-silver/70">{t('claim.expires', { t: new Date(challenge.expiresAt).toLocaleTimeString() })}</span>
      </div>
      {msg && <div className="text-red-300" role="alert">{msg}</div>}
    </div>
  );
}
