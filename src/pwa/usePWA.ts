import { useCallback, useEffect, useRef, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export interface PWAStatus {
  isOnline: boolean;
  needRefresh: boolean;
  offlineReady: boolean;
  canInstall: boolean;
  isInstalled: boolean;
  updateApp: () => Promise<void>;
  dismissUpdate: () => void;
  triggerInstall: () => Promise<boolean>;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(display-mode: standalone)').matches;
  }
  return false;
}

export function usePWA(): PWAStatus {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadOnControllerRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    let mediaQuery: MediaQueryList | null = null;
    const handleDisplayChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) setIsInstalled(true);
    };
    if (typeof window.matchMedia === 'function') {
      mediaQuery = window.matchMedia('(display-mode: standalone)');
      mediaQuery.addEventListener?.('change', handleDisplayChange);
    }

    const isProdBuild =
      typeof import.meta !== 'undefined' &&
      Boolean((import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD);

    let updateTimer: number | null = null;
    const handleControllerChange = () => {
      if (reloadOnControllerRef.current) {
        reloadOnControllerRef.current = false;
        window.location.reload();
      }
    };

    if (isProdBuild && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          registrationRef.current = reg;
          if (reg.waiting) {
            setNeedRefresh(true);
          }

          reg.addEventListener('updatefound', () => {
            const worker = reg.installing;
            if (!worker) return;
            worker.addEventListener('statechange', () => {
              if (worker.state === 'installed') {
                if (navigator.serviceWorker.controller) {
                  setNeedRefresh(true);
                } else {
                  setOfflineReady(true);
                }
              }
            });
          });

          // Comprobación periódica discreta cada 60 min si la pestaña sigue abierta
          updateTimer = window.setInterval(() => {
            reg.update().catch(() => {});
          }, 60 * 60 * 1000);
        })
        .catch(() => {
          // Silencioso en entornos embebidos/restringidos para no contaminar consola
        });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayChange);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
      if (updateTimer !== null) window.clearInterval(updateTimer);
    };
  }, []);

  const updateApp = useCallback(async () => {
    const reg = registrationRef.current;
    if (reg?.waiting) {
      reloadOnControllerRef.current = true;
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      return;
    }
    window.location.reload();
  }, []);

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false);
    setOfflineReady(false);
  }, []);

  const triggerInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        return true;
      }
    } catch {
      // noop
    }
    return false;
  }, [deferredPrompt]);

  return {
    isOnline,
    needRefresh,
    offlineReady,
    canInstall: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    updateApp,
    dismissUpdate,
    triggerInstall,
  };
}
