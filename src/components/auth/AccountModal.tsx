/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Modal integral de cuenta Draftmaster:
 *  - Login con usuario o email + contraseña
 *  - Registro con usuario, email y contraseña
 *  - Google OAuth (solo habilitado cuando GOOGLE_CLIENT_ID y SECRET están en servidor)
 *  - Recuperación / reseteo de contraseña + verificación de email
 *  - Edición de perfil, gestión de proveedores vinculados, verificación Riot RSO y eliminación de cuenta
 */

import React, { useEffect, useRef, useState } from 'react';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  KeyRound,
  Link2,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  Trash2,
  Unlink,
  User,
  X,
} from 'lucide-react';
import {
  changeUserPassword,
  deleteUserAccount,
  fetchCurrentSession,
  launchOAuthPopup,
  loginAccount,
  logoutAccount,
  registerAccount,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  unlinkIdentityProvider,
  updateUserProfile,
} from '../../services/authClient';
import { RIOT_REGIONS, ROLES_ORDER } from '../../teamPrep/storage';
import type {
  AuthProviderKind,
  AuthUser,
  IntegrationCapabilities,
  RiotRegion,
} from '../../teamPrep/types';
import type { Role } from '../../types';
import { regionLabel } from '../../teamPrep/riotRegions';

export type AccountModalInitialTab = 'LOGIN' | 'REGISTER' | 'FORGOT' | 'RESET' | 'PROFILE' | 'SECURITY';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  capabilities: IntegrationCapabilities;
  initialTab?: AccountModalInitialTab;
  initialResetToken?: string | null;
  cloudRevision?: number | null;
  cloudUpdatedAt?: string | null;
  onAuthenticated: (user: AuthUser) => Promise<void> | void;
  onUserUpdated: (user: AuthUser) => void;
  onLoggedOut: () => void;
}

