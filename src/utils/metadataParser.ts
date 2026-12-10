import type { TrackMetadata } from '../types/music';
import { detectAudioFormat, parseFilenameFallback } from './formatters';

interface ExtractedRawTags {
  title?: string;
  artist?: string;
  album?: string;
  coverArtDataUrl?: string | null;
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  const safeMime = mimeType && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';
  return `data:${safeMime};base64,${uint8ToBase64(bytes)}`;
}

function decodeAscii(bytes: Uint8Array): string {
  let result = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const code = bytes[i];
    if (code === 0) break;
    result += String.fromCharCode(code);
  }
  return result;
}

function decodeUtf16(bytes: Uint8Array, littleEndian: boolean): string {
  const codeUnits: number[] = [];
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const unit = littleEndian
      ? bytes[i] | (bytes[i + 1] << 8)
      : (bytes[i] << 8) | bytes[i + 1];
    if (unit === 0) break;
    codeUnits.push(unit);
  }
  return String.fromCharCode(...codeUnits);
}

function decodeId3Text(bytes: Uint8Array, encoding: number): string {
  if (bytes.length === 0) return '';
  // 0 = ISO-8859-1, 1 = UTF-16 with BOM, 2 = UTF-16BE without BOM, 3 = UTF-8
  if (encoding === 0) {
    const decoder = new TextDecoder('iso-8859-1');
    return decoder.decode(bytes).replace(/\0+$/, '').trim();
  }
  if (encoding === 1) {
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
      return decodeUtf16(bytes.subarray(2), true).trim();
    }
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
      return decodeUtf16(bytes.subarray(2), false).trim();
    }
    return decodeUtf16(bytes, true).trim();
  }
  if (encoding === 2) {
    return decodeUtf16(bytes, false).trim();
  }
  const decoder = new TextDecoder('utf-8');
  return decoder.decode(bytes).replace(/\0+$/, '').trim();
}

function readSynchsafeInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function parseApicFrame(payload: Uint8Array): string | null {
  if (payload.length < 4) return null;
  const encoding = payload[0];
  let cursor = 1;

  // Read null-terminated MIME type
  let mimeEnd = cursor;
  while (mimeEnd < payload.length && payload[mimeEnd] !== 0) {
    mimeEnd += 1;
  }
  const mimeType = decodeAscii(payload.subarray(cursor, mimeEnd)) || 'image/jpeg';
  cursor = mimeEnd + 1;
  if (cursor >= payload.length) return null;

  // Picture type byte
  cursor += 1;
  if (cursor >= payload.length) return null;

  // Skip null-terminated description
  if (encoding === 1 || encoding === 2) {
    while (cursor + 1 < payload.length) {
      if (payload[cursor] === 0 && payload[cursor + 1] === 0) {
        cursor += 2;
        break;
      }
      cursor += 2;
    }
  } else {
    while (cursor < payload.length && payload[cursor] !== 0) {
      cursor += 1;
    }
    cursor += 1;
  }

  if (cursor >= payload.length) return null;
  const imageBytes = payload.subarray(cursor);
  if (imageBytes.length < 16) return null;

  const resolvedMime =
    mimeType === 'JPG' || mimeType === 'jpg'
      ? 'image/jpeg'
      : mimeType === 'PNG' || mimeType === 'png'
        ? 'image/png'
        : mimeType;
  return bytesToDataUrl(imageBytes, resolvedMime);
}

