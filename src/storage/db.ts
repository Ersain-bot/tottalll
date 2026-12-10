import type {
  AudioBlobRecord,
  ListeningEntryRecord,
  PlaylistRecord,
  TrackRecord,
  UserPreferences,
} from '../types/music';

const DB_NAME = 'cadence_music_library_db';
const DB_VERSION = 2;

const STORES = {
  TRACKS: 'tracks',
  AUDIO_BLOBS: 'audioBlobs',
  PLAYLISTS: 'playlists',
  PREFERENCES: 'preferences',
  LISTENING_HISTORY: 'listeningHistory',
} as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: 'default',
  volume: 0.85,
  isMuted: false,
  repeatMode: 'off',
  isShuffled: false,
  playbackRate: 1,
  visualizerEnabled: true,
  lastPlayedTrackId: null,
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null;
      reject(new Error('IndexedDB is not available in this browser environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.TRACKS)) {
        const trackStore = db.createObjectStore(STORES.TRACKS, { keyPath: 'id' });
        trackStore.createIndex('addedAt', 'addedAt', { unique: false });
        trackStore.createIndex('title', 'title', { unique: false });
        trackStore.createIndex('artist', 'artist', { unique: false });
        trackStore.createIndex('album', 'album', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.AUDIO_BLOBS)) {
        db.createObjectStore(STORES.AUDIO_BLOBS, { keyPath: 'trackId' });
      }

      if (!db.objectStoreNames.contains(STORES.PLAYLISTS)) {
        const playlistStore = db.createObjectStore(STORES.PLAYLISTS, { keyPath: 'id' });
        playlistStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.PREFERENCES)) {
        db.createObjectStore(STORES.PREFERENCES, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.LISTENING_HISTORY)) {
        const historyStore = db.createObjectStore(STORES.LISTENING_HISTORY, {
          keyPath: 'id',
        });
        historyStore.createIndex('playedAt', 'playedAt', { unique: false });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open local database.'));
    };
  });

  return dbPromise;
}

function runTransaction<T>(
  storeNames: string | string[],
  mode: IDBTransactionMode,
  executor: (tx: IDBTransaction) => Promise<T> | T
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        let resultValue: T;

        tx.oncomplete = () => {
          resolve(resultValue);
        };
        tx.onerror = () => {
          reject(tx.error ?? new Error('IndexedDB transaction failed.'));
        };
        tx.onabort = () => {
          reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
        };

        Promise.resolve(executor(tx))
          .then((val) => {
            resultValue = val;
          })
          .catch((err) => {
            try {
              tx.abort();
            } catch {
              // ignore if already finished
            }
            reject(err);
          });
      })
  );
}

function wrapRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

// --- Tracks & Audio Blobs ---
export async function saveTrackWithBlob(
  track: TrackRecord,
  blob: Blob
): Promise<void> {
  await runTransaction([STORES.TRACKS, STORES.AUDIO_BLOBS], 'readwrite', async (tx) => {
    const trackStore = tx.objectStore(STORES.TRACKS);
    const blobStore = tx.objectStore(STORES.AUDIO_BLOBS);
    const blobRecord: AudioBlobRecord = { trackId: track.id, blob };
    await Promise.all([
      wrapRequest(trackStore.put(track)),
      wrapRequest(blobStore.put(blobRecord)),
    ]);
  });
}

export async function saveTrackRecord(track: TrackRecord): Promise<void> {
  await runTransaction(STORES.TRACKS, 'readwrite', async (tx) => {
    await wrapRequest(tx.objectStore(STORES.TRACKS).put(track));
  });
}

export async function saveTrackRecordsBatch(tracks: TrackRecord[]): Promise<void> {
  if (tracks.length === 0) return;
  await runTransaction(STORES.TRACKS, 'readwrite', (tx) => {
    const store = tx.objectStore(STORES.TRACKS);
    for (const track of tracks) {
      store.put(track);
    }
  });
}

export async function getAllTracks(): Promise<TrackRecord[]> {
  return runTransaction(STORES.TRACKS, 'readonly', async (tx) => {
    const store = tx.objectStore(STORES.TRACKS);
    const tracks = await wrapRequest(store.getAll() as IDBRequest<TrackRecord[]>);
    return tracks
      .map((t) => ({ ...t, playCount: t.playCount ?? 0 }))
      .sort((a, b) => b.addedAt - a.addedAt);
  });
}

export async function getAudioBlob(trackId: string): Promise<Blob | null> {
  return runTransaction(STORES.AUDIO_BLOBS, 'readonly', async (tx) => {
    const store = tx.objectStore(STORES.AUDIO_BLOBS);
    const record = await wrapRequest(
      store.get(trackId) as IDBRequest<AudioBlobRecord | undefined>
    );
    return record?.blob ?? null;
  });
}

