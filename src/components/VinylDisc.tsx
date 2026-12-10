import { useState } from 'react';
import { Disc3 } from 'lucide-react';

const DEFAULT_COVER_PATH = '/src/assets/images/default_album_cover_1796894591858.jpg';

interface VinylDiscProps {
  src: string | null;
  alt: string;
  isPlaying: boolean;
  accentRgb: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<VinylDiscProps['size']>, { outer: string; label: string; spindle: string }> = {
  sm: {
    outer: 'w-20 h-20',
    label: 'w-10 h-10',
    spindle: 'w-2 h-2',
  },
  md: {
    outer: 'w-28 h-28 sm:w-32 sm:h-32',
    label: 'w-14 h-14 sm:w-16 sm:h-16',
    spindle: 'w-2.5 h-2.5',
  },
  lg: {
    outer: 'w-44 h-44 sm:w-56 sm:h-56',
    label: 'w-22 h-22 sm:w-28 sm:h-28',
    spindle: 'w-3.5 h-3.5',
  },
};

export function VinylDisc({
  src,
  alt,
  isPlaying,
  accentRgb,
  size = 'md',
}: VinylDiscProps) {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = src || DEFAULT_COVER_PATH;
  const dims = SIZE_CLASSES[size];

  return (
    <div
      className={`${dims.outer} relative shrink-0 rounded-full flex items-center justify-center select-none`}
      style={{
        boxShadow: isPlaying
          ? `0 16px 40px -10px rgba(${accentRgb}, 0.32), 0 0 0 1px rgba(255,255,255,0.1)`
          : '0 10px 28px -8px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255,255,255,0.08)',
      }}
    >
      {/* Rotating vinyl platter + label */}
      <div
        className="w-full h-full rounded-full animate-vinyl-spin relative flex items-center justify-center overflow-hidden"
        style={{
          animationPlayState: isPlaying ? 'running' : 'paused',
          background:
            'repeating-radial-gradient(circle at center, #0e1015 0px, #0e1015 2px, #191d26 3px, #12151c 4px)',
        }}
      >
        {/* Subtle diagonal turntable light sheen */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background:
              'conic-gradient(from 35deg, rgba(255,255,255,0.09) 0deg, transparent 55deg, transparent 180deg, rgba(255,255,255,0.06) 220deg, transparent 285deg)',
          }}
        />

        {/* Center album art label */}
        <div
          className={`${dims.label} relative z-10 rounded-full overflow-hidden border-2 border-[#0B0D10] bg-[#181C24] flex items-center justify-center shadow-inner`}
        >
          {hasError ? (
            <Disc3 className="w-6 h-6 text-[#9CA3AF]" aria-hidden="true" />
          ) : (
            <img
              src={resolvedSrc}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setHasError(true)}
              className="w-full h-full object-cover"
            />
          )}
        </div>

        {/* Precision center spindle */}
        <div
          aria-hidden="true"
          className={`${dims.spindle} absolute z-20 rounded-full bg-[#0B0D10] border border-white/25`}
        />
      </div>
    </div>
  );
}
