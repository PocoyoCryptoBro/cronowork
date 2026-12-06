import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { initStorage } from './lib/storage';
import { IS_NATIVE } from './config';

// Service worker solo en la web (en el APK no hace falta)
if (!IS_NATIVE && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Cargamos el almacenamiento persistente antes de pintar (URL del servidor, sesión...)
initStorage()
  .catch(() => {})
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  });
