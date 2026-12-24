import React from 'react';
import { Panel, StatusTag } from '../ui/Primitives';

interface MarsPrediction {
  temperature_k: number;
  temperature_c?: number;
  pressure_pa: number;
  pressure_hpa: number;
  relative_humidity_pct: number;
}

interface MarsClock {
  earth_utc: string;
  curiosity_sol: number;
  lmst: string;
  season: string;
  clock_reference: string;
}

interface MarsApiResponse {
  sol: number;
  lmst: string;
  season?: string;
  mars_clock?: MarsClock;
  predictions: MarsPrediction;
  detail?: string;
}

const API_URL = 'http://127.0.0.1:8765/api/mars/predict-now';
const REFRESH_INTERVAL_MS = 30000;

export const MarsPredictionPanel: React.FC = () => {
  const [result, setResult] = React.useState<MarsApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [lastUpdated, setLastUpdated] = React.useState<Date | null>(null);

  const inFlight = React.useRef(false);
  const mounted = React.useRef(true);

  React.useEffect(() => {
    mounted.current = true;

    const fetchPrediction = async () => {
      if (inFlight.current) return;
      inFlight.current = true;

      try {
        const response = await fetch(API_URL, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });

        const data = await response.json() as MarsApiResponse;

        if (!response.ok) {
          throw new Error(data.detail || `Mars prediction failed (${response.status}).`);
        }

        if (!data.predictions || !data.mars_clock) {
          throw new Error('Mars API returned incomplete prediction data.');
        }

        if (mounted.current) {
          setResult(data);
          setError('');
          setLastUpdated(new Date());
          setLoading(false);
        }
      } catch (err) {
        if (mounted.current) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not connect to the Mars prediction service.'
          );
          setLoading(false);
        }
      } finally {
        inFlight.current = false;
      }
    };

    void fetchPrediction();

    const interval = window.setInterval(() => {
      void fetchPrediction();
    }, REFRESH_INTERVAL_MS);

    return () => {
      mounted.current = false;
      window.clearInterval(interval);
    };
  }, []);

  const p = result?.predictions;
  const clock = result?.mars_clock;

  const formatEarthTime = (value?: string) => {
    if (!value) return '--';

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString(undefined, {
          year: 'numeric',
          month: 'short',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          timeZone: 'UTC',
          timeZoneName: 'short',
        });
  };

  return (
    <Panel
      title="Mars Atmospheric Model · NASA MSL REMS"
      className="mars-panel"
      right={
        <StatusTag level={error ? 'warn' : result ? 'ok' : 'muted'}>
          {error ? 'SERVICE ERROR' : result ? 'AUTO UPDATE · 30 SEC' : 'CONNECTING'}
        </StatusTag>
      }
    >
      {error && (
        <div role="alert" className="tone-warn small" style={{ padding: '6px 2px' }}>
          {error}
          <div className="muted small" style={{ marginTop: 4 }}>
            Check that the PEGASUS backend is running on port 8765. Automatic retry will continue.
          </div>
        </div>
      )}

      {!result && loading && (
        <div className="muted small" style={{ padding: 12 }}>
          Connecting to Mars clock and loading atmospheric predictions...
        </div>
      )}

      {result && clock && p && (
        <>
          <div className="mars-clock-grid">
            <div>
              <div className="muted small">Curiosity Mission Sol</div>
              <div className="num mars-clock-value">{clock.curiosity_sol}</div>
            </div>
            <div>
              <div className="muted small">Local Mean Solar Time</div>
              <div className="num mars-clock-value">{clock.lmst}</div>
            </div>
            <div>
              <div className="muted small">Martian Season</div>
              <div className="num mars-season-value">{clock.season}</div>
            </div>
          </div>

          <div className="mars-time-info muted small">
            <span>Earth UTC: {formatEarthTime(clock.earth_utc)}</span>
            <span>Mars clock: {clock.clock_reference}</span>
          </div>

          <div className="mars-prediction-divider">
            

            <div className="mars-metrics-grid">
              <div className="mars-metric">
                <div className="muted small">Temperature</div>
                <div className="num mars-metric-value">
                  {p.temperature_k.toFixed(2)} K
                </div>
                <div className="muted small">
                  {p.temperature_c !== undefined
                    ? `${p.temperature_c.toFixed(2)} °C`
                    : `${(p.temperature_k - 273.15).toFixed(2)} °C`}
                </div>
              </div>

              <div className="mars-metric">
                <div className="muted small">Surface Pressure</div>
                <div className="num mars-metric-value">
                  {p.pressure_pa.toFixed(2)} Pa
                </div>
                <div className="muted small">
                  {p.pressure_hpa.toFixed(3)} hPa
                </div>
              </div>

              <div className="mars-metric">
                <div className="muted small">Relative Humidity</div>
                <div className="num mars-metric-value">
                  {p.relative_humidity_pct.toFixed(2)} %
                </div>
              </div>
            </div>
          </div>

          
        </>
      )}

      
    </Panel>
  );
};



