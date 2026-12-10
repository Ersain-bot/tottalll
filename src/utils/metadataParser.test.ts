import test from 'node:test';
import assert from 'node:assert/strict';
import { extractMetadataFromBuffer } from './metadataParser';
import { synthesizeWavBuffer } from './sampleAudio';

function buildId3v23Tag(frames: Array<{ id: string; text: string }>): ArrayBuffer {
  const frameBuffers: Uint8Array[] = [];

  for (const frame of frames) {
    const textBytes = new TextEncoder().encode(frame.text);
    const payload = new Uint8Array(1 + textBytes.length);
    payload[0] = 3; // UTF-8 encoding byte (works cleanly across v2.3/v2.4 in our parser)
    payload.set(textBytes, 1);

    const header = new Uint8Array(10);
    for (let i = 0; i < 4; i += 1) header[i] = frame.id.charCodeAt(i);
    const size = payload.length;
    header[4] = (size >>> 24) & 0xff;
    header[5] = (size >>> 16) & 0xff;
    header[6] = (size >>> 8) & 0xff;
    header[7] = size & 0xff;

    const combined = new Uint8Array(10 + payload.length);
    combined.set(header, 0);
    combined.set(payload, 10);
    frameBuffers.push(combined);
  }

  const totalBodySize = frameBuffers.reduce((acc, buf) => acc + buf.length, 0);
  const tag = new Uint8Array(10 + totalBodySize);
  tag[0] = 0x49; // I
  tag[1] = 0x44; // D
  tag[2] = 0x33; // 3
  tag[3] = 3; // v2.3
  tag[4] = 0;
  tag[5] = 0;
  // Synchsafe 28-bit size
  tag[6] = (totalBodySize >>> 21) & 0x7f;
  tag[7] = (totalBodySize >>> 14) & 0x7f;
  tag[8] = (totalBodySize >>> 7) & 0x7f;
  tag[9] = totalBodySize & 0x7f;

  let offset = 10;
  for (const buf of frameBuffers) {
    tag.set(buf, offset);
    offset += buf.length;
  }

  return tag.buffer;
}

test('extractMetadataFromBuffer parses ID3v2 TIT2, TPE1, and TALB frames', () => {
  const id3Buffer = buildId3v23Tag([
    { id: 'TIT2', text: 'Solaris Resonance' },
    { id: 'TPE1', text: 'Kiasmos' },
    { id: 'TALB', text: 'Blurred EP' },
  ]);

  const result = extractMetadataFromBuffer(id3Buffer, 'raw_track_01.mp3', 'audio/mpeg');
  assert.equal(result.title, 'Solaris Resonance');
  assert.equal(result.artist, 'Kiasmos');
  assert.equal(result.album, 'Blurred EP');
  assert.equal(result.format, 'MP3');
});

test('extractMetadataFromBuffer falls back to filename and estimates WAV duration', () => {
  const wavBuffer = synthesizeWavBuffer([220, 440], 10);
  const result = extractMetadataFromBuffer(
    wavBuffer,
    'Cadence Studio - Morning Air.wav',
    'audio/wav'
  );

  assert.equal(result.title, 'Morning Air');
  assert.equal(result.artist, 'Cadence Studio');
  assert.equal(result.album, 'Single / Local Library');
  assert.equal(result.format, 'WAV');
  assert.ok(result.estimatedDuration !== undefined);
  assert.ok(Math.abs(result.estimatedDuration - 10) < 0.05);
});
