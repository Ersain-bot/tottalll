import { memo, useState } from 'react';
import { Disc3 } from 'lucide-react';

const DEFAULT_COVER_PATH = '/src/assets/images/default_album_cover_1796894591858.jpg';

interface AlbumCoverProps {
  src: string | null;
  alt: string;
  sizeClass?: string;
}

export const AlbumCover = memo(function AlbumCover({
  src,
  alt,
  sizeClass = 'w-10 h-10',
}: AlbumCoverProps) {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = src || DEFAULT_COVER_PATH;

  if (hasError) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-md bg-[#181C24] border border-white/[0.08] flex items-center justify-center text-[#9CA3AF]`}
        aria-label={alt}
      >
        <Disc3 className="w-5 h-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${sizeClass} shrink-0 rounded-md object-cover bg-[#181C24] border border-white/[0.08]`}
    />
  );
});
