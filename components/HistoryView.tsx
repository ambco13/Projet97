import React, { useEffect, useMemo, useState } from 'react';
import { X, ChevronUp } from 'lucide-react';
import { EmergencyLog } from '../types';
import MapView from './MapView';

interface Props {
  logs: EmergencyLog[];
  language: string;
  onClose: () => void;
  translations: any;
}

type LogFilter = 'ALL' | EmergencyLog['type'];

const HistoryView: React.FC<Props> = ({ logs, language, onClose, translations: t }) => {
  const [selectedMap, setSelectedMap] = useState<EmergencyLog | null>(null);
  const [selectedLog, setSelectedLog] = useState<EmergencyLog | null>(null);
  const [activeFilter, setActiveFilter] = useState<LogFilter>('ALL');

  const isFrench = language === 'fr';

  const downloadProof = (log: EmergencyLog) => {
    const report = `PROJECT 97 - REPORT\nREF: ${log.id}\nTIMESTAMP: ${log.timestamp}\nTYPE: ${log.type}\nDETAIL: ${log.detail}`;
    const blob = new Blob([report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `P97_Proof_${log.id.slice(-6)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const shareLog = async (log: EmergencyLog) => {
    const text = `${isFrench ? 'Alerte' : 'Alert'} #${log.id.slice(-6)}\n${log.detail}\n${log.timestamp}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Project 97 - ${log.type}`, text });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        window.alert(isFrench ? 'Détails copiés dans le presse-papiers.' : 'Details copied to clipboard.');
      }
    } catch {
      // Ignore cancel/unavailable share errors
    }
  };

  const filterLabels: Record<LogFilter, string> = {
    ALL: isFrench ? 'Tout' : 'All',
    TRIGGER: isFrench ? 'SOS' : 'SOS',
    AUDIO: isFrench ? 'Enregistrement' : 'Recording',
    LOCATION: isFrench ? 'GPS' : 'GPS',
    DETERRENCE: isFrench ? 'Vocal SOS' : 'SOS voice',
    SYSTEM: isFrench ? 'Système' : 'System',
  };

  const typeDescriptions: Record<EmergencyLog['type'], string> = {
    TRIGGER: isFrench ? 'Déclenchement SOS (manuel, voix, secousse...)' : 'SOS trigger (manual, voice, shake...)',
    AUDIO: isFrench ? 'Aucun enregistrement vocal actuellement (catégorie réservée pour une future version)' : 'No voice recording currently (reserved category for a future version)',
    LOCATION: isFrench ? 'Position GPS envoyée' : 'GPS position update',
    DETERRENCE: isFrench ? 'Message vocal anti-agression diffusé pendant le SOS (diffusion uniquement, pas d’enregistrement)' : 'Automatic deterrence voice message played during SOS (playback only, no recording)',
    SYSTEM: isFrench ? 'Événement technique de l’application' : 'Technical app event',
  };

  const allFilters: LogFilter[] = ['ALL', 'TRIGGER', 'AUDIO', 'LOCATION', 'DETERRENCE', 'SYSTEM'];

  const disabledFilters = useMemo(() => {
    return allFilters.reduce<Record<LogFilter, boolean>>((acc, filter) => {
      if (filter === 'ALL') {
        acc[filter] = false;
        return acc;
      }
      acc[filter] = !logs.some((log) => log.type === filter);
      return acc;
    }, {
      ALL: false,
      TRIGGER: false,
      AUDIO: false,
      LOCATION: false,
      DETERRENCE: false,
      SYSTEM: false,
    });
  }, [logs]);

  const filteredLogs = useMemo(() => {
    if (activeFilter === 'ALL') return logs;
    return logs.filter((log) => log.type === activeFilter);
  }, [activeFilter, logs]);

  useEffect(() => {
    if (activeFilter !== 'ALL' && disabledFilters[activeFilter]) {
      setActiveFilter('ALL');
    }
  }, [activeFilter, disabledFilters]);

  const typeCount = useMemo(() => logs.reduce<Record<EmergencyLog['type'], number>>((acc, log) => {
    acc[log.type] = (acc[log.type] || 0) + 1;
    return acc;
  }, { TRIGGER: 0, AUDIO: 0, LOCATION: 0, DETERRENCE: 0, SYSTEM: 0 }), [logs]);

  return (
    <div className="p97-screen">
      <div className="p97-scroll p97-scrollbar flex flex-col">
        <button onClick={onClose} aria-label={t.close || 'Fermer'} className="p97-icon-btn self-end"><X size={22} /></button>
        <h1 className="p97-title-xl mt-2">{t.logs}</h1>
        <p className="p97-muted">{t.securityReports}</p>

        <div className="flex flex-wrap gap-2 mt-4">
          {allFilters.map((filter) => (
            <button
              key={filter}
              onClick={() => !disabledFilters[filter] && setActiveFilter(filter)}
              disabled={disabledFilters[filter]}
              aria-pressed={activeFilter === filter}
              className="p97-pill p97-filter"
            >
              {filter === 'ALL'
                ? `${isFrench ? 'Tout afficher' : 'Show all'} ${logs.length}`
                : `${filterLabels[filter]} ${typeCount[filter]}`}
            </button>
          ))}
        </div>
        {activeFilter !== 'ALL' && (
          <p className="p97-muted text-sm leading-snug mt-3">{typeDescriptions[activeFilter]}</p>
        )}

        {logs.length === 0 ? (
          <div className="mt-10">
            <p className="p97-title-l">{t.noLogs}</p>
            <p className="p97-muted">{t.noIncident}</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <p className="p97-muted mt-10">{isFrench ? 'Rien à afficher' : 'Nothing to display'}</p>
        ) : (
          <div className="p97-rows mt-5">
            {filteredLogs.map((log) => (
              <button
                key={log.id}
                onClick={() => setSelectedLog(log)}
                className="w-full flex items-start gap-4 py-3.5 text-start border-b border-[var(--p97-line)]"
              >
                <span dir="ltr" className="p97-condensed text-2xl min-w-[84px] shrink-0">{log.timestamp}</span>
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{log.detail}</span>
                  <span className="block p97-muted text-[0.9375rem]">{filterLabels[log.type] ?? log.type} <bdi>#{log.id.slice(-4)}</bdi></span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedLog && (
        <div className="absolute inset-0 z-[115] bg-black/70 flex items-end">
          <div className="w-full max-h-full overflow-y-auto rounded-t-[var(--p97-r-xl)] bg-[var(--p97-surface-1)] p-6" style={{ paddingBottom: 'calc(1.5rem + var(--p97-safe-bottom))' }}>
            <div className="flex justify-between items-center gap-3">
              <p dir="ltr" className="p97-muted">REF {selectedLog.id.slice(-6)}</p>
              <button onClick={() => setSelectedLog(null)} aria-label={t.close || 'Fermer'} className="p97-icon-btn"><ChevronUp size={22} /></button>
            </div>
            <p className="p97-title-m mt-2 break-words">{selectedLog.detail}</p>
            <p className="p97-muted mt-1">{selectedLog.timestamp}</p>
            <div className="grid grid-cols-3 gap-2 mt-4">
              {([
                { key: 'map', label: t.map, style: 'p97-solid', onClick: () => setSelectedMap(selectedLog), disabled: !selectedLog.coordinates },
                { key: 'share', label: t.share, style: 'p97-outline !bg-transparent', onClick: () => shareLog(selectedLog), disabled: false },
                { key: 'proof', label: t.proof, style: 'p97-outline !bg-transparent', onClick: () => downloadProof(selectedLog), disabled: false },
              ]).map(({ key, label, style, onClick, disabled }) => (
                <button key={key} onClick={onClick} disabled={disabled} className={`${style} min-h-[56px] !px-2`}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedMap && (
        <div className="p97-page absolute inset-0 z-[120] flex flex-col p-6" style={{ paddingTop: 'calc(1.5rem + var(--p97-safe-top))', paddingBottom: 'calc(1.5rem + var(--p97-safe-bottom))' }}>
          <button onClick={() => setSelectedMap(null)} aria-label={t.close || 'Fermer'} className="p97-icon-btn self-end mb-4"><X size={22} /></button>
          <div className="flex-1 min-h-0 overflow-hidden rounded-[var(--p97-r-lg)] bg-[var(--p97-map)]">
            {selectedMap.coordinates && <MapView lat={selectedMap.coordinates.lat} lng={selectedMap.coordinates.lng} zoom={18} />}
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoryView;
