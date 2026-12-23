import { AlertLevel } from '../types/telemetry';

export const FT_TO_M = 0.3048;

export function formatAltitude(ft: number, unit: 'ft' | 'm'): string {
  if (unit === 'm') return `${(ft * FT_TO_M).toFixed(2)} m`;
  return `${ft.toFixed(1)} ft`;
}

export function formatTemp(c: number, unit: 'C' | 'F'): string {
  if (unit === 'F') return `${((c * 9) / 5 + 32).toFixed(1)} °F`;
  return `${c.toFixed(1)} °C`;
}

export function evaluateThreshold(value: number, warn: number, crit: number): AlertLevel {
  if (value >= crit) return 'critical';
  if (value >= warn) return 'warning';
  return 'normal';
}

export function formatMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function formatDurationMinSec(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}m ${String(sec).padStart(2, '0')}s`;
}

export function formatTempValue(c: number, unit: 'C' | 'F'): { value: string; unit: string } {
  return unit === 'F' ? { value: ((c * 9) / 5 + 32).toFixed(1), unit: '°F' } : { value: c.toFixed(1), unit: '°C' };
}

/** Local east/north metres of a WGS-84 point relative to an origin (flat-earth, fine for < 1 km). */
export function toLocalMetres(lat: number, lon: number, originLat: number, originLon: number): { x: number; y: number } {
  const y = (lat - originLat) * 111320;
  const x = (lon - originLon) * 111320 * Math.cos((originLat * Math.PI) / 180);
  return { x, y };
}

export function compassPoint(deg: number): string {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}
