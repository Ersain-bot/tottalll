import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, ListMusic, Play, Trash2, X } from 'lucide-react';
import type { TrackRecord } from '../types/music';
import { formatDuration } from '../utils/formatters';
import { AlbumCover } from './AlbumCover';

interface QueueDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  queueIds: string[];
  queueIndex: number;
  tracksById: Map<string, TrackRecord>;
  onPlayQueueIndex: (index: number) => void;
  onReorderQueue: (fromIndex: number, toIndex: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearUpcoming: () => void;
}

export function QueueDrawer({
  isOpen,
  onClose,
  queueIds,
  queueIndex,
  tracksById,
  onPlayQueueIndex,
  onReorderQueue,
  onRemoveFromQueue,
  onClearUpcoming,
}: QueueDrawerProps) {
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  if (!isOpen) return null;

  const currentId = queueIndex >= 0 ? queueIds[queueIndex] : undefined;
  const currentTrack = currentId ? tracksById.get(currentId) : undefined;
  const upcomingItems = queueIds
    .map((id, idx) => ({ id, idx, track: tracksById.get(id) }))
    .filter((item) => item.idx > queueIndex && item.track);

  return (
    <aside
      aria-label="Up Next playback queue"
      data-testid="queue-drawer"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-sm bg-[#12151B] border-l border-white/[0.1] shadow-2xl flex flex-col"
    >
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <ListMusic className="w-4 h-4 text-[#E09145]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#F3F4F6]">Up Next Queue</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close queue drawer"
          className="p-2 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {currentTrack && (
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-[#9CA3AF]">Now Playing</h3>
            <div className="rounded-xl border border-white/[0.08] bg-[#181C24] p-3 flex items-center gap-3">
              <AlbumCover
                src={currentTrack.coverArtDataUrl}
                alt={currentTrack.album}
                sizeClass="w-11 h-11"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#E09145] truncate">
                  {currentTrack.title}
                </p>
                <p className="text-xs text-[#9CA3AF] truncate">{currentTrack.artist}</p>
              </div>
              <span className="font-mono tabular-nums text-xs text-[#9CA3AF]">
                {formatDuration(currentTrack.duration)}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-[#9CA3AF]">
              Next Up ({upcomingItems.length})
            </h3>
            {upcomingItems.length > 0 && (
              <button
                type="button"
                onClick={onClearUpcoming}
                className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                Clear Upcoming
              </button>
            )}
          </div>

          {upcomingItems.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-8 text-center">
              Queue is empty. Use &ldquo;Play Next&rdquo; or &ldquo;Add to Queue&rdquo; on any
              track.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {upcomingItems.map(({ idx, track }) => {
                if (!track) return null;
                return (
                  <li
                    key={`${track.id}_${idx}`}
                    draggable
                    onDragStart={() => setDraggedIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedIdx !== null && draggedIdx !== idx) {
                        onReorderQueue(draggedIdx, idx);
                      }
                      setDraggedIdx(null);
                    }}
                    className="group rounded-lg border border-white/[0.06] bg-[#0B0D10]/70 hover:bg-[#181C24] px-2.5 py-2 flex items-center gap-2 transition-colors"
                  >
                    <span
                      className="text-[#6B7280] cursor-grab shrink-0"
                      aria-hidden="true"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>

                    <button
                      type="button"
                      onClick={() => onPlayQueueIndex(idx)}
                      aria-label={`Play ${track.title} from queue`}
                      className="min-w-0 flex-1 flex items-center gap-2.5 text-left"
                    >
                      <AlbumCover
                        src={track.coverArtDataUrl}
                        alt={track.album}
                        sizeClass="w-9 h-9"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#F3F4F6] truncate">
                          {track.title}
                        </p>
                        <p className="text-xs text-[#9CA3AF] truncate">{track.artist}</p>
                      </div>
                      <Play
                        className="w-3.5 h-3.5 text-[#9CA3AF] opacity-0 group-hover:opacity-100 shrink-0"
                        aria-hidden="true"
                      />
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx <= queueIndex + 1}
                        onClick={() => onReorderQueue(idx, idx - 1)}
                        aria-label={`Move ${track.title} up in queue`}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-[#F3F4F6] disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx >= queueIds.length - 1}
                        onClick={() => onReorderQueue(idx, idx + 1)}
                        aria-label={`Move ${track.title} down in queue`}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-[#F3F4F6] disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFromQueue(idx)}
                        aria-label={`Remove ${track.title} from queue`}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