/**
 * Fetches all stored audio blob trackIds using getAllKeys() so ZERO audio bytes
 * are loaded into RAM during startup hydration or cloud sync.
 */
export async function getExistingAudioBlobIds(): Promise<Set<string>> {
  return runTransaction(STORES.AUDIO_BLOBS, 'readonly', async (tx) => {
    const store = tx.objectStore(STORES.AUDIO_BLOBS);
    const keys = await wrapRequest(store.getAllKeys() as IDBRequest<IDBValidKey[]>);
    return new Set(keys.map((k) => String(k)));
  });
}

export async function hasAudioBlob(trackId: string): Promise<boolean> {
  return runTransaction(STORES.AUDIO_BLOBS, 'readonly', async (tx) => {
    const store = tx.objectStore(STORES.AUDIO_BLOBS);
    const key = await wrapRequest(store.getKey(trackId));
    return key !== undefined;
  });
}

export async function deleteTrackRecord(trackId: string): Promise<void> {
  await runTransaction([STORES.TRACKS, STORES.AUDIO_BLOBS], 'readwrite', async (tx) => {
    const trackStore = tx.objectStore(STORES.TRACKS);
    const blobStore = tx.objectStore(STORES.AUDIO_BLOBS);
    await Promise.all([
      wrapRequest(trackStore.delete(trackId)),
      wrapRequest(blobStore.delete(trackId)),
    ]);
  });
}

// --- Playlists ---
export async function getAllPlaylists(): Promise<PlaylistRecord[]> {
  return runTransaction(STORES.PLAYLISTS, 'readonly', async (tx) => {
    const list = await wrapRequest(
      tx.objectStore(STORES.PLAYLISTS).getAll() as IDBRequest<PlaylistRecord[]>
    );
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  });
}

export async function savePlaylistRecord(playlist: PlaylistRecord): Promise<void> {
  await runTransaction(STORES.PLAYLISTS, 'readwrite', async (tx) => {
    await wrapRequest(tx.objectStore(STORES.PLAYLISTS).put(playlist));
  });
}

export async function savePlaylistRecordsBatch(playlists: PlaylistRecord[]): Promise<void> {
  if (playlists.length === 0) return;
  await runTransaction(STORES.PLAYLISTS, 'readwrite', (tx) => {
    const store = tx.objectStore(STORES.PLAYLISTS);
    for (const pl of playlists) {
      store.put(pl);
    }
  });
}

export async function deletePlaylistRecord(playlistId: string): Promise<void> {
  await runTransaction(STORES.PLAYLISTS, 'readwrite', async (tx) => {
    await wrapRequest(tx.objectStore(STORES.PLAYLISTS).delete(playlistId));
  });
}

// --- Listening History ---
export async function getListeningHistory(limitCount = 50): Promise<ListeningEntryRecord[]> {
  return runTransaction(STORES.LISTENING_HISTORY, 'readonly', async (tx) => {
    const items = await wrapRequest(
      tx.objectStore(STORES.LISTENING_HISTORY).getAll() as IDBRequest<
        ListeningEntryRecord[]
      >
    );
    return items.sort((a, b) => b.playedAt - a.playedAt).slice(0, limitCount);
  });
}

export async function addListeningEntry(entry: ListeningEntryRecord): Promise<void> {
  await runTransaction(STORES.LISTENING_HISTORY, 'readwrite', async (tx) => {
    await wrapRequest(tx.objectStore(STORES.LISTENING_HISTORY).put(entry));
  });
}

// --- Preferences ---
export async function getPreferences(): Promise<UserPreferences> {
  return runTransaction(STORES.PREFERENCES, 'readonly', async (tx) => {
    const store = tx.objectStore(STORES.PREFERENCES);
    const saved = await wrapRequest(
      store.get('default') as IDBRequest<UserPreferences | undefined>
    );
    return saved ? { ...DEFAULT_PREFERENCES, ...saved } : DEFAULT_PREFERENCES;
  });
}

export async function savePreferences(
  partial: Partial<Omit<UserPreferences, 'id'>>
): Promise<UserPreferences> {
  const current = await getPreferences();
  const next: UserPreferences = { ...current, ...partial, id: 'default' };
  await runTransaction(STORES.PREFERENCES, 'readwrite', async (tx) => {
    const store = tx.objectStore(STORES.PREFERENCES);
    await wrapRequest(store.put(next));
  });
  return next;
}
