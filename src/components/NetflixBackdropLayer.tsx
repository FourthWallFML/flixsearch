import { Layers, Play } from 'lucide-react';
import {
  COUNTRY_OPTIONS,
  HERO_SPOTLIGHT_IMAGE,
} from '../data/netflixCatalog';
import { AccountOverlaySettings, CatalogTitle } from '../types/catalog';
import { buildNetflixWatchUrl, formatYearSpan } from '../utils/filterCatalog';
import { PosterArtwork } from './PosterArtwork';

interface NetflixBackdropLayerProps {
  featuredTitle: CatalogTitle;
  rowTitles: CatalogTitle[];
  account: AccountOverlaySettings;
  overlayOpen: boolean;
  onOpenOverlay: () => void;
  onSelectTitle: (item: CatalogTitle) => void;
  onLaunchTitle: (item: CatalogTitle) => void;
}

export function NetflixBackdropLayer({
  featuredTitle,
  rowTitles,
  account,
  overlayOpen,
  onOpenOverlay,
  onSelectTitle,
  onLaunchTitle,
}: NetflixBackdropLayerProps) {
  const countryName =
    COUNTRY_OPTIONS.find((c) => c.code === account.country)?.name ??
    account.country;

  return (
    <div
      className={`fixed inset-0 z-0 overflow-y-auto bg-[#0b0b0d] transition-all duration-300 ${
        overlayOpen
          ? 'scale-[0.99] opacity-35 pointer-events-none select-none'
          : 'opacity-100'
      }`}
      aria-hidden={overlayOpen}
    >
      {/* Simulated Netflix Browse Canvas underneath the Overlay */}
      <div className="relative min-h-screen pb-28">
        {/* Background widescreen spotlight */}
        <div className="relative h-[68vh] min-h-[460px] w-full overflow-hidden">
          <img
            src={HERO_SPOTLIGHT_IMAGE}
            alt="Netflix cinema showcase backdrop"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0d] via-[#0b0b0d]/45 to-black/55" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b0b0d]/90 via-[#0b0b0d]/40 to-transparent" />

          {/* Simulated quiet Netflix top row */}
          <div className="absolute top-0 left-0 right-0 px-8 py-5 flex items-center justify-between text-xs text-zinc-300">
            <div className="flex items-center gap-8">
              <span className="font-display font-bold text-xl tracking-tight text-[#e50914]">
                NETFLIX
              </span>
              <div className="hidden sm:flex items-center gap-5 text-zinc-300/90">
                <span className="text-white font-medium">Home</span>
                <span>TV Shows</span>
                <span>Movies</span>
                <span>New & Popular</span>
                <span>My List</span>
              </div>
            </div>
            <div className="text-xs text-zinc-300 font-mono">
              {account.profileName} · {account.country}
            </div>
          </div>

          {/* Spotlight Title Info */}
          <div className="absolute bottom-14 left-8 right-8 max-w-xl space-y-3">
            <p className="text-xs text-zinc-300">
              Streaming in {countryName} · {account.subtitleLanguage} subtitles
            </p>
            <h2 className="text-4xl sm:text-5xl font-display font-bold text-white tracking-tight">
              {featuredTitle.title}
            </h2>
            <p className="text-sm text-zinc-300 line-clamp-3 leading-relaxed">
              {featuredTitle.synopsis}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href={buildNetflixWatchUrl(featuredTitle)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onLaunchTitle(featuredTitle)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 text-sm font-semibold transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play</span>
              </a>
              <button
                type="button"
                onClick={onOpenOverlay}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#e50914] hover:bg-[#f6121d] text-white text-sm font-semibold transition-colors"
              >
                <Layers className="w-4 h-4" />
                <span>Open FlixIndex Filters</span>
              </button>
            </div>
          </div>
        </div>

        {/* Underlying Netflix Browse Row */}
        <div className="px-8 -mt-4 relative z-10 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-display font-semibold text-zinc-100">
              Top Matches in {countryName}
            </h3>
            <button
              type="button"
              onClick={onOpenOverlay}
              className="text-xs text-zinc-400 hover:text-white transition-colors"
            >
              Filter by year, language & actors →
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
            {rowTitles.slice(0, 6).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTitle(item);
                  onOpenOverlay();
                }}
                className="group text-left"
              >
                <div className="aspect-[3/4] rounded-md overflow-hidden border border-white/10">
                  <PosterArtwork item={item} className="w-full h-full" />
                </div>
                <p className="mt-2 text-xs font-medium text-zinc-200 truncate group-hover:text-white">
                  {item.title}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-zinc-500">
                  {formatYearSpan(item)} · {item.language}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Floating bottom-right launcher button when overlay is minimized */}
      {!overlayOpen && (
        <button
          type="button"
          onClick={onOpenOverlay}
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2.5 px-5 py-3 rounded-lg bg-[#e50914] hover:bg-[#f6121d] text-white text-sm font-semibold shadow-2xl shadow-black/70 transition-transform duration-150 hover:scale-[1.02]"
        >
          <Layers className="w-4 h-4" />
          <span>Open FlixIndex Overlay</span>
        </button>
      )}
    </div>
  );
}
