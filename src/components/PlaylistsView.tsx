import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Edit3,
  ImagePlus,
  ListPlus,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { PlaylistRecord, TrackRecord } from '../types/music';
import { formatTotalDuration } from '../utils/formatters';
import { resizeCoverArtFile } from '../utils/colorExtractor';
import { AlbumCover } from './AlbumCover';

interface PlaylistsViewProps {
  playlists: PlaylistRecord[];
  tracks: TrackRecord[];
  tracksById: Map<string, TrackRecord>;
  selectedPlaylistId: string | null;
  onSelectPlaylist: (id: string | null) => void;
  onCreatePlaylist: (
    name: string,
    description: string,
    coverArtDataUrl: string | null
  ) => Promise<PlaylistRecord>;
  onUpdatePlaylistDetails: (
    playlistId: string,
    patch: { name: string; description: string; coverArtDataUrl: string | null }
  ) => Promise<void>;
  onDeletePlaylist: (playlistId: string) => Promise<void>;
  onAddTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  onPlayTracks: (tracks: TrackRecord[]) => void;
  renderPlaylistTrackList: (
    playlist: PlaylistRecord,
    playlistTracks: TrackRecord[]
  ) => React.ReactNode;
}

export function PlaylistsView({
  playlists,
  tracks,
  tracksById,
  selectedPlaylistId,
  onSelectPlaylist,
  onCreatePlaylist,
  onUpdatePlaylistDetails,
  onDeletePlaylist,
  onAddTrackToPlaylist,
  onPlayTracks,
  renderPlaylistTrackList,
}: PlaylistsViewProps) {
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [coverInput, setCoverInput] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [trackToAddId, setTrackToAddId] = useState('');
  const coverFileRef = useRef<HTMLInputElement | null>(null);

  const selectedPlaylist = selectedPlaylistId
    ? playlists.find((p) => p.id === selectedPlaylistId) ?? null
    : null;

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setNameInput('');
    setDescInput('');
    setCoverInput(null);
    setFormError(null);
  };

  const openEditModal = (pl: PlaylistRecord) => {
    setModalMode('edit');
    setEditingId(pl.id);
    setNameInput(pl.name);
    setDescInput(pl.description);
    setCoverInput(pl.coverArtDataUrl);
    setFormError(null);
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeCoverArtFile(file, 512);
      setCoverInput(resized);
    } catch {
      setFormError('Unable to read image file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmitModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setFormError('Playlist name is required.');
      return;
    }
    if (modalMode === 'create') {
      const created = await onCreatePlaylist(nameInput.trim(), descInput.trim(), coverInput);
      onSelectPlaylist(created.id);
    } else if (modalMode === 'edit' && editingId) {
      await onUpdatePlaylistDetails(editingId, {
        name: nameInput.trim(),
        description: descInput.trim(),
        coverArtDataUrl: coverInput,
      });
    }
    setModalMode(null);
  };

  const renderModal = () => {
    if (!modalMode) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="playlist-modal-title"
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#12151B] shadow-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <h2 id="playlist-modal-title" className="text-base font-semibold text-[#F3F4F6]">
              {modalMode === 'create' ? 'Create Playlist' : 'Edit Playlist'}
            </h2>
            <button
              type="button"
              onClick={() => setModalMode(null)}
              aria-label="Close playlist modal"
              className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmitModal(e)} className="p-5 space-y-4">
            <div className="flex items-center gap-4">
              <AlbumCover
                src={coverInput}
                alt="Playlist cover"
                sizeClass="w-16 h-16"
              />
              <div>
                <input
                  ref={coverFileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleCoverUpload(e)}
                  className="sr-only"
                  aria-label="Upload playlist cover art"
                />
                <button
                  type="button"
                  onClick={() => coverFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-xs font-medium text-[#F3F4F6]"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#E09145]" aria-hidden="true" />
                  <span>Custom Cover</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pl-name" className="block text-xs font-medium text-[#9CA3AF]">
                Playlist Name
              </label>
              <input
                id="pl-name"
                type="text"
                maxLength={120}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g., Late Night Focus"
                className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/[0.1] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#E09145]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pl-desc" className="block text-xs font-medium text-[#9CA3AF]">
                Description (Optional)
              </label>
              <textarea
                id="pl-desc"
                rows={2}
                maxLength={300}
                value={descInput}
                onChange={(e) => setDescInput(e.target.value)}
                placeholder="Notes or mood for this playlist..."
                className="w-full p-3 rounded-lg bg-[#0B0D10] border border-white/[0.1] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#E09145]"
              />
            </div>

            {formError && <p className="text-xs text-red-400">{formError}</p>}

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-4 py-2 rounded-lg bg-[#181C24] hover:bg-[#222834] text-sm font-medium text-[#F3F4F6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#E09145] hover:bg-[#EB9E54] text-[#0B0D10] text-sm font-semibold"
              >
                {modalMode === 'create' ? 'Create' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  if (selectedPlaylist) {
    const playlistTracks = selectedPlaylist.trackIds
      .map((id) => tracksById.get(id))
      .filter((t): t is TrackRecord => Boolean(t));
    const totalDuration = playlistTracks.reduce((sum, t) => sum + (t.duration || 0), 0);
    const availableToAdd = tracks.filter(
      (t) => !selectedPlaylist.trackIds.includes(t.id)
    );
    const fallbackCover =
      selectedPlaylist.coverArtDataUrl ??
      playlistTracks.find((t) => t.coverArtDataUrl)?.coverArtDataUrl ??
      null;

    return (
      <div className="space-y-5">
        {renderModal()}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => onSelectPlaylist(null)}
              aria-label="Back to all playlists"
              className="w-10 h-10 rounded-lg bg-[#12151B] hover:bg-[#181C24] border border-white/[0.08] inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <AlbumCover
              src={fallbackCover}
              alt={selectedPlaylist.name}
              sizeClass="w-16 h-16"
            />
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-[#F3F4F6] truncate">
                {selectedPlaylist.name}
              </h2>
              {selectedPlaylist.description && (
                <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                  {selectedPlaylist.description}
                </p>
              )}
              <p className="text-xs text-[#6B7280] font-mono tabular-nums mt-1">
                {playlistTracks.length} {playlistTracks.length === 1 ? 'track' : 'tracks'} ·{' '}
                {formatTotalDuration(totalDuration)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {playlistTracks.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayTracks(playlistTracks)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E09145] hover:bg-[#EB9E54] text-[#0B0D10] text-sm font-semibold whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Play Playlist</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openEditModal(selectedPlaylist)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#12151B] hover:bg-[#181C24] border border-white/[0.1] text-xs font-medium text-[#F3F4F6]"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void onDeletePlaylist(selectedPlaylist.id);
                onSelectPlaylist(null);
              }}
              aria-label={`Delete playlist ${selectedPlaylist.name}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#12151B] hover:bg-red-500/10 border border-white/[0.1] text-xs font-medium text-[#9CA3AF] hover:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Add track picker */}
        {availableToAdd.length > 0 && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              aria-label="Select track to add to playlist"
              value={trackToAddId}
              onChange={(e) => setTrackToAddId(e.target.value)}
              className="flex-1 max-w-md h-10 px-3 rounded-lg bg-[#12151B] border border-white/[0.1] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#E09145]"
            >
              <option value="">Choose a track to add...</option>
              {availableToAdd.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} — {t.artist}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!trackToAddId}
              onClick={() => {
                if (trackToAddId) {
                  void onAddTrackToPlaylist(selectedPlaylist.id, trackToAddId);
                  setTrackToAddId('');
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] disabled:opacity-40 text-sm font-medium text-[#F3F4F6] whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#E09145]" aria-hidden="true" />
              <span>Add Track</span>
            </button>
          </div>
        )}

        {playlistTracks.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#12151B] p-10 text-center text-sm text-[#9CA3AF]">
            This playlist has no tracks yet. Add songs above or from the All Songs view.
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-[#6B7280]">
              Drag rows or use the arrow buttons to reorder tracks.
            </p>
            {renderPlaylistTrackList(selectedPlaylist, playlistTracks)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {renderModal()}

      <div className="flex items-center justify-between">
        <p className="text-sm text-[#9CA3AF]">
          {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}
        </p>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E09145] hover:bg-[#EB9E54] text-[#0B0D10] text-sm font-semibold whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Playlist</span>
        </button>
      </div>

      {playlists.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#12151B] p-12 text-center space-y-3">
          <ListPlus className="w-8 h-8 text-[#E09145] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#F3F4F6]">No playlists yet</h2>
          <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
            Create custom playlists with cover art, reorder tracks with drag-and-drop, and
            sync them across devices.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-sm font-medium text-[#F3F4F6]"
          >
            <Plus className="w-4 h-4 text-[#E09145]" aria-hidden="true" />
            <span>Create First Playlist</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {playlists.map((pl) => {
            const plTracks = pl.trackIds
              .map((id) => tracksById.get(id))
              .filter((t): t is TrackRecord => Boolean(t));
            const cover =
              pl.coverArtDataUrl ??
              plTracks.find((t) => t.coverArtDataUrl)?.coverArtDataUrl ??
              null;

            return (
              <div
                key={pl.id}
                className="rounded-xl border border-white/[0.08] bg-[#12151B] hover:bg-[#181C24] transition-colors p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <AlbumCover src={cover} alt={pl.name} sizeClass="w-14 h-14" />
                  <div className="flex items-center gap-1">
                    {plTracks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onPlayTracks(plTracks)}
                        aria-label={`Play playlist ${pl.name}`}
                        className="w-9 h-9 rounded-full bg-[#181C24] hover:bg-[#E09145] text-[#F3F4F6] hover:text-[#0B0D10] border border-white/[0.08] inline-flex items-center justify-center transition-colors"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(pl)}
                      aria-label={`Edit playlist ${pl.name}`}
                      className="w-9 h-9 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06] inline-flex items-center justify-center"
                    >
                      <Edit3 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlaylist(pl.id)}
                  className="text-left min-w-0"
                >
                  <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                    {pl.name}
                  </p>
                  {pl.description && (
                    <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                      {pl.description}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-[#6B7280] font-mono tabular-nums">
                    {plTracks.length} {plTracks.length === 1 ? 'track' : 'tracks'}
                  </p>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
