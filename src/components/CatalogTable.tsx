import { ArrowDown, ArrowUp, Bookmark, Check, Play, Star } from 'lucide-react';
import {
  AccountOverlaySettings,
  CatalogTitle,
  SortDirection,
  SortField,
} from '../types/catalog';
import {
  buildImdbUrl,
  buildNetflixWatchUrl,
  formatDuration,
  formatYearSpan,
} from '../utils/filterCatalog';
import { PosterArtwork } from './PosterArtwork';

interface CatalogTableProps {
  items: CatalogTitle[];
  account: AccountOverlaySettings;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  watchlistIds: string[];
  onToggleWatchlist: (id: string) => void;
  onSelectTitle: (item: CatalogTitle) => void;
  onFilterByActor: (actor: string) => void;
  onLaunchTitle: (item: CatalogTitle) => void;
}

function SortableHeader({
  label,
  field,
  activeField,
  direction,
  onSort,
  align = 'left',
}: {
  label: string;
  field: SortField;
  activeField: SortField;
  direction: SortDirection;
  onSort: (field: SortField) => void;
  align?: 'left' | 'right';
}) {
  const active = activeField === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap ${
        active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
      } ${align === 'right' ? 'justify-end ml-auto' : ''}`}
    >
      <span>{label}</span>
      {active &&
        (direction === 'asc' ? (
          <ArrowUp className="w-3 h-3 text-[#e50914]" />
        ) : (
          <ArrowDown className="w-3 h-3 text-[#e50914]" />
        ))}
    </button>
  );
}

export function CatalogTable({
  items,
  account,
  sortField,
  sortDirection,
  onSort,
  watchlistIds,
  onToggleWatchlist,
  onSelectTitle,
  onFilterByActor,
  onLaunchTitle,
}: CatalogTableProps) {
  return (
    <div className="overflow-x-auto border border-white/[0.08] rounded-lg bg-[#111115]">
      <table className="w-full text-left border-collapse min-w-[860px]">
        <thead>
          <tr className="border-b border-white/[0.08] bg-[#16161c]">
            <th className="py-2.5 pl-4 pr-3 font-normal">
              <SortableHeader
                label="Title"
                field="title"
                activeField={sortField}
                direction={sortDirection}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 px-3 font-normal w-24">
              <SortableHeader
                label="Year"
                field="year"
                activeField={sortField}
                direction={sortDirection}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 px-3 font-normal w-28">
              <SortableHeader
                label="Language"
                field="language"
                activeField={sortField}
                direction={sortDirection}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 px-3 text-xs font-medium text-zinc-400 w-32">
              Subtitles ({account.subtitleLanguage})
            </th>
            <th className="py-2.5 px-3 text-xs font-medium text-zinc-400">
              Lead Cast
            </th>
            <th className="py-2.5 px-3 font-normal w-32">
              <SortableHeader
                label="Length"
                field="duration"
                activeField={sortField}
                direction={sortDirection}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 px-3 font-normal text-right w-28">
              <SortableHeader
                label="IMDb"
                field="rating"
                activeField={sortField}
                direction={sortDirection}
                onSort={onSort}
                align="right"
              />
            </th>
            <th className="py-2.5 pl-3 pr-4 text-right text-xs font-medium text-zinc-400 w-24">
              Play
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] text-xs">
          {items.map((item) => {
            const isSaved = watchlistIds.includes(item.id);
            const hasSub =
              account.subtitleLanguage === 'Any' ||
              item.subtitles.includes(account.subtitleLanguage);

            return (
              <tr
                key={item.id}
                className="hover:bg-white/[0.03] transition-colors"
              >
                <td className="py-2.5 pl-4 pr-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectTitle(item)}
                      className="w-8 h-11 rounded overflow-hidden shrink-0 border border-white/10"
                    >
                      <PosterArtwork item={item} compact className="w-full h-full" />
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectTitle(item)}
                        className="font-medium text-zinc-100 hover:text-white text-left block truncate max-w-[230px]"
                      >
                        {item.title}
                      </button>
                      <div className="text-[11px] text-zinc-500 truncate max-w-[230px]">
                        {item.type} · {item.genres.slice(0, 2).join(', ')} ·{' '}
                        {item.maturity}
                      </div>
                    </div>
                  </div>
                </td>

                <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                  {formatYearSpan(item)}
                </td>

                <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">
                  {item.language}
                </td>

                <td className="py-2.5 px-3 whitespace-nowrap">
                  {item.source === 'tmdb' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400/90">
                      <Check className="w-3 h-3" />
                      <span>Netflix {account.country}</span>
                    </span>
                  ) : hasSub ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400/90">
                      <Check className="w-3 h-3" />
                      <span>
                        {account.subtitleLanguage === 'Any'
                          ? `${item.subtitles.length} tracks`
                          : account.subtitleLanguage}
                      </span>
                    </span>
                  ) : (
                    <span className="text-zinc-500">Unavailable</span>
                  )}
                </td>

                <td className="py-2.5 px-3 text-zinc-400">
                  <div className="truncate max-w-[210px]">
                    {item.cast.length > 0 ? (
                      item.cast.slice(0, 2).map((actor, idx) => (
                        <span key={actor}>
                          {idx > 0 && <span className="mx-1 text-zinc-600">·</span>}
                          <button
                            type="button"
                            onClick={() => onFilterByActor(actor)}
                            className="hover:text-zinc-100 hover:underline transition-colors"
                          >
                            {actor}
                          </button>
                        </span>
                      ))
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectTitle(item)}
                        className="text-zinc-500 hover:text-zinc-200 transition-colors"
                      >
                        View details
                      </button>
                    )}
                  </div>
                </td>

                <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                  {(item.runtimeMinutes && item.runtimeMinutes > 0) ||
                  (item.seasons && item.seasons > 0)
                    ? formatDuration(item)
                    : '—'}
                </td>

                <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                  <a
                    href={buildImdbUrl(item)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-end gap-1 text-zinc-100 hover:text-[#f5c518] font-medium transition-colors"
                    title={
                      item.source === 'tmdb'
                        ? `TMDB ${item.rating.toFixed(1)}/10 (${item.imdbVotes} votes) — Open on IMDb`
                        : `View ${item.title} on IMDb (${item.imdbVotes} votes)`
                    }
                  >
                    <Star className="w-3 h-3 text-[#f5c518] fill-[#f5c518]" />
                    <span>{item.rating.toFixed(1)}</span>
                    <span className="text-[10px] text-zinc-500 font-normal">
                      {item.source === 'tmdb' ? 'TMDB' : `(${item.imdbVotes})`}
                    </span>
                  </a>
                </td>

                <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(item.id)}
                      className={`p-1.5 rounded transition-colors ${
                        isSaved
                          ? 'text-[#e50914] bg-[#e50914]/15'
                          : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                      }`}
                      aria-label={`Bookmark ${item.title}`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`}
                      />
                    </button>
                    <a
                      href={buildNetflixWatchUrl(item)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onLaunchTitle(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#e50914] hover:bg-[#f6121d] text-white text-[11px] font-medium transition-colors"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>Play</span>
                    </a>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
