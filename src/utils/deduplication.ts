import type { TrackRecord } from '../types/music';

/**
 * Normalizes a text field for case- and whitespace-insensitive duplicate comparisons.
 */
export function normalizeTrackKeyPart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Fast file-level fingerprint checked BEFORE parsing file bytes or decoding audio.
 */
export function buildFileFingerprint(fileName: string, fileSize: number): string {
  return `${normalizeTrackKeyPart(fileName)}::${Math.max(0, Math.floor(fileSize))}`;
}

/**
 * Metadata fingerprint representing a song's identity (title + artist).
 */
export function buildMetadataKey(title: string, artist: string): string {
  return `${normalizeTrackKeyPart(title)}::${normalizeTrackKeyPart(artist)}`;
}

export interface DuplicateLookupIndex {
  fileFingerprints: Set<string>;
  tracksByMetaKey: Map<string, Array<{ duration: number; fileSize: number }>>;
}

/**
 * Builds an O(1) lookup index from the current library for instant duplicate checks
 * even with thousands of tracks.
 */
export function createDuplicateLookupIndex(
  existingTracks: ReadonlyArray<
    Pick<TrackRecord, 'fileName' | 'fileSize' | 'title' | 'artist' | 'duration'>
  >
): DuplicateLookupIndex {
  const fileFingerprints = new Set<string>();
  const tracksByMetaKey = new Map<
    string,
    Array<{ duration: number; fileSize: number }>
  >();

  for (const track of existingTracks) {
    fileFingerprints.add(buildFileFingerprint(track.fileName, track.fileSize));
    const metaKey = buildMetadataKey(track.title, track.artist);
    const list = tracksByMetaKey.get(metaKey);
    const entry = { duration: track.duration || 0, fileSize: track.fileSize || 0 };
    if (list) {
      list.push(entry);
    } else {
      tracksByMetaKey.set(metaKey, [entry]);
    }
  }

  return { fileFingerprints, tracksByMetaKey };
}

/**
 * Checks whether a raw File already exists in the index by exact normalized name + size.
 */
export function isDuplicateFileInIndex(
  index: DuplicateLookupIndex,
  fileName: string,
  fileSize: number
): boolean {
  return index.fileFingerprints.has(buildFileFingerprint(fileName, fileSize));
}

/**
 * Checks whether extracted track metadata matches an existing track in the index.
 * Blocks adding a second copy of the same song (same normalized title + artist, and
 * matching duration within 2s or matching size or unknown duration).
 */
export function isDuplicateTrackInIndex(
  index: DuplicateLookupIndex,
  candidate: {
    fileName: string;
    fileSize: number;
    title: string;
    artist: string;
    duration: number;
  }
): boolean {
  if (isDuplicateFileInIndex(index, candidate.fileName, candidate.fileSize)) {
    return true;
  }

  const metaKey = buildMetadataKey(candidate.title, candidate.artist);
  const existing = index.tracksByMetaKey.get(metaKey);
  if (!existing || existing.length === 0) {
    return false;
  }

  for (const item of existing) {
    if (candidate.fileSize > 0 && item.fileSize === candidate.fileSize) {
      return true;
    }
    if (candidate.duration === 0 || item.duration === 0) {
      return true;
    }
    if (Math.abs(candidate.duration - item.duration) <= 2.0) {
      return true;
    }
  }

  return false;
}

/**
 * Registers a newly accepted track into the mutable lookup index so duplicates
 * within the same import batch are also blocked immediately.
 */
export function addTrackToDuplicateIndex(
  index: DuplicateLookupIndex,
  track: {
    fileName: string;
    fileSize: number;
    title: string;
    artist: string;
    duration: number;
  }
): void {
  index.fileFingerprints.add(buildFileFingerprint(track.fileName, track.fileSize));
  const metaKey = buildMetadataKey(track.title, track.artist);
  const entry = { duration: track.duration || 0, fileSize: track.fileSize || 0 };
  const list = index.tracksByMetaKey.get(metaKey);
  if (list) {
    list.push(entry);
  } else {
    index.tracksByMetaKey.set(metaKey, [entry]);
  }
}
