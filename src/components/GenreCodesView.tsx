import { useMemo, useState } from 'react';
import { ExternalLink, Filter, Search } from 'lucide-react';
import { NETFLIX_GENRE_CODES } from '../data/genreCodes';
import {
  AccountOverlaySettings,
  CatalogTitle,
  FilterState,
  NetflixGenreCode,
} from '../types/catalog';
import { DEFAULT_FILTERS, matchesFilters } from '../utils/filterCatalog';

interface GenreCodesViewProps {
  regionCatalog: CatalogTitle[];
  account: AccountOverlaySettings;
  onApplyCodeFilter: (partial: Partial<FilterState>) => void;
}

const CODE_CATEGORIES = ['All', 'International', 'Genre', 'Format', 'Curated'];

export function GenreCodesView({
  regionCatalog,
  account,
  onApplyCodeFilter,
}: GenreCodesViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const codesWithCounts = useMemo(() => {
    return NETFLIX_GENRE_CODES.map((entry) => {
      const merged: FilterState = {
        ...DEFAULT_FILTERS,
        ...entry.matchingFilter,
      };
      const matchCount = regionCatalog.filter((item) =>
        matchesFilters(item, merged)
      ).length;
      return { ...entry, matchCount };
    });
  }, [regionCatalog]);

  const visibleCodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return codesWithCounts.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.code.includes(q) ||
        entry.description.toLowerCase().includes(q)
      );
    });
  }, [codesWithCounts, query, category]);

  const handleApply = (entry: NetflixGenreCode) => {
    onApplyCodeFilter(entry.matchingFilter);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">
            Netflix Secret Genre Codes
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Apply curated sub-genres inside your {account.country} overlay or
            jump straight to the hidden Netflix category URL.
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search code or category..."
            className="pl-8.5 pr-3 py-2 text-xs bg-[#16161c] border border-white/10 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:border-[#e50914] focus:outline-none w-64"
          />
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CODE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
              category === cat
                ? 'bg-[#e50914] text-white font-medium'
                : 'bg-[#16161c] text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleCodes.map((entry) => (
          <div
            key={entry.code}
            className="p-4 rounded-lg bg-[#121217] border border-white/[0.08] hover:border-white/20 transition-colors flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-display font-semibold text-zinc-100">
                  {entry.name}
                </h2>
                <span className="font-mono tabular-nums text-xs text-[#e50914] font-medium shrink-0">
                  #{entry.code}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {entry.category} ·{' '}
                <span className="font-mono tabular-nums">
                  {entry.matchCount} playable in {account.country}
                </span>
              </p>
              <p className="mt-2.5 text-xs text-zinc-400 leading-relaxed">
                {entry.description}
              </p>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleApply(entry)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1b1b22] hover:bg-zinc-100 text-zinc-200 hover:text-zinc-950 text-xs font-medium transition-colors whitespace-nowrap"
              >
                <Filter className="w-3 h-3" />
                <span>Filter in Overlay</span>
              </button>

              <a
                href={`https://www.netflix.com/browse/genre/${entry.code}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors whitespace-nowrap"
              >
                <span>Open on Netflix</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
