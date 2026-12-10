import { ArrowLeft, Disc3, Play } from 'lucide-react';
import type { TrackRecord } from '../types/music';
import { formatTotalDuration } from '../utils/formatters';
import type { TrackGroup } from '../utils/libraryUtils';
import { AlbumCover } from './AlbumCover';

interface GroupedGridViewProps {
  mode: 'artists' | 'albums';
  groups: TrackGroup[];
  selectedGroupName: string | null;
  onSelectGroup: (name: string | null) => void;
  onPlayGroup: (tracks: TrackRecord[]) => void;
  renderTracks: (tracks: TrackRecord[]) => React.ReactNode;
}

export function GroupedGridView({
  mode,
  groups,
  selectedGroupName,
  onSelectGroup,
  onPlayGroup,
  renderTracks,
}: GroupedGridViewProps) {
  const selectedGroup = selectedGroupName
    ? groups.find((g) => g.name === selectedGroupName) ?? null
    : null;

  if (selectedGroup) {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => onSelectGroup(null)}
              aria-label={`Back to all ${mode}`}
              className="w-10 h-10 rounded-lg bg-[#12151B] hover:bg-[#181C24] border border-white/[0.08] inline-flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <AlbumCover
              src={selectedGroup.coverArtDataUrl}
              alt={selectedGroup.name}
              sizeClass="w-14 h-14"
            />
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-semibold text-[#F3F4F6] truncate">
                {selectedGroup.name}
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                {selectedGroup.subtitle} ·{' '}
                <span className="font-mono tabular-nums">
                  {selectedGroup.trackCount}{' '}
                  {selectedGroup.trackCount === 1 ? 'track' : 'tracks'} ·{' '}
                  {formatTotalDuration(selectedGroup.totalDuration)}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onPlayGroup(selectedGroup.tracks)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#E09145] hover:bg-[#EB9E54] text-[#0B0D10] text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>Play All</span>
          </button>
        </div>

        {renderTracks(selectedGroup.tracks)}
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#12151B] p-12 text-center">
        <Disc3 className="w-8 h-8 text-[#6B7280] mx-auto mb-3" aria-hidden="true" />
        <p className="text-sm text-[#9CA3AF]">
          Import audio files to browse by {mode === 'artists' ? 'artist' : 'album'}.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {groups.map((group) => (
        <div
          key={group.name}
          className="rounded-xl border border-white/[0.08] bg-[#12151B] hover:bg-[#181C24] transition-colors p-4 flex flex-col gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <AlbumCover
              src={group.coverArtDataUrl}
              alt={group.name}
              sizeClass="w-14 h-14"
            />
            <button
              type="button"
              onClick={() => onPlayGroup(group.tracks)}
              aria-label={`Play ${group.name}`}
              className="w-9 h-9 rounded-full bg-[#181C24] hover:bg-[#E09145] text-[#F3F4F6] hover:text-[#0B0D10] border border-white/[0.08] inline-flex items-center justify-center transition-colors shrink-0"
            >
              <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onSelectGroup(group.name)}
            className="text-left min-w-0 focus-visible:outline-2 focus-visible:outline-[#E09145] rounded"
          >
            <p className="text-sm font-semibold text-[#F3F4F6] truncate">
              {group.name}
            </p>
            <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">{group.subtitle}</p>
            <p className="mt-2 text-xs text-[#6B7280] font-mono tabular-nums">
              {group.trackCount} {group.trackCount === 1 ? 'track' : 'tracks'} ·{' '}
              {formatTotalDuration(group.totalDuration)}
            </p>
          </button>
        </div>
      ))}
    </div>
  );
}
