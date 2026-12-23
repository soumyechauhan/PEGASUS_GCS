import React, { useMemo, useRef, useState } from 'react';
import { TelemetryFrame } from '../types/telemetry';
import { formatMMSS } from '../utils/units';

interface Props {
  frames: TelemetryFrame[];
  selectedIndex: number;
  onSelect: (idx: number) => void;
  warnFt: number;
}

const W = 800;
const H = 220;
const M = { l: 40, r: 64, t: 12, b: 24 };

/** Altitude over time with the 25 ft disqualification line. One series, one axis. */
export const AltitudeChart: React.FC<Props> = ({ frames, selectedIndex, onSelect, warnFt }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const maxY = 30;

  const { path, area, xs } = useMemo(() => {
    const n = frames.length;
    const xs = frames.map((_, i) => M.l + (n <= 1 ? 0 : (i / (n - 1)) * (W - M.l - M.r)));
    const y = (v: number) => M.t + (1 - Math.min(maxY, v) / maxY) * (H - M.t - M.b);
    const path = frames.map((f, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${y(f.altitudeAglFt).toFixed(1)}`).join(' ');
    const area = n ? `${path} L${xs[n - 1].toFixed(1)},${H - M.b} L${xs[0].toFixed(1)},${H - M.b} Z` : '';
    return { path, area, xs };
  }, [frames]);

  const yOf = (v: number) => M.t + (1 - Math.min(maxY, v) / maxY) * (H - M.t - M.b);

  const idxFromEvent = (e: React.MouseEvent) => {
    const svg = ref.current;
    if (!svg || frames.length === 0) return null;
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const t = (x - M.l) / (W - M.l - M.r);
    return Math.max(0, Math.min(frames.length - 1, Math.round(t * (frames.length - 1))));
  };

  const shown = hover ?? selectedIndex;
  const f = frames[shown];
  const peak = frames.reduce((m, x) => Math.max(m, x.altitudeAglFt), 0);

  return (
    <div className="chart">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Altitude above ground over the last ${frames.length} frames; peak ${peak.toFixed(1)} ft; limit 25 ft`}
        onPointerMove={(e) => setHover(idxFromEvent(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const i = idxFromEvent(e);
          if (i !== null) onSelect(i);
        }}
        style={{ cursor: 'crosshair' }}
      >
        <g className="grid">
          {[0, 10, 20].map((v) => (
            <line key={v} x1={M.l} x2={W - M.r} y1={yOf(v)} y2={yOf(v)} />
          ))}
        </g>
        <g className="axis">
          {[0, 10, 20].map((v) => (
            <text key={v} x={M.l - 8} y={yOf(v) + 4} textAnchor="end">{v}</text>
          ))}
          <text x={M.l - 8} y={M.t + 2} textAnchor="end">ft</text>
        </g>
        <path d={area} className="area" />
        <path d={path} className="series" vectorEffect="non-scaling-stroke" />
        <line x1={M.l} x2={W - M.r} y1={yOf(warnFt)} y2={yOf(warnFt)} className="warnline" vectorEffect="non-scaling-stroke" />
        <line x1={M.l} x2={W - M.r} y1={yOf(25)} y2={yOf(25)} className="limit" vectorEffect="non-scaling-stroke" />
        <text x={W - M.r + 6} y={yOf(25) + 4} className="limit-lbl">25 ft DQ</text>
        {f && xs[shown] !== undefined && (
          <>
            <line x1={xs[shown]} x2={xs[shown]} y1={M.t} y2={H - M.b} className="xhair" vectorEffect="non-scaling-stroke" />
            <circle cx={xs[shown]} cy={yOf(f.altitudeAglFt)} r={4} className="xdot" vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
      {f && xs[shown] !== undefined && (
        <div className="chart-tip mono" style={{ left: `${(xs[shown] / W) * 100}%`, top: `${(yOf(f.altitudeAglFt) / H) * 100}%` }}>
          T+{formatMMSS(f.missionElapsedSec)} · <b>{f.altitudeAglFt.toFixed(1)} ft</b> · {f.groundSpeedMs.toFixed(1)} m/s
        </div>
      )}
    </div>
  );
};
