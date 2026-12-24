import React from 'react';

export type Level = 'ok' | 'warn' | 'crit' | 'info' | 'muted';

const ICON: Record<Level, string> = { ok: '✓', warn: '▲', crit: '✕', info: '•', muted: '○' };

/** Quiet status label: a small coloured icon plus a plain word. */
export const StatusTag: React.FC<{ level: Level; children: React.ReactNode; title?: string }> = ({ level, children, title }) => (
  <span className={`tag tag-${level}`} title={title}>
    <span className="tag-icon" aria-hidden="true">
      {ICON[level]}
    </span>
    {children}
  </span>
);

/** Signal-strength bars (0–4). */
export const SignalBars: React.FC<{ level: number; label: string }> = ({ level, label }) => (
  <span className="sig-bars" role="img" aria-label={`${label}: ${level} of 4 bars`}>
    {[1, 2, 3, 4].map((b) => (
      <i key={b} className={b <= level ? 'on' : ''} style={{ height: `${b * 25}%` }} />
    ))}
  </span>
);


export const Panel: React.FC<{
  title: string;
  right?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, right, className = '', children }) => (
  <section className={`panel ${className}`}>
    <header className="panel-hdr">
      <h2 className="panel-title">{title}</h2>
      {right && <div className="panel-hdr-right">{right}</div>}
    </header>
    {children}
  </section>
);

/** Simple label/value pair. */
export const Stat: React.FC<{ label: string; value: React.ReactNode; unit?: string; tone?: 'warn' | 'crit' }> = ({ label, value, unit, tone }) => (
  <div className="stat">
    <span className="stat-lbl">{label}</span>
    <span className={`stat-val num ${tone ? `tone-${tone}` : ''}`}>
      {value}
      {unit && <small>{unit}</small>}
    </span>
  </div>
);
/** Keyboard shortcut label. */
export const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="kbd">{children}</kbd>
);