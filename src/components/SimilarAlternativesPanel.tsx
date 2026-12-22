import { useMemo, useState } from 'react';
import { ExternalLink, Film, Loader2, Star } from 'lucide-react';
import {
  AccountOverlaySettings,
  CatalogTitle,
  StreamingProvider,
  TmdbAlternativesResponse,
} from '../types/catalog';
import {
  buildProviderLaunchUrl,
  getProviderAccentColor,
  shortProviderName,
} from '../utils/streamingProviders';
import { CatalogGrid } from './CatalogGrid';

type AlternativeTab = 'all' | 'similar' | 'actor' | 'director' | 'genre';

interface SimilarAlternativesPanelProps {
  searchQuery: string;
  activeServicesLabel: string;
  account: AccountOverlaySettings;
  data: TmdbAlternativesResponse | null;
  loading: boolean;
  watchlistIds: string[];
  selectedProviders: StreamingProvider[];
  variant?: 'unavailable' | 'related';
  onHide?: () => void;
  onToggleWatchlist: (id: string) => void;
  onSelectTitle: (item: CatalogTitle) => void;
  onFilterByActor: (actor: string, tmdbPersonId?: number) => void;
  onFilterByDirector: (director: string, tmdbPersonId?: number) => void;
  onFilterByGenre: (genre: string) => void;
  onLaunchTitle: (item: CatalogTitle) => void;
  onClearSearch: () => void;
  onShowAllServices?: () => void;
}

