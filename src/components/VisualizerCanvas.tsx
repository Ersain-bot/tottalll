import { useEffect, useRef, type RefObject } from 'react';
import { sampleSpectrumBars, stepPeakCaps } from '../utils/visualizerMath';

interface VisualizerCanvasProps {
  analyserRef: RefObject<AnalyserNode | null>;
  isPlaying: boolean;
  enabled: boolean;
  accentRgb: string;
  width?: number;
  height?: number;
  barCount?: number;
  className?: string;
}

export function VisualizerCanvas({
  analyserRef,
  isPlaying,
  enabled,
  accentRgb,
  width = 104,
  height = 28,
  barCount = 22,
  className = 'hidden md:block shrink-0',
}: VisualizerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let phase = 0;
    let caps = new Array<number>(barCount).fill(0);
    let freqBuffer = new Uint8Array(analyserRef.current?.frequencyBinCount ?? 512);

    const draw = () => {
      phase += 0.04;
      ctx.clearRect(0, 0, width, height);

      const analyser = analyserRef.current;
      if (analyser && isPlaying) {
        if (freqBuffer.length !== analyser.frequencyBinCount) {
          freqBuffer = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(freqBuffer);
      } else {
        freqBuffer.fill(0);
      }

      const bars = sampleSpectrumBars(freqBuffer, barCount, isPlaying, phase);
      caps = stepPeakCaps(caps, bars, 0.018);

      const gap = 2;
      const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i += 1) {
        const val = bars[i];
        const barHeight = Math.max(3, val * (height - 5));
        const x = i * (barWidth + gap);
        const y = height - barHeight;

        const grad = ctx.createLinearGradient(0, y, 0, height);
        grad.addColorStop(0, `rgba(${accentRgb}, ${isPlaying ? 0.95 : 0.45})`);
        grad.addColorStop(1, `rgba(${accentRgb}, ${isPlaying ? 0.42 : 0.16})`);
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 1.5);
        ctx.fill();

        if (isPlaying) {
          const capY = Math.max(1, height - caps[i] * (height - 5) - 3);
          ctx.fillStyle = `rgba(243, 244, 246, 0.72)`;
          ctx.fillRect(x, capY, barWidth, 1.5);
        }
      }

      if (isPlaying) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [analyserRef, isPlaying, enabled, accentRgb, width, height, barCount]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${width}px`, height: `${height}px` }}
      data-testid="audio-visualizer"
      aria-hidden="true"
      className={className}
    />
  );
}
