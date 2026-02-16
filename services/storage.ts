import Dexie, { type Table } from 'dexie';
import type {
  GeneratedAsset,
  PersistedAssets,
  ProjectConfig,
  ProjectRecord,
  ScriptData,
} from '../types';

type ProjectCoreRecord = Omit<ProjectRecord, 'assets'>;
type ProjectAssetsRecord = { id: string } & PersistedAssets;

const emptyAssets: PersistedAssets = {
  videoBase64: null,
  videoMimeType: null,
  audioBase64: null,
  audioMimeType: null,
};

export interface ProjectSnapshot {
  id?: string;
  name: string;
  idea: string;
  scriptData: ScriptData | null;
  config: ProjectConfig;
  assets: GeneratedAsset;
  cost: number;
  createdAt?: string;
  updatedAt?: string;
  persistAssets?: boolean;
}

export interface ProjectSummary {
  id: string;
  name: string;
  ideaPreview: string;
  createdAt: string;
  updatedAt: string;
}

class ViralShortsDb extends Dexie {
  projects!: Table<ProjectCoreRecord, string>;
  projectAssets!: Table<ProjectAssetsRecord, string>;

  constructor() {
    super('viralshorts-db');
    this.version(1).stores({
      projects: 'id, name, updatedAt, createdAt',
    });
    this.version(2)
      .stores({
        projects: 'id, name, updatedAt, createdAt',
        projectAssets: 'id',
      })
      .upgrade(async (tx) => {
        const projectsTable = tx.table('projects') as Table<ProjectCoreRecord, string>;
        const assetsTable = tx.table('projectAssets') as Table<ProjectAssetsRecord, string>;
        const legacyProjects = await projectsTable.toArray();
        for (const legacy of legacyProjects) {
          const legacyRecord = legacy as ProjectCoreRecord & { assets?: PersistedAssets };
          const { assets, ...core } = legacyRecord;
          await assetsTable.put({ id: legacy.id, ...(assets ?? emptyAssets) });
          await projectsTable.put(core);
        }
      });
  }
}

const db = new ViralShortsDb();

const dataUrlToParts = (dataUrl: string) => {
  const [prefix, base64] = dataUrl.split(',');
  const mimeMatch = prefix.match(/data:(.*);base64/);
  return {
    base64: base64 ?? '',
    mimeType: mimeMatch?.[1] ?? 'application/octet-stream',
  };
};

const blobToParts = (blob: Blob): Promise<{ base64: string; mimeType: string }> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result ?? '');
      resolve(dataUrlToParts(dataUrl));
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

const objectUrlToParts = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Failed to read generated asset for persistence.');
  }
  const blob = await res.blob();
  const parts = await blobToParts(blob);
  return { ...parts, mimeType: blob.type || parts.mimeType };
};

const base64ToBlob = (base64: string, mimeType: string) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
};

const assetsRecordToPersisted = (record?: ProjectAssetsRecord): PersistedAssets => ({
  videoBase64: record?.videoBase64 ?? null,
  videoMimeType: record?.videoMimeType ?? null,
  audioBase64: record?.audioBase64 ?? null,
  audioMimeType: record?.audioMimeType ?? null,
});

const recordToSnapshot = (core: ProjectCoreRecord, assets: PersistedAssets): ProjectSnapshot => {
  const videoUrl =
    assets.videoBase64 && assets.videoMimeType
      ? URL.createObjectURL(base64ToBlob(assets.videoBase64, assets.videoMimeType))
      : null;
  const audioUrl =
    assets.audioBase64 && assets.audioMimeType
      ? URL.createObjectURL(base64ToBlob(assets.audioBase64, assets.audioMimeType))
      : null;

  return {
    id: core.id,
    name: core.name,
    idea: core.idea,
    scriptData: core.scriptData,
    config: core.config,
    assets: { videoUrl, audioUrl },
    cost: core.cost,
    createdAt: core.createdAt,
    updatedAt: core.updatedAt,
  };
};

