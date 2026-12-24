
import React, { useEffect, useMemo, useState } from 'react';
import { GcsProvider, useGcs } from './store/GcsContext';
import { FlightTab } from './components/tabs/FlightTab';
import { ScienceTab } from './components/tabs/ScienceTab';
import { TechnologyTab } from './components/tabs/TechnologyTab';
import { EvidenceTab } from './components/tabs/EvidenceTab';
import { DiagnosticsTab } from './components/tabs/DiagnosticsTab';
import { SettingsModal } from './components/SettingsModal';
import { Toasts } from './components/Toasts';
import { SignalBars } from './components/ui/Primitives';
import { ISDC_RULES, PHASE_LABEL, phaseDurationSec } from './data/rulebook';
import { MissionPhase, TabId } from './types/telemetry';
import { FT_TO_M, formatMMSS } from './utils/units';

const TABS: { id: TabId; label: string }[] = [
  { id: 'flight', label: 'Flight' },
  { id: 'science', label: 'Science' },
  { id: 'technology', label: 'Technology' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'diagnostics', label: 'Diagnostics' },
];

export function rssiBars(rssi: number): number {
  if (rssi > -60) return 4;
  if (rssi > -70) return 3;
  if (rssi > -80) return 2;
  if (rssi > -90) return 1;
  return 0;
}

/** Minutes of battery left, keeping a 20% reserve. */
function useBatteryEstimate(): number | null {
  const { history } = useGcs();

  return useMemo(() => {
    if (history.length < 20) return null;

    const a = history[Math.max(0, history.length - 480)];
    const b = history[history.length - 1];

    const dtMin = (b.timestamp - a.timestamp) / 60000;
    const drop = a.batteryPct - b.batteryPct;

    if (dtMin <= 0.2 || drop <= 0) return null;

    return Math.max(0, b.batteryPct - 20) / (drop / dtMin);
  }, [history]);
}

const Clock: React.FC = () => {
  const [t, setT] = useState(new Date());

  useEffect(() => {
    const id = window.setInterval(() => setT(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className="clock num">
      {t.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })}
    </span>
  );
};

const MissionClock: React.FC = () => {
  const {
    phase,
    setPhase,
    remainingSec,
    clockRunning,
    toggleClock,
    resetClock,
    missionType,
  } = useGcs();

  const total = phaseDurationSec(phase, missionType);
  const tone = remainingSec <= 60
    ? 'crit'
    : remainingSec <= 120
      ? 'warn'
      : '';

  return (
    <div className="mclock">
      <div className="seg" role="radiogroup" aria-label="Phase">
        {(['setup', 'mission'] as MissionPhase[]).map((p) => (
          <button
            key={p}
            role="radio"
            aria-checked={phase === p}
            className={phase === p ? 'on' : ''}
            onClick={() => setPhase(p)}
          >
            {PHASE_LABEL[p]}
          </button>
        ))}
      </div>

      <strong
        className={`mclock-time num ${tone ? `tone-${tone}` : ''}`}
        title={`Total duration: ${formatMMSS(total)}`}
      >
        {formatMMSS(remainingSec)}
      </strong>

      <button
        className="icon-btn timer-btn"
        onClick={toggleClock}
        title={clockRunning ? 'Pause (Space)' : 'Start (Space)'}
        aria-label={clockRunning ? 'Pause timer' : 'Start timer'}
      >
        {clockRunning ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14M16 5v14" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5l12 7-12 7V5z" />
          </svg>
        )}
      </button>

      <button
        className="icon-btn timer-btn"
        onClick={resetClock}
        title="Reset timer"
        aria-label="Reset timer"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 2.64-6.36L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </button>
    </div>
  );
};

