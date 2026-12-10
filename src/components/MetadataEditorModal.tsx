import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import type { TrackRecord } from '../types/music';
import { resizeCoverArtFile } from '../utils/colorExtractor';
import { AlbumCover } from './AlbumCover';

interface MetadataEditorModalProps {
  track: TrackRecord | null;
  onClose: () => void;
  onSave: (
    trackId: string,
    patch: {
      title: string;
      artist: string;
      album: string;
      coverArtDataUrl: string | null;
    }
  ) => Promise<void>;
}

export function MetadataEditorModal({
  track,
  onClose,
  onSave,
}: MetadataEditorModalProps) {
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState(track?.title ?? '');
  const [artist, setArtist] = useState(track?.artist ?? '');
  const [album, setAlbum] = useState(track?.album ?? '');
  const [coverArtDataUrl, setCoverArtDataUrl] = useState<string | null>(
    track?.coverArtDataUrl ?? null
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!track) return null;

  const handleCoverChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const resized = await resizeCoverArtFile(file, 512);
      setCoverArtDataUrl(resized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load cover art.');
    } finally {
      event.target.value = '';
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Track title is required.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await onSave(track.id, {
        title: title.trim(),
        artist: artist.trim() || 'Unknown Artist',
        album: album.trim() || 'Single / Local Library',
        coverArtDataUrl,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update metadata.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="metadata-editor-title"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#12151B] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 id="metadata-editor-title" className="text-base font-semibold text-[#F3F4F6]">
            Edit Track Metadata
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close metadata editor"
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="flex items-center gap-4">
            <AlbumCover
              src={coverArtDataUrl}
              alt={`${title} cover`}
              sizeClass="w-20 h-20"
            />
            <div className="space-y-2">
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleCoverChange(e)}
                className="sr-only"
                aria-label="Upload custom cover art"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-xs font-medium text-[#F3F4F6]"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#E09145]" aria-hidden="true" />
                  <span>Change Cover</span>
                </button>
                {coverArtDataUrl && (
                  <button
                    type="button"
                    onClick={() => setCoverArtDataUrl(null)}
                    aria-label="Remove custom cover art"
                    className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <p className="text-xs text-[#6B7280]">
                JPG, PNG, or WebP · automatically resized
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="meta-title" className="block text-xs font-medium text-[#9CA3AF]">
              Track Title
            </label>
            <input
              id="meta-title"
              type="text"
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/[0.1] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#E09145]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="meta-artist" className="block text-xs font-medium text-[#9CA3AF]">
              Artist
            </label>
            <input
              id="meta-artist"
              type="text"
              maxLength={200}
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/[0.1] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#E09145]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="meta-album" className="block text-xs font-medium text-[#9CA3AF]">
              Album
            </label>
            <input
              id="meta-album"
              type="text"
              maxLength={200}
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/[0.1] text-sm text-[#F3F4F6] focus:outline-none focus:border-[#E09145]"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#181C24] hover:bg-[#222834] text-sm font-medium text-[#F3F4F6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-lg bg-[#E09145] hover:bg-[#EB9E54] disabled:opacity-60 text-[#0B0D10] text-sm font-semibold"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
