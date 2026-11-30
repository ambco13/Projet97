import React, { useEffect, useRef, useState } from 'react';
import { Users, Globe, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { Contact } from '../types';
import { PRESENCE_ENDPOINTS, PUSH_PUBLIC_KEY_ENDPOINTS, PUSH_SUBSCRIBE_ENDPOINTS } from '../apiEndpoints';

interface Props {
  contacts: Contact[];
  ownerPhone: string;
  isListening: boolean;
  guardianNetwork: boolean;
  language: string;
  protectionEnabled: boolean;
  onTrigger: () => void;
  onToggleProtection: () => void;
  onShowHistory: () => void;
  translations: any;
}

interface PresenceErrorResponse {
  error?: string;
  detail?: string;
}

interface PresenceResponse {
  count: number;
  trend?: 'up' | 'down' | 'stable';
  engine?: string;
  latency?: string;
  incomingAlerts?: number;
  latestAlertId?: string | null;
  latestAlertLat?: number | null;
  latestAlertLng?: number | null;
  latestAlertSender?: string | null;
  latestAlertPrecision?: 'exact' | 'approximate' | null;
  latestAlertIsSelf?: boolean;
  latestAlertMessage?: string | null;
}

const POLL_INTERVAL_MS = 10000;
const DEVICE_ID_KEY = 'p97_device_id';
const ALERT_NOTIFICATION_TAG = 'p97-nearby-sos';
const ALERT_NOTIFICATION_COOLDOWN_MS = 30000;


const urlBase64ToUint8Array = (base64String: string) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
};

const fetchFirstOkJson = async <T,>(endpoints: string[], init?: RequestInit): Promise<T | null> => {
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, init);
      if (response.ok) return (await response.json()) as T;
    } catch {
      // try next endpoint
    }
  }
  return null;
};

const ALERT_97_BY_LANG: Record<string, string> = {
  fr: 'Alerte 97',
  en: 'Alert 97',
  ar: 'إنذار 97',
  he: 'התראה 97',
};