const Shell: React.FC = () => {
  const g = useGcs();

  const {
    activeTab,
    setActiveTab,
    missionType,
    setMissionType,
    telemetry,
    settings,
    altStatus,
    distStatus,
    isStale,
    interventions,
  } = g;

  const batMin = useBatteryEstimate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;

      if (
        el &&
        (
          el.tagName === 'INPUT' ||
          el.tagName === 'SELECT' ||
          el.tagName === 'TEXTAREA' ||
          el.isContentEditable
        )
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape') {
        g.setSettingsOpen(false);
        return;
      }

      if (g.settingsOpen) return;

      const idx = ['1', '2', '3', '4', '5'].indexOf(e.key);

      if (idx >= 0) {
        setActiveTab(TABS[idx].id);
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          g.toggleClock();
          break;

        case 'c':
          g.capturePhoto();
          break;

        case 'r':
          g.toggleRecording();
          break;

        case 'l':
          if (missionType === 'science') g.logSample();
          break;

        case 'g':
          if (missionType === 'science') g.recordZoneCentre();
          break;

        case '[':
        case ']': {
          const ids = g.zones.map((z) => z.id);
          const i = ids.indexOf(g.activeZoneId);

          g.setActiveZoneId(
            ids[
              e.key === ']'
                ? (i + 1) % ids.length
                : (i - 1 + ids.length) % ids.length
            ],
          );
          break;
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [g, missionType, setActiveTab]);

  const tone = (s: string) =>
    s === 'critical'
      ? 'tone-crit'
      : s === 'warning'
        ? 'tone-warn'
        : '';

  const inM = settings.distanceUnit === 'm';

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
            >
              <path
                d="M12 2L4 20L12 16L20 20L12 2Z"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          </div>

          <div className="brand-text">
            <div className="brand-name">PEGASUS</div>
            <div className="brand-sub">
              ISDC 2027 | {telemetry.source === 'SIM' ? 'Simulator' : 'Ground Control'}
            </div>
          </div>
        </div>

        <div
          className="seg seg-mission"
          role="radiogroup"
          aria-label="Mission"
        >
          <button
            role="radio"
            aria-checked={missionType === 'science'}
            className={missionType === 'science' ? 'on' : ''}
            onClick={() => setMissionType('science')}
          >Science</button>

          <button
            role="radio"
            aria-checked={missionType === 'technology'}
            className={missionType === 'technology' ? 'on' : ''}
            onClick={() => setMissionType('technology')}
          >
            Technology
          </button>
        </div>

        <MissionClock />

        <div className="readouts" role="group" aria-label="Key telemetry">
          <div className="readout" title="Altitude above ground - maximum 25 ft">
            <span className="readout-lbl">Altitude</span>

            <span className={`readout-val num ${tone(altStatus)}`}>
              {inM
                ? (telemetry.altitudeAglFt * FT_TO_M).toFixed(2)
                : telemetry.altitudeAglFt.toFixed(1)}
              <small>{inM ? 'm' : 'ft'}</small>
            </span>
          </div>

          <div
            className="readout"
            title={
              batMin !== null
                ? `About ${Math.floor(batMin)} min to 20% reserve`
                : 'Battery'
            }
          >
            <span className="readout-lbl">Battery</span>

            <span
              className={`readout-val num ${
                telemetry.batteryPct <= 20
                  ? 'tone-crit'
                  : telemetry.batteryPct <= 35
                    ? 'tone-warn'
                    : ''
              }`}
            >
              {telemetry.batteryPct}
              <small>%</small>
            </span>
          </div>

          <div className="readout" title="Distance from base - maximum 500 m">
            <span className="readout-lbl">Distance</span>

            <span className={`readout-val num ${tone(distStatus)}`}>
              {telemetry.baseDistanceM.toFixed(0)}
              <small>m</small>
            </span>
          </div>

          <div
            className="readout"
            title={`RSSI ${telemetry.rssiDbm} dBm | RTT ${telemetry.rttMs} ms`}
          >
            <span className="readout-lbl">Link</span>

            <span className={`readout-val ${isStale ? 'tone-crit' : ''}`}>
              {isStale
                ? 'Lost'
                : <SignalBars level={rssiBars(telemetry.rssiDbm)} label="Link" />}
            </span>
          </div>
        </div>

        <div className="top-actions">
          <button
            className="btn btn-quiet"
            onClick={() => {
              if (
                window.confirm(
                  `Log an intervention?\n\nOnly 1 is allowed for the whole finals and it costs 30% of this mission's points.\n\nUsed so far: ${interventions}`,
                )
              ) {
                g.requestIntervention();
              }
            }}
            title="Interventions used (maximum 1, minus 30% mission points)"
          >
            Intervention{' '}
            <span
              className={`num ${interventions > 0 ? 'tone-crit' : ''}`}
            >
              {interventions}/{ISDC_RULES.maxInterventions}
            </span>
          </button>

          <button
            className="icon-btn"
            onClick={() => g.setSettingsOpen(true)}
            title="Settings"
            aria-label="Settings"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.09-.03a1.7 1.7 0 0 0-1.8.5l-.06.07h-3.4l-.02-.09a1.7 1.7 0 0 0-1.2-1.36l-.09-.02-1.7-2.94.06-.06a1.7 1.7 0 0 0 .34-1.88l-.04-.09-1.7-2.94.09-.02a1.7 1.7 0 0 0 1.2-1.36l.02-.09h3.4l.06.07a1.7 1.7 0 0 0 1.8.5l.09-.03 1.7 2.94-.06.06a1.7 1.7 0 0 0-.34 1.88z" transform="translate(0 -3)" />
              <circle cx="12" cy="12" r="9" />
            </svg>
          </button>
        </div>
      </header>

      <div className="navbar">
        <nav className="tabs" aria-label="Sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`tab ${activeTab === t.id ? 'on' : ''}`}
              onClick={() => setActiveTab(t.id)}
              aria-current={activeTab === t.id ? 'page' : undefined}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="nav-meta">
          <span>
            GPS{' '}
            {telemetry.gpsFix === 'NO_FIX'
              ? <b className="tone-crit">no fix</b>
              : `${telemetry.gpsSats} sats`}
          </span>

          <span className="sep">|</span>
          <span>Manual flight</span>
          <span className="sep">|</span>
          <Clock />
        </div>
      </div>

      <main className={`main main-${activeTab}`}>
        {activeTab === 'flight' && <FlightTab />}
        {activeTab === 'science' && <ScienceTab />}
        {activeTab === 'technology' && <TechnologyTab />}
        {activeTab === 'evidence' && <EvidenceTab />}
        {activeTab === 'diagnostics' && <DiagnosticsTab />}
      </main>

      <SettingsModal />
      <Toasts />
    </div>
  );
};

export default function App() {
  return (
    <GcsProvider>
      <Shell />
    </GcsProvider>
  );
}