export const revokeAssetUrls = (assets: GeneratedAsset) => {
  if (assets.videoUrl?.startsWith('blob:')) {
    URL.revokeObjectURL(assets.videoUrl);
  }
  if (assets.audioUrl?.startsWith('blob:')) {
    URL.revokeObjectURL(assets.audioUrl);
  }
};

export const saveProject = async (snapshot: ProjectSnapshot) => {
  const now = new Date().toISOString();
  const id = snapshot.id ?? crypto.randomUUID();
  const shouldPersistAssets = snapshot.persistAssets !== false;

  const videoParts =
    shouldPersistAssets && snapshot.assets.videoUrl ? await objectUrlToParts(snapshot.assets.videoUrl) : null;
  const audioParts =
    shouldPersistAssets && snapshot.assets.audioUrl ? await objectUrlToParts(snapshot.assets.audioUrl) : null;

  const existingCore = snapshot.id ? await db.projects.get(snapshot.id) : undefined;
  const existingAssets = assetsRecordToPersisted(snapshot.id ? await db.projectAssets.get(snapshot.id) : undefined);

  const coreRecord: ProjectCoreRecord = {
    id,
    name: snapshot.name,
    idea: snapshot.idea,
    scriptData: snapshot.scriptData,
    config: snapshot.config,
    cost: snapshot.cost,
    createdAt: existingCore?.createdAt ?? now,
    updatedAt: now,
  };

  const assetsRecord: ProjectAssetsRecord = {
    id,
    videoBase64: videoParts?.base64 ?? existingAssets.videoBase64,
    videoMimeType: videoParts?.mimeType ?? existingAssets.videoMimeType,
    audioBase64: audioParts?.base64 ?? existingAssets.audioBase64,
    audioMimeType: audioParts?.mimeType ?? existingAssets.audioMimeType,
  };

  await Promise.all([db.projects.put(coreRecord), db.projectAssets.put(assetsRecord)]);
  return {
    ...coreRecord,
    assets: assetsRecordToPersisted(assetsRecord),
  };
};

export const loadProject = async (id: string) => {
  const core = await db.projects.get(id);
  if (!core) return null;
  const assetsRecord = await db.projectAssets.get(id);
  return recordToSnapshot(core, assetsRecordToPersisted(assetsRecord));
};

export const listProjects = async (): Promise<ProjectSummary[]> => {
  const records = await db.projects.orderBy('updatedAt').reverse().toArray();
  return records.map((r) => ({
    id: r.id,
    name: r.name,
    ideaPreview: r.idea.slice(0, 120),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
};

export const deleteProject = async (id: string) => {
  await Promise.all([db.projects.delete(id), db.projectAssets.delete(id)]);
};

export const exportProjects = async () => {
  const [cores, assetsRecords] = await Promise.all([db.projects.toArray(), db.projectAssets.toArray()]);
  const assetsMap = new Map(assetsRecords.map((a) => [a.id, a]));
  const records: ProjectRecord[] = cores.map((core) => ({
    ...core,
    assets: assetsRecordToPersisted(assetsMap.get(core.id)) ?? emptyAssets,
  }));
  return JSON.stringify(records, null, 2);
};

export const importProjects = async (records: ProjectRecord[]) => {
  const now = new Date().toISOString();
  const cores: ProjectCoreRecord[] = [];
  const assets: ProjectAssetsRecord[] = [];

  for (const record of records) {
    const id = record.id || crypto.randomUUID();
    const { assets: assetsData, ...core } = record;
    cores.push({
      ...core,
      id,
      createdAt: core.createdAt || now,
      updatedAt: now,
    });
    assets.push({
      id,
      ...(assetsData ?? emptyAssets),
    });
  }

  await Promise.all([db.projects.bulkPut(cores), db.projectAssets.bulkPut(assets)]);
  return cores.length;
};