const ProtectedView: React.FC<Props> = ({ contacts, ownerPhone, isListening, guardianNetwork, language, protectionEnabled, onTrigger, onToggleProtection, onShowHistory, translations: t }) => {
  const [guardianCount, setGuardianCount] = useState<number>(0);
  const [trend, setTrend] = useState<'up' | 'down' | 'stable'>('stable');
  const [cloudInfo, setCloudInfo] = useState<{ latency: string; engine: string } | null>({
    latency: 'connecting',
    engine: 'CLOUD_CONNECTING',
  });
  const [dbStatus, setDbStatus] = useState<'CONNECTING' | 'LIVE' | 'DEGRADED'>('CONNECTING');
  const [incomingAlertActive, setIncomingAlertActive] = useState(false);
  const [incomingAlertCoords, setIncomingAlertCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [incomingAlertSender, setIncomingAlertSender] = useState<string | null>(null);
  const [incomingAlertPrecision, setIncomingAlertPrecision] = useState<'exact' | 'approximate' | null>(null);
  const [incomingAlertIsSelf, setIncomingAlertIsSelf] = useState(false);
  const [incomingAlertMessage, setIncomingAlertMessage] = useState<string | null>(null);
  const previousCountRef = useRef(0);
  const lastIncomingAlertIdRef = useRef<string | null>(null);
  const lastAlertNotificationTimeRef = useRef<number>(0);

  const notifyNearbySos = async (message?: string | null) => {
    if (!('Notification' in window)) return;

    if (Notification.permission === 'default') {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') return;
      } catch {
        return;
      }
    } else if (Notification.permission !== 'granted') {
      return;
    }

    const title = 'Projet 97';
    const alert97Text = ALERT_97_BY_LANG[language] || ALERT_97_BY_LANG.fr;
    const options: NotificationOptions = {
      body: message || `${alert97Text} — ${t.nearbySosDetected || 'Alerte SOS à proximité (≤ 1 km).'}`,
      tag: ALERT_NOTIFICATION_TAG,
      requireInteraction: true,
    };

    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          await registration.showNotification(title, options);
          return;
        }
      }
      new Notification(title, options);
    } catch {
      // Silent fallback
    }
  };
  const getCurrentCoordinates = () =>
    new Promise<{ lat: number; lng: number } | null>((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 },
      );
    });

  useEffect(() => {
    const registerPushSubscription = async () => {
      if (!guardianNetwork || !ownerPhone.trim()) return;
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;

      const permission = Notification.permission === 'default'
        ? await Notification.requestPermission().catch(() => 'denied' as NotificationPermission)
        : Notification.permission;
      if (permission !== 'granted') return;

      const keyResponse = await fetchFirstOkJson<{ publicKey?: string }>(PUSH_PUBLIC_KEY_ENDPOINTS);
      if (!keyResponse?.publicKey) return;

      let deviceId = localStorage.getItem(DEVICE_ID_KEY);
      if (!deviceId) {
        const uuid = typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(16).slice(2)}`;
        deviceId = `p97_${uuid}`;
        localStorage.setItem(DEVICE_ID_KEY, deviceId);
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      const existingSubscription = await registration.pushManager.getSubscription();
      const subscription = existingSubscription || await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyResponse.publicKey),
      });

      await fetchFirstOkJson(PUSH_SUBSCRIBE_ENDPOINTS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, phone: ownerPhone, subscription }),
      });
    };

    registerPushSubscription().catch(() => undefined);
  }, [guardianNetwork, ownerPhone]);

  useEffect(() => {
    const updateTrend = (nextCount: number) => {
      const previousCount = previousCountRef.current;
      if (nextCount > previousCount) setTrend('up');
      else if (nextCount < previousCount) setTrend('down');
      else setTrend('stable');
      previousCountRef.current = nextCount;
    };

    const setCloudUnavailable = (reason: string) => {
      setDbStatus('DEGRADED');
      setGuardianCount(0);
      setTrend('stable');
      setIncomingAlertActive(false);
      setIncomingAlertCoords(null);
      setIncomingAlertSender(null);
      setIncomingAlertPrecision(null);
      setIncomingAlertIsSelf(false);
      setIncomingAlertMessage(null);
      setCloudInfo({ latency: 'error', engine: reason });
    };

    const syncPresence = async () => {
      if (!guardianNetwork) {
        setCloudUnavailable('GUARDIAN_NETWORK_DISABLED');
        return;
      }

      setDbStatus('CONNECTING');

      let deviceId = localStorage.getItem(DEVICE_ID_KEY);
      if (!deviceId) {
        const uuid = typeof crypto?.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(16).slice(2)}`;
        deviceId = `p97_${uuid}`;
        localStorage.setItem(DEVICE_ID_KEY, deviceId);
      }

      const coords = await getCurrentCoordinates();

      try {
        let response: Response | null = null;
        let lastFailureReason = 'CLOUD_UNAVAILABLE';
        for (const endpoint of PRESENCE_ENDPOINTS) {
          try {
            const candidate = await fetch(endpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                deviceId,
                phone: ownerPhone,
                lat: coords?.lat,
                lng: coords?.lng,
              }),
            });

            if (candidate.ok) {
              response = candidate;
              break;
            }

            const errorPayload = (await candidate.json().catch(() => ({}))) as PresenceErrorResponse;
            const errorCode = typeof errorPayload.error === 'string' && errorPayload.error.trim()
              ? errorPayload.error.trim()
              : `HTTP_${candidate.status}`;
            lastFailureReason = errorCode;
          } catch {
            lastFailureReason = 'NETWORK_UNREACHABLE';
          }
        }

        if (!response) {
          throw new Error(lastFailureReason);
        }

        const data = (await response.json()) as PresenceResponse;
        const safeCount = Number.isFinite(Number(data.count)) ? Math.max(0, Number(data.count)) : 0;
        const hasIncomingAlert = Number(data.incomingAlerts || 0) > 0;
        const latestAlertId = data.latestAlertId || null;
        const latestAlertLat = Number.isFinite(Number(data.latestAlertLat)) ? Number(data.latestAlertLat) : null;
        const latestAlertLng = Number.isFinite(Number(data.latestAlertLng)) ? Number(data.latestAlertLng) : null;
        const latestAlertMessage = hasIncomingAlert && data.latestAlertMessage ? String(data.latestAlertMessage) : null;

        setDbStatus('LIVE');
        setGuardianCount(safeCount);
        setIncomingAlertActive(hasIncomingAlert);
        setIncomingAlertCoords(hasIncomingAlert && latestAlertLat !== null && latestAlertLng !== null
          ? { lat: latestAlertLat, lng: latestAlertLng }
          : null);
        setIncomingAlertSender(hasIncomingAlert ? (data.latestAlertSender || null) : null);
        setIncomingAlertPrecision(hasIncomingAlert ? (data.latestAlertPrecision || 'approximate') : null);
        setIncomingAlertIsSelf(hasIncomingAlert ? Boolean(data.latestAlertIsSelf) : false);
        setIncomingAlertMessage(latestAlertMessage);
        setCloudInfo({
          latency: data.latency || 'n/a',
          engine: data.engine || 'CLOUD_UNKNOWN',
        });

        if (hasIncomingAlert) {
          const isNewAlert = Boolean(latestAlertId && latestAlertId !== lastIncomingAlertIdRef.current);
          if (latestAlertId) {
            lastIncomingAlertIdRef.current = latestAlertId;
          }
          const now = Date.now();
          const cooldownReached = now - lastAlertNotificationTimeRef.current >= ALERT_NOTIFICATION_COOLDOWN_MS;

          if (isNewAlert || cooldownReached) {
            lastAlertNotificationTimeRef.current = now;
            if (navigator.vibrate) navigator.vibrate([120, 80, 120, 80, 300]);
            notifyNearbySos(latestAlertMessage);
          }
        } else {
          lastAlertNotificationTimeRef.current = 0;
        }
        if (data.trend) setTrend(data.trend);
        else updateTrend(safeCount);
      } catch (error) {
        setCloudUnavailable(error instanceof Error && error.message ? error.message : 'CLOUD_UNAVAILABLE');
      }
    };

    syncPresence();
    const pollInterval = setInterval(syncPresence, POLL_INTERVAL_MS);

    return () => clearInterval(pollInterval);
  }, [guardianNetwork, language, ownerPhone, t.nearbySosDetected]);

  const statusLabel = protectionEnabled ? t.active : (t.inactive || 'Inactif');

  return (
    <div className="p97-screen">
      <div className="p97-scroll p97-scrollbar flex flex-col">
        {incomingAlertActive && (
          <div role="alert" className="p97-alert mb-4 shrink-0">
            <p className="p97-title-m">
              {incomingAlertIsSelf
                ? (t.yourSosBroadcasting || 'Votre SOS est en cours de diffusion (rayon 1 km).')
                : (t.nearbySosDetected || 'SOS détecté à proximité (rayon 1 km)')}
            </p>
            {incomingAlertMessage && (
              <div>
                <p className="font-semibold">{t.inAppMessage || 'MP appli'}</p>
                <p>{incomingAlertMessage}</p>
              </div>
            )}
            {incomingAlertSender && (
              <p>{t.sender || 'Émetteur'} : {incomingAlertSender}</p>
            )}
            {incomingAlertCoords && (
              <a
                className="min-h-[56px] flex items-center justify-center text-center rounded-full px-4 font-semibold bg-[var(--p97-bg)] text-[var(--p97-text)]"
                href={`https://www.google.com/maps?q=${incomingAlertCoords.lat},${incomingAlertCoords.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                {t.viewRequesterLocation || 'Voir la position de la personne en danger'}
              </a>
            )}
            {incomingAlertPrecision === 'approximate' && (
              <p className="text-sm">
                {t.approximateAlertHint || 'Localisation approximative (GPS indisponible pour certains guardians).'}
              </p>
            )}
          </div>
        )}

        <header className="flex justify-between gap-3">
          <span className="p97-muted">Projet 97 Guardian</span>
          <strong className={protectionEnabled ? undefined : 'p97-muted'}>{statusLabel}</strong>
        </header>

        <div aria-hidden="true" dir="ltr" className={`p97-hero mt-[1.9dvh] text-start [[dir=rtl]_&]:text-right ${protectionEnabled ? '' : 'text-[var(--p97-hero-off)]'}`}>97</div>
        <h1 className="p97-title-l">{t.protectionActive}</h1>
        <p className="p97-muted text-[1.0625rem] leading-snug mt-1 mb-3">{t.voiceInstruction}</p>

        <div className="p97-rows">
          <div className="p97-row">
            <span>{t.microphone}</span>
            <strong className={`flex items-center justify-end gap-2 ${protectionEnabled ? '' : 'p97-muted'}`}>
              {isListening && <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0 animate-pulse bg-[var(--p97-text)] ring-4 ring-[var(--p97-line)]" />}
              {protectionEnabled ? t.listening : (t.sleeping || 'Pause')}
            </strong>
          </div>
          <div className="p97-row">
            <span>{t.gpsMesh}</span>
            <strong>{guardianNetwork ? t.community : t.private}</strong>
          </div>
          <div className="p97-row">
            <span>{t.alertNetwork}</span>
            <strong>{contacts.length} {t.contacts} + {t.guardianNet}</strong>
          </div>
          {guardianNetwork && (
            <div className="p97-row" aria-label={t.guardianNet}>
              <span className="flex"><Users size={20} aria-hidden="true" /></span>
              {dbStatus === 'CONNECTING' ? (
                <span className="flex items-center justify-end gap-2 p97-muted">
                  <Globe size={16} className="animate-spin" />
                  Sync…
                </span>
              ) : (
                <span className="flex items-center justify-end gap-2">
                  <strong className="tabular-nums">{dbStatus === 'LIVE' ? guardianCount : '—'}</strong>
                  {dbStatus === 'LIVE' && trend === 'up' && <ArrowUpRight size={18} />}
                  {dbStatus === 'LIVE' && trend === 'down' && <ArrowDownRight size={18} />}
                  {(dbStatus !== 'LIVE' || trend === 'stable') && <Minus size={18} className="p97-muted" />}
                  {cloudInfo && dbStatus === 'LIVE' && <span className="p97-muted">{cloudInfo.latency}</span>}
                </span>
              )}
            </div>
          )}
        </div>

        {cloudInfo && (
          <p className="text-xs pt-1.5 text-[var(--p97-text-muted)] break-all">{t.engine}: {cloudInfo.engine}</p>
        )}
      </div>

      <div className="p97-actions">
        {protectionEnabled ? (
          <>
            <button onClick={onTrigger} className="p97-sos">{t.manualSos}</button>
            <button onClick={onToggleProtection} className="p97-ghost">{t.disableProtection || 'Désactiver la protection'}</button>
          </>
        ) : (
          <button onClick={onToggleProtection} className="p97-outline p97-big mb-3">{t.enableProtection || 'Activer la protection'}</button>
        )}
      </div>
    </div>
  );
};

export default ProtectedView;
