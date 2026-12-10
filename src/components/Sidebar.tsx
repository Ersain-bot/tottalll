import type { User } from 'firebase/auth';
import {
  Album,
  BarChart3,
  Cloud,
  CloudOff,
  Disc3,
  Heart,
  ListMusic,
  LogIn,
  LogOut,
  Music2,
  UserRound,
} from 'lucide-react';
import type { CloudSyncStatus, LibraryTab, PlaylistRecord } from '../types/music';
import { formatTotalDuration } from '../utils/formatters';

interface SidebarProps {
  activeTab: LibraryTab;
  onSelectTab: (tab: LibraryTab) => void;
  trackCount: number;
  favoriteCount: number;
  playlistCount: number;
  totalDuration: number;
  playlists: PlaylistRecord[];
  selectedPlaylistId: string | null;
  onOpenPlaylist: (playlistId: string) => void;
  user: User | null;
  cloudStatus: CloudSyncStatus;
  isAuthenticating: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  trackCount,
  favoriteCount,
  playlistCount,
  totalDuration,
  playlists,
  selectedPlaylistId,
  onOpenPlaylist,
  user,
  cloudStatus,
  isAuthenticating,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  const navItems: Array<{
    id: LibraryTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'songs', label: 'All Songs', icon: Music2, count: trackCount },
    { id: 'playlists', label: 'Playlists', icon: ListMusic, count: playlistCount },
    { id: 'artists', label: 'Artists', icon: UserRound },
    { id: 'albums', label: 'Albums', icon: Album },
    { id: 'favorites', label: 'Favorites', icon: Heart, count: favoriteCount },
    { id: 'insights', label: 'Listening Insights', icon: BarChart3 },
  ];

  return (
    <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-[#12151B] border-r border-white/[0.08] p-5 justify-between overflow-y-auto">
      <div className="space-y-6">
        <div className="flex items-center px-2 pt-1">
          <span className="text-xl font-bold tracking-tight text-[#F3F4F6] whitespace-nowrap">
            Cadence
          </span>
        </div>

        <nav aria-label="Library navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#181C24] text-[#F3F4F6] border border-white/[0.08]'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181C24]/50 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#E09145]' : 'text-[#9CA3AF]'
                  }`}
                />
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="ml-auto font-mono tabular-nums text-xs text-[#9CA3AF]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {playlists.length > 0 && (
          <div className="pt-4 border-t border-white/[0.06] space-y-1.5">
            <p className="px-2 text-xs font-medium text-[#6B7280]">Your Playlists</p>
            <div className="space-y-0.5 max-h-40 overflow-y-auto">
              {playlists.slice(0, 6).map((pl) => {
                const isSelected =
                  activeTab === 'playlists' && selectedPlaylistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onOpenPlaylist(pl.id)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center gap-2 transition-colors ${
                      isSelected
                        ? 'text-[#E09145] bg-[#181C24]'
                        : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#181C24]/40'
                    }`}
                  >
                    <Disc3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{pl.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-white/[0.06] space-y-2.5 px-2">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Tracks</span>
            <span className="font-mono tabular-nums text-[#F3F4F6]">{trackCount}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
            <span>Total Time</span>
            <span className="font-mono tabular-nums text-[#F3F4F6]">
              {formatTotalDuration(totalDuration)}
            </span>
          </div>
        </div>
      </div>

      {/* Cloud Sync & Account Box */}
      <div className="pt-4 border-t border-white/[0.08] space-y-3">
        {user ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User avatar'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-white/[0.1] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#181C24] border border-white/[0.1] flex items-center justify-center text-xs font-semibold text-[#E09145] shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#F3F4F6] truncate">
                  {user.displayName || 'Cloud Account'}
                </p>
                <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1">
                  <Cloud className="w-3 h-3 text-[#E09145] shrink-0" aria-hidden="true" />
                  <span>
                    {cloudStatus === 'synced'
                      ? 'Cloud Synced'
                      : cloudStatus === 'connecting'
                        ? 'Connecting...'
                        : cloudStatus === 'error'
                          ? 'Sync Error'
                          : 'Cloud Active'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.08] text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Local-only mode</span>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={isAuthenticating}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] disabled:opacity-60 text-xs font-medium text-[#F3F4F6] transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-[#E09145]" aria-hidden="true" />
              <span>{isAuthenticating ? 'Signing in...' : 'Sync with Google'}</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
