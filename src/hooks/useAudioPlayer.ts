import { useCallback, useEffect, useRef, useState } from 'react';
import { syncPreferencesToCloud } from '../cloud/cloudSync';
import {
  DEFAULT_PREFERENCES,
  getAudioBlob,
  getPreferences,
  savePreferences,
} from '../storage/db';
import type {
  PlaybackRate,
  PlaybackStatus,
  RepeatMode,
  SleepTimerMode,
  TrackRecord,
  UserPreferences,
} from '../types/music';
import { computeNextTrackIndex, reorderList } from '../utils/libraryUtils';

interface UseAudioPlayerOptions {
  tracks: TrackRecord[];
  uid: string | null;
  onTrackPlayed?: (track: TrackRecord) => void;
}

export function useAudioPlayer({ tracks, uid, onTrackPlayed }: UseAudioPlayerOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const activeTrackIdRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const prefsSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [currentTrack, setCurrentTrack] = useState<TrackRecord | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(DEFAULT_PREFERENCES.volume);
  const [isMuted, setIsMuted] = useState(DEFAULT_PREFERENCES.isMuted);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(DEFAULT_PREFERENCES.repeatMode);
  const [isShuffled, setIsShuffled] = useState(DEFAULT_PREFERENCES.isShuffled);
  const [playbackRate, setPlaybackRateState] = useState<PlaybackRate>(
    DEFAULT_PREFERENCES.playbackRate
  );
  const [visualizerEnabled, setVisualizerEnabled] = useState(
    DEFAULT_PREFERENCES.visualizerEnabled
  );
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>('off');
  const [sleepRemainingSeconds, setSleepRemainingSeconds] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;

  const queueIdsRef = useRef(queueIds);
  queueIdsRef.current = queueIds;

  const queueIndexRef = useRef(queueIndex);
  queueIndexRef.current = queueIndex;

  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;

  const isShuffledRef = useRef(isShuffled);
  isShuffledRef.current = isShuffled;

  const sleepTimerModeRef = useRef(sleepTimerMode);
  sleepTimerModeRef.current = sleepTimerMode;

  const onTrackPlayedRef = useRef(onTrackPlayed);
  onTrackPlayedRef.current = onTrackPlayed;

  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;

  // Keep active track metadata synchronized if edited while playing
  useEffect(() => {
    if (!currentTrack) return;
    const latest = tracks.find((t) => t.id === currentTrack.id);
    if (latest && latest !== currentTrack) {
      setCurrentTrack(latest);
    }
  }, [tracks, currentTrack]);

  const persistPreferences = useCallback(
    (patch: Partial<Omit<UserPreferences, 'id'>>) => {
      void savePreferences(patch)
        .then((nextPrefs) => {
          if (uid) {
            if (prefsSyncTimerRef.current) clearTimeout(prefsSyncTimerRef.current);
            prefsSyncTimerRef.current = setTimeout(() => {
              void syncPreferencesToCloud(uid, nextPrefs).catch(() => {});
            }, 800);
          }
        })
        .catch(() => {});
    },
    [uid]
  );

  const applyCloudPreferences = useCallback((cloudPrefs: Partial<UserPreferences>) => {
    const audio = audioRef.current;
    if (typeof cloudPrefs.volume === 'number') {
      setVolumeState(cloudPrefs.volume);
      if (audio) audio.volume = cloudPrefs.volume;
    }
    if (typeof cloudPrefs.isMuted === 'boolean') {
      setIsMuted(cloudPrefs.isMuted);
      if (audio) audio.muted = cloudPrefs.isMuted;
    }
    if (cloudPrefs.repeatMode) setRepeatMode(cloudPrefs.repeatMode);
    if (typeof cloudPrefs.isShuffled === 'boolean') setIsShuffled(cloudPrefs.isShuffled);
    if (typeof cloudPrefs.playbackRate === 'number') {
      const rate = cloudPrefs.playbackRate as PlaybackRate;
      setPlaybackRateState(rate);
      if (audio) audio.playbackRate = rate;
    }
    if (typeof cloudPrefs.visualizerEnabled === 'boolean') {
      setVisualizerEnabled(cloudPrefs.visualizerEnabled);
    }
  }, []);

  const ensureAnalyser = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || typeof window === 'undefined') return;
    try {
      if (!audioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.82;
        const source = ctx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        sourceNodeRef.current = source;
      } else if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
    } catch {
      // Ignore Web Audio restrictions in headless environments
    }
  }, []);

  const revokeActiveUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const loadAndPlayTrack = useCallback(
    async (track: TrackRecord) => {
      const audio = audioRef.current;
      if (!audio) return;

      if (track.cloudOnly) {
        setStatus('error');
        setCurrentTrack(track);
        activeTrackIdRef.current = track.id;
        setErrorMessage(
          'This synced track has no audio file on this device yet. Use "Link File" on the track row to attach it.'
        );
        return;
      }

      if (activeTrackIdRef.current === track.id && audio.src) {
        if (audio.paused) {
          ensureAnalyser();
          try {
            await audio.play();
          } catch {
            setStatus('error');
            setErrorMessage('Browser blocked audio playback.');
          }
        } else {
          audio.pause();
        }
        return;
      }

      setStatus('loading');
      setErrorMessage(null);
      setCurrentTrack(track);
      activeTrackIdRef.current = track.id;
      setCurrentTime(0);
      setDuration(track.duration);

      try {
        const blob = await getAudioBlob(track.id);
        if (activeTrackIdRef.current !== track.id) return;

        if (!blob) {
          setStatus('error');
          setErrorMessage('Audio file missing from local storage.');
          return;
        }

        audio.pause();
        revokeActiveUrl();

        const nextUrl = URL.createObjectURL(blob);
        objectUrlRef.current = nextUrl;
        audio.src = nextUrl;
        audio.load();

        ensureAnalyser();
        await audio.play();
        onTrackPlayedRef.current?.(track);
        persistPreferences({ lastPlayedTrackId: track.id });
      } catch (err) {
        if (activeTrackIdRef.current !== track.id) return;
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to start audio playback.'
        );
      }
    },
    [ensureAnalyser, persistPreferences, revokeActiveUrl]
  );

  const playFromQueueIndex = useCallback(
    (index: number) => {
      const targetId = queueIdsRef.current[index];
      if (!targetId) return;
      const track = tracksRef.current.find((t) => t.id === targetId);
      if (!track) return;
      setQueueIndex(index);
      void loadAndPlayTrack(track);
    },
    [loadAndPlayTrack]
  );

  const playNext = useCallback(() => {
    const qIds = queueIdsRef.current;
    if (qIds.length === 0) return;

    const nextIdx = computeNextTrackIndex({
      currentIndex: queueIndexRef.current,
      length: qIds.length,
      isShuffled: isShuffledRef.current,
      repeatMode: repeatModeRef.current,
      direction: 'next',
    });

    if (nextIdx === null) {
      setStatus('paused');
      setCurrentTime(0);
      return;
    }

    if (repeatModeRef.current === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch(() => {});
      return;
    }

    playFromQueueIndex(nextIdx);
  }, [playFromQueueIndex]);

  const playPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const qIds = queueIdsRef.current;
    if (qIds.length === 0) return;

    const prevIdx = computeNextTrackIndex({
      currentIndex: queueIndexRef.current,
      length: qIds.length,
      isShuffled: false,
      repeatMode: repeatModeRef.current,
      direction: 'prev',
    });

    if (prevIdx !== null) {
      playFromQueueIndex(prevIdx);
    }
  }, [playFromQueueIndex]);

  // Keep refs to playNext/playPrevious for audio element event listeners & mediaSession
  const playNextRef = useRef(playNext);
  playNextRef.current = playNext;
  const playPreviousRef = useRef(playPrevious);
  playPreviousRef.current = playPrevious;

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    void getPreferences()
      .then((prefs) => {
        audio.volume = prefs.volume;
        audio.muted = prefs.isMuted;
        audio.playbackRate = prefs.playbackRate;
        setVolumeState(prefs.volume);
        setIsMuted(prefs.isMuted);
        setRepeatMode(prefs.repeatMode);
        setIsShuffled(prefs.isShuffled);
        setPlaybackRateState(prefs.playbackRate);
        setVisualizerEnabled(prefs.visualizerEnabled);
      })
      .catch(() => {});

    let lastCommittedTime = -1;
    const onTimeUpdate = () => {
      const next = audio.currentTime || 0;
      if (next === 0 || Math.abs(next - lastCommittedTime) >= 0.25) {
        lastCommittedTime = next;
        setCurrentTime(next);
      }
    };

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };

    const onPlay = () => {
      setStatus('playing');
      setErrorMessage(null);
    };

    const onPause = () => {
      if (!audio.ended) {
        setStatus((prev) => (prev === 'idle' ? 'idle' : 'paused'));
      }
    };

    const onEnded = () => {
      if (sleepTimerModeRef.current === 'end_of_track') {
        setSleepTimerMode('off');
        setSleepRemainingSeconds(null);
        setStatus('paused');
        setCurrentTime(0);
        return;
      }
      playNextRef.current();
    };

    const onError = () => {
      setStatus('error');
      setErrorMessage('Audio playback failed for this file.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.src = '';
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      revokeActiveUrl();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
      audioRef.current = null;
    };
  }, [revokeActiveUrl]);

  const playTrackFromList = useCallback(
    (track: TrackRecord, contextList: TrackRecord[]) => {
      const ids = contextList.map((t) => t.id);
      const idx = ids.indexOf(track.id);
      if (idx >= 0) {
        setQueueIds(ids);
        setQueueIndex(idx);
      } else {
        setQueueIds([track.id]);
        setQueueIndex(0);
      }
      void loadAndPlayTrack(track);
    },
    [loadAndPlayTrack]
  );

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentTrackRef.current) return;
    if (audio.paused) {
      ensureAnalyser();
      try {
        await audio.play();
      } catch {
        setStatus('error');
        setErrorMessage('Unable to resume playback.');
      }
    } else {
      audio.pause();
    }
  }, [ensureAnalyser]);

  const seek = useCallback((timeSeconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(timeSeconds)) return;
    const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const clamped = Math.max(0, Math.min(maxDur || timeSeconds, timeSeconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = '';
    }
    revokeActiveUrl();
    activeTrackIdRef.current = null;
    setCurrentTrack(null);
    setStatus('idle');
    setCurrentTime(0);
    setDuration(0);
    setErrorMessage(null);
  }, [revokeActiveUrl]);

  const setVolume = useCallback(
    (nextVolume: number) => {
      const clamped = Math.max(0, Math.min(1, nextVolume));
      if (audioRef.current) {
        audioRef.current.volume = clamped;
        if (clamped > 0 && audioRef.current.muted) {
          audioRef.current.muted = false;
          setIsMuted(false);
        }
      }
      setVolumeState(clamped);
      persistPreferences({ volume: clamped, isMuted: clamped === 0 ? isMuted : false });
    },
    [isMuted, persistPreferences]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    }
    setIsMuted(nextMuted);
    persistPreferences({ isMuted: nextMuted });
  }, [isMuted, persistPreferences]);

  const toggleShuffle = useCallback(() => {
    setIsShuffled((prev) => {
      const next = !prev;
      persistPreferences({ isShuffled: next });
      return next;
    });
  }, [persistPreferences]);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      const next: RepeatMode = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      persistPreferences({ repeatMode: next });
      return next;
    });
  }, [persistPreferences]);

  const setPlaybackRate = useCallback(
    (rate: PlaybackRate) => {
      setPlaybackRateState(rate);
      if (audioRef.current) {
        audioRef.current.playbackRate = rate;
      }
      persistPreferences({ playbackRate: rate });
    },
    [persistPreferences]
  );

  const toggleVisualizer = useCallback(() => {
    setVisualizerEnabled((prev) => {
      const next = !prev;
      persistPreferences({ visualizerEnabled: next });
      return next;
    });
  }, [persistPreferences]);

  // --- Queue management ---
  const playNextInQueue = useCallback((track: TrackRecord) => {
    setQueueIds((prev) => {
      if (prev.length === 0 || queueIndexRef.current < 0) {
        return [track.id];
      }
      const next = [...prev];
      const insertAt = queueIndexRef.current + 1;
      next.splice(insertAt, 0, track.id);
      return next;
    });
  }, []);

  const addToQueue = useCallback((track: TrackRecord) => {
    setQueueIds((prev) => [...prev, track.id]);
  }, []);

  const reorderQueue = useCallback((fromIndex: number, toIndex: number) => {
    setQueueIds((prev) => {
      const currentId = prev[queueIndexRef.current];
      const reordered = reorderList(prev, fromIndex, toIndex);
      if (currentId) {
        const newIdx = reordered.indexOf(currentId);
        if (newIdx >= 0) setQueueIndex(newIdx);
      }
      return reordered;
    });
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueueIds((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (index < queueIndexRef.current) {
        setQueueIndex((i) => Math.max(0, i - 1));
      } else if (index === queueIndexRef.current) {
        setQueueIndex((i) => Math.min(i, next.length - 1));
      }
      return next;
    });
  }, []);

  const clearUpcomingQueue = useCallback(() => {
    setQueueIds((prev) => {
      if (queueIndexRef.current < 0 || !prev[queueIndexRef.current]) return [];
      const currentId = prev[queueIndexRef.current];
      setQueueIndex(0);
      return [currentId];
    });
  }, []);

  // --- Sleep Timer ---
  const setSleepTimer = useCallback((mode: SleepTimerMode) => {
    setSleepTimerMode(mode);
    if (mode === 'off' || mode === 'end_of_track') {
      setSleepRemainingSeconds(null);
    } else {
      setSleepRemainingSeconds(Number(mode) * 60);
    }
  }, []);

  useEffect(() => {
    if (sleepRemainingSeconds === null) return;
    if (status !== 'playing') return;

    const timer = setInterval(() => {
      setSleepRemainingSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          audioRef.current?.pause();
          setSleepTimerMode('off');
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [sleepRemainingSeconds, status]);

  // --- Media Session API (Lock Screen / OS Media Controls) ---
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }

    const artwork: MediaImage[] = currentTrack.coverArtDataUrl
      ? [{ src: currentTrack.coverArtDataUrl, sizes: '512x512', type: 'image/jpeg' }]
      : [];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      artwork,
    });

    navigator.mediaSession.playbackState =
      status === 'playing' ? 'playing' : status === 'paused' ? 'paused' : 'none';

    navigator.mediaSession.setActionHandler('play', () => void togglePlay());
    navigator.mediaSession.setActionHandler('pause', () => void togglePlay());
    navigator.mediaSession.setActionHandler('previoustrack', () => playPreviousRef.current());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNextRef.current());
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') seek(details.seekTime);
    });
    navigator.mediaSession.setActionHandler('seekbackward', (details) => {
      seek((audioRef.current?.currentTime ?? 0) - (details.seekOffset ?? 10));
    });
    navigator.mediaSession.setActionHandler('seekforward', (details) => {
      seek((audioRef.current?.currentTime ?? 0) + (details.seekOffset ?? 10));
    });
  }, [currentTrack, status, togglePlay, seek]);

  // --- Keyboard Shortcuts ---
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.code === 'Space' && currentTrackRef.current) {
        event.preventDefault();
        void togglePlay();
      } else if (event.code === 'ArrowRight' && currentTrackRef.current) {
        event.preventDefault();
        if (event.shiftKey) {
          playNextRef.current();
        } else {
          seek((audioRef.current?.currentTime ?? 0) + 5);
        }
      } else if (event.code === 'ArrowLeft' && currentTrackRef.current) {
        event.preventDefault();
        if (event.shiftKey) {
          playPreviousRef.current();
        } else {
          seek((audioRef.current?.currentTime ?? 0) - 5);
        }
      } else if (event.key.toLowerCase() === 'm' && currentTrackRef.current) {
        event.preventDefault();
        toggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, seek, toggleMute]);

  const handleTrackDeleted = useCallback(
    (deletedTrackId: string) => {
      setQueueIds((prev) => prev.filter((id) => id !== deletedTrackId));
      if (activeTrackIdRef.current === deletedTrackId) {
        stop();
      }
    },
    [stop]
  );

  return {
    currentTrack,
    status,
    isPlaying: status === 'playing',
    currentTime,
    duration,
    volume,
    isMuted,
    repeatMode,
    isShuffled,
    playbackRate,
    visualizerEnabled,
    queueIds,
    queueIndex,
    sleepTimerMode,
    sleepRemainingSeconds,
    errorMessage,
    analyserRef,
    playTrackFromList,
    playFromQueueIndex,
    togglePlay,
    seek,
    stop,
    playNext,
    playPrevious,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    setPlaybackRate,
    toggleVisualizer,
    playNextInQueue,
    addToQueue,
    reorderQueue,
    removeFromQueue,
    clearUpcomingQueue,
    setSleepTimer,
    handleTrackDeleted,
    applyCloudPreferences,
  };
}
