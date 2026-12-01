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

// L'écran de lancement s'efface une fois l'application affichée.
const splash = document.getElementById('splash');
if (splash) {
  splash.addEventListener('transitionend', () => splash.remove(), { once: true });
  requestAnimationFrame(() => requestAnimationFrame(() => splash.classList.add('p97-splash-done')));
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
