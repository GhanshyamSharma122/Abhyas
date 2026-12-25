export const TARGET_SAMPLE_RATE = 16000;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/** Encode mono float samples (-1..1) as a 16-bit PCM WAV file. */
export function encodePcm16Wav(samples: Float32Array, sampleRate: number = TARGET_SAMPLE_RATE): Blob {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true); // byte rate
  view.setUint16(32, bytesPerSample, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const raw = samples[i];
    const clamped = Math.max(-1, Math.min(1, raw));
    const value = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(offset, value, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/** Mix all channels down to one mono track. */
export function downmixToMono(buffer: AudioBuffer): Float32Array {
  const length = buffer.length;
  const mono = new Float32Array(length);
  const channels = buffer.numberOfChannels;
  if (channels === 0) return mono;
  for (let c = 0; c < channels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i += 1) mono[i] += data[i];
  }
  if (channels > 1) {
    for (let i = 0; i < length; i += 1) mono[i] /= channels;
  }
  return mono;
}

/** Resample mono audio to 16 kHz with an OfflineAudioContext. */
export async function resampleTo16k(mono: Float32Array, sampleRate: number): Promise<Float32Array> {
  if (sampleRate === TARGET_SAMPLE_RATE) return mono;
  const length = Math.max(1, Math.ceil((mono.length * TARGET_SAMPLE_RATE) / sampleRate));
  const ctx = new OfflineAudioContext(1, length, TARGET_SAMPLE_RATE);
  const source = ctx.createBuffer(1, Math.max(1, mono.length), sampleRate);
  source.copyToChannel(mono, 0);
  const node = ctx.createBufferSource();
  node.buffer = source;
  node.connect(ctx.destination);
  node.start();
  const rendered = await ctx.startRendering();
  return rendered.getChannelData(0);
}

type AudioContextCtor = typeof AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as typeof window & { webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Decode any browser recording, mix to mono, resample to 16 kHz and return a
 * 16-bit PCM WAV blob for POST /transcriptions.
 */
export async function blobToWav16k(blob: Blob, sampleRate: number = TARGET_SAMPLE_RATE): Promise<Blob> {
  const Ctor = audioContextCtor();
  if (!Ctor) throw new Error('Audio decoding is not supported in this browser.');
  const arrayBuffer = await blob.arrayBuffer();
  const ctx = new Ctor();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer);
  } finally {
    try {
      await ctx.close();
    } catch {
      // ignore close errors
    }
  }
  const mono = downmixToMono(decoded);
  const resampled = await resampleTo16k(mono, decoded.sampleRate);
  return encodePcm16Wav(resampled, sampleRate);
}
