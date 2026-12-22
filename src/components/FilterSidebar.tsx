import { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATALOG_MAX_YEAR,
  CATALOG_MIN_YEAR,
} from '../data/netflixCatalog';
import { QuickPrefilter } from '../data/prefilters';
import {
  CatalogTitle,
  DurationBucket,
  FilterPreset,
  FilterState,
  MaturityRating,
  TitleType,
  TmdbPersonResult,
} from '../types/catalog';
import { searchTmdbPerson } from '../utils/tmdbClient';

interface FilterSidebarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  regionCatalog: CatalogTitle[];
  presets: FilterPreset[];
  onSavePreset: (name: string) => void;
  onApplyPreset: (preset: FilterPreset) => void;
  onDeletePreset: (id: string) => void;
  activeFilterCount: number;
  desktopOpen?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  tmdbLiveMode?: boolean;
  selectedTmdbActor?: TmdbPersonResult | null;
  onSelectTmdbActor?: (person: TmdbPersonResult | null) => void;
  selectedTmdbDirector?: TmdbPersonResult | null;
  onSelectTmdbDirector?: (person: TmdbPersonResult | null) => void;
  quickPrefilters?: QuickPrefilter[];
  isQuickPrefilterActive?: (pf: QuickPrefilter) => boolean;
  onToggleQuickPrefilter?: (pf: QuickPrefilter) => void;
}

const ALL_TYPES: TitleType[] = [
  'Movie',
  'Series',
  'Limited Series',
  'Documentary',
  'Anime',
];

const ALL_MATURITIES: MaturityRating[] = [
  'PG',
  'PG-13',
  'R',
  'TV-PG',
  'TV-14',
  'TV-MA',
];

const YEAR_SHORTCUTS = [
  { label: 'All', min: CATALOG_MIN_YEAR, max: CATALOG_MAX_YEAR },
  { label: '2026', min: 2026, max: CATALOG_MAX_YEAR },
  { label: '2024–26', min: 2024, max: CATALOG_MAX_YEAR },
  { label: '2020–23', min: 2020, max: 2023 },
  { label: '2010s', min: 2010, max: 2019 },
  { label: '2000s', min: 2000, max: 2009 },
  { label: '90s', min: 1990, max: 1999 },
  { label: '80s', min: 1980, max: 1989 },
  { label: '70s', min: CATALOG_MIN_YEAR, max: 1979 },
];

const DURATION_OPTIONS: { value: DurationBucket; label: string }[] = [
  { value: 'all', label: 'Any length' },
  { value: 'short_movie', label: 'Short movie (≤ 105m)' },
  { value: 'standard_movie', label: 'Standard movie (106–140m)' },
  { value: 'epic_movie', label: 'Epic movie (140m+)' },
  { value: 'miniseries', label: 'Single season / Miniseries' },
  { value: 'multiseason', label: 'Multi-season series (2+)' },
];

function SectionHeader({
  title,
  count,
  open,
  onToggle,
}: {
  title: string;
  count?: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between py-2.5 text-left text-xs font-semibold tracking-wide text-zinc-200 hover:text-white transition-colors"
    >
      <span className="flex items-center gap-2">
        <span>{title}</span>
        {count !== undefined && count > 0 && (
          <span className="font-mono tabular-nums text-[11px] text-[#e50914]">
            ({count})
          </span>
        )}
      </span>
      {open ? (
        <ChevronUp className="w-3.5 h-3.5 text-zinc-500" />
      ) : (
        <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
      )}
    </button>
  );
}

