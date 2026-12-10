import { ArrowDownUp, Search, X } from 'lucide-react';
import type { SortDirection, SortField } from '../types/music';

interface LibraryToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: SortField;
  sortDir: SortDirection;
  onSortByChange: (field: SortField) => void;
  onToggleSortDir: () => void;
  resultCount: number;
}

export function LibraryToolbar({
  searchQuery,
  onSearchChange,
  sortBy,
  sortDir,
  onSortByChange,
  onToggleSortDir,
  resultCount,
}: LibraryToolbarProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search
          className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search tracks, artists, or albums..."
          aria-label="Search music library"
          className="w-full h-10 pl-10 pr-9 rounded-lg bg-[#12151B] border border-white/[0.1] text-sm text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#E09145] transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#9CA3AF] hover:text-[#F3F4F6] rounded"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {searchQuery && (
          <span className="text-xs text-[#9CA3AF] font-mono tabular-nums mr-1">
            {resultCount} {resultCount === 1 ? 'match' : 'matches'}
          </span>
        )}

        <label htmlFor="sort-field" className="sr-only">
          Sort tracks by
        </label>
        <select
          id="sort-field"
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value as SortField)}
          className="h-10 px-3 rounded-lg bg-[#12151B] border border-white/[0.1] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#E09145]"
        >
          <option value="addedAt">Date Added</option>
          <option value="title">Title</option>
          <option value="artist">Artist</option>
          <option value="duration">Duration</option>
          <option value="playCount">Most Played</option>
        </select>

        <button
          type="button"
          onClick={onToggleSortDir}
          aria-label={`Sort direction: ${sortDir === 'asc' ? 'Ascending' : 'Descending'}`}
          className="h-10 px-3 rounded-lg bg-[#12151B] hover:bg-[#181C24] border border-white/[0.1] text-xs font-medium text-[#F3F4F6] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <ArrowDownUp className="w-3.5 h-3.5 text-[#E09145]" aria-hidden="true" />
          <span>{sortDir === 'asc' ? 'Asc' : 'Desc'}</span>
        </button>
      </div>
    </div>
  );
}
