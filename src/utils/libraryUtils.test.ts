import test from 'node:test';
import assert from 'node:assert/strict';
import type { TrackRecord } from '../types/music';
import {
  computeNextTrackIndex,
  filterAndSortTracks,
  groupTracksByAlbum,
  groupTracksByArtist,
  reorderList,
} from './libraryUtils';

const MOCK_TRACKS: TrackRecord[] = [
  {
    id: 't1',
    title: 'Zephyr',
    artist: 'Beta',
    album: 'Horizons',
    duration: 210,
    format: 'MP3',
    coverArtDataUrl: null,
    fileName: 'zephyr.mp3',
    mimeType: 'audio/mpeg',
    fileSize: 4000,
    addedAt: 100,
    isFavorite: false,
    playCount: 5,
  },
  {
    id: 't2',
    title: 'Aurora',
    artist: 'Alpha',
    album: 'Horizons',
    duration: 120,
    format: 'FLAC',
    coverArtDataUrl: 'data:image/png;base64,abc',
    fileName: 'aurora.flac',
    mimeType: 'audio/flac',
    fileSize: 9000,
    addedAt: 300,
    isFavorite: true,
    playCount: 12,
  },
  {
    id: 't3',
    title: 'Nocturne',
    artist: 'Alpha',
    album: 'Nightfall',
    duration: 180,
    format: 'WAV',
    coverArtDataUrl: null,
    fileName: 'nocturne.wav',
    mimeType: 'audio/wav',
    fileSize: 7000,
    addedAt: 200,
    isFavorite: true,
    playCount: 2,
  },
];

test('filterAndSortTracks searches across title, artist, album and sorts properly', () => {
  const searched = filterAndSortTracks(MOCK_TRACKS, 'alpha', 'title', 'asc');
  assert.deepEqual(
    searched.map((t) => t.id),
    ['t2', 't3']
  );

  const byPlayCount = filterAndSortTracks(MOCK_TRACKS, '', 'playCount', 'desc');
  assert.deepEqual(
    byPlayCount.map((t) => t.id),
    ['t2', 't1', 't3']
  );
});

test('groupTracksByArtist and groupTracksByAlbum aggregate counts and durations', () => {
  const artists = groupTracksByArtist(MOCK_TRACKS);
  assert.equal(artists.length, 2);
  assert.equal(artists[0].name, 'Alpha');
  assert.equal(artists[0].trackCount, 2);
  assert.equal(artists[0].totalDuration, 300);

  const albums = groupTracksByAlbum(MOCK_TRACKS);
  assert.equal(albums.length, 2);
  assert.equal(albums[0].name, 'Horizons');
  assert.equal(albums[0].subtitle, 'Various Artists');
});

test('reorderList moves items without mutating original array', () => {
  const orig = ['a', 'b', 'c', 'd'];
  const moved = reorderList(orig, 3, 1);
  assert.deepEqual(moved, ['a', 'd', 'b', 'c']);
  assert.deepEqual(orig, ['a', 'b', 'c', 'd']);
});

test('computeNextTrackIndex handles repeat off, repeat all, repeat one, and shuffle', () => {
  assert.equal(
    computeNextTrackIndex({
      currentIndex: 2,
      length: 3,
      isShuffled: false,
      repeatMode: 'off',
      direction: 'next',
    }),
    null
  );

  assert.equal(
    computeNextTrackIndex({
      currentIndex: 2,
      length: 3,
      isShuffled: false,
      repeatMode: 'all',
      direction: 'next',
    }),
    0
  );

  assert.equal(
    computeNextTrackIndex({
      currentIndex: 1,
      length: 3,
      isShuffled: true,
      repeatMode: 'one',
      direction: 'next',
    }),
    1
  );

  assert.equal(
    computeNextTrackIndex({
      currentIndex: 1,
      length: 3,
      isShuffled: true,
      repeatMode: 'off',
      direction: 'next',
      randomFn: () => 0.4, // floor(0.4 * 3) === 1 -> collides with currentIndex -> advances to 2
    }),
    2
  );
});
