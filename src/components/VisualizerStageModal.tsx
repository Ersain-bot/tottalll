import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  Activity,
  AudioLines,
  Disc,
  Heart,
  Loader2,
  Orbit,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import type {
  PlaybackRate,
  PlaybackStatus,
  RepeatMode,
  TrackRecord,
} from '../types/music';
import { formatDuration } from '../utils/formatters';
import {
  computeFrequencyBands,
  projectRadialPoint,
  sampleSpectrumBars,
  stepPeakCaps,
  type VisualizerMode,
} from '../utils/visualizerMath';
import { VinylDisc } from './VinylDisc';

const MODE_OPTIONS: Array<{
  id: VisualizerMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'bars', label: 'Horizon Bars', icon: Activity },
  { id: 'wave', label: 'Harmonic Wave', icon: Waves },
  { id: 'orbit', label: 'Radial Orbit', icon: Orbit },
  { id: 'field', label: 'Acoustic Field', icon: AudioLines },
];

const SPEED_OPTIONS: PlaybackRate[] = [0.75, 1, 1.25, 1.5, 2];

interface ParticleMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

interface VisualizerStageModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTrack: TrackRecord | null;
  status: PlaybackStatus;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffled: boolean;
  repeatMode: RepeatMode;
  playbackRate: PlaybackRate;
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
}

