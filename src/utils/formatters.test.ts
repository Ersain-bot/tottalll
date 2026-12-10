import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectAudioFormat,
  formatDuration,
  formatFileSize,
  formatTotalDuration,
  parseFilenameFallback,
} from './formatters';

test('detectAudioFormat validates supported extensions and MIME types', () => {
  assert.equal(detectAudioFormat('song.mp3'), 'MP3');
  assert.equal(detectAudioFormat('track.FLAC'), 'FLAC');
  assert.equal(detectAudioFormat('recording.wav'), 'WAV');
  assert.equal(detectAudioFormat('voice.m4a'), 'M4A');
  assert.equal(detectAudioFormat('ambient.ogg'), 'OGG');
  assert.equal(detectAudioFormat('unknown', 'audio/mpeg'), 'MP3');
  assert.equal(detectAudioFormat('notes.txt', 'text/plain'), null);
  assert.equal(detectAudioFormat('cover.jpg', 'image/jpeg'), null);
});

test('parseFilenameFallback extracts artist and title cleanly', () => {
  assert.deepEqual(parseFilenameFallback('Bonobo - Kerala.mp3'), {
    artist: 'Bonobo',
    title: 'Kerala',
  });
  assert.deepEqual(parseFilenameFallback('01 - Midnight_Echo.flac'), {
    artist: 'Unknown Artist',
    title: 'Midnight Echo',
  });
  assert.deepEqual(parseFilenameFallback('Demo_Track.wav'), {
    artist: 'Unknown Artist',
    title: 'Demo Track',
  });
});

test('formatDuration formats seconds into M:SS and H:MM:SS', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(9), '0:09');
  assert.equal(formatDuration(185), '3:05');
  assert.equal(formatDuration(3661), '1:01:01');
  assert.equal(formatDuration(NaN), '0:00');
});

test('formatTotalDuration and formatFileSize format summary strings', () => {
  assert.equal(formatTotalDuration(45), '45 sec');
  assert.equal(formatTotalDuration(720), '12 min');
  assert.equal(formatTotalDuration(5400), '1 hr 30 min');
  assert.equal(formatFileSize(1024 * 1024 * 4.5), '4.5 MB');
});
