import { useState, type DragEvent } from 'react';
import { Disc3, FolderPlus, Loader2 } from 'lucide-react';

interface UploadDropzoneProps {
  onFilesSelected: (files: FileList | File[]) => void;
  onTriggerFilePicker: () => void;
  onLoadSampleTracks?: () => void;
  isImporting: boolean;
  compact?: boolean;
}

export function UploadDropzone({
  onFilesSelected,
  onTriggerFilePicker,
  onLoadSampleTracks,
  isImporting,
  compact = false,
}: UploadDropzoneProps) {
  const [isDragActive, setIsDragActive] = useState(false);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragActive) setIsDragActive(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onFilesSelected(event.dataTransfer.files);
    }
  };

  if (compact) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        data-testid="upload-dropzone-compact"
        className={`rounded-xl border border-dashed transition-colors px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          isDragActive
            ? 'border-[#E09145] bg-[#E09145]/10'
            : 'border-white/[0.12] bg-[#12151B] hover:border-white/[0.22]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#181C24] border border-white/[0.08] flex items-center justify-center shrink-0 text-[#E09145]">
            {isImporting ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : (
              <FolderPlus className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#F3F4F6] truncate">
              {isDragActive
                ? 'Drop audio files to add to your library'
                : 'Drag and drop audio files here'}
            </p>
            <p className="text-xs text-[#9CA3AF]">
              MP3 · WAV · FLAC · M4A · OGG — stored locally in your browser
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onTriggerFilePicker}
          disabled={isImporting}
          className="px-4 py-2 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-sm font-medium text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09145]"
        >
          Browse Files
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-testid="upload-dropzone-empty"
      className={`rounded-2xl border border-dashed transition-colors px-6 py-14 sm:py-16 text-center flex flex-col items-center justify-center ${
        isDragActive
          ? 'border-[#E09145] bg-[#E09145]/10'
          : 'border-white/[0.14] bg-[#12151B]'
      }`}
    >
      <div className="w-14 h-14 rounded-xl bg-[#181C24] border border-white/[0.08] flex items-center justify-center text-[#E09145] mb-5">
        {isImporting ? (
          <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
        ) : (
          <FolderPlus className="w-6 h-6" aria-hidden="true" />
        )}
      </div>

      <h2 className="text-xl sm:text-2xl font-semibold text-[#F3F4F6] tracking-tight text-balance max-w-md">
        Your personal music library is empty
      </h2>
      <p className="mt-2.5 text-sm text-[#9CA3AF] max-w-md leading-relaxed">
        Drop audio files here or select them from your device. Track metadata, cover art,
        and audio files stay saved offline on this browser.
      </p>
      <p className="mt-2 text-xs text-[#6B7280] font-mono">
        MP3 · WAV · FLAC · M4A · OGG
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onTriggerFilePicker}
          disabled={isImporting}
          className="px-5 py-2.5 rounded-lg bg-[#E09145] hover:bg-[#EB9E54] disabled:opacity-60 text-[#0B0D10] text-sm font-semibold transition-colors whitespace-nowrap min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09145]"
        >
          {isImporting ? 'Importing Audio...' : 'Select Audio Files'}
        </button>

        {onLoadSampleTracks && (
          <button
            type="button"
            onClick={onLoadSampleTracks}
            disabled={isImporting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] disabled:opacity-60 text-[#F3F4F6] text-sm font-medium transition-colors whitespace-nowrap min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09145]"
          >
            <Disc3 className="w-4 h-4 text-[#E09145]" aria-hidden="true" />
            <span>Load Sample Tracks</span>
          </button>
        )}
      </div>
    </div>
  );
}
