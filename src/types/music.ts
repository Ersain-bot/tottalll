export type SupportedAudioFormat = 'MP3' | 'WAV' | 'FLAC' | 'M4A' | 'OGG';

export type RepeatMode = 'off' | 'all' | 'one';

export type PlaybackRate = 0.75 | 1 | 1.25 | 1.5 | 2;

export type LibraryTab =
  | 'songs'
  | 'playlists'
  | 'artists'
  | 'albums'
  | 'favorites'
  | 'insights';

export type SortField = 'addedAt' | 'title' | 'artist' | 'duration' | 'playCount';

export type SortDirection = 'asc' | 'desc';

export type SleepTimerMode = 'off' | 'end_of_track' | '15' | '30' | '60';

export interface TrackMetadata {
  title: string;
  artist: string;
  album: string;
  duration: number; // seconds
  format: SupportedAudioFormat;
  coverArtDataUrl: string | null;
}

export interface TrackRecord extends TrackMetadata {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  addedAt: number; // epoch ms
  isFavorite: boolean;
  playCount: number;
  cloudOnly?: boolean; // true when synced from Firestore without local audio blob yet
}

export interface AudioBlobRecord {
  trackId: string;
  blob: Blob;
}

export interface PlaylistRecord {
  id: string;
  name: string;
  description: string;
  coverArtDataUrl: string | null;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ListeningEntryRecord {
  id: string;
  trackId: string;
  title: string;
  artist: string;
  duration: number;
  playedAt: number; // epoch ms
}

export interface UserPreferences {
  id: 'default';
  volume: number; // 0 to 1
  isMuted: boolean;
  repeatMode: RepeatMode;
  isShuffled: boolean;
  playbackRate: PlaybackRate;
  visualizerEnabled: boolean;
  lastPlayedTrackId: string | null;
}

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export type CloudSyncStatus = 'offline' | 'connecting' | 'synced' | 'error';

export interface ImportProgress {
  current: number;
  total: number;
  currentFileName: string;
  importedCount: number;
  duplicateCount: number;
  skippedCount: number;
}

export interface ImportSummary {
  importedCount: number;
  duplicateFiles: string[];
  skippedFiles: Array<{ name: string; reason: string }>;
  wasCancelled?: boolean;
}
