import { memo, useMemo } from 'react';
import { Bookmark, Play, Star } from 'lucide-react';
import {
  AccountOverlaySettings,
  CatalogTitle,
  StreamingProvider,
} from '../types/catalog';
import {
  buildImdbUrl,
  buildNetflixWatchUrl,
  formatYearSpan,
} from '../utils/filterCatalog';
import {
  buildProviderLaunchUrl,
  shortProviderName,
} from '../utils/streamingProviders';
import { PosterArtwork } from './PosterArtwork';

interface CatalogGridProps {
  items: CatalogTitle[];
  account: AccountOverlaySettings;
  watchlistIds: string[];
  selectedProviders?: StreamingProvider[];
  onToggleWatchlist: (id: string) => void;
  onSelectTitle: (item: CatalogTitle) => void;
  onFilterByActor: (actor: string, tmdbPersonId?: number) => void;
  onLaunchTitle: (item: CatalogTitle) => void;
}

export const CatalogGrid = memo(function CatalogGrid({
  items,
  watchlistIds,
  selectedProviders = [],
  onToggleWatchlist,
  onSelectTitle,
  onLaunchTitle,
}: CatalogGridProps) {
  const primaryProvider =
    selectedProviders.length === 1 ? selectedProviders[0] : null;
  const watchlistSet = useMemo(() => new Set(watchlistIds), [watchlistIds]);

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-9 gap-x-2.5 gap-y-4">
      {items.map((item) => {
        const isSaved = watchlistSet.has(item.id);
        const launchUrl = primaryProvider
          ? buildProviderLaunchUrl(
              primaryProvider.name,
              item.title,
              item.netflixId
            )
          : buildNetflixWatchUrl(item);
        const launchLabel = primaryProvider
          ? `Open on ${shortProviderName(primaryProvider.name)}`
          : 'Open on Netflix';

        return (
          <article
            key={item.id}
            className="poster-card-contain group flex flex-col min-w-0"
          >
            {/* Compact 2:3 Cinema Poster Frame */}
            <div className="relative aspect-[2/3] rounded-md overflow-hidden border border-white/[0.08] group-hover:border-white/25 bg-[#141418] transition-colors">
              <button
                type="button"
                onClick={() => onSelectTitle(item)}
                className="w-full h-full block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914]"
                aria-label={`Open details for ${item.title}`}
              >
                <PosterArtwork item={item} dense className="w-full h-full" />
              </button>

              {/* Top-right compact quick actions (no backdrop-blur to prevent GPU OOM on dense grids) */}
              <div className="absolute top-1 right-1 z-20 flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWatchlist(item.id);
                  }}
                  className={`p-1 rounded transition-colors ${
                    isSaved
                      ? 'bg-[#e50914] text-white'
                      : 'bg-black/80 text-zinc-200 hover:bg-black hover:text-white opacity-0 group-hover:opacity-100 focus:opacity-100'
                  }`}
                  aria-label={
                    isSaved
                      ? `Remove ${item.title} from watchlist`
                      : `Save ${item.title} to watchlist`
                  }
                  title={isSaved ? 'Saved in Watchlist' : 'Add to Watchlist'}
                >
                  <Bookmark
                    className={`w-3 h-3 ${isSaved ? 'fill-current' : ''}`}
                  />
                </button>
                <a
                  href={launchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onLaunchTitle(item)}
                  className="p-1 rounded bg-black/80 hover:bg-[#e50914] text-zinc-200 hover:text-white transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                  aria-label={`${launchLabel}: ${item.title}`}
                  title={launchLabel}
                >
                  <Play className="w-3 h-3 fill-current" />
                </a>
              </div>

              {/* Subtle bottom gradient scrim with compact score & format */}
              <div className="absolute inset-x-0 bottom-0 px-1.5 pt-5 pb-1 bg-gradient-to-t from-black/90 via-black/45 to-transparent flex items-end justify-between gap-1 pointer-events-none">
                <span className="text-[9px] text-zinc-300 truncate">
                  {item.type === 'Limited Series' ? 'Series' : item.type}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-mono tabular-nums text-[#f5c518] font-medium shrink-0">
                  <Star className="w-2.5 h-2.5 fill-[#f5c518] text-[#f5c518]" />
                  <span>{item.rating.toFixed(1)}</span>
                </span>
              </div>
            </div>

            {/* Compact 2-line unboxed metadata directly under poster */}
            <div className="pt-1 min-w-0">
              <button
                type="button"
                onClick={() => onSelectTitle(item)}
                className="w-full text-[12px] font-medium text-zinc-100 hover:text-white text-left truncate leading-snug transition-colors block"
                title={item.title}
              >
                {item.title}
              </button>

              <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] text-zinc-500">
                <span className="truncate">
                  <span className="font-mono tabular-nums text-zinc-400">
                    {formatYearSpan(item)}
                  </span>
                  <span className="mx-1" aria-hidden="true">
                    ·
                  </span>
                  <span>{item.language}</span>
                </span>
                <a
                  href={buildImdbUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono tabular-nums text-[9px] text-zinc-500 hover:text-[#f5c518] transition-colors shrink-0"
                  title={`Open ${item.title} on IMDb`}
                >
                  {item.source === 'tmdb' ? 'TMDB' : 'IMDb'}
                </a>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
});
