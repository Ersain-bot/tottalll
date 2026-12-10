interface SampleTrackSpec {
  fileName: string;
  frequencies: number[];
  durationSeconds: number;
}

const SAMPLE_SPECS: SampleTrackSpec[] = [
  {
    fileName: 'Cadence Studio - Solstice Prelude.wav',
    frequencies: [220, 277.18, 329.63, 440], // A major ambient chord
    durationSeconds: 18,
  },
  {
    fileName: 'Cadence Studio - Amber Drift.wav',
    frequencies: [196, 246.94, 293.66, 369.99], // Gmaj7 warm pad
    durationSeconds: 22,
  },
  {
    fileName: 'Cadence Studio - Nocturne in C.wav',
    frequencies: [130.81, 196, 246.94, 329.63], // Cmaj7 deep tone
    durationSeconds: 20,
  },
];

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function synthesizeWavBuffer(
  frequencies: number[],
  durationSeconds: number,
  sampleRate = 22050
): ArrayBuffer {
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataBytes = numSamples * 2; // 16-bit mono PCM
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  // RIFF header
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, 'WAVE');

  // fmt chunk
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample

  // data chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);

  const invLen = 1 / frequencies.length;
  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    // Gentle fade-in and fade-out envelope + subtle pulse
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, (durationSeconds - t) / 1.2);
    const envelope = fadeIn * fadeOut * (0.75 + 0.25 * Math.sin(2 * Math.PI * 0.25 * t));

    let sample = 0;
    for (let f = 0; f < frequencies.length; f += 1) {
      sample += Math.sin(2 * Math.PI * frequencies[f] * t);
    }
    const normalized = Math.max(-1, Math.min(1, sample * invLen * envelope * 0.45));
    view.setInt16(44 + i * 2, Math.round(normalized * 32767), true);
  }

  return buffer;
}

export function createSampleAudioFiles(): File[] {
  return SAMPLE_SPECS.map((spec) => {
    const wavBuffer = synthesizeWavBuffer(spec.frequencies, spec.durationSeconds);
    return new File([wavBuffer], spec.fileName, { type: 'audio/wav' });
  });
}
