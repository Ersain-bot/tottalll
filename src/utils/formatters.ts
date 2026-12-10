import type { SupportedAudioFormat } from '../types/music';

const EXTENSION_FORMAT_MAP: Record<string, SupportedAudioFormat> = {
  mp3: 'MP3',
  wav: 'WAV',
  flac: 'FLAC',
  m4a: 'M4A',
  mp4: 'M4A',
  ogg: 'OGG',
  oga: 'OGG',
};

const MIME_FORMAT_MAP: Record<string, SupportedAudioFormat> = {
  'audio/mpeg': 'MP3',
  'audio/mp3': 'MP3',
  'audio/wav': 'WAV',
  'audio/wave': 'WAV',
  'audio/x-wav': 'WAV',
  'audio/flac': 'FLAC',
  'audio/x-flac': 'FLAC',
  'audio/mp4': 'M4A',
  'audio/m4a': 'M4A',
  'audio/x-m4a': 'M4A',
  'audio/aac': 'M4A',
  'audio/ogg': 'OGG',
  'application/ogg': 'OGG',
};

export const ACCEPTED_AUDIO_EXTENSIONS = '.mp3,.wav,.flac,.m4a,.ogg,audio/*';

export function detectAudioFormat(
  fileName: string,
  mimeType = ''
): SupportedAudioFormat | null {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (ext && EXTENSION_FORMAT_MAP[ext]) {
    return EXTENSION_FORMAT_MAP[ext];
  }
  const normalizedMime = mimeType.split(';')[0].trim().toLowerCase();
  if (normalizedMime && MIME_FORMAT_MAP[normalizedMime]) {
    return MIME_FORMAT_MAP[normalizedMime];
  }
  return null;
}

export function parseFilenameFallback(fileName: string): {
  title: string;
  artist: string;
} {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  const cleaned = withoutExt.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

  // Handle "Artist - Title" pattern (ignoring leading track numbers like "01 - Title")
  const separatorIndex = cleaned.indexOf(' - ');
  if (separatorIndex > 0) {
    const left = cleaned.slice(0, separatorIndex).trim();
    const right = cleaned.slice(separatorIndex + 3).trim();
    if (/^\d{1,3}$/.test(left) && right.length > 0) {
      return { title: right, artist: 'Unknown Artist' };
    }
    if (left.length > 0 && right.length > 0) {
      return { artist: left, title: right };
    }
  }

  return {
    title: cleaned || 'Untitled Track',
    artist: 'Unknown Artist',
  };
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function formatTotalDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '0 min';
  }
  if (seconds < 60) {
    return `${Math.round(seconds)} sec`;
  }
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIdx = 0;
  while (size >= 1024 && unitIdx < units.length - 1) {
    size /= 1024;
    unitIdx += 1;
  }
  return `${unitIdx === 0 ? size : size.toFixed(1)} ${units[unitIdx]}`;
}
