
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  AlertEvent,
  CapturedMedia,
  EnvironmentSensorReading,
  ManualWaypoint,
  MissionPhase,
  MissionType,
  PayloadState,
  ScienceSample,
  SettingsState,
  TabId,
  TelemetryFrame,
  Toast,
  ZoneState,
  ZoneTargetFt,
} from '../types/telemetry';

import {
  EnvironmentSensorAdapter,
  SimulatorTelemetryAdapter,
  WebSocketTelemetryAdapter,
} from '../data/telemetryClient';

import {
  INITIAL_WAYPOINTS,
  INITIAL_ZONES,
  ISDC_RULES,
  TechTaskId,
  phaseDurationSec,
} from '../data/rulebook';

import { beep } from '../utils/audio';

const DEFAULT_SETTINGS: SettingsState = {
  distanceUnit: 'ft',
  tempUnit: 'C',
  altWarnFt: ISDC_RULES.warnAltFt,
  altCritFt: ISDC_RULES.maxAltFt,
  distWarnM: ISDC_RULES.warnBaseDistM,
  distCritM: ISDC_RULES.maxBaseDistM,
  audioEnabled: false,
  dataSource: 'simulator',
  wsUrl: 'ws://127.0.0.1:8765/ws/telemetry',
  staleThresholdMs: 1500,
  reducedMotion: false,
};

const INITIAL_FRAME: TelemetryFrame = {
  timestamp: Date.now(),
  missionElapsedSec: 30,
  source: 'SIM',
  armed: true,
  mode: 'ALT_HOLD (MANUAL)',
  rollDeg: -2.4,
  pitchDeg: -2.5,
  headingDeg: 87.0,
  altitudeAglFt: 18.1,
  verticalSpeedMs: 0.38,
  baseDistanceM: 35.7,
  totalPathDistanceM: 73,
  groundSpeedMs: 2.33,
  lat: 28.750394,
  lon: 77.117849,
  xM: 24,
  yM: 26,
  gpsAccuracyM: 1.15,
  batteryVoltageV: 24.9,
  batteryCurrentA: 18.0,
  batteryPct: 93,
  gpsFix: '3D RTK-FLOAT',
  gpsSats: 14,
  linkQualityLabel: 'EXCELLENT',
  rssiDbm: -58,
  packetLossPct: 0.4,
  rttMs: 42,
  latencyMs: 36,
  loopRateHz: 20,
  packetRateHz: 19.8,
  cpuPct: null,
  memPct: null,
  tempC: 22.2,
  humidityPct: 34.0,
  pressureHpa: 1008.4,
  ages: {
    fcMs: 1,
    lidarMs: 75,
    gpsMs: 1,
    envMs: 200,
    batMs: 1,
  },
};

export type AltStatus = 'nominal' | 'warning' | 'critical';

interface GcsContextValue {
  activeTab: TabId;
  setActiveTab: (t: TabId) => void;

  missionType: MissionType;
  setMissionType: (m: MissionType) => void;

  telemetry: TelemetryFrame;
  history: TelemetryFrame[];
  isStale: boolean;

  // Independent environmental sensor
  environmentReading: EnvironmentSensorReading | null;
  environmentStale: boolean;

  altStatus: AltStatus;
  distStatus: AltStatus;

  scienceSamples: ScienceSample[];
  alerts: AlertEvent[];
  media: CapturedMedia[];

  waypoints: ManualWaypoint[];
  addWaypoint: (label: string, lat: number, lon: number) => void;

  settings: SettingsState;
  updateSettings: (patch: Partial<SettingsState>) => void;

  settingsOpen: boolean;
  setSettingsOpen: (v: boolean) => void;

  // Help overlay
  helpOpen: boolean;
  setHelpOpen: (v: boolean) => void;

  replayIndex: number;
  setReplayIndex: (idx: number) => void;

  isPlayingReplay: boolean;
  setIsPlayingReplay: (v: boolean) => void;

  capturePhoto: (label?: string) => void;
  toggleRecording: () => void;
  isRecording: boolean;

