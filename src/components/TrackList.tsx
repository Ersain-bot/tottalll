import { memo, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  GripVertical,
  Heart,
  Link2,
  ListEnd,
  ListPlus,
  MoreHorizontal,
  Pause,
  Play,
  PlaySquare,
  Trash2,
} from 'lucide-react';
import type { PlaylistRecord, TrackRecord } from '../types/music';
import { formatDuration, formatFileSize } from '../utils/formatters';
import { AlbumCover } from './AlbumCover';

const PAGE_SIZE = 50;

interface TrackRowProps {
  track: TrackRecord;
  index: number;
  totalCount: number;
  rowKey: string;
  isCurrent: boolean;
  isTrackPlaying: boolean;
  isMenuOpen: boolean;
  playlists: PlaylistRecord[];
  playlistReorderMode: boolean;
  canRelink: boolean;
  onPlayIndex: (index: number) => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleMenu: (rowKey: string) => void;
  onCloseMenu: () => void;
  onPlayNextInQueue: (track: TrackRecord) => void;
  onAddToQueue: (track: TrackRecord) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onEditMetadata: (track: TrackRecord) => void;
  onDeleteTrack: (trackId: string) => void;
  onRequestRelink: (trackId: string) => void;
  onDragStartIndex: (index: number) => void;
  onDropOnIndex: (index: number) => void;
  onReorderPlaylistTrack?: (fromIndex: number, toIndex: number) => void;
  onRemoveFromPlaylist?: (index: number) => void;
}

