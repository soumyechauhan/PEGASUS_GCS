import React, { useEffect, useState } from 'react';
import { useGcs } from '../../store/GcsContext';
import { formatAltitude } from '../../utils/units';
import { Panel, Stat, StatusTag } from '../ui/Primitives';
import { ISDC_RULES } from '../../data/rulebook';

const PREFLIGHT: string[] = [
  `Drone under ${ISDC_RULES.maxWeightKg} kg, battery powered, stable hover`,
  'No 4G/5G or satellite link in use',
  `Base antenna no higher than ${ISDC_RULES.baseAntennaMaxM} m`,
  'Only declared bands/channels; RF checked before transmitting',
  'Spotter briefed: emergency land and kill switch',
  'Zone heights entered as assigned by judges',
  `No more than ${ISDC_RULES.maxBaseStationMembers} people at the base station`,
];

export const DiagnosticsTab: React.FC = () => {
  const { telemetry, settings, isStale, alerts } = useGcs();
  const stale = settings.staleThresholdMs;
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('pegasus_preflight_v1') || '{}');
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('pegasus_preflight_v1', JSON.stringify(checked));
    } catch {
      // ignore
    }
  }, [checked]);

  const ages: [string, number][] = [
    ['Flight controller', telemetry.ages.fcMs],
    ['Rangefinder', telemetry.ages.lidarMs],
    ['GPS', telemetry.ages.gpsMs],
    ['Atmosphere sensor', telemetry.ages.envMs],
    ['Battery', telemetry.ages.batMs],
  ];
  const nChecked = PREFLIGHT.filter((t) => checked[t]).length;

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Diagnostics</h1>
        <span className="page-summary">{isStale ? <span className="tone-crit">Telemetry lost</span> : settings.dataSource === 'simulator' ? 'Simulator data' : 'Live link'}</span>
      </div>

      <div className="stats">
        <Stat label="Packet rate" value={telemetry.packetRateHz.toFixed(1)} unit="Hz" tone={telemetry.packetRateHz < 5 ? 'warn' : undefined} />
        <Stat label="Signal" value={telemetry.rssiDbm} unit="dBm" tone={telemetry.rssiDbm < -85 ? 'crit' : telemetry.rssiDbm < -75 ? 'warn' : undefined} />
        <Stat label="Round trip" value={telemetry.rttMs} unit="ms" tone={telemetry.rttMs > 200 ? 'crit' : telemetry.rttMs > 100 ? 'warn' : undefined} />
        <Stat label="Packet loss" value={telemetry.packetLossPct.toFixed(1)} unit="%" tone={telemetry.packetLossPct > 5 ? 'crit' : telemetry.packetLossPct > 2 ? 'warn' : undefined} />
        <Stat label="Video delay" value={telemetry.latencyMs} unit="ms" tone={telemetry.latencyMs > 150 ? 'warn' : undefined} />
      </div>

      <div className="page-grid grid-3">
        <div className="col">
          <Panel title="Sensor updates">
            <table className="table">
              <tbody>
                {ages.map(([name, ms]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td className="num-col">{ms} ms</td>
                    <td className="num-col">{ms > stale ? <StatusTag level="crit">Stale</StatusTag> : <StatusTag level="ok">OK</StatusTag>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <Panel title="System events" className="fill">
            <div className="table-wrap">
              {alerts.length === 0 ? (
                <p className="empty">No events yet.</p>
              ) : (
                <ul className="feed">
                  {alerts.slice(0, 60).map((a) => (
                    <li key={a.id}>
                      <span className="muted num">{new Date(a.timestamp).toLocaleTimeString([], { hour12: false })}</span>
                      <span className={a.level === 'critical' ? 'tone-crit' : a.level === 'warning' ? 'tone-warn' : ''}>{a.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </div>

        <div className="col">
          <Panel title="Drone">
            <table className="table">
              <tbody>
                <tr><td>Altitude</td><td className="num-col">{formatAltitude(telemetry.altitudeAglFt, settings.distanceUnit)}</td></tr>
                <tr><td>Vertical speed</td><td className="num-col">{telemetry.verticalSpeedMs.toFixed(1)} m/s</td></tr>
                <tr><td>Mode</td><td className="num-col">{telemetry.mode}</td></tr>
                <tr><td>Armed</td><td className="num-col">{telemetry.armed ? 'Yes' : 'No'}</td></tr>
                <tr><td>GPS</td><td className="num-col">{telemetry.gpsFix} · {telemetry.gpsSats} sats</td></tr>
                <tr><td>GPS accuracy</td><td className="num-col">± {telemetry.gpsAccuracyM.toFixed(1)} m</td></tr>
              </tbody>
            </table>
          </Panel>

          <Panel title="Power and link" className="fill">
            <div className="table-wrap">
            <table className="table">
              <tbody>
                <tr><td>Battery</td><td className={`num-col ${telemetry.batteryPct < 20 ? 'tone-crit' : telemetry.batteryPct < 35 ? 'tone-warn' : ''}`}>{telemetry.batteryPct}%</td></tr>
                <tr><td>Voltage</td><td className="num-col">{telemetry.batteryVoltageV.toFixed(1)} V</td></tr>
                <tr><td>Current</td><td className="num-col">{telemetry.batteryCurrentA.toFixed(1)} A</td></tr>
                <tr><td>Link quality</td><td className="num-col">{telemetry.linkQualityLabel}</td></tr>
                <tr><td>Control loop</td><td className="num-col">{telemetry.loopRateHz.toFixed(0)} Hz</td></tr>
              </tbody>
            </table>
            </div>
          </Panel>
        </div>

        <Panel
          title="Pre-flight checklist"
          className="fill"
          right={
            <>
              <span className="muted num">{nChecked}/{PREFLIGHT.length}</span>
              <button className="link-btn" onClick={() => setChecked({})}>Clear</button>
            </>
          }
        >
          <ul className="checklist checklist-rows">
            {PREFLIGHT.map((txt) => (
              <li key={txt}>
                <label>
                  <input type="checkbox" checked={!!checked[txt]} onChange={() => setChecked((c) => ({ ...c, [txt]: !c[txt] }))} />
                  <span className={`ck ${checked[txt] ? 'on' : ''}`} aria-hidden="true">{checked[txt] ? '✓' : ''}</span>
                  <span className={checked[txt] ? 'muted' : ''}>{txt}</span>
                </label>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
};
