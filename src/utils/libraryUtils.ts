import type {
  RepeatMode,
  SortDirection,
  SortField,
  TrackRecord,
} from '../types/music';

export interface TrackGroup {
  name: string;
  subtitle: string;
  trackCount: number;
  totalDuration: number;
  coverArtDataUrl: string | null;
  tracks: TrackRecord[];
}

export function clampString(value: string, maxLen: number, fallback = ''): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function filterAndSortTracks(
  tracks: TrackRecord[],
  searchQuery: string,
  sortBy: SortField,
  sortDir: SortDirection
): TrackRecord[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? tracks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
      )
    : [...tracks];

  const dirMultiplier = sortDir === 'asc' ? 1 : -1;

  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'title':
        return a.title.localeCompare(b.title) * dirMultiplier;
      case 'artist':
        return a.artist.localeCompare(b.artist) * dirMultiplier;
      case 'duration':
        return (a.duration - b.duration) * dirMultiplier;
      case 'playCount':
        return ((a.playCount ?? 0) - (b.playCount ?? 0)) * dirMultiplier;
      case 'addedAt':
      default:
        return (a.addedAt - b.addedAt) * dirMultiplier;
    }
  });

  return filtered;
}

export function groupTracksByArtist(tracks: TrackRecord[]): TrackGroup[] {
  const map = new Map<string, TrackRecord[]>();
  for (const track of tracks) {
    const key = track.artist || 'Unknown Artist';
    const list = map.get(key) ?? [];
    list.push(track);
    map.set(key, list);
  }

  return Array.from(map.entries())
    .map(([artist, items]) => {
      const albums = new Set(items.map((t) => t.album));
      return {
        name: artist,
        subtitle: `${albums.size} ${albums.size === 1 ? 'album' : 'albums'}`,
        trackCount: items.length,
        totalDuration: items.reduce((sum, t) => sum + (t.duration || 0), 0),
        coverArtDataUrl: items.find((t) => t.coverArtDataUrl)?.coverArtDataUrl ?? null,
        tracks: items,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function groupTracksByAlbum(tracks: TrackRecord[]): TrackGroup[] {
  const map = new Map<string, TrackRecord[]>();
  for (const track of tracks) {
    const key = track.album || 'Single / Local Library';
    const list = map.get(key) ?? [];
    list.push(track);
    map.set(key, list);
  }

  return Array.from(map.entries())
    .map(([album, items]) => {
      const artists = Array.from(new Set(items.map((t) => t.artist)));
      return {
        name: album,
        subtitle: artists.length === 1 ? artists[0] : 'Various Artists',
        trackCount: items.length,
        totalDuration: items.reduce((sum, t) => sum + (t.duration || 0), 0),
        coverArtDataUrl: items.find((t) => t.coverArtDataUrl)?.coverArtDataUrl ?? null,
        tracks: items,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function reorderList<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function computeNextTrackIndex(params: {
  currentIndex: number;
  length: number;
  isShuffled: boolean;
  repeatMode: RepeatMode;
  direction: 'next' | 'prev';
  randomFn?: () => number;
}): number | null {
  const {
    currentIndex,
    length,
    isShuffled,
    repeatMode,
    direction,
    randomFn = Math.random,
  } = params;

  if (length <= 0) return null;
  if (repeatMode === 'one') return currentIndex >= 0 ? currentIndex : 0;

  if (isShuffled && length > 1 && direction === 'next') {
    let candidate = Math.floor(randomFn() * length);
    if (candidate === currentIndex) {
      candidate = (currentIndex + 1) % length;
    }
    return candidate;
  }

  if (direction === 'next') {
    const nextIdx = currentIndex + 1;
    if (nextIdx < length) return nextIdx;
    return repeatMode === 'all' ? 0 : null;
  }

  const prevIdx = currentIndex - 1;
  if (prevIdx >= 0) return prevIdx;
  return repeatMode === 'all' ? length - 1 : 0;
}
