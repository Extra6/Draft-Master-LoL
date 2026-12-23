import {StrictMode, lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {MotionConfig} from 'motion/react';
import App from './App.tsx';
import {LanguageProvider} from './i18n';
import {initClientErrorReporter} from './services/clientErrorReporter';
import './index.css';
import {isOverlayRoute, isHistoryRoute} from './companion/bridge';
import {OverlayErrorBoundary} from './companion/OverlayErrorBoundary';

initClientErrorReporter();

// Páginas legales públicas (sin autenticación, sin cargar el resto de la app).
const LegalPage = lazy(() => import('./legal/LegalPage'));
const OverlayApp = lazy(() => import('./companion/OverlayApp'));
const RosterHistoryBackground = lazy(() => import('./companion/RosterHistoryBackground'));
const HistoryApp = lazy(() => import('./companion/HistoryApp'));
const legalKind = (() => {
  const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return p === '/privacy' ? 'privacy' : p === '/terms' ? 'terms' : null;
})();

import { applyTextSize, loadTextSize } from './utils/textSize';
applyTextSize(loadTextSize());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        {isOverlayRoute() ? (
          <OverlayErrorBoundary>
            <Suspense fallback={null}>
              <OverlayApp />
            </Suspense>
          </OverlayErrorBoundary>
        ) : isHistoryRoute() ? (
          <Suspense fallback={null}>
            <HistoryApp />
          </Suspense>
        ) : legalKind ? (
          <Suspense fallback={null}>
            <LegalPage kind={legalKind} />
          </Suspense>
        ) : (
          <>
            <App />
            <Suspense fallback={null}><RosterHistoryBackground /></Suspense>
          </>
        )}
      </LanguageProvider>
    </MotionConfig>
  </StrictMode>,
);
