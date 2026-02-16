import { describe, it, expect } from 'vitest';
import {
  calculateTextCost,
  calculateImageCost,
  calculateVideoCost,
  calculateAudioCost,
} from '@/services/pricing';

describe('pricing', () => {
  describe('calculateTextCost', () => {
    it('should calculate Gemini 3 Flash text cost', () => {
      // $0.50/M input, $3.00/M output
      const cost = calculateTextCost('gemini-3-flash-preview', 1000000, 1000000);
      expect(cost).toBe(3.5); // 0.50 + 3.00
    });

    it('should handle partial tokens', () => {
      const cost = calculateTextCost('gemini-3-flash-preview', 500000, 500000);
      expect(cost).toBe(1.75); // 0.25 + 1.50
    });
  });

  describe('calculateImageCost', () => {
    it('should calculate image cost at flat rate', () => {
      // $0.039 per image
      const cost = calculateImageCost(1);
      expect(cost).toBeCloseTo(0.039, 3);
    });

    it('should calculate multiple images', () => {
      const cost = calculateImageCost(3);
      expect(cost).toBeCloseTo(0.117, 3);
    });
  });

  describe('calculateVideoCost', () => {
    it('should calculate Veo 3.1 Fast HD cost', () => {
      // $0.15/s for HD Fast
      const cost = calculateVideoCost('fast', '1080p', 8);
      expect(cost).toBe(1.2); // 8 * 0.15
    });

    it('should calculate Veo 3.1 Quality 4K cost', () => {
      // $0.60/s for 4K Quality
      const cost = calculateVideoCost('quality', '4k', 8);
      expect(cost).toBe(4.8); // 8 * 0.60
    });
  });

  describe('calculateAudioCost', () => {
    it('should calculate Gemini TTS cost', () => {
      // $0.50/M input, $10.00/M output
      const cost = calculateAudioCost(1000000, 1000000);
      expect(cost).toBe(10.5); // 0.50 + 10.00
    });
  });
});
