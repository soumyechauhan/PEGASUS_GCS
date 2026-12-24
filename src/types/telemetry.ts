export type AlertLevel = 'normal' | 'warning' | 'critical';
export type TabId = 'flight' | 'science' | 'technology' | 'evidence' | 'diagnostics';
export type DataSourceMode = 'simulator' | 'websocket' | 'replay';
export type MissionType = 'science' | 'technology';
export type UnitDistance = 'ft' | 'm';
export type UnitTemp = 'C' | 'F';

/** Rulebook §3.0: 10 min setup, then the mission. */
export type MissionPhase = 'setup' | 'mission';

/** Rulebook §3.2.1: judges assign 10, 15 or 20 ft AGL per zone. */
export type ZoneTargetFt = 10 | 15 | 20;

export type PayloadState = 'SECURED' | 'ARMED' | 'DEPLOYED';

export interface TelemetryFrame {
  timestamp: number;
  missionElapsedSec: number;
  source: 'SIM' | 'REAL';
  armed: boolean;
  mode: 'ALT_HOLD (MANUAL)' | 'MANUAL' | 'DISARMED';
  rollDeg: number;
  pitchDeg: number;
  headingDeg: number;
  altitudeAglFt: number;
  verticalSpeedMs: number;
  baseDistanceM: number;
  totalPathDistanceM: number;
  groundSpeedMs: number;
  lat: number;
  lon: number;
  xM: number;
  yM: number;
  gpsAccuracyM: number;
  batteryVoltageV: number;
  batteryCurrentA: number;
  batteryPct: number;
  gpsFix: '3D RTK-FLOAT' | 'RTK_FIX' | 'NO_FIX';
  gpsSats: number;
  linkQualityLabel: string;
  rssiDbm: number;
  packetLossPct: number;
  rttMs: number;
  latencyMs: number;
  loopRateHz: number;
  packetRateHz: number;
  cpuPct: number | null;
  memPct: number | null;
  tempC: number;
  humidityPct: number;
  pressureHpa: number;
  ages: {
    fcMs: number;
    lidarMs: number;
    gpsMs: number;
    envMs: number;
    batMs: number;
  };
}

export interface ScienceSample {
  id: string;
  timestamp: number;
  zoneId: string;
  lat: number;
  lon: number;
  altitudeFt: number;
  tempC: number;
  humidityPct: number;
  pressureHpa: number;
  source: 'SIM' | 'REAL';
  sensorId: string;
}

export interface AlertEvent {
  id: string;
  timestamp: number;
  level: AlertLevel;
  category: 'LIMIT' | 'ARMING' | 'MODE' | 'BATTERY' | 'GPS' | 'LINK' | 'STALE' | 'MISSION';
  message: string;
}

export interface CapturedMedia {
  id: string;
  timestamp: number;
  type: 'photo' | 'video';
  zone: string;
  label: string;
  altitudeFt: number;
  lat: number;
  lon: number;
  source: 'SIM' | 'REAL';
}

export interface ManualWaypoint {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

export interface ZoneState {
  id: string;
  name: string;
  targetFt: ZoneTargetFt;
  /** GPS coordinates of the zone centre, recorded by the team (§3.2.1). */
  centre: { lat: number; lon: number } | null;
}

export interface Toast {
  id: string;
  level: AlertLevel;
  message: string;
}

export interface SettingsState {
  distanceUnit: UnitDistance;
  tempUnit: UnitTemp;
  altWarnFt: number;
  altCritFt: number;
  distWarnM: number;
  distCritM: number;
  audioEnabled: boolean;
  dataSource: DataSourceMode;
  wsUrl: string;
  staleThresholdMs: number;
  reducedMotion: boolean;
}

export interface EnvironmentSensorReading {
  type: 'environment';
  timestamp: number;
  source: 'REAL';
  tempC: number;
  humidityPct: number;
  pressureHpa: number;
}
