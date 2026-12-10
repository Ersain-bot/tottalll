import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  ListeningEntryRecord,
  PlaylistRecord,
  TrackRecord,
  UserPreferences,
} from '../types/music';
import { clampString } from '../utils/libraryUtils';
import { OperationType, db, handleFirestoreError } from './firebase';

function timestampToMs(val: unknown, fallback = Date.now()): number {
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  return fallback;
}

export async function syncTrackToCloud(
  uid: string,
  track: TrackRecord,
  isNew = false
): Promise<void> {
  const path = `users/${uid}/tracks/${track.id}`;
  try {
    const ref = doc(db, 'users', uid, 'tracks', track.id);
    const payloadBase = {
      ownerId: uid,
      title: clampString(track.title, 200, 'Untitled Track'),
      artist: clampString(track.artist, 200, 'Unknown Artist'),
      album: clampString(track.album, 200, 'Single / Local Library'),
      duration: Math.max(0, Math.min(86400, Number(track.duration) || 0)),
      format: track.format,
      fileName: clampString(track.fileName, 255, 'audio.mp3'),
      fileSize: Math.max(0, Number(track.fileSize) || 0),
      isFavorite: Boolean(track.isFavorite),
      playCount: Math.max(0, Math.floor(track.playCount ?? 0)),
      addedAt: Math.max(0, track.addedAt || Date.now()),
    };

    if (isNew) {
      await setDoc(ref, {
        ...payloadBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...payloadBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: payloadBase.title,
        artist: payloadBase.artist,
        album: payloadBase.album,
        duration: payloadBase.duration,
        format: payloadBase.format,
        fileName: payloadBase.fileName,
        fileSize: payloadBase.fileSize,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudTrackMetadata(
  uid: string,
  trackId: string,
  patch: { title: string; artist: string; album: string }
): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      title: clampString(patch.title, 200, 'Untitled Track'),
      artist: clampString(patch.artist, 200, 'Unknown Artist'),
      album: clampString(patch.album, 200, 'Single / Local Library'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudTrackFavorite(
  uid: string,
  trackId: string,
  isFavorite: boolean
): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      isFavorite: Boolean(isFavorite),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudTrackPlayCount(
  uid: string,
  trackId: string,
  playCount: number
): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      playCount: Math.max(0, Math.floor(playCount)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudTrack(uid: string, trackId: string): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tracks', trackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudPlaylist(
  uid: string,
  playlist: PlaylistRecord
): Promise<void> {
  const path = `users/${uid}/playlists/${playlist.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'playlists', playlist.id), {
      ownerId: uid,
      name: clampString(playlist.name, 120, 'Untitled Playlist'),
      description: clampString(playlist.description || '', 300, ''),
      trackIds: playlist.trackIds.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPlaylistMeta(
  uid: string,
  playlistId: string,
  patch: { name: string; description: string }
): Promise<void> {
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'playlists', playlistId), {
      name: clampString(patch.name, 120, 'Untitled Playlist'),
      description: clampString(patch.description || '', 300, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudPlaylistTracks(
  uid: string,
  playlistId: string,
  trackIds: string[]
): Promise<void> {
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'playlists', playlistId), {
      trackIds: trackIds.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPlaylist(
  uid: string,
  playlistId: string
): Promise<void> {
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'playlists', playlistId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncPreferencesToCloud(
  uid: string,
  prefs: UserPreferences
): Promise<void> {
  const path = `users/${uid}/preferences/default`;
  try {
    const ref = doc(db, 'users', uid, 'preferences', 'default');
    const existingSnap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      volume: Math.max(0, Math.min(1, prefs.volume)),
      isMuted: Boolean(prefs.isMuted),
      repeatMode: prefs.repeatMode,
      isShuffled: Boolean(prefs.isShuffled),
      playbackRate: Math.max(0.5, Math.min(2.5, prefs.playbackRate)),
      visualizerEnabled: Boolean(prefs.visualizerEnabled),
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        volume: payload.volume,
        isMuted: payload.isMuted,
        repeatMode: payload.repeatMode,
        isShuffled: payload.isShuffled,
        playbackRate: payload.playbackRate,
        visualizerEnabled: payload.visualizerEnabled,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function logListeningEventToCloud(
  uid: string,
  entry: ListeningEntryRecord
): Promise<void> {
  const path = `users/${uid}/listeningHistory/${entry.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'listeningHistory', entry.id), {
      ownerId: uid,
      trackId: entry.trackId,
      title: clampString(entry.title, 200, 'Untitled Track'),
      artist: clampString(entry.artist, 200, 'Unknown Artist'),
      duration: Math.max(0, Math.min(86400, Number(entry.duration) || 0)),
      playedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface CloudSyncCallbacks {
  onTracks: (tracks: Array<Omit<TrackRecord, 'mimeType' | 'coverArtDataUrl'>>) => void;
  onPlaylists: (playlists: Array<Omit<PlaylistRecord, 'coverArtDataUrl'>>) => void;
  onPreferences: (prefs: Partial<UserPreferences>) => void;
  onHistory: (entries: ListeningEntryRecord[]) => void;
  onError: (error: unknown) => void;
}

export function subscribeToUserCloudData(
  uid: string,
  callbacks: CloudSyncCallbacks
): Unsubscribe {
  const tracksPath = `users/${uid}/tracks`;
  const playlistsPath = `users/${uid}/playlists`;
  const prefsPath = `users/${uid}/preferences/default`;
  const historyPath = `users/${uid}/listeningHistory`;

  const unsubTracks = onSnapshot(
    query(collection(db, 'users', uid, 'tracks'), orderBy('addedAt', 'desc'), limit(500)),
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || 'Untitled Track'),
          artist: String(data.artist || 'Unknown Artist'),
          album: String(data.album || 'Single / Local Library'),
          duration: Number(data.duration || 0),
          format: data.format,
          fileName: String(data.fileName || 'audio.mp3'),
          fileSize: Number(data.fileSize || 0),
          addedAt: Number(data.addedAt || Date.now()),
          isFavorite: Boolean(data.isFavorite),
          playCount: Number(data.playCount || 0),
        };
      });
      callbacks.onTracks(items);
    },
    (error) => {
      callbacks.onError(error);
      handleFirestoreError(error, OperationType.LIST, tracksPath);
    }
  );

  const unsubPlaylists = onSnapshot(
    query(
      collection(db, 'users', uid, 'playlists'),
      orderBy('updatedAt', 'desc'),
      limit(50)
    ),
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || 'Untitled Playlist'),
          description: String(data.description || ''),
          trackIds: Array.isArray(data.trackIds) ? data.trackIds.map(String) : [],
          createdAt: timestampToMs(data.createdAt),
          updatedAt: timestampToMs(data.updatedAt),
        };
      });
      callbacks.onPlaylists(items);
    },
    (error) => {
      callbacks.onError(error);
      handleFirestoreError(error, OperationType.LIST, playlistsPath);
    }
  );

  const unsubPrefs = onSnapshot(
    doc(db, 'users', uid, 'preferences', 'default'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      callbacks.onPreferences({
        volume: typeof data.volume === 'number' ? data.volume : 0.85,
        isMuted: Boolean(data.isMuted),
        repeatMode: data.repeatMode || 'off',
        isShuffled: Boolean(data.isShuffled),
        playbackRate: data.playbackRate || 1,
        visualizerEnabled:
          typeof data.visualizerEnabled === 'boolean' ? data.visualizerEnabled : true,
      });
    },
    (error) => {
      callbacks.onError(error);
      handleFirestoreError(error, OperationType.GET, prefsPath);
    }
  );

  const unsubHistory = onSnapshot(
    query(
      collection(db, 'users', uid, 'listeningHistory'),
      orderBy('playedAt', 'desc'),
      limit(30)
    ),
    (snapshot) => {
      const items: ListeningEntryRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          trackId: String(data.trackId || ''),
          title: String(data.title || 'Untitled Track'),
          artist: String(data.artist || 'Unknown Artist'),
          duration: Number(data.duration || 0),
          playedAt: timestampToMs(data.playedAt),
        };
      });
      callbacks.onHistory(items);
    },
    (error) => {
      callbacks.onError(error);
      handleFirestoreError(error, OperationType.LIST, historyPath);
    }
  );

  return () => {
    unsubTracks();
    unsubPlaylists();
    unsubPrefs();
    unsubHistory();
  };
}
