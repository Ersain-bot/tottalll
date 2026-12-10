import { Cloud, Play } from 'lucide-react';
import type { ListeningEntryRecord, TrackRecord } from '../types/music';
import { formatDuration, formatTotalDuration } from '../utils/formatters';
import { AlbumCover } from './AlbumCover';

interface InsightsViewProps {
  tracks: TrackRecord[];
  listeningHistory: ListeningEntryRecord[];
  isCloudSynced: boolean;
  onPlayTrack: (track: TrackRecord) => void;
}

export function InsightsView({
  tracks,
  listeningHistory,
  isCloudSynced,
  onPlayTrack,
}: InsightsViewProps) {
  const totalPlays = tracks.reduce((sum, t) => sum + (t.playCount ?? 0), 0);
  const totalListenedSeconds = listeningHistory.reduce(
    (sum, entry) => sum + (entry.duration || 0),
    0
  );

  const topTracks = [...tracks]
    .filter((t) => (t.playCount ?? 0) > 0)
    .sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0))
    .slice(0, 5);

  const artistCounts = new Map<string, number>();
  for (const t of tracks) {
    if ((t.playCount ?? 0) > 0) {
      artistCounts.set(
        t.artist,
        (artistCounts.get(t.artist) ?? 0) + (t.playCount ?? 0)
      );
    }
  }
  const topArtists = Array.from(artistCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const maxTrackPlays = topTracks[0]?.playCount ?? 1;

  const formatCounts = new Map<string, number>();
  for (const t of tracks) {
    formatCounts.set(t.format, (formatCounts.get(t.format) ?? 0) + 1);
  }
  const formatBreakdown = Array.from(formatCounts.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  return (
    <div className="space-y-6">
      {/* Sync Banner */}
      <div className="rounded-xl border border-white/[0.08] bg-[#12151B] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Cloud
            className={`w-5 h-5 shrink-0 ${
              isCloudSynced ? 'text-[#E09145]' : 'text-[#9CA3AF]'
            }`}
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-medium text-[#F3F4F6]">
              {isCloudSynced
                ? 'Cloud Listening Data Active'
                : 'Local Listening Insights'}
            </p>
            <p className="text-xs text-[#9CA3AF]">
              {isCloudSynced
                ? 'Play counts, favorites, playlists, and recent listening activity sync with your Google account.'
                : 'Sign in with Google in the sidebar to sync your library metadata, playlists, and play history across devices.'}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#12151B] p-5">
          <p className="text-xs text-[#9CA3AF]">Total Plays</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F3F4F6]">
            {totalPlays}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#12151B] p-5">
          <p className="text-xs text-[#9CA3AF]">Recent Session Time</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F3F4F6]">
            {formatTotalDuration(totalListenedSeconds)}
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#12151B] p-5">
          <p className="text-xs text-[#9CA3AF]">Favorites</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F3F4F6]">
            {tracks.filter((t) => t.isFavorite).length}
          </p>
        </div>
      </div>

      {/* Library Format Mix Visualization */}
      {tracks.length > 0 && (
        <section className="rounded-xl border border-white/[0.08] bg-[#12151B] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F3F4F6]">Library Format Mix</h2>
            <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
              {tracks.length} {tracks.length === 1 ? 'file' : 'files'}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#181C24] overflow-hidden flex gap-0.5">
            {formatBreakdown.map(([fmt, count], idx) => {
              const pct = (count / tracks.length) * 100;
              const opacity = Math.max(0.32, 1 - idx * 0.22);
              return (
                <div
                  key={fmt}
                  style={{
                    width: `${pct}%`,
                    backgroundColor: `rgba(224, 145, 69, ${opacity})`,
                  }}
                  title={`${fmt}: ${count}`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#9CA3AF]">
            {formatBreakdown.map(([fmt, count], idx) => (
              <span key={fmt} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-sm inline-block"
                  style={{
                    backgroundColor: `rgba(224, 145, 69, ${Math.max(0.32, 1 - idx * 0.22)})`,
                  }}
                />
                <span className="text-[#F3F4F6] font-medium">{fmt}</span>
                <span className="font-mono tabular-nums">
                  {count} ({Math.round((count / tracks.length) * 100)}%)
                </span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Two-Column Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl border border-white/[0.08] bg-[#12151B] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#F3F4F6]">Most Played Tracks</h2>
          {topTracks.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-4">
              Play any track in your library to build listening stats.
            </p>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {topTracks.map((track, idx) => {
                const ratio = ((track.playCount ?? 0) / Math.max(1, maxTrackPlays)) * 100;
                return (
                  <li key={track.id} className="py-3 space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="w-5 text-xs font-mono tabular-nums text-[#6B7280]">
                        {idx + 1}
                      </span>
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
                      <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
                        {track.playCount} {track.playCount === 1 ? 'play' : 'plays'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track)}
                        aria-label={`Play ${track.title}`}
                        className="p-2 rounded-lg text-[#9CA3AF] hover:text-[#E09145] hover:bg-white/[0.06]"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="pl-8">
                      <div className="h-1.5 w-full rounded-full bg-[#181C24] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#E09145] transition-all duration-300"
                          style={{ width: `${Math.max(8, ratio)}%` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-white/[0.08] bg-[#12151B] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#F3F4F6]">Recent Play History</h2>
          {listeningHistory.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-4">
              Your recent playback activity will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {listeningHistory.slice(0, 8).map((entry) => (
                <li key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F3F4F6] truncate">
                      {entry.title}
                    </p>
                    <p className="text-xs text-[#9CA3AF] truncate">{entry.artist}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono tabular-nums text-[#9CA3AF]">
                      {formatDuration(entry.duration)}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      {new Date(entry.playedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {topArtists.length > 0 && (
            <div className="pt-3 border-t border-white/[0.06] space-y-2">
              <h3 className="text-xs font-medium text-[#9CA3AF]">Top Artists</h3>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#F3F4F6]">
                {topArtists.map(([artistName, count]) => (
                  <span key={artistName}>
                    {artistName}{' '}
                    <span className="font-mono tabular-nums text-[#9CA3AF]">({count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
