import React, { useEffect, useRef, useState } from 'react';

interface Props {
  protectionEnabled: boolean;
  onToggle: () => void;
  translations: any;
}

const HOLD_TO_DISABLE_MS = 1500;
const HOLD_KEYS = ['Enter', ' '];

// Activer : un toucher. Désactiver : appui maintenu, pour éviter une coupure accidentelle.
const ProtectionToggle: React.FC<Props> = ({ protectionEnabled, onToggle, translations: t }) => {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);
  const ignoreClickRef = useRef(false);

  const label = protectionEnabled
    ? (t.disableProtection || 'Désactiver la protection')
    : (t.enableProtection || 'Activer la protection');

  const cancelHold = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setHolding(false);
  };

  const startHold = () => {
    ignoreClickRef.current = false;
    if (!protectionEnabled) return;
    cancelHold();
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      cancelHold();
      // Le clic qui suit le relâchement ne doit pas réactiver la protection.
      ignoreClickRef.current = true;
      if (navigator.vibrate) navigator.vibrate(80);
      onToggle();
    }, HOLD_TO_DISABLE_MS);
  };

  useEffect(() => cancelHold, []);

  const handleClick = (event: React.MouseEvent) => {
    if (ignoreClickRef.current) {
      ignoreClickRef.current = false;
      return;
    }
    // detail 0 : clic sans pointeur (lecteur d'écran), l'appui maintenu est impossible.
    if (!protectionEnabled || (event.detail === 0 && window.confirm(`${label} ?`))) onToggle();
  };

  return (
    <button
      type="button"
      className="p97-toggle"
      data-active={protectionEnabled}
      data-holding={holding}
      style={{ '--p97-hold': `${HOLD_TO_DISABLE_MS}ms` } as React.CSSProperties}
      onClick={handleClick}
      onPointerDown={(event) => { if (event.button === 0) startHold(); }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onBlur={cancelHold}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (!HOLD_KEYS.includes(event.key)) return;
        if (protectionEnabled) event.preventDefault();
        if (!event.repeat) startHold();
      }}
      onKeyUp={(event) => { if (HOLD_KEYS.includes(event.key)) cancelHold(); }}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="48" pathLength="1" />
      </svg>
      <span>{label}</span>
      {protectionEnabled && <small>{t.holdToDisable || 'Maintenir'}</small>}
    </button>
  );
};

export default ProtectionToggle;
