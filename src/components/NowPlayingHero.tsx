import type { RefObject } from 'react';
import { Maximize2, Pause, Play } from 'lucide-react';
import type { PlaybackStatus, TrackRecord } from '../types/music';
import { formatDuration } from '../utils/formatters';
import { VinylDisc } from './VinylDisc';
import { VisualizerCanvas } from './VisualizerCanvas';

interface NowPlayingHeroProps {
  track: TrackRecord;
  status: PlaybackStatus;
  currentTime: number;
  duration: number;
  accentRgb: string;
  analyserRef: RefObject<AnalyserNode | null>;
  onTogglePlay: () => void;
  onOpenStage: () => void;
}

export function NowPlayingHero({
  track,
  status,
  currentTime,
  duration,
  accentRgb,
  analyserRef,
  onTogglePlay,
  onOpenStage,
}: NowPlayingHeroProps) {
  const isPlaying = status === 'playing';
  const effectiveDuration = duration > 0 ? duration : track.duration;

  return (
    <section
      aria-label="Now Playing Studio"
      data-testid="now-playing-hero"
      className="rounded-xl border border-white/[0.1] p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 overflow-hidden relative"
      style={{
        background: `linear-gradient(125deg, rgba(${accentRgb}, 0.18) 0%, rgba(18, 21, 27, 0.96) 52%, rgba(18, 21, 27, 0.98) 100%)`,
      }}
    >
      <div className="flex items-center gap-4 sm:gap-5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenStage}
          aria-label={`Open Visualizer Stage for ${track.title}`}
          className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E09145]"
        >
          <VinylDisc
            src={track.coverArtDataUrl}
            alt={`${track.album} vinyl cover`}
            isPlaying={isPlaying}
            accentRgb={accentRgb}
            size="sm"
          />
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-medium text-[#E09145]">
            {isPlaying ? 'Now Playing' : 'Paused'}
          </p>
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[#F3F4F6] truncate">
            {track.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#9CA3AF] truncate">
            {track.artist} · {track.album}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#6B7280]">
            {formatDuration(currentTime)} / {formatDuration(effectiveDuration)} · {track.format}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
        <div className="hidden sm:block">
          <VisualizerCanvas
            analyserRef={analyserRef}
            isPlaying={isPlaying}
            enabled
            accentRgb={accentRgb}
            width={220}
            height={44}
            barCount={34}
            className="block shrink-0"
          />
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-[#F3F4F6] inline-flex items-center justify-center transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenStage}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E09145] hover:bg-[#EB9E54] text-[#0B0D10] text-xs sm:text-sm font-semibold whitespace-nowrap min-h-[40px] transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Open Stage</span>
          </button>
        </div>
      </div>
    </section>
  );
}
