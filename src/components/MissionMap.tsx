import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGcs } from '../store/GcsContext';
import { toLocalMetres } from '../utils/units';

/**
 * Local tactical map, drawn in metres east/north of the base station.
 * Marker and label sizes are set in screen pixels (via ResizeObserver) so the
 * map stays legible at any panel size. Visual reference only — waypoints are
 * not sent to the drone (manual flight).
 */
export const MissionMap: React.FC = () => {
  const { waypoints, history, telemetry, zones, activeZoneId, deploySite, missionType, scienceSamples, media } = useGcs();
  const base = waypoints.find((w) => w.id === 'BASE') ?? waypoints[0];
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 300, h: 200 });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: Math.max(50, e.contentRect.width), h: Math.max(50, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    const wps = waypoints.map((w) => ({ ...w, ...toLocalMetres(w.lat, w.lon, base.lat, base.lon) }));
    const trail = history.slice(-240).map((f) => ({ x: f.xM, y: f.yM }));
    const xs = [...wps.map((p) => p.x), ...trail.map((p) => p.x), telemetry.xM, -30, 30];
    const ys = [...wps.map((p) => p.y), ...trail.map((p) => p.y), telemetry.yM, -30, 30];
    let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    // Match the container's aspect so the map fills it, then pad by ~28 px.
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    let w = maxX - minX, h = maxY - minY;
    const aspect = box.w / box.h;
    if (w / h < aspect) w = h * aspect;
    else h = w / aspect;
    const s = w / box.w; // metres per pixel
    w += 56 * s;
    h += 56 * s;
    minX = cx - w / 2;
    maxX = cx + w / 2;
    minY = cy - h / 2;
    maxY = cy + h / 2;
    return { wps, trail, minX, maxX, minY, maxY, w, h, mpp: w / box.w };
  }, [waypoints, history, telemetry.xM, telemetry.yM, base.lat, base.lon, box.w, box.h]);

  const sx = (x: number) => x - geo.minX;
  const sy = (y: number) => geo.maxY - y;
  const px = (n: number) => n * geo.mpp; // pixels → map units
  const fs = px(11.5);

  const trailPath = geo.trail.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(2)},${sy(p.y).toFixed(2)}`).join(' ');
  const deployWp = geo.wps.find((w) => w.id === deploySite);
  const scaleLen = geo.w > 160 ? 50 : 20;

  return (
    <div className="map-box" ref={boxRef}>
      <svg
        className="mission-map"
        viewBox={`0 0 ${geo.w.toFixed(2)} ${geo.h.toFixed(2)}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Tactical map: base, science zones, and drone track"
      >
        {/* range rings around base */}
        {[25, 50, 100].map((r) => (
          <g key={r}>
            <circle cx={sx(0)} cy={sy(0)} r={r} className="map-ring" strokeWidth={px(1)} strokeDasharray={`${px(4)} ${px(4)}`} />
            <text x={sx(0)} y={sy(0) + r - px(4)} textAnchor="middle" className="map-ring-lbl" fontSize={px(10)}>
              {r} m
            </text>
          </g>
        ))}

        {trailPath && <path d={trailPath} className="map-trail" strokeWidth={px(2)} />}

        {missionType === 'science' && deployWp && (
          <circle cx={sx(deployWp.x)} cy={sy(deployWp.y)} r={px(13)} className="map-deploy" strokeWidth={px(1.5)} strokeDasharray={`${px(3)} ${px(2)}`}>
            <title>Sensor deployment target (30 cm circle on site)</title>
          </circle>
        )}

        {geo.wps.map((w) => {
          const zone = zones.find((z) => z.id === w.id);
          const isBase = w.id === 'BASE';
          const isActive = w.id === activeZoneId && missionType === 'science';
          const samples = scienceSamples.filter((s) => s.zoneId === w.id).length;
          const photos = media.filter((m) => m.zone === w.id && m.type === 'photo').length;
          const done = zone ? samples >= 2 && photos >= 1 && !!zone.centre : false;
          const rightSide = sx(w.x) > geo.w * 0.62;
          const label = isBase ? 'BASE' : `${w.label}${zone ? ` · ${zone.targetFt} ft` : ''}`;
          return (
            <g key={w.id} className={`map-wp ${isBase ? 'is-base' : ''} ${isActive ? 'is-active' : ''} ${done ? 'is-done' : ''}`}>
              <title>
                {isBase ? 'Base station' : `${zone?.name ?? w.label} · target ${zone?.targetFt ?? '—'} ft · ${samples} reading(s), ${photos} photo(s)`}
                {`\n${w.lat.toFixed(6)}, ${w.lon.toFixed(6)}`}
              </title>
              {isBase ? (
                <rect x={sx(w.x) - px(6)} y={sy(w.y) - px(6)} width={px(12)} height={px(12)} rx={px(2)} className="map-wp-dot" strokeWidth={px(1.5)} />
              ) : (
                <circle cx={sx(w.x)} cy={sy(w.y)} r={px(6)} className="map-wp-dot" strokeWidth={px(1.5)} />
              )}
              <text
                x={sx(w.x) + (rightSide ? -px(11) : px(11))}
                y={sy(w.y) + fs * 0.36}
                textAnchor={rightSide ? 'end' : 'start'}
                className="map-wp-lbl"
                fontSize={fs}
                strokeWidth={px(3)}
              >
                {label}
              </text>
            </g>
          );
        })}

        <g transform={`translate(${sx(telemetry.xM)},${sy(telemetry.yM)}) rotate(${telemetry.headingDeg})`} className="map-drone">
          <title>{`Drone · ${telemetry.altitudeAglFt.toFixed(1)} ft · ${Math.round(telemetry.headingDeg)}°`}</title>
          <path d={`M0,${-px(10)} L${px(7)},${px(7)} L0,${px(3.5)} L${-px(7)},${px(7)} Z`} strokeWidth={px(1.2)} />
        </g>

        <g transform={`translate(${geo.w - px(18)},${px(22)})`} className="map-north">
          <path d={`M0,${-px(10)} L${px(5)},${px(4)} L0,${px(1)} L${-px(5)},${px(4)} Z`} />
          <text y={px(17)} textAnchor="middle" fontSize={px(10)}>
            N
          </text>
        </g>
        <g transform={`translate(${px(12)},${geo.h - px(12)})`} className="map-scale">
          <line x1={0} y1={0} x2={scaleLen} y2={0} strokeWidth={px(1.5)} />
          <line x1={0} y1={-px(4)} x2={0} y2={px(1)} strokeWidth={px(1.5)} />
          <line x1={scaleLen} y1={-px(4)} x2={scaleLen} y2={px(1)} strokeWidth={px(1.5)} />
          <text x={scaleLen + px(5)} y={px(3.5)} fontSize={px(10)}>
            {scaleLen} m
          </text>
        </g>
      </svg>
    </div>
  );
};
