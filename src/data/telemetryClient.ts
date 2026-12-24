import { TelemetryFrame } from '../types/telemetry';

export type TelemetryListener = (frame: TelemetryFrame) => void;

export interface TelemetrySourceAdapter {
  start(onFrame: TelemetryListener): void;
  stop(): void;
}

export class SimulatorTelemetryAdapter implements TelemetrySourceAdapter {
  private timer: number | null = null;
  private elapsed = 30;
  private totalPath = 73;
  private lastX = 24;
  private lastY = 26;
  private startedAt = Date.now();

  /** Slow, realistic drain so the endurance estimate has something to show. */
  private batteryPct(): number {
    const mins = (Date.now() - this.startedAt) / 60000;
    return Math.max(5, Math.round(93 - mins * 4.5));
  }

  start(onFrame: TelemetryListener): void {
    this.stop();
    this.timer = window.setInterval(() => {
      this.elapsed += 0.25;
      const t = this.elapsed;
      const xM = 24 + Math.sin(t * 0.08) * 18;
      const yM = 26 + Math.cos(t * 0.07) * 16;
      const dx = xM - this.lastX;
      const dy = yM - this.lastY;
      this.totalPath += Math.hypot(dx, dy);
      this.lastX = xM;
      this.lastY = yM;

      // Every 2 minutes the simulated pilot drifts up toward the limit for a few
      // seconds, so the warning state can be seen and rehearsed.
      const phase = (t % 120) - 60;
      const climb = 5 * Math.exp(-(phase * phase) / 30);
      const altFt = 18.1 + Math.sin(t * 0.15) * 1.4 + climb;
      const vsMs = Math.cos(t * 0.15) * 0.38;
      const baseDist = Math.hypot(xM, yM);

      onFrame({
        timestamp: Date.now(),
        missionElapsedSec: this.elapsed,
        source: 'SIM',
        armed: true,
        mode: 'ALT_HOLD (MANUAL)',
        rollDeg: -2.4 + Math.sin(t * 0.4) * 1.4,
        pitchDeg: -2.5 + Math.cos(t * 0.35) * 1.1,
        headingDeg: (87.0 + Math.sin(t * 0.1) * 8 + 360) % 360,
        altitudeAglFt: Number(altFt.toFixed(1)),
        verticalSpeedMs: Number(vsMs.toFixed(2)),
        baseDistanceM: Number(baseDist.toFixed(1)),
        totalPathDistanceM: Math.round(this.totalPath),
        groundSpeedMs: Number((2.33 + Math.sin(t * 0.2) * 0.18).toFixed(2)),
        lat: 28.750394 + yM / 111320,
        lon: 77.117849 + xM / (111320 * Math.cos((28.750394 * Math.PI) / 180)),
        xM,
        yM,
        gpsAccuracyM: 1.15,
        batteryVoltageV: Number((25.2 - (100 - this.batteryPct()) * 0.035).toFixed(2)),
        batteryCurrentA: Number((18 + Math.sin(t * 0.3) * 1.6).toFixed(1)),
        batteryPct: this.batteryPct(),
        gpsFix: '3D RTK-FLOAT',
        gpsSats: 14,
        linkQualityLabel: 'EXCELLENT',
        rssiDbm: Math.round(-58 - Math.abs(Math.sin(t * 0.05)) * 9),
        packetLossPct: Number((0.4 + Math.abs(Math.sin(t * 0.09)) * 0.5).toFixed(2)),
        rttMs: Math.round(42 + Math.sin(t * 0.21) * 6),
        latencyMs: 36,
        loopRateHz: 20,
        packetRateHz: 19.8,
        cpuPct: null,
        memPct: null,
        tempC: Number((22.2 + Math.sin(t * 0.03) * 0.5).toFixed(2)),
        humidityPct: Number((34 + Math.cos(t * 0.025) * 1.3).toFixed(2)),
        pressureHpa: Number((1008.4 - (altFt - 18) * 0.036 + Math.sin(t * 0.01) * 0.2).toFixed(2)),
        ages: {
          fcMs: 1,
          lidarMs: 75,
          gpsMs: 1,
          envMs: 200,
          batMs: 1,
        },
      });
    }, 250);
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export class WebSocketTelemetryAdapter implements TelemetrySourceAdapter {
  private ws: WebSocket | null = null;
  private retryMs = 1000;
  private stopped = false;

  constructor(private url: string) {}

  start(onFrame: TelemetryListener): void {
    this.stopped = false;
    const connect = () => {
      if (this.stopped) return;
      try {
        this.ws = new WebSocket(this.url);
        this.ws.onopen = () => {
          this.retryMs = 1000;
        };
        this.ws.onmessage = (evt) => {
          try {
            onFrame(JSON.parse(evt.data) as TelemetryFrame);
          } catch {
            // ignore malformed packet
          }
        };
        this.ws.onclose = () => {
          if (!this.stopped) {
            window.setTimeout(connect, this.retryMs);
            this.retryMs = Math.min(this.retryMs * 2, 16000);
          }
        };
      } catch {
        window.setTimeout(connect, this.retryMs);
        this.retryMs = Math.min(this.retryMs * 2, 16000);
      }
    };
    connect();
  }

  stop(): void {
    this.stopped = true;
    this.ws?.close();
    this.ws = null;
  }
}

import type { EnvironmentSensorReading } from '../types/telemetry';

export class EnvironmentSensorAdapter {
  private ws: WebSocket | null = null;
  private stopped = false;
  private retryMs = 1000;
  private retryTimer: number | null = null;

  constructor(private url: string) {}

  start(onReading: (reading: EnvironmentSensorReading) => void): void {
    this.stopped = false;

    const connect = () => {
      if (this.stopped) return;

      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        this.retryMs = 1000;
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (
            data.type === 'environment' &&
            data.source === 'REAL' &&
            Number.isFinite(data.tempC) &&
            Number.isFinite(data.humidityPct) &&
            Number.isFinite(data.pressureHpa)
          ) {
            onReading(data as EnvironmentSensorReading);
          }
        } catch {
          // Ignore invalid packets.
        }
      };

      this.ws.onclose = () => {
        if (!this.stopped) {
          this.retryTimer = window.setTimeout(connect, this.retryMs);
          this.retryMs = Math.min(this.retryMs * 2, 16000);
        }
      };

      this.ws.onerror = () => {
        this.ws?.close();
      };
    };

    connect();
  }

  stop(): void {
    this.stopped = true;

    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    this.ws?.close();
    this.ws = null;
  }
}
