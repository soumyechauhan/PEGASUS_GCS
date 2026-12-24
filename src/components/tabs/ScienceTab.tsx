
import React from 'react';
import { MarsPredictionPanel } from './MarsPredictionPanel';
import { useGcs } from '../../store/GcsContext';
import { DEPLOY_SITES, PRESENTATION_ITEMS } from '../../data/rulebook';
import { Panel, StatusTag } from '../ui/Primitives';
import { formatTempValue } from '../../utils/units';
import { ZoneTargetFt } from '../../types/telemetry';

function download(name: string, body: string, type: string) {
  const blob = new Blob([body], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export const ScienceTab: React.FC = () => {
  const g = useGcs();

  const {
    scienceSamples,
    media,
    settings,
    zones,
    activeZoneId,
    payload,
    deploySite,
    releaseMethod,
    environmentReading,
    environmentStale,
  } = g;

  const sensorConnected =
    environmentReading !== null && !environmentStale;

  const liveTemp = sensorConnected
    ? formatTempValue(environmentReading.tempC, settings.tempUnit)
    : null;

  const zoneStats = zones.map((z) => ({
    z,
    n: scienceSamples.filter((x) => x.zoneId === z.id).length,
    photos: media.filter((m) => m.zone === z.id && m.type === 'photo').length,
  }));

  const zonesDone = zoneStats.filter(
    (s) => s.n >= 2 && s.photos >= 1 && s.z.centre
  ).length;

  const photoCount = media.filter((m) => m.type === 'photo').length;

  const exportCsv = () =>
    download(
      'pegasus-science-readings.csv',
      [
        'id,utc,zone,target_ft,lat,lon,alt_ft,temp_c,humidity_pct,pressure_hpa,source,sensor_id',
        ...scienceSamples.map((s) => {
          const tgt = zones.find((z) => z.id === s.zoneId)?.targetFt ?? '';

          return `${s.id},${new Date(s.timestamp).toISOString()},${s.zoneId},${tgt},${s.lat.toFixed(6)},${s.lon.toFixed(6)},${s.altitudeFt.toFixed(1)},${s.tempC.toFixed(2)},${s.humidityPct.toFixed(2)},${s.pressureHpa.toFixed(2)},${s.source},${s.sensorId}`;
        }),
      ].join('\n'),
      'text/csv'
    );

  const exportJson = () =>
    download(
      'pegasus-science-readings.json',
      JSON.stringify(
        {
          exportedAtUtc: new Date().toISOString(),
          datum: 'WGS84',
          zones,
          samples: scienceSamples,
        },
        null,
        2
      ),
      'application/json'
    );

  const mean = (xs: number[]) =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

  const avgRows = [
    ...zones.map((z) => ({
      id: z.id,
      name: z.name,
      list: scienceSamples.filter((x) => x.zoneId === z.id),
    })),
    { id: 'all', name: 'All zones', list: scienceSamples },
  ].map((r) => {
    const t = mean(r.list.map((x) => x.tempC));
    const formatted = t === null
      ? null
      : formatTempValue(t, settings.tempUnit);

    return {
      ...r,
      temp: formatted ? `${formatted.value} ${formatted.unit}` : '—',
      hum: mean(r.list.map((x) => x.humidityPct)),
      pres: mean(r.list.map((x) => x.pressureHpa)),
    };
  });

  const presDone = [
    zoneStats.every((s) => s.n >= 2),
    photoCount > 0,
    payload === 'DEPLOYED',
    false,
  ];

  return (
    <div className="page science-page">
      <div className="page-head">
        <h1 className="page-title">Science mission</h1>

        <span className="page-summary num">
          {zonesDone}/3 zones done · {scienceSamples.length} readings · {photoCount} photos
        </span>

        <div className="btn-row push">
          <button className="btn" onClick={exportCsv}>
            Export CSV
          </button>

          <button className="btn" onClick={exportJson}>
            Export JSON
          </button>
        </div>
      </div>

      {/* LIVE BME680 SENSOR PANEL */}
      <Panel
        className="bme-panel"
        title="Live environmental sensor · BME680"
        right={
          <StatusTag level={sensorConnected ? 'ok' : 'warn'}>
            {sensorConnected ? 'REAL SENSOR CONNECTED' : 'SENSOR OFFLINE / STALE'}
          </StatusTag>
        }
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '16px',
            padding: '12px 4px',
          }}
        >
          <div>
            <div className="muted small">Temperature</div>
            <div className="num" style={{ fontSize: '24px', fontWeight: 600 }}>
              {sensorConnected && liveTemp
                ? `${liveTemp.value} ${liveTemp.unit}`
                : '—'}
            </div>
          </div>

          <div>
            <div className="muted small">Humidity</div>
            <div className="num" style={{ fontSize: '24px', fontWeight: 600 }}>
              {sensorConnected
                ? `${environmentReading.humidityPct.toFixed(1)} %`
                : '—'}
            </div>
          </div>

          <div>
            <div className="muted small">Pressure</div>
            <div className="num" style={{ fontSize: '24px', fontWeight: 600 }}>
              {sensorConnected
                ? `${environmentReading.pressureHpa.toFixed(1)} hPa`
                : '—'}
            </div>
          </div>
        </div>

        <div
          className="muted small"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            padding: '4px',
          }}
        >
          <span>
            Source: {sensorConnected ? 'BME680 · REAL' : 'Waiting for real sensor data'}
          </span>

          <span>
            {sensorConnected
              ? `Last update: ${new Date(environmentReading.timestamp).toLocaleTimeString([], { hour12: false })}`
              : 'WebSocket: ws://127.0.0.1:8765/ws/sensors'}
          </span>
        </div>
      </Panel>

      <MarsPredictionPanel />

      <div className="page-grid grid-sci">
        <div className="col">
          <Panel title="Zones">
            <table className="table">
              <thead>
                <tr>
                  <th>Zone</th>
                  <th>Height set by judges</th>
                  <th className="num-col">Readings</th>
                  <th className="num-col">Photos</th>
                  <th>GPS centre</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {zoneStats.map(({ z, n, photos }) => {
                  const done = n >= 2 && photos >= 1 && z.centre;

                  return (
                    <tr
                      key={z.id}
                      className={z.id === activeZoneId ? 'sel' : ''}
                      onClick={() => g.setActiveZoneId(z.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td><b>{z.name}</b></td>

                      <td>
                        <div
                          className="seg"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {([10, 15, 20] as ZoneTargetFt[]).map((ft) => (
                            <button
                              key={ft}
                              className={z.targetFt === ft ? 'on' : ''}
                              onClick={() => g.setZoneTarget(z.id, ft)}
                            >
                              {ft} ft
                            </button>
                          ))}
                        </div>
                      </td>

                      <td className="num-col">{n} / 2</td>
                      <td className="num-col">{photos}</td>

                      <td className="num">
                        {z.centre ? (
                          `${z.centre.lat.toFixed(6)}, ${z.centre.lon.toFixed(6)}`
                        ) : (
                          <button
                            className="link-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              g.recordZoneCentre(z.id);
                            }}
                          >
                            Save now
                          </button>
                        )}
                      </td>

                      <td>
                        {done ? (
                          <StatusTag level="ok">Done</StatusTag>
                        ) : n > 0 ? (
                          <StatusTag level="muted">In progress</StatusTag>
                        ) : (
                          <StatusTag level="muted">Not started</StatusTag>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>

          <Panel title="Readings" className="fill">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Zone</th>
                    <th className="num-col">Height</th>
                    <th className="num-col">Temp</th>
                    <th className="num-col">Humidity</th>
                    <th className="num-col">Pressure</th>
                    <th>Source</th>
                  </tr>
                </thead>

                <tbody>
                  {[...scienceSamples].reverse().map((s) => {
                    const tgt = zones.find((z) => z.id === s.zoneId)?.targetFt;
                    const off =
                      tgt !== undefined &&
                      Math.abs(s.altitudeFt - tgt) > 1.5;

                    const tv = formatTempValue(s.tempC, settings.tempUnit);

                    return (
                      <tr key={s.id}>
                        <td className="num">
                          {new Date(s.timestamp).toLocaleTimeString([], {
                            hour12: false,
                          })}
                        </td>

                        <td>{s.zoneId}</td>

                        <td
                          className="num-col"
                          title={off ? `Target was ${tgt} ft` : undefined}
                        >
                          {s.altitudeFt.toFixed(1)} ft
                          {off && <span className="tone-warn"> Ã¢Å¡Â </span>}
                        </td>

                        <td className="num-col">
                          {tv.value} {tv.unit}
                        </td>

                        <td className="num-col">
                          {s.humidityPct.toFixed(1)} %
                        </td>

                        <td className="num-col">
                          {s.pressureHpa.toFixed(1)} hPa
                        </td>

                        <td>
                          <StatusTag level={s.source === 'REAL' ? 'ok' : 'muted'}>
                            {s.source === 'REAL' ? 'BME680' : 'SIM'}
                          </StatusTag>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="col">
          <Panel
            title="Sensor deployment"
            right={
              <StatusTag level={payload === 'DEPLOYED' ? 'ok' : 'muted'}>
                {payload === 'SECURED'
                  ? 'Secured'
                  : payload === 'ARMED'
                    ? 'Armed'
                    : 'Deployed'}
              </StatusTag>
            }
          >
            <label className="field">
              <span>Site</span>

              <select
                className="select"
                value={deploySite}
                onChange={(e) => g.setDeploySite(e.target.value)}
              >
                {DEPLOY_SITES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Method</span>

              <select
                className="select"
                value={releaseMethod}
                onChange={(e) => g.setReleaseMethod(e.target.value)}
              >
                <option>Controlled hover release</option>
                <option>Landing to place</option>
              </select>
            </label>

            <p className="muted small hint">
              AA-size sensor into a 30 cm circle. Accuracy and method are both judged.
            </p>

            <div className="btn-row">
              {payload !== 'DEPLOYED' && (
                <button className="btn btn-primary" onClick={g.advancePayload}>
                  {payload === 'SECURED' ? 'Arm' : 'Release'}
                </button>
              )}

              <button className="btn" onClick={g.resetPayload}>
                Reset
              </button>
            </div>
          </Panel>

          <Panel title="Presentation checklist">
            <ul className="checklist">
              {PRESENTATION_ITEMS.science.map((item, i) => (
                <li key={item}>
                  <span className={`ck ${presDone[i] ? 'on' : ''}`}>
                    {presDone[i] ? 'Ã¢Å“â€œ' : ''}
                  </span>

                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Panel>

          
        </div>
      </div>
    </div>
  );
};



