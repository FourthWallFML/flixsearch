import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { AccountOverlaySettings, CatalogTitle } from '../types/catalog';
import { extractActorsIndex } from '../utils/filterCatalog';

interface ActorsDirectoryViewProps {
  regionCatalog: CatalogTitle[];
  account: AccountOverlaySettings;
  selectedActors: string[];
  onSelectActor: (actor: string) => void;
  onSelectTitle: (item: CatalogTitle) => void;
}

export function ActorsDirectoryView({
  regionCatalog,
  account,
  selectedActors,
  onSelectActor,
  onSelectTitle,
}: ActorsDirectoryViewProps) {
  const [query, setQuery] = useState('');
  const [minTitles, setMinTitles] = useState<1 | 2>(1);

  const actors = useMemo(
    () => extractActorsIndex(regionCatalog),
    [regionCatalog]
  );

  const filteredActors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return actors.filter((a) => {
      if (a.titles.length < minTitles) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.titles.some((t) => t.title.toLowerCase().includes(q)) ||
        a.languages.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [actors, query, minTitles]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
            Actors in Your {account.country} Library
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Browse {actors.length} cast members streaming with your current
            country and subtitle settings. Click any actor to filter the catalog.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search actor or title..."
              className="pl-8.5 pr-3 py-2 text-xs bg-[#16161c] border border-white/10 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:border-[#e50914] focus:outline-none w-56"
            />
          </div>

          <div className="inline-flex items-center p-0.5 bg-[#16161c] border border-white/[0.08] rounded-md text-xs">
            <button
              type="button"
              onClick={() => setMinTitles(1)}
              className={`px-3 py-1.5 rounded transition-colors whitespace-nowrap ${
                minTitles === 1
                  ? 'bg-zinc-200 text-zinc-950 font-medium'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Cast
            </button>
            <button
              type="button"
              onClick={() => setMinTitles(2)}
              className={`px-3 py-1.5 rounded transition-colors whitespace-nowrap ${
                minTitles === 2
                  ? 'bg-zinc-200 text-zinc-950 font-medium'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              2+ Titles
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredActors.map((actor) => {
          const isSelected = selectedActors.includes(actor.name);
          return (
            <div
              key={actor.name}
              className={`p-4 rounded-lg border transition-colors flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-[#e50914]/10 border-[#e50914]/60'
                  : 'bg-[#121217] border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-display font-semibold text-zinc-100 truncate">
                    {actor.name}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-[#f5c518] shrink-0">
                    IMDb {actor.avgRating.toFixed(1)} avg
                  </span>
                </div>

                {/* Unboxed metadata */}
                <p className="mt-1 text-xs text-zinc-500">
                  <span className="font-mono tabular-nums">
                    {actor.titles.length}{' '}
                    {actor.titles.length === 1 ? 'title' : 'titles'}
                  </span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>{actor.languages.join(', ')}</span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    Latest {actor.latestYear}
                  </span>
                </p>

                <div className="mt-3 space-y-1">
                  {actor.titles.map((title) => (
                    <button
                      key={title.id}
                      type="button"
                      onClick={() => onSelectTitle(title)}
                      className="w-full flex items-center justify-between gap-2 text-xs text-zinc-300 hover:text-white py-0.5 text-left"
                    >
                      <span className="truncate">{title.title}</span>
                      <span className="font-mono tabular-nums text-[11px] text-zinc-500 shrink-0">
                        {title.year} · <span className="text-[#f5c518]">IMDb {title.rating.toFixed(1)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-white/[0.06] flex justify-end">
                <button
                  type="button"
                  onClick={() => onSelectActor(actor.name)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e50914] hover:text-[#ff3b44] transition-colors"
                >
                  <span>Filter catalog by actor</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filteredActors.length === 0 && (
        <div className="py-16 text-center border border-white/[0.08] rounded-lg bg-[#111115]">
          <p className="text-sm text-zinc-300">No actors match "{query}".</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setMinTitles(1);
            }}
            className="mt-3 px-4 py-2 text-xs font-medium bg-[#1b1b22] hover:bg-[#262630] text-zinc-200 rounded-md"
          >
            Clear actor search
          </button>
        </div>
      )}
    </div>
  );
}
