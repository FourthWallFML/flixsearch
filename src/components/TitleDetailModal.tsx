import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Play,
  Sparkles,
  Star,
  Tv,
  X,
} from 'lucide-react';
import { COUNTRY_OPTIONS } from '../data/netflixCatalog';
import {
  AccountOverlaySettings,
  CatalogTitle,
  StreamingProvider,
  TmdbDetailResponse,
} from '../types/catalog';
import {
  buildImdbUrl,
  buildNetflixWatchUrl,
  formatDuration,
  formatYearSpan,
} from '../utils/filterCatalog';
import {
  buildProviderLaunchUrl,
  getProviderAccentColor,
  shortProviderName,
} from '../utils/streamingProviders';
import { fetchTmdbTitleDetails } from '../utils/tmdbClient';
import { PosterArtwork } from './PosterArtwork';

interface TitleDetailModalProps {
  item: CatalogTitle;
  account: AccountOverlaySettings;
  isSaved: boolean;
  onClose: () => void;
  onToggleWatchlist: (id: string) => void;
  onFilterByActor: (actor: string, tmdbPersonId?: number) => void;
  onFilterByDirector: (director: string, tmdbPersonId?: number) => void;
  onFilterByGenre: (genre: string) => void;
  onFilterByLanguage: (language: string) => void;
  onLaunchTitle: (item: CatalogTitle) => void;
  onFindRelated?: (item: CatalogTitle) => void;
}

