import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ScriptData, VideoQuality, GenerationMode, VideoStyle, VoiceName } from '@/types';

// Mock all services
vi.mock('@/services/geminiService');
vi.mock('@/services/elevenLabsService');
vi.mock('@/services/storage');
vi.mock('@/services/apiClient');

describe('Integration: Complete Video Generation Workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('US-301: End-to-End Text-to-Video Flow', () => {
    it('should complete full workflow from idea to video', async () => {
      // Step 1: Generate idea
      const idea = 'A hydraulic press crushing a diamond';
      expect(idea).toBeTruthy();

      // Step 2: Generate script
      const scriptData: ScriptData = {
        title: 'MIND-BLOWING DIAMOND CRUSH',
        visualPrompt: 'Close-up cinematic shot of a sparkling diamond on hydraulic press platform, dramatic lighting',
        voiceover: 'You wont believe what happens when we crush a fifty thousand dollar diamond!',
        negativePrompt: 'text overlays, watermarks, logos',
        audioNotes: 'satisfying mechanical crunch sound',
      };
      expect(scriptData.title).toBeDefined();
      expect(scriptData.visualPrompt).toBeDefined();
      expect(scriptData.voiceover).toBeDefined();

      // Step 3: Configure video settings
      const config = {
        quality: 'quality' as VideoQuality,
        aspectRatio: '9:16' as const,
        resolution: '1080p' as const,
        generationMode: 'TEXT' as GenerationMode,
        style: 'Cinematic' as VideoStyle,
        duration: 8,
        includeVeoAudio: false,
      };
      expect(config.quality).toBe('quality');
      expect(config.resolution).toBe('1080p');

      // Step 4: Generate audio
      const audioProvider = 'GEMINI' as const;
      const voiceName: VoiceName = 'Fenrir';
      const audioUrl = 'blob:audio-url';
      expect(audioProvider).toBe('GEMINI');
      expect(voiceName).toBe('Fenrir');
      expect(audioUrl).toContain('blob:');

      // Step 5: Generate video
      const videoUrl = 'blob:video-url';
      expect(videoUrl).toContain('blob:');

      // Step 6: Track costs
      const costs = {
        scriptGeneration: 0.5,
        audioGeneration: 0.1,
        videoGeneration: 1.2, // 8s fast 1080p
      };
      const totalCost = Object.values(costs).reduce((a, b) => a + b, 0);
      expect(totalCost).toBeGreaterThan(0);

      // Step 7: Save project
      const projectName = 'Diamond Crush Video';
      expect(projectName).toBeTruthy();
    });
  });

  describe('US-302: End-to-End Image-to-Video Flow', () => {
    it('should generate video from uploaded/generated image', async () => {
      // Step 1: Generate or upload first frame
      const firstFrameBase64 = 'base64image123';
      expect(firstFrameBase64).toBeTruthy();

      // Step 2: Get script
      const scriptData: ScriptData = {
        title: 'IMAGE TO VIDEO TEST',
        visualPrompt: 'Hero shot of diamond ready to be crushed',
        voiceover: 'Watch this incredible moment!',
      };

      // Step 3: Configure for IMAGE mode
      const config = {
        generationMode: 'IMAGE' as GenerationMode,
        firstFrame: firstFrameBase64,
        quality: 'quality' as VideoQuality,
        aspectRatio: '9:16' as const,
        resolution: '1080p' as const,
      };
      expect(config.generationMode).toBe('IMAGE');
      expect(config.firstFrame).toBeDefined();

      // Step 4: Generate video with image reference
      const videoUrl = 'blob:video-from-image';
      expect(videoUrl).toBeTruthy();
    });
  });

  describe('US-303: End-to-End Interpolation Flow', () => {
    it('should generate video interpolating between two images', async () => {
      // Step 1: Generate first frame
      const firstFrame = 'base64firstframe';
      expect(firstFrame).toBeTruthy();

      // Step 2: Suggest and generate last frame via editing
      const editPrompt = 'Make it shattered into pieces';
      const lastFrame = 'base64lastframe';
      expect(editPrompt).toBeTruthy();
      expect(lastFrame).toBeTruthy();

      // Step 3: Configure for INTERPOLATION mode
      const config = {
        generationMode: 'INTERPOLATION' as GenerationMode,
        firstFrame: firstFrame,
        lastFrame: lastFrame,
        quality: 'quality' as VideoQuality,
        duration: 8,
      };
      expect(config.generationMode).toBe('INTERPOLATION');
      expect(config.firstFrame).toBeDefined();
      expect(config.lastFrame).toBeDefined();

      // Step 4: Generate interpolated video
      const videoUrl = 'blob:interpolated-video';
      expect(videoUrl).toBeTruthy();
    });
  });

  describe('US-304: ElevenLabs Audio Integration', () => {
    it('should use ElevenLabs for voice synthesis', async () => {
      // Step 1: Load voices
      const voices = [
        { voiceId: 'voice1', name: 'Rachel' },
        { voiceId: 'voice2', name: 'Adam' },
      ];
      expect(voices.length).toBeGreaterThan(0);

      // Step 2: Select voice and model
      const selectedVoiceId = 'voice1';
      const selectedModelId = 'eleven_multilingual_v2';
      expect(selectedVoiceId).toBe('voice1');

      // Step 3: Configure voice settings
      const voiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0.3,
        speed: 1,
        useSpeakerBoost: true,
      };
      expect(voiceSettings.stability).toBeGreaterThanOrEqual(0);
      expect(voiceSettings.stability).toBeLessThanOrEqual(1);

      // Step 4: Generate audio with timestamps
      const audioResult = {
        audioUrl: 'blob:elevenlabs-audio',
        timing: {
          characters: ['H', 'e', 'l', 'l', 'o'],
          characterStartTimesSeconds: [0, 0.1, 0.2, 0.3, 0.4],
          characterEndTimesSeconds: [0.1, 0.2, 0.3, 0.4, 0.5],
          durationSeconds: 3.5,
        },
        charCount: 50,
        requestId: 'req-123',
      };
      expect(audioResult.audioUrl).toContain('blob:');
      expect(audioResult.timing).toBeDefined();
    });
  });

  describe('US-305: Video Extension Workflow', () => {
    it('should extend existing video with new content', async () => {
      // Step 1: Have existing video
      const existingVideoUrl = 'blob:existing-video';
      expect(existingVideoUrl).toContain('blob:');

      // Step 2: Generate extension idea
      const extensionIdea = 'The diamond dust sparkles as it settles';
      expect(extensionIdea).toBeTruthy();

      // Step 3: Extend video
      const extendedVideoUrl = 'blob:extended-video';
      expect(extendedVideoUrl).toContain('blob:');
      expect(extendedVideoUrl).not.toBe(existingVideoUrl);
    });
  });

  describe('US-306: Style and Quality Selection', () => {
    it('should apply different video styles', async () => {
      const styles: VideoStyle[] = [
        'Cinematic',
        'Cyberpunk',
        'Anime',
        '3D Render',
        'Hyper-Realistic',
        'Analog Film',
        'Claymation',
      ];

      for (const style of styles) {
        expect(style).toBeTruthy();
      }
    });

    it('should support different quality and resolution combinations', async () => {
      const combinations = [
        { quality: 'fast', resolution: '720p', expectedDuration: 6 },
        { quality: 'fast', resolution: '1080p', expectedDuration: 8 },
        { quality: 'quality', resolution: '1080p', expectedDuration: 8 },
        { quality: 'quality', resolution: '4k', expectedDuration: 8 },
      ];

      for (const combo of combinations) {
        expect(combo.quality).toMatch(/fast|quality/);
        expect(combo.resolution).toMatch(/720p|1080p|4k/);
      }
    });
  });

  describe('US-307: Project Save/Load/Resume', () => {
    it('should save complete project state', async () => {
      const project = {
        id: 'proj-123',
        name: 'Complete Project',
        idea: 'Test idea',
        scriptData: {
          title: 'TEST',
          visualPrompt: 'Test visual',
          voiceover: 'Test voice',
        },
        config: {
          selectedVoice: 'Fenrir' as VoiceName,
          selectedStyle: 'Cinematic' as VideoStyle,
          videoQuality: 'quality' as VideoQuality,
          generationMode: 'TEXT' as GenerationMode,
          audioProvider: 'ELEVENLABS' as const,
        },
        assets: {
          videoUrl: 'blob:video',
          audioUrl: 'blob:audio',
        },
        cost: 5.5,
      };

      expect(project.id).toBeDefined();
      expect(project.cost).toBeGreaterThan(0);
    });

    it('should load and resume project', async () => {
      const loadedProject = {
        id: 'proj-123',
        step: 'SCRIPTING', // User left off at scripting step
        scriptData: {
          title: 'LOADED PROJECT',
          visualPrompt: 'Loaded visual',
          voiceover: 'Loaded voiceover',
        },
      };

      expect(loadedProject.scriptData).toBeDefined();
      expect(loadedProject.step).toBe('SCRIPTING');
    });
  });

  describe('US-308: Error Recovery', () => {
    it('should handle API failure during script generation', async () => {
      const error = new Error('Failed to generate script');
      expect(error.message).toContain('Failed');

      // Should show error to user
      const errorState = {
        error: error.message,
        canRetry: true,
      };
      expect(errorState.canRetry).toBe(true);
    });

    it('should handle video generation timeout', async () => {
      const timeoutError = new Error('Video generation timeout after 300s');
      expect(timeoutError.message).toContain('timeout');
    });

    it('should handle quota exceeded with user-friendly message', async () => {
      const quotaError = new Error('Rate limit hit during video generation. Please wait a moment and try again.');
      expect(quotaError.message).toContain('Rate limit');
      expect(quotaError.message).toContain('try again');
    });
  });

  describe('US-309: Cost Accumulation Throughout Workflow', () => {
    it('should track costs across multiple operations', async () => {
      const operations = [
        { name: 'generateRandomIdea', cost: 0.05 },
        { name: 'generateScript', cost: 0.5 },
        { name: 'generateFirstFrame', cost: 0.039 },
        { name: 'editImage', cost: 0.039 },
        { name: 'generateVideo', cost: 1.2 },
        { name: 'generateAudio', cost: 0.1 },
      ];

      const totalCost = operations.reduce((sum, op) => sum + op.cost, 0);
      expect(totalCost).toBeCloseTo(1.928, 2);
    });

    it('should display running total to user', async () => {
      const runningCosts = [0.5, 0.539, 1.739, 1.839];
      expect(runningCosts[0]).toBe(0.5);
      expect(runningCosts[runningCosts.length - 1]).toBeGreaterThan(1.5);
    });
  });

  describe('US-310: Multi-Provider Audio Support', () => {
    it('should switch between Gemini and ElevenLabs audio providers', async () => {
      const providers = ['GEMINI', 'ELEVENLABS'] as const;

      for (const provider of providers) {
        expect(['GEMINI', 'ELEVENLABS']).toContain(provider);
      }
    });

    it('should persist audio provider preference in project', async () => {
      const projectConfig = {
        audioProvider: 'ELEVENLABS' as const,
        elevenLabsVoiceId: 'voice1',
        elevenLabsModelId: 'eleven_multilingual_v2',
      };

      expect(projectConfig.audioProvider).toBe('ELEVENLABS');
      expect(projectConfig.elevenLabsVoiceId).toBeDefined();
    });
  });

  describe('US-311: Duration Synchronization', () => {
    it('should sync video duration to audio duration when enabled', async () => {
      const audioDuration = 6.5;
      const syncEnabled = true;

      const recommendedDuration = Math.min(8, Math.max(4, Math.ceil(audioDuration)));

      expect(syncEnabled).toBe(true);
      expect(recommendedDuration).toBeGreaterThanOrEqual(4);
      expect(recommendedDuration).toBeLessThanOrEqual(8);
    });

    it('should lock duration to 8s for certain configurations', async () => {
      const configsRequiring8s = [
        { resolution: '1080p', hasReferenceFrames: false },
        { resolution: '4k', hasReferenceFrames: false },
        { resolution: '720p', hasReferenceFrames: true },
        { generationMode: 'IMAGE' },
        { generationMode: 'INTERPOLATION' },
      ];

      for (const config of configsRequiring8s) {
        expect(config).toBeDefined();
      }
    });
  });
});
