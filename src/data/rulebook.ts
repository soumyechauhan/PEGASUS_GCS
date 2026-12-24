import { ManualWaypoint, MissionPhase, MissionType, ZoneState } from '../types/telemetry';

/**
 * Limits and facts taken from the SPROS ISDC 2027 Rulebook.
 * Section numbers are kept next to each value so the UI can cite them.
 */
export const ISDC_RULES = {
  event: 'SPROS · ISDC 2027',
  team: 'DRONE PEGASUS',
  venue: 'DSU Bengaluru South · 1–2 Feb 2027',
  maxAltFt: 25, // §1.8 — exceeding 25 ft AGL = immediate disqualification
  warnAltFt: 22.5,
  maxBaseDistM: 500, // §1.8
  warnBaseDistM: 450,
  maxWeightKg: 2.0, // §2.2
  maxBudgetInr: 400000, // §1.5
  maxBaseStationMembers: 4, // §3.1
  maxInterventions: 1, // §3.1 — one per entire finals
  interventionPenaltyPct: 30, // §3.1
  setupSec: 600, // §3.0 — 10 min setup
  scienceMissionSec: 600, // §3.2 — 10 min
  techMissionSec: 900, // §3.3 — 15 min
  presentationPrepSec: 900, // §3.2.5 / §3.3.6 — 15 min to prepare
  minSamplesPerZone: 2, // §3.2.1
  deploymentZoneCm: 30, // §3.2.3
  sensorDimensionsMm: '50 × 14 mm (AA cell)', // §3.2.4
  sensorMassG: '15–31 g',
  panelSizeM: '0.4–1.0 m', // §3.3.4
  panelHeightM: '0.4–1.0 m',
  vicinityRadiusM: 50, // §3.3.1
  vicinityObjects: '3–5', // §3.3.2
  baseAntennaMaxM: 3, // §2.3
  gpsDatum: 'WGS 84 · decimal degrees', // §1.8
  disclaimer:
    'MANUAL PILOTING ONLY — waypoints and map overlays are visual references. Autonomous flight is prohibited at ISDC 2027.',
};

export const POINTS = {
  sddr: 50,
  science: 200,
  technology: 200,
  pima: 50,
  total: 500,
};

export function missionDurationSec(m: MissionType): number {
  return m === 'science' ? ISDC_RULES.scienceMissionSec : ISDC_RULES.techMissionSec;
}

export function phaseDurationSec(phase: MissionPhase, m: MissionType): number {
  if (phase === 'setup') return ISDC_RULES.setupSec;
  return missionDurationSec(m);
}

export const PHASE_LABEL: Record<MissionPhase, string> = {
  setup: 'Setup',
  mission: 'Mission',
};

export const INITIAL_WAYPOINTS: ManualWaypoint[] = [
  { id: 'BASE', label: 'Base', lat: 28.750394, lon: 77.117849 },
  { id: 'Z1', label: 'Z1', lat: 28.75072, lon: 77.11835 },
  { id: 'Z2', label: 'Z2', lat: 28.75088, lon: 77.11742 },
  { id: 'Z3', label: 'Z3', lat: 28.75005, lon: 77.11828 },
];

export const INITIAL_ZONES: ZoneState[] = [
  { id: 'Z1', name: 'Zone 1', targetFt: 10, centre: null },
  { id: 'Z2', name: 'Zone 2', targetFt: 15, centre: null },
  { id: 'Z3', name: 'Zone 3', targetFt: 20, centre: null },
];

/** §3.2.1 — the sensor goes to one of the three zones or a 4th site chosen by the judges. */
export const DEPLOY_SITES = [
  { id: 'Z1', label: 'Zone 1' },
  { id: 'Z2', label: 'Zone 2' },
  { id: 'Z3', label: 'Zone 3' },
  { id: 'J4', label: 'Judge site 4 (rift / crater / gap)' },
];

export interface VicinityObject {
  id: string;
  name: string;
  condition: 'Intact' | 'Tilted' | 'Damaged' | 'Unknown';
  media: number;
  scale: boolean;
  lat: number;
  lon: number;
  rangeM: number;
}

/** Reference position of the rover's solar panel (Technology mission). */
export const PANEL_POS = { lat: 28.7505, lon: 77.118 };

const rangeFromPanel = (lat: number, lon: number) =>
  Math.round(Math.hypot((lat - PANEL_POS.lat) * 111320, (lon - PANEL_POS.lon) * 111320 * Math.cos((PANEL_POS.lat * Math.PI) / 180)));

const obj = (o: Omit<VicinityObject, 'rangeM'>): VicinityObject => ({ ...o, rangeM: rangeFromPanel(o.lat, o.lon) });

export const DUMMY_OBJECTS: VicinityObject[] = [
  obj({ id: 'OBJ-01', name: 'Sensor-module cube', condition: 'Intact', media: 2, scale: true, lat: 28.75059, lon: 77.1181 }),
  obj({ id: 'OBJ-02', name: 'Instrument box', condition: 'Tilted', media: 1, scale: false, lat: 28.75067, lon: 77.1178 }),
  obj({ id: 'OBJ-03', name: 'Short tripod stand', condition: 'Intact', media: 0, scale: false, lat: 28.75025, lon: 77.11827 }),
];

/** §3.3.1 sub-tasks — may be completed in any order. */
export const TECH_TASKS = [
  { id: 'locate', label: 'Locate outpost & rover', short: 'Locate' },
  { id: 'before', label: 'Before photo of panel', short: 'Before' },
  { id: 'clean', label: 'Clean panel (non-liquid)', short: 'Clean' },
  { id: 'after', label: 'After photo of cleaned area', short: 'After' },
  { id: 'survey', label: '50 m vicinity survey', short: 'Survey' },
  { id: 'land', label: 'Return & land at launch zone', short: 'Land' },
] as const;

export type TechTaskId = (typeof TECH_TASKS)[number]['id'];

/** Presentation contents for each mission (§3.2.5, §3.3.6). */
export const PRESENTATION_ITEMS: Record<MissionType, string[]> = {
  science: [
    'Environmental data from each zone',
    'Analysis of imagery',
    'Sensor deployment overview with photo/video',
    'Comparison with known Martian atmosphere',
  ],
  technology: [
    'Mission overview: objectives, outcome, time used',
    'Cleaning method (non-damaging, no residue)',
    'Before/after evidence with annotated boundaries',
    'Vicinity survey map (50 m radius)',
    'Geolocation & traceability of every record',
    'Performance metrics (flight time, distance)',
    'Lessons learned',
  ],
};
export const KEY_RULES: { ref: string; text: string }[] = [
  { ref: '§1.8', text: 'Maximum flight altitude is 25 ft AGL.' },
  { ref: '§1.8', text: 'Maximum distance from base station is 500 m.' },
  { ref: '§2.2', text: 'Maximum permitted drone weight is 2 kg.' },
  { ref: '§2.3', text: 'Base antenna height must not exceed 3 m.' },
  { ref: '§3.0', text: 'Mission setup time is limited to 10 minutes.' },
  { ref: '§3.1', text: 'Maximum of one intervention is permitted.' },
  { ref: '§3.2', text: 'Science mission duration is 10 minutes.' },
  { ref: '§3.3', text: 'Technology mission duration is 15 minutes.' },
];
