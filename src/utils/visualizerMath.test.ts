import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFrequencyBands,
  projectRadialPoint,
  sampleSpectrumBars,
  stepPeakCaps,
} from './visualizerMath';

test('computeFrequencyBands normalizes bass, mid, and treble energy in [0, 1]', () => {
  const silent = new Uint8Array(64);
  assert.deepEqual(computeFrequencyBands(silent), {
    bass: 0,
    mid: 0,
    treble: 0,
    overall: 0,
  });

  const loudBass = new Uint8Array(64);
  loudBass.fill(255, 0, 10);
  const bands = computeFrequencyBands(loudBass);
  assert.ok(bands.bass > 0.85);
  assert.equal(bands.treble, 0);
  assert.ok(bands.overall > 0.3 && bands.overall <= 1);
});

test('sampleSpectrumBars returns requested bar count bounded between 0 and 1', () => {
  const data = new Uint8Array(64);
  data.fill(180);

  const active = sampleSpectrumBars(data, 24, true, 1.2);
  assert.equal(active.length, 24);
  assert.ok(active.every((v) => v >= 0 && v <= 1));

  const idle = sampleSpectrumBars(data, 12, false, 0);
  assert.equal(idle.length, 12);
  assert.ok(idle.every((v) => v >= 0.03 && v <= 0.15));
});

test('stepPeakCaps tracks rising peaks immediately and decays smoothly', () => {
  const caps = stepPeakCaps([0.2, 0.8], [0.6, 0.3], 0.05);
  assert.equal(caps[0], 0.6);
  assert.ok(Math.abs(caps[1] - 0.75) < 1e-6);
});

test('projectRadialPoint projects polar coordinates accurately', () => {
  const top = projectRadialPoint(100, 100, 50, -Math.PI / 2);
  assert.ok(Math.abs(top.x - 100) < 1e-6);
  assert.ok(Math.abs(top.y - 50) < 1e-6);
});
