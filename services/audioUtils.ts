/**
 * Converts a Float32Array of PCM audio data to a WAV file Blob.
 * 
 * @param buffer The Float32Array containing the PCM data.
 * @param sampleRate The sample rate of the audio (default 24000 for Gemini TTS).
 * @returns A Blob containing the WAV file.
 */
export function pcmToWav(buffer: Float32Array, sampleRate: number = 24000): Blob {
  const numChannels = 1;
  const bitDepth = 16;

  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;

  const bufferLength = buffer.length;
  const byteRate = sampleRate * blockAlign;
  const dataSize = bufferLength * blockAlign;

  const headerSize = 44;
  const totalSize = headerSize + dataSize;

  const arrayBuffer = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuffer);

  // RIFF identifier
  writeString(view, 0, 'RIFF');
  // file length
  view.setUint32(4, 36 + dataSize, true);
  // RIFF type
  writeString(view, 8, 'WAVE');
  // format chunk identifier
  writeString(view, 12, 'fmt ');
  // format chunk length
  view.setUint32(16, 16, true);
  // sample format (raw)
  view.setUint16(20, 1, true);
  // channel count
  view.setUint16(22, numChannels, true);
  // sample rate
  view.setUint32(24, sampleRate, true);
  // byte rate (sample rate * block align)
  view.setUint32(28, byteRate, true);
  // block align (channel count * bytes per sample)
  view.setUint16(32, blockAlign, true);
  // bits per sample
  view.setUint16(34, bitDepth, true);
  // data chunk identifier
  writeString(view, 36, 'data');
  // data chunk length
  view.setUint32(40, dataSize, true);

  // write the PCM samples
  let offset = 44;
  for (let i = 0; i < bufferLength; i++) {
    const s = Math.max(-1, Math.min(1, buffer[i])); // clamp
    // scale to 16-bit integer range
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    offset += 2;
  }

  return new Blob([view], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

/**
 * Decodes base64 string to Float32Array (simplified for this use case if needed, 
 * but Gemini library often gives us raw base64).
 */
export function base64ToFloat32Array(base64: string): Float32Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  // Gemini returns 16-bit PCM in base64. We need to convert it to Float32 for processing/playing if we want to use AudioContext,
  // or just keep it as PCM for WAV conversion.
  // The pcmToWav above takes Float32, so let's normalize.
  
  // Actually, Gemini TTS returns raw bytes which are likely Int16 or Float32 depending on config,
  // but usually it's easier to treat raw bytes.
  // Let's assume standard Gemini output: 
  
  // Standard decode:
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
  }
  
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  
  for(let i=0; i<int16.length; i++) {
      float32[i] = int16[i] / 32768.0;
  }
  return float32;
}