  addAlert: (
    level: AlertEvent['level'],
    category: AlertEvent['category'],
    message: string,
    toast?: boolean
  ) => void;

  // Mission clock
  phase: MissionPhase;
  setPhase: (p: MissionPhase) => void;
  remainingSec: number;
  clockRunning: boolean;
  toggleClock: () => void;
  resetClock: () => void;

  // Science zones
  zones: ZoneState[];
  activeZoneId: string;
  setActiveZoneId: (id: string) => void;
  setZoneTarget: (id: string, ft: ZoneTargetFt) => void;
  recordZoneCentre: (id?: string) => void;
  logSample: () => void;

  deploySite: string;
  setDeploySite: (id: string) => void;
  releaseMethod: string;
  setReleaseMethod: (m: string) => void;

  payload: PayloadState;
  advancePayload: () => void;
  resetPayload: () => void;

  // Technology mission
  techDone: Record<TechTaskId, boolean>;
  toggleTechTask: (id: TechTaskId) => void;

  // Interventions
  interventions: number;
  requestIntervention: () => void;

  // Toasts
  toasts: Toast[];
  dismissToast: (id: string) => void;
}

const GcsContext = createContext<GcsContextValue | null>(null);

function seedSamples(): ScienceSample[] {
  const z1 = INITIAL_WAYPOINTS[1];
  const z2 = INITIAL_WAYPOINTS[2];

  const mk = (
    id: string,
    ago: number,
    zoneId: string,
    wp: ManualWaypoint,
    alt: number,
    t: number,
    h: number,
    p: number
  ): ScienceSample => ({
    id,
    timestamp: Date.now() - ago,
    zoneId,
    lat: wp.lat,
    lon: wp.lon,
    altitudeFt: alt,
    tempC: t,
    humidityPct: h,
    pressureHpa: p,
    source: 'SIM',
    sensorId: 'ENV-DEMO-01',
  });

  return [
    mk('SMP-01', 18000, 'Z1', z1, 10.2, 22.1, 34.2, 1008.5),
    mk('SMP-02', 10000, 'Z1', z1, 10.1, 22.2, 34.0, 1008.4),
    mk('SMP-03', 4000, 'Z2', z2, 14.8, 22.3, 33.8, 1008.3),
  ];
}

const loadSettings = (): SettingsState => {
  try {
    const saved = localStorage.getItem('pegasus_gcs_settings_v3');

    return saved
      ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) }
      : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
};

