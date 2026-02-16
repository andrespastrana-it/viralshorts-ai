import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  AppStep,
  ScriptData,
  GeneratedAsset,
  VoiceName,
  VideoStyle,
  VideoQuality,
  GenerationMode,
  ProjectConfig,
  ProjectRecord,
  AudioProvider,
  ElevenLabsVoiceSettings,
  AudioTiming,
  ActivityLogEntry,
  ActivityLogKind,
} from './types';
import { generateScript, generateVideo, generateAudio, generateRandomIdea, extendVideo, generateImage, editImage, generateExtensionIdea, generateImageEditIdea } from './services/geminiService';
import { StepIndicator } from './components/StepIndicator';
import { Tooltip } from './components/Tooltip';
import { ProjectPanel } from './components/ProjectPanel';
import { ActivityLog } from './components/ActivityLog';
import {
  listElevenLabsModels,
  listElevenLabsVoices,
  synthesizeElevenLabsWithTimestamps,
  type ElevenLabsModelOption,
  type ElevenLabsVoiceOption,
} from './services/elevenLabsService';
import {
  deleteProject,
  exportProjects,
  importProjects,
  listProjects,
  loadProject,
  revokeAssetUrls,
  saveProject,
  type ProjectSnapshot,
  type ProjectSummary,
} from './services/storage';

const VOICES: { id: VoiceName; label: string; desc: string }[] = [
  { id: 'Fenrir', label: 'Fenrir', desc: 'Deep, Authoritative, Movie Trailer' },
  { id: 'Kore', label: 'Kore', desc: 'Calm, Soothing, Nature' },
  { id: 'Puck', label: 'Puck', desc: 'Neutral, Storyteller, Vlog' },
  { id: 'Charon', label: 'Charon', desc: 'Deep, Resonant, Horror/Mystery' },
  { id: 'Zephyr', label: 'Zephyr', desc: 'Soft, Friendly, Lifestyle' },
];

const STYLES: { id: VideoStyle; label: string }[] = [
  { id: 'Cinematic', label: '🎬 Cinematic' },
  { id: 'Cyberpunk', label: '🌆 Cyberpunk' },
  { id: 'Anime', label: '🍣 Anime' },
  { id: '3D Render', label: '🧊 3D Render' },
  { id: 'Hyper-Realistic', label: '📸 Realistic' },
  { id: 'Analog Film', label: '🎞️ Vintage Film' },
  { id: 'Claymation', label: '🧱 Claymation' },
];

const DEFAULT_NEGATIVE_PROMPT =
  'text overlays, subtitles, watermarks, logos, extra limbs, distorted faces, low detail, flicker, jitter, compression artifacts, cluttered background';

const DEFAULT_AUDIO_NEGATIVE =
  'dialogue, speech, vocals, narration, music, singing, lyrics, sound effects, ambience, noise';

const DEFAULT_ELEVENLABS_SETTINGS: ElevenLabsVoiceSettings = {
  stability: 0.5,
  similarityBoost: 0.8,
  style: 0,
  speed: 1,
  useSpeakerBoost: true,
};

type StyleProfile = {
  ambience: string;
  camera: string;
  composition: string;
  lens: string;
};

