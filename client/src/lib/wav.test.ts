import { describe, expect, it } from 'vitest';
import { TARGET_SAMPLE_RATE, downmixToMono, encodePcm16Wav, resampleTo16k } from './wav';

function ascii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += String.fromCharCode(view.getUint8(offset + i));
  return out;
}

describe('encodePcm16Wav', () => {
  it('writes a 44-byte RIFF/WAVE header for mono 16-bit PCM', async () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const blob = encodePcm16Wav(samples);
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(44 + samples.length * 2);

    const view = new DataView(await blob.arrayBuffer());
    expect(ascii(view, 0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + samples.length * 2);
    expect(ascii(view, 8, 4)).toBe('WAVE');
    expect(ascii(view, 12, 4)).toBe('fmt ');
    expect(view.getUint32(16, true)).toBe(16);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(TARGET_SAMPLE_RATE);
    expect(view.getUint32(28, true)).toBe(TARGET_SAMPLE_RATE * 2); // byte rate
    expect(view.getUint16(32, true)).toBe(2); // block align
    expect(view.getUint16(34, true)).toBe(16); // bits per sample
    expect(ascii(view, 36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(samples.length * 2);

    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(16384); // 0.5 * 32767, rounded
    expect(view.getInt16(48, true)).toBe(-16384); // -0.5 * 32768
    expect(view.getInt16(50, true)).toBe(32767); // clamped to +1
    expect(view.getInt16(52, true)).toBe(-32768); // clamped to -1
  });

  it('accepts a custom sample rate and clamps values outside -1..1', async () => {
    const blob = encodePcm16Wav(new Float32Array([2, -2]), 8000);
    const view = new DataView(await blob.arrayBuffer());
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint32(28, true)).toBe(16000);
    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32768);
  });

  it('encodes an empty sample array as a valid 44-byte header', async () => {
    const blob = encodePcm16Wav(new Float32Array([]));
    expect(blob.size).toBe(44);
    const view = new DataView(await blob.arrayBuffer());
    expect(view.getUint32(40, true)).toBe(0);
  });
});

describe('downmixToMono', () => {
  function fakeBuffer(channels: number[][]): AudioBuffer {
    return {
      length: channels[0]?.length ?? 0,
      numberOfChannels: channels.length,
      getChannelData: (index: number) => new Float32Array(channels[index]),
    } as unknown as AudioBuffer;
  }

  it('averages stereo channels', () => {
    const mono = downmixToMono(fakeBuffer([[1, 0], [0, 1]]));
    expect(Array.from(mono)).toEqual([0.5, 0.5]);
  });

  it('keeps mono audio unchanged', () => {
    const mono = downmixToMono(fakeBuffer([[0.25, -0.5]]));
    expect(Array.from(mono)).toEqual([0.25, -0.5]);
  });

  it('returns silence for a buffer with no channels', () => {
    const mono = downmixToMono(fakeBuffer([]));
    expect(mono.length).toBe(0);
  });
});

describe('resampleTo16k', () => {
  it('returns the same samples when already at 16 kHz', async () => {
    const mono = new Float32Array([0.1, 0.2, 0.3]);
    const out = await resampleTo16k(mono, 16000);
    expect(out).toBe(mono);
  });
});
