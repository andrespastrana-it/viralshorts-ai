import React from 'react';
import type { ProjectSummary } from '../services/storage';

interface Props {
  projectId?: string;
  projectName: string;
  lastSavedAt: string | null;
  projects: ProjectSummary[];
  busy: boolean;
  onProjectNameChange: (value: string) => void;
  onSave: () => void;
  onSaveAsNew: () => void;
  onLoad: (id: string) => void;
  onDelete: (id: string) => void;
  onExport: () => void;
  onImportClick: () => void;
}

const formatDate = (value: string | null) => {
  if (!value) return 'Not saved yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not saved yet';
  return date.toLocaleString();
};

export const ProjectPanel: React.FC<Props> = ({
  projectId,
  projectName,
  lastSavedAt,
  projects,
  busy,
  onProjectNameChange,
  onSave,
  onSaveAsNew,
  onLoad,
  onDelete,
  onExport,
  onImportClick,
}) => {
  const lastSavedLabel = formatDate(lastSavedAt);

  return (
    <section className="mb-8 bg-brand-surface/60 backdrop-blur-md rounded-3xl border border-white/5 p-5 md:p-6 shadow-xl">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-end gap-4">
          <div className="flex-1">
            <label className="text-[10px] uppercase tracking-widest font-bold text-gray-500 mb-2 block">
              Project Name
            </label>
            <input
              value={projectName}
              onChange={(e) => onProjectNameChange(e.target.value)}
              placeholder="Untitled Project"
              className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-brand-accent/60 transition-colors"
            />
            <p className="mt-2 text-[11px] text-gray-500">
              {projectId ? `ID: ${projectId.slice(0, 8)}...` : 'New project'} • Last saved: {lastSavedLabel}
            </p>
          </div>

          <div className="grid grid-cols-2 md:flex gap-2 md:gap-3">
            <button
              onClick={onSave}
              disabled={busy}
              className="px-4 py-3 rounded-xl bg-brand-accent hover:bg-red-600 text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-60"
            >
              Save
            </button>
            <button
              onClick={onSaveAsNew}
              disabled={busy}
              className="px-4 py-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-bold uppercase tracking-wider text-gray-200 transition-colors disabled:opacity-60"
            >
              Save As New
            </button>
            <button
              onClick={onExport}
              disabled={busy}
              className="px-4 py-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-bold uppercase tracking-wider text-gray-200 transition-colors disabled:opacity-60"
            >
              Export
            </button>
            <button
              onClick={onImportClick}
              disabled={busy}
              className="px-4 py-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-bold uppercase tracking-wider text-gray-200 transition-colors disabled:opacity-60"
            >
              Import
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] uppercase tracking-widest font-bold text-gray-500">Recent Projects</h3>
            <span className="text-[11px] text-gray-600">{projects.length} saved</span>
          </div>
          <div className="max-h-44 overflow-y-auto custom-scrollbar pr-1 space-y-2">
            {projects.length === 0 ? (
              <div className="text-sm text-gray-500 border border-white/5 rounded-2xl p-4 bg-black/20">
                No saved projects yet. Use Save to persist locally.
              </div>
            ) : (
              projects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 rounded-2xl border border-white/5 bg-black/20 px-4 py-3"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{p.name || 'Untitled Project'}</p>
                    <p className="text-[11px] text-gray-500 truncate">
                      Updated: {new Date(p.updatedAt).toLocaleString()} • {p.ideaPreview}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onLoad(p.id)}
                      disabled={busy}
                      className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold uppercase tracking-wide text-white disabled:opacity-60"
                    >
                      Load
                    </button>
                    <button
                      onClick={() => onDelete(p.id)}
                      disabled={busy}
                      className="px-3 py-2 rounded-lg border border-red-900/40 bg-red-950/40 hover:bg-red-900/40 text-[11px] font-bold uppercase tracking-wide text-red-200 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