function parseId3v2(bytes: Uint8Array): ExtractedRawTags | null {
  if (bytes.length < 10) return null;
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return null; // Not "ID3"
  }

  const majorVersion = bytes[3];
  const flags = bytes[5];
  const tagSize = readSynchsafeInt(bytes, 6);
  const tagEnd = Math.min(bytes.length, 10 + tagSize);

  let cursor = 10;
  // Skip extended header if present (bit 6)
  if ((flags & 0x40) !== 0 && cursor + 4 <= tagEnd) {
    const extSize =
      majorVersion === 4 ? readSynchsafeInt(bytes, cursor) : readUint32BE(bytes, cursor);
    cursor += majorVersion === 4 ? extSize : extSize + 4;
  }

  const tags: ExtractedRawTags = {};

  if (majorVersion === 2) {
    // ID3v2.2 uses 6-byte frame headers (3-char ID + 3-byte size)
    while (cursor + 6 <= tagEnd) {
      const frameId = decodeAscii(bytes.subarray(cursor, cursor + 3));
      if (!frameId || frameId.trim() === '') break;
      const frameSize =
        (bytes[cursor + 3] << 16) | (bytes[cursor + 4] << 8) | bytes[cursor + 5];
      cursor += 6;
      if (frameSize <= 0 || cursor + frameSize > tagEnd) break;

      const payload = bytes.subarray(cursor, cursor + frameSize);
      if (frameId === 'TT2') {
        tags.title = decodeId3Text(payload.subarray(1), payload[0]);
      } else if (frameId === 'TP1') {
        tags.artist = decodeId3Text(payload.subarray(1), payload[0]);
      } else if (frameId === 'TAL') {
        tags.album = decodeId3Text(payload.subarray(1), payload[0]);
      } else if (frameId === 'PIC' && payload.length > 6) {
        const format = decodeAscii(payload.subarray(1, 4)).toLowerCase();
        const mime = format === 'png' ? 'image/png' : 'image/jpeg';
        let imgStart = 5;
        while (imgStart < payload.length && payload[imgStart] !== 0) imgStart += 1;
        imgStart += 1;
        if (imgStart < payload.length) {
          tags.coverArtDataUrl = bytesToDataUrl(payload.subarray(imgStart), mime);
        }
      }
      cursor += frameSize;
    }
    return tags;
  }

  // ID3v2.3 / ID3v2.4 use 10-byte frame headers
  while (cursor + 10 <= tagEnd) {
    const frameId = decodeAscii(bytes.subarray(cursor, cursor + 4));
    if (!frameId || !/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      majorVersion === 4
        ? readSynchsafeInt(bytes, cursor + 4)
        : readUint32BE(bytes, cursor + 4);
    cursor += 10;

    if (frameSize <= 0 || cursor + frameSize > tagEnd) break;
    const payload = bytes.subarray(cursor, cursor + frameSize);

    if (frameId === 'TIT2' && payload.length > 1) {
      tags.title = decodeId3Text(payload.subarray(1), payload[0]);
    } else if (frameId === 'TPE1' && payload.length > 1) {
      tags.artist = decodeId3Text(payload.subarray(1), payload[0]);
    } else if (frameId === 'TALB' && payload.length > 1) {
      tags.album = decodeId3Text(payload.subarray(1), payload[0]);
    } else if (frameId === 'APIC' && !tags.coverArtDataUrl) {
      tags.coverArtDataUrl = parseApicFrame(payload);
    }

    cursor += frameSize;
  }

  return tags;
}

function parseVorbisCommentBlock(bytes: Uint8Array): ExtractedRawTags {
  const tags: ExtractedRawTags = {};
  const decoder = new TextDecoder('utf-8');
  if (bytes.length < 8) return tags;

  let cursor = 0;
  const vendorLen = readUint32LE(bytes, cursor);
  cursor += 4 + vendorLen;
  if (cursor + 4 > bytes.length) return tags;

  const commentCount = readUint32LE(bytes, cursor);
  cursor += 4;

  for (let i = 0; i < commentCount && cursor + 4 <= bytes.length; i += 1) {
    const len = readUint32LE(bytes, cursor);
    cursor += 4;
    if (cursor + len > bytes.length) break;
    const entry = decoder.decode(bytes.subarray(cursor, cursor + len));
    cursor += len;
    const eqIdx = entry.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = entry.slice(0, eqIdx).toUpperCase();
    const val = entry.slice(eqIdx + 1).trim();
    if (!val) continue;
    if (key === 'TITLE' && !tags.title) tags.title = val;
    if (key === 'ARTIST' && !tags.artist) tags.artist = val;
    if (key === 'ALBUM' && !tags.album) tags.album = val;
  }

  return tags;
}