const STYLE_PROFILES: Record<VideoStyle, StyleProfile> = {
  Cinematic: {
    ambience: 'moody contrast lighting, rich color grading',
    camera: 'eye-level, slow dolly-in, steady stabilization',
    composition: 'start wide, settle into a medium close-up with clear subject separation',
    lens: '35mm lens, shallow depth of field, soft bokeh highlights',
  },
  Cyberpunk: {
    ambience: 'neon reflections, wet surfaces, high-contrast shadows',
    camera: 'low-angle tracking shot with gentle parallax',
    composition: 'layered depth with foreground silhouettes and glowing background elements',
    lens: 'wide lens, anamorphic flares, shallow focus on the hero subject',
  },
  Anime: {
    ambience: 'clean cel shading, saturated colors, expressive rim lighting',
    camera: 'dynamic push-in with subtle speed ramp energy',
    composition: 'strong leading lines and a readable hero silhouette',
    lens: '35mm equivalent, crisp focus with light bloom on highlights',
  },
  '3D Render': {
    ambience: 'studio-quality lighting, global illumination, glossy highlights',
    camera: 'smooth orbit or push-in with stabilized motion',
    composition: 'hero framing with a clean background and clear depth layers',
    lens: '50mm lens, controlled depth of field, crisp material definition',
  },
  'Hyper-Realistic': {
    ambience: 'natural lighting, realistic textures, subtle film grain',
    camera: 'steady handheld at eye level with a slow push-in',
    composition: 'documentary-style framing with balanced negative space',
    lens: '50mm lens, shallow depth of field, realistic focus falloff',
  },
  'Analog Film': {
    ambience: 'warm tones, halation glow, visible film grain',
    camera: 'slow dolly with a slight handheld drift',
    composition: 'classic rule-of-thirds framing with intentional headroom',
    lens: 'vintage 40mm lens, soft focus roll-off, gentle vignetting',
  },
  Claymation: {
    ambience: 'soft diffused lighting, tactile clay textures, playful palette',
    camera: 'gentle stop-motion style push-in with stable framing',
    composition: 'center-weighted hero framing that highlights handcrafted details',
    lens: '35mm lens, deeper focus to show set detail and scale',
  },
};

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.IDEA);
  const [idea, setIdea] = useState('');
  const [scriptData, setScriptData] = useState<ScriptData | null>(null);
  const [assets, setAssets] = useState<GeneratedAsset>({ videoUrl: null, audioUrl: null });
  const [loading, setLoading] = useState(false);
  const [imgLoading, setImgLoading] = useState(false); // New state for image generation loading
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);

  const MAX_ACTIVITY_LOG_ENTRIES = 80;
  const pushLog = useCallback((message: string, kind: ActivityLogKind = 'info') => {
    const trimmed = message.trim();
    if (!trimmed) return;
    const entry: ActivityLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ts: Date.now(),
      message: trimmed,
      kind,
    };
    setActivityLog((prev) => {
      const next = [...prev, entry];
      return next.slice(-MAX_ACTIVITY_LOG_ENTRIES);
    });
  }, []);

  const setStatus = useCallback(
    (message: string, kind: ActivityLogKind = 'info') => {
      setStatusMsg(message);
      pushLog(message, kind);
    },
    [pushLog],
  );

  const clearActivityLog = useCallback(() => {
    setActivityLog([]);
  }, []);

  // Local project persistence
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [projectName, setProjectName] = useState('Untitled Project');
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [storageBusy, setStorageBusy] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  // Cost Tracking
  const [projectCost, setProjectCost] = useState(0);

  // Director Mode State
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>('Fenrir');
  const [selectedStyle, setSelectedStyle] = useState<VideoStyle>('Cinematic');
  const [videoQuality, setVideoQuality] = useState<VideoQuality>('quality'); // Default to High Quality
  const [generationMode, setGenerationMode] = useState<GenerationMode>('TEXT');
  const [audioProvider, setAudioProvider] = useState<AudioProvider>('ELEVENLABS');
  const [includeVeoAudio, setIncludeVeoAudio] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9'>('9:16');
  const [resolution, setResolution] = useState<'720p' | '1080p' | '4k'>('1080p'); // Default to 1080p for Shorts
  const [videoDurationSeconds, setVideoDurationSeconds] = useState<4 | 6 | 8>(6);
  const [syncDurationToAudio, setSyncDurationToAudio] = useState(true);

  // ElevenLabs state
  const [elevenLabsVoices, setElevenLabsVoices] = useState<ElevenLabsVoiceOption[]>([]);
  const [elevenLabsModels, setElevenLabsModels] = useState<ElevenLabsModelOption[]>([]);
  const [elevenLabsLoading, setElevenLabsLoading] = useState(false);
  const [elevenLabsVoiceId, setElevenLabsVoiceId] = useState<string | null>(null);
  const [elevenLabsModelId, setElevenLabsModelId] = useState<string | null>(null);
  const [elevenLabsSettings, setElevenLabsSettings] =
    useState<ElevenLabsVoiceSettings>(DEFAULT_ELEVENLABS_SETTINGS);
  const [audioDurationSeconds, setAudioDurationSeconds] = useState<number | null>(null);
  const [audioCharCount, setAudioCharCount] = useState<number | null>(null);
  const [audioRequestId, setAudioRequestId] = useState<string | null>(null);
  const [audioTiming, setAudioTiming] = useState<AudioTiming | null>(null);

  // Image Upload/Gen State
  const [firstFrame, setFirstFrame] = useState<string | null>(null); // Base64
  const [lastFrame, setLastFrame] = useState<string | null>(null);   // Base64
  const [editPrompt, setEditPrompt] = useState(''); // Prompt for editing start frame -> end frame
  const [showEditInput, setShowEditInput] = useState(false);

  const fileInputRef1 = useRef<HTMLInputElement>(null);
  const fileInputRef2 = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const previousAssetsRef = useRef<GeneratedAsset>({ videoUrl: null, audioUrl: null });
  const assetsDirtyRef = useRef(false);
  const suppressAssetDirtyRef = useRef(false);
  const autosaveTimerRef = useRef<number | null>(null);

  // Extension State
  const [isExtending, setIsExtending] = useState(false);
  const [extensionPrompt, setExtensionPrompt] = useState('');
  const [suggestingExtension, setSuggestingExtension] = useState(false);
  const [suggestingEdit, setSuggestingEdit] = useState(false);

  const loadElevenLabsCatalog = useCallback(async () => {
    if (elevenLabsLoading) return;
    if (elevenLabsVoices.length > 0 && elevenLabsModels.length > 0) return;
    setElevenLabsLoading(true);
    setError(null);
    setStatus('Loading ElevenLabs catalog...');
    try {
      const [voices, models] = await Promise.all([listElevenLabsVoices(), listElevenLabsModels()]);
      setElevenLabsVoices(voices);
      setElevenLabsModels(models);
      setElevenLabsVoiceId((prev) => prev ?? voices[0]?.voiceId ?? null);
      const defaultModel = models.find((m) => m.modelId === 'eleven_multilingual_v2') ?? models[0];
      setElevenLabsModelId((prev) => prev ?? defaultModel?.modelId ?? null);
      setStatus('ElevenLabs catalog ready.', 'success');
    } catch (e: any) {
      console.error(e);
      const msg = e?.message || 'Failed to load ElevenLabs voices and models.';
      setError(msg);
      setStatus(msg, 'error');
    } finally {
      setElevenLabsLoading(false);
    }
  }, [
    elevenLabsLoading,
    elevenLabsVoices.length,
    elevenLabsModels.length,
    setStatus,
  ]);

  const refreshProjects = useCallback(async () => {
    const list = await listProjects();
    setProjects(list);
  }, []);

  const defaultProjectName = () => {
    const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16);
    return `Project ${stamp}`;
  };

  const buildConfig = useCallback(
    (): ProjectConfig => ({
      selectedVoice,
      selectedStyle,
      videoQuality,
      generationMode,
      audioProvider,
      includeVeoAudio,
      aspectRatio,
      resolution,
      videoDurationSeconds,
      syncDurationToAudio,
      elevenLabsVoiceId,
      elevenLabsModelId,
      elevenLabsSettings,
      audioDurationSeconds,
      audioCharCount,
      audioRequestId,
      audioTiming,
      firstFrame,
      lastFrame,
      editPrompt,
      extensionPrompt,
    }),
    [
      selectedVoice,
      selectedStyle,
      videoQuality,
      generationMode,
      audioProvider,
      includeVeoAudio,
      aspectRatio,
      resolution,
      videoDurationSeconds,
      syncDurationToAudio,
      elevenLabsVoiceId,
      elevenLabsModelId,
      elevenLabsSettings,
      audioDurationSeconds,
      audioCharCount,
      audioRequestId,
      audioTiming,
      firstFrame,
      lastFrame,
      editPrompt,
      extensionPrompt,
    ],
  );

  const buildSnapshot = useCallback(
    (opts?: { forceNew?: boolean; persistAssets?: boolean; nameOverride?: string }): ProjectSnapshot => ({
      id: opts?.forceNew ? undefined : projectId,
      name: opts?.nameOverride ?? projectName,
      idea,
      scriptData,
      config: buildConfig(),
      assets,
      cost: projectCost,
      persistAssets: opts?.persistAssets,
    }),
    [projectId, projectName, idea, scriptData, buildConfig, assets, projectCost],
  );

  const getStyleProfile = (style: VideoStyle) => STYLE_PROFILES[style] ?? STYLE_PROFILES.Cinematic;

  const composeNegativePrompt = (value: string | undefined, allowAudio: boolean) => {
    const base = value?.trim() || DEFAULT_NEGATIVE_PROMPT;
    if (allowAudio) return base;
    return `${base}, ${DEFAULT_AUDIO_NEGATIVE}`;
  };

  const composeVeoPrompt = (basePrompt: string, negativePrompt?: string, audioNotes?: string) => {
    const profile = getStyleProfile(selectedStyle);
    const parts = [
      `Subject and action: ${basePrompt.trim()}.`,
      `Style: ${selectedStyle}; ${profile.ambience}.`,
      `Camera: ${profile.camera}.`,
      `Composition: ${profile.composition}.`,
      `Lens and focus: ${profile.lens}.`,
      `Framing: ${aspectRatio === '9:16' ? 'vertical 9:16 for Shorts' : 'widescreen 16:9'}.`,
      `Render intent: ${videoQuality === 'quality' ? 'high fidelity' : 'fast render'} at ${resolution}.`,
    ];

    if (generationMode === 'IMAGE' && firstFrame) {
      parts.push('Reference frame: first-frame image provided; preserve subject identity and palette.');
    }
    if (generationMode === 'INTERPOLATION' && firstFrame && lastFrame) {
      parts.push('Reference frames: first and last frames provided; match composition at both endpoints.');
    }
    if (includeVeoAudio && audioNotes?.trim()) {
      parts.push(`Audio cues: ${audioNotes.trim()}.`);
    }

    parts.push(`Negative elements: ${composeNegativePrompt(negativePrompt, includeVeoAudio)}.`);
    parts.push('Short-form energy, crisp detail, minimal flicker.');
    return parts.join(' ');
  };

  const composeImagePrompt = (basePrompt: string, negativePrompt?: string) => {
    const profile = getStyleProfile(selectedStyle);
    const parts = [
      `Subject and action: ${basePrompt.trim()}.`,
      `Style: ${selectedStyle}; ${profile.ambience}.`,
      `Composition: ${profile.composition}.`,
      `Lens and focus: ${profile.lens}.`,
      `Framing: ${aspectRatio === '9:16' ? 'vertical 9:16 hero frame' : 'widescreen 16:9 hero frame'}.`,
      'Still image, crisp detail, avoid motion blur.',
      `Negative elements: ${composeNegativePrompt(negativePrompt, includeVeoAudio)}.`,
    ];
    return parts.join(' ');
  };

  const composeExtensionPrompt = (basePrompt: string, negativePrompt?: string, audioNotes?: string) => {
    const profile = getStyleProfile(selectedStyle);
    const parts = [
      'Continue the previous video seamlessly from the last second.',
      `Next action: ${basePrompt.trim()}.`,
      `Maintain style: ${selectedStyle}; ${profile.ambience}.`,
      `Camera continuity: ${profile.camera}.`,
      `Composition: ${profile.composition}.`,
      `Lens and focus: ${profile.lens}.`,
      `Framing: ${aspectRatio === '9:16' ? 'vertical 9:16 for Shorts' : 'widescreen 16:9'}.`,
    ];
    if (includeVeoAudio && audioNotes?.trim()) {
      parts.push(`Audio cues: ${audioNotes.trim()}.`);
    }
    parts.push(`Negative elements: ${composeNegativePrompt(negativePrompt, includeVeoAudio)}.`);
    return parts.join(' ');
  };

  const hasReferenceFrames = generationMode !== 'TEXT' || Boolean(firstFrame || lastFrame);
  const computeRecommendedDuration = (duration: number | null): 4 | 6 | 8 => {
    if (resolution !== '720p' || hasReferenceFrames) return 8;
    if (!duration) return 6;
    if (duration <= 4) return 4;
    if (duration <= 6) return 6;
    return 8;
  };
  const recommendedDurationSeconds = computeRecommendedDuration(audioDurationSeconds);
  const durationLockedToEight = resolution !== '720p' || hasReferenceFrames;
  const hasElevenLabsKey = true;
  const geminiVoiceLabel = VOICES.find((v) => v.id === selectedVoice)?.label ?? selectedVoice;
  const elevenLabsVoiceLabel =
    elevenLabsVoices.find((v) => v.voiceId === elevenLabsVoiceId)?.name ??
    elevenLabsVoiceId ??
    'ElevenLabs voice';
  const narratorLabel = audioProvider === 'ELEVENLABS' ? elevenLabsVoiceLabel : geminiVoiceLabel;
  const selectedElevenLabsModel =
    elevenLabsModels.find((m) => m.modelId === elevenLabsModelId) ?? null;
  const selectedElevenLabsModelName = selectedElevenLabsModel?.name ?? elevenLabsModelId ?? 'Default';
  const elevenLabsCanUseStyle = selectedElevenLabsModel?.canUseStyle ?? true;
  const elevenLabsCanUseSpeakerBoost = selectedElevenLabsModel?.canUseSpeakerBoost ?? true;

  useEffect(() => {
    void refreshProjects();
  }, [refreshProjects]);

  useEffect(() => {
    if (audioProvider !== 'ELEVENLABS') return;
    void loadElevenLabsCatalog();
  }, [audioProvider, loadElevenLabsCatalog]);

  useEffect(() => {
    if (!syncDurationToAudio) return;
    if (videoDurationSeconds === recommendedDurationSeconds) return;
    setVideoDurationSeconds(recommendedDurationSeconds);
  }, [syncDurationToAudio, recommendedDurationSeconds, videoDurationSeconds]);

  useEffect(() => {
    if (!durationLockedToEight) return;
    if (videoDurationSeconds !== 8) {
      setVideoDurationSeconds(8);
    }
    if (!syncDurationToAudio) {
      setSyncDurationToAudio(true);
    }
  }, [durationLockedToEight, syncDurationToAudio, videoDurationSeconds]);

  const addCost = (amount: number) => {
    setProjectCost(prev => prev + amount);
  };

  const decodeAudioDurationFromUrl = useCallback(async (url: string) => {
    try {
      const res = await fetch(url);
      if (!res.ok) return 0;
      const blob = await res.blob();
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return 0;
      const ctx = new AudioCtx();
      try {
        const buffer = await blob.arrayBuffer();
        const decoded = await ctx.decodeAudioData(buffer.slice(0));
        return decoded.duration;
      } finally {
        await ctx.close();
      }
    } catch (e) {
      console.error(e);
      return 0;
    }
  }, []);

  const applyAudioMeta = useCallback(
    (meta: { durationSeconds: number; charCount?: number | null; requestId?: string | null; timing?: AudioTiming | null }) => {
      setAudioDurationSeconds(meta.durationSeconds);
      setAudioCharCount(meta.charCount ?? null);
      setAudioRequestId(meta.requestId ?? null);
      setAudioTiming(meta.timing ?? null);
      setSyncDurationToAudio(true);
      const recommended = computeRecommendedDuration(meta.durationSeconds);
      setVideoDurationSeconds(recommended);
    },
    [computeRecommendedDuration],
  );

  useEffect(() => {
    if (suppressAssetDirtyRef.current) {
      suppressAssetDirtyRef.current = false;
      previousAssetsRef.current = assets;
      return;
    }
    const prev = previousAssetsRef.current;
    if (prev.videoUrl && prev.videoUrl !== assets.videoUrl && prev.videoUrl.startsWith('blob:')) {
      URL.revokeObjectURL(prev.videoUrl);
    }
    if (prev.audioUrl && prev.audioUrl !== assets.audioUrl && prev.audioUrl.startsWith('blob:')) {
      URL.revokeObjectURL(prev.audioUrl);
    }
    if (prev.videoUrl !== assets.videoUrl || prev.audioUrl !== assets.audioUrl) {
      assetsDirtyRef.current = true;
    }
    previousAssetsRef.current = assets;
  }, [assets]);

  const handleSaveProject = useCallback(
    async ({ asNew = false, silent = false }: { asNew?: boolean; silent?: boolean } = {}) => {
      if (!idea.trim() && !scriptData) return;
      setStorageBusy(true);
      setError(null);
      try {
        let resolvedName = projectName.trim();
        if (!resolvedName) {
          resolvedName = defaultProjectName();
          setProjectName(resolvedName);
        }
        const shouldPersistAssets = asNew || assetsDirtyRef.current || !projectId;
        const snapshot = buildSnapshot({
          forceNew: asNew,
          persistAssets: shouldPersistAssets,
          nameOverride: resolvedName,
        });
        const record = await saveProject(snapshot);
        setProjectId(record.id);
        setLastSavedAt(record.updatedAt);
        assetsDirtyRef.current = false;
        if (!silent) {
          setStatus('Project saved locally.', 'success');
        }
        await refreshProjects();
      } catch (e: any) {
        console.error(e);
        const msg = e.message || 'Failed to save project locally.';
        setError(msg);
        pushLog(msg, 'error');
      } finally {
        setStorageBusy(false);
      }
    },
    [idea, scriptData, projectName, projectId, buildSnapshot, refreshProjects, pushLog, setStatus],
  );

  const handleSaveClick = () => {
    void handleSaveProject();
  };

  const handleSaveAsNewClick = () => {
    void handleSaveProject({ asNew: true });
  };

  const handleLoadProject = useCallback(
    async (id: string) => {
      setStorageBusy(true);
      setError(null);
      try {
        const snapshot = await loadProject(id);
        if (!snapshot) {
          throw new Error('Project not found.');
        }
        revokeAssetUrls(previousAssetsRef.current);
        suppressAssetDirtyRef.current = true;

        setProjectId(snapshot.id);
        setProjectName(snapshot.name);
        setIdea(snapshot.idea);
        setScriptData(snapshot.scriptData);
        setProjectCost(snapshot.cost);

        const cfg = snapshot.config;
        setSelectedVoice(cfg.selectedVoice);
        setSelectedStyle(cfg.selectedStyle);
        setVideoQuality(cfg.videoQuality);
        setGenerationMode(cfg.generationMode);
        setAudioProvider(cfg.audioProvider ?? 'ELEVENLABS');
        setIncludeVeoAudio(cfg.includeVeoAudio ?? false);
        setAspectRatio(cfg.aspectRatio);
        setResolution(cfg.resolution);
        setVideoDurationSeconds(cfg.videoDurationSeconds ?? 6);
        setSyncDurationToAudio(cfg.syncDurationToAudio ?? true);
        setElevenLabsVoiceId(cfg.elevenLabsVoiceId ?? null);
        setElevenLabsModelId(cfg.elevenLabsModelId ?? null);
        setElevenLabsSettings(cfg.elevenLabsSettings ?? DEFAULT_ELEVENLABS_SETTINGS);
        setAudioDurationSeconds(cfg.audioDurationSeconds ?? null);
        setAudioCharCount(cfg.audioCharCount ?? null);
        setAudioRequestId(cfg.audioRequestId ?? null);
        setAudioTiming(cfg.audioTiming ?? null);
        setFirstFrame(cfg.firstFrame);
        setLastFrame(cfg.lastFrame);
        setEditPrompt(cfg.editPrompt);
        setExtensionPrompt(cfg.extensionPrompt);

        setAssets(snapshot.assets);
        previousAssetsRef.current = snapshot.assets;
        assetsDirtyRef.current = false;
        setLastSavedAt(snapshot.updatedAt ?? null);

        if (snapshot.assets.videoUrl && snapshot.assets.audioUrl) {
          setStep(AppStep.RESULT);
        } else if (snapshot.scriptData) {
          setStep(AppStep.SCRIPTING);
        } else {
          setStep(AppStep.IDEA);
        }

        setStatus('Project loaded from local storage.', 'success');
      } catch (e: any) {
        console.error(e);
        const msg = e.message || 'Failed to load project.';
        setError(msg);
        pushLog(msg, 'error');
      } finally {
        setStorageBusy(false);
      }
    },
    [pushLog, setStatus],
  );

  const handleDeleteProject = useCallback(
    async (id: string) => {
      setStorageBusy(true);
      setError(null);
      try {
        await deleteProject(id);
        if (projectId === id) {
          reset();
        }
        await refreshProjects();
        setStatus('Project deleted.', 'success');
      } catch (e: any) {
        console.error(e);
        const msg = e.message || 'Failed to delete project.';
        setError(msg);
        pushLog(msg, 'error');
      } finally {
        setStorageBusy(false);
      }
    },
    [projectId, pushLog, refreshProjects, setStatus],
  );

  const handleExportProjects = useCallback(async () => {
    setStorageBusy(true);
    setError(null);
    try {
      const json = await exportProjects();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `viralshorts-projects-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus('Projects exported.', 'success');
    } catch (e: any) {
      console.error(e);
      const msg = e.message || 'Failed to export projects.';
      setError(msg);
      pushLog(msg, 'error');
    } finally {
      setStorageBusy(false);
    }
  }, [pushLog, setStatus]);

  const handleImportClick = () => {
    importInputRef.current?.click();
  };

  const handleImportFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setStorageBusy(true);
      setError(null);
      try {
        const text = await file.text();
        const records = JSON.parse(text) as ProjectRecord[];
        const count = await importProjects(records);
        await refreshProjects();
        setStatus(`Imported ${count} projects.`, 'success');
      } catch (err: any) {
        console.error(err);
        const msg = err.message || 'Failed to import projects.';
        setError(msg);
        pushLog(msg, 'error');
      } finally {
        setStorageBusy(false);
        e.target.value = '';
      }
    },
    [pushLog, refreshProjects, setStatus],
  );

  useEffect(() => {
    if (!idea.trim() && !scriptData) return;
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = window.setTimeout(() => {
      void handleSaveProject({ silent: true });
    }, 2500);
    return () => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [
    idea,
    scriptData,
    assets,
    projectName,
    projectCost,
    selectedVoice,
    selectedStyle,
    videoQuality,
    generationMode,
    audioProvider,
    includeVeoAudio,
    aspectRatio,
    resolution,
    videoDurationSeconds,
    syncDurationToAudio,
    elevenLabsVoiceId,
    elevenLabsModelId,
    elevenLabsSettings,
    audioDurationSeconds,
    audioCharCount,
    audioRequestId,
    audioTiming,
    firstFrame,
    lastFrame,
    editPrompt,
    extensionPrompt,
    handleSaveProject,
  ]);

  const handleSuggestIdea = async () => {
    setLoading(true);
    setStatus('Hunting for viral trends...');
    setError(null);
    try {
      const result = await generateRandomIdea();
      setIdea(result.data);
      addCost(result.cost);
      setStatus('Idea suggested.', 'success');
    } catch (e: any) {
      console.error(e); // Log for GlobalDebugger
      const msg = 'Could not suggest idea. Please ensure your Gemini API key is set.';
      setError(msg);
      pushLog(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateScript = async () => {
    if (!idea.trim()) return;
    setLoading(true);
    setError(null);
    setStatus('Analzying viral hooks...');

    try {
      const result = await generateScript(idea);
      setScriptData(result.data);
      addCost(result.cost);
      setStep(AppStep.SCRIPTING);
      setStatus('Script generated.', 'success');
    } catch (e: any) {
      console.error(e); // Log for GlobalDebugger
      const msg = e.message || 'Failed to generate script';
      setError(msg);
      pushLog(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Convert uploaded file to base64
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, isFirst: boolean) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        // Strip prefix for API usage later
        const base64 = result.split(',')[1];
        if (isFirst) setFirstFrame(base64);
        else setLastFrame(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  // Generate First Frame using Nano Banana
  const handleGenerateFirstFrame = async () => {
    if (!scriptData?.visualPrompt) return;
    setImgLoading(true);
    setError(null);
    setStatus('Generating start frame...');
    try {
      const prompt = composeImagePrompt(scriptData.visualPrompt, scriptData.negativePrompt);
      const result = await generateImage(prompt, aspectRatio);
      setFirstFrame(result.data);
      addCost(result.cost);
      setStatus('Start frame ready.', 'success');
    } catch (e: any) {
      console.error(e);
      const msg = 'Failed to generate start image.';
      setError(msg);
      pushLog(msg, 'error');
    } finally {
      setImgLoading(false);
    }
  };

  const handleSuggestEdit = async () => {
    if (!scriptData?.visualPrompt) return;
    setSuggestingEdit(true);
    setError(null);
    setStatus('Suggesting edit direction...');
    try {
      const result = await generateImageEditIdea(scriptData.visualPrompt);
      setEditPrompt(result.data);
      addCost(result.cost);
      setStatus('Edit idea ready.', 'success');
    } catch (e: any) {
      console.error(e);
      const msg = 'Could not suggest edit idea.';
      setError(msg);
      pushLog(msg, 'error');
    } finally {
      setSuggestingEdit(false);
    }
  };

  // Edit First Frame to create Last Frame (Interpolation)
  const handleGenerateLastFrame = async () => {
    if (!firstFrame || !editPrompt.trim()) return;
    setImgLoading(true);
    setError(null);
    setStatus('Editing start frame into end frame...');
    try {
      const result = await editImage(firstFrame, editPrompt);
      setLastFrame(result.data);
      addCost(result.cost);
      setShowEditInput(false);
      setEditPrompt('');
      setStatus('End frame ready.', 'success');
    } catch (e: any) {
      console.error(e);
      const msg = 'Failed to generate end image via editing.';
      setError(msg);
      pushLog(msg, 'error');
    } finally {
      setImgLoading(false);
    }
  };

  const handleSuggestExtension = async () => {
    if (!scriptData?.visualPrompt) return;
    setSuggestingExtension(true);
    setError(null);
    setStatus('Suggesting extension beat...');
    try {
      const result = await generateExtensionIdea(scriptData.visualPrompt);
      setExtensionPrompt(result.data);
      addCost(result.cost);
      setStatus('Extension idea ready.', 'success');
    } catch (e: any) {
      console.error(e);
      const msg = 'Could not suggest extension idea.';
      setError(msg);
      pushLog(msg, 'error');
    } finally {
      setSuggestingExtension(false);
    }
  };

  const handleGenerateMedia = async () => {
    if (!scriptData) return;

    setStep(AppStep.GENERATING);
    setLoading(true);
    setError(null);
    setStatus('Initializing Studio...');

    try {
      // Reset audio meta so sync decisions use fresh data.
      setAudioDurationSeconds(null);
      setAudioCharCount(null);
      setAudioRequestId(null);
      setAudioTiming(null);

      let audioUrl: string | null = null;
      let audioCost = 0;
      let audioDuration: number | null = null;

      if (audioProvider === 'ELEVENLABS') {
        setStatus('Synthesizing voice (ElevenLabs)...');

        let voices = elevenLabsVoices;
        let models = elevenLabsModels;
        if (voices.length === 0 || models.length === 0) {
          setElevenLabsLoading(true);
          [voices, models] = await Promise.all([listElevenLabsVoices(), listElevenLabsModels()]);
          setElevenLabsVoices(voices);
          setElevenLabsModels(models);
          setElevenLabsLoading(false);
        }

        const resolvedVoiceId = elevenLabsVoiceId ?? voices[0]?.voiceId;
        const defaultModel = models.find((m) => m.modelId === 'eleven_multilingual_v2') ?? models[0];
        const resolvedModelId = elevenLabsModelId ?? defaultModel?.modelId;

        if (!resolvedVoiceId || !resolvedModelId) {
          throw new Error('No ElevenLabs voice or model is available. Check your API key and account access.');
        }

        if (!elevenLabsVoiceId) setElevenLabsVoiceId(resolvedVoiceId);
        if (!elevenLabsModelId) setElevenLabsModelId(resolvedModelId);

        const ttsResult = await synthesizeElevenLabsWithTimestamps(
          scriptData.voiceover,
          resolvedVoiceId,
          elevenLabsSettings,
          resolvedModelId,
        );
        audioUrl = ttsResult.data.audioUrl;
        audioCost = ttsResult.cost;
        audioDuration = ttsResult.data.meta.durationSeconds;
        applyAudioMeta({
          durationSeconds: audioDuration,
          charCount: ttsResult.data.meta.charCount,
          requestId: ttsResult.data.meta.requestId,
          timing: ttsResult.data.meta.timing,
        });
      } else {
        setStatus('Synthesizing voice (Gemini TTS)...');
        const ttsResult = await generateAudio(scriptData.voiceover, selectedVoice);
        audioUrl = ttsResult.data;
        audioCost = ttsResult.cost;
        const decodedDuration = await decodeAudioDurationFromUrl(ttsResult.data);
        if (decodedDuration > 0) {
          audioDuration = decodedDuration;
          applyAudioMeta({ durationSeconds: decodedDuration });
        }
      }

      if (!audioUrl) {
        throw new Error('Audio generation failed.');
      }
      setStatus('Audio ready.', 'success');

      const effectiveNegativePrompt = composeNegativePrompt(scriptData.negativePrompt, includeVeoAudio);
      const styledPrompt = composeVeoPrompt(
        scriptData.visualPrompt,
        scriptData.negativePrompt,
        includeVeoAudio ? scriptData.audioNotes : undefined,
      );

      const durationAnchor = audioDuration ?? audioDurationSeconds;
      const recommended = computeRecommendedDuration(durationAnchor ?? null);
      const durationForVideo = syncDurationToAudio ? recommended : videoDurationSeconds;

      setStatus(`Directing Veo 3.1 (${videoQuality}, ${durationForVideo}s, Mode: ${generationMode})...`);

      // Determine arguments based on mode
      let startImg = undefined;
      let endImg = undefined;

      if (generationMode === 'IMAGE' || generationMode === 'INTERPOLATION') {
        if (!firstFrame) throw new Error("Start frame image is required for this mode.");
        startImg = firstFrame;
      }

      if (generationMode === 'INTERPOLATION') {
        if (!lastFrame) throw new Error("End frame image is required for interpolation.");
        endImg = lastFrame;
      }

      const videoResult = await generateVideo(
        styledPrompt,
        videoQuality,
        aspectRatio,
        resolution,
        generationMode,
        effectiveNegativePrompt,
        durationForVideo,
        startImg,
        endImg,
      );

      setAssets({ videoUrl: videoResult.data, audioUrl });
      addCost(videoResult.cost + audioCost);
      setStep(AppStep.RESULT);
      setStatus('Video ready.', 'success');
    } catch (e: any) {
      console.error(e); // Log for GlobalDebugger
      const msg = e.message || 'Failed to generate media';
      setError(msg);
      setStatus(msg, 'error');
      setStep(AppStep.SCRIPTING); // Go back
    } finally {
      setLoading(false);
    }
  };

  const handleExtendVideo = async () => {
    if (!assets.videoUrl || !extensionPrompt.trim()) return;

    setLoading(true);
    setError(null);
    // Move to generating state temporarily for visual feedback
    setStep(AppStep.GENERATING);
    setStatus('Extending scene (Veo 3.1)...');

    try {
      const effectiveNegativePrompt = composeNegativePrompt(scriptData?.negativePrompt, includeVeoAudio);
      const result = await extendVideo(
        assets.videoUrl,
        composeExtensionPrompt(
          extensionPrompt,
          scriptData?.negativePrompt,
          includeVeoAudio ? scriptData?.audioNotes : undefined,
        ),
        effectiveNegativePrompt,
      );
      setAssets(prev => ({ ...prev, videoUrl: result.data }));
      addCost(result.cost);
      setStep(AppStep.RESULT);
      setIsExtending(false);
      setExtensionPrompt('');
      setStatus('Extension ready.', 'success');
    } catch (e: any) {
      console.error(e);
      const msg = e.message || 'Failed to extend video';
      setError(msg);
      setStatus(msg, 'error');
      setStep(AppStep.RESULT); // Go back to result on failure
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    revokeAssetUrls(previousAssetsRef.current);
    suppressAssetDirtyRef.current = true;
    previousAssetsRef.current = { videoUrl: null, audioUrl: null };
    assetsDirtyRef.current = false;

    setProjectId(undefined);
    setProjectName('Untitled Project');
    setLastSavedAt(null);
    setStep(AppStep.IDEA);
    setIdea('');
    setScriptData(null);
    setAssets({ videoUrl: null, audioUrl: null });
    setSelectedVoice('Fenrir');
    setSelectedStyle('Cinematic');
    setVideoQuality('quality');
    setAudioProvider('ELEVENLABS');
    setAspectRatio('9:16');
    setResolution('1080p');
    setVideoDurationSeconds(6);
    setSyncDurationToAudio(true);
    setElevenLabsVoiceId(null);
    setElevenLabsModelId(null);
    setElevenLabsSettings(DEFAULT_ELEVENLABS_SETTINGS);
    setAudioDurationSeconds(null);
    setAudioCharCount(null);
    setAudioRequestId(null);
    setAudioTiming(null);
    setIsExtending(false);
    setExtensionPrompt('');
    setFirstFrame(null);
    setLastFrame(null);
    setGenerationMode('TEXT');
    setIncludeVeoAudio(false);
    setEditPrompt('');
    setShowEditInput(false);
    setProjectCost(0); // Reset cost for new project
    clearActivityLog();
  };

  return (
    <div className="min-h-screen bg-brand-dark text-white font-sans selection:bg-brand-accent selection:text-white pb-20 overflow-hidden relative">
      {/* Dynamic Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-20%] w-[50%] h-[50%] rounded-full bg-brand-accent/10 blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[60%] rounded-full bg-blue-900/10 blur-[100px]"></div>
      </div>

      {/* Header */}
      <header className="p-6 border-b border-white/5 backdrop-blur-md sticky top-0 z-50 bg-brand-dark/60">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-brand-accent to-red-600 rounded-xl flex items-center justify-center font-display font-bold text-2xl italic shadow-[0_0_25px_rgba(255,0,51,0.4)] border border-white/10">
              V
            </div>
            <h1 className="text-2xl font-display font-bold tracking-tighter drop-shadow-lg">
              VIRAL<span className="text-brand-accent">SHORTS</span>.AI
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-end mr-4">
              <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Est. Cost</span>
              <span className="text-sm font-mono font-bold text-green-400">${projectCost.toFixed(4)}</span>
            </div>

            <button
              onClick={() => { throw new Error("Test Error triggered from UI to verify Global Debugger"); }}
              className="text-[10px] font-bold text-red-500/50 hover:text-red-400 uppercase tracking-widest px-2 py-1 rounded border border-red-900/30 hover:bg-red-900/20 transition-colors"
              title="Test Debugger"
            >
              Debug
            </button>
            <Tooltip content="Powered by Google's Veo 3.1 and Gemini 2.5 models." position="bottom">
              <button onClick={() => window.open('https://ai.google.dev/gemini-api/docs/billing', '_blank')} className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-gray-400 hover:text-white hover:bg-white/10 transition-all cursor-help flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                Veo 3.1 & Gemini Active
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 mt-8 relative z-10">
        <StepIndicator currentStep={step} />

        <ProjectPanel
          projectId={projectId}
          projectName={projectName}
          lastSavedAt={lastSavedAt}
          projects={projects}
          busy={storageBusy || loading || imgLoading}
          onProjectNameChange={setProjectName}
          onSave={handleSaveClick}
          onSaveAsNew={handleSaveAsNewClick}
          onLoad={(id) => {
            void handleLoadProject(id);
          }}
          onDelete={(id) => {
            void handleDeleteProject(id);
          }}
          onExport={() => {
            void handleExportProjects();
          }}
          onImportClick={handleImportClick}
        />
        <input
          ref={importInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={handleImportFile}
        />

        <ActivityLog
          entries={activityLog}
          busy={
            loading ||
            imgLoading ||
            storageBusy ||
            elevenLabsLoading ||
            suggestingEdit ||
            suggestingExtension
          }
          onClear={clearActivityLog}
        />

        {/* Error Banner */}
        {error && (
          <div className="mb-8 p-4 bg-red-950/40 border border-red-500/30 rounded-2xl text-red-200 text-sm flex items-center gap-3 backdrop-blur-sm animate-fade-in shadow-lg">
            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            {error}
          </div>
        )}

        {/* STEP 1: IDEA */}
        {step === AppStep.IDEA && (
          <div className="flex flex-col items-center justify-center py-12 animate-fade-in">
            <h2 className="text-5xl md:text-7xl font-display font-bold text-center mb-6 leading-tight drop-shadow-2xl">
              Create Your <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-accent via-red-500 to-orange-500 neon-text">
                Masterpiece
              </span>
            </h2>
            <p className="text-gray-400 mb-10 text-center max-w-xl text-lg leading-relaxed">
              Transform a simple thought into a viral sensation. We generate the script, the voice, and the cinematic video.
            </p>

            <div className="w-full max-w-2xl relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-brand-accent to-purple-600 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-1000"></div>
              <div className="relative">
                <textarea
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  placeholder="Describe your vision (e.g., 'A golden retriever astronaut discovering a bone on Mars')..."
                  className="w-full bg-brand-surface/80 backdrop-blur-xl p-8 pb-20 rounded-2xl border border-white/10 focus:border-brand-accent/50 focus:ring-0 outline-none resize-none text-xl h-52 shadow-2xl transition-all placeholder-gray-600"
                />

                <div className="absolute bottom-6 left-6 z-10">
                  <button
                    onClick={handleSuggestIdea}
                    disabled={loading}
                    className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 hover:text-white transition-all flex items-center gap-2 disabled:opacity-50 group-button"
                  >
                    <span className="text-base group-button-hover:animate-bounce">🎲</span> Inspire Me
                  </button>
                </div>

                <button
                  onClick={handleGenerateScript}
                  disabled={!idea.trim() || loading}
                  className="absolute bottom-6 right-6 bg-gradient-to-r from-brand-accent to-red-600 hover:to-red-500 text-white px-8 py-3 rounded-xl font-bold font-display uppercase tracking-widest transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(255,0,51,0.3)] hover:shadow-[0_0_30px_rgba(255,0,51,0.6)] hover:scale-105 active:scale-95"
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="animate-spin h-4 w-4 border-2 border-white rounded-full border-t-transparent"></span>
                      Dreaming...
                    </span>
                  ) : 'Start Creating'}
                </button>
              </div>
            </div>
            {loading && <p className="mt-6 text-brand-accent/80 animate-pulse font-mono text-xs uppercase tracking-widest">{statusMsg}</p>}
          </div>
        )}

        {/* STEP 2: SCRIPTING (DIRECTOR MODE) */}
        {step === AppStep.SCRIPTING && scriptData && (
          <div className="grid lg:grid-cols-12 gap-8 animate-fade-in h-full">
            {/* Left Column: Controls & Prompt */}
            <div className="lg:col-span-7 space-y-6">

              {/* Header Card */}
              <div className="bg-brand-surface/50 backdrop-blur-md p-6 rounded-3xl border border-white/5">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Project Title</h3>
                <div className="flex items-center justify-between">
                  <h2 className="text-3xl font-display font-bold text-white tracking-wide">{scriptData.title}</h2>
                  <div className="px-3 py-1 bg-brand-accent/20 text-brand-accent text-xs font-bold rounded-full border border-brand-accent/20">SHORTS</div>
                </div>
              </div>

              {/* Director Settings */}
              <div className="bg-brand-surface/50 backdrop-blur-md p-6 rounded-3xl border border-white/5">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">Director's Settings</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-4">
                  {/* Style Selector */}
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1.5 font-bold uppercase tracking-wide">Visual Style</label>
                    <select
                      value={selectedStyle}
                      onChange={(e) => setSelectedStyle(e.target.value as VideoStyle)}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white"
                    >
                      {STYLES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </div>
                  {/* Audio Provider */}
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1.5 font-bold uppercase tracking-wide">Audio</label>
                    <select
                      value={audioProvider}
                      onChange={(e) => setAudioProvider(e.target.value as AudioProvider)}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white"
                    >
                      <option value="ELEVENLABS">ElevenLabs</option>
                      <option value="GEMINI">Gemini TTS</option>
                    </select>
                  </div>
                  {/* Narrator */}
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1.5 font-bold uppercase tracking-wide">Narrator</label>
                    {audioProvider === 'ELEVENLABS' ? (
                      <select
                        value={elevenLabsVoiceId ?? ''}
                        onChange={(e) => setElevenLabsVoiceId(e.target.value || null)}
                        disabled={!hasElevenLabsKey || elevenLabsLoading}
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {!hasElevenLabsKey && <option value="">Add ElevenLabs key</option>}
                        {hasElevenLabsKey && elevenLabsLoading && <option value="">Loading voices...</option>}
                        {hasElevenLabsKey && !elevenLabsLoading && elevenLabsVoices.length === 0 && (
                          <option value="">No voices found</option>
                        )}
                        {elevenLabsVoices.map((v) => (
                          <option key={v.voiceId} value={v.voiceId}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={selectedVoice}
                        onChange={(e) => setSelectedVoice(e.target.value as VoiceName)}
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white"
                      >
                        {VOICES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
                      </select>
                    )}
                  </div>
                  {/* ElevenLabs Model */}
                  {audioProvider === 'ELEVENLABS' && (
                    <div>
                      <label className="text-[10px] text-gray-400 block mb-1.5 font-bold uppercase tracking-wide">Model</label>
                      <select
                        value={elevenLabsModelId ?? ''}
                        onChange={(e) => setElevenLabsModelId(e.target.value || null)}
                        disabled={!hasElevenLabsKey || elevenLabsLoading}
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {!hasElevenLabsKey && <option value="">Add ElevenLabs key</option>}
                        {hasElevenLabsKey && elevenLabsLoading && <option value="">Loading models...</option>}
                        {hasElevenLabsKey && !elevenLabsLoading && elevenLabsModels.length === 0 && (
                          <option value="">No models found</option>
                        )}
                        {elevenLabsModels.map((m) => (
                          <option key={m.modelId} value={m.modelId}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {/* Duration */}
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1.5 font-bold uppercase tracking-wide">Duration</label>
                    <select
                      value={videoDurationSeconds}
                      onChange={(e) => {
                        setVideoDurationSeconds(Number(e.target.value) as 4 | 6 | 8);
                        setSyncDurationToAudio(false);
                      }}
                      disabled={durationLockedToEight}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <option value={4}>4s</option>
                      <option value={6}>6s</option>
                      <option value={8}>8s</option>
                    </select>
                  </div>
                  {/* Quality Selector */}
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1.5 font-bold uppercase tracking-wide">Quality</label>
                    <select
                      value={videoQuality}
                      onChange={(e) => setVideoQuality(e.target.value as VideoQuality)}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white"
                    >
                      <option value="fast">⚡ Fast</option>
                      <option value="quality">✨ High</option>
                    </select>
                  </div>
                  {/* Aspect Ratio */}
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1.5 font-bold uppercase tracking-wide">Ratio</label>
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as '9:16' | '16:9')}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white"
                    >
                      <option value="9:16">📱 9:16</option>
                      <option value="16:9">📺 16:9</option>
                    </select>
                  </div>
                  {/* Resolution */}
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1.5 font-bold uppercase tracking-wide">Resolution</label>
                    <select
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value as '720p' | '1080p' | '4k')}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:border-brand-accent/50 focus:outline-none transition-colors appearance-none cursor-pointer hover:bg-black/60 text-white"
                    >
                      <option value="1080p">High (1080p)</option>
                      <option value="720p">Std (720p)</option>
                      <option value="4k">Ultra (4K)</option>
                    </select>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-white/10 bg-black/30 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Video Sync</p>
                      <label className="flex items-center gap-2 text-[11px] text-gray-300">
                        <input
                          type="checkbox"
                          className="accent-brand-accent"
                          checked={syncDurationToAudio || durationLockedToEight}
                          disabled={durationLockedToEight}
                          onChange={(e) => {
                            const next = e.target.checked;
                            setSyncDurationToAudio(next);
                            if (next) {
                              setVideoDurationSeconds(recommendedDurationSeconds);
                            }
                          }}
                        />
                        Sync to audio
                      </label>
                    </div>
                    <p className="text-[11px] text-gray-400">
                      Recommended: <span className="text-gray-200 font-bold">{recommendedDurationSeconds}s</span>
                      {audioDurationSeconds ? ` - Audio: ${audioDurationSeconds.toFixed(1)}s` : ' - Audio not generated yet'}
                    </p>
                    {durationLockedToEight && (
                      <p className="text-[11px] text-amber-300/80">
                        Veo requires 8s for 1080p/4K or when using reference frames.
                      </p>
                    )}
                    {!durationLockedToEight && !syncDurationToAudio && (
                      <button
                        type="button"
                        onClick={() => {
                          setSyncDurationToAudio(true);
                          setVideoDurationSeconds(recommendedDurationSeconds);
                        }}
                        className="text-[11px] font-bold text-brand-accent hover:text-red-400 transition-colors"
                      >
                        Use recommended duration
                      </button>
                    )}
                  </div>

                  {audioProvider === 'ELEVENLABS' && (
                    <div className="rounded-2xl border border-white/10 bg-black/30 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold uppercase tracking-widest text-gray-400">ElevenLabs</p>
                        <button
                          type="button"
                          onClick={() => void loadElevenLabsCatalog()}
                          disabled={elevenLabsLoading}
                          className="text-[11px] font-bold text-gray-300 hover:text-white transition-colors disabled:opacity-60"
                        >
                          {elevenLabsLoading ? 'Refreshing...' : 'Refresh'}
                        </button>
                      </div>
                      <p className="text-[11px] text-gray-400">
                        Model: <span className="text-gray-200 font-bold">{selectedElevenLabsModelName}</span>
                      </p>
                      <p className="text-[11px] text-gray-400">
                        Voice: <span className="text-gray-200 font-bold">{elevenLabsVoiceLabel}</span>
                      </p>
                      {audioCharCount && (
                        <p className="text-[11px] text-gray-500">Characters: {audioCharCount}</p>
                      )}
                      {audioRequestId && (
                        <p className="text-[11px] text-gray-500">Request: {audioRequestId}</p>
                      )}
                    </div>
                  )}
                </div>

                {audioProvider === 'ELEVENLABS' && hasElevenLabsKey && (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Voice Settings</p>
                      {!elevenLabsCanUseStyle && (
                        <span className="text-[10px] text-amber-300/80">Style not supported by this model</span>
                      )}
                    </div>
                    <div className="grid md:grid-cols-2 gap-3">
                      <label className="text-[11px] text-gray-300 space-y-1">
                        <span className="flex items-center justify-between text-gray-400 uppercase tracking-widest text-[10px]">
                          Stability
                          <span className="text-gray-200 font-bold">{elevenLabsSettings.stability.toFixed(2)}</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.5}
                          value={elevenLabsSettings.stability}
                          onChange={(e) =>
                            setElevenLabsSettings((prev) => ({ ...prev, stability: Number(e.target.value) }))
                          }
                          className="w-full accent-brand-accent"
                        />
                      </label>
                      <label className="text-[11px] text-gray-300 space-y-1">
                        <span className="flex items-center justify-between text-gray-400 uppercase tracking-widest text-[10px]">
                          Similarity
                          <span className="text-gray-200 font-bold">{elevenLabsSettings.similarityBoost.toFixed(2)}</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={elevenLabsSettings.similarityBoost}
                          onChange={(e) =>
                            setElevenLabsSettings((prev) => ({ ...prev, similarityBoost: Number(e.target.value) }))
                          }
                          className="w-full accent-brand-accent"
                        />
                      </label>
                      <label className="text-[11px] text-gray-300 space-y-1">
                        <span className="flex items-center justify-between text-gray-400 uppercase tracking-widest text-[10px]">
                          Style
                          <span className="text-gray-200 font-bold">{elevenLabsSettings.style.toFixed(2)}</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.01}
                          value={elevenLabsSettings.style}
                          onChange={(e) =>
                            setElevenLabsSettings((prev) => ({ ...prev, style: Number(e.target.value) }))
                          }
                          disabled={!elevenLabsCanUseStyle}
                          className="w-full accent-brand-accent disabled:opacity-60"
                        />
                      </label>
                      <label className="text-[11px] text-gray-300 space-y-1">
                        <span className="flex items-center justify-between text-gray-400 uppercase tracking-widest text-[10px]">
                          Speed
                          <span className="text-gray-200 font-bold">{elevenLabsSettings.speed.toFixed(2)}x</span>
                        </span>
                        <input
                          type="range"
                          min={0.5}
                          max={1.5}
                          step={0.01}
                          value={elevenLabsSettings.speed}
                          onChange={(e) =>
                            setElevenLabsSettings((prev) => ({ ...prev, speed: Number(e.target.value) }))
                          }
                          className="w-full accent-brand-accent"
                        />
                      </label>
                    </div>
                    <label className="flex items-center gap-2 text-[11px] text-gray-300">
                      <input
                        type="checkbox"
                        className="accent-brand-accent"
                        checked={elevenLabsSettings.useSpeakerBoost}
                        disabled={!elevenLabsCanUseSpeakerBoost}
                        onChange={(e) =>
                          setElevenLabsSettings((prev) => ({ ...prev, useSpeakerBoost: e.target.checked }))
                        }
                      />
                      Speaker boost
                    </label>
                  </div>
                )}
              </div>

              {/* Visual Prompt Editor */}
              <div className="bg-brand-surface/50 backdrop-blur-md p-6 rounded-3xl border border-white/5 flex flex-col min-h-[300px]">
                <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => setGenerationMode('TEXT')}
                      className={`text-xs font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg transition-all ${generationMode === 'TEXT' ? 'bg-white text-black' : 'text-gray-500 hover:bg-white/5'}`}
                    >
                      Text-to-Video
                    </button>
                    <button
                      onClick={() => setGenerationMode('IMAGE')}
                      className={`text-xs font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg transition-all ${generationMode === 'IMAGE' ? 'bg-white text-black' : 'text-gray-500 hover:bg-white/5'}`}
                    >
                      Image-to-Video
                    </button>
                    <button
                      onClick={() => setGenerationMode('INTERPOLATION')}
                      className={`text-xs font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg transition-all ${generationMode === 'INTERPOLATION' ? 'bg-white text-black' : 'text-gray-500 hover:bg-white/5'}`}
                    >
                      Interpolation
                    </button>
                  </div>
                  <span className="text-[10px] text-brand-accent font-mono">{selectedStyle.toUpperCase()} MODE</span>
                </div>

                {/* Input Fields based on Mode */}
                <div className="flex-1 flex flex-col gap-4">

                  {/* Prompt Text Area - Always visible */}
                  <textarea
                    value={scriptData.visualPrompt}
                    onChange={(e) => setScriptData({ ...scriptData, visualPrompt: e.target.value })}
                    placeholder="Describe the scene..."
                    className="flex-1 w-full bg-black/20 text-gray-300 italic p-4 rounded-xl border border-white/5 focus:border-brand-accent/50 focus:ring-0 outline-none resize-none text-sm leading-relaxed custom-scrollbar hover:bg-black/30 transition-colors"
                  />

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] uppercase tracking-widest font-bold text-gray-500">
                        Negative Elements
                      </label>
                      <textarea
                        value={scriptData.negativePrompt ?? ''}
                        onChange={(e) => setScriptData({ ...scriptData, negativePrompt: e.target.value })}
                        placeholder="text overlays, watermarks, logos, distortion, flicker"
                        className="w-full h-24 bg-black/20 text-gray-300 p-3 rounded-xl border border-white/5 focus:border-brand-accent/50 focus:ring-0 outline-none resize-none text-xs leading-relaxed custom-scrollbar hover:bg-black/30 transition-colors"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] uppercase tracking-widest font-bold text-gray-500">
                          Audio Notes (Veo)
                        </label>
                        <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-gray-400">
                          <input
                            type="checkbox"
                            checked={includeVeoAudio}
                            onChange={(e) => setIncludeVeoAudio(e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-white/20 bg-black/40 accent-brand-accent"
                          />
                          Generate Audio
                        </label>
                      </div>
                      <textarea
                        value={scriptData.audioNotes ?? ''}
                        onChange={(e) => setScriptData({ ...scriptData, audioNotes: e.target.value })}
                        placeholder={'Ambient rain, distant traffic, "We have to move"'}
                        disabled={!includeVeoAudio}
                        className={`w-full h-24 text-gray-300 p-3 rounded-xl border border-white/5 focus:border-brand-accent/50 focus:ring-0 outline-none resize-none text-xs leading-relaxed custom-scrollbar transition-colors ${includeVeoAudio ? 'bg-black/20 hover:bg-black/30' : 'bg-black/40 opacity-60 cursor-not-allowed'
                          }`}
                      />
                      {!includeVeoAudio && (
                        <p className="text-[11px] text-gray-500">
                          Audio in the Veo video is optional and currently off by default.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Image Inputs */}
                  {(generationMode === 'IMAGE' || generationMode === 'INTERPOLATION') && (
                    <div className="flex gap-4 p-4 bg-black/20 rounded-xl border border-white/5">

                      {/* START FRAME */}
                      <div className="flex-1">
                        <label className="flex items-center justify-between text-[10px] uppercase font-bold text-gray-500 mb-2">
                          <span>Start Frame (Required)</span>
                          {imgLoading ? <span className="animate-pulse text-brand-accent">Processing...</span> :
                            <button
                              onClick={handleGenerateFirstFrame}
                              className="text-brand-accent hover:text-white transition-colors flex items-center gap-1"
                              title="Generate with Nano Banana"
                            >
                              ✨ Generate
                            </button>
                          }
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          ref={fileInputRef1}
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, true)}
                        />
                        <button
                          onClick={() => fileInputRef1.current?.click()}
                          className={`w-full h-32 rounded-xl border-2 border-dashed flex items-center justify-center transition-all relative overflow-hidden group
                            ${firstFrame ? 'border-brand-accent/50 bg-black/50' : 'border-white/10 hover:border-white/30 hover:bg-white/5'}
                          `}
                        >
                          {firstFrame ? (
                            <>
                              <img src={`data:image/png;base64,${firstFrame}`} className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-30 transition-opacity" alt="Start" />
                              <span className="relative z-10 text-xs font-bold text-white drop-shadow-md">Change Image</span>
                            </>
                          ) : (
                            <span className="text-xs text-gray-500">Upload or Generate</span>
                          )}
                        </button>
                      </div>

                      {/* END FRAME (Interpolation Only) */}
                      {generationMode === 'INTERPOLATION' && (
                        <div className="flex-1 relative">
                          <label className="flex items-center justify-between text-[10px] uppercase font-bold text-gray-500 mb-2">
                            <span>End Frame (Required)</span>
                            {firstFrame && !showEditInput && (
                              <button
                                onClick={() => setShowEditInput(true)}
                                className="text-brand-accent hover:text-white transition-colors flex items-center gap-1"
                                title="Edit Start Frame with Nano Banana"
                              >
                                🎨 Edit from Start
                              </button>
                            )}
                          </label>

                          {/* Inline Edit Input */}
                          {showEditInput ? (
                            <div className="absolute inset-0 z-20 bg-[#1a1a1a] rounded-xl border border-brand-accent/50 p-2 flex flex-col gap-2 shadow-xl animate-fade-in">
                              <div className="flex justify-between items-center px-1">
                                <label className="text-[8px] uppercase font-bold text-gray-500">Transformation</label>
                                <button
                                  onClick={handleSuggestEdit}
                                  disabled={suggestingEdit}
                                  className="text-[10px] text-brand-accent hover:text-white flex items-center gap-1 transition-colors"
                                >
                                  {suggestingEdit ? '...' : '✨ Auto-Idea'}
                                </button>
                              </div>
                              <textarea
                                value={editPrompt}
                                onChange={(e) => setEditPrompt(e.target.value)}
                                placeholder="e.g. Turn day into night..."
                                className="w-full flex-1 bg-black/40 rounded text-xs p-2 focus:outline-none resize-none"
                                autoFocus
                              />
                              <div className="flex gap-2 h-7">
                                <button
                                  onClick={() => setShowEditInput(false)}
                                  className="flex-1 bg-white/10 hover:bg-white/20 rounded text-[10px] font-bold"
                                >
                                  Cancel
                                </button>
                                <button
                                  onClick={handleGenerateLastFrame}
                                  disabled={imgLoading}
                                  className="flex-1 bg-brand-accent hover:bg-red-600 rounded text-[10px] font-bold"
                                >
                                  {imgLoading ? 'Creating...' : 'Create'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <input
                                type="file"
                                accept="image/*"
                                ref={fileInputRef2}
                                className="hidden"
                                onChange={(e) => handleFileUpload(e, false)}
                              />
                              <button
                                onClick={() => fileInputRef2.current?.click()}
                                className={`w-full h-32 rounded-xl border-2 border-dashed flex items-center justify-center transition-all relative overflow-hidden group
                                        ${lastFrame ? 'border-brand-accent/50 bg-black/50' : 'border-white/10 hover:border-white/30 hover:bg-white/5'}
                                      `}
                              >
                                {lastFrame ? (
                                  <>
                                    <img src={`data:image/png;base64,${lastFrame}`} className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-30 transition-opacity" alt="End" />
                                    <span className="relative z-10 text-xs font-bold text-white drop-shadow-md">Change Image</span>
                                  </>
                                ) : (
                                  <span className="text-xs text-gray-500">Upload or Edit</span>
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Voiceover Script */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="bg-brand-surface/50 backdrop-blur-md p-6 rounded-3xl border border-white/5 h-full flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Voiceover Script</h3>
                  <span className="text-[10px] bg-white/10 px-2 py-1 rounded text-gray-300">{narratorLabel}</span>
                </div>
                <div className="relative flex-1">
                  <textarea
                    value={scriptData.voiceover}
                    onChange={(e) => setScriptData({ ...scriptData, voiceover: e.target.value })}
                    className="w-full h-full bg-transparent text-lg leading-loose text-white font-medium focus:outline-none resize-none custom-scrollbar p-2 -ml-2 rounded border border-transparent focus:border-white/10 focus:bg-white/5 transition-all"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setStep(AppStep.IDEA)}
                  className="px-6 py-4 rounded-2xl border border-white/10 hover:bg-white/5 font-bold transition-all text-gray-400 hover:text-white"
                >
                  ← Back
                </button>
                <button
                  onClick={handleGenerateMedia}
                  className="bg-brand-accent hover:bg-red-600 text-white px-6 py-4 rounded-2xl font-bold font-display uppercase tracking-wider shadow-[0_0_20px_rgba(255,0,51,0.3)] hover:shadow-[0_0_30px_rgba(255,0,51,0.5)] transition-all transform hover:-translate-y-1"
                >
                  Generate Video
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: GENERATING */}
        {step === AppStep.GENERATING && (
          <div className="flex flex-col items-center justify-center py-32 text-center animate-fade-in relative">
            <div className="absolute inset-0 bg-brand-accent/5 blur-[100px] rounded-full"></div>
            <div className="relative w-32 h-32 mb-10">
              <div className="absolute inset-0 border-[6px] border-brand-surface rounded-full"></div>
              <div className="absolute inset-0 border-[6px] border-brand-accent rounded-full border-t-transparent animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center animate-pulse">
                <span className="text-4xl">🎬</span>
              </div>
            </div>
            <h3 className="text-4xl font-display font-bold mb-4 drop-shadow-xl">Producing...</h3>
            <p className="text-gray-400 mb-8 max-w-md mx-auto text-lg">{statusMsg}</p>

            <div className="grid gap-3 w-full max-w-sm">
              <div className="bg-brand-surface/80 backdrop-blur p-4 rounded-xl border border-white/5 flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-brand-accent animate-pulse"></div>
                <span className="text-sm font-mono text-gray-300">Veo 3.1: {videoQuality === 'fast' ? 'Fast Render' : 'High Fidelity'}</span>
              </div>
              <div className="bg-brand-surface/80 backdrop-blur p-4 rounded-xl border border-white/5 flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <span className="text-sm font-mono text-gray-300">Gemini TTS: Voice Synthesized</span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: RESULT */}
        {step === AppStep.RESULT && assets.videoUrl && assets.audioUrl && (
          <div className="animate-fade-in flex flex-col items-center pb-20">
            <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-12 items-center">

              {/* Video Result (Center Stage) */}
              <div className="order-1 flex flex-col items-center">
                <div className="relative group w-full max-w-[360px] aspect-[9/16] bg-black rounded-[2rem] overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)] border-[8px] border-brand-surface">
                  <video
                    src={assets.videoUrl}
                    className="w-full h-full object-cover"
                    controls
                    autoPlay
                    loop
                    muted
                  />
                  <div className="absolute top-6 right-6 bg-black/60 backdrop-blur text-white text-[10px] font-bold px-3 py-1.5 rounded-full border border-white/10 flex items-center gap-2 uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-pulse"></span>
                    Veo 3.1 • {selectedStyle}
                  </div>
                </div>

                <div className="mt-8 flex flex-col w-full max-w-[360px] gap-3">
                  <a
                    href={assets.videoUrl}
                    download={`viral_short_${scriptData?.title.replace(/\s+/g, '_')}.mp4`}
                    className="w-full bg-white text-brand-dark h-14 rounded-xl font-bold font-display text-lg hover:bg-gray-200 transition-colors shadow-lg flex items-center justify-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    Download Video
                  </a>
                </div>
              </div>

              {/* Assets & Info Panel */}
              <div className="order-2 space-y-8">
                <div className="space-y-2">
                  <h2 className="text-4xl font-display font-bold">It's a Wrap!</h2>
                  <p className="text-gray-400">Your viral assets are ready for post-production.</p>
                </div>

                <div className="bg-brand-surface/60 backdrop-blur-md p-8 rounded-3xl border border-white/5 space-y-6">

                  {/* Audio Asset */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-bold text-gray-300 flex items-center gap-2">
                        <span className="text-xl">🎙️</span> Voiceover
                      </h4>
                      <span className="text-xs bg-brand-accent/10 text-brand-accent px-2 py-1 rounded border border-brand-accent/20">
                        {narratorLabel}
                      </span>
                    </div>
                    <div className="p-4 bg-black/40 rounded-xl border border-white/5 mb-3">
                      <audio controls className="w-full h-10 accent-brand-accent" src={assets.audioUrl} />
                    </div>
                    <a href={assets.audioUrl} download="voiceover.wav" className="text-sm font-bold text-gray-400 hover:text-white transition-colors flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                      Download WAV
                    </a>
                  </div>

                  <hr className="border-white/5" />

                  {/* Script Asset */}
                  <div>
                    <h4 className="font-bold text-gray-300 mb-3 flex items-center gap-2">
                      <span className="text-xl">📄</span> Final Script
                    </h4>
                    <div className="bg-black/40 p-6 rounded-xl border border-white/5 text-gray-300 text-sm leading-relaxed max-h-40 overflow-y-auto custom-scrollbar italic">
                      "{scriptData?.voiceover}"
                    </div>
                  </div>

                  {/* Extension Workflow */}
                  <hr className="border-white/5" />
                  <div>
                    <h4 className="font-bold text-gray-300 mb-3 flex items-center gap-2">
                      <span className="text-xl">🎞️</span> Extend Video
                    </h4>
                    {!isExtending ? (
                      <button
                        onClick={() => setIsExtending(true)}
                        className="w-full py-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-gray-300 text-sm font-bold transition-all"
                      >
                        + Extend Clip (7s)
                      </button>
                    ) : (
                      <div className="bg-black/20 p-4 rounded-xl border border-white/5 animate-fade-in">
                        <label className="flex items-center justify-between text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-2">
                          <span>What happens next?</span>
                          {suggestingExtension ? <span className="text-brand-accent animate-pulse">Thinking...</span> : (
                            <button
                              onClick={handleSuggestExtension}
                              className="flex items-center gap-1 text-brand-accent hover:text-white transition-colors"
                              title="Auto-generate idea based on context"
                            >
                              ✨ Auto-Suggest
                            </button>
                          )}
                        </label>
                        <textarea
                          value={extensionPrompt}
                          onChange={(e) => setExtensionPrompt(e.target.value)}
                          placeholder="Describe the next 7 seconds..."
                          className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-sm text-white focus:border-brand-accent/50 focus:outline-none mb-3 resize-none h-20"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => setIsExtending(false)}
                            className="flex-1 py-2 rounded-lg border border-white/10 hover:bg-white/5 text-xs font-bold text-gray-400"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleExtendVideo}
                            disabled={!extensionPrompt.trim()}
                            className="flex-1 py-2 rounded-lg bg-brand-accent hover:bg-red-600 text-white text-xs font-bold disabled:opacity-50"
                          >
                            Generate Extension
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={reset}
                  className="w-full py-5 rounded-2xl border border-white/10 hover:bg-white/5 text-gray-400 hover:text-white transition-colors font-bold uppercase tracking-widest text-sm"
                >
                  Start New Project
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
// Refreshed to fix stale cache