export function SimilarAlternativesPanel({
  searchQuery,
  activeServicesLabel,
  account,
  data,
  loading,
  watchlistIds,
  selectedProviders,
  variant = 'unavailable',
  onHide,
  onToggleWatchlist,
  onSelectTitle,
  onFilterByActor,
  onFilterByDirector,
  onFilterByGenre,
  onLaunchTitle,
  onClearSearch,
  onShowAllServices,
}: SimilarAlternativesPanelProps) {
  const [activeTab, setActiveTab] = useState<AlternativeTab>('all');

  const allUnique = useMemo(() => {
    if (!data) return [];
    const seen = new Set<string>();
    const combined: CatalogTitle[] = [];
    for (const list of [
      data.groups.similar,
      data.groups.byActor,
      data.groups.byDirector,
      data.groups.byGenre,
    ]) {
      for (const item of list) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          combined.push(item);
        }
      }
    }
    return combined;
  }, [data]);

  const tabItems = useMemo(() => {
    if (!data) return [];
    switch (activeTab) {
      case 'similar':
        return data.groups.similar;
      case 'actor':
        return data.groups.byActor;
      case 'director':
        return data.groups.byDirector;
      case 'genre':
        return data.groups.byGenre;
      case 'all':
      default:
        return allUnique;
    }
  }, [activeTab, data, allUnique]);

  if (loading) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#111115] p-8 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="w-5 h-5 animate-spin text-[#e50914]" />
        <p className="text-sm text-zinc-200 font-medium">
          {variant === 'related'
            ? `Finding related titles for "${searchQuery}" on ${activeServicesLabel}…`
            : `"${searchQuery}" isn't in ${activeServicesLabel} — finding similar titles available to stream…`}
        </p>
        <p className="text-xs text-zinc-500">
          Checking matching cast, director, genres, and recommendations in{' '}
          {account.country}.
        </p>
      </div>
    );
  }

  const matched = data?.matchedTitle ?? null;

  const tabs: { id: AlternativeTab; label: string; count: number }[] = [
    { id: 'all', label: 'All Similar', count: allUnique.length },
    {
      id: 'similar',
      label: 'Similar Titles',
      count: data?.groups.similar.length ?? 0,
    },
    {
      id: 'actor',
      label: 'Same Actors / Actresses',
      count: data?.groups.byActor.length ?? 0,
    },
    {
      id: 'director',
      label: 'Same Director',
      count: data?.groups.byDirector.length ?? 0,
    },
    {
      id: 'genre',
      label: 'Same Genres',
      count: data?.groups.byGenre.length ?? 0,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Matched Title Summary (full banner for unavailable, compact header for found related) */}
      {variant === 'unavailable' ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121217] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row gap-4">
            {matched?.posterImage ? (
              <img
                src={matched.posterImage}
                alt={`${matched.title} (${matched.year})`}
                referrerPolicy="no-referrer"
                className="w-20 h-30 rounded-md object-cover border border-white/10 shrink-0"
              />
            ) : (
              <div className="w-20 h-30 rounded-md bg-[#18181f] border border-white/10 flex items-center justify-center shrink-0">
                <Film className="w-6 h-6 text-zinc-600" />
              </div>
            )}

            <div className="flex-1 min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-amber-400 font-medium">
                    Not currently streaming on {activeServicesLabel} (
                    {account.country})
                  </p>
                  <h2 className="text-lg font-display font-bold text-white tracking-tight mt-0.5">
                    {matched ? `${matched.title} (${matched.year})` : searchQuery}
                  </h2>
                </div>

              <div className="flex items-center gap-2 shrink-0">
                {onShowAllServices && (
                  <button
                    type="button"
                    onClick={onShowAllServices}
                    className="px-2.5 py-1 text-xs bg-[#1b1b22] hover:bg-[#252530] text-zinc-200 border border-white/10 rounded-md transition-colors whitespace-nowrap"
                  >
                    Search All Services
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="px-2.5 py-1 text-xs text-zinc-400 hover:text-white underline underline-offset-2 whitespace-nowrap"
                >
                  Clear search
                </button>
              </div>
            </div>

            {matched && (
              <>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
                  {matched.rating > 0 && (
                    <>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-zinc-200">
                        <Star className="w-3 h-3 text-[#f5c518] fill-[#f5c518]" />
                        {matched.rating.toFixed(1)}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  {matched.director && (
                    <>
                      <span>
                        Director:{' '}
                        <button
                          type="button"
                          onClick={() => {
                            onClearSearch();
                            onFilterByDirector(
                              matched.director!.name,
                              matched.director!.id
                            );
                          }}
                          className="text-zinc-200 hover:text-[#e50914] hover:underline"
                        >
                          {matched.director.name}
                        </button>
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  {matched.genres.length > 0 && (
                    <span>
                      {matched.genres.map((g, i) => (
                        <span key={g}>
                          {i > 0 && ', '}
                          <button
                            type="button"
                            onClick={() => {
                              onClearSearch();
                              onFilterByGenre(g);
                            }}
                            className="text-zinc-300 hover:text-white hover:underline"
                          >
                            {g}
                          </button>
                        </span>
                      ))}
                    </span>
                  )}
                </div>

                {matched.cast.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-zinc-500">Cast:</span>
                    {matched.cast.map((actor) => (
                      <button
                        key={`${actor.name}-${actor.id ?? 'local'}`}
                        type="button"
                        onClick={() => {
                          onClearSearch();
                          onFilterByActor(actor.name, actor.id);
                        }}
                        className="px-2 py-0.5 rounded bg-[#1a1a22] hover:bg-[#e50914] text-zinc-200 hover:text-white transition-colors"
                      >
                        {actor.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* If it IS streaming on other services in the user's region, show them directly */}
                {matched.availableOnOtherProviders.length > 0 && (
                  <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-emerald-400 font-medium">
                      Available in {account.country} on:
                    </span>
                    {matched.availableOnOtherProviders.map((prov) => {
                      const label = shortProviderName(prov.name);
                      return (
                        <a
                          key={prov.id}
                          href={buildProviderLaunchUrl(prov.name, matched.title)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1a1a22] hover:bg-[#262632] border border-white/10 text-zinc-100 transition-colors"
                        >
                          {prov.logoUrl ? (
                            <img
                              src={prov.logoUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-3.5 h-3.5 rounded-[3px] object-cover"
                            />
                          ) : (
                            <span
                              className="w-2 h-2 rounded-[2px]"
                              style={{
                                backgroundColor: getProviderAccentColor(
                                  prov.name
                                ),
                              }}
                            />
                          )}
                          <span>{label}</span>
                          <ExternalLink className="w-3 h-3 text-zinc-400" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </>
            )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-white/[0.08] bg-[#121217] px-4 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
              <span className="text-sm font-display font-semibold text-white">
                Related to{' '}
                {matched ? `${matched.title} (${matched.year})` : searchQuery}
              </span>
              {matched?.director && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Director:{' '}
                    <button
                      type="button"
                      onClick={() => {
                        onClearSearch();
                        onFilterByDirector(
                          matched.director!.name,
                          matched.director!.id
                        );
                      }}
                      className="text-zinc-200 hover:text-[#e50914] hover:underline"
                    >
                      {matched.director.name}
                    </button>
                  </span>
                </>
              )}
              {matched && matched.genres.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {matched.genres.map((g, i) => (
                      <span key={g}>
                        {i > 0 && ', '}
                        <button
                          type="button"
                          onClick={() => {
                            onClearSearch();
                            onFilterByGenre(g);
                          }}
                          className="text-zinc-300 hover:text-white hover:underline"
                        >
                          {g}
                        </button>
                      </span>
                    ))}
                  </span>
                </>
              )}
            </div>

            {onHide && (
              <button
                type="button"
                onClick={onHide}
                className="text-xs text-zinc-400 hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                Hide related
              </button>
            )}
          </div>

          {matched && matched.cast.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-zinc-500">Cast:</span>
              {matched.cast.map((actor) => (
                <button
                  key={`${actor.name}-${actor.id ?? 'local'}`}
                  type="button"
                  onClick={() => {
                    onClearSearch();
                    onFilterByActor(actor.name, actor.id);
                  }}
                  className="px-2 py-0.5 rounded bg-[#1a1a22] hover:bg-[#e50914] text-zinc-200 hover:text-white transition-colors"
                >
                  {actor.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Similar Available Alternatives Section */}
      {allUnique.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-display font-semibold text-zinc-100">
                {variant === 'related'
                  ? `Related titles streaming on ${activeServicesLabel}`
                  : 'Available alternatives you can stream right now'}
              </h3>
              <p className="text-xs text-zinc-400">
                Matched from {matched ? matched.title : `"${searchQuery}"`} by
                cast, director, genres, and viewer similarity
              </p>
            </div>

            {/* Interactive Category Switcher */}
            <div className="flex flex-wrap items-center gap-1 p-0.5 bg-[#14141a] border border-white/[0.08] rounded-md self-start sm:self-auto">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                const disabled = tab.count === 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-2.5 py-1 text-xs rounded transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#e50914] text-white font-medium'
                        : disabled
                          ? 'text-zinc-600 cursor-not-allowed'
                          : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className="font-mono tabular-nums opacity-75">
                      ({tab.count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <CatalogGrid
            items={tabItems}
            account={account}
            watchlistIds={watchlistIds}
            selectedProviders={selectedProviders}
            onToggleWatchlist={onToggleWatchlist}
            onSelectTitle={onSelectTitle}
            onFilterByActor={onFilterByActor}
            onLaunchTitle={onLaunchTitle}
          />
        </div>
      ) : (
        <div className="py-12 px-6 text-center border border-white/[0.08] rounded-xl bg-[#111115] space-y-2">
          <p className="text-sm font-medium text-zinc-200">
            No streaming alternatives found for "{searchQuery}" on{' '}
            {activeServicesLabel}
          </p>
          <p className="text-xs text-zinc-400">
            Try switching to All Services or checking a different spelling.
          </p>
        </div>
      )}
    </div>
  );
}
