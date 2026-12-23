import React from 'react';
import { useGcs } from '../store/GcsContext';

const ICON = { normal: '✓', warning: '▲', critical: '✕' } as const;

export const Toasts: React.FC = () => {
  const { toasts, dismissToast } = useGcs();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} className={`toast toast-${t.level}`} onClick={() => dismissToast(t.id)} title="Dismiss">
          <span className="toast-icon" aria-hidden="true">
            {ICON[t.level]}
          </span>
          <span>{t.message}</span>
        </button>
      ))}
    </div>
  );
};
