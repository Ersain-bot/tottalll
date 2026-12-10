import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Heart,
  Loader2,
  LogIn,
  Upload,
  X,
} from 'lucide-react';
import { GroupedGridView } from './components/GroupedGridView';
import { InsightsView } from './components/InsightsView';
import { LibraryToolbar } from './components/LibraryToolbar';
import { MetadataEditorModal } from './components/MetadataEditorModal';
import { NowPlayingHero } from './components/NowPlayingHero';
import { PlayerBar } from './components/PlayerBar';
import { PlaylistsView } from './components/PlaylistsView';
import { QueueDrawer } from './components/QueueDrawer';
import { Sidebar } from './components/Sidebar';
import { TrackList } from './components/TrackList';
import { UploadDropzone } from './components/UploadDropzone';
import { VisualizerStageModal } from './components/VisualizerStageModal';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { useCloudAuth } from './hooks/useCloudAuth';
import { useLibrary } from './hooks/useLibrary';
import type {
  LibraryTab,
  SortDirection,
  SortField,
  TrackRecord,
} from './types/music';
import { extractAmbientRgb } from './utils/colorExtractor';
import {
  ACCEPTED_AUDIO_EXTENSIONS,
  formatTotalDuration,
} from './utils/formatters';
import {
  filterAndSortTracks,
  groupTracksByAlbum,
  groupTracksByArtist,
} from './utils/libraryUtils';

