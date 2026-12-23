import React from 'react';
import { useGcs } from '../../store/GcsContext';
import { DUMMY_OBJECTS, ISDC_RULES, PANEL_POS, PRESENTATION_ITEMS, TECH_TASKS } from '../../data/rulebook';
import { Panel, StatusTag } from '../ui/Primitives';
import { toLocalMetres } from '../../utils/units';

const SolarPanelGraphic: React.FC<{ dusted: boolean; label: string }> = ({ dusted, label }) => {
  const cells = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      cells.push(<rect key={`${r}-${c}`} x={12 + c * 34} y={10 + r * 26} width={28} height={20} rx={2} fill="#2b5aa8" stroke="#8fb0e0" strokeWidth={0.8} />);
    }
  }
  return (
    <svg viewBox="0 0 292 122" className="solar-svg" role="img" aria-label={label}>
      <rect x="4" y="4" width="284" height="114" rx="6" fill="#1b2433" />
      {cells}
      {dusted && <rect x="4" y="4" width="284" height="114" rx="6" fill="rgba(160, 98, 55, 0.62)" />}
    </svg>
  );
};

const VicinityPlot: React.FC = () => {
  const R = ISDC_RULES.vicinityRadiusM;
  return (
    <div className="vicinity">
      <svg viewBox={`${-R - 6} ${-R - 6} ${2 * R + 12} ${2 * R + 12}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Objects within 50 m of the solar panel">
        {[R / 2, R].map((r) => (
          <circle key={r} r={r} fill="none" stroke="var(--border-strong)" strokeWidth={0.5} />
        ))}
        <text x={0} y={-R + 4} textAnchor="middle" fontSize={3.6} fill="var(--text-3)">50 m</text>
        <text x={0} y={-R / 2 + 4} textAnchor="middle" fontSize={3.6} fill="var(--text-3)">25 m</text>
        <rect x={-3.5} y={-2.2} width={7} height={4.4} rx={0.8} fill="var(--text-2)" />
        <text x={0} y={7.5} textAnchor="middle" fontSize={3.8} fill="var(--text-2)">Panel</text>
        {DUMMY_OBJECTS.map((o) => {
          const p = toLocalMetres(o.lat, o.lon, PANEL_POS.lat, PANEL_POS.lon);
          return (
            <g key={o.id}>
              <title>{`${o.name} · ${o.rangeM} m · ${o.condition}`}</title>
              <circle cx={p.x} cy={-p.y} r={2} fill={o.media > 0 ? 'var(--text)' : 'var(--surface)'} stroke="var(--text)" strokeWidth={0.6} />
              <text x={p.x + 3.2} y={-p.y + 1.3} fontSize={3.8} fill="var(--text)">
                {o.id.replace('OBJ-0', '#')}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const TechnologyTab: React.FC = () => {
  const { techDone, toggleTechTask } = useGcs();
  const tasksDone = Object.values(techDone).filter(Boolean).length;
  const documented = DUMMY_OBJECTS.filter((o) => o.media > 0).length;
  const presDone = [tasksDone > 0, techDone.clean, techDone.before && techDone.after, techDone.survey, true, false, false];

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Technology mission</h1>
        <span className="page-summary num">
          {tasksDone}/{TECH_TASKS.length} tasks · {documented}/{DUMMY_OBJECTS.length} objects documented · panel {techDone.clean ? 'cleaned' : 'not cleaned'}
        </span>
      </div>

      <div className="page-grid grid-tech">
        <Panel title="Tasks">
          <ul className="task-list">
            {TECH_TASKS.map((t) => (
              <li key={t.id}>
                <label className={`task ${techDone[t.id] ? 'done' : ''}`}>
                  <input type="checkbox" checked={techDone[t.id]} onChange={() => toggleTechTask(t.id)} />
                  <span className="task-box" aria-hidden="true">
                    {techDone[t.id] ? '✓' : ''}
                  </span>
                  <span>{t.label}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="muted small hint">Any order. No liquid, no residue, no damage to the panel.</p>
        </Panel>

        <Panel title="Solar panel">
          <div className="ba-grid">
            <figure>
              <SolarPanelGraphic dusted label="Before cleaning" />
              <figcaption>Before</figcaption>
            </figure>
            <figure>
              <SolarPanelGraphic dusted={!techDone.clean} label={techDone.clean ? 'After cleaning' : 'Not cleaned yet'} />
              <figcaption>{techDone.clean ? 'After' : 'After (pending)'}</figcaption>
            </figure>
          </div>
        </Panel>

        <Panel title="50 m survey" className="fill">
          <VicinityPlot />
        </Panel>

        <Panel title="Objects found" className="span-2 fill">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Object</th>
                  <th>Condition</th>
                  <th className="num-col">Range</th>
                  <th className="num-col">Photos</th>
                  <th>Scale</th>
                  <th>Coordinates</th>
                  <th>Record</th>
                </tr>
              </thead>
              <tbody>
                {DUMMY_OBJECTS.map((o) => (
                  <tr key={o.id}>
                    <td><b>{o.name}</b></td>
                    <td>{o.condition}</td>
                    <td className="num-col">{o.rangeM} m</td>
                    <td className="num-col">{o.media}</td>
                    <td>{o.scale ? 'Yes' : 'No'}</td>
                    <td className="num">{o.lat.toFixed(6)}, {o.lon.toFixed(6)}</td>
                    <td>{o.media > 0 ? <StatusTag level="ok">OK</StatusTag> : <StatusTag level="warn">Needs photo</StatusTag>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Presentation checklist">
          <ul className="checklist">
            {PRESENTATION_ITEMS.technology.map((item, i) => (
              <li key={item}>
                <span className={`ck ${presDone[i] ? 'on' : ''}`}>{presDone[i] ? '✓' : ''}</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
};
