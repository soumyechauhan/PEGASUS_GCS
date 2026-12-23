import React from 'react';
import { useGcs } from '../store/GcsContext';
import { ISDC_RULES } from '../data/rulebook';

export const SettingsModal: React.FC = () => {
  const { settings, updateSettings, settingsOpen, setSettingsOpen } = useGcs();
  if (!settingsOpen) return null;

  return (
    <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Settings">
        <header className="modal-hdr">
          <h2>Settings</h2>
          <button className="icon-btn" onClick={() => setSettingsOpen(false)} aria-label="Close">
            ✕
          </button>
        </header>

        <h3 className="sub-title">Display</h3>
        <label className="setting-row">
          <span>Altitude unit</span>
          <select className="select" value={settings.distanceUnit} onChange={(e) => updateSettings({ distanceUnit: e.target.value as 'ft' | 'm' })}>
            <option value="ft">Feet (rulebook unit)</option>
            <option value="m">Metres</option>
          </select>
        </label>
        <label className="setting-row">
          <span>Temperature unit</span>
          <select className="select" value={settings.tempUnit} onChange={(e) => updateSettings({ tempUnit: e.target.value as 'C' | 'F' })}>
            <option value="C">Celsius</option>
            <option value="F">Fahrenheit</option>
          </select>
        </label>
        <label className="setting-row">
          <span>Reduce motion</span>
          <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => updateSettings({ reducedMotion: e.target.checked })} />
        </label>

        <h3 className="sub-title" style={{ marginTop: 14 }}>Alerts</h3>
        <label className="setting-row">
          <span>Audio alerts<small>Tone at altitude warning & timer end</small></span>
          <input type="checkbox" checked={settings.audioEnabled} onChange={(e) => updateSettings({ audioEnabled: e.target.checked })} />
        </label>
        <label className="setting-row">
          <span>Altitude warning (ft)<small>Hard limit {ISDC_RULES.maxAltFt} ft is fixed</small></span>
          <input
            className="input"
            type="number"
            step={0.5}
            min={10}
            max={24.5}
            value={settings.altWarnFt}
            onChange={(e) => updateSettings({ altWarnFt: Math.min(24.5, Math.max(10, Number(e.target.value) || ISDC_RULES.warnAltFt)) })}
          />
        </label>

        <h3 className="sub-title" style={{ marginTop: 14 }}>Telemetry</h3>
        <label className="setting-row">
          <span>Data source</span>
          <select className="select" value={settings.dataSource} onChange={(e) => updateSettings({ dataSource: e.target.value as 'simulator' | 'websocket' })}>
            <option value="simulator">Simulator</option>
            <option value="websocket">WebSocket (live drone)</option>
          </select>
        </label>
        <label className="setting-row">
          <span>WebSocket URL</span>
          <input className="input" value={settings.wsUrl} onChange={(e) => updateSettings({ wsUrl: e.target.value })} />
        </label>
        <label className="setting-row">
          <span>Stale after (ms)</span>
          <input
            className="input"
            type="number"
            min={300}
            step={100}
            value={settings.staleThresholdMs}
            onChange={(e) => updateSettings({ staleThresholdMs: Math.max(300, Number(e.target.value) || 1500) })}
          />
        </label>
      </div>
    </div>
  );
};
