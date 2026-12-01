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
const splash = document.getElementById('splash');
if (splash) {
  // Les transitions du logo et du disque remontent aussi : seul le fondu final compte.
  splash.addEventListener('transitionend', (event) => {
    if (event.target === splash && event.propertyName === 'opacity' && !event.pseudoElement) splash.remove();
  });
  window.setTimeout(() => splash.classList.add('p97-splash-out'), SPLASH_HOLD_MS);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