const TrackRow = memo(function TrackRow({
  track,
  index,
  totalCount,
  rowKey,
  isCurrent,
  isTrackPlaying,
  isMenuOpen,
  playlists,
  playlistReorderMode,
  canRelink,
  onPlayIndex,
  onToggleFavorite,
  onToggleMenu,
  onCloseMenu,
  onPlayNextInQueue,
  onAddToQueue,
  onAddToPlaylist,
  onEditMetadata,
  onDeleteTrack,
  onRequestRelink,
  onDragStartIndex,
  onDropOnIndex,
  onReorderPlaylistTrack,
  onRemoveFromPlaylist,
}: TrackRowProps) {
  return (
    <tr
      data-testid="track-row"
      data-active={isCurrent ? 'true' : 'false'}
      draggable={playlistReorderMode}
      onDragStart={() => {
        if (playlistReorderMode) onDragStartIndex(index);
      }}
      onDragOver={(e) => {
        if (playlistReorderMode) e.preventDefault();
      }}
      onDrop={() => {
        if (playlistReorderMode) onDropOnIndex(index);
      }}
      className={`group transition-colors ${
        isCurrent ? 'bg-[#181C24]' : 'hover:bg-[#181C24]/70'
      }`}
    >
      <td className="py-2.5 pl-2.5 sm:pl-4 pr-1.5 text-center">
        <div className="inline-flex items-center gap-1">
          {playlistReorderMode && (
            <span
              className="hidden sm:inline-flex text-[#6B7280] cursor-grab"
              aria-hidden="true"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </span>
          )}
          <button
            type="button"
            onClick={() => onPlayIndex(index)}
            aria-label={
              isTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`
            }
            className={`w-10 h-10 sm:w-9 sm:h-9 rounded-lg inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09145] ${
              isCurrent
                ? 'bg-[#E09145] text-[#0B0D10]'
                : 'text-[#9CA3AF] hover:bg-white/[0.08] hover:text-[#F3F4F6]'
            }`}
          >
            {isTrackPlaying ? (
              <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
            ) : isCurrent ? (
              <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
            ) : (
              <>
                <span className="font-mono tabular-nums text-xs group-hover:hidden">
                  {index + 1}
                </span>
                <Play
                  className="w-4 h-4 fill-current ml-0.5 hidden group-hover:block"
                  aria-hidden="true"
                />
              </>
            )}
          </button>
        </div>
      </td>

      <td className="py-2.5 px-2 sm:px-3 min-w-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <AlbumCover
            src={track.coverArtDataUrl}
            alt={`${track.album} cover art`}
            sizeClass="w-10 h-10"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <p
                className={`text-sm font-medium truncate ${
                  isCurrent ? 'text-[#E09145]' : 'text-[#F3F4F6]'
                }`}
              >
                {track.title}
              </p>
              {track.cloudOnly && canRelink && (
                <button
                  type="button"
                  onClick={() => onRequestRelink(track.id)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#E09145] hover:underline shrink-0"
                >
                  <Link2 className="w-3 h-3" aria-hidden="true" />
                  <span>Link File</span>
                </button>
              )}
            </div>
            <p className="text-xs text-[#9CA3AF] truncate">
              {track.artist}
              <span className="lg:hidden"> · {track.format}</span>
            </p>
          </div>
        </div>
      </td>

      <td className="py-2.5 px-3 hidden md:table-cell min-w-0">
        <span className="text-sm text-[#9CA3AF] truncate block">{track.album}</span>
      </td>

      <td className="py-2.5 px-3 hidden lg:table-cell">
        <div className="text-xs text-[#9CA3AF] font-mono tabular-nums">
          <span>{track.format}</span>
          <span className="block text-[11px] text-[#6B7280]">
            {formatFileSize(track.fileSize)}
          </span>
        </div>
      </td>

      <td className="py-2.5 px-2 sm:px-3 text-right font-mono tabular-nums text-xs text-[#9CA3AF]">
        {formatDuration(track.duration)}
      </td>

      <td className="py-2.5 pl-1 pr-2.5 sm:pr-4 text-right">
        <div className="inline-flex items-center justify-end gap-0.5 relative">
          <button
            type="button"
            onClick={() => onToggleFavorite(track.id)}
            aria-label={
              track.isFavorite
                ? `Remove ${track.title} from favorites`
                : `Add ${track.title} to favorites`
            }
            aria-pressed={track.isFavorite}
            className={`w-9 h-9 rounded-lg inline-flex items-center justify-center transition-colors ${
              track.isFavorite
                ? 'text-[#E09145]'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06]'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${track.isFavorite ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>

          {playlistReorderMode && onReorderPlaylistTrack && (
            <>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onReorderPlaylistTrack(index, index - 1)}
                aria-label={`Move ${track.title} up`}
                className="hidden sm:inline-flex w-8 h-8 rounded-lg items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] disabled:opacity-30"
              >
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={index === totalCount - 1}
                onClick={() => onReorderPlaylistTrack(index, index + 1)}
                aria-label={`Move ${track.title} down`}
                className="hidden sm:inline-flex w-8 h-8 rounded-lg items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] disabled:opacity-30"
              >
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onToggleMenu(rowKey)}
            aria-label={`More actions for ${track.title}`}
            aria-expanded={isMenuOpen}
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06]"
          >
            <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
          </button>

          {isMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-10 z-30 w-48 rounded-xl border border-white/[0.12] bg-[#181C24] shadow-xl py-1.5 text-left text-xs"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onPlayNextInQueue(track);
                  onCloseMenu();
                }}
                className="w-full px-3 py-2 flex items-center gap-2.5 text-[#F3F4F6] hover:bg-white/[0.06]"
              >
                <PlaySquare className="w-3.5 h-3.5 text-[#E09145]" aria-hidden="true" />
                <span>Play Next</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onAddToQueue(track);
                  onCloseMenu();
                }}
                className="w-full px-3 py-2 flex items-center gap-2.5 text-[#F3F4F6] hover:bg-white/[0.06]"
              >
                <ListEnd className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
                <span>Add to Queue</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onEditMetadata(track);
                  onCloseMenu();
                }}
                className="w-full px-3 py-2 flex items-center gap-2.5 text-[#F3F4F6] hover:bg-white/[0.06]"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
                <span>Edit Metadata</span>
              </button>

              {!playlistReorderMode && playlists.length > 0 && (
                <div className="my-1 border-t border-white/[0.08] pt-1">
                  <p className="px-3 py-1 text-[11px] text-[#6B7280]">
                    Add to Playlist
                  </p>
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onAddToPlaylist(pl.id, track.id);
                        onCloseMenu();
                      }}
                      className="w-full px-3 py-1.5 flex items-center gap-2 text-[#F3F4F6] hover:bg-white/[0.06] truncate"
                    >
                      <ListPlus
                        className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{pl.name}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="my-1 border-t border-white/[0.08] pt-1">
                {playlistReorderMode && onRemoveFromPlaylist ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onRemoveFromPlaylist(index);
                      onCloseMenu();
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove from Playlist</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onDeleteTrack(track.id);
                      onCloseMenu();
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete Track</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
});

interface TrackListProps {
  tracks: TrackRecord[];
  activeTrackId: string | null;
  isPlaying: boolean;
  playlists: PlaylistRecord[];
  onPlayTrack: (track: TrackRecord, contextList: TrackRecord[]) => void;
  onToggleFavorite: (trackId: string) => void;
  onPlayNextInQueue: (track: TrackRecord) => void;
  onAddToQueue: (track: TrackRecord) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onEditMetadata: (track: TrackRecord) => void;
  onDeleteTrack: (trackId: string) => void;
  onRelinkTrackFile?: (trackId: string, file: File) => void;
  // Optional Playlist Reorder Mode
  playlistReorderMode?: boolean;
  onReorderPlaylistTrack?: (fromIndex: number, toIndex: number) => void;
  onRemoveFromPlaylist?: (index: number) => void;
}