export const GcsProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<TabId>('flight');

  const [missionType, setMissionTypeState] =
    useState<MissionType>('science');

  const [telemetry, setTelemetry] =
    useState<TelemetryFrame>(INITIAL_FRAME);

  const [history, setHistory] = useState<TelemetryFrame[]>([]);

  const [scienceSamples, setScienceSamples] =
    useState<ScienceSample[]>(seedSamples);

  // Independent BME680 sensor reading.
  const [environmentReading, setEnvironmentReading] =
    useState<EnvironmentSensorReading | null>(null);

  const [alerts, setAlerts] = useState<AlertEvent[]>([
    {
      id: 'ALT-INIT-02',
      timestamp: Date.now() - 6000,
      level: 'normal',
      category: 'GPS',
      message: '3D RTK-FLOAT lock acquired (14 sats)',
    },
    {
      id: 'ALT-INIT-01',
      timestamp: Date.now() - 12000,
      level: 'normal',
      category: 'LINK',
      message: 'Telemetry stream initialised (SIM · 4 Hz)',
    },
  ]);

  const [media, setMedia] = useState<CapturedMedia[]>([]);

  const [waypoints, setWaypoints] =
    useState<ManualWaypoint[]>(INITIAL_WAYPOINTS);

  const [settings, setSettings] =
    useState<SettingsState>(loadSettings);

  const [settingsOpen, setSettingsOpen] = useState(false);

  // Help overlay
  const [helpOpen, setHelpOpen] = useState(false);

  const [replayIndex, setReplayIndex] = useState(0);

  const [isPlayingReplay, setIsPlayingReplay] = useState(false);

  const [isRecording, setIsRecording] = useState(false);

  const [now, setNow] = useState(Date.now());

  const [phase, setPhaseState] =
    useState<MissionPhase>('mission');

  const [remainingSec, setRemainingSec] =
    useState(phaseDurationSec('mission', 'science'));

  const [clockRunning, setClockRunning] = useState(false);

  const [zones, setZones] = useState<ZoneState[]>(INITIAL_ZONES);

  const [activeZoneId, setActiveZoneId] = useState('Z1');

  const [deploySite, setDeploySite] = useState('Z1');

  const [releaseMethod, setReleaseMethod] =
    useState('Controlled hover release');

  const [payload, setPayload] =
    useState<PayloadState>('SECURED');

  const [techDone, setTechDone] =
    useState<Record<TechTaskId, boolean>>({
      locate: true,
      before: true,
      clean: false,
      after: false,
      survey: false,
      land: false,
    });

  const [interventions, setInterventions] = useState(0);

  const [toasts, setToasts] = useState<Toast[]>([]);

  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;

  const environmentReadingRef = useRef(environmentReading);
  environmentReadingRef.current = environmentReading;

  const dismissToast = useCallback(
    (id: string) => {
      setToasts((t) => t.filter((x) => x.id !== id));
    },
    []
  );

  const pushToast = useCallback(
    (level: AlertEvent['level'], message: string) => {
      const id = `T-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;

      setToasts((prev) => [
        ...prev.slice(-1),
        { id, level, message },
      ]);

      window.setTimeout(
        () => setToasts((t) => t.filter((x) => x.id !== id)),
        level === 'critical' ? 6000 : 2200
      );
    },
    []
  );

  const addAlert = useCallback(
    (
      level: AlertEvent['level'],
      category: AlertEvent['category'],
      message: string,
      toast = true
    ) => {
      setAlerts((prev) => [
        {
          id: `ALT-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 5)}`,
          timestamp: Date.now(),
          level,
          category,
          message,
        },
        ...prev.slice(0, 199),
      ]);

      if (toast) pushToast(level, message);
    },
    [pushToast]
  );

  // Persist settings
  useEffect(() => {
    try {
      localStorage.setItem(
        'pegasus_gcs_settings_v3',
        JSON.stringify(settings)
      );
    } catch {
      // Ignore storage errors.
    }

    document.documentElement.dataset.reducedMotion =
      String(settings.reducedMotion);
  }, [settings]);

  // Main flight telemetry source
  const playingRef = useRef(isPlayingReplay);
  playingRef.current = isPlayingReplay;

  useEffect(() => {
    if (settings.dataSource === 'replay') return;

    const adapter =
      settings.dataSource === 'websocket'
        ? new WebSocketTelemetryAdapter(settings.wsUrl)
        : new SimulatorTelemetryAdapter();

    adapter.start((frame) => {
      setTelemetry(frame);

      setHistory((prev) => {
        const next = [...prev.slice(-599), frame];

        if (!playingRef.current) {
          setReplayIndex(next.length - 1);
        }

        return next;
      });
    });

    return () => adapter.stop();
  }, [settings.dataSource, settings.wsUrl]);

  // Independent BME680 environmental sensor connection.
  // Does not replace or modify flight telemetry.
  useEffect(() => {
    const adapter = new EnvironmentSensorAdapter(
      'ws://127.0.0.1:8765/ws/sensors'
    );

    adapter.start((reading) => {
      setEnvironmentReading(reading);
    });

    return () => adapter.stop();
  }, []);

  // Heartbeat for stale-data detection
  useEffect(() => {
    const id = window.setInterval(
      () => setNow(Date.now()),
      500
    );

    return () => window.clearInterval(id);
  }, []);

  // Replay playback
  useEffect(() => {
    if (!isPlayingReplay) return;

    const id = window.setInterval(() => {
      setReplayIndex((idx) => {
        if (idx >= history.length - 1) {
          setIsPlayingReplay(false);
          return history.length - 1;
        }

        return idx + 1;
      });
    }, 200);

    return () => window.clearInterval(id);
  }, [isPlayingReplay, history.length]);

  // Mission clock
  useEffect(() => {
    if (!clockRunning) return;

    const id = window.setInterval(
      () => setRemainingSec((s) => Math.max(0, s - 1)),
      1000
    );

    return () => window.clearInterval(id);
  }, [clockRunning]);

  useEffect(() => {
    if (!clockRunning) return;

    if (remainingSec === 60) {
      addAlert(
        'warning',
        'MISSION',
        `1 minute left in ${phase.toUpperCase()}`
      );
    }

    if (remainingSec === 0) {
      setClockRunning(false);

      addAlert(
        'critical',
        'MISSION',
        phase === 'mission'
          ? 'Mission time over — switch radios off'
          : `${phase.toUpperCase()} time over`
      );

      if (settings.audioEnabled) {
        beep(440, 0.6);
      }
    }
  }, [
    remainingSec,
    clockRunning,
    phase,
    addAlert,
    settings.audioEnabled,
  ]);

  const setPhase = useCallback(
    (p: MissionPhase) => {
      setPhaseState(p);
      setClockRunning(false);
      setRemainingSec(phaseDurationSec(p, missionType));
    },
    [missionType]
  );

  const setMissionType = useCallback(
    (m: MissionType) => {
      setMissionTypeState(m);
      setClockRunning(false);
      setRemainingSec(phaseDurationSec(phase, m));
    },
    [phase]
  );

  const toggleClock = useCallback(
    () => setClockRunning((r) => !r),
    []
  );

  const resetClock = useCallback(() => {
    setClockRunning(false);
    setRemainingSec(phaseDurationSec(phase, missionType));
  }, [phase, missionType]);

  // Limit monitoring
  const altStatus: AltStatus =
    telemetry.altitudeAglFt >= settings.altCritFt
      ? 'critical'
      : telemetry.altitudeAglFt >= settings.altWarnFt
        ? 'warning'
        : 'nominal';

  const distStatus: AltStatus =
    telemetry.baseDistanceM >= settings.distCritM
      ? 'critical'
      : telemetry.baseDistanceM >= settings.distWarnM
        ? 'warning'
        : 'nominal';

  const prevAlt = useRef<AltStatus>('nominal');

  useEffect(() => {
    if (altStatus !== prevAlt.current) {
      if (altStatus === 'critical') {
        addAlert(
          'critical',
          'LIMIT',
          `ALTITUDE ${telemetry.altitudeAglFt.toFixed(1)} ft — over the 25 ft disqualification limit`
        );
      } else if (altStatus === 'warning') {
        addAlert(
          'warning',
          'LIMIT',
          `Altitude ${telemetry.altitudeAglFt.toFixed(1)} ft — approaching 25 ft limit`
        );
      }

      if (
        altStatus !== 'nominal' &&
        settings.audioEnabled
      ) {
        beep(
          altStatus === 'critical' ? 880 : 660,
          0.25
        );
      }

      prevAlt.current = altStatus;
    }
  }, [
    altStatus,
    telemetry.altitudeAglFt,
    addAlert,
    settings.audioEnabled,
  ]);

  const prevDist = useRef<AltStatus>('nominal');

  useEffect(() => {
    if (distStatus !== prevDist.current) {
      if (distStatus !== 'nominal') {
        addAlert(
          distStatus === 'critical' ? 'critical' : 'warning',
          'LIMIT',
          `Base distance ${telemetry.baseDistanceM.toFixed(0)} m — limit is 500 m`
        );
      }

      prevDist.current = distStatus;
    }
  }, [
    distStatus,
    telemetry.baseDistanceM,
    addAlert,
  ]);

  // Flight telemetry freshness
  const isStale =
    now - telemetry.timestamp > settings.staleThresholdMs &&
    !isPlayingReplay;

  // BME680 freshness: 3-second threshold
  const environmentStale =
    environmentReading === null ||
    now - environmentReading.timestamp > 3000;

  const prevStale = useRef(false);

  useEffect(() => {
    if (isStale !== prevStale.current) {
      addAlert(
        isStale ? 'critical' : 'normal',
        'STALE',
        isStale
          ? 'Telemetry stale — no packets received'
          : 'Telemetry restored'
      );

      prevStale.current = isStale;
    }
  }, [isStale, addAlert]);

  // Waypoints
  const addWaypoint = (
    label: string,
    lat: number,
    lon: number
  ) => {
    if (!label.trim()) return;

    setWaypoints((prev) => [
      ...prev,
      {
        id: `WP-${Date.now()}`,
        label: label.trim(),
        lat,
        lon,
      },
    ]);

    addAlert(
      'normal',
      'MISSION',
      `Added manual reference waypoint "${label.trim()}"`
    );
  };

  const zoneForCapture =
    missionType === 'science' ? activeZoneId : 'PANEL';

  // Capture photo
  const capturePhoto = (label?: string) => {
    const t = telemetryRef.current;

    setMedia((prev) => {
      const entry: CapturedMedia = {
        id: `EV-${String(prev.length + 1).padStart(3, '0')}`,
        timestamp: Date.now(),
        type: 'photo',
        zone: zoneForCapture,
        label: label || 'FPV snapshot',
        altitudeFt: t.altitudeAglFt,
        lat: t.lat,
        lon: t.lon,
        source: t.source,
      };

      return [entry, ...prev];
    });

    addAlert(
      'normal',
      'MISSION',
      `Photo captured · ${zoneForCapture} · ${t.altitudeAglFt.toFixed(1)} ft`
    );
  };

  // Log science sample using real BME680 readings when fresh.
  const logSample = () => {
    const t = telemetryRef.current;
    const sensor = environmentReadingRef.current;

    const sensorFresh =
      sensor !== null &&
      Date.now() - sensor.timestamp <= 3000;

    const tempC = sensorFresh
      ? sensor.tempC
      : t.tempC;

    const humidityPct = sensorFresh
      ? sensor.humidityPct
      : t.humidityPct;

    const pressureHpa = sensorFresh
      ? sensor.pressureHpa
      : t.pressureHpa;

    const source: ScienceSample['source'] =
      sensorFresh ? 'REAL' : 'SIM';

    const sensorId = sensorFresh
      ? 'BME680'
      : 'ENV-DEMO-01';

    setScienceSamples((prev) => [
      ...prev,
      {
        id: `SMP-${String(prev.length + 1).padStart(2, '0')}`,
        timestamp: Date.now(),
        zoneId: activeZoneId,
        lat: t.lat,
        lon: t.lon,
        altitudeFt: t.altitudeAglFt,
        tempC,
        humidityPct,
        pressureHpa,
        source,
        sensorId,
      },
    ]);

    const zone = zones.find(
      (z) => z.id === activeZoneId
    );

    const off = zone
      ? Math.abs(t.altitudeAglFt - zone.targetFt)
      : 0;

    addAlert(
      off > 1.5 ? 'warning' : 'normal',
      'MISSION',
      `Sample logged · ${activeZoneId} · ${
        sensorFresh ? 'REAL BME680' : 'SIMULATED ENVIRONMENT'
      } · ${t.altitudeAglFt.toFixed(1)} ft${
        off > 1.5
          ? ` (target ${zone?.targetFt} ft — off by ${off.toFixed(1)} ft)`
          : ''
      }`
    );
  };

  // Recording
  const toggleRecording = () => {
    const t = telemetryRef.current;

    setIsRecording((prev) => {
      const next = !prev;

      if (!next) {
        setMedia((m) => [
          {
            id: `EV-${String(m.length + 1).padStart(3, '0')}`,
            timestamp: Date.now(),
            type: 'video',
            zone: zoneForCapture,
            label: 'FPV clip',
            altitudeFt: t.altitudeAglFt,
            lat: t.lat,
            lon: t.lon,
            source: t.source,
          },
          ...m,
        ]);
      }

      return next;
    });

    addAlert(
      'normal',
      'MISSION',
      isRecording ? 'Recording saved' : 'Recording started',
      true
    );
  };

  // Science zone controls
  const setZoneTarget = (
    id: string,
    ft: ZoneTargetFt
  ) =>
    setZones((prev) =>
      prev.map((z) =>
        z.id === id ? { ...z, targetFt: ft } : z
      )
    );

  const recordZoneCentre = (id = activeZoneId) => {
    const t = telemetryRef.current;

    setZones((prev) =>
      prev.map((z) =>
        z.id === id
          ? { ...z, centre: { lat: t.lat, lon: t.lon } }
          : z
      )
    );

    addAlert(
      'normal',
      'GPS',
      `${id} centre recorded · ${t.lat.toFixed(6)}, ${t.lon.toFixed(6)}`
    );
  };

  // Payload
  const advancePayload = () => {
    setPayload((p) =>
      p === 'SECURED' ? 'ARMED' : 'DEPLOYED'
    );

    addAlert(
      payload === 'SECURED' ? 'warning' : 'normal',
      'MISSION',
      payload === 'SECURED'
        ? 'Sensor release ARMED'
        : payload === 'ARMED'
          ? `Sensor DEPLOYED at ${deploySite}`
          : 'Sensor already deployed'
    );
  };

  const resetPayload = () => {
    setPayload('SECURED');

    addAlert(
      'normal',
      'MISSION',
      'Payload reset to SECURED',
      false
    );
  };

  // Technology mission
  const toggleTechTask = (id: TechTaskId) =>
    setTechDone((d) => ({
      ...d,
      [id]: !d[id],
    }));

  // Interventions
  const requestIntervention = () => {
    setInterventions((n) => n + 1);

    addAlert(
      'critical',
      'MISSION',
      interventions >= ISDC_RULES.maxInterventions
        ? 'Intervention limit already used — rulebook allows only 1 for the whole finals'
        : `Intervention logged — 30% penalty on ${missionType} mission points`
    );
  };

  // Active telemetry for replay
  const activeTelemetry =
    isPlayingReplay && history[replayIndex]
      ? history[replayIndex]
      : telemetry;

  // Context value
  const value = useMemo<GcsContextValue>(
    () => ({
      activeTab,
      setActiveTab,

      missionType,
      setMissionType,

      telemetry: activeTelemetry,
      history,
      isStale,

      environmentReading,
      environmentStale,

      altStatus,
      distStatus,

      scienceSamples,
      alerts,
      media,

      waypoints,
      addWaypoint,

      settings,
      updateSettings: (patch) =>
        setSettings((p) => ({ ...p, ...patch })),

      settingsOpen,
      setSettingsOpen,

      helpOpen,
      setHelpOpen,

      replayIndex,
      setReplayIndex,

      isPlayingReplay,
      setIsPlayingReplay,

      capturePhoto,
      toggleRecording,
      isRecording,

      addAlert,

      phase,
      setPhase,
      remainingSec,
      clockRunning,
      toggleClock,
      resetClock,

      zones,
      activeZoneId,
      setActiveZoneId,
      setZoneTarget,
      recordZoneCentre,
      logSample,

      deploySite,
      setDeploySite,
      releaseMethod,
      setReleaseMethod,

      payload,
      advancePayload,
      resetPayload,

      techDone,
      toggleTechTask,

      interventions,
      requestIntervention,

      toasts,
      dismissToast,
    }),
    [
      activeTab,
      missionType,
      activeTelemetry,
      history,
      isStale,
      environmentReading,
      environmentStale,
      altStatus,
      distStatus,
      scienceSamples,
      alerts,
      media,
      waypoints,
      settings,
      settingsOpen,
      helpOpen,
      replayIndex,
      isPlayingReplay,
      isRecording,
      phase,
      setPhase,
      remainingSec,
      clockRunning,
      toggleClock,
      resetClock,
      zones,
      activeZoneId,
      deploySite,
      releaseMethod,
      payload,
      techDone,
      interventions,
      toasts,
      addWaypoint,
      addAlert,
      dismissToast,
    ]
  );

  return (
    <GcsContext.Provider value={value}>
      {children}
    </GcsContext.Provider>
  );
};

export function useGcs(): GcsContextValue {
  const ctx = useContext(GcsContext);

  if (!ctx) {
    throw new Error(
      'useGcs must be used inside GcsProvider'
    );
  }

  return ctx;
}
