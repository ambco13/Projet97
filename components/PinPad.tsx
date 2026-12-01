
import React, { useState } from 'react';
import { X, Delete } from 'lucide-react';

interface Props {
  correctPin: string;
  language: string;
  onSuccess: () => void;
  onCancel: () => void;
  translations: any;
}

const PinPad: React.FC<Props> = ({ correctPin, language, onSuccess, onCancel, translations: t }) => {
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);

  const handlePress = (num: string) => {
    setError(false);
    if (input.length < 4) {
      const newVal = input + num;
      setInput(newVal);
      if (newVal.length === 4) {
        if (newVal === correctPin) { onSuccess(); } else { setError(true); setTimeout(() => setInput(''), 500); }
      }
    }
  };

  const digitKey = (n: string) => (
    <button key={n} onClick={() => handlePress(n)} className="p97-key">{n}</button>
  );

  return (
    <div className="p97-page absolute inset-0 z-[100] flex flex-col overflow-y-auto px-6" style={{ paddingTop: 'calc(clamp(14px, 3.3dvh, 28px) + var(--p97-safe-top))', paddingBottom: 'calc(12px + var(--p97-safe-bottom))' }}>
      <button onClick={onCancel} aria-label={t.close || 'Fermer'} className="p97-icon-btn p97-pin-close self-end"><X size={22} /></button>
      <h1 className="p97-title-l mt-2">{t.deactivationSos}</h1>
      <p className="p97-muted text-lg">{t.enterPin}</p>
      <div className="p97-pin-dots flex-1 flex items-center justify-center">
        <div dir="ltr" className={`flex gap-6 ${error ? 'animate-shake' : ''}`} role="status" aria-label={`${input.length}/4`}>
          {[0, 1, 2, 3].map(i => (
            <div
              key={i}
              className="w-7 h-7 rounded-full border-2 transition-colors duration-150"
              style={input.length > i
                ? error
                  ? { background: 'var(--p97-error)', borderColor: 'var(--p97-error)' }
                  : { background: 'var(--p97-text)', borderColor: 'var(--p97-text)' }
                : { borderColor: 'var(--p97-text-off)' }}
            />
          ))}
        </div>
      </div>
      <div dir="ltr" className="p97-keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digitKey)}
        <div />
        {digitKey('0')}
        <button onClick={() => setInput(input.slice(0, -1))} aria-label="Effacer" className="p97-key p97-muted"><Delete size={32} /></button>
      </div>
      <style>{`@keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-8px); } 75% { transform: translateX(8px); } } .animate-shake { animation: shake 0.2s ease-in-out infinite; }`}</style>
    </div>
  );
};

export default PinPad;
