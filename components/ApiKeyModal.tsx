import React from 'react';

interface Props {
  open: boolean;
  value: string;
  busy: boolean;
  error: string | null;
  title?: string;
  description?: string;
  label?: string;
  placeholder?: string;
  onChange: (value: string) => void;
  onSave: (value: string) => void;
  onClose: () => void;
}

export const ApiKeyModal: React.FC<Props> = ({
  open,
  value,
  busy,
  error,
  title = 'API Key Required',
  description = 'Enter your API key to run generations locally. The key is stored only in this browser.',
  label = 'API Key',
  placeholder = 'AIza...',
  onChange,
  onSave,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <div className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-brand-surface/95 shadow-2xl">
        <form
          className="p-6 md:p-8 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) onSave(value);
          }}
        >
          <div>
            <h2 className="text-2xl font-display font-bold text-white">{title}</h2>
            <p className="mt-2 text-sm text-gray-400">{description}</p>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] uppercase tracking-widest font-bold text-gray-500">{label}</label>
            <input
              autoFocus
              type="password"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white focus:outline-none focus:border-brand-accent/60 transition-colors"
            />
            {error && <p className="text-xs text-red-300">{error}</p>}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-bold uppercase tracking-wider text-gray-200 transition-colors disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-brand-accent hover:bg-red-600 text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Save Key'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
