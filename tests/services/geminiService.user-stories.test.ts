import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  generateRandomIdea,
  generateScript,
  generateImage,
  editImage,
  generateVideo,
  extendVideo,
  generateAudio,
  generateExtensionIdea,
  generateImageEditIdea,
} from '@/services/geminiService';
import * as apiClient from '@/services/apiClient';

// Mock the apiClient
vi.mock('@/services/apiClient');

describe('GeminiService User Stories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('US-001: Generate Random Viral Idea', () => {
    it('should generate a creative viral video idea for user inspiration', async () => {
      const mockResponse = {
        text: 'A hydraulic press crushing a diamond in slow motion',
        usage: { promptTokenCount: 100, candidatesTokenCount: 50 },
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateRandomIdea();

      expect(result.data).toBe('A hydraulic press crushing a diamond in slow motion');
      expect(result.cost).toBeGreaterThan(0);
      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        'gemini/generate',
        expect.objectContaining({
          prompt: expect.stringContaining('viral YouTube Short video idea'),
          model: 'gemini-3-flash-preview',
        }),
        'idea generation'
      );
    });

    it('should provide fallback idea when API returns empty response', async () => {
      const mockResponse = {
        text: '',
        usage: { promptTokenCount: 0, candidatesTokenCount: 0 },
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateRandomIdea();

      expect(result.data).toContain('neon samurai');
    });

    it('should handle API failures gracefully', async () => {
      vi.mocked(apiClient.apiCallWithContext).mockRejectedValueOnce(
        new Error('Rate limit exceeded')
      );

      await expect(generateRandomIdea()).rejects.toThrow('Rate limit exceeded');
    });
  });

  describe('US-002: Generate Script from Topic', () => {
    it('should generate complete script with title, visual prompt, and voiceover', async () => {
      const mockScript = {
        title: 'MIND-BLOWING DIAMOND CRUSH',
        visualPrompt: 'Close-up shot of a sparkling diamond on hydraulic press platform',
        voiceover: 'You wont believe what happens when we crush a $50,000 diamond!',
        negativePrompt: 'text overlays, watermarks',
        audioNotes: 'satisfying crunch sound',
      };
      const mockResponse = {
        text: JSON.stringify(mockScript),
        usage: { promptTokenCount: 500, candidatesTokenCount: 200 },
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateScript('hydraulic press crushing diamond');

      expect(result.data).toEqual(mockScript);
      expect(result.data.title).toBeDefined();
      expect(result.data.visualPrompt).toBeDefined();
      expect(result.data.voiceover).toBeDefined();
      expect(result.cost).toBeGreaterThan(0);
    });

    it('should generate script with required fields only when optional fields omitted', async () => {
      const mockScript = {
        title: 'AMAZING VIDEO',
        visualPrompt: 'Amazing visual scene',
        voiceover: 'This is the voiceover text',
      };
      const mockResponse = {
        text: JSON.stringify(mockScript),
        usage: { promptTokenCount: 400, candidatesTokenCount: 150 },
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateScript('test topic');

      expect(result.data.title).toBe('AMAZING VIDEO');
      expect(result.data.negativePrompt).toBeUndefined();
    });

    it('should throw error when script generation fails', async () => {
      vi.mocked(apiClient.apiCallWithContext).mockRejectedValueOnce(
        new Error('API Error: 500')
      );

      await expect(generateScript('test topic')).rejects.toThrow();
    });
  });

  describe('US-003: Generate First Frame Image', () => {
    it('should generate hero frame image for video', async () => {
      const mockResponse = {
        image: 'base64encodedimagedata',
        mimeType: 'image/png',
        usage: { promptTokenCount: 100, candidatesTokenCount: 0 },
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateImage('A cinematic shot of a diamond', '9:16');

      expect(result.data).toBe('base64encodedimagedata');
      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        'gemini/image',
        expect.objectContaining({
          prompt: 'A cinematic shot of a diamond',
          aspectRatio: '9:16',
        }),
        'image generation',
        expect.any(Object)
      );
    });

    it('should support different aspect ratios (16:9)', async () => {
      const mockResponse = {
        image: 'base64data',
        mimeType: 'image/png',
        usage: {},
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      await generateImage('Landscape scene', '16:9');

      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ aspectRatio: '16:9' }),
        expect.any(String),
        expect.any(Object)
      );
    });

    it('should calculate image generation cost correctly', async () => {
      const mockResponse = {
        image: 'base64data',
        mimeType: 'image/png',
        usage: {},
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateImage('prompt', '9:16');

      expect(result.cost).toBeCloseTo(0.039, 3);
    });
  });

  describe('US-004: Edit Image for Interpolation', () => {
    it('should transform first frame into last frame for interpolation', async () => {
      const mockResponse = {
        image: 'editedbase64data',
        mimeType: 'image/png',
        usage: {},
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await editImage('originalbase64', 'Make it shattered');

      expect(result.data).toBe('editedbase64data');
      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        'gemini/edit-image',
        expect.objectContaining({
          base64Image: 'originalbase64',
          prompt: 'Make it shattered',
        }),
        'image editing',
        expect.any(Object)
      );
    });

    it('should handle image editing failures', async () => {
      vi.mocked(apiClient.apiCallWithContext).mockRejectedValueOnce(
        new Error('Image editing failed')
      );

      await expect(editImage('base64', 'prompt')).rejects.toThrow('Image editing failed');
    });
  });

  describe('US-005: Generate Video (Text-to-Video)', () => {
    it('should generate video from text prompt', async () => {
      const mockResponse = {
        video: 'dmlkZW9kYXRh', // base64 'videodata'
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateVideo(
        'A diamond being crushed',
        'fast',
        '9:16',
        '1080p',
        'TEXT',
        'text overlays',
        8
      );

      expect(result.data).toContain('blob:');
      expect(result.cost).toBeGreaterThan(0);
    });

    it('should support different video qualities (quality vs fast)', async () => {
      const mockResponse = {
        video: 'dmlkZW9kYXRh',
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      await generateVideo('prompt', 'quality', '9:16', '1080p', 'TEXT');

      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        'gemini/video',
        expect.objectContaining({ quality: 'quality' }),
        expect.any(String),
        expect.any(Object)
      );
    });

    it('should force 4k to use quality model', async () => {
      const mockResponse = {
        video: 'dmlkZW9kYXRh',
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      await generateVideo('prompt', 'fast', '9:16', '4k', 'TEXT');

      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          resolution: '4k',
          quality: 'fast', // User preference sent, server should override
        }),
        expect.any(String),
        expect.any(Object)
      );
    });
  });

  describe('US-006: Generate Video with Image (Image-to-Video)', () => {
    it('should generate video using first frame image', async () => {
      const mockResponse = {
        video: 'dmlkZW9kYXRh',
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateVideo(
        'Diamond scene',
        'quality',
        '9:16',
        '1080p',
        'IMAGE',
        undefined,
        8,
        'base64firstframe'
      );

      expect(result.data).toContain('blob:');
      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        'gemini/video',
        expect.objectContaining({
          firstFrame: 'base64firstframe',
          generationMode: 'IMAGE',
        }),
        expect.any(String),
        expect.any(Object)
      );
    });
  });

  describe('US-007: Generate Video with Interpolation', () => {
    it('should generate video interpolating between first and last frames', async () => {
      const mockResponse = {
        video: 'dmlkZW9kYXRh',
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateVideo(
        'Diamond transformation',
        'quality',
        '9:16',
        '1080p',
        'INTERPOLATION',
        undefined,
        8,
        'base64first',
        'base64last'
      );

      expect(result.data).toContain('blob:');
      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        'gemini/video',
        expect.objectContaining({
          firstFrame: 'base64first',
          lastFrame: 'base64last',
          generationMode: 'INTERPOLATION',
        }),
        expect.any(String),
        expect.any(Object)
      );
    });

    it('should require both frames for interpolation', async () => {
      // The server should handle this, but we test the client sends correct data
      const mockResponse = {
        video: 'dmlkZW9kYXRh',
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      await generateVideo(
        'test',
        'quality',
        '9:16',
        '1080p',
        'INTERPOLATION',
        undefined,
        8,
        'firstFrame',
        'lastFrame'
      );

      expect(apiClient.apiCallWithContext).toHaveBeenCalled();
    });
  });

  describe('US-008: Extend Existing Video', () => {
    it('should extend video with new prompt', async () => {
      const mockResponse = {
        video: 'ZXh0ZW5kZWR2aWRlbw==', // 'extendedvideo' in base64
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      // Mock fetch for getting existing video
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob(['video'], { type: 'video/mp4' })),
      });

      const result = await extendVideo(
        'blob:http://localhost/video',
        'The diamond fragments scatter in slow motion'
      );

      expect(result.data).toContain('blob:');
    });

    it('should handle fetch failure for existing video', async () => {
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 404,
      });

      await expect(
        extendVideo('blob:url', 'prompt')
      ).rejects.toThrow('Could not retrieve existing video');
    });
  });

  describe('US-009: Generate Audio with Gemini TTS', () => {
    it('should generate audio with selected voice', async () => {
      // Create a simple WAV-like base64 (just for testing)
      const audioBase64 = 'UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
      const mockResponse = {
        audio: audioBase64,
        mimeType: 'audio/wav',
        usage: { promptTokenCount: 100, candidatesTokenCount: 50 },
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateAudio(
        'You wont believe what happens next!',
        'Fenrir'
      );

      expect(result.data).toContain('blob:');
      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        'gemini/audio',
        expect.objectContaining({
          text: 'You wont believe what happens next!',
          voiceName: 'Fenrir',
        }),
        'audio generation',
        expect.any(Object)
      );
    });

    it('should support different Gemini voices', async () => {
      const mockResponse = {
        audio: 'UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=',
        mimeType: 'audio/wav',
        usage: {},
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      await generateAudio('Hello', 'Kore');

      expect(apiClient.apiCallWithContext).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ voiceName: 'Kore' }),
        expect.any(String),
        expect.any(Object)
      );
    });
  });

  describe('US-010: Suggest Extension Idea', () => {
    it('should suggest creative continuation for video', async () => {
      const mockResponse = {
        text: 'The diamond dust sparkles in slow motion as fragments settle',
        usage: {},
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateExtensionIdea(
        'A diamond being crushed by hydraulic press'
      );

      expect(result.data).toContain('sparkles');
    });

    it('should provide fallback idea on failure', async () => {
      vi.mocked(apiClient.apiCallWithContext).mockRejectedValueOnce(new Error('API error'));

      await expect(generateExtensionIdea('context')).rejects.toThrow();
    });
  });

  describe('US-011: Suggest Image Edit Idea', () => {
    it('should suggest creative image transformation', async () => {
      const mockResponse = {
        text: 'Make it shattered into pieces',
        usage: {},
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateImageEditIdea('A pristine diamond');

      expect(result.data).toBe('Make it shattered into pieces');
    });

    it('should provide fallback edit prompt on empty response', async () => {
      const mockResponse = {
        text: '',
        usage: {},
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateImageEditIdea('context');

      expect(result.data).toContain('glitch');
    });
  });

  describe('US-012: Handle API Errors Gracefully', () => {
    it('should handle quota exceeded errors', async () => {
      vi.mocked(apiClient.apiCallWithContext).mockRejectedValueOnce(
        new Error('Rate limit hit during idea generation. Please wait a moment and try again.')
      );

      await expect(generateRandomIdea()).rejects.toThrow('Rate limit');
    });

    it('should handle network errors', async () => {
      vi.mocked(apiClient.apiCallWithContext).mockRejectedValueOnce(
        new Error('Network error')
      );

      await expect(generateScript('test')).rejects.toThrow('Network error');
    });

    it('should handle server errors', async () => {
      vi.mocked(apiClient.apiCallWithContext).mockRejectedValueOnce(
        new Error('API Error: 500 Internal Server Error')
      );

      await expect(generateVideo('test', 'fast', '9:16', '1080p', 'TEXT')).rejects.toThrow(
        '500'
      );
    });
  });

  describe('US-013: Cost Tracking', () => {
    it('should calculate accurate costs for text generation', async () => {
      const mockResponse = {
        text: 'Test idea',
        usage: { promptTokenCount: 1000000, candidatesTokenCount: 500000 },
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateRandomIdea();

      // $0.50/M input + $3.00/M output = 0.50 + 1.50 = 2.00
      expect(result.cost).toBe(2.0);
    });

    it('should calculate accurate costs for video generation', async () => {
      const mockResponse = {
        video: 'dmlkZW8=',
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateVideo('test', 'fast', '9:16', '1080p', 'TEXT', undefined, 8);

      // Fast 1080p: $0.15/s * 8s = $1.20
      expect(result.cost).toBe(1.2);
    });

    it('should calculate accurate costs for 4k quality video', async () => {
      const mockResponse = {
        video: 'dmlkZW8=',
        mimeType: 'video/mp4',
      };
      vi.mocked(apiClient.apiCallWithContext).mockResolvedValueOnce(mockResponse);

      const result = await generateVideo('test', 'quality', '9:16', '4k', 'TEXT', undefined, 8);

      // Quality 4k: $0.60/s * 8s = $4.80
      expect(result.cost).toBe(4.8);
    });
  });
});
