import { useCallback, useEffect, useRef, useState } from 'react';
import { transcribe } from '../api/media';
import { en } from '../i18n/en';
import { blobToWav16k } from '../lib/wav';
import type { Language } from '../types';
import { stopAudio } from './useAudio';

const SEGMENT_MS = 25_000;
const MAX_SECONDS = 300;

export type UseRecorderOptions = {
  language: Language;
  onTranscript: (text: string) => void;
};

export type RecorderController = {
  /** False when the browser cannot record (the Speak button is hidden). */
  supported: boolean;
  recording: boolean;
  /** Seconds recorded so far in the current recording (0..300). */
  elapsed: number;
  /** True while recorded segments are waiting to be transcribed. */
  uploading: boolean;
  /** True when at least one segment failed and is kept for Retry. */
  pendingRetry: boolean;
  /** Message for a failed start (for example denied microphone permission). */
  error: string | null;
  start: () => void;
  stop: () => void;
  retry: () => void;
};

function detectSupport(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const w = window as typeof window & { webkitAudioContext?: typeof AudioContext };
  const hasAudioContext =
    typeof window.AudioContext !== 'undefined' || typeof w.webkitAudioContext !== 'undefined';
  const mediaDevices = navigator.mediaDevices as MediaDevices | undefined;
  return Boolean(
    mediaDevices &&
      typeof mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined' &&
      hasAudioContext,
  );
}

function startErrorMessage(err: unknown): string {
  const name = typeof err === 'object' && err !== null ? String((err as { name?: unknown }).name ?? '') : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return en.voice.permissionDenied;
  }
  return en.voice.startFailed;
}

/**
 * Voice input recorder (plan §20): records in 25 s standalone segments, converts
 * each to 16 kHz mono WAV, uploads them in order and appends transcripts.
 */
