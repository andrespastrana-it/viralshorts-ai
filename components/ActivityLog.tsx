import React from 'react';
import type { ActivityLogEntry } from '../types';

interface ActivityLogProps {
  entries: ActivityLogEntry[];
  busy?: boolean;
  onClear?: () => void;
}

const kindToDotClass: Record<ActivityLogEntry['kind'], string> = {
  info: 'bg-sky-400',
  success: 'bg-emerald-400',
  warn: 'bg-amber-400',
  error: 'bg-red-400',
};

const formatTime = (ts: number) =>
  new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

export const ActivityLog: React.FC<ActivityLogProps> = ({ entries, busy, onClear }) => {
  return (
    <section className="mb-6 rounded-3xl border border-white/10 bg-brand-surface/40 p-4 backdrop-blur-md">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400">Activity Log</h3>
          {busy && (
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-gray-300">
              Live
            </span>
          )}
        </div>
        {onClear && entries.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] font-bold uppercase tracking-widest text-gray-400 transition-colors hover:text-white"
          >
            Clear
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-gray-500">Status updates will appear here.</p>
      ) : (
        <ul className="max-h-40 space-y-1 overflow-auto pr-1 custom-scrollbar">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-start gap-2 text-xs text-gray-200">
              <span className={`mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full ${kindToDotClass[entry.kind]}`} />
              <span className="w-16 flex-shrink-0 font-mono text-[10px] text-gray-500">{formatTime(entry.ts)}</span>
              <span className="flex-1">{entry.message}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

