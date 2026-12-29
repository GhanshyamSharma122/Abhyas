import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { fetchSpeech } from '../api/media';
import { toast } from '../components/ui/Toast';
import { en } from '../i18n/en';
import type { Language } from '../types';

export type AudioState = 'idle' | 'loading' | 'playing' | 'ready';

// One module-level player for the whole app: only one sound plays at a time.
type AudioSnapshot = {
  state: AudioState;
  owner: string | null;
};

type Listener = () => void;
const listeners = new Set<Listener>();
const IDLE_SNAPSHOT: AudioSnapshot = { state: 'idle', owner: null };
let currentSnapshot: AudioSnapshot = IDLE_SNAPSHOT;
let requestId = 0;
let abortController: AbortController | null = null;
let currentAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;

function setState(next: AudioState, owner: string | null = currentSnapshot.owner): void {
  const nextOwner = next === 'idle' ? null : owner;
  if (currentSnapshot.state === next && currentSnapshot.owner === nextOwner) return;
  currentSnapshot = next === 'idle' ? IDLE_SNAPSHOT : { state: next, owner: nextOwner };
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): AudioSnapshot {
  return currentSnapshot;
}

function errorName(err: unknown): string {
  return typeof err === 'object' && err !== null ? String((err as { name?: unknown }).name ?? '') : '';
}

function releaseAudio(): void {
  if (abortController) {
    abortController.abort();
    abortController = null;
  }
  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    try {
      currentAudio.pause();
    } catch {
      // ignore pause errors on detached audio elements
    }
    currentAudio = null;
  }
  if (currentUrl) {
    URL.revokeObjectURL(currentUrl);
    currentUrl = null;
  }
}

/** Stop whatever is loading or playing in the app and return to idle. */
export function stopAudio(): void {
  requestId += 1;
  releaseAudio();
  setState('idle', null);
}

function activeRequestId(): number {
  return requestId;
}

function playAudio(text: string, language: Language, owner: string): number {
  requestId += 1;
  releaseAudio();
  const myId = requestId;
  setState('loading', owner);
  const controller = new AbortController();
  abortController = controller;

  const fail = () => {
    if (myId !== requestId) return;
    stopAudio();
    toast(en.toast.couldNotPlayAudio);
  };

  void (async () => {
    let blob: Blob;
    try {
      blob = await fetchSpeech({ text, language }, controller.signal);
    } catch (err) {
      if (myId !== requestId) return;
      if (errorName(err) === 'AbortError') return;
      fail();
      return;
    }
    if (myId !== requestId) return;
    abortController = null;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentUrl = url;
    currentAudio = audio;
    audio.onended = () => {
      if (myId === requestId) stopAudio();
    };
    audio.onerror = () => {
      fail();
    };
    try {
      await audio.play();
    } catch (err) {
      if (myId !== requestId) return;
      if (errorName(err) === 'NotAllowedError') {
        // The browser blocked play() after the network wait. Keep the blob so
        // the next tap can play it (state "ready").
        setState('ready', owner);
        return;
      }
      fail();
      return;
    }
    if (myId !== requestId) return;
    setState('playing', owner);
  })();

  return myId;
}

function replayAudio(owner: string): boolean {
  if (currentSnapshot.state !== 'ready' || currentSnapshot.owner !== owner || !currentAudio) {
    return false;
  }
  const myId = requestId;
  const audio = currentAudio;
  setState('loading', owner);
  audio.play().then(
    () => {
      if (myId !== requestId) return;
      setState('playing', owner);
    },
    (err: unknown) => {
      if (myId !== requestId) return;
      if (errorName(err) === 'NotAllowedError') {
        setState('ready', owner);
        return;
      }
      stopAudio();
      toast(en.toast.couldNotPlayAudio);
    },
  );
  return true;
}

export type UseAudioResult = {
  state: AudioState;
  play: (text: string, language: Language) => void;
  replay: () => void;
  stop: () => void;
};

export function useAudio(): UseAudioResult {
  const owner = useId();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const ownedRef = useRef<number | null>(null);
  const state: AudioState = snapshot.owner === owner ? snapshot.state : 'idle';

  useEffect(
    () => () => {
      // Stop only the sound this component started; another component may own the current one.
      if (ownedRef.current !== null && ownedRef.current === activeRequestId()) {
        stopAudio();
      }
      ownedRef.current = null;
    },
    [],
  );

  const play = useCallback(
    (text: string, language: Language) => {
      ownedRef.current = playAudio(text, language, owner);
    },
    [owner],
  );

  const replay = useCallback(() => {
    if (replayAudio(owner)) ownedRef.current = activeRequestId();
  }, [owner]);

  const stop = useCallback(() => {
    if (ownedRef.current !== null && ownedRef.current === activeRequestId()) {
      ownedRef.current = null;
      stopAudio();
    }
  }, []);

  return { state, play, replay, stop };
}