export function TitleDetailModal({
  item,
  account,
  isSaved,
  onClose,
  onToggleWatchlist,
  onFilterByActor,
  onFilterByDirector,
  onFilterByGenre,
  onFilterByLanguage,
  onLaunchTitle,
  onFindRelated,
}: TitleDetailModalProps) {
  const [tmdbDetail, setTmdbDetail] = useState<TmdbDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (item.source !== 'tmdb' || !item.tmdbId || !item.mediaType) {
      setTmdbDetail(null);
      return;
    }
    const controller = new AbortController();
    setLoadingDetail(true);
    fetchTmdbTitleDetails(
      item.mediaType,
      item.tmdbId,
      account.country,
      controller.signal
    )
      .then((res) => setTmdbDetail(res))
      .catch(() => setTmdbDetail(null))
      .finally(() => setLoadingDetail(false));

    return () => controller.abort();
  }, [item.id, item.source, item.tmdbId, item.mediaType, account.country]);

  const hasImdbGenres = Boolean(
    tmdbDetail?.imdbGenres && tmdbDetail.imdbGenres.length > 0
  );

  const effectiveItem: CatalogTitle = tmdbDetail
    ? {
        ...item,
        imdbId: tmdbDetail.imdbId || item.imdbId,
        rating: tmdbDetail.imdbRating ?? item.rating,
        imdbVotes: tmdbDetail.imdbVotes || item.imdbVotes,
        genres: hasImdbGenres ? tmdbDetail.imdbGenres! : item.genres,
        runtimeMinutes: tmdbDetail.runtimeMinutes ?? item.runtimeMinutes,
        seasons: tmdbDetail.seasons ?? item.seasons,
        episodes: tmdbDetail.episodes ?? item.episodes,
        director: tmdbDetail.director || item.director,
        cast:
          tmdbDetail.cast.length > 0
            ? tmdbDetail.cast.map((c) => c.name)
            : item.cast,
        audioLanguages:
          tmdbDetail.spokenLanguages.length > 0
            ? tmdbDetail.spokenLanguages
            : item.audioLanguages,
        country: tmdbDetail.country || item.country,
      }
    : item;

  const castEntries =
    tmdbDetail && tmdbDetail.cast.length > 0
      ? tmdbDetail.cast
      : effectiveItem.cast.map((name) => ({
          id: undefined,
          name,
          character: '',
        }));

  const regionProviders: StreamingProvider[] =
    tmdbDetail && tmdbDetail.regionProviders.length > 0
      ? tmdbDetail.regionProviders
      : effectiveItem.availableCountries.includes(account.country)
        ? [{ id: 8, name: 'Netflix', priority: 1, type: 'flatrate' }]
        : [];

  const netflixProvider = regionProviders.find((p) =>
    p.name.toLowerCase().includes('netflix')
  );
  const primaryProvider = netflixProvider ?? regionProviders[0] ?? null;

  const primaryLaunchUrl = primaryProvider
    ? buildProviderLaunchUrl(
        primaryProvider.name,
        effectiveItem.title,
        effectiveItem.netflixId,
        tmdbDetail?.watchLink
      )
    : buildNetflixWatchUrl(effectiveItem);

  const primaryLaunchLabel = primaryProvider
    ? `Open on ${shortProviderName(primaryProvider.name)}`
    : 'Search on Netflix';

  const countryName =
    COUNTRY_OPTIONS.find((c) => c.code === account.country)?.name ??
    account.country;

  const ratingLabel =
    item.source === 'tmdb' && !tmdbDetail?.imdbRating ? 'TMDB' : 'IMDb';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="title-modal-heading"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#121217] border border-white/[0.12] rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 rounded-md bg-black/60 hover:bg-black/90 text-zinc-300 hover:text-white transition-colors"
          aria-label="Close title details"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left Poster Column */}
          <div className="md:col-span-4 bg-[#0e0e12] p-5 flex flex-col justify-between border-b md:border-b-0 md:border-r border-white/[0.08]">
            <div className="aspect-[2/3] w-full max-w-[240px] mx-auto rounded-lg overflow-hidden border border-white/10">
              <PosterArtwork item={effectiveItem} className="w-full h-full" />
            </div>

            {/* Primary Launch & Watchlist Actions */}
            <div className="mt-5 space-y-2">
              <a
                href={primaryLaunchUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onLaunchTitle(effectiveItem)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#e50914] hover:bg-[#f6121d] text-white text-sm font-medium transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{primaryLaunchLabel}</span>
              </a>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onToggleWatchlist(effectiveItem.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    isSaved
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                      : 'bg-[#1a1a22] text-zinc-200 border-white/10 hover:bg-[#23232d]'
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`}
                  />
                  <span>{isSaved ? 'Saved' : 'Watchlist'}</span>
                </button>

                <a
                  href={buildImdbUrl(effectiveItem)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1a1a22] text-zinc-200 border border-white/10 hover:bg-[#23232d] transition-colors"
                >
                  <span>IMDb</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {onFindRelated && (
                <button
                  type="button"
                  onClick={() => {
                    onFindRelated(effectiveItem);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1a1a22] hover:bg-[#252532] text-zinc-100 border border-white/10 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#f5c518]" />
                  <span>Find Related Movies</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Editorial Metadata & Streaming Platforms Column */}
          <div className="md:col-span-8 p-6 space-y-5">
            <div>
              {effectiveItem.originalTitle && (
                <p className="text-xs text-zinc-400 mb-1">
                  {effectiveItem.originalTitle}
                </p>
              )}
              <h2
                id="title-modal-heading"
                className="text-2xl font-display font-bold text-white tracking-tight pr-8"
              >
                {effectiveItem.title}
              </h2>

              {/* Unboxed typographic metadata line */}
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
                <a
                  href={buildImdbUrl(effectiveItem)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono tabular-nums text-zinc-100 hover:text-[#f5c518] font-semibold transition-colors"
                >
                  <Star className="w-3.5 h-3.5 text-[#f5c518] fill-[#f5c518]" />
                  <span>
                    {ratingLabel} {effectiveItem.rating.toFixed(1)}/10
                  </span>
                  {effectiveItem.imdbVotes && (
                    <span className="text-zinc-500 font-normal">
                      ({effectiveItem.imdbVotes})
                    </span>
                  )}
                </a>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatYearSpan(effectiveItem)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{effectiveItem.type}</span>
                {formatDuration(effectiveItem) !== '—' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatDuration(effectiveItem)}
                    </span>
                  </>
                )}
              </div>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">
              {effectiveItem.synopsis}
            </p>

            {loadingDetail && (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e50914]" />
                <span>
                  Loading streaming services, cast, and IMDb link from TMDB…
                </span>
              </div>
            )}

            {/* Where to Watch in User's Country (Multi-Service Launch Buttons) */}
            <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-wide inline-flex items-center gap-1.5">
                  <Tv className="w-3.5 h-3.5 text-zinc-400" />
                  <span>
                    Stream in {countryName} ({account.country})
                  </span>
                </h3>
                {tmdbDetail?.watchLink && (
                  <a
                    href={tmdbDetail.watchLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-zinc-400 hover:text-zinc-200 inline-flex items-center gap-1"
                  >
                    <span>TMDB / JustWatch</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {regionProviders.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {regionProviders.map((prov) => {
                    const launchHref = buildProviderLaunchUrl(
                      prov.name,
                      effectiveItem.title,
                      effectiveItem.netflixId,
                      tmdbDetail?.watchLink
                    );
                    const label = shortProviderName(prov.name);
                    return (
                      <a
                        key={prov.id}
                        href={launchHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#1a1a22] hover:bg-[#252530] border border-white/10 text-xs text-zinc-100 transition-colors"
                      >
                        {prov.logoUrl ? (
                          <img
                            src={prov.logoUrl}
                            alt={label}
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-sm object-cover shrink-0"
                          />
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{
                              backgroundColor: getProviderAccentColor(prov.name),
                            }}
                          />
                        )}
                        <span className="font-medium whitespace-nowrap">
                          {label}
                        </span>
                        {prov.type === 'free' || prov.type === 'ads' ? (
                          <span className="text-[10px] text-emerald-400">
                            Free
                          </span>
                        ) : null}
                        <ExternalLink className="w-3 h-3 text-zinc-400" />
                      </a>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-zinc-500" />
                  <span>
                    No direct subscription or free stream listed for{' '}
                    {account.country} right now.
                  </span>
                </p>
              )}

              {effectiveItem.source !== 'tmdb' && (
                <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>
                    Subtitles:{' '}
                    {effectiveItem.subtitles.slice(0, 6).join(', ')}
                  </span>
                </p>
              )}
            </div>

            {/* Interactive Cast, Director, Genres & Language */}
            <div className="pt-4 border-t border-white/[0.08] space-y-4 text-xs">
              {castEntries.length > 0 && (
                <div>
                  <span className="text-zinc-500 block mb-1.5">
                    Cast (click any actor to filter catalog)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {castEntries.map((actor) => (
                      <button
                        key={`${actor.name}-${actor.id ?? 'local'}`}
                        type="button"
                        onClick={() => {
                          onFilterByActor(actor.name, actor.id);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded bg-[#1b1b22] hover:bg-[#e50914] text-zinc-200 hover:text-white transition-colors"
                      >
                        {actor.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {effectiveItem.director && (
                  <div>
                    <span className="text-zinc-500 block mb-1">
                      Director / Creator
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onFilterByDirector(
                          effectiveItem.director,
                          tmdbDetail?.directorId
                        );
                        onClose();
                      }}
                      className="text-zinc-200 hover:text-[#e50914] hover:underline font-medium"
                    >
                      {effectiveItem.director}
                    </button>
                  </div>
                )}

                <div>
                  <span className="text-zinc-500 block mb-1">
                    Original Language & Country
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onFilterByLanguage(effectiveItem.language);
                      onClose();
                    }}
                    className="text-zinc-200 hover:text-[#e50914] hover:underline font-medium"
                  >
                    {effectiveItem.language}
                  </button>
                  <span className="text-zinc-500"> · {effectiveItem.country}</span>
                </div>
              </div>

              <div>
                <span className="text-zinc-500 block mb-1.5">
                  {hasImdbGenres ? 'Genres (IMDb)' : 'Genres'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {effectiveItem.genres.map((genre) => (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => {
                        onFilterByGenre(genre);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded bg-[#1b1b22] hover:bg-zinc-200 text-zinc-300 hover:text-zinc-950 transition-colors"
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
