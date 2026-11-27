import {StrictMode, lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Páginas legales públicas (sin autenticación, sin cargar el resto de la app).
const LegalPage = lazy(() => import('./legal/LegalPage'));
const legalKind = (() => {
  const p = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return p === '/privacy' ? 'privacy' : p === '/terms' ? 'terms' : null;
})();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {legalKind ? (
      <Suspense fallback={null}>
        <LegalPage kind={legalKind} />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