export const TrackList = memo(function TrackList({
  tracks,
  activeTrackId,
  isPlaying,
  playlists,
  onPlayTrack,
  onToggleFavorite,
  onPlayNextInQueue,
  onAddToQueue,
  onAddToPlaylist,
  onEditMetadata,
  onDeleteTrack,
  onRelinkTrackFile,
  playlistReorderMode = false,
  onReorderPlaylistTrack,
  onRemoveFromPlaylist,
}: TrackListProps) {
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const draggedIdxRef = useRef<number | null>(null);
  const relinkTargetIdRef = useRef<string | null>(null);
  const relinkInputRef = useRef<HTMLInputElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;

  // Reset rendered window when filtered list shrinks substantially
  useEffect(() => {
    if (tracks.length <= PAGE_SIZE) {
      setVisibleCount(PAGE_SIZE);
    }
  }, [tracks.length]);

  const hasMore = visibleCount < tracks.length;

  // Automatically expand window smoothly as the user scrolls near the bottom
  useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === 'undefined') return;
    const target = loadMoreRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(tracksRef.current.length, prev + PAGE_SIZE));
        }
      },
      { rootMargin: '240px' }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore]);

  const handlePlayIndex = (index: number) => {
    const list = tracksRef.current;
    const item = list[index];
    if (item) onPlayTrack(item, list);
  };

  const handleToggleMenu = (rowKey: string) => {
    setOpenMenuKey((prev) => (prev === rowKey ? null : rowKey));
  };

  const handleCloseMenu = () => setOpenMenuKey(null);

  const handleRequestRelink = (trackId: string) => {
    relinkTargetIdRef.current = trackId;
    relinkInputRef.current?.click();
  };

  const handleDragStartIndex = (idx: number) => {
    draggedIdxRef.current = idx;
  };

  const handleDropOnIndex = (targetIdx: number) => {
    const fromIdx = draggedIdxRef.current;
    if (
      playlistReorderMode &&
      fromIdx !== null &&
      fromIdx !== targetIdx &&
      onReorderPlaylistTrack
    ) {
      onReorderPlaylistTrack(fromIdx, targetIdx);
    }
    draggedIdxRef.current = null;
  };

  const visibleTracks = hasMore ? tracks.slice(0, visibleCount) : tracks;

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#12151B] overflow-visible">
      <input
        ref={relinkInputRef}
        type="file"
        accept=".mp3,.wav,.flac,.m4a,.ogg,audio/*"
        className="sr-only"
        aria-label="Attach local audio file for cloud-synced track"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const targetId = relinkTargetIdRef.current;
          if (file && targetId && onRelinkTrackFile) {
            onRelinkTrackFile(targetId, file);
          }
          e.target.value = '';
        }}
      />

      <table className="w-full table-fixed text-left border-collapse">
        <thead>
          <tr className="border-b border-white/[0.08] text-xs font-medium text-[#9CA3AF]">
            <th className="py-3 pl-2.5 sm:pl-4 pr-1.5 w-12 sm:w-14 text-center font-medium">
              #
            </th>
            <th className="py-3 px-2 sm:px-3 font-medium">Title</th>
            <th className="py-3 px-3 font-medium hidden md:table-cell md:w-[20%]">
              Album
            </th>
            <th className="py-3 px-3 font-medium hidden lg:table-cell lg:w-24">
              Format
            </th>
            <th className="py-3 px-2 sm:px-3 font-medium text-right w-14 sm:w-20">
              Time
            </th>
            <th className="py-3 pl-1 pr-2.5 sm:pr-4 w-24 sm:w-36 text-right font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06]">
          {visibleTracks.map((track, index) => {
            const rowKey = `${track.id}_${index}`;
            const isCurrent = track.id === activeTrackId;
            return (
              <TrackRow
                key={rowKey}
                track={track}
                index={index}
                totalCount={tracks.length}
                rowKey={rowKey}
                isCurrent={isCurrent}
                isTrackPlaying={isCurrent && isPlaying}
                isMenuOpen={openMenuKey === rowKey}
                playlists={playlists}
                playlistReorderMode={playlistReorderMode}
                canRelink={Boolean(onRelinkTrackFile)}
                onPlayIndex={handlePlayIndex}
                onToggleFavorite={onToggleFavorite}
                onToggleMenu={handleToggleMenu}
                onCloseMenu={handleCloseMenu}
                onPlayNextInQueue={onPlayNextInQueue}
                onAddToQueue={onAddToQueue}
                onAddToPlaylist={onAddToPlaylist}
                onEditMetadata={onEditMetadata}
                onDeleteTrack={onDeleteTrack}
                onRequestRelink={handleRequestRelink}
                onDragStartIndex={handleDragStartIndex}
                onDropOnIndex={handleDropOnIndex}
                onReorderPlaylistTrack={onReorderPlaylistTrack}
                onRemoveFromPlaylist={onRemoveFromPlaylist}
              />
            );
          })}
        </tbody>
      </table>

      {hasMore && (
        <div
          ref={loadMoreRef}
          className="px-4 py-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CA3AF]"
        >
          <span className="font-mono tabular-nums">
            Showing {visibleTracks.length} of {tracks.length} tracks
          </span>
          <button
            type="button"
            onClick={() =>
              setVisibleCount((prev) => Math.min(tracks.length, prev + PAGE_SIZE))
            }
            className="px-3 py-1.5 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-[#F3F4F6] font-medium transition-colors"
          >
            Load {Math.min(PAGE_SIZE, tracks.length - visibleTracks.length)} more
          </button>
        </div>
      )}
    </div>
  );
});
