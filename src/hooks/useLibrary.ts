import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  createCloudPlaylist,
  deleteCloudPlaylist,
  deleteCloudTrack,
  logListeningEventToCloud,
  subscribeToUserCloudData,
  syncTrackToCloud,
  updateCloudPlaylistMeta,
  updateCloudPlaylistTracks,
  updateCloudTrackFavorite,
  updateCloudTrackMetadata,
  updateCloudTrackPlayCount,
} from '../cloud/cloudSync';
import {
  addListeningEntry,
  deletePlaylistRecord,
  deleteTrackRecord,
  getAllPlaylists,
  getAllTracks,
  getExistingAudioBlobIds,
  getListeningHistory,
  savePlaylistRecord,
  savePlaylistRecordsBatch,
  saveTrackRecord,
  saveTrackRecordsBatch,
  saveTrackWithBlob,
} from '../storage/db';
import type {
  CloudSyncStatus,
  ImportProgress,
  ImportSummary,
  ListeningEntryRecord,
  PlaylistRecord,
  TrackRecord,
  UserPreferences,
} from '../types/music';
import {
  addTrackToDuplicateIndex,
  createDuplicateLookupIndex,
  isDuplicateFileInIndex,
  isDuplicateTrackInIndex,
} from '../utils/deduplication';
import { detectAudioFormat } from '../utils/formatters';
import { clampString, reorderList } from '../utils/libraryUtils';
import { extractTrackMetadata } from '../utils/metadataParser';
import { createSampleAudioFiles } from '../utils/sampleAudio';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Yields briefly to the browser event loop between sequential file imports
 * so the UI paints each newly added track and garbage-collects buffers smoothly.
 */
function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => setTimeout(resolve, 0));
    } else {
      setTimeout(resolve, 16);
    }
  });
}

interface UseLibraryOptions {
  user: User | null;
  authReady: boolean;
  onCloudStatusChange: (status: CloudSyncStatus) => void;
  onCloudPreferencesLoaded?: (prefs: Partial<UserPreferences>) => void;
}

