export enum AppStep {
  IDEA = 'IDEA',
  SCRIPTING = 'SCRIPTING',
  GENERATING = 'GENERATING',
  RESULT = 'RESULT'
}

export interface ScriptData {
  title: string;
  visualPrompt: string;
  voiceover: string;
  negativePrompt?: string;
  audioNotes?: string;
}

export interface GeneratedAsset {
  videoUrl: string | null;
  audioUrl: string | null;
}

export interface VideoGenerationConfig {
  aspectRatio: '9:16' | '16:9';
  resolution: '720p' | '1080p' | '4k';
}

export type VoiceName = 'Fenrir' | 'Kore' | 'Puck' | 'Charon' | 'Zephyr';

export type AudioProvider = 'ELEVENLABS' | 'GEMINI';

export type VideoStyle = 
  | 'Cinematic' 
  | 'Cyberpunk' 
  | 'Anime' 
  | '3D Render' 
  | 'Analog Film' 
  | 'Hyper-Realistic'
  | 'Claymation';

export type VideoQuality = 'fast' | 'quality';

export type GenerationMode = 'TEXT' | 'IMAGE' | 'INTERPOLATION';

// Generic wrapper for service responses that include cost
export interface CostResult<T> {
  data: T;
  cost: number;
}

export type ActivityLogKind = 'info' | 'success' | 'warn' | 'error';

export interface ActivityLogEntry {
  id: string;
  ts: number;
  message: string;
  kind: ActivityLogKind;
}

export interface ProjectConfig {
  selectedVoice: VoiceName;
  selectedStyle: VideoStyle;
  videoQuality: VideoQuality;
  generationMode: GenerationMode;
  audioProvider: AudioProvider;
  includeVeoAudio: boolean;
  aspectRatio: '9:16' | '16:9';
  resolution: '720p' | '1080p' | '4k';
  videoDurationSeconds: 4 | 6 | 8;
  syncDurationToAudio: boolean;
  elevenLabsVoiceId: string | null;
  elevenLabsModelId: string | null;
  elevenLabsSettings: ElevenLabsVoiceSettings;
  audioDurationSeconds: number | null;
  audioCharCount: number | null;
  audioRequestId: string | null;
  audioTiming: AudioTiming | null;
  firstFrame: string | null;
  lastFrame: string | null;
  editPrompt: string;
  extensionPrompt: string;
}

export interface ElevenLabsVoiceSettings {
  stability: number;
  similarityBoost: number;
  style: number;
  speed: number;
  useSpeakerBoost: boolean;
}

export interface AudioTiming {
  characters: string[];
  characterStartTimesSeconds: number[];
  characterEndTimesSeconds: number[];
  durationSeconds: number;
}

export interface PersistedAssets {
  videoBase64: string | null;
  videoMimeType: string | null;
  audioBase64: string | null;
  audioMimeType: string | null;
}

export interface ProjectRecord {
  id: string;
  name: string;
  idea: string;
  scriptData: ScriptData | null;
  config: ProjectConfig;
  assets: PersistedAssets;
  cost: number;
  createdAt: string;
  updatedAt: string;
}
