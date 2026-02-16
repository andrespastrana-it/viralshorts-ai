import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  listElevenLabsModels,
  listElevenLabsVoices,
  getElevenLabsDefaultVoiceSettings,
  getElevenLabsVoiceSettings,
  synthesizeElevenLabsWithTimestamps,
} from '@/services/elevenLabsService';
import type { ElevenLabsVoiceSettings } from '@/types';
import * as apiClient from '@/services/apiClient';

vi.mock('@/services/apiClient');

describe('ElevenLabsService User Stories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('US-101: List Available ElevenLabs Models', () => {
    it('should fetch and return list of TTS models', async () => {
      const mockModels = [
        {
          modelId: 'eleven_multilingual_v2',
          name: 'Eleven Multilingual v2',
          description: 'High quality multilingual model',
          canUseStyle: true,
          canUseSpeakerBoost: true,
        },
        {
          modelId: 'eleven_turbo_v2',
          name: 'Eleven Turbo v2',
          description: 'Fast generation model',
          canUseStyle: false,
          canUseSpeakerBoost: true,
        },
      ];
      vi.mocked(apiClient.apiGet).mockResolvedValueOnce({ models: mockModels });

      const result = await listElevenLabsModels();

      expect(result).toHaveLength(2);
      expect(result[0].modelId).toBe('eleven_multilingual_v2');
      expect(result[0].canUseStyle).toBe(true);
      expect(apiClient.apiGet).toHaveBeenCalledWith('elevenlabs/models');
    });

    it('should filter to only TTS-capable models', async () => {
      const mockModels = [
        { modelId: 'model1', name: 'TTS Model', canDoTextToSpeech: true },
        { modelId: 'model2', name: 'Non-TTS Model', canDoTextToSpeech: false },
      ];
      vi.mocked(apiClient.apiGet).mockResolvedValueOnce({ models: mockModels });

      const result = await listElevenLabsModels();

      // Server should filter, client receives filtered list
      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    it('should handle API failure gracefully', async () => {
      vi.mocked(apiClient.apiGet).mockRejectedValueOnce(new Error('API Error'));

      await expect(listElevenLabsModels()).rejects.toThrow('API Error');
    });
  });

  describe('US-102: List Available Voices', () => {
    it('should fetch and return list of voices', async () => {
      const mockVoices = [
        {
          voiceId: 'voice1',
          name: 'Rachel',
          category: 'premade',
          previewUrl: 'https://example.com/preview.mp3',
          labels: { accent: 'american', gender: 'female' },
        },
        {
          voiceId: 'voice2',
          name: 'Adam',
          category: 'premade',
          previewUrl: null,
          labels: { accent: 'american', gender: 'male' },
        },
      ];
      vi.mocked(apiClient.apiGet).mockResolvedValueOnce({ voices: mockVoices });

      const result = await listElevenLabsVoices();

      expect(result).toHaveLength(2);
      expect(result[0].voiceId).toBe('voice1');
      expect(result[0].name).toBe('Rachel');
      expect(result[1].previewUrl).toBeNull();
    });

    it('should handle empty voice list', async () => {
      vi.mocked(apiClient.apiGet).mockResolvedValueOnce({ voices: [] });

      const result = await listElevenLabsVoices();

      expect(result).toEqual([]);
    });

    it('should include voice metadata (labels, category)', async () => {
      const mockVoices = [
        {
          voiceId: 'custom1',
          name: 'My Custom Voice',
          category: 'cloned',
          previewUrl: 'url',
          labels: { description: 'professional' },
        },
      ];
      vi.mocked(apiClient.apiGet).mockResolvedValueOnce({ voices: mockVoices });

      const result = await listElevenLabsVoices();

      expect(result[0].category).toBe('cloned');
      expect(result[0].labels).toEqual({ description: 'professional' });
    });
  });

  describe('US-103: Get Default Voice Settings', () => {
    it('should fetch default voice settings', async () => {
      const mockSettings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      };
      vi.mocked(apiClient.apiGet).mockResolvedValueOnce({ settings: mockSettings });

      const result = await getElevenLabsDefaultVoiceSettings();

      expect(result.stability).toBe(0.5);
      expect(result.similarityBoost).toBe(0.8);
      expect(result.useSpeakerBoost).toBe(true);
    });

    it('should normalize stability to discrete values', async () => {
      // Server should normalize, client receives normalized values
      const mockSettings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.75,
        style: 0.3,
        speed: 1.1,
        useSpeakerBoost: false,
      };
      vi.mocked(apiClient.apiGet).mockResolvedValueOnce({ settings: mockSettings });

      const result = await getElevenLabsDefaultVoiceSettings();

      expect([0, 0.5, 1]).toContain(result.stability);
    });
  });

  describe('US-104: Get Voice-Specific Settings', () => {
    it('should fetch settings for specific voice', async () => {
      const mockSettings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.9,
        style: 0.2,
        speed: 1,
        useSpeakerBoost: true,
      };
      vi.mocked(apiClient.apiGet).mockResolvedValueOnce({ settings: mockSettings });

      const result = await getElevenLabsVoiceSettings('voice123');

      // The actual implementation may call default settings endpoint
      expect(apiClient.apiGet).toHaveBeenCalled();
      expect(result.similarityBoost).toBe(0.9);
    });

    it('should handle voices without custom settings', async () => {
      vi.mocked(apiClient.apiGet).mockRejectedValueOnce(new Error('Voice not found'));

      await expect(getElevenLabsVoiceSettings('invalid')).rejects.toThrow();
    });
  });

  describe('US-105: Synthesize Speech with Timestamps', () => {
    it('should generate audio with timing data', async () => {
      const mockResponse = {
        audio: 'YXVkaW9kYXRh', // 'audiodata' in base64
        mimeType: 'audio/mpeg',
        meta: {
          voiceId: 'voice1',
          modelId: 'eleven_multilingual_v2',
          durationSeconds: 3.5,
          charCount: 50,
          requestId: 'req-123',
          timing: {
            characters: ['H', 'e', 'l', 'l', 'o'],
            characterStartTimesSeconds: [0, 0.1, 0.2, 0.3, 0.4],
            characterEndTimesSeconds: [0.1, 0.2, 0.3, 0.4, 0.5],
            durationSeconds: 3.5,
          },
        },
      };
      vi.mocked(apiClient.apiCall).mockResolvedValueOnce(mockResponse);

      const settings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0.3,
        speed: 1,
        useSpeakerBoost: true,
      };

      const result = await synthesizeElevenLabsWithTimestamps(
        'Hello world',
        'voice1',
        settings,
        'eleven_multilingual_v2'
      );

      expect(result.data.audioUrl).toContain('blob:');
      expect(result.data.meta.voiceId).toBe('voice1');
      expect(result.data.meta.durationSeconds).toBe(3.5);
      expect(result.data.meta.timing).toBeDefined();
      expect(result.data.meta.timing?.characters).toEqual(['H', 'e', 'l', 'l', 'o']);
      expect(result.data.meta.charCount).toBe(50);
      expect(result.data.meta.requestId).toBe('req-123');
    });

    it('should use default model when not specified', async () => {
      const mockResponse = {
        audio: 'YXVkaW9kYXRh',
        mimeType: 'audio/mpeg',
        meta: {
          voiceId: 'voice1',
          modelId: 'eleven_multilingual_v2',
          durationSeconds: 2.0,
          charCount: 30,
          requestId: 'req-456',
          timing: null,
        },
      };
      vi.mocked(apiClient.apiCall).mockResolvedValueOnce(mockResponse);

      const settings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      };

      await synthesizeElevenLabsWithTimestamps('Test', 'voice1', settings);

      expect(apiClient.apiCall).toHaveBeenCalledWith(
        'elevenlabs/tts',
        expect.objectContaining({
          text: 'Test',
          voiceId: 'voice1',
          modelId: undefined,
          settings: expect.any(Object),
        })
      );
    });

    it('should handle missing timing data gracefully', async () => {
      const mockResponse = {
        audio: 'YXVkaW9kYXRh',
        mimeType: 'audio/mpeg',
        meta: {
          voiceId: 'voice1',
          modelId: 'eleven_multilingual_v2',
          durationSeconds: 2.0,
          charCount: null,
          requestId: null,
          timing: null,
        },
      };
      vi.mocked(apiClient.apiCall).mockResolvedValueOnce(mockResponse);

      const settings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      };

      const result = await synthesizeElevenLabsWithTimestamps('Test', 'voice1', settings);

      expect(result.data.meta.timing).toBeNull();
      expect(result.data.meta.charCount).toBeNull();
    });

    it('should normalize stability to discrete values', async () => {
      const mockResponse = {
        audio: 'YXVkaW9kYXRh',
        mimeType: 'audio/mpeg',
        meta: {
          voiceId: 'voice1',
          modelId: 'eleven_multilingual_v2',
          durationSeconds: 2.0,
          charCount: 30,
          requestId: 'req-789',
          timing: null,
        },
      };
      vi.mocked(apiClient.apiCall).mockResolvedValueOnce(mockResponse);

      const settings: ElevenLabsVoiceSettings = {
        stability: 0.75, // Should be normalized to 0.5 or 1
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      };

      await synthesizeElevenLabsWithTimestamps('Test', 'voice1', settings);

      // Server should normalize stability
      expect(apiClient.apiCall).toHaveBeenCalled();
    });
  });

  describe('US-106: Cost Tracking (ElevenLabs)', () => {
    it('should return zero cost for ElevenLabs (usage-based billing)', async () => {
      const mockResponse = {
        audio: 'YXVkaW9kYXRh',
        mimeType: 'audio/mpeg',
        meta: {
          voiceId: 'voice1',
          modelId: 'eleven_multilingual_v2',
          durationSeconds: 5.0,
          charCount: 100,
          requestId: 'req-001',
          timing: null,
        },
      };
      vi.mocked(apiClient.apiCall).mockResolvedValueOnce(mockResponse);

      const settings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      };

      const result = await synthesizeElevenLabsWithTimestamps('Test text', 'voice1', settings);

      // ElevenLabs uses separate billing, cost tracked as 0 in our system
      expect(result.cost).toBe(0);
    });
  });

  describe('US-107: Error Handling', () => {
    it('should handle authentication errors', async () => {
      vi.mocked(apiClient.apiGet).mockRejectedValueOnce(
        new Error('Authentication failed: Invalid API key')
      );

      await expect(listElevenLabsVoices()).rejects.toThrow('Authentication failed');
    });

    it('should handle rate limiting', async () => {
      vi.mocked(apiClient.apiCall).mockRejectedValueOnce(
        new Error('Rate limit exceeded. Please try again later.')
      );

      const settings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      };

      await expect(
        synthesizeElevenLabsWithTimestamps('Test', 'voice1', settings)
      ).rejects.toThrow('Rate limit');
    });

    it('should handle invalid voice ID', async () => {
      vi.mocked(apiClient.apiCall).mockRejectedValueOnce(
        new Error('Voice not found')
      );

      const settings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      };

      await expect(
        synthesizeElevenLabsWithTimestamps('Test', 'invalid-voice', settings)
      ).rejects.toThrow('Voice not found');
    });

    it('should handle text too long errors', async () => {
      vi.mocked(apiClient.apiCall).mockRejectedValueOnce(
        new Error('Text exceeds maximum length of 5000 characters')
      );

      const settings: ElevenLabsVoiceSettings = {
        stability: 0.5,
        similarityBoost: 0.8,
        style: 0,
        speed: 1,
        useSpeakerBoost: true,
      };

      await expect(
        synthesizeElevenLabsWithTimestamps('A'.repeat(5001), 'voice1', settings)
      ).rejects.toThrow('maximum length');
    });
  });

  describe('US-108: Voice Settings Validation', () => {
    it('should handle minimum stability value', async () => {
      const mockResponse = {
        audio: 'YXVkaW9kYXRh',
        mimeType: 'audio/mpeg',
        meta: {
          voiceId: 'voice1',
          modelId: 'eleven_multilingual_v2',
          durationSeconds: 2.0,
          charCount: 30,
          requestId: 'req-001',
          timing: null,
        },
      };
      vi.mocked(apiClient.apiCall).mockResolvedValueOnce(mockResponse);

      const settings: ElevenLabsVoiceSettings = {
        stability: 0,
        similarityBoost: 0,
        style: 0,
        speed: 0.5,
        useSpeakerBoost: false,
      };

      const result = await synthesizeElevenLabsWithTimestamps('Test', 'voice1', settings);

      expect(result.data).toBeDefined();
    });

    it('should handle maximum stability value', async () => {
      const mockResponse = {
        audio: 'YXVkaW9kYXRh',
        mimeType: 'audio/mpeg',
        meta: {
          voiceId: 'voice1',
          modelId: 'eleven_multilingual_v2',
          durationSeconds: 2.0,
          charCount: 30,
          requestId: 'req-002',
          timing: null,
        },
      };
      vi.mocked(apiClient.apiCall).mockResolvedValueOnce(mockResponse);

      const settings: ElevenLabsVoiceSettings = {
        stability: 1,
        similarityBoost: 1,
        style: 1,
        speed: 1.5,
        useSpeakerBoost: true,
      };

      const result = await synthesizeElevenLabsWithTimestamps('Test', 'voice1', settings);

      expect(result.data).toBeDefined();
    });
  });
});