export default function AccountModal({
  isOpen,
  onClose,
  user,
  capabilities,
  initialTab = 'LOGIN',
  initialResetToken = null,
  cloudRevision,
  cloudUpdatedAt,
  onAuthenticated,
  onUserUpdated,
  onLoggedOut,
}: AccountModalProps) {
  const [tab, setTab] = useState<AccountModalInitialTab>(
    user ? 'PROFILE' : initialResetToken ? 'RESET' : initialTab
  );

  // Login
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  // Forgot / Reset
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken || '');
  const [resetNewPassword, setResetNewPassword] = useState('');

  // Profile
  const [profUsername, setProfUsername] = useState('');
  const [profDisplayName, setProfDisplayName] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profRole, setProfRole] = useState<Role | ''>('');

  // Password change
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [rsoRegion, setRsoRegion] = useState<RiotRegion>('LA2');

  // Account deletion
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setInfoMsg(null);
    if (user) {
      setTab(initialTab === 'SECURITY' ? 'SECURITY' : 'PROFILE');
      setProfUsername(user.username);
      setProfDisplayName(user.displayName);
      setProfEmail(user.email);
      setProfRole(user.preferredRole || '');
    } else if (initialResetToken) {
      setResetToken(initialResetToken);
      setTab('RESET');
    } else if (initialTab === 'REGISTER' || initialTab === 'FORGOT') {
      setTab(initialTab);
    } else {
      setTab('LOGIN');
    }
  }, [isOpen, user, initialTab, initialResetToken]);

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
    closeOnEscape: !busy,
  });

  if (!isOpen) return null;

  const dbReady = capabilities.databaseConfigured;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await loginAccount({
        identifier: loginIdentifier.trim(),
        password: loginPassword,
      });
      setLoginPassword('');
      await onAuthenticated(res.user);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }
    setBusy(true);
    try {
      const res = await registerAccount({
        username: regUsername.trim(),
        email: regEmail.trim(),
        password: regPassword,
        displayName: regDisplayName.trim() || undefined,
      });
      setRegPassword('');
      setRegConfirmPassword('');
      await onAuthenticated(res.user);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'No se pudo crear la cuenta.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await requestPasswordReset(forgotEmail.trim());
      if (res.emailDeliveryConfigured) {
        setInfoMsg(
          'Si el correo corresponde a una cuenta registrada, enviamos un enlace para restablecer tu contraseña.'
        );
      } else {
        setInfoMsg(
          'El envío automático de correos (RESEND_API_KEY / EMAIL_FROM) aún no está configurado en este servidor. Si ya tenés un token de recuperación, pegalo en la pestaña "Restablecer".'
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'Error al solicitar recuperación.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await resetPasswordWithToken({
        token: resetToken.trim(),
        newPassword: resetNewPassword,
      });
      setResetNewPassword('');
      setInfoMsg('Contraseña actualizada. Iniciá sesión con tu nueva contraseña.');
      setTab('LOGIN');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'No se pudo restablecer la contraseña.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await updateUserProfile({
        username: profUsername.trim(),
        displayName: profDisplayName.trim(),
        email: profEmail.trim(),
        preferredRole: profRole || null,
      });
      onUserUpdated(res.user);
      setInfoMsg(
        res.verificationEmailSent
          ? 'Perfil actualizado. Enviamos un correo de verificación al nuevo email.'
          : 'Perfil actualizado y guardado en el servidor.'
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'Error al actualizar el perfil.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await changeUserPassword({
        currentPassword: user.hasPassword ? currentPwd : undefined,
        newPassword: newPwd,
      });
      setCurrentPwd('');
      setNewPwd('');
      onUserUpdated(res.user);
      setInfoMsg('Contraseña guardada de forma segura.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlink = async (provider: AuthProviderKind, providerSubject?: string) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await unlinkIdentityProvider({ provider, providerSubject });
      onUserUpdated(res.user);
      setInfoMsg('Proveedor desvinculado correctamente.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'No se pudo desvincular el proveedor.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerify = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await resendVerificationEmail();
      if (res.delivered) {
        setInfoMsg('Correo de verificación reenviado.');
      } else {
        setInfoMsg(
          'El proveedor transaccional de correo (RESEND_API_KEY) aún no está configurado en el servidor.'
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'Error al reenviar verificación.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await deleteUserAccount({
        currentPassword: user.hasPassword ? deletePassword : undefined,
        confirmationText: user.hasPassword ? undefined : deletePhrase,
      });
      onLoggedOut();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'No se pudo eliminar la cuenta.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await logoutAccount();
      onLoggedOut();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleOAuthPopup = async (
    startEndpoint: string,
    provider: 'google' | 'riot_rso',
    closeOnAuth = false
  ) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await launchOAuthPopup(startEndpoint, provider);
      const session = await fetchCurrentSession();
      if (session.authenticated && session.user) {
        if (closeOnAuth) {
          await onAuthenticated(session.user);
          onClose();
        } else {
          onUserUpdated(session.user);
          setInfoMsg(
            provider === 'google'
              ? 'Cuenta de Google vinculada correctamente.'
              : 'Cuenta Riot verificada mediante Riot Sign On (RSO).'
          );
        }
      } else {
        setErrorMsg('La autenticación finalizó, pero no se pudo confirmar la sesión.');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'No se pudo completar la autenticación.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Cuenta Draftmaster"
      data-testid="account-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div ref={modalRef} tabIndex={-1} className="w-full max-w-xl bg-[#07111d] border border-lo-gold/35 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-black/25">
          <div className="flex items-center gap-2.5">
            <User className="w-4 h-4 text-lo-gold" />
            <div>
              <h2 className="text-sm font-bold text-lo-beige tracking-wide">
                {user ? `Cuenta · @${user.username}` : 'Cuenta Draftmaster y Sincronización'}
              </h2>
              <p className="text-[11px] font-mono text-lo-silver">
                {capabilities.databaseMode === 'POSTGRESQL'
                  ? 'Base de datos en la nube (PostgreSQL)'
                  : capabilities.databaseMode === 'LOCAL_SQLITE'
                    ? 'Base de datos local del servidor (SQLite)'
                    : 'Base de datos en la nube sin configurar (falta DATABASE_URL)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de cuenta"
            className="p-1.5 rounded-lg border border-white/10 text-lo-silver hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 custom-scrollbar text-xs">
          {!dbReady && (
            <div className="p-3 rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed">
                Este deployment no tiene <code className="font-mono">DATABASE_URL</code> configurada. Podés seguir usando Draftmaster con guardado local en este navegador.
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg border border-lo-red/40 bg-lo-red/10 text-red-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-lo-red" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
              <span>{infoMsg}</span>
            </div>
          )}

          {!user ? (
            <>
              {/* Auth tabs */}
              <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
                {(
                  [
                    { id: 'LOGIN', label: 'Iniciar sesión' },
                    { id: 'REGISTER', label: 'Crear cuenta' },
                    { id: 'FORGOT', label: 'Recuperar clave' },
                    { id: 'RESET', label: 'Usar token' },
                  ] as { id: AccountModalInitialTab; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setInfoMsg(null);
                      setTab(item.id);
                    }}
                    className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                      tab === item.id
                        ? 'border-lo-gold/50 bg-lo-gold/15 text-lo-gold'
                        : 'border-white/10 text-lo-silver hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Google OAuth CTA */}
              {(tab === 'LOGIN' || tab === 'REGISTER') && (
                <div className="p-3 rounded-lg border border-white/10 bg-black/25 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-lo-beige">Acceso con Google</div>
                    <div className="text-[11px] text-lo-silver">
                      {capabilities.googleOAuthConfigured
                        ? 'Autenticación oficial OpenID Connect verificada en servidor.'
                        : 'Requiere configurar GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.'}
                    </div>
                  </div>
                  {capabilities.googleOAuthConfigured ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleOAuthPopup('/api/auth/google/start?intent=login&returnTo=/', 'google', true)}
                      className="px-3 py-1.5 rounded bg-white text-slate-900 font-semibold text-xs hover:bg-slate-200 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      Continuar con Google
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded border border-white/10 text-[10px] font-mono text-lo-silver">
                      Google OAuth pendiente
                    </span>
                  )}
                </div>
              )}

              {tab === 'LOGIN' && (
                <form onSubmit={handleLogin} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-mono text-lo-silver mb-1">
                      Usuario o correo electrónico
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="coach_las o nombre@equipo.gg"
                      className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-lo-silver mb-1">
                      Contraseña
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setTab('FORGOT')}
                      className="text-[11px] text-lo-silver hover:text-lo-gold underline cursor-pointer"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                    <button
                      type="submit"
                      disabled={busy || !dbReady}
                      className="px-4 py-2 rounded bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-xs hover:bg-white disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
                    >
                      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Entrar
                    </button>
                  </div>
                </form>
              )}

              {tab === 'REGISTER' && (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono text-lo-silver mb-1">
                        Nombre de usuario
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={24}
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        placeholder="ej. coach_las"
                        className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono focus:outline-none focus:border-lo-gold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-lo-silver mb-1">
                        Nombre visible (opcional)
                      </label>
                      <input
                        type="text"
                        maxLength={48}
                        value={regDisplayName}
                        onChange={(e) => setRegDisplayName(e.target.value)}
                        placeholder="Coach Principal"
                        className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-lo-silver mb-1">
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="tu@correo.com"
                      className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono text-lo-silver mb-1">
                        Contraseña (mín. 10 caracteres)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-lo-silver mb-1">
                        Confirmar contraseña
                      </label>
                      <input
                        type="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={busy || !dbReady}
                      className="px-4 py-2 rounded bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-xs hover:bg-white disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
                    >
                      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Crear cuenta y sincronizar
                    </button>
                  </div>
                </form>
              )}

              {tab === 'FORGOT' && (
                <form onSubmit={handleForgotSubmit} className="space-y-3">
                  <p className="text-[11px] text-lo-silver">
                    Ingresá tu correo registrado. Si hay un proveedor transaccional activo en el servidor, recibirás un enlace temporal de 30 minutos.
                  </p>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy || !dbReady}
                      className="px-4 py-2 rounded bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-xs hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      Solicitar recuperación
                    </button>
                  </div>
                </form>
              )}

              {tab === 'RESET' && (
                <form onSubmit={handleResetSubmit} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-mono text-lo-silver mb-1">
                      Token de recuperación
                    </label>
                    <input
                      type="text"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono focus:outline-none focus:border-lo-gold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-lo-silver mb-1">
                      Nueva contraseña (mín. 10 caracteres)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={10}
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy || !dbReady}
                      className="px-4 py-2 rounded bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-xs hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      Restablecer contraseña
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : (
            <>
              {/* Logged-in Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTab('PROFILE')}
                    className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                      tab === 'PROFILE'
                        ? 'border-lo-gold/50 bg-lo-gold/15 text-lo-gold'
                        : 'border-white/10 text-lo-silver hover:text-white'
                    }`}
                  >
                    Perfil y Sync
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('SECURITY')}
                    className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                      tab === 'SECURITY'
                        ? 'border-lo-gold/50 bg-lo-gold/15 text-lo-gold'
                        : 'border-white/10 text-lo-silver hover:text-white'
                    }`}
                  >
                    Seguridad y Proveedores
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cerrar sesión
                </button>
              </div>

              {tab === 'PROFILE' && (
                <form onSubmit={handleSaveProfile} className="space-y-3">
                  <div className="p-3 rounded-lg border border-emerald-500/25 bg-emerald-500/5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-emerald-200">
                      <Cloud className="w-4 h-4 text-emerald-300" />
                      <span>
                        Sync activo · Revisión #{cloudRevision ?? 1}
                        {cloudUpdatedAt
                          ? ` · ${new Date(cloudUpdatedAt).toLocaleTimeString()}`
                          : ''}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono text-lo-silver mb-1">
                        Usuario
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={24}
                        value={profUsername}
                        onChange={(e) => setProfUsername(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono focus:outline-none focus:border-lo-gold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-lo-silver mb-1">
                        Nombre visible
                      </label>
                      <input
                        type="text"
                        maxLength={48}
                        value={profDisplayName}
                        onChange={(e) => setProfDisplayName(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-mono text-lo-silver">
                        Correo electrónico
                      </label>
                      {user.emailVerified ? (
                        <span className="text-[10px] font-mono text-emerald-300 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> Verificado
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendVerify}
                          className="text-[10px] font-mono text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Mail className="w-3 h-3" /> Sin verificar (Reenviar)
                        </button>
                      )}
                    </div>
                    <input
                      type="email"
                      required
                      value={profEmail}
                      onChange={(e) => setProfEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-lo-silver mb-1">
                      Rol principal en Draftmaster
                    </label>
                    <select
                      value={profRole}
                      onChange={(e) => setProfRole((e.target.value as Role) || '')}
                      className="w-full px-3 py-2 rounded bg-lo-deep border border-white/15 text-lo-beige"
                    >
                      <option value="">Sin especificar / Coach</option>
                      {ROLES_ORDER.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 rounded bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-xs hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      Guardar perfil
                    </button>
                  </div>
                </form>
              )}

              {tab === 'SECURITY' && (
                <div className="space-y-5">
                  {/* Password management */}
                  <form
                    onSubmit={handleChangePassword}
                    className="p-3.5 rounded-lg border border-white/10 bg-black/25 space-y-2.5"
                  >
                    <div className="font-semibold text-lo-beige flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-lo-gold" />
                      {user.hasPassword ? 'Cambiar contraseña' : 'Configurar contraseña local'}
                    </div>
                    {user.hasPassword && (
                      <input
                        type="password"
                        required
                        placeholder="Contraseña actual"
                        value={currentPwd}
                        onChange={(e) => setCurrentPwd(e.target.value)}
                        className="w-full px-3 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
                      />
                    )}
                    <input
                      type="password"
                      required
                      minLength={10}
                      placeholder="Nueva contraseña (mín. 10 caracteres)"
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      className="w-full px-3 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-3 py-1.5 rounded border border-lo-gold/40 text-lo-gold hover:bg-lo-gold/10 text-xs cursor-pointer"
                      >
                        Guardar contraseña
                      </button>
                    </div>
                  </form>

                  {/* Identity providers */}
                  <div className="p-3.5 rounded-lg border border-white/10 bg-black/25 space-y-2.5">
                    <div className="font-semibold text-lo-beige">Proveedores de identidad vinculados</div>
                    <div className="space-y-1.5">
                      {user.providers.map((p) => (
                        <div
                          key={`${p.provider}:${p.providerSubject}`}
                          className="p-2 rounded border border-white/10 bg-lo-deep flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-lo-beige uppercase text-[11px]">
                              {p.provider === 'password'
                                ? 'Contraseña'
                                : p.provider === 'google'
                                  ? 'Google OAuth'
                                  : 'Riot Sign On (RSO)'}
                            </div>
                            <div className="text-[10px] font-mono text-lo-silver truncate">
                              {p.providerDisplay || p.providerEmail || p.providerSubject}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUnlink(p.provider, p.providerSubject)}
                            aria-label="Desvincular este proveedor"
                            title="Desvincular este proveedor"
                            className="p-1.5 rounded border border-white/10 text-lo-silver hover:text-amber-300 cursor-pointer"
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {capabilities.googleOAuthConfigured &&
                        !user.providers.some((p) => p.provider === 'google') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOAuthPopup('/api/auth/google/start?intent=link&returnTo=/', 'google', false)}
                            className="px-3 py-1.5 rounded border border-cyan-400/40 text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-50 text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            Vincular Google
                          </button>
                        )}

                      <div className="flex items-center gap-1.5">
                        <select
                          value={rsoRegion}
                          onChange={(e) => setRsoRegion(e.target.value as RiotRegion)}
                          className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-[11px] font-mono text-lo-beige"
                        >
                          {RIOT_REGIONS.map((r) => (
                            <option key={r} value={r}>
                              {regionLabel(r)}
                            </option>
                          ))}
                        </select>
                        {capabilities.riotRsoConfigured ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleOAuthPopup(
                                `/api/auth/riot/start?region=${encodeURIComponent(rsoRegion)}&returnTo=/`,
                                'riot_rso',
                                false
                              )
                            }
                            className="px-3 py-1.5 rounded border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-50 text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verificar cuenta Riot (RSO)
                          </button>
                        ) : (
                          <span className="text-[10px] font-mono text-lo-silver">
                            Riot RSO pendiente de credenciales oficiales RSO
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Delete account */}
                  <div className="p-3.5 rounded-lg border border-lo-red/30 bg-lo-red/5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-red-200 flex items-center gap-1.5">
                        <Trash2 className="w-3.5 h-3.5 text-lo-red" />
                        Eliminar cuenta y datos
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm((v) => !v)}
                        className="text-[11px] font-mono text-lo-red hover:underline cursor-pointer"
                      >
                        {showDeleteConfirm ? 'Cancelar' : 'Abrir confirmación'}
                      </button>
                    </div>
                    {showDeleteConfirm && (
                      <form onSubmit={handleDeleteAccount} className="space-y-2">
                        <p className="text-[11px] text-lo-silver">
                          Esta acción elimina permanentemente tu cuenta, sesiones, equipos en la nube y verificaciones asociadas.
                        </p>
                        {user.hasPassword ? (
                          <input
                            type="password"
                            required
                            placeholder="Confirmá con tu contraseña actual"
                            value={deletePassword}
                            onChange={(e) => setDeletePassword(e.target.value)}
                            className="w-full px-3 py-1.5 rounded bg-lo-deep border border-lo-red/40 text-lo-beige"
                          />
                        ) : (
                          <input
                            type="text"
                            required
                            placeholder="Escribí ELIMINAR para confirmar"
                            value={deletePhrase}
                            onChange={(e) => setDeletePhrase(e.target.value)}
                            className="w-full px-3 py-1.5 rounded bg-lo-deep border border-lo-red/40 text-lo-beige font-mono"
                          />
                        )}
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={busy}
                            className="px-3 py-1.5 rounded bg-lo-red text-white font-bold text-xs cursor-pointer"
                          >
                            Eliminar permanentemente
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