export function VisualizerStageModal({
  isOpen,
  onClose,
  currentTrack,
  status,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffled,
  repeatMode,
  playbackRate,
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
}: VisualizerStageModalProps) {
  const [mode, setMode] = useState<VisualizerMode>('bars');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const motesRef = useRef<ParticleMote[]>([]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // High-resolution interactive stage renderer
  useEffect(() => {
    if (!isOpen || !currentTrack) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0;
    const barCount = 56;
    let caps = new Array<number>(barCount).fill(0);

    // Seed ambient particle motes once
    if (motesRef.current.length === 0) {
      motesRef.current = Array.from({ length: 42 }, (_, idx) => ({
        x: ((idx * 73) % 100) / 100,
        y: ((idx * 41) % 100) / 100,
        vx: ((idx % 5) - 2) * 0.00045,
        vy: (((idx + 2) % 5) - 2) * 0.00035,
        radius: 1.5 + (idx % 3) * 1.1,
        alpha: 0.25 + (idx % 4) * 0.14,
      }));
    }

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(180, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    let freqBuffer = new Uint8Array(analyserRef.current?.frequencyBinCount ?? 512);
    let waveBuffer = new Uint8Array(analyserRef.current?.fftSize ?? 1024);

    const draw = () => {
      const { w, h } = resizeCanvas();
      ctx.clearRect(0, 0, w, h);

      const isPlaying = status === 'playing';
      phase += isPlaying ? 0.035 : 0.012;

      const analyser = analyserRef.current;
      if (analyser && isPlaying) {
        if (freqBuffer.length !== analyser.frequencyBinCount) {
          freqBuffer = new Uint8Array(analyser.frequencyBinCount);
        }
        if (waveBuffer.length !== analyser.fftSize) {
          waveBuffer = new Uint8Array(analyser.fftSize);
        }
        analyser.getByteFrequencyData(freqBuffer);
        analyser.getByteTimeDomainData(waveBuffer);
      } else {
        freqBuffer.fill(0);
        waveBuffer.fill(128);
      }

      const bands = computeFrequencyBands(freqBuffer);

      if (mode === 'bars') {
        const bars = sampleSpectrumBars(freqBuffer, barCount, isPlaying, phase);
        caps = stepPeakCaps(caps, bars, 0.014);

        const gap = Math.max(3, Math.floor(w / 180));
        const barWidth = Math.max(3, (w - gap * (barCount - 1)) / barCount);
        const baselineY = h * 0.72;
        const maxUpHeight = h * 0.6;
        const maxDownHeight = h * 0.2;

        // Subtle baseline hairline
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, baselineY);
        ctx.lineTo(w, baselineY);
        ctx.stroke();

        for (let i = 0; i < barCount; i += 1) {
          const val = bars[i];
          const upH = Math.max(4, val * maxUpHeight);
          const downH = Math.max(2, val * maxDownHeight);
          const x = i * (barWidth + gap);

          const upGrad = ctx.createLinearGradient(0, baselineY - upH, 0, baselineY);
          upGrad.addColorStop(0, `rgba(${accentRgb}, 0.98)`);
          upGrad.addColorStop(1, `rgba(${accentRgb}, 0.38)`);
          ctx.fillStyle = upGrad;
          ctx.beginPath();
          ctx.roundRect(x, baselineY - upH, barWidth, upH, 2.5);
          ctx.fill();

          // Mirror reflection below baseline
          ctx.fillStyle = `rgba(${accentRgb}, 0.16)`;
          ctx.beginPath();
          ctx.roundRect(x, baselineY + 3, barWidth, downH, 2);
          ctx.fill();

          // Peak cap
          if (isPlaying) {
            const capY = Math.max(4, baselineY - caps[i] * maxUpHeight - 5);
            ctx.fillStyle = 'rgba(243, 244, 246, 0.85)';
            ctx.fillRect(x, capY, barWidth, 2);
          }
        }
      } else if (mode === 'wave') {
        const layers = [
          { amp: 1, alpha: 0.92, lineWidth: 2.5, phaseOffset: 0 },
          { amp: 0.65, alpha: 0.45, lineWidth: 1.75, phaseOffset: 1.2 },
          { amp: 0.38, alpha: 0.22, lineWidth: 1.25, phaseOffset: 2.4 },
        ];
        const centerY = h * 0.52;

        for (const layer of layers) {
          ctx.beginPath();
          const slices = 96;
          for (let i = 0; i <= slices; i += 1) {
            const ratio = i / slices;
            const x = ratio * w;
            const bufIdx = Math.min(
              waveBuffer.length - 1,
              Math.floor(ratio * waveBuffer.length)
            );
            const rawSample = (waveBuffer[bufIdx] - 128) / 128;
            const envelope = Math.sin(ratio * Math.PI);
            const harmonic =
              Math.sin(ratio * Math.PI * 4 + phase * 1.8 + layer.phaseOffset) *
              (0.12 + bands.overall * 0.42);
            const y =
              centerY +
              (rawSample * 0.85 + harmonic) *
                (h * 0.34) *
                layer.amp *
                envelope;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }

          ctx.strokeStyle = `rgba(${accentRgb}, ${layer.alpha})`;
          ctx.lineWidth = layer.lineWidth;
          ctx.stroke();
        }
      } else if (mode === 'orbit') {
        const cx = w / 2;
        const cy = h / 2;
        const baseRadius = Math.min(w, h) * 0.25 + bands.bass * 12;
        const ringCount = 64;
        const halfBands = sampleSpectrumBars(freqBuffer, ringCount / 2, isPlaying, phase);

        // Soft outer resonance ring
        ctx.strokeStyle = `rgba(${accentRgb}, ${0.16 + bands.bass * 0.28})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius - 8, 0, Math.PI * 2);
        ctx.stroke();

        for (let i = 0; i < ringCount; i += 1) {
          const bandIdx = i < ringCount / 2 ? i : ringCount - 1 - i;
          const val = halfBands[bandIdx] ?? 0.06;
          const angle = (i / ringCount) * Math.PI * 2 - Math.PI / 2 + phase * 0.15;
          const spokeLen = 8 + val * Math.min(w, h) * 0.22;
          const inner = projectRadialPoint(cx, cy, baseRadius, angle);
          const outer = projectRadialPoint(cx, cy, baseRadius + spokeLen, angle);

          ctx.strokeStyle = `rgba(${accentRgb}, ${0.42 + val * 0.58})`;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(inner.x, inner.y);
          ctx.lineTo(outer.x, outer.y);
          ctx.stroke();
        }
      } else {
        // Acoustic Field: Concentric acoustic waves + drifting resonant motes
        const cx = w / 2;
        const cy = h / 2;
        const maxR = Math.min(w, h) * 0.45;

        for (let ring = 0; ring < 4; ring += 1) {
          const ringPhase = ((phase * 0.35 + ring * 0.25) % 1);
          const r = 24 + ringPhase * maxR * (0.85 + bands.bass * 0.35);
          const alpha = (1 - ringPhase) * (0.15 + bands.overall * 0.35);
          ctx.strokeStyle = `rgba(${accentRgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        const speedBoost = 1 + bands.treble * 4.5 + bands.bass * 2.5;
        for (const mote of motesRef.current) {
          if (isPlaying && !prefersReducedMotion) {
            mote.x = (mote.x + mote.vx * speedBoost + 1) % 1;
            mote.y = (mote.y + mote.vy * speedBoost + 1) % 1;
          }
          const px = mote.x * w;
          const py = mote.y * h;
          const r = mote.radius * (1 + bands.mid * 0.9);
          ctx.fillStyle = `rgba(${accentRgb}, ${Math.min(0.9, mote.alpha + bands.overall * 0.35)})`;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isOpen, currentTrack, mode, status, accentRgb, analyserRef]);

  if (!isOpen || !currentTrack) return null;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Immersive Audio Visualizer Stage"
      data-testid="visualizer-stage-modal"
      className="fixed inset-0 z-50 bg-[#080A0D] text-[#F3F4F6] flex flex-col overflow-hidden"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 35%, rgba(${accentRgb}, 0.22) 0%, rgba(8, 10, 13, 0.96) 62%, #080A0D 100%)`,
      }}
    >
      {/* Top Stage Controls */}
      <header className="px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Disc className="w-5 h-5 text-[#E09145] shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-tight text-[#F3F4F6] whitespace-nowrap">
            Visualizer Stage
          </span>
        </div>

        {/* Mode Switcher */}
        <div
          role="group"
          aria-label="Visualizer display mode"
          className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] overflow-x-auto max-w-full"
        >
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors min-h-[34px] ${
                  active
                    ? 'bg-[#E09145] text-[#0B0D10]'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Visualizer Stage"
          className="w-10 h-10 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] inline-flex items-center justify-center text-[#F3F4F6] shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </header>

      {/* Main Focal Canvas + Vinyl Turntable */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-between px-4 sm:px-10 py-6 gap-5 overflow-hidden">
        <div className="relative w-full max-w-5xl flex-1 min-h-[220px] flex flex-col items-center justify-center">
          {/* Interactive Visualizer Canvas */}
          <canvas
            ref={canvasRef}
            data-testid="stage-visualizer-canvas"
            data-mode={mode}
            aria-hidden="true"
            className="w-full h-full max-h-[420px] block"
          />

          {/* Centered Vinyl Disc overlaid cleanly in Radial Orbit mode, or floated cleanly above in other modes */}
          <div
            className={
              mode === 'orbit'
                ? 'absolute inset-0 flex items-center justify-center pointer-events-none'
                : 'absolute top-2 left-1/2 -translate-x-1/2 sm:left-4 sm:translate-x-0 flex items-center gap-4 pointer-events-none'
            }
          >
            <VinylDisc
              src={currentTrack.coverArtDataUrl}
              alt={`${currentTrack.album} vinyl artwork`}
              isPlaying={isPlaying}
              accentRgb={accentRgb}
              size={mode === 'orbit' ? 'md' : 'sm'}
            />
            {mode !== 'orbit' && (
              <div className="hidden sm:block text-left max-w-xs">
                <p className="text-lg font-semibold text-[#F3F4F6] truncate">
                  {currentTrack.title}
                </p>
                <p className="text-sm text-[#9CA3AF] truncate">
                  {currentTrack.artist} · {currentTrack.album}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Track identity bar (always centered & readable on mobile and in Orbit mode) */}
        <div
          className={`text-center max-w-xl w-full space-y-1 ${
            mode === 'orbit' ? 'block' : 'sm:hidden'
          }`}
        >
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F3F4F6] truncate">
            {currentTrack.title}
          </h2>
          <p className="text-sm text-[#9CA3AF] truncate">
            {currentTrack.artist} · {currentTrack.album}
          </p>
        </div>

        {/* Bottom Stage Transport Controls */}
        <div className="w-full max-w-2xl space-y-3 shrink-0 pb-1">
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums text-xs text-[#9CA3AF] w-11 text-right">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={maxSeek}
              step={0.5}
              value={Math.min(currentTime, maxSeek)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek stage track progress"
              className="flex-1 h-1.5 accent-[#E09145] cursor-pointer"
            />
            <span className="font-mono tabular-nums text-xs text-[#9CA3AF] w-11">
              {formatDuration(effectiveDuration)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleFavorite(currentTrack.id)}
                aria-label={
                  currentTrack.isFavorite
                    ? `Remove ${currentTrack.title} from favorites`
                    : `Favorite ${currentTrack.title}`
                }
                aria-pressed={currentTrack.isFavorite}
                className={`w-10 h-10 rounded-lg inline-flex items-center justify-center transition-colors ${
                  currentTrack.isFavorite
                    ? 'text-[#E09145] bg-[#E09145]/10'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${currentTrack.isFavorite ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={cycleSpeed}
                aria-label={`Stage playback speed ${playbackRate}x`}
                className="px-2.5 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-mono tabular-nums text-[#F3F4F6]"
              >
                {playbackRate}x
              </button>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label={isShuffled ? 'Disable shuffle' : 'Enable shuffle'}
                aria-pressed={isShuffled}
                className={`w-9 h-9 rounded-lg inline-flex items-center justify-center transition-colors ${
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
                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#F3F4F6] hover:bg-white/[0.08]"
              >
                <SkipBack className="w-5 h-5 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                disabled={isLoading}
                aria-label={
                  isPlaying ? `Pause ${currentTrack.title}` : `Play ${currentTrack.title}`
                }
                className="w-12 h-12 rounded-full bg-[#E09145] hover:bg-[#EB9E54] disabled:opacity-60 text-[#0B0D10] inline-flex items-center justify-center transition-colors"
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
                className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#F3F4F6] hover:bg-white/[0.08]"
              >
                <SkipForward className="w-5 h-5 fill-current" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onCycleRepeat}
                aria-label={`Repeat mode: ${repeatMode}`}
                className={`w-9 h-9 rounded-lg inline-flex items-center justify-center transition-colors ${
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

            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6]"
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
                aria-label="Stage playback volume"
                className="w-20 accent-[#E09145] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