function parseFlac(bytes: Uint8Array): ExtractedRawTags | null {
  if (
    bytes.length < 8 ||
    bytes[0] !== 0x66 ||
    bytes[1] !== 0x4c ||
    bytes[2] !== 0x61 ||
    bytes[3] !== 0x43
  ) {
    return null; // Not "fLaC"
  }

  let cursor = 4;
  const tags: ExtractedRawTags = {};

  while (cursor + 4 <= bytes.length) {
    const header = bytes[cursor];
    const isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const blockSize =
      (bytes[cursor + 1] << 16) | (bytes[cursor + 2] << 8) | bytes[cursor + 3];
    cursor += 4;

    if (cursor + blockSize > bytes.length) break;
    const block = bytes.subarray(cursor, cursor + blockSize);

    if (blockType === 4) {
      const vorbisTags = parseVorbisCommentBlock(block);
      if (vorbisTags.title) tags.title = vorbisTags.title;
      if (vorbisTags.artist) tags.artist = vorbisTags.artist;
      if (vorbisTags.album) tags.album = vorbisTags.album;
    } else if (blockType === 6 && !tags.coverArtDataUrl && block.length >= 32) {
      let p = 4; // skip picture type
      const mimeLen = readUint32BE(block, p);
      p += 4;
      const mime = decodeAscii(block.subarray(p, p + mimeLen));
      p += mimeLen;
      const descLen = readUint32BE(block, p);
      p += 4 + descLen + 16; // skip width, height, depth, colors
      if (p + 4 <= block.length) {
        const dataLen = readUint32BE(block, p);
        p += 4;
        if (p + dataLen <= block.length && dataLen > 0) {
          tags.coverArtDataUrl = bytesToDataUrl(block.subarray(p, p + dataLen), mime);
        }
      }
    }

    cursor += blockSize;
    if (isLast) break;
  }

  return tags;
}

function parseMp4Atoms(bytes: Uint8Array): ExtractedRawTags | null {
  if (bytes.length < 12) return null;
  const firstType = decodeAscii(bytes.subarray(4, 8));
  if (firstType !== 'ftyp' && firstType !== 'moov') return null;

  const decoder = new TextDecoder('utf-8');
  const tags: ExtractedRawTags = {};

  const walk = (start: number, end: number) => {
    let cursor = start;
    while (cursor + 8 <= end) {
      const size = readUint32BE(bytes, cursor);
      const type = decodeAscii(bytes.subarray(cursor + 4, cursor + 8));
      if (size < 8 || cursor + size > end) break;

      const contentStart = cursor + 8;
      const contentEnd = cursor + size;

      if (type === 'moov' || type === 'udta' || type === 'ilst') {
        walk(contentStart, contentEnd);
      } else if (type === 'meta') {
        // meta box has 4-byte version/flags before children
        if (contentStart + 4 < contentEnd) {
          walk(contentStart + 4, contentEnd);
        }
      } else if (type === '\xa9nam' || type === '\xa9ART' || type === '\xa9alb' || type === 'covr') {
        // Look inside for 'data' atom
        let inner = contentStart;
        while (inner + 8 <= contentEnd) {
          const innerSize = readUint32BE(bytes, inner);
          const innerType = decodeAscii(bytes.subarray(inner + 4, inner + 8));
          if (innerSize < 16 || inner + innerSize > contentEnd) break;
          if (innerType === 'data') {
            const dataType = readUint32BE(bytes, inner + 8);
            const payload = bytes.subarray(inner + 16, inner + innerSize);
            if (type === '\xa9nam') tags.title = decoder.decode(payload).trim();
            if (type === '\xa9ART') tags.artist = decoder.decode(payload).trim();
            if (type === '\xa9alb') tags.album = decoder.decode(payload).trim();
            if (type === 'covr' && !tags.coverArtDataUrl) {
              const mime = dataType === 14 ? 'image/png' : 'image/jpeg';
              tags.coverArtDataUrl = bytesToDataUrl(payload, mime);
            }
          }
          inner += innerSize;
        }
      }

      cursor += size;
    }
  };

  walk(0, bytes.length);
  return tags;
}

function parseOggVorbis(bytes: Uint8Array): ExtractedRawTags | null {
  if (bytes.length < 32) return null;
  if (decodeAscii(bytes.subarray(0, 4)) !== 'OggS') return null;

  // Locate "\x03vorbis" comment header within first 64KB
  const searchLimit = Math.min(bytes.length, 65536);
  for (let i = 0; i + 7 < searchLimit; i += 1) {
    if (
      bytes[i] === 0x03 &&
      bytes[i + 1] === 0x76 &&
      bytes[i + 2] === 0x6f &&
      bytes[i + 3] === 0x72 &&
      bytes[i + 4] === 0x62 &&
      bytes[i + 5] === 0x69 &&
      bytes[i + 6] === 0x73
    ) {
      return parseVorbisCommentBlock(bytes.subarray(i + 7, searchLimit));
    }
  }
  return null;
}

