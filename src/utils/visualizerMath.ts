export type VisualizerMode = 'bars' | 'wave' | 'orbit' | 'field';

export interface FrequencyBands {
  bass: number;
  mid: number;
  treble: number;
  overall: number;
}

/**
 * Computes normalized (0..1) bass, mid, treble, and overall energy from FFT byte frequency data.
 */
export function computeFrequencyBands(freqData: Uint8Array): FrequencyBands {
  if (freqData.length === 0) {
    return { bass: 0, mid: 0, treble: 0, overall: 0 };
  }

  const len = freqData.length;
  const bassEnd = Math.max(1, Math.floor(len * 0.18));
  const midEnd = Math.max(bassEnd + 1, Math.floor(len * 0.55));

  let bassSum = 0;
  let midSum = 0;
  let trebleSum = 0;

  for (let i = 0; i < len; i += 1) {
    const norm = freqData[i] / 255;
    if (i < bassEnd) {
      bassSum += norm;
    } else if (i < midEnd) {
      midSum += norm;
    } else {
      trebleSum += norm;
    }
  }

  const bass = bassSum / bassEnd;
  const mid = midSum / Math.max(1, midEnd - bassEnd);
  const treble = trebleSum / Math.max(1, len - midEnd);
  const overall = (bass * 0.45 + mid * 0.35 + treble * 0.2);

  return {
    bass: Math.min(1, bass),
    mid: Math.min(1, mid),
    treble: Math.min(1, treble),
    overall: Math.min(1, overall),
  };
}

/**
 * Samples N logarithmically spaced normalized bar heights (0..1) from an FFT frequency buffer
 * so musical bass, mid, and harmonic bins fill the full spectrum cleanly.
 */
export function sampleSpectrumBars(
  freqData: Uint8Array,
  barCount: number,
  isPlaying: boolean,
  phase: number
): number[] {
  const result: number[] = [];
  if (barCount <= 0) return result;

  if (!isPlaying || freqData.length === 0) {
    for (let i = 0; i < barCount; i += 1) {
      const idleWave = 0.06 + 0.04 * Math.sin(phase * 0.9 + i * 0.38);
      result.push(Math.max(0.03, idleWave));
    }
    return result;
  }

  // Focus on musical frequency range (~40 Hz to ~10 kHz) and find peak energy for adaptive balance
  const maxUsableBin = Math.max(8, Math.floor(freqData.length * 0.45));
  let peakBinEnergy = 0;
  for (let b = 0; b < maxUsableBin; b += 1) {
    if (freqData[b] > peakBinEnergy) peakBinEnergy = freqData[b];
  }
  const activeEnergy = peakBinEnergy / 255;

  for (let i = 0; i < barCount; i += 1) {
    const ratio = i / Math.max(1, barCount - 1);
    // Logarithmic curve spreads low/mid bins nicely across the left 60% and highs across the right 40%
    const startBin = Math.floor(Math.pow(ratio, 2.15) * (maxUsableBin - 1));
    const nextRatio = (i + 1) / Math.max(1, barCount - 1);
    const endBin = Math.max(
      startBin + 1,
      Math.floor(Math.pow(nextRatio, 2.15) * (maxUsableBin - 1))
    );

    let sum = 0;
    let count = 0;
    for (let b = startBin; b <= Math.min(maxUsableBin - 1, endBin); b += 1) {
      sum += freqData[b] / 255;
      count += 1;
    }
    const direct = count > 0 ? sum / count : 0;

    // Subtle harmonic resonance so sparse/pure tones still drive a balanced organic contour
    const harmonicRipple =
      activeEnergy *
      0.24 *
      (0.55 + 0.45 * Math.sin(phase * 2.6 + ratio * Math.PI * 3.5)) *
      (1 - ratio * 0.45);

    const val = Math.max(0.05, Math.min(1, direct * 0.92 + harmonicRipple));
    result.push(val);
  }

  return result;
}

/**
 * Computes radial coordinates for a point around a circle given base radius, offset magnitude, and angle.
 */
export function projectRadialPoint(
  cx: number,
  cy: number,
  radius: number,
  angleRadians: number
): { x: number; y: number } {
  return {
    x: cx + Math.cos(angleRadians) * radius,
    y: cy + Math.sin(angleRadians) * radius,
  };
}

/**
 * Updates peak-hold cap values with instant attack and smooth gravity decay.
 */
export function stepPeakCaps(
  currentCaps: number[],
  barValues: number[],
  gravityDecay = 0.016
): number[] {
  return barValues.map((val, idx) => {
    const prev = currentCaps[idx] ?? 0;
    if (val >= prev) return val;
    return Math.max(val, prev - gravityDecay);
  });
}
