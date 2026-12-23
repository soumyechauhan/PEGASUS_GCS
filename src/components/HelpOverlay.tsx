import React from 'react';
import { useGcs } from '../store/GcsContext';
import { KEY_RULES, POINTS } from '../data/rulebook';
import { Kbd } from './ui/Primitives';

const SHORTCUTS: [string, string][] = [
  ['1 – 5', 'Switch tab'],
  ['Space', 'Start / pause mission timer'],
  ['C', 'Capture photo'],
  ['R', 'Start / stop recording'],
  ['L', 'Log atmospheric sample (active zone)'],
  ['G', 'Record GPS centre of active zone'],
  ['[  ]', 'Previous / next zone'],
  ['T', 'Daylight / night theme'],
  ['?', 'This panel'],
  ['Esc', 'Close dialogs'],
];

export const HelpOverlay: React.FC = () => {
  const { helpOpen, setHelpOpen } = useGcs();
  if (!helpOpen) return null;
  return (
    <div className="modal-backdrop" onClick={() => setHelpOpen(false)}>
      <div className="modal modal-wide" role="dialog" aria-modal="true" aria-label="Shortcuts and key rules" onClick={(e) => e.stopPropagation()}>
        <header className="modal-hdr">
          <h2>Quick reference</h2>
          <button className="icon-btn" onClick={() => setHelpOpen(false)} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="help-grid">
          <section>
            <h3 className="sub-title">Keyboard shortcuts</h3>
            <ul className="shortcut-list">
              {SHORTCUTS.map(([k, v]) => (
                <li key={k}>
                  <Kbd>{k}</Kbd>
                  <span>{v}</span>
                </li>
              ))}
            </ul>
            <h3 className="sub-title" style={{ marginTop: 18 }}>
              Points (500 total)
            </h3>
            <ul className="points-list mono">
              <li><span>SDDR (qualifier)</span><b>{POINTS.sddr}</b></li>
              <li><span>Science mission</span><b>{POINTS.science}</b></li>
              <li><span>Technology mission</span><b>{POINTS.technology}</b></li>
              <li><span>PIMA assessment</span><b>{POINTS.pima}</b></li>
            </ul>
          </section>
          <section>
            <h3 className="sub-title">Key rules · ISDC 2027 rulebook</h3>
            <ul className="rule-list">
              {KEY_RULES.map((r, i) => (
                <li key={i}>
                  <span className="rule-ref mono">{r.ref}</span>
                  <span>{r.text}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
