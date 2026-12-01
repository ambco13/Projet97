import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// L'écran de lancement s'ouvre après l'entrée du logo.
const SPLASH_HOLD_MS = 1500;
// Diamètre du disque rapporté à la largeur du logo (voir .p97-splash-mark::before).
const SPLASH_DISC_RATIO = 0.688;
const splash = document.getElementById('splash');
if (splash) {
  // Les transitions du logo et du disque remontent aussi : seul le fondu final compte.
  splash.addEventListener('transitionend', (event) => {
    if (event.target === splash && event.propertyName === 'opacity' && !event.pseudoElement) splash.remove();
  });
  window.setTimeout(() => {
    const logoWidth = splash.querySelector<HTMLElement>('.p97-splash-mark')?.offsetWidth;
    if (logoWidth) {
      const zoom = Math.hypot(window.innerWidth, window.innerHeight) / (logoWidth * SPLASH_DISC_RATIO);
      splash.style.setProperty('--p97-zoom', String(zoom));
    }
    splash.classList.add('p97-splash-out');
  }, SPLASH_HOLD_MS);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
