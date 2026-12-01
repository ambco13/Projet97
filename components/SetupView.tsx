
import React, { useState, useEffect, useRef } from 'react';
import { Trash2, ArrowLeft, ArrowRight, Globe, ChevronDown } from 'lucide-react';
import { Contact, AppConfig } from '../types';
import { languages } from '../translations';

interface Props {
  onComplete: (ownerName: string, ownerPhone: string, contacts: Contact[], pin: string, guardianNetwork: boolean, language: string) => void;
  onLanguageChange?: (language: string) => void;
  onCancel?: () => void;
  initialConfig?: AppConfig;
  hideHeader?: boolean;
  translations: any;
}

const SetupView: React.FC<Props> = ({ onComplete, onLanguageChange, onCancel, initialConfig, hideHeader = false, translations: t }) => {
  const [contacts, setContacts] = useState<Contact[]>(initialConfig?.contacts || []);
  const [ownerName, setOwnerName] = useState(initialConfig?.ownerName || '');
  const [ownerPhone, setOwnerPhone] = useState(initialConfig?.ownerPhone || '');
  const [pin, setPin] = useState(initialConfig?.pin || '');
  const [guardianNetwork, setGuardianNetwork] = useState(initialConfig?.guardianNetwork ?? true);
  const [language, setLanguage] = useState<string>(initialConfig?.language || 'fr');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [geoState, setGeoState] = useState<'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'>(initialConfig?.pin ? 'SUCCESS' : 'IDLE');
  const [micState, setMicState] = useState<'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'>(initialConfig?.pin ? 'SUCCESS' : 'IDLE');
  const [dbState, setDbState] = useState<'OFFLINE' | 'SYNCING' | 'CONNECTED'>('SYNCING');
  const [showLangMenu, setShowLangMenu] = useState(false);
  const isRtl = (languages[language] || languages.fr).dir === 'rtl';
  const roundSubmitRef = useRef<HTMLButtonElement>(null);
  const [roundSubmitVisible, setRoundSubmitVisible] = useState(true);

  // La barre du bas ne prend le relais que lorsque le bouton rond sort de l'écran.
  useEffect(() => {
    const button = roundSubmitRef.current;
    if (!button) return;
    const observer = new IntersectionObserver(([entry]) => setRoundSubmitVisible(entry.isIntersecting));
    observer.observe(button);
    return () => observer.disconnect();
  }, [hideHeader]);

  useEffect(() => {
    if (!initialConfig?.pin) {
      testGeo();
      testMic();
    }
    
    setTimeout(() => {
      setDbState('CONNECTED');
    }, 2000);
  }, []);

  const testGeo = () => {
    setGeoState('LOADING');
    navigator.geolocation.getCurrentPosition(
      () => setGeoState('SUCCESS'),
      () => setGeoState('ERROR'),
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const testMic = async () => {
    setMicState('LOADING');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      setMicState('SUCCESS');
    } catch (err: any) {
      setMicState('ERROR');
    }
  };

  const addContact = () => {
    const normalizedPhone = newPhone.trim().replace(/(?!^)\+/g, '').replace(/[^\d+]/g, '');
    if (newName.trim() && normalizedPhone) {
      setContacts([...contacts, { id: Date.now().toString(), name: newName.trim(), phone: normalizedPhone, role: 'Confiance' }]);
      setNewName('');
      setNewPhone('');
    }
  };

  const selectLanguage = (code: string) => {
    setLanguage(code);
    onLanguageChange?.(code);
    setShowLangMenu(false);
  };

  const isReady = ownerName.trim().length > 0 && ownerPhone.trim().length > 0 && contacts.length > 0 && pin.length === 4 && geoState === 'SUCCESS' && micState === 'SUCCESS';

  const submit = () => onComplete(ownerName.trim(), ownerPhone.trim(), contacts, pin, guardianNetwork, language);
  const submitLabel = initialConfig?.pin ? t.saveChanges : t.activateProtection;

  const ltrField = 'p97-input [[dir=rtl]_&]:text-right';

  const languagePicker = (
    <div className="relative shrink-0 ms-auto">
      <button
        onClick={() => setShowLangMenu(!showLangMenu)}
        aria-expanded={showLangMenu}
        className="p97-pill flex items-center gap-2 uppercase"
      >
        <Globe size={16} />
        {(languages[language] || languages.fr).shortName}
        <ChevronDown size={14} className={`transition-transform duration-300 ${showLangMenu ? 'rotate-180' : ''}`} />
      </button>

      {showLangMenu && (
        <div className="absolute top-full end-0 z-50 mt-2 p-1.5 min-w-[200px] rounded-[var(--p97-r-lg)] bg-[var(--p97-bg)] border border-[var(--p97-line-strong)]">
          {Object.entries(languages).map(([code, meta]) => {
            const isActive = language === code;
            return (
              <button
                key={code}
                onClick={() => selectLanguage(code)}
                aria-current={isActive ? 'true' : undefined}
                lang={code}
                dir={meta.dir}
                className={`w-full min-h-[48px] px-4 rounded-full text-start ${isActive ? 'font-semibold bg-[var(--p97-text)] text-[var(--p97-bg)]' : ''}`}
              >
                {meta.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="p97-screen">
      <div className="p97-scroll p97-scrollbar text-[1.0625rem]">
        <div className="flex justify-between items-center gap-3">
          {hideHeader && onCancel && (
            <button onClick={onCancel} aria-label={t.settings} className="p97-icon-btn">
              {isRtl ? <ArrowRight size={22} /> : <ArrowLeft size={22} />}
            </button>
          )}
          {languagePicker}
        </div>

        {!hideHeader ? (
          <div className="mb-4">
            <div className="p97-hero-row">
              <div aria-hidden="true" dir="ltr" className="p97-hero text-[var(--p97-hero-off)]">97</div>
              <button ref={roundSubmitRef} type="button" disabled={!isReady} onClick={submit} className="p97-toggle top-[calc(var(--p97-hero-size)*0.2)]" data-active="false">
                {submitLabel}
              </button>
            </div>
            <h1 className="p97-title-l">{t.appTitle}</h1>
            <p className="p97-muted">{t.guardianProtocol}</p>
          </div>
        ) : (
          <div className="mt-3 mb-4">
            <h1 className="p97-title-xl">{t.settings}</h1>
            <p className="p97-muted">{t.protocolEdition}</p>
          </div>
        )}

        <div className="p97-rows">
          <div className="p97-row min-h-[52px]">
            <span>{t.cloudStatus}</span>
            <strong className={dbState === 'CONNECTED' ? undefined : 'p97-muted animate-pulse'}>
              {dbState === 'CONNECTED' ? t.cloudConnected : t.cloudSyncing}
            </strong>
          </div>
          {([
            { key: 'gps', state: geoState, label: 'GPS', test: testGeo },
            { key: 'mic', state: micState, label: 'Micro', test: testMic },
          ]).map(({ key, state, label, test }) => {
            const ok = state === 'SUCCESS';
            return (
              <div key={key} className="p97-row min-h-[60px]">
                <span className={state === 'ERROR' ? '!text-[var(--p97-error-text)]' : undefined}>{label}</span>
                <button
                  onClick={test}
                  className={`${ok ? 'min-h-[48px] min-w-[48px] font-semibold' : 'p97-pill !bg-[var(--p97-text)] !text-[var(--p97-bg)] !border-[var(--p97-text)]'} ${state === 'LOADING' ? 'animate-pulse' : ''}`}
                >
                  {ok ? 'Actif' : 'Activer'}
                </button>
              </div>
            );
          })}
        </div>

        <section className="mt-7">
          <h2 className="p97-title-m mb-2">{t.pinCode}</h2>
          <input type="password" maxLength={4} inputMode="numeric" dir="ltr" aria-label={t.pinCode} placeholder="••••" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            className="p97-input !min-h-[64px] text-center !text-[1.75rem] tracking-[0.6em]" />
        </section>

        <section className="mt-7">
          <h2 className="p97-title-m mb-2">{t.identityLabel}</h2>
          <input type="text" aria-label={t.identityLabel} placeholder={t.identityPlaceholder} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="p97-input mb-2" />
          <input type="tel" dir="ltr" aria-label={t.ownerPhonePlaceholder || '+33...'} placeholder={t.ownerPhonePlaceholder || '+33...'} value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} className={ltrField} />
          <p className="p97-muted text-[0.9375rem] leading-snug mt-2">{t.ownerPhoneHint || 'Ce numéro permet à vos contacts de recevoir le HELP même hors du rayon 1 km.'}</p>
        </section>

        <section className="mt-7">
          <h2 className="p97-title-m mb-2">{t.emergencyContacts}</h2>
          <div className="p97-rows mb-3">
            {contacts.map(c => (
              <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 border-b border-[var(--p97-line)]">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{c.name}</p>
                  <p dir="ltr" className="p97-muted [[dir=rtl]_&]:text-right break-all">{c.phone}</p>
                </div>
                <button
                  onClick={() => setContacts(contacts.filter(x => x.id !== c.id))}
                  aria-label={`${t.delete || 'Supprimer'} ${c.name}`}
                  className="p97-icon-btn !text-[var(--p97-error-text)]"
                >
                  <Trash2 size={20} />
                </button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="text" aria-label={t.contactNamePlaceholder} placeholder={t.contactNamePlaceholder} value={newName} onChange={(e) => setNewName(e.target.value)} className="p97-input" />
            <input type="tel" dir="ltr" aria-label={t.contactPhonePlaceholder} placeholder={t.contactPhonePlaceholder} value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className={ltrField} />
          </div>
          <p className="p97-muted text-[0.9375rem] leading-snug my-2">{t.contactDeliveryHint}</p>
          <button onClick={addContact} className="p97-outline">{t.add}</button>
        </section>

        {hideHeader && (
          <button disabled={!isReady} onClick={submit} className="p97-solid p97-big mt-7 mb-2">
            {submitLabel}
          </button>
        )}
      </div>

      {!hideHeader && !roundSubmitVisible && (
        <div className="p97-actions !pb-[calc(12px+var(--p97-safe-bottom))]">
          <button disabled={!isReady} onClick={submit} className="p97-solid p97-big py-2">
            {submitLabel}
          </button>
        </div>
      )}
    </div>
  );
};

export default SetupView;