export function useRecorder({ language, onTranscript }: UseRecorderOptions): RecorderController {
  const [supported] = useState(detectSupport);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [pendingRetry, setPendingRetry] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  // Bumped on unmount so late async work from an earlier mount is ignored.
  const lifeRef = useRef(0);
  // Bumped on stop/unmount so a late getUserMedia permission result is dropped.
  const attemptRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingRef = useRef(false);
  const queueRef = useRef<Blob[]>([]);
  const processingRef = useRef(false);
  const rotateTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const languageRef = useRef(language);
  const onTranscriptRef = useRef(onTranscript);
  const beginSegmentRef = useRef<() => void>(() => {});

  useEffect(() => {
    languageRef.current = language;
    onTranscriptRef.current = onTranscript;
  });

  const clearTimers = useCallback(() => {
    if (rotateTimerRef.current !== null) {
      window.clearInterval(rotateTimerRef.current);
      rotateTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
  }, []);

  // Upload queued segments strictly in order. The head stays in the queue while
  // in flight or failed, so a failed segment is kept for Retry.
  const runUploads = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    let failed = false;
    try {
      while (queueRef.current.length > 0) {
        const life = lifeRef.current;
        const blob = queueRef.current[0];
        let text: string;
        try {
          const wav = await blobToWav16k(blob);
          if (lifeRef.current !== life) return;
          const result = await transcribe(wav, languageRef.current);
          if (lifeRef.current !== life) return;
          text = result.text;
        } catch {
          if (lifeRef.current !== life) return;
          failed = true;
          if (mountedRef.current) setPendingRetry(true);
          return;
        }
        queueRef.current.shift();
        if (lifeRef.current !== life) return;
        if (mountedRef.current) {
          setUploadingCount(queueRef.current.length);
          setPendingRetry(false);
        }
        const cleaned = text.trim();
        if (cleaned) onTranscriptRef.current(cleaned);
      }
    } finally {
      processingRef.current = false;
      // Segments may have been queued while this loop was unwinding.
      if (!failed && queueRef.current.length > 0) void runUploads();
    }
  }, []);

  const beginSegment = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') return;
    const life = lifeRef.current;
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream);
    } catch {
      if (mountedRef.current && lifeRef.current === life) setError(en.voice.startFailed);
      return;
    }
    const chunks: Blob[] = [];

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };

    recorder.onstop = () => {
      if (lifeRef.current !== life) return;
      if (chunks.length > 0) {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          queueRef.current.push(blob);
          if (mountedRef.current) setUploadingCount(queueRef.current.length);
          void runUploads();
        }
      }
      // Rotation: the old recorder stopped while still recording, so start the next segment.
      if (recordingRef.current && recorderRef.current === recorder) {
        beginSegmentRef.current();
      }
    };

    recorder.onerror = () => {
      if (lifeRef.current !== life) return;
      recordingRef.current = false;
      recorderRef.current = null;
      clearTimers();
      stream.getTracks().forEach((track) => track.stop());
      if (streamRef.current === stream) streamRef.current = null;
      if (mountedRef.current) {
        setRecording(false);
        setError(en.voice.startFailed);
      }
    };

    recorderRef.current = recorder;
    try {
      recorder.start();
    } catch {
      recorderRef.current = null;
      if (mountedRef.current && lifeRef.current === life) setError(en.voice.startFailed);
    }
  }, [clearTimers, runUploads]);

  useEffect(() => {
    beginSegmentRef.current = beginSegment;
  }, [beginSegment]);

  const stop = useCallback(() => {
    if (!recordingRef.current) return;
    recordingRef.current = false;
    attemptRef.current += 1;
    setRecording(false);
    clearTimers();
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // ignore recorder errors while stopping
      }
    }
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) stream.getTracks().forEach((track) => track.stop());
  }, [clearTimers]);

  const startAsync = useCallback(async () => {
    if (!supported || recordingRef.current) return;
    stopAudio();
    const attempt = (attemptRef.current += 1);
    setError(null);
    setElapsed(0);

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      if (attemptRef.current !== attempt || !mountedRef.current) return;
      setError(startErrorMessage(err));
      return;
    }
    if (attemptRef.current !== attempt || !mountedRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    streamRef.current = stream;
    startedAtRef.current = Date.now();
    recordingRef.current = true;
    setRecording(true);
    setElapsed(0);
    beginSegment();

    // Every 25 s stop the current recorder; onstop starts a fresh standalone one.
    rotateTimerRef.current = window.setInterval(() => {
      if (!recordingRef.current) return;
      const recorder = recorderRef.current;
      if (recorder && recorder.state === 'recording') {
        try {
          recorder.stop();
        } catch {
          // ignore; the tick timer still stops at 5 minutes
        }
      } else {
        beginSegmentRef.current();
      }
    }, SEGMENT_MS);

    // Timer and 5-minute cap.
    tickTimerRef.current = window.setInterval(() => {
      if (!recordingRef.current) return;
      const seconds = Math.min(MAX_SECONDS, Math.floor((Date.now() - startedAtRef.current) / 1000));
      setElapsed(seconds);
      if (seconds >= MAX_SECONDS) stop();
    }, 1000);
  }, [supported, beginSegment, stop]);

  const start = useCallback(() => {
    void startAsync();
  }, [startAsync]);

  const retry = useCallback(() => {
    if (queueRef.current.length === 0) return;
    setPendingRetry(false);
    void runUploads();
  }, [runUploads]);

  // Unmount cleanup: stop microphone, timers and uploads from this mount.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      lifeRef.current += 1;
      attemptRef.current += 1;
      recordingRef.current = false;
      clearTimers();
      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      const stream = streamRef.current;
      streamRef.current = null;
      if (stream) stream.getTracks().forEach((track) => track.stop());
      queueRef.current = [];
    };
  }, [clearTimers]);

  return {
    supported,
    recording,
    elapsed,
    uploading: uploadingCount > 0,
    pendingRetry,
    error,
    start,
    stop,
    retry,
  };
}
