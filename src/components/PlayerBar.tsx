import { useState, type RefObject } from 'react';
import {
  Activity,
  Clock,
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  PlaybackRate,
  PlaybackStatus,
  RepeatMode,
  SleepTimerMode,
  TrackRecord,
} from '../types/music';
import { formatDuration } from '../utils/formatters';
import { AlbumCover } from './AlbumCover';
import { VisualizerCanvas } from './VisualizerCanvas';

const SPEED_OPTIONS: PlaybackRate[] = [0.75, 1, 1.25, 1.5, 2];

interface PlayerBarProps {
  currentTrack: TrackRecord | null;
  status: PlaybackStatus;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffled: boolean;
  repeatMode: RepeatMode;
  playbackRate: PlaybackRate;
  visualizerEnabled: boolean;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSeconds: number | null;
  queueCount: number;
  isQueueOpen: boolean;
  accentRgb: string;
  analyserRef: RefObject<AnalyserNode | null>;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onNext: () => void;
  onPrevious: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onPlaybackRateChange: (rate: PlaybackRate) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleVisualizer: () => void;
  onToggleQueue: () => void;
  onSetSleepTimer: (mode: SleepTimerMode) => void;
  onOpenStage: () => void;
}

export function PlayerBar({
  currentTrack,
  status,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffled,
  repeatMode,
  playbackRate,
  visualizerEnabled,
  sleepTimerMode,
  sleepRemainingSeconds,
  queueCount,
  isQueueOpen,
  accentRgb,
  analyserRef,
  onTogglePlay,
  onSeek,
  onNext,
  onPrevious,
  onToggleShuffle,
  onCycleRepeat,
  onPlaybackRateChange,
  onVolumeChange,
  onToggleMute,
  onToggleFavorite,
  onToggleVisualizer,
  onToggleQueue,
  onSetSleepTimer,
  onOpenStage,
}: PlayerBarProps) {
  const [isSleepOpen, setIsSleepOpen] = useState(false);

  if (!currentTrack) {
    return null;
  }

  const isPlaying = status === 'playing';
  const isLoading = status === 'loading';
  const effectiveDuration = duration > 0 ? duration : currentTrack.duration;
  const maxSeek = Math.max(effectiveDuration, 1);

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onPlaybackRateChange(next);
  };

  return (
    <footer
      aria-label="Audio playback controls"
      data-testid="player-bar"
      style={{
        background: `linear-gradient(90deg, rgba(${accentRgb}, 0.08) 0%, rgba(18, 21, 27, 0.98) 45%, rgba(18, 21, 27, 0.98) 100%)`,
      }}
      className="shrink-0 z-30 border-t border-white/[0.08]"
    >
      {/* Mobile-only slim seek bar at very top of player */}
      <div className="md:hidden px-4 pt-1.5">
        <input
          type="range"
          min={0}
          max={maxSeek}
          step={0.5}
          value={Math.min(currentTime, maxSeek)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Seek track position"
          className="w-full h-1 accent-[#E09145] cursor-pointer block"
        />
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 md:py-0 md:h-20 flex items-center justify-between gap-2 sm:gap-5">
        {/* Left: Active Track & Favorite */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 md:max-w-[280px]">
          <button
            type="button"
            onClick={onOpenStage}
            aria-label={`Expand Visualizer Stage for ${currentTrack.title}`}
            className="shrink-0 rounded-md hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09145]"
          >
            <AlbumCover
              src={currentTrack.coverArtDataUrl}
              alt={`${currentTrack.album} cover`}
              sizeClass="w-10 h-10 sm:w-12 sm:h-12"
            />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#F3F4F6] truncate">
              {currentTrack.title}
            </p>
            <p className="text-xs text-[#9CA3AF] truncate">
              {currentTrack.artist}
              <span className="md:hidden font-mono tabular-nums">
                {' '}
                · {formatDuration(currentTime)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleFavorite(currentTrack.id)}
            aria-label={
              currentTrack.isFavorite
                ? `Remove ${currentTrack.title} from favorites`
                : `Favorite ${currentTrack.title}`
            }
            aria-pressed={currentTrack.isFavorite}
            className={`hidden sm:inline-flex w-9 h-9 rounded-lg items-center justify-center shrink-0 transition-colors ${
              currentTrack.isFavorite
                ? 'text-[#E09145]'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${currentTrack.isFavorite ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Center: Transport + Interactive Seek Bar */}
        <div className="flex flex-col items-center gap-1.5 md:flex-1 md:max-w-xl shrink-0">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label={isShuffled ? 'Disable shuffle' : 'Enable shuffle'}
              aria-pressed={isShuffled}
              className={`hidden sm:inline-flex w-9 h-9 rounded-lg items-center justify-center transition-colors ${
                isShuffled
                  ? 'text-[#E09145] bg-[#E09145]/10'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              <Shuffle className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onPrevious}
              aria-label="Previous track"
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#F3F4F6] hover:bg-white/[0.06] transition-colors"
            >
              <SkipBack className="w-4 h-4 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              disabled={isLoading}
              aria-label={
                isPlaying ? `Pause ${currentTrack.title}` : `Play ${currentTrack.title}`
              }
              className="w-10 h-10 rounded-full bg-[#E09145] hover:bg-[#EB9E54] disabled:opacity-60 text-[#0B0D10] inline-flex items-center justify-center transition-colors"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : isPlaying ? (
                <Pause className="w-5 h-5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#F3F4F6] hover:bg-white/[0.06] transition-colors"
            >
              <SkipForward className="w-4 h-4 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`hidden sm:inline-flex w-9 h-9 rounded-lg items-center justify-center transition-colors ${
                repeatMode !== 'off'
                  ? 'text-[#E09145] bg-[#E09145]/10'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Repeat className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2.5 w-full">
            <span className="font-mono tabular-nums text-[11px] text-[#9CA3AF] w-10 text-right">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={maxSeek}
              step={0.5}
              value={Math.min(currentTime, maxSeek)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek track progress"
              className="flex-1 h-1.5 accent-[#E09145] cursor-pointer"
            />
            <span className="font-mono tabular-nums text-[11px] text-[#9CA3AF] w-10">
              {formatDuration(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Right: Visualizer, Speed, Sleep Timer, Queue, Volume */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 md:flex-1 md:max-w-[320px] shrink-0 relative">
          <VisualizerCanvas
            analyserRef={analyserRef}
            isPlaying={isPlaying}
            enabled={visualizerEnabled}
            accentRgb={accentRgb}
          />

          <button
            type="button"
            onClick={onToggleVisualizer}
            aria-label={visualizerEnabled ? 'Hide audio visualizer' : 'Show audio visualizer'}
            aria-pressed={visualizerEnabled}
            className={`hidden xl:inline-flex w-8 h-8 rounded-lg items-center justify-center transition-colors ${
              visualizerEnabled
                ? 'text-[#E09145]'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={`Playback speed ${playbackRate}x`}
            className="hidden sm:inline-flex px-2 h-8 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.08] text-xs font-mono tabular-nums text-[#F3F4F6] items-center justify-center whitespace-nowrap"
          >
            {playbackRate}x
          </button>

          <div className="hidden sm:block relative">
            <button
              type="button"
              onClick={() => setIsSleepOpen((o) => !o)}
              aria-label="Sleep timer"
              aria-expanded={isSleepOpen}
              className={`h-9 px-2 rounded-lg inline-flex items-center gap-1 text-xs font-mono tabular-nums transition-colors ${
                sleepTimerMode !== 'off'
                  ? 'text-[#E09145] bg-[#E09145]/10'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06]'
              }`}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              {sleepRemainingSeconds !== null && (
                <span>{formatDuration(sleepRemainingSeconds)}</span>
              )}
              {sleepTimerMode === 'end_of_track' && <span>Track</span>}
            </button>

            {isSleepOpen && (
              <div
                role="menu"
                className="absolute right-0 bottom-11 z-40 w-44 rounded-xl border border-white/[0.12] bg-[#181C24] shadow-xl py-1.5 text-xs"
              >
                <p className="px-3 py-1 text-[11px] text-[#6B7280]">Sleep Timer</p>
                {(
                  [
                    { id: 'off', label: 'Off' },
                    { id: '15', label: '15 minutes' },
                    { id: '30', label: '30 minutes' },
                    { id: '60', label: '60 minutes' },
                    { id: 'end_of_track', label: 'End of current track' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSetSleepTimer(opt.id);
                      setIsSleepOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left hover:bg-white/[0.06] ${
                      sleepTimerMode === opt.id
                        ? 'text-[#E09145] font-medium'
                        : 'text-[#F3F4F6]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleQueue}
            aria-label="Toggle Up Next queue"
            aria-pressed={isQueueOpen}
            className={`h-9 px-2 rounded-lg inline-flex items-center gap-1 text-xs font-mono tabular-nums transition-colors ${
              isQueueOpen
                ? 'text-[#E09145] bg-[#E09145]/10'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06]'
            }`}
          >
            <ListMusic className="w-4 h-4" aria-hidden="true" />
            {queueCount > 0 && <span className="hidden sm:inline">{queueCount}</span>}
          </button>

          <button
            type="button"
            onClick={onOpenStage}
            aria-label="Open Visualizer Stage"
            className="hidden sm:inline-flex w-9 h-9 rounded-lg items-center justify-center text-[#9CA3AF] hover:text-[#E09145] hover:bg-white/[0.06] transition-colors"
          >
            <Maximize2 className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="hidden lg:flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6]"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Playback volume"
              className="w-20 accent-[#E09145] cursor-pointer"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}
