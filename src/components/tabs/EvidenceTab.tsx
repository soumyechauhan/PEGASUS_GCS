import React, { useState } from 'react';
import { useGcs } from '../../store/GcsContext';
import { formatMMSS } from '../../utils/units';
import { Panel } from '../ui/Primitives';

function download(name: string, body: string, type: string) {
  const blob = new Blob([body], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour12: false });

export const EvidenceTab: React.FC = () => {
  const { history, scienceSamples, media, alerts, replayIndex, setReplayIndex, isPlayingReplay, setIsPlayingReplay, addAlert, missionType, interventions, zones } = useGcs();
  const [query, setQuery] = useState('');
  const [onlyWarnings, setOnlyWarnings] = useState(false);

  const current = history[replayIndex] ?? history[history.length - 1];
  const peakAlt = history.reduce((m, f) => Math.max(m, f.altitudeAglFt), 0);
  const maxDist = history.reduce((m, f) => Math.max(m, f.baseDistanceM), 0);

  const addNote = () => {
    if (!current) return;
    addAlert('normal', 'MISSION', `Note at T+${formatMMSS(current.missionElapsedSec)}: ${current.altitudeAglFt.toFixed(1)} ft, ${current.lat.toFixed(6)}, ${current.lon.toFixed(6)}`);
  };

  const exportCsv = () => {
    const rows = [
      'timestamp_iso,elapsed,mode,alt_ft,ground_speed_ms,vertical_speed_ms,heading_deg,roll_deg,pitch_deg,base_dist_m,bat_pct,bat_v,gps_fix,sats,lat,lon,rssi_dbm,rtt_ms',
      ...history.map((f) =>
        [
          new Date(f.timestamp).toISOString(),
          formatMMSS(f.missionElapsedSec),
          `"${f.mode}"`,
          f.altitudeAglFt.toFixed(1),
          f.groundSpeedMs.toFixed(2),
          f.verticalSpeedMs.toFixed(2),
          f.headingDeg.toFixed(1),
          f.rollDeg.toFixed(1),
          f.pitchDeg.toFixed(1),
          f.baseDistanceM.toFixed(1),
          f.batteryPct,
          f.batteryVoltageV.toFixed(2),
          `"${f.gpsFix}"`,
          f.gpsSats,
          f.lat.toFixed(6),
          f.lon.toFixed(6),
          f.rssiDbm,
          f.rttMs,
        ].join(',')
      ),
    ].join('\n');
    download('pegasus-telemetry-log.csv', rows, 'text/csv');
  };

  const exportReport = () => {
    const frames = history
      .slice(-40)
      .reverse()
      .map((f) => `<tr><td>${time(f.timestamp)}</td><td>${formatMMSS(f.missionElapsedSec)}</td><td>${f.altitudeAglFt.toFixed(1)} ft</td><td>${f.groundSpeedMs.toFixed(2)} m/s</td><td>${f.batteryPct}%</td><td>${f.lat.toFixed(6)}, ${f.lon.toFixed(6)}</td></tr>`)
      .join('');
    const events = alerts
      .slice(0, 60)
      .map((a) => `<tr><td>${time(a.timestamp)}</td><td>${a.category}</td><td>${esc(a.message)}</td></tr>`)
      .join('');
    const zoneRows = zones
      .map((z) => `<tr><td>${z.name}</td><td>${z.targetFt} ft</td><td>${scienceSamples.filter((s) => s.zoneId === z.id).length}</td><td>${z.centre ? `${z.centre.lat.toFixed(6)}, ${z.centre.lon.toFixed(6)}` : '—'}</td></tr>`)
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Pegasus mission report</title><style>body{font-family:system-ui,sans-serif;padding:24px;color:#111;max-width:1000px;margin:auto;line-height:1.4}h2{margin-top:24px;font-size:16px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left}th{color:#555}</style></head><body><h1>Pegasus — ${missionType === 'science' ? 'Science' : 'Technology'} mission report</h1><p>ISDC 2027 · ${new Date().toLocaleString()} · WGS 84</p><p>Peak altitude <b>${peakAlt.toFixed(1)} ft</b> · Max distance <b>${maxDist.toFixed(0)} m</b> · Readings <b>${scienceSamples.length}</b> · Media <b>${media.length}</b> · Interventions <b>${interventions}</b></p><h2>Zones</h2><table><tr><th>Zone</th><th>Target</th><th>Readings</th><th>GPS centre</th></tr>${zoneRows}</table><h2>Telemetry (latest 40)</h2><table><tr><th>Time</th><th>Elapsed</th><th>Altitude</th><th>Speed</th><th>Battery</th><th>Position</th></tr>${frames}</table><h2>Events</h2><table><tr><th>Time</th><th>Type</th><th>Message</th></tr>${events}</table></body></html>`;
    download('pegasus-mission-report.html', html, 'text/html');
  };

  const q = query.trim().toLowerCase();
  const frames = [...history]
    .reverse()
    .filter((f) => !q || `${time(f.timestamp)} ${formatMMSS(f.missionElapsedSec)} ${f.altitudeAglFt.toFixed(1)} ${f.lat.toFixed(6)} ${f.lon.toFixed(6)}`.includes(q))
    .slice(0, 200);
  const events = alerts.filter((a) => (!onlyWarnings || a.level !== 'normal') && (!q || `${a.category} ${a.message}`.toLowerCase().includes(q)));

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Evidence</h1>
        <span className="page-summary num">
          Peak {peakAlt.toFixed(1)} ft · max {maxDist.toFixed(0)} m from base · {scienceSamples.length} readings · {media.length} media
        </span>
        <div className="btn-row push">
          <button className="btn" onClick={addNote}>Add note</button>
          <button className="btn" onClick={exportCsv}>Export CSV</button>
          <button className="btn btn-primary" onClick={exportReport}>Export report</button>
        </div>
      </div>

      <section className="panel replay-bar" aria-label="Replay">
        <button className="btn" onClick={() => setIsPlayingReplay(!isPlayingReplay)}>
          {isPlayingReplay ? '❚❚ Pause' : '▶ Replay'}
        </button>
        <input
          type="range"
          className="scrubber"
          aria-label="Replay position"
          min={0}
          max={Math.max(0, history.length - 1)}
          value={Math.min(replayIndex, Math.max(0, history.length - 1))}
          onChange={(e) => setReplayIndex(Number(e.target.value))}
        />
        <span className="num replay-readout">
          {current ? `T+${formatMMSS(current.missionElapsedSec)} · ${current.altitudeAglFt.toFixed(1)} ft · ${current.groundSpeedMs.toFixed(1)} m/s` : '—'}
        </span>
        <button
          className="btn"
          onClick={() => {
            setIsPlayingReplay(false);
            setReplayIndex(history.length - 1);
          }}
        >
          Live
        </button>
      </section>

      <div className="page-grid grid-evi">
        <Panel
          title="Telemetry log"
          className="fill"
          right={<input className="input" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search logs" />}
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th className="num-col">Elapsed</th>
                  <th className="num-col">Altitude</th>
                  <th className="num-col">Speed</th>
                  <th className="num-col">Heading</th>
                  <th className="num-col">Battery</th>
                  <th>Position</th>
                  <th className="num-col">Signal</th>
                </tr>
              </thead>
              <tbody>
                {frames.map((f) => (
                  <tr
                    key={`${f.timestamp}-${f.missionElapsedSec}`}
                    className={current && f.timestamp === current.timestamp ? 'sel' : ''}
                    onClick={() => {
                      const idx = history.findIndex((h) => h.timestamp === f.timestamp);
                      if (idx >= 0) setReplayIndex(idx);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <td className="num">{time(f.timestamp)}</td>
                    <td className="num-col">{formatMMSS(f.missionElapsedSec)}</td>
                    <td className="num-col">{f.altitudeAglFt.toFixed(1)} ft</td>
                    <td className="num-col">{f.groundSpeedMs.toFixed(1)} m/s</td>
                    <td className="num-col">{Math.round(f.headingDeg)}°</td>
                    <td className="num-col">{f.batteryPct}%</td>
                    <td className="num">{f.lat.toFixed(6)}, {f.lon.toFixed(6)}</td>
                    <td className="num-col">{f.rssiDbm} dBm</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="col">
          <Panel
            title="Events"
            className="fill"
            right={
              <label className="check-inline">
                <input type="checkbox" checked={onlyWarnings} onChange={(e) => setOnlyWarnings(e.target.checked)} /> Warnings only
              </label>
            }
          >
            <div className="table-wrap">
              {events.length === 0 ? (
                <div className="empty">No events.</div>
              ) : (
                <ul className="feed">
                  {events.slice(0, 100).map((a) => (
                    <li key={a.id}>
                      <span className="num muted">{time(a.timestamp)}</span>
                      <span className={a.level === 'critical' ? 'tone-crit' : a.level === 'warning' ? 'tone-warn' : ''}>{a.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>

          <Panel title="Media" className="fill">
            <div className="table-wrap">
              {media.length === 0 ? (
                <div className="empty">No photos or videos yet.</div>
              ) : (
                <ul className="feed">
                  {media.map((m) => (
                    <li key={m.id}>
                      <span className="num muted">{time(m.timestamp)}</span>
                      <span>
                        {m.type === 'photo' ? 'Photo' : 'Video'} · {m.zone} · {m.altitudeFt.toFixed(1)} ft
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
};