export function useLibrary({
  user,
  authReady,
  onCloudStatusChange,
  onCloudPreferencesLoaded,
}: UseLibraryOptions) {
  const [tracks, setTracks] = useState<TrackRecord[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistRecord[]>([]);
  const [listeningHistory, setListeningHistory] = useState<ListeningEntryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [lastImportSummary, setLastImportSummary] = useState<ImportSummary | null>(null);

  const tracksRef = useRef<TrackRecord[]>([]);
  const playlistsRef = useRef<PlaylistRecord[]>([]);
  const syncedUidRef = useRef<string | null>(null);
  const onCloudPrefsRef = useRef(onCloudPreferencesLoaded);
  onCloudPrefsRef.current = onCloudPreferencesLoaded;

  // Sequential import queue controls
  const isImportingRef = useRef(false);
  const pendingFilesRef = useRef<File[]>([]);
  const cancelImportRef = useRef(false);
  const uidRef = useRef<string | null>(null);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    playlistsRef.current = playlists;
  }, [playlists]);

  // Initial local IndexedDB hydration (zero audio blob bytes loaded into RAM)
  const loadLocalLibrary = useCallback(async () => {
    setIsLoading(true);
    setLibraryError(null);
    try {
      const [localTracks, existingBlobIds, localPlaylists, localHistory] =
        await Promise.all([
          getAllTracks(),
          getExistingAudioBlobIds(),
          getAllPlaylists(),
          getListeningHistory(50),
        ]);

      const verifiedTracks = localTracks.map((track) => ({
        ...track,
        cloudOnly: !existingBlobIds.has(track.id),
      }));

      tracksRef.current = verifiedTracks;
      setTracks(verifiedTracks);
      setPlaylists(localPlaylists);
      setListeningHistory(localHistory);
    } catch (err) {
      setLibraryError(
        err instanceof Error ? err.message : 'Unable to load tracks from local storage.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLocalLibrary();
  }, [loadLocalLibrary]);

  // Live Firestore Cloud Sync subscription when authenticated
  const uid = user?.emailVerified ? user.uid : null;
  uidRef.current = uid;

  useEffect(() => {
    if (!authReady || !uid) {
      syncedUidRef.current = null;
      return;
    }

    let cancelled = false;
    onCloudStatusChange('connecting');

    const unsubscribe = subscribeToUserCloudData(uid, {
      onTracks: async (cloudTracks) => {
        if (cancelled) return;
        onCloudStatusChange('synced');

        const existingBlobIds = await getExistingAudioBlobIds();
        if (cancelled) return;

        const localById = new Map(tracksRef.current.map((t) => [t.id, t]));
        const cloudIds = new Set(cloudTracks.map((c) => c.id));

        const mergedCloudTracks: TrackRecord[] = [];
        for (const cTrack of cloudTracks) {
          const local = localById.get(cTrack.id);
          mergedCloudTracks.push({
            id: cTrack.id,
            title: cTrack.title,
            artist: cTrack.artist,
            album: cTrack.album,
            duration: cTrack.duration,
            format: cTrack.format,
            fileName: cTrack.fileName,
            fileSize: cTrack.fileSize,
            addedAt: cTrack.addedAt,
            isFavorite: cTrack.isFavorite,
            playCount: Math.max(cTrack.playCount, local?.playCount ?? 0),
            mimeType: local?.mimeType ?? `audio/${cTrack.format.toLowerCase()}`,
            coverArtDataUrl: local?.coverArtDataUrl ?? null,
            cloudOnly: !existingBlobIds.has(cTrack.id),
          });
        }

        // Single batched IndexedDB transaction for all cloud-synced track records
        void saveTrackRecordsBatch(mergedCloudTracks).catch(() => {});

        const merged: TrackRecord[] = [...mergedCloudTracks];
        const localOnlyToPush: TrackRecord[] = [];

        for (const local of tracksRef.current) {
          if (!cloudIds.has(local.id)) {
            merged.push(local);
            if (syncedUidRef.current !== uid) {
              localOnlyToPush.push(local);
            }
          }
        }

        merged.sort((a, b) => b.addedAt - a.addedAt);
        tracksRef.current = merged;
        setTracks(merged);

        // Push local-only tracks & playlists sequentially once per sign-in (never burst)
        if (syncedUidRef.current !== uid) {
          syncedUidRef.current = uid;
          void (async () => {
            for (const localTrack of localOnlyToPush) {
              if (cancelled) break;
              await syncTrackToCloud(uid, localTrack, true).catch(() => {});
            }
            for (const pl of playlistsRef.current) {
              if (cancelled) break;
              await createCloudPlaylist(uid, pl).catch(() => {});
            }
          })();
        }
      },
      onPlaylists: (cloudPlaylists) => {
        if (cancelled) return;
        const localById = new Map(playlistsRef.current.map((p) => [p.id, p]));
        const cloudIds = new Set(cloudPlaylists.map((p) => p.id));
        const mergedCloudPlaylists: PlaylistRecord[] = cloudPlaylists.map((cp) => {
          const local = localById.get(cp.id);
          return {
            ...cp,
            coverArtDataUrl: local?.coverArtDataUrl ?? null,
          };
        });

        void savePlaylistRecordsBatch(mergedCloudPlaylists).catch(() => {});

        const merged: PlaylistRecord[] = [...mergedCloudPlaylists];
        for (const local of playlistsRef.current) {
          if (!cloudIds.has(local.id)) {
            merged.push(local);
          }
        }

        merged.sort((a, b) => b.updatedAt - a.updatedAt);
        setPlaylists(merged);
      },
      onPreferences: (cloudPrefs) => {
        if (!cancelled) onCloudPrefsRef.current?.(cloudPrefs);
      },
      onHistory: (entries) => {
        if (!cancelled) setListeningHistory(entries);
      },
      onError: () => {
        if (!cancelled) onCloudStatusChange('error');
      },
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authReady, uid, onCloudStatusChange]);

  const cancelImport = useCallback(() => {
    cancelImportRef.current = true;
    pendingFilesRef.current = [];
  }, []);

  /**
   * Imports local audio files strictly ONE BY ONE in a sequential queue,
   * blocking duplicate songs and updating the library incrementally as each track completes.
   */
  const importFiles = useCallback(
    async (input: FileList | File[]): Promise<ImportSummary> => {
      const incoming = Array.from(input);
      const summary: ImportSummary = {
        importedCount: 0,
        duplicateFiles: [],
        skippedFiles: [],
      };
      if (incoming.length === 0) return summary;

      // Append to active sequential queue if an import is already running
      pendingFilesRef.current.push(...incoming);
      if (isImportingRef.current) {
        return summary;
      }

      isImportingRef.current = true;
      cancelImportRef.current = false;
      setIsImporting(true);
      setLibraryError(null);
      setLastImportSummary(null);

      // Build O(1) duplicate lookup index from existing library
      const duplicateIndex = createDuplicateLookupIndex(tracksRef.current);
      let processedCount = 0;

      try {
        while (pendingFilesRef.current.length > 0) {
          if (cancelImportRef.current) {
            summary.wasCancelled = true;
            break;
          }

          const file = pendingFilesRef.current.shift()!;
          processedCount += 1;
          const totalInBatch = processedCount + pendingFilesRef.current.length;

          setImportProgress({
            current: processedCount,
            total: totalInBatch,
            currentFileName: file.name,
            importedCount: summary.importedCount,
            duplicateCount: summary.duplicateFiles.length,
            skippedCount: summary.skippedFiles.length,
          });

          const format = detectAudioFormat(file.name, file.type);
          if (!format) {
            summary.skippedFiles.push({
              name: file.name,
              reason: 'Unsupported format (use MP3, WAV, FLAC, M4A, or OGG)',
            });
            continue;
          }

          // Fast O(1) file-level duplicate check before reading bytes or decoding audio
          if (isDuplicateFileInIndex(duplicateIndex, file.name, file.size)) {
            summary.duplicateFiles.push(file.name);
            continue;
          }

          try {
            const metadata = await extractTrackMetadata(file);
            if (cancelImportRef.current) {
              summary.wasCancelled = true;
              break;
            }

            // Metadata-level duplicate check (blocks same song even if renamed/re-encoded)
            if (
              isDuplicateTrackInIndex(duplicateIndex, {
                fileName: file.name,
                fileSize: file.size,
                title: metadata.title,
                artist: metadata.artist,
                duration: metadata.duration,
              })
            ) {
              summary.duplicateFiles.push(metadata.title || file.name);
              continue;
            }

            const track: TrackRecord = {
              ...metadata,
              id: generateId('trk'),
              fileName: file.name,
              mimeType: file.type || `audio/${format.toLowerCase()}`,
              fileSize: file.size,
              addedAt: Date.now(),
              isFavorite: false,
              playCount: 0,
              cloudOnly: false,
            };

            await saveTrackWithBlob(track, file);
            addTrackToDuplicateIndex(duplicateIndex, track);

            // Immediately add this single track to the UI one by one
            tracksRef.current = [track, ...tracksRef.current];
            setTracks((prev) => [track, ...prev]);
            summary.importedCount += 1;

            setImportProgress({
              current: processedCount,
              total: processedCount + pendingFilesRef.current.length,
              currentFileName: file.name,
              importedCount: summary.importedCount,
              duplicateCount: summary.duplicateFiles.length,
              skippedCount: summary.skippedFiles.length,
            });

            // Sequentially sync single track to Firestore when signed in
            const activeUid = uidRef.current;
            if (activeUid) {
              await syncTrackToCloud(activeUid, track, true).catch(() => {});
            }
          } catch (fileErr) {
            summary.skippedFiles.push({
              name: file.name,
              reason:
                fileErr instanceof Error ? fileErr.message : 'Failed to import audio file',
            });
          }

          // Yield between files so the UI paints each track and stays responsive at 100+ files
          await yieldToMainThread();
        }

        setLastImportSummary(summary);
        return summary;
      } catch (err) {
        setLibraryError(
          err instanceof Error ? err.message : 'Failed to save imported files locally.'
        );
        return summary;
      } finally {
        pendingFilesRef.current = [];
        isImportingRef.current = false;
        setIsImporting(false);
        setImportProgress(null);
      }
    },
    []
  );

  const relinkTrackFile = useCallback(
    async (trackId: string, file: File) => {
      const format = detectAudioFormat(file.name, file.type);
      if (!format) {
        setLibraryError('Selected file is not a supported audio format.');
        return;
      }

      const existingTrack = tracksRef.current.find((t) => t.id === trackId);
      if (!existingTrack) return;

      const metadata = await extractTrackMetadata(file);
      const updated: TrackRecord = {
        ...existingTrack,
        duration: metadata.duration || existingTrack.duration,
        format,
        fileName: file.name,
        mimeType: file.type || `audio/${format.toLowerCase()}`,
        fileSize: file.size,
        coverArtDataUrl: existingTrack.coverArtDataUrl ?? metadata.coverArtDataUrl,
        cloudOnly: false,
      };

      await saveTrackWithBlob(updated, file);
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
      if (uid) {
        void syncTrackToCloud(uid, updated, false).catch(() => {});
      }
    },
    [uid]
  );

  const loadSampleTracks = useCallback(async () => {
    const sampleFiles = createSampleAudioFiles();
    return importFiles(sampleFiles);
  }, [importFiles]);

  const deleteTrack = useCallback(
    async (trackId: string) => {
      setLibraryError(null);
      try {
        await deleteTrackRecord(trackId);
        tracksRef.current = tracksRef.current.filter((item) => item.id !== trackId);
        setTracks((prev) => prev.filter((item) => item.id !== trackId));

        // Remove deleted track ID from any playlists
        const affectedPlaylists = playlistsRef.current.filter((p) =>
          p.trackIds.includes(trackId)
        );
        for (const pl of affectedPlaylists) {
          const nextTrackIds = pl.trackIds.filter((id) => id !== trackId);
          const updatedPl = { ...pl, trackIds: nextTrackIds, updatedAt: Date.now() };
          await savePlaylistRecord(updatedPl);
          setPlaylists((prev) => prev.map((p) => (p.id === pl.id ? updatedPl : p)));
          if (uid) {
            void updateCloudPlaylistTracks(uid, pl.id, nextTrackIds).catch(() => {});
          }
        }

        if (uid) {
          void deleteCloudTrack(uid, trackId).catch(() => {});
        }
      } catch (err) {
        setLibraryError(
          err instanceof Error ? err.message : 'Unable to delete track from local storage.'
        );
      }
    },
    [uid]
  );

  const toggleFavorite = useCallback(
    async (trackId: string) => {
      const target = tracksRef.current.find((t) => t.id === trackId);
      if (!target) return;
      const nextFav = !target.isFavorite;
      const updated = { ...target, isFavorite: nextFav };
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
      await saveTrackRecord(updated);
      if (uid) {
        void updateCloudTrackFavorite(uid, trackId, nextFav).catch(() => {});
      }
    },
    [uid]
  );

  const updateTrackMetadata = useCallback(
    async (
      trackId: string,
      patch: {
        title: string;
        artist: string;
        album: string;
        coverArtDataUrl: string | null;
      }
    ) => {
      const target = tracksRef.current.find((t) => t.id === trackId);
      if (!target) return;

      const updated: TrackRecord = {
        ...target,
        title: clampString(patch.title, 200, target.title),
        artist: clampString(patch.artist, 200, 'Unknown Artist'),
        album: clampString(patch.album, 200, 'Single / Local Library'),
        coverArtDataUrl: patch.coverArtDataUrl,
      };

      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
      await saveTrackRecord(updated);
      if (uid) {
        void updateCloudTrackMetadata(uid, trackId, {
          title: updated.title,
          artist: updated.artist,
          album: updated.album,
        }).catch(() => {});
      }
    },
    [uid]
  );

  const recordTrackPlay = useCallback(
    async (track: TrackRecord) => {
      const nextCount = (track.playCount ?? 0) + 1;
      const updatedTrack: TrackRecord = { ...track, playCount: nextCount };
      setTracks((prev) => prev.map((t) => (t.id === track.id ? updatedTrack : t)));
      await saveTrackRecord(updatedTrack);

      const entry: ListeningEntryRecord = {
        id: generateId('hist'),
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        duration: track.duration,
        playedAt: Date.now(),
      };
      setListeningHistory((prev) => [entry, ...prev].slice(0, 50));
      await addListeningEntry(entry);

      if (uid) {
        void updateCloudTrackPlayCount(uid, track.id, nextCount).catch(() => {});
        void logListeningEventToCloud(uid, entry).catch(() => {});
      }
    },
    [uid]
  );

  // --- Playlists ---
  const createPlaylist = useCallback(
    async (
      name: string,
      description = '',
      coverArtDataUrl: string | null = null
    ): Promise<PlaylistRecord> => {
      const now = Date.now();
      const playlist: PlaylistRecord = {
        id: generateId('pl'),
        name: clampString(name, 120, 'Untitled Playlist'),
        description: clampString(description, 300, ''),
        coverArtDataUrl,
        trackIds: [],
        createdAt: now,
        updatedAt: now,
      };
      await savePlaylistRecord(playlist);
      setPlaylists((prev) => [playlist, ...prev]);
      if (uid) {
        void createCloudPlaylist(uid, playlist).catch(() => {});
      }
      return playlist;
    },
    [uid]
  );

  const updatePlaylistDetails = useCallback(
    async (
      playlistId: string,
      patch: { name: string; description: string; coverArtDataUrl: string | null }
    ) => {
      const target = playlistsRef.current.find((p) => p.id === playlistId);
      if (!target) return;
      const updated: PlaylistRecord = {
        ...target,
        name: clampString(patch.name, 120, target.name),
        description: clampString(patch.description, 300, ''),
        coverArtDataUrl: patch.coverArtDataUrl,
        updatedAt: Date.now(),
      };
      await savePlaylistRecord(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      if (uid) {
        void updateCloudPlaylistMeta(uid, playlistId, {
          name: updated.name,
          description: updated.description,
        }).catch(() => {});
      }
    },
    [uid]
  );

  const deletePlaylist = useCallback(
    async (playlistId: string) => {
      await deletePlaylistRecord(playlistId);
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      if (uid) {
        void deleteCloudPlaylist(uid, playlistId).catch(() => {});
      }
    },
    [uid]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const target = playlistsRef.current.find((p) => p.id === playlistId);
      if (!target || target.trackIds.includes(trackId)) return;
      const nextTrackIds = [...target.trackIds, trackId].slice(0, 500);
      const updated = { ...target, trackIds: nextTrackIds, updatedAt: Date.now() };
      await savePlaylistRecord(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      if (uid) {
        void updateCloudPlaylistTracks(uid, playlistId, nextTrackIds).catch(() => {});
      }
    },
    [uid]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, index: number) => {
      const target = playlistsRef.current.find((p) => p.id === playlistId);
      if (!target) return;
      const nextTrackIds = target.trackIds.filter((_, i) => i !== index);
      const updated = { ...target, trackIds: nextTrackIds, updatedAt: Date.now() };
      await savePlaylistRecord(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      if (uid) {
        void updateCloudPlaylistTracks(uid, playlistId, nextTrackIds).catch(() => {});
      }
    },
    [uid]
  );

  const reorderPlaylistTracks = useCallback(
    async (playlistId: string, fromIndex: number, toIndex: number) => {
      const target = playlistsRef.current.find((p) => p.id === playlistId);
      if (!target) return;
      const nextTrackIds = reorderList(target.trackIds, fromIndex, toIndex);
      if (nextTrackIds === target.trackIds) return;
      const updated = { ...target, trackIds: nextTrackIds, updatedAt: Date.now() };
      await savePlaylistRecord(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      if (uid) {
        void updateCloudPlaylistTracks(uid, playlistId, nextTrackIds).catch(() => {});
      }
    },
    [uid]
  );

  const dismissImportSummary = useCallback(() => {
    setLastImportSummary(null);
  }, []);

  return {
    tracks,
    playlists,
    listeningHistory,
    isLoading,
    isImporting,
    importProgress,
    libraryError,
    lastImportSummary,
    importFiles,
    cancelImport,
    relinkTrackFile,
    loadSampleTracks,
    deleteTrack,
    toggleFavorite,
    updateTrackMetadata,
    recordTrackPlay,
    createPlaylist,
    updatePlaylistDetails,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
    dismissImportSummary,
  };
}