function parseWavDuration(bytes: Uint8Array): number | null {
  if (bytes.length < 44) return null;
  if (
    decodeAscii(bytes.subarray(0, 4)) !== 'RIFF' ||
    decodeAscii(bytes.subarray(8, 12)) !== 'WAVE'
  ) {
    return null;
  }

  let cursor = 12;
  let byteRate = 0;
  let dataSize = 0;

  while (cursor + 8 <= bytes.length) {
    const chunkId = decodeAscii(bytes.subarray(cursor, cursor + 4));
    const chunkSize = readUint32LE(bytes, cursor + 4);
    cursor += 8;

    if (chunkId === 'fmt ' && cursor + 12 <= bytes.length) {
      byteRate = readUint32LE(bytes, cursor + 8);
    } else if (chunkId === 'data') {
      dataSize = chunkSize;
      break;
    }
    cursor += chunkSize + (chunkSize % 2);
  }

  if (byteRate > 0 && dataSize > 0) {
    return dataSize / byteRate;
  }
  return null;
}

export function extractMetadataFromBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  mimeType = ''
): Omit<TrackMetadata, 'duration'> & { estimatedDuration?: number } {
  const bytes = new Uint8Array(buffer);
  const format = detectAudioFormat(fileName, mimeType) ?? 'MP3';
  const fallback = parseFilenameFallback(fileName);

  const parsed =
    parseId3v2(bytes) ??
    parseFlac(bytes) ??
    parseMp4Atoms(bytes) ??
    parseOggVorbis(bytes) ??
    {};

  const wavDuration = format === 'WAV' ? parseWavDuration(bytes) : null;

  return {
    title: parsed.title || fallback.title,
    artist: parsed.artist || fallback.artist,
    album: parsed.album || 'Single / Local Library',
    format,
    coverArtDataUrl: parsed.coverArtDataUrl ?? null,
    estimatedDuration: wavDuration ?? undefined,
  };
}

let sharedProbeAudio: HTMLAudioElement | null = null;

function getSharedProbeAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!sharedProbeAudio) {
    sharedProbeAudio = new Audio();
    sharedProbeAudio.preload = 'metadata';
  }
  return sharedProbeAudio;
}

function probeAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const audio = getSharedProbeAudio();
    if (!audio || typeof URL === 'undefined') {
      resolve(0);
      return;
    }

    const objectUrl = URL.createObjectURL(file);

    let settled = false;
    const finish = (value: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('error', onError);
      // Properly release the underlying Chromium WebMediaPlayer slot
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(objectUrl);
      resolve(Number.isFinite(value) && value > 0 ? value : 0);
    };

    const onLoaded = () => finish(audio.duration);
    const onError = () => finish(0);
    const timeoutId = setTimeout(() => finish(0), 3000);

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('error', onError);
    audio.src = objectUrl;
  });
}

function compactCoverDataUrl(dataUrl: string | null): Promise<string | null> {
  if (!dataUrl || typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(dataUrl);
  }
  // Small covers (< 28 KB base64) don't need canvas re-encoding
  if (dataUrl.length < 36000) {
    return Promise.resolve(dataUrl);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function extractTrackMetadata(file: File): Promise<TrackMetadata> {
  // Read up to first 2 MB for tag headers & embedded cover art (or full file if smaller)
  const headerSlice = file.slice(0, Math.min(file.size, 2 * 1024 * 1024));
  const buffer = await headerSlice.arrayBuffer();
  const parsed = extractMetadataFromBuffer(buffer, file.name, file.type);

  const durationPromise =
    parsed.estimatedDuration && parsed.estimatedDuration > 0
      ? Promise.resolve(parsed.estimatedDuration)
      : probeAudioDuration(file);

  const [duration, compactCover] = await Promise.all([
    durationPromise,
    compactCoverDataUrl(parsed.coverArtDataUrl),
  ]);

  return {
    title: parsed.title,
    artist: parsed.artist,
    album: parsed.album,
    duration,
    format: parsed.format,
    coverArtDataUrl: compactCover,
  };
}
