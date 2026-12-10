import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addTrackToDuplicateIndex,
  createDuplicateLookupIndex,
  isDuplicateFileInIndex,
  isDuplicateTrackInIndex,
} from './deduplication';

const EXISTING = [
  {
    fileName: 'Solstice Prelude.wav',
    fileSize: 793844,
    title: 'Solstice Prelude',
    artist: 'Cadence Studio',
    duration: 18,
  },
];

test('isDuplicateFileInIndex blocks identical file name and size regardless of case/spacing', () => {
  const index = createDuplicateLookupIndex(EXISTING);
  assert.equal(isDuplicateFileInIndex(index, '  solstice  prelude.wav ', 793844), true);
  assert.equal(isDuplicateFileInIndex(index, 'Solstice Prelude.wav', 999999), false);
  assert.equal(isDuplicateFileInIndex(index, 'Amber Drift.wav', 793844), false);
});

test('isDuplicateTrackInIndex blocks second copy of same song even with renamed file', () => {
  const index = createDuplicateLookupIndex(EXISTING);
  assert.equal(
    isDuplicateTrackInIndex(index, {
      fileName: 'Solstice Prelude (copy).mp3',
      fileSize: 320000,
      title: 'solstice prelude',
      artist: 'Cadence Studio',
      duration: 18.4,
    }),
    true
  );
});

test('isDuplicateTrackInIndex allows distinct songs by the same artist', () => {
  const index = createDuplicateLookupIndex(EXISTING);
  assert.equal(
    isDuplicateTrackInIndex(index, {
      fileName: 'Amber Drift.wav',
      fileSize: 970244,
      title: 'Amber Drift',
      artist: 'Cadence Studio',
      duration: 22,
    }),
    false
  );
});

test('addTrackToDuplicateIndex catches duplicates inside the same import batch', () => {
  const index = createDuplicateLookupIndex([]);
  const songA = {
    fileName: 'Music A.mp3',
    fileSize: 512000,
    title: 'Music A',
    artist: 'Artist One',
    duration: 180,
  };

  assert.equal(isDuplicateTrackInIndex(index, songA), false);
  addTrackToDuplicateIndex(index, songA);
  assert.equal(isDuplicateTrackInIndex(index, songA), true);
  assert.equal(
    isDuplicateTrackInIndex(index, {
      ...songA,
      fileName: 'Music A duplicate.flac',
      fileSize: 2048000,
    }),
    true
  );
});
