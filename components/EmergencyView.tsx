
import React, { useEffect, useState, useRef } from 'react';
import { Contact } from '../types';
import { MESSAGE_COMPOSE_ENDPOINTS, PRESENCE_ENDPOINTS } from '../apiEndpoints';
import MapView from './MapView';

interface Props {
  ownerName: string;
  ownerPhone: string;
  contacts: Contact[];
  language: string;
  onDeactivate: () => void;
  translations: any;
}

const EmergencyView: React.FC<Props> = ({ ownerName, ownerPhone, contacts, language, onDeactivate, translations: t }) => {
  const [seconds, setSeconds] = useState(0);
  const [coords, setCoords] = useState<{lat: number, lng: number} | null>(null);
  const [nearbyGuardians, setNearbyGuardians] = useState<number | null>(null);
  const [appMessageStatus, setAppMessageStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const voiceTimerRef = useRef<number | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const autoOpenedRef = useRef(false);

  const getOrCreateDeviceId = () => {
    const key = 'p97_device_id';
    let deviceId = localStorage.getItem(key);
    if (!deviceId) {
      const uuid = typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(16).slice(2)}`;
      deviceId = `p97_${uuid}`;
      localStorage.setItem(key, deviceId);
    }
    return deviceId;
  };

  const startTracking = () => {
    if (watchIdRef.current) navigator.geolocation.clearWatch(watchIdRef.current);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => console.error(err),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const buildEmergencyMessage = (position: { lat: number; lng: number }) => {
    const url = `https://www.google.com/maps?q=${position.lat},${position.lng}`;
    const sender = ownerName?.trim() || t.defaultSender;
    return `HELP - ${t.alertPrefix} ${sender}. ${t.sosActive}! Location: ${url}`;
  };

  const showLocalDeliveryNotification = async (message: string) => {
    if (!('Notification' in window)) return;

    try {
      const permission = Notification.permission === 'default'
        ? await Notification.requestPermission()
        : Notification.permission;

      if (permission !== 'granted') return;

      const options: NotificationOptions = {
        body: message,
        tag: 'p97-outgoing-sos',
        requireInteraction: true,
      };

      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          await registration.showNotification(t.appMessageSent || 'Message Projet 97 envoyé', options);
          return;
        }
      }

      new Notification(t.appMessageSent || 'Message Projet 97 envoyé', options);
    } catch {
      // Notifications are best-effort only.
    }
  };

  const prepareNativeSmsCompose = async (message: string) => {
    if (!contacts.length) return null;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const platform = isIOS ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : 'unknown';

    for (const contact of contacts) {
      for (const endpoint of MESSAGE_COMPOSE_ENDPOINTS) {
        try {
          await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone: contact.phone, text: message, platform }),
          });
          break;
        } catch {
          // try next endpoint
        }
      }
    }

    const phones = contacts.map(c => c.phone).join(',');
    const separator = isIOS ? '&' : '?';
    return `sms:${phones}${separator}body=${encodeURIComponent(message)}`;
  };

  const deliverAppMessageThenOpenSms = async (message: string, position: { lat: number; lng: number }) => {
    if (!contacts.length) return;

    setAppMessageStatus('sending');
    const nearbyCount = await sendNearbyAlert(position, message);
    setAppMessageStatus(nearbyCount === null ? 'failed' : 'sent');
    await showLocalDeliveryNotification(message);

    const smsUrl = await prepareNativeSmsCompose(message);
    if (smsUrl) window.location.href = smsUrl;
  };

  const shareLocation = async () => {
    if (!coords) return;
    await deliverAppMessageThenOpenSms(buildEmergencyMessage(coords), coords);
  };

  const sendNearbyAlert = async (position: { lat: number; lng: number }, message?: string) => {
    const payload = {
      action: 'alert',
      radiusKm: 1,
      deviceId: getOrCreateDeviceId(),
      lat: position.lat,
      lng: position.lng,
      sender: ownerName?.trim() || t.defaultSender,
      phone: ownerPhone,
      contactPhones: contacts.map((contact) => contact.phone),
      message: message || buildEmergencyMessage(position),
    };

    let bestNearbyCount: number | null = null;

    await Promise.all(PRESENCE_ENDPOINTS.map(async (endpoint) => {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!response.ok) return;
        const data = await response.json();
        const count = Number.isFinite(Number(data.nearbyCount)) ? Math.max(0, Number(data.nearbyCount)) : 0;
        bestNearbyCount = bestNearbyCount === null ? count : Math.max(bestNearbyCount, count);
      } catch {
        // try remaining endpoints
      }
    }));

    const finalCount = bestNearbyCount ?? 0;
    setNearbyGuardians(finalCount);
    return bestNearbyCount;
  };

  useEffect(() => {
    if (!coords || autoOpenedRef.current || contacts.length === 0) return;
    autoOpenedRef.current = true;
    const message = buildEmergencyMessage(coords);
    deliverAppMessageThenOpenSms(message, coords);
  }, [coords, contacts, contacts.length, ownerName, ownerPhone, t.alertPrefix, t.defaultSender, t.sosActive]);


  useEffect(() => {
    if (!coords) return;

    if (contacts.length === 0) sendNearbyAlert(coords, buildEmergencyMessage(coords));
    const interval = window.setInterval(() => sendNearbyAlert(coords, buildEmergencyMessage(coords)), 20000);
    return () => window.clearInterval(interval);
  }, [coords, contacts.length]);

  useEffect(() => {
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    const speakDeterrence = () => {
      const msg = new SpeechSynthesisUtterance(t.voiceMsg);
      msg.lang = language || 'fr-FR';
      msg.onend = () => { voiceTimerRef.current = window.setTimeout(speakDeterrence, 6000); };
      window.speechSynthesis.speak(msg);
    };
    speakDeterrence();
    startTracking();
    return () => {
      clearInterval(timer);
      if (voiceTimerRef.current) clearTimeout(voiceTimerRef.current);
      if (watchIdRef.current) navigator.geolocation.clearWatch(watchIdRef.current);
      window.speechSynthesis.cancel();
    };
  }, [contacts, language]);

  return (
    <div className="p97-danger-room absolute inset-0 z-50 flex flex-col overflow-y-auto select-none">
      <header className="shrink-0 px-6 pb-4" style={{ paddingTop: 'calc(clamp(14px, 3.3dvh, 28px) + var(--p97-safe-top))' }}>
        <div className="flex justify-between items-baseline gap-3">
          <h1 className="p97-title-sos">{t.sosActive}</h1>
          <span dir="ltr" className="p97-condensed text-[clamp(1.75rem,5.2dvh,2.75rem)] tabular-nums">{seconds}s</span>
        </div>
        {coords && contacts.length > 0 && (
          <p role="status" className="min-h-[1.5em] text-lg font-semibold leading-snug">
            {appMessageStatus === 'sending' && (t.appMessageSending || 'Message Projet 97 en cours avant SMS natif…')}
            {appMessageStatus === 'sent' && (t.appMessageSent || 'Message Projet 97 envoyé. Ouverture de Messages…')}
            {appMessageStatus === 'failed' && (t.appMessageFailed || 'Message appli indisponible : ouverture de Messages quand même.')}
          </p>
        )}
        {nearbyGuardians !== null && (
          <p className="text-lg leading-snug">{nearbyGuardians} {t.nearbyGuardians}</p>
        )}
      </header>

      <div className="p97-emergency-map relative flex-1 bg-[var(--p97-map)]">
        <div className="absolute inset-0">
          {coords
            ? <MapView lat={coords.lat} lng={coords.lng} zoom={17} />
            : <div className="w-full h-full flex items-center justify-center text-lg"><span dir="ltr">Recherche GPS…</span></div>}
        </div>
      </div>

      <div className="shrink-0 flex flex-col gap-3 px-6 pt-3 bg-[var(--p97-bg)]" style={{ paddingBottom: 'calc(clamp(12px, 2.8dvh, 24px) + var(--p97-safe-bottom))' }}>
        <div className="p97-muted text-[0.9375rem] leading-snug">
          <p className="font-semibold text-[var(--p97-text)]">{t.voiceDeterrence}</p>
          <p>« {t.voiceMsg} »</p>
        </div>

        <button
          disabled={!coords || appMessageStatus === 'sending'}
          onClick={shareLocation}
          className="p97-solid p97-big flex flex-col items-center justify-center"
        >
          <span>{t.alertContacts}</span>
          <span className="text-base font-normal [font-family:var(--p97-font)]">
            {appMessageStatus === 'sending' ? (t.appMessageSending || 'Envoi du message Projet 97…') : t.sendingLocation}
          </span>
        </button>

        <button onClick={onDeactivate} className="p97-outline min-h-[56px] text-lg">
          {t.deactivate}
        </button>
      </div>
    </div>
  );
};

export default EmergencyView;
