import React, { useState } from 'react';
import { useGcs } from '../../store/GcsContext';
import { TECH_TASKS } from '../../data/rulebook';
import { MissionMap } from '../MissionMap';
import { Panel } from '../ui/Primitives';
import { FT_TO_M, compassPoint, formatTempValue } from '../../utils/units';

type ViewMode = 'fpv' | 'downward' | 'map';

const AltitudePanel: React.FC = () => {
  const { telemetry, altStatus, zones, activeZoneId, missionType, settings } = useGcs();
  const zone = zones.find((z) => z.id === activeZoneId);
  const targetFt = missionType === 'science' ? zone?.targetFt : undefined;
  const scaleMax = 30;
  const pct = (ft: number) => `${Math.min(100, Math.max(0, (ft / scaleMax) * 100))}%`;
  const delta = targetFt !== undefined ? telemetry.altitudeAglFt - targetFt : null;
  const inM = settings.distanceUnit === 'm';
  const tone = altStatus === 'critical' ? 'tone-crit' : altStatus === 'warning' ? 'tone-warn' : '';

  return (
    <Panel title="Altitude" className="alt-panel">
      <div className="alt-body">
        <div className="alt-read">
          <div className={`alt-num num ${tone}`}>
            {inM ? (telemetry.altitudeAglFt * FT_TO_M).toFixed(2) : telemetry.altitudeAglFt.toFixed(1)}
            <span>{inM ? 'm' : 'ft'}</span>
          </div>
          <div className="alt-line">
            {altStatus === 'critical' ? (
              <span className="tone-crit">Above 25 ft — descend</span>
            ) : altStatus === 'warning' ? (
              <span className="tone-warn">Close to 25 ft limit</span>
            ) : (
              <span className="muted">Limit 25 ft</span>
            )}
          </div>
          {delta !== null && (
            <div className="alt-line">
              <span className="muted">{zone?.id} target {targetFt} ft</span>
              <b className="num">{Math.abs(delta) <= 1 ? 'on target' : `${delta > 0 ? '↓' : '↑'} ${Math.abs(delta).toFixed(1)} ft`}</b>
            </div>
          )}
        </div>
        <div className="alt-gauge" role="meter" aria-valuemin={0} aria-valuemax={scaleMax} aria-valuenow={telemetry.altitudeAglFt} aria-label="Altitude, limit 25 ft">
          <div className="alt-track">
            <div className={`alt-fill ${tone}`} style={{ height: pct(telemetry.altitudeAglFt) }} />
            <div className="alt-limit" style={{ bottom: pct(25) }} />
            {targetFt !== undefined && <div className="alt-tgt" style={{ bottom: pct(targetFt) }} />}
          </div>
          <div className="alt-ticks num" aria-hidden="true">
            {[25, 20, 15, 10, 5, 0].map((v) => (
              <span key={v} style={{ bottom: pct(v) }}>{v}</span>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
};

const AttitudePanel: React.FC = () => {
  const { telemetry } = useGcs();
  const pitchPx = Math.max(-20, Math.min(20, telemetry.pitchDeg * 1.6));
  return (
    <Panel title="Attitude">
      <div className="att-body">
        <svg viewBox="-50 -50 100 100" className="att-ball" role="img" aria-label={`Roll ${telemetry.rollDeg.toFixed(1)}°, pitch ${telemetry.pitchDeg.toFixed(1)}°`}>
          <defs>
            <clipPath id="att-clip"><circle r="46" /></clipPath>
          </defs>
          <g clipPath="url(#att-clip)">
            <g transform={`rotate(${-telemetry.rollDeg}) translate(0 ${pitchPx})`}>
              <rect x="-80" y="-80" width="160" height="80" className="att-sky" />
              <rect x="-80" y="0" width="160" height="80" className="att-ground" />
              <line x1="-80" y1="0" x2="80" y2="0" className="att-horizon" />
            </g>
          </g>
          <circle r="46" className="att-rim" />
          <path d="M-24 0 H-8 M24 0 H8" className="att-plane" />
          <circle r="2" className="att-plane-dot" />
        </svg>
        <dl className="kv kv-rows">
          <div><dt>Pitch</dt><dd className="num">{telemetry.pitchDeg.toFixed(1)}°</dd></div>
          <div><dt>Roll</dt><dd className="num">{telemetry.rollDeg.toFixed(1)}°</dd></div>
          <div><dt>Heading</dt><dd className="num">{telemetry.headingDeg.toFixed(0)}° {compassPoint(telemetry.headingDeg)}</dd></div>
        </dl>
      </div>
    </Panel>
  );
};

const FlightDataPanel: React.FC = () => {
  const { telemetry, addAlert } = useGcs();
  const mins = Math.floor(telemetry.missionElapsedSec / 60);
  const secs = Math.floor(telemetry.missionElapsedSec % 60);
  const coords = `${telemetry.lat.toFixed(6)}, ${telemetry.lon.toFixed(6)}`;
  const copy = () =>
    navigator.clipboard?.writeText(coords).then(
      () => addAlert('normal', 'GPS', 'Coordinates copied', true),
      () => undefined
    );

  return (
    <Panel title="Flight">
      <dl className="kv kv-2">
        <div><dt>Speed</dt><dd className="num">{telemetry.groundSpeedMs.toFixed(1)} <small>m/s</small></dd></div>
        <div><dt>Flight time</dt><dd className="num">{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</dd></div>
        <div><dt>From base</dt><dd className="num">{telemetry.baseDistanceM.toFixed(0)} <small>m</small></dd></div>
        <div><dt>Distance flown</dt><dd className="num">{telemetry.totalPathDistanceM} <small>m</small></dd></div>
      </dl>
      <button className="coords" onClick={copy} title="Click to copy (WGS 84)">
        <span className="muted">Position</span>
        <span className="num">{coords}</span>
      </button>
    </Panel>
  );
};

const CameraPanel: React.FC = () => {
  const { telemetry, capturePhoto, toggleRecording, isRecording, altStatus, isStale } = useGcs();
  const [view, setView] = useState<ViewMode>('fpv');

  return (
    <Panel
      title="Camera"
      className="cam-panel"
      right={
        <>
          <div className="seg" role="radiogroup" aria-label="Camera view">
            {(
              [['fpv', 'FPV'], ['downward', 'Down'], ['map', 'Map']] as [ViewMode, string][]
            ).map(([id, lbl]) => (
              <button key={id} role="radio" aria-checked={view === id} className={view === id ? 'on' : ''} onClick={() => setView(id)}>
                {lbl}
              </button>
            ))}
          </div>
          <button className="btn" onClick={() => capturePhoto()} title="Capture photo (C)">Photo</button>
          <button className={`btn ${isRecording ? 'btn-rec' : ''}`} onClick={toggleRecording} title="Record (R)">
            {isRecording ? '■ Stop' : '● Record'}
          </button>
        </>
      }
    >
      <div className={`viewport view-${view}`}>
        {view === 'map' ? (
          <div className="viewport-map"><MissionMap /></div>
        ) : (
          <>
            <div className="fpv-bg" style={view === 'fpv' ? { transform: `rotate(${-telemetry.rollDeg}deg) translateY(${telemetry.pitchDeg * 2}px)` } : undefined}>
              <div className="fpv-sky" />
              <div className="fpv-ground" />
            </div>
            <div className="hud-top num">{Math.round(telemetry.headingDeg)}° {compassPoint(telemetry.headingDeg)}</div>
            <div className="hud-box hud-left">
              <strong className="num">{telemetry.groundSpeedMs.toFixed(1)}</strong><small>m/s</small>
            </div>
            <div className={`hud-box hud-right ${altStatus !== 'nominal' ? 'hud-alert' : ''}`}>
              <strong className="num">{telemetry.altitudeAglFt.toFixed(1)}</strong><small>ft</small>
            </div>
            <svg className="hud-reticle" viewBox="-30 -30 60 60" aria-hidden="true">
              {view === 'downward' ? (
                <>
                  <circle r="14" />
                  <line x1="-22" x2="-8" y1="0" y2="0" />
                  <line x1="8" x2="22" y1="0" y2="0" />
                  <line y1="-22" y2="-8" x1="0" x2="0" />
                  <line y1="8" y2="22" x1="0" x2="0" />
                </>
              ) : (
                <><line x1="-20" x2="-6" y1="0" y2="0" /><line x1="6" x2="20" y1="0" y2="0" /></>
              )}
            </svg>
            {isRecording && <div className="hud-rec">● REC</div>}
          </>
        )}

        {altStatus !== 'nominal' && (
          <div className={`hud-banner ${altStatus === 'critical' ? 'crit' : 'warn'}`} role="alert">
            {altStatus === 'critical' ? 'Above 25 ft — descend now' : `Altitude ${telemetry.altitudeAglFt.toFixed(1)} ft — limit 25 ft`}
          </div>
        )}
        {isStale && (
          <div className="hud-stale" role="alert">
            <strong>Telemetry lost</strong><span>Values shown are the last received</span>
          </div>
        )}
      </div>
    </Panel>
  );
};

/** Displays real BME680 values separately from simulated flight telemetry. */
const AtmospherePanel: React.FC = () => {
  const { environmentReading, environmentStale, telemetry, settings } = useGcs();

  const hasRealSensor = !!environmentReading && !environmentStale;

  // Never label fallback simulator values as real sensor data.
  const tempC = hasRealSensor ? environmentReading.tempC : telemetry.tempC;
  const humidity = hasRealSensor ? environmentReading.humidityPct : telemetry.humidityPct;
  const pressure = hasRealSensor ? environmentReading.pressureHpa : telemetry.pressureHpa;

  const t = formatTempValue(tempC, settings.tempUnit);

  return (
    <Panel
      title="Atmosphere"
      className="atmosphere-panel"
      right={
        <span className={`status-tag ${hasRealSensor ? 'status-real' : 'status-sim'}`}>
          <span className="status-dot" />
          {hasRealSensor ? 'REAL BME680' : 'SIM / OFFLINE'}
        </span>
      }
    >
      <dl className="kv kv-3">
        <div>
          <dt>Temperature</dt>
          <dd className="num">{t.value}<small> {t.unit}</small></dd>
        </div>
        <div>
          <dt>Humidity</dt>
          <dd className="num">{humidity.toFixed(1)}<small> %</small></dd>
        </div>
        <div>
          <dt>Pressure</dt>
          <dd className="num">{pressure.toFixed(1)}<small> hPa</small></dd>
        </div>
      </dl>
      <div className="muted atmosphere-source">
        {hasRealSensor
          ? `BME680 · Updated ${new Date(environmentReading.timestamp).toLocaleTimeString()}`
          : 'Simulated values · Waiting for live BME680 data'}
      </div>
    </Panel>
  );
};

const ZonesPanel: React.FC = () => {
  const { zones, scienceSamples, media, activeZoneId, setActiveZoneId, logSample, recordZoneCentre } = useGcs();
  return (
    <Panel title="Zones" className="zones-panel">
      <ul className="zone-list">
        {zones.map((z) => {
          const n = scienceSamples.filter((s) => s.zoneId === z.id).length;
          const p = media.filter((m) => m.zone === z.id && m.type === 'photo').length;
          const done = n >= 2 && p >= 1 && !!z.centre;
          const active = z.id === activeZoneId;
          return (
            <li key={z.id}>
              <button className={`zone ${active ? 'on' : ''}`} onClick={() => setActiveZoneId(z.id)} aria-pressed={active}>
                <span className="zone-name">{z.name} <span className="muted">· {z.targetFt} ft</span></span>
                <span className="zone-meta num">
                  {done ? <span className="tone-ok">✓ Done</span> : <>{Math.min(n, 2)}/2{p ? ' · photo' : ''}{z.centre ? ' · GPS' : ''}</>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="btn-row">
        <button className="btn btn-primary" onClick={logSample} title="Log reading at selected zone (L)">Log reading</button>
        <button className="btn" onClick={() => recordZoneCentre()} title="Save zone GPS centre (G)">Save GPS</button>
      </div>
    </Panel>
  );
};

const TechTasksPanel: React.FC = () => {
  const { techDone, toggleTechTask } = useGcs();
  return (
    <Panel title="Tasks" className="zones-panel">
      <ul className="task-list">
        {TECH_TASKS.map((t) => (
          <li key={t.id}>
            <label className={`task ${techDone[t.id] ? 'done' : ''}`}>
              <input type="checkbox" checked={techDone[t.id]} onChange={() => toggleTechTask(t.id)} />
              <span className="task-box" aria-hidden="true">{techDone[t.id] ? '✓' : ''}</span>
              <span>{t.label}</span>
            </label>
          </li>
        ))}
      </ul>
    </Panel>
  );
};

export const FlightTab: React.FC = () => {
  const { missionType } = useGcs();
  return (
    <div className="flight">
      <div className="flight-cols">
        <div className="col">
          <AltitudePanel />
          <AttitudePanel />
          <FlightDataPanel />
        </div>
        <div className="col col-center">
          <CameraPanel />
        </div>
        <div className="col">
          <AtmospherePanel />
          {missionType === 'science' ? <ZonesPanel /> : <TechTasksPanel />}
          <Panel title="Map" className="map-panel">
            <div className="map-wrap"><MissionMap /></div>
          </Panel>
        </div>
      </div>
    </div>
  );
};