const TAB_LABELS: Record<LibraryTab, string> = {
  songs: 'All Songs',
  playlists: 'Playlists',
  artists: 'Artists',
  albums: 'Albums',
  favorites: 'Favorites',
  insights: 'Listening Insights',
};

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<LibraryTab>('songs');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [selectedGroupName, setSelectedGroupName] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('addedAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [editingTrack, setEditingTrack] = useState<TrackRecord | null>(null);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isStageOpen, setIsStageOpen] = useState(false);
  const [ambientRgb, setAmbientRgb] = useState('224, 145, 69');

  const {
    user,
    authReady,
    cloudStatus,
    setCloudStatus,
    authError,
    isAuthenticating,
    signIn,
    signOut,
  } = useCloudAuth();

  const applyCloudPrefsRef = useRef<((prefs: Record<string, unknown>) => void) | null>(
    null
  );

  const {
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
  } = useLibrary({
    user,
    authReady,
    onCloudStatusChange: setCloudStatus,
    onCloudPreferencesLoaded: (prefs) => applyCloudPrefsRef.current?.(prefs),
  });

  const player = useAudioPlayer({
    tracks,
    uid: user?.emailVerified ? user.uid : null,
    onTrackPlayed: (track) => {
      void recordTrackPlay(track);
    },
  });

  applyCloudPrefsRef.current = player.applyCloudPreferences;

  // Ambient gradient extraction when active track cover changes
  useEffect(() => {
    let cancelled = false;
    void extractAmbientRgb(player.currentTrack?.coverArtDataUrl ?? null).then(
      (rgb) => {
        if (!cancelled) setAmbientRgb(rgb);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [player.currentTrack?.coverArtDataUrl]);

  const tracksById = useMemo(
    () => new Map(tracks.map((t) => [t.id, t])),
    [tracks]
  );

  const favoriteTracks = useMemo(
    () => tracks.filter((t) => t.isFavorite),
    [tracks]
  );

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const filteredSongs = useMemo(
    () => filterAndSortTracks(tracks, deferredSearchQuery, sortBy, sortDir),
    [tracks, deferredSearchQuery, sortBy, sortDir]
  );

  const filteredFavorites = useMemo(
    () => filterAndSortTracks(favoriteTracks, deferredSearchQuery, sortBy, sortDir),
    [favoriteTracks, deferredSearchQuery, sortBy, sortDir]
  );

  const artistGroups = useMemo(() => groupTracksByArtist(tracks), [tracks]);
  const albumGroups = useMemo(() => groupTracksByAlbum(tracks), [tracks]);

  const totalDuration = useMemo(
    () => tracks.reduce((sum, track) => sum + (track.duration || 0), 0),
    [tracks]
  );

  const triggerFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      void importFiles(event.target.files);
      event.target.value = '';
    }
  };

  const handleDeleteTrack = useCallback(
    (trackId: string) => {
      player.handleTrackDeleted(trackId);
      void deleteTrack(trackId);
    },
    [player.handleTrackDeleted, deleteTrack]
  );

  const handleToggleFavorite = useCallback(
    (id: string) => {
      void toggleFavorite(id);
    },
    [toggleFavorite]
  );

  const handleAddToPlaylist = useCallback(
    (plId: string, tId: string) => {
      void addTrackToPlaylist(plId, tId);
    },
    [addTrackToPlaylist]
  );

  const handleRelinkTrackFile = useCallback(
    (id: string, file: File) => {
      void relinkTrackFile(id, file);
    },
    [relinkTrackFile]
  );

  const handleSelectTab = (tab: LibraryTab) => {
    setActiveTab(tab);
    setSelectedGroupName(null);
    if (tab !== 'playlists') {
      setSelectedPlaylistId(null);
    }
  };

  const hasTracks = tracks.length > 0;
  const upcomingCount =
    player.queueIndex >= 0
      ? Math.max(0, player.queueIds.length - player.queueIndex - 1)
      : 0;

  return (
    <div className="h-dvh bg-[#0B0D10] text-[#F3F4F6] flex flex-col overflow-hidden relative">
      {/* Subtle Ambient Background Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-700"
        style={{
          background: player.currentTrack
            ? `radial-gradient(circle at 75% 15%, rgba(${ambientRgb}, 0.14) 0%, rgba(11, 13, 16, 0) 55%)`
            : 'none',
        }}
      />

      {/* Hidden multi-file audio input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_AUDIO_EXTENSIONS}
        onChange={handleFileInputChange}
        aria-label="Import local audio files"
        className="sr-only"
      />

      {/* Main Split Shell */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          trackCount={tracks.length}
          favoriteCount={favoriteTracks.length}
          playlistCount={playlists.length}
          totalDuration={totalDuration}
          playlists={playlists}
          selectedPlaylistId={selectedPlaylistId}
          onOpenPlaylist={(id) => {
            setActiveTab('playlists');
            setSelectedPlaylistId(id);
          }}
          user={user}
          cloudStatus={cloudStatus}
          isAuthenticating={isAuthenticating}
          onSignIn={() => void signIn()}
          onSignOut={() => void signOut()}
        />

        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-y-auto">
          {/* Top Header */}
          <header className="px-4 sm:px-8 py-4 sm:py-5 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:inline lg:hidden text-base font-bold tracking-tight text-[#F3F4F6] whitespace-nowrap">
                  Cadence
                </span>
                <span className="hidden sm:inline lg:hidden text-[#6B7280] text-sm" aria-hidden="true">
                  ·
                </span>
                <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-[#F3F4F6] truncate">
                  {TAB_LABELS[activeTab]}
                </h1>
              </div>
              <p className="mt-0.5 text-xs text-[#9CA3AF] font-mono tabular-nums">
                {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'} ·{' '}
                {formatTotalDuration(totalDuration)}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Mobile Cloud Sync Button */}
              <button
                type="button"
                onClick={() => (user ? void signOut() : void signIn())}
                aria-label={user ? 'Sign out of cloud sync' : 'Sign in with Google'}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-[#181C24] border border-white/[0.1] text-xs font-medium text-[#F3F4F6] min-h-[40px]"
              >
                {user ? (
                  <>
                    <Cloud className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#E09145]" aria-hidden="true" />
                    <span className="hidden sm:inline">Synced</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#E09145]" aria-hidden="true" />
                    <span className="hidden sm:inline">Sync</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={triggerFilePicker}
                disabled={isImporting}
                className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09145] disabled:opacity-60 ${
                  hasTracks
                    ? 'bg-[#E09145] hover:bg-[#EB9E54] text-[#0B0D10]'
                    : 'bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-[#F3F4F6]'
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isImporting ? 'Importing...' : 'Add Music'}</span>
              </button>
            </div>
          </header>

          {/* Mobile Horizontal Tab Navigation */}
          <nav
            aria-label="Mobile library tabs"
            className="lg:hidden px-4 py-2.5 border-b border-white/[0.08] flex items-center gap-1.5 overflow-x-auto shrink-0"
          >
            {(
              [
                { id: 'songs', label: 'Songs' },
                { id: 'playlists', label: 'Playlists' },
                { id: 'artists', label: 'Artists' },
                { id: 'albums', label: 'Albums' },
                { id: 'favorites', label: 'Favorites' },
                { id: 'insights', label: 'Insights' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors min-h-[36px] ${
                    active
                      ? 'bg-[#E09145] text-[#0B0D10]'
                      : 'bg-[#12151B] text-[#9CA3AF] border border-white/[0.08]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Main Workspace */}
          <main
            onDragOver={(e) => {
              e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                void importFiles(e.dataTransfer.files);
              }
            }}
            className="flex-1 px-4 sm:px-8 py-6 space-y-5 max-w-6xl w-full mx-auto"
          >
            {(libraryError || player.errorMessage || authError) && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 flex items-start gap-3 text-sm text-red-200"
              >
                <AlertCircle
                  className="w-4 h-4 text-red-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{libraryError || player.errorMessage || authError}</span>
              </div>
            )}

            {importProgress && (
              <div
                role="status"
                aria-live="polite"
                data-testid="import-progress-banner"
                className="rounded-xl border border-[#E09145]/30 bg-[#12151B] px-4 py-3 space-y-2.5 text-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Loader2
                      className="w-4 h-4 text-[#E09145] animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[#F3F4F6] font-medium font-mono tabular-nums text-xs sm:text-sm">
                        Importing {importProgress.current} of {importProgress.total}
                        {importProgress.duplicateCount > 0
                          ? ` · ${importProgress.duplicateCount} duplicate${
                              importProgress.duplicateCount === 1 ? '' : 's'
                            } skipped`
                          : ''}
                      </p>
                      <p className="text-xs text-[#9CA3AF] truncate">
                        {importProgress.currentFileName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={cancelImport}
                    className="px-3 py-1.5 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-xs font-medium text-[#F3F4F6] shrink-0"
                  >
                    Cancel
                  </button>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#181C24] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E09145] transition-all duration-150"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (importProgress.current / Math.max(1, importProgress.total)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {lastImportSummary &&
              (lastImportSummary.importedCount > 0 ||
                lastImportSummary.duplicateFiles.length > 0 ||
                lastImportSummary.skippedFiles.length > 0) && (
                <div
                  role="status"
                  data-testid="import-summary-banner"
                  className="rounded-xl border border-white/[0.1] bg-[#12151B] px-4 py-3 flex items-start justify-between gap-3 text-sm"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {lastImportSummary.importedCount === 0 ? (
                      <AlertCircle
                        className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="space-y-1 min-w-0">
                      {lastImportSummary.importedCount > 0 && (
                        <p className="text-[#F3F4F6]">
                          Imported {lastImportSummary.importedCount}{' '}
                          {lastImportSummary.importedCount === 1 ? 'track' : 'tracks'}
                          {lastImportSummary.wasCancelled ? ' before cancelling.' : ' to your library.'}
                        </p>
                      )}
                      {lastImportSummary.duplicateFiles.length > 0 && (
                        <p className="text-xs text-amber-300/90">
                          Skipped {lastImportSummary.duplicateFiles.length} duplicate{' '}
                          {lastImportSummary.duplicateFiles.length === 1 ? 'song' : 'songs'}{' '}
                          already in your library
                          {lastImportSummary.duplicateFiles.length <= 3
                            ? `: ${lastImportSummary.duplicateFiles.join(', ')}`
                            : '.'}
                        </p>
                      )}
                      {lastImportSummary.skippedFiles.length > 0 && (
                        <p className="text-xs text-[#9CA3AF]">
                          Skipped {lastImportSummary.skippedFiles.length} unsupported{' '}
                          {lastImportSummary.skippedFiles.length === 1 ? 'file' : 'files'}:{' '}
                          {lastImportSummary.skippedFiles
                            .slice(0, 3)
                            .map((f) => `${f.name} (${f.reason})`)
                            .join(', ')}
                          {lastImportSummary.skippedFiles.length > 3
                            ? ` and ${lastImportSummary.skippedFiles.length - 3} more`
                            : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={dismissImportSummary}
                    aria-label="Dismiss import message"
                    className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] rounded-md shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

            {isLoading ? (
              <div
                aria-label="Loading library"
                className="rounded-xl border border-white/[0.08] bg-[#12151B] divide-y divide-white/[0.06]"
              >
                {[1, 2, 3].map((row) => (
                  <div key={row} className="px-4 py-3 flex items-center gap-4 animate-pulse">
                    <div className="w-10 h-10 rounded-md bg-[#181C24]" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-44 rounded bg-[#181C24]" />
                      <div className="h-3 w-28 rounded bg-[#181C24]" />
                    </div>
                    <div className="h-3 w-12 rounded bg-[#181C24]" />
                  </div>
                ))}
              </div>
            ) : activeTab === 'playlists' ? (
              <PlaylistsView
                playlists={playlists}
                tracks={tracks}
                tracksById={tracksById}
                selectedPlaylistId={selectedPlaylistId}
                onSelectPlaylist={setSelectedPlaylistId}
                onCreatePlaylist={createPlaylist}
                onUpdatePlaylistDetails={updatePlaylistDetails}
                onDeletePlaylist={deletePlaylist}
                onAddTrackToPlaylist={addTrackToPlaylist}
                onPlayTracks={(list) => {
                  if (list[0]) player.playTrackFromList(list[0], list);
                }}
                renderPlaylistTrackList={(playlist, plTracks) => (
                  <TrackList
                    tracks={plTracks}
                    activeTrackId={player.currentTrack?.id ?? null}
                    isPlaying={player.isPlaying}
                    playlists={playlists}
                    onPlayTrack={player.playTrackFromList}
                    onToggleFavorite={handleToggleFavorite}
                    onPlayNextInQueue={player.playNextInQueue}
                    onAddToQueue={player.addToQueue}
                    onAddToPlaylist={handleAddToPlaylist}
                    onEditMetadata={setEditingTrack}
                    onDeleteTrack={handleDeleteTrack}
                    onRelinkTrackFile={handleRelinkTrackFile}
                    playlistReorderMode
                    onReorderPlaylistTrack={(fromIdx, toIdx) =>
                      void reorderPlaylistTracks(playlist.id, fromIdx, toIdx)
                    }
                    onRemoveFromPlaylist={(idx) =>
                      void removeTrackFromPlaylist(playlist.id, idx)
                    }
                  />
                )}
              />
            ) : activeTab === 'artists' ? (
              <GroupedGridView
                mode="artists"
                groups={artistGroups}
                selectedGroupName={selectedGroupName}
                onSelectGroup={setSelectedGroupName}
                onPlayGroup={(list) => {
                  if (list[0]) player.playTrackFromList(list[0], list);
                }}
                renderTracks={(list) => (
                  <TrackList
                    tracks={list}
                    activeTrackId={player.currentTrack?.id ?? null}
                    isPlaying={player.isPlaying}
                    playlists={playlists}
                    onPlayTrack={player.playTrackFromList}
                    onToggleFavorite={handleToggleFavorite}
                    onPlayNextInQueue={player.playNextInQueue}
                    onAddToQueue={player.addToQueue}
                    onAddToPlaylist={handleAddToPlaylist}
                    onEditMetadata={setEditingTrack}
                    onDeleteTrack={handleDeleteTrack}
                    onRelinkTrackFile={handleRelinkTrackFile}
                  />
                )}
              />
            ) : activeTab === 'albums' ? (
              <GroupedGridView
                mode="albums"
                groups={albumGroups}
                selectedGroupName={selectedGroupName}
                onSelectGroup={setSelectedGroupName}
                onPlayGroup={(list) => {
                  if (list[0]) player.playTrackFromList(list[0], list);
                }}
                renderTracks={(list) => (
                  <TrackList
                    tracks={list}
                    activeTrackId={player.currentTrack?.id ?? null}
                    isPlaying={player.isPlaying}
                    playlists={playlists}
                    onPlayTrack={player.playTrackFromList}
                    onToggleFavorite={handleToggleFavorite}
                    onPlayNextInQueue={player.playNextInQueue}
                    onAddToQueue={player.addToQueue}
                    onAddToPlaylist={handleAddToPlaylist}
                    onEditMetadata={setEditingTrack}
                    onDeleteTrack={handleDeleteTrack}
                    onRelinkTrackFile={handleRelinkTrackFile}
                  />
                )}
              />
            ) : activeTab === 'insights' ? (
              <InsightsView
                tracks={tracks}
                listeningHistory={listeningHistory}
                isCloudSynced={Boolean(user)}
                onPlayTrack={(track) => player.playTrackFromList(track, tracks)}
              />
            ) : activeTab === 'favorites' ? (
              favoriteTracks.length === 0 ? (
                <div className="rounded-xl border border-white/[0.08] bg-[#12151B] p-12 text-center space-y-2">
                  <Heart className="w-8 h-8 text-[#E09145] mx-auto" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-[#F3F4F6]">
                    No favorite tracks yet
                  </h2>
                  <p className="text-sm text-[#9CA3AF]">
                    Click the heart icon on any song or in the player bar to save it here.
                  </p>
                </div>
              ) : (
                <>
                  <LibraryToolbar
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    sortBy={sortBy}
                    sortDir={sortDir}
                    onSortByChange={setSortBy}
                    onToggleSortDir={() =>
                      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                    }
                    resultCount={filteredFavorites.length}
                  />
                  <TrackList
                    tracks={filteredFavorites}
                    activeTrackId={player.currentTrack?.id ?? null}
                    isPlaying={player.isPlaying}
                    playlists={playlists}
                    onPlayTrack={player.playTrackFromList}
                    onToggleFavorite={handleToggleFavorite}
                    onPlayNextInQueue={player.playNextInQueue}
                    onAddToQueue={player.addToQueue}
                    onAddToPlaylist={handleAddToPlaylist}
                    onEditMetadata={setEditingTrack}
                    onDeleteTrack={handleDeleteTrack}
                    onRelinkTrackFile={handleRelinkTrackFile}
                  />
                </>
              )
            ) : tracks.length === 0 ? (
              <UploadDropzone
                onFilesSelected={(files) => void importFiles(files)}
                onTriggerFilePicker={triggerFilePicker}
                onLoadSampleTracks={() => void loadSampleTracks()}
                isImporting={isImporting}
              />
            ) : (
              <>
                {player.currentTrack ? (
                  <NowPlayingHero
                    track={player.currentTrack}
                    status={player.status}
                    currentTime={player.currentTime}
                    duration={player.duration}
                    accentRgb={ambientRgb}
                    analyserRef={player.analyserRef}
                    onTogglePlay={() => void player.togglePlay()}
                    onOpenStage={() => setIsStageOpen(true)}
                  />
                ) : (
                  <UploadDropzone
                    compact
                    onFilesSelected={(files) => void importFiles(files)}
                    onTriggerFilePicker={triggerFilePicker}
                    isImporting={isImporting}
                  />
                )}
                <LibraryToolbar
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  sortBy={sortBy}
                  sortDir={sortDir}
                  onSortByChange={setSortBy}
                  onToggleSortDir={() =>
                    setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                  }
                  resultCount={filteredSongs.length}
                />
                {filteredSongs.length === 0 ? (
                  <div className="rounded-xl border border-white/[0.08] bg-[#12151B] p-10 text-center text-sm text-[#9CA3AF]">
                    No tracks match &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  <TrackList
                    tracks={filteredSongs}
                    activeTrackId={player.currentTrack?.id ?? null}
                    isPlaying={player.isPlaying}
                    playlists={playlists}
                    onPlayTrack={player.playTrackFromList}
                    onToggleFavorite={handleToggleFavorite}
                    onPlayNextInQueue={player.playNextInQueue}
                    onAddToQueue={player.addToQueue}
                    onAddToPlaylist={handleAddToPlaylist}
                    onEditMetadata={setEditingTrack}
                    onDeleteTrack={handleDeleteTrack}
                    onRelinkTrackFile={handleRelinkTrackFile}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Persistent Full-Featured Player Bar */}
      <PlayerBar
        currentTrack={player.currentTrack}
        status={player.status}
        currentTime={player.currentTime}
        duration={player.duration}
        volume={player.volume}
        isMuted={player.isMuted}
        isShuffled={player.isShuffled}
        repeatMode={player.repeatMode}
        playbackRate={player.playbackRate}
        visualizerEnabled={player.visualizerEnabled}
        sleepTimerMode={player.sleepTimerMode}
        sleepRemainingSeconds={player.sleepRemainingSeconds}
        queueCount={upcomingCount}
        isQueueOpen={isQueueOpen}
        accentRgb={ambientRgb}
        analyserRef={player.analyserRef}
        onTogglePlay={() => void player.togglePlay()}
        onSeek={player.seek}
        onNext={player.playNext}
        onPrevious={player.playPrevious}
        onToggleShuffle={player.toggleShuffle}
        onCycleRepeat={player.cycleRepeatMode}
        onPlaybackRateChange={player.setPlaybackRate}
        onVolumeChange={player.setVolume}
        onToggleMute={player.toggleMute}
        onToggleFavorite={(id) => void toggleFavorite(id)}
        onToggleVisualizer={player.toggleVisualizer}
        onToggleQueue={() => setIsQueueOpen((o) => !o)}
        onSetSleepTimer={player.setSleepTimer}
        onOpenStage={() => setIsStageOpen(true)}
      />

      {/* Up Next Queue Slide-Over Drawer */}
      <QueueDrawer
        isOpen={isQueueOpen}
        onClose={() => setIsQueueOpen(false)}
        queueIds={player.queueIds}
        queueIndex={player.queueIndex}
        tracksById={tracksById}
        onPlayQueueIndex={player.playFromQueueIndex}
        onReorderQueue={player.reorderQueue}
        onRemoveFromQueue={player.removeFromQueue}
        onClearUpcoming={player.clearUpcomingQueue}
      />

      {/* Full-Screen Interactive Visualizer Stage */}
      <VisualizerStageModal
        isOpen={isStageOpen}
        onClose={() => setIsStageOpen(false)}
        currentTrack={player.currentTrack}
        status={player.status}
        currentTime={player.currentTime}
        duration={player.duration}
        volume={player.volume}
        isMuted={player.isMuted}
        isShuffled={player.isShuffled}
        repeatMode={player.repeatMode}
        playbackRate={player.playbackRate}
        accentRgb={ambientRgb}
        analyserRef={player.analyserRef}
        onTogglePlay={() => void player.togglePlay()}
        onSeek={player.seek}
        onNext={player.playNext}
        onPrevious={player.playPrevious}
        onToggleShuffle={player.toggleShuffle}
        onCycleRepeat={player.cycleRepeatMode}
        onPlaybackRateChange={player.setPlaybackRate}
        onVolumeChange={player.setVolume}
        onToggleMute={player.toggleMute}
        onToggleFavorite={(id) => void toggleFavorite(id)}
      />

      {/* Metadata Editor Modal */}
      {editingTrack && (
        <MetadataEditorModal
          key={editingTrack.id}
          track={editingTrack}
          onClose={() => setEditingTrack(null)}
          onSave={updateTrackMetadata}
        />
      )}
    </div>
  );
}