export function FilterSidebar({
  filters,
  onChange,
  onReset,
  regionCatalog,
  presets,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  activeFilterCount,
  desktopOpen = true,
  mobileOpen = false,
  onCloseMobile,
  tmdbLiveMode = false,
  selectedTmdbActor = null,
  onSelectTmdbActor,
  selectedTmdbDirector = null,
  onSelectTmdbDirector,
  quickPrefilters = [],
  isQuickPrefilterActive,
  onToggleQuickPrefilter,
}: FilterSidebarProps) {
  const [actorQuery, setActorQuery] = useState('');
  const [tmdbActorResults, setTmdbActorResults] = useState<TmdbPersonResult[]>(
    []
  );
  const [searchingActors, setSearchingActors] = useState(false);

  const [directorQuery, setDirectorQuery] = useState('');
  const [tmdbDirectorResults, setTmdbDirectorResults] = useState<
    TmdbPersonResult[]
  >([]);
  const [searchingDirectors, setSearchingDirectors] = useState(false);

  const [presetName, setPresetName] = useState('');
  const [showPresetForm, setShowPresetForm] = useState(false);

  const [openSections, setOpenSections] = useState({
    prefilters: false,
    format: true,
    year: true,
    language: false,
    actors: false,
    director: false,
    genres: true,
    rating: false,
    advanced: false,
    presets: false,
  });

  useEffect(() => {
    if (!tmdbLiveMode) {
      setTmdbActorResults([]);
      return;
    }
    const q = actorQuery.trim();
    if (q.length < 2) {
      setTmdbActorResults([]);
      setSearchingActors(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearchingActors(true);
      searchTmdbPerson(q, controller.signal, 'actor')
        .then((res) => setTmdbActorResults(res))
        .catch(() => setTmdbActorResults([]))
        .finally(() => setSearchingActors(false));
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [actorQuery, tmdbLiveMode]);

  useEffect(() => {
    if (!tmdbLiveMode) {
      setTmdbDirectorResults([]);
      return;
    }
    const q = directorQuery.trim();
    if (q.length < 2) {
      setTmdbDirectorResults([]);
      setSearchingDirectors(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearchingDirectors(true);
      searchTmdbPerson(q, controller.signal, 'director')
        .then((res) => setTmdbDirectorResults(res))
        .catch(() => setTmdbDirectorResults([]))
        .finally(() => setSearchingDirectors(false));
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [directorQuery, tmdbLiveMode]);

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Dynamic facets computed from titles playable in user's current country/account profile
  const languageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (tmdbLiveMode) {
      for (const lang of [
        'English',
        'Dutch',
        'French',
        'Korean',
        'Spanish',
        'German',
        'Japanese',
        'Italian',
        'Hindi',
        'Swedish',
        'Danish',
        'Portuguese',
        'Turkish',
        'Polish',
        'Mandarin',
      ]) {
        counts.set(lang, 0);
      }
    }
    for (const item of regionCatalog) {
      counts.set(item.language, (counts.get(item.language) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) =>
      tmdbLiveMode ? a[0].localeCompare(b[0]) : b[1] - a[1]
    );
  }, [regionCatalog, tmdbLiveMode]);

  const genreCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (tmdbLiveMode) {
      for (const g of [
        'Action',
        'Animation',
        'Comedy',
        'Crime',
        'Documentary',
        'Drama',
        'Fantasy',
        'Historical',
        'Horror',
        'Mystery',
        'Romance',
        'Sci-Fi',
        'Thriller',
      ]) {
        counts.set(g, 0);
      }
    }
    for (const item of regionCatalog) {
      for (const g of item.genres) {
        counts.set(g, (counts.get(g) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) =>
      tmdbLiveMode ? a[0].localeCompare(b[0]) : b[1] - a[1]
    );
  }, [regionCatalog, tmdbLiveMode]);

  const allActors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of regionCatalog) {
      for (const actor of item.cast) {
        counts.set(actor, (counts.get(actor) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    });
  }, [regionCatalog]);

  const filteredActorSuggestions = useMemo(() => {
    const q = actorQuery.trim().toLowerCase();
    const list = q
      ? allActors.filter(([name]) => name.toLowerCase().includes(q))
      : allActors.slice(0, 12);
    return list.slice(0, 14);
  }, [allActors, actorQuery]);

  const allDirectors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of regionCatalog) {
      if (item.director) {
        counts.set(item.director, (counts.get(item.director) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    });
  }, [regionCatalog]);

  const filteredDirectorSuggestions = useMemo(() => {
    const q = directorQuery.trim().toLowerCase();
    const list = q
      ? allDirectors.filter(([name]) => name.toLowerCase().includes(q))
      : allDirectors.slice(0, 12);
    return list.slice(0, 14);
  }, [allDirectors, directorQuery]);

  const toggleArrayItem = <T extends string>(arr: T[], value: T): T[] => {
    return arr.includes(value)
      ? arr.filter((item) => item !== value)
      : [...arr, value];
  };

  const handleSavePresetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetName('');
    setShowPresetForm(false);
    setOpenSections((prev) => ({ ...prev, presets: true }));
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#111115] border-r border-white/[0.08]">
      {/* Sidebar Header */}
      <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-display font-semibold text-zinc-100">
            Filters
          </span>
          {activeFilterCount > 0 && (
            <span className="text-xs font-mono tabular-nums text-[#e50914]">
              {activeFilterCount} active
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-zinc-400 hover:text-white rounded hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
              title="Reset all filters"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 text-zinc-400 hover:text-white rounded"
              aria-label="Close filters"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Filter Sections */}
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
        {/* Quick Curated Prefilters */}
        {quickPrefilters.length > 0 && onToggleQuickPrefilter && (
          <div className="border-b border-white/[0.07] pb-2">
            <SectionHeader
              title="Quick Prefilters"
              count={
                isQuickPrefilterActive &&
                quickPrefilters.some((pf) => isQuickPrefilterActive(pf))
                  ? 1
                  : undefined
              }
              open={openSections.prefilters}
              onToggle={() => toggleSection('prefilters')}
            />
            {openSections.prefilters && (
              <div className="flex flex-wrap gap-1.5 pt-1 pb-2">
                {quickPrefilters.map((pf) => {
                  const active = isQuickPrefilterActive
                    ? isQuickPrefilterActive(pf)
                    : false;
                  return (
                    <button
                      key={pf.id}
                      type="button"
                      onClick={() => onToggleQuickPrefilter(pf)}
                      aria-pressed={active}
                      title={pf.description}
                      className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors text-left ${
                        active
                          ? 'bg-[#e50914]/20 border-[#e50914] text-white'
                          : 'bg-[#18181e] hover:bg-[#22222a] border-white/[0.08] text-zinc-300 hover:text-white'
                      }`}
                    >
                      {pf.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Format / Type */}
        <div className="border-b border-white/[0.07] pb-2">
          <SectionHeader
            title="Format"
            count={filters.types.length}
            open={openSections.format}
            onToggle={() => toggleSection('format')}
          />
          {openSections.format && (
            <div className="grid grid-cols-2 gap-1.5 pt-1 pb-2">
              {ALL_TYPES.map((type) => {
                const active = filters.types.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        types: toggleArrayItem(filters.types, type),
                      })
                    }
                    className={`px-2.5 py-1.5 text-xs rounded-md text-left transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-[#e50914] text-white font-medium'
                        : 'bg-[#18181e] text-zinc-300 hover:bg-[#22222a] hover:text-white'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Release Year Range */}
        <div className="border-b border-white/[0.07] pb-2">
          <SectionHeader
            title="Release Year"
            count={
              filters.yearMin > CATALOG_MIN_YEAR ||
              filters.yearMax < CATALOG_MAX_YEAR
                ? 1
                : 0
            }
            open={openSections.year}
            onToggle={() => toggleSection('year')}
          />
          {openSections.year && (
            <div className="pt-1 pb-2 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums text-zinc-300">
                <span>{filters.yearMin}</span>
                <span className="text-zinc-600">—</span>
                <span>{filters.yearMax}</span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-500 w-7">From</span>
                  <input
                    type="range"
                    min={CATALOG_MIN_YEAR}
                    max={filters.yearMax}
                    value={filters.yearMin}
                    onChange={(e) =>
                      onChange({
                        ...filters,
                        yearMin: Number(e.target.value),
                      })
                    }
                    className="cinema-range flex-1"
                    aria-label="Minimum release year"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-500 w-7">To</span>
                  <input
                    type="range"
                    min={filters.yearMin}
                    max={CATALOG_MAX_YEAR}
                    value={filters.yearMax}
                    onChange={(e) =>
                      onChange({
                        ...filters,
                        yearMax: Number(e.target.value),
                      })
                    }
                    className="cinema-range flex-1"
                    aria-label="Maximum release year"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {YEAR_SHORTCUTS.map((sc) => {
                  const isActive =
                    filters.yearMin === sc.min && filters.yearMax === sc.max;
                  return (
                    <button
                      key={sc.label}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...filters,
                          yearMin: sc.min,
                          yearMax: sc.max,
                        })
                      }
                      className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-zinc-200 text-zinc-950 font-medium'
                          : 'bg-[#18181e] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {sc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Original Language */}
        <div className="border-b border-white/[0.07] pb-2">
          <SectionHeader
            title="Original Language"
            count={filters.languages.length}
            open={openSections.language}
            onToggle={() => toggleSection('language')}
          />
          {openSections.language && (
            <div className="pt-1 pb-2 space-y-2">
              <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filters.includeDubsAndSubs}
                  onChange={(e) =>
                    onChange({
                      ...filters,
                      includeDubsAndSubs: e.target.checked,
                    })
                  }
                  className="accent-[#e50914] rounded"
                />
                <span>Also match dubbed or subtitled tracks</span>
              </label>

              <div className="max-h-44 overflow-y-auto pr-1 space-y-0.5">
                {languageCounts.map(([lang, count]) => {
                  const active = filters.languages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...filters,
                          languages: toggleArrayItem(filters.languages, lang),
                        })
                      }
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded transition-colors ${
                        active
                          ? 'bg-[#e50914]/15 text-white font-medium'
                          : 'text-zinc-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#e50914] border-[#e50914]'
                              : 'border-zinc-600'
                          }`}
                        >
                          {active && <Check className="w-2.5 h-2.5 text-white" />}
                        </span>
                        <span className="truncate">{lang}</span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Actors Multi-Select / Live TMDB Person Search */}
        <div className="border-b border-white/[0.07] pb-2">
          <SectionHeader
            title="Actors & Cast"
            count={
              tmdbLiveMode
                ? selectedTmdbActor
                  ? 1
                  : 0
                : filters.actors.length
            }
            open={openSections.actors}
            onToggle={() => toggleSection('actors')}
          />
          {openSections.actors && (
            <div className="pt-1 pb-2 space-y-2">
              {!tmdbLiveMode && filters.actors.length > 1 && (
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Match mode</span>
                  <div className="flex items-center bg-[#18181e] rounded p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...filters, actorMatchMode: 'any' })
                      }
                      className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                        filters.actorMatchMode === 'any'
                          ? 'bg-zinc-200 text-zinc-950 font-medium'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Any
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...filters, actorMatchMode: 'all' })
                      }
                      className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                        filters.actorMatchMode === 'all'
                          ? 'bg-zinc-200 text-zinc-950 font-medium'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      All
                    </button>
                  </div>
                </div>
              )}

              <div className="relative">
                <input
                  type="text"
                  value={actorQuery}
                  onChange={(e) => setActorQuery(e.target.value)}
                  placeholder={
                    tmdbLiveMode
                      ? 'Search any actor on TMDB...'
                      : 'Filter actors (e.g. Cillian Murphy)'
                  }
                  className="w-full px-2.5 py-1.5 pr-7 text-xs bg-[#18181e] border border-white/10 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:border-[#e50914] focus:outline-none"
                />
                {searchingActors && (
                  <Loader2 className="w-3.5 h-3.5 text-zinc-400 animate-spin absolute right-2 top-1/2 -translate-y-1/2" />
                )}
              </div>

              {tmdbLiveMode ? (
                <>
                  {selectedTmdbActor && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onSelectTmdbActor?.(null)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[#e50914] text-white rounded hover:bg-[#c80812] transition-colors"
                      >
                        <span className="truncate max-w-[160px]">
                          {selectedTmdbActor.name}
                        </span>
                        <X className="w-3 h-3 shrink-0" />
                      </button>
                    </div>
                  )}

                  <div className="max-h-40 overflow-y-auto pr-1 space-y-0.5">
                    {tmdbActorResults.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => {
                          onSelectTmdbActor?.(person);
                          setActorQuery('');
                          setTmdbActorResults([]);
                        }}
                        className="w-full text-left px-2 py-1.5 rounded hover:bg-white/[0.06] transition-colors"
                      >
                        <span className="block text-xs text-zinc-200 truncate">
                          {person.name}
                        </span>
                        {person.knownFor.length > 0 && (
                          <span className="block text-[10px] text-zinc-500 truncate">
                            {person.knownFor.join(' · ')}
                          </span>
                        )}
                      </button>
                    ))}
                    {actorQuery.trim().length >= 2 &&
                      !searchingActors &&
                      tmdbActorResults.length === 0 && (
                        <p className="text-[11px] text-zinc-500 px-2 py-1">
                          No TMDB actors found for "{actorQuery}"
                        </p>
                      )}
                    {actorQuery.trim().length < 2 && !selectedTmdbActor && (
                      <p className="text-[11px] text-zinc-500 px-1">
                        Type 2+ letters to search any actor worldwide.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {filters.actors.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {filters.actors.map((actor) => (
                        <button
                          key={actor}
                          type="button"
                          onClick={() =>
                            onChange({
                              ...filters,
                              actors: filters.actors.filter((a) => a !== actor),
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[#e50914] text-white rounded hover:bg-[#c80812] transition-colors"
                        >
                          <span className="truncate max-w-[150px]">{actor}</span>
                          <X className="w-3 h-3 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="max-h-36 overflow-y-auto pr-1 space-y-0.5">
                    {filteredActorSuggestions.map(([actor, count]) => {
                      const active = filters.actors.includes(actor);
                      return (
                        <button
                          key={actor}
                          type="button"
                          onClick={() =>
                            onChange({
                              ...filters,
                              actors: toggleArrayItem(filters.actors, actor),
                            })
                          }
                          className={`w-full flex items-center justify-between px-2 py-1 text-xs rounded transition-colors ${
                            active
                              ? 'bg-white/10 text-white font-medium'
                              : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                          }`}
                        >
                          <span className="truncate">{actor}</span>
                          <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                    {filteredActorSuggestions.length === 0 && (
                      <p className="text-[11px] text-zinc-500 px-2 py-1">
                        No matching actors in current region
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Director / Creator Search (All TMDB Directors Worldwide) */}
        <div className="border-b border-white/[0.07] pb-2">
          <SectionHeader
            title="Director / Creator"
            count={
              tmdbLiveMode
                ? selectedTmdbDirector
                  ? 1
                  : 0
                : filters.director
                  ? 1
                  : 0
            }
            open={openSections.director}
            onToggle={() => toggleSection('director')}
          />
          {openSections.director && (
            <div className="pt-1 pb-2 space-y-2">
              <div className="relative">
                <input
                  type="text"
                  value={directorQuery}
                  onChange={(e) => setDirectorQuery(e.target.value)}
                  placeholder={
                    tmdbLiveMode
                      ? 'Search any director on TMDB...'
                      : 'Filter directors (e.g. Nolan)'
                  }
                  className="w-full px-2.5 py-1.5 pr-7 text-xs bg-[#18181e] border border-white/10 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:border-[#e50914] focus:outline-none"
                />
                {searchingDirectors && (
                  <Loader2 className="w-3.5 h-3.5 text-zinc-400 animate-spin absolute right-2 top-1/2 -translate-y-1/2" />
                )}
              </div>

              {tmdbLiveMode ? (
                <>
                  {selectedTmdbDirector && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onSelectTmdbDirector?.(null)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[#e50914] text-white rounded hover:bg-[#c80812] transition-colors"
                      >
                        <span className="truncate max-w-[160px]">
                          {selectedTmdbDirector.name}
                        </span>
                        <X className="w-3 h-3 shrink-0" />
                      </button>
                    </div>
                  )}

                  <div className="max-h-40 overflow-y-auto pr-1 space-y-0.5">
                    {tmdbDirectorResults.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => {
                          onSelectTmdbDirector?.(person);
                          setDirectorQuery('');
                          setTmdbDirectorResults([]);
                        }}
                        className="w-full text-left px-2 py-1.5 rounded hover:bg-white/[0.06] transition-colors"
                      >
                        <span className="flex items-center justify-between gap-1 text-xs text-zinc-200">
                          <span className="truncate">{person.name}</span>
                          <span className="text-[10px] text-zinc-500 shrink-0">
                            {person.department}
                          </span>
                        </span>
                        {person.knownFor.length > 0 && (
                          <span className="block text-[10px] text-zinc-500 truncate">
                            {person.knownFor.join(' · ')}
                          </span>
                        )}
                      </button>
                    ))}
                    {directorQuery.trim().length >= 2 &&
                      !searchingDirectors &&
                      tmdbDirectorResults.length === 0 && (
                        <p className="text-[11px] text-zinc-500 px-2 py-1">
                          No TMDB directors found for "{directorQuery}"
                        </p>
                      )}
                    {directorQuery.trim().length < 2 &&
                      !selectedTmdbDirector && (
                        <p className="text-[11px] text-zinc-500 px-1">
                          Type 2+ letters to search any director worldwide.
                        </p>
                      )}
                  </div>
                </>
              ) : (
                <>
                  {filters.director && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onChange({ ...filters, director: '' })}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[#e50914] text-white rounded hover:bg-[#c80812] transition-colors"
                      >
                        <span className="truncate max-w-[160px]">
                          {filters.director}
                        </span>
                        <X className="w-3 h-3 shrink-0" />
                      </button>
                    </div>
                  )}

                  <div className="max-h-36 overflow-y-auto pr-1 space-y-0.5">
                    {filteredDirectorSuggestions.map(([dir, count]) => {
                      const active = filters.director === dir;
                      return (
                        <button
                          key={dir}
                          type="button"
                          onClick={() =>
                            onChange({
                              ...filters,
                              director: active ? '' : dir,
                            })
                          }
                          className={`w-full flex items-center justify-between px-2 py-1 text-xs rounded transition-colors ${
                            active
                              ? 'bg-white/10 text-white font-medium'
                              : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                          }`}
                        >
                          <span className="truncate">{dir}</span>
                          <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                    {filteredDirectorSuggestions.length === 0 && (
                      <p className="text-[11px] text-zinc-500 px-2 py-1">
                        No matching directors in current catalog
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Genres Multi-Select */}
        <div className="border-b border-white/[0.07] pb-2">
          <SectionHeader
            title="Genres"
            count={filters.genres.length}
            open={openSections.genres}
            onToggle={() => toggleSection('genres')}
          />
          {openSections.genres && (
            <div className="pt-1 pb-2 space-y-2">
              {filters.genres.length > 1 && (
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Combine genres</span>
                  <div className="flex items-center bg-[#18181e] rounded p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...filters, genreMatchMode: 'any' })
                      }
                      className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                        filters.genreMatchMode === 'any'
                          ? 'bg-zinc-200 text-zinc-950 font-medium'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Match Any
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...filters, genreMatchMode: 'all' })
                      }
                      className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                        filters.genreMatchMode === 'all'
                          ? 'bg-zinc-200 text-zinc-950 font-medium'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Match All
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1">
                {genreCounts.map(([genre, count]) => {
                  const active = filters.genres.includes(genre);
                  return (
                    <button
                      key={genre}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...filters,
                          genres: toggleArrayItem(filters.genres, genre),
                        })
                      }
                      className={`flex items-center justify-between px-2 py-1.5 text-xs rounded transition-colors ${
                        active
                          ? 'bg-[#e50914] text-white font-medium'
                          : 'bg-[#18181e] text-zinc-300 hover:bg-[#22222a]'
                      }`}
                    >
                      <span className="truncate">{genre}</span>
                      <span
                        className={`text-[10px] font-mono tabular-nums ml-1 ${
                          active ? 'text-white/80' : 'text-zinc-500'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Minimum IMDb Rating */}
        <div className="border-b border-white/[0.07] pb-2">
          <SectionHeader
            title="Minimum IMDb Rating"
            count={filters.minRating > 0 ? 1 : 0}
            open={openSections.rating}
            onToggle={() => toggleSection('rating')}
          />
          {openSections.rating && (
            <div className="pt-1 pb-2 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">IMDb floor</span>
                <span className="font-mono tabular-nums text-[#f5c518] font-medium">
                  {filters.minRating === 0
                    ? 'Any'
                    : `IMDb ${filters.minRating.toFixed(1)}+ / 10`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={9}
                step={0.5}
                value={filters.minRating}
                onChange={(e) =>
                  onChange({ ...filters, minRating: Number(e.target.value) })
                }
                className="cinema-range w-full"
                aria-label="Minimum IMDb rating"
              />
              <div className="flex gap-1">
                {[0, 7.5, 8.0, 8.5].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onChange({ ...filters, minRating: val })}
                    className={`flex-1 py-1 text-[11px] font-mono tabular-nums rounded transition-colors ${
                      filters.minRating === val
                        ? 'bg-zinc-200 text-zinc-950 font-medium'
                        : 'bg-[#18181e] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {val === 0 ? 'Any' : `${val.toFixed(1)}+`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Length, Maturity & Flags */}
        <div className="border-b border-white/[0.07] pb-2">
          <SectionHeader
            title="Length, Maturity & Flags"
            count={
              (filters.durationBucket !== 'all' ? 1 : 0) +
              filters.maturityRatings.length +
              (filters.originalsOnly ? 1 : 0) +
              (filters.awardsOnly ? 1 : 0)
            }
            open={openSections.advanced}
            onToggle={() => toggleSection('advanced')}
          />
          {openSections.advanced && (
            <div className="pt-1 pb-2 space-y-3">
              <div>
                <label
                  htmlFor="duration-select"
                  className="block text-[11px] text-zinc-400 mb-1"
                >
                  Runtime / Seasons
                </label>
                <select
                  id="duration-select"
                  value={filters.durationBucket}
                  onChange={(e) =>
                    onChange({
                      ...filters,
                      durationBucket: e.target.value as DurationBucket,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-[#18181e] border border-white/10 rounded-md text-zinc-200 focus:border-[#e50914] focus:outline-none"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-[11px] text-zinc-400 mb-1.5">
                  Maturity rating
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {ALL_MATURITIES.map((m) => {
                    const active = filters.maturityRatings.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...filters,
                            maturityRatings: toggleArrayItem(
                              filters.maturityRatings,
                              m
                            ),
                          })
                        }
                        className={`py-1 text-[11px] font-mono rounded transition-colors ${
                          active
                            ? 'bg-[#e50914] text-white font-medium'
                            : 'bg-[#18181e] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={filters.originalsOnly}
                    onChange={(e) =>
                      onChange({ ...filters, originalsOnly: e.target.checked })
                    }
                    className="accent-[#e50914]"
                  />
                  <span>Netflix Originals only</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={filters.awardsOnly}
                    onChange={(e) =>
                      onChange({ ...filters, awardsOnly: e.target.checked })
                    }
                    className="accent-[#e50914]"
                  />
                  <span>Award winners & nominees</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Saved Filter Presets */}
        <div className="pb-4">
          <SectionHeader
            title="Saved Filter Views"
            count={presets.length}
            open={openSections.presets}
            onToggle={() => toggleSection('presets')}
          />
          {openSections.presets && (
            <div className="pt-1 space-y-2">
              {!showPresetForm ? (
                <button
                  type="button"
                  onClick={() => setShowPresetForm(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs bg-[#18181e] hover:bg-[#22222a] text-zinc-200 border border-white/10 rounded-md transition-colors"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save current filters</span>
                </button>
              ) : (
                <form onSubmit={handleSavePresetSubmit} className="space-y-1.5">
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="e.g. Korean Thrillers 8.0+"
                    className="w-full px-2.5 py-1.5 text-xs bg-[#18181e] border border-white/15 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:border-[#e50914] focus:outline-none"
                    autoFocus
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="submit"
                      className="flex-1 py-1 text-xs bg-[#e50914] hover:bg-[#c80812] text-white rounded font-medium"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPresetForm(false)}
                      className="px-2.5 py-1 text-xs bg-[#18181e] text-zinc-400 hover:text-zinc-200 rounded"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {presets.length > 0 ? (
                <div className="space-y-1">
                  {presets.map((preset) => (
                    <div
                      key={preset.id}
                      className="flex items-center justify-between gap-1 px-2 py-1.5 rounded bg-[#18181e]/80 hover:bg-[#202028] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onApplyPreset(preset)}
                        className="text-xs text-zinc-200 hover:text-white truncate text-left flex-1"
                      >
                        {preset.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePreset(preset.id)}
                        className="p-1 text-zinc-500 hover:text-red-400"
                        aria-label={`Delete preset ${preset.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  Save multi-filter combinations for one-click access.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      {desktopOpen && (
        <aside className="hidden lg:block w-[248px] shrink-0 h-full overflow-hidden">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[300px] max-w-[88vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
