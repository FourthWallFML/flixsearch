import { memo, useState } from 'react';
import { CatalogTitle } from '../types/catalog';

interface PosterArtworkProps {
  item: CatalogTitle;
  className?: string;
  compact?: boolean;
  dense?: boolean;
}

function MotifSvg({
  motif,
  accent,
}: {
  motif: CatalogTitle['artStyle']['motif'];
  accent: string;
}) {
  switch (motif) {
    case 'aperture':
      return (
        <svg
          viewBox="0 0 240 320"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="120"
            cy="145"
            r="74"
            fill="none"
            stroke={accent}
            strokeWidth="1"
          />
          <circle
            cx="120"
            cy="145"
            r="46"
            fill="none"
            stroke={accent}
            strokeWidth="0.75"
            strokeDasharray="3 5"
          />
          <line
            x1="28"
            y1="145"
            x2="212"
            y2="145"
            stroke={accent}
            strokeWidth="0.6"
            opacity="0.6"
          />
          <line
            x1="120"
            y1="52"
            x2="120"
            y2="238"
            stroke={accent}
            strokeWidth="0.6"
            opacity="0.6"
          />
        </svg>
      );
    case 'horizon':
      return (
        <svg
          viewBox="0 0 240 320"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          aria-hidden="true"
        >
          <line x1="20" y1="158" x2="220" y2="158" stroke={accent} strokeWidth="1.2" />
          <line x1="36" y1="170" x2="204" y2="170" stroke={accent} strokeWidth="0.7" opacity="0.7" />
          <line x1="56" y1="182" x2="184" y2="182" stroke={accent} strokeWidth="0.6" opacity="0.45" />
          <path
            d="M72 158 A48 48 0 0 1 168 158"
            fill="none"
            stroke={accent}
            strokeWidth="1"
          />
        </svg>
      );
    case 'monolith':
      return (
        <svg
          viewBox="0 0 240 320"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          aria-hidden="true"
        >
          <rect
            x="84"
            y="56"
            width="72"
            height="172"
            fill="none"
            stroke={accent}
            strokeWidth="1"
          />
          <rect
            x="96"
            y="68"
            width="48"
            height="148"
            fill="none"
            stroke={accent}
            strokeWidth="0.6"
            opacity="0.6"
          />
          <line x1="120" y1="56" x2="120" y2="228" stroke={accent} strokeWidth="0.5" opacity="0.5" />
        </svg>
      );
    case 'lattice':
      return (
        <svg
          viewBox="0 0 240 320"
          className="absolute inset-0 w-full h-full opacity-30 pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M40 80 L200 80 M40 120 L200 120 M40 160 L200 160 M40 200 L200 200"
            stroke={accent}
            strokeWidth="0.6"
          />
          <path
            d="M80 48 L80 232 M120 48 L120 232 M160 48 L160 232"
            stroke={accent}
            strokeWidth="0.6"
          />
          <rect
            x="80"
            y="80"
            width="80"
            height="80"
            fill="none"
            stroke={accent}
            strokeWidth="1.2"
          />
        </svg>
      );
    case 'eclipse':
      return (
        <svg
          viewBox="0 0 240 320"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          aria-hidden="true"
        >
          <circle cx="112" cy="142" r="56" fill="none" stroke={accent} strokeWidth="1" />
          <circle cx="134" cy="142" r="56" fill="none" stroke={accent} strokeWidth="0.7" opacity="0.55" />
        </svg>
      );
    case 'prism':
      return (
        <svg
          viewBox="0 0 240 320"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          aria-hidden="true"
        >
          <polygon
            points="120,62 192,196 48,196"
            fill="none"
            stroke={accent}
            strokeWidth="1"
          />
          <polygon
            points="120,96 164,178 76,178"
            fill="none"
            stroke={accent}
            strokeWidth="0.65"
            opacity="0.6"
          />
        </svg>
      );
  }
}

function getOptimizedPosterUrl(
  url: string | undefined,
  compact: boolean,
  dense: boolean
): string | undefined {
  if (!url) return undefined;
  if (url.includes('image.tmdb.org/t/p/w500/')) {
    if (compact) return url.replace('/t/p/w500/', '/t/p/w185/');
    if (dense) return url.replace('/t/p/w500/', '/t/p/w342/');
  }
  return url;
}

export const PosterArtwork = memo(function PosterArtwork({
  item,
  className = '',
  compact = false,
  dense = false,
}: PosterArtworkProps) {
  const [imgError, setImgError] = useState(false);
  const posterSrc = getOptimizedPosterUrl(item.posterImage, compact, dense);
  const showPhoto = Boolean(posterSrc) && !imgError;

  if (showPhoto) {
    return (
      <div
        className={`relative overflow-hidden bg-[#141418] ${className}`}
      >
        <img
          src={posterSrc}
          alt={`${item.title} (${item.year}) cinema key art`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
        {!compact && !dense && (
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />
            <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 pointer-events-none">
              <span className="text-[11px] font-mono tabular-nums tracking-wider text-zinc-300">
                {item.language}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#f5c518] font-medium">
                {item.source === 'tmdb' ? 'TMDB' : 'IMDb'}{' '}
                {item.rating.toFixed(1)}
              </span>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden film-grain flex flex-col justify-between select-none ${className}`}
      style={{
        background: `linear-gradient(155deg, ${item.artStyle.bgFrom} 0%, ${item.artStyle.bgTo} 100%)`,
      }}
    >
      <MotifSvg motif={item.artStyle.motif} accent={item.artStyle.accent} />

      {/* Top editorial bar */}
      <div
        className={`relative z-10 flex items-center justify-between font-mono tabular-nums text-zinc-400 ${
          dense ? 'px-2.5 pt-2 text-[9px]' : 'px-3.5 pt-3 text-[10px]'
        }`}
      >
        <span>{dense ? item.language : `No. ${item.artStyle.editionNumber}`}</span>
        <span>{item.year}</span>
      </div>

      {/* Center focal typography */}
      <div className={`relative z-10 my-auto ${dense ? 'px-2.5 pb-6' : 'px-4'}`}>
        {!compact && !dense && item.originalTitle && (
          <p
            className="text-[11px] tracking-wide mb-1.5 opacity-80 truncate"
            style={{ color: item.artStyle.accent }}
          >
            {item.originalTitle}
          </p>
        )}
        <p
          className={`font-display font-semibold tracking-tight text-zinc-100 leading-tight ${
            compact
              ? 'text-xs line-clamp-2'
              : dense
                ? 'text-sm line-clamp-3'
                : 'text-lg line-clamp-3'
          }`}
        >
          {item.title}
        </p>
        {!compact && !dense && item.director && (
          <p className="mt-2 text-[11px] text-zinc-400 truncate">
            {item.director}
          </p>
        )}
      </div>

      {/* Bottom accent hairline & metadata */}
      {!compact && !dense && (
        <div className="relative z-10 px-3.5 pb-3 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono tabular-nums">
          <span className="text-zinc-300 truncate">{item.language}</span>
          <span className="text-[#f5c518] font-medium">
            {item.source === 'tmdb' ? 'TMDB' : 'IMDb'} {item.rating.toFixed(1)}
          </span>
        </div>
      )}
    </div>
  );
});
