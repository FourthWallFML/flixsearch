import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Tv,
  X,
} from 'lucide-react';
import { ActorsDirectoryView } from './components/ActorsDirectoryView';
import { CatalogGrid } from './components/CatalogGrid';
import { CatalogTable } from './components/CatalogTable';
import { FilterSidebar } from './components/FilterSidebar';
import { GenreCodesView } from './components/GenreCodesView';
import { SimilarAlternativesPanel } from './components/SimilarAlternativesPanel';
import { StreamingProviderBar } from './components/StreamingProviderBar';
import { TitleDetailModal } from './components/TitleDetailModal';
import {
  CATALOG_MAX_YEAR,
  CATALOG_MIN_YEAR,
  COUNTRY_OPTIONS,
  NETFLIX_CATALOG,
} from './data/netflixCatalog';
import { QUICK_PREFILTERS, QuickPrefilter } from './data/prefilters';
import {
  AccountOverlaySettings,
  ActiveNavSection,
  CatalogTitle,
  CountryCode,
  FilterPreset,
  FilterState,
  SortDirection,
  SortField,
  StreamingProvider,
  TmdbAlternativesResponse,
  TmdbPersonResult,
  TmdbStatusResponse,
  ViewMode,
} from './types/catalog';
import { findCuratedAlternatives } from './utils/curatedAlternatives';
import {
  buildImdbUrl,
  buildNetflixWatchUrl,
  countActiveFilters,
  DEFAULT_FILTERS,
  detectDefaultAccountSettings,
  filterAndSortCatalog,
  matchesAccountOverlay,
} from './utils/filterCatalog';
import {
  FALLBACK_STREAMING_PROVIDERS,
  shortProviderName,
} from './utils/streamingProviders';
import {
  discoverStreamingTmdb,
  fetchTmdbAlternatives,
  fetchTmdbProviders,
  fetchTmdbStatus,
  searchTmdbPerson,
} from './utils/tmdbClient';

const STORAGE_KEYS = {
  account: 'flixindex_account_v1',
  watchlist: 'flixindex_watchlist_v1',
  tmdbWatchlistCache: 'flixindex_tmdb_watchlist_v1',
  presets: 'flixindex_presets_v1',
  providers: 'flixindex_providers_v1',
  showServicesBar: 'flixindex_show_services_v1',
};

function loadSavedRecord<T>(key: string): Record<string, T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function loadSavedArray<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function loadInitialAccount(): AccountOverlaySettings {
  const fallback = detectDefaultAccountSettings();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.account);
    if (raw) {
      return { ...fallback, ...JSON.parse(raw) };
    }
  } catch {
    // ignore malformed storage
  }
  return fallback;
}

export default function App() {
  const [account, setAccount] = useState<AccountOverlaySettings>(
    loadInitialAccount
  );
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [sortField, setSortField] = useState<SortField>('rating');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [activeNav, setActiveNav] = useState<ActiveNavSection>('catalog');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
  const [selectedTitle, setSelectedTitle] = useState<CatalogTitle | null>(null);

  const [watchlistIds, setWatchlistIds] = useState<string[]>(() =>
    loadSavedArray<string>(STORAGE_KEYS.watchlist, [
      'dark-2017',
      'squid-game-2021',
      'queens-gambit-2020',
    ])
  );
  const [savedTmdbTitles, setSavedTmdbTitles] = useState<
    Record<string, CatalogTitle>
  >(() => loadSavedRecord<CatalogTitle>(STORAGE_KEYS.tmdbWatchlistCache));

  // Selected TMDB streaming services (default: Netflix [8]; empty array = All services)
  const [selectedProviderIds, setSelectedProviderIds] = useState<number[]>(() =>
    loadSavedArray<number>(STORAGE_KEYS.providers, [8])
  );
  const [regionProviders, setRegionProviders] = useState<StreamingProvider[]>(
    FALLBACK_STREAMING_PROVIDERS
  );
  const [loadingProviders, setLoadingProviders] = useState<boolean>(false);
  const [showServicesBar, setShowServicesBar] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.showServicesBar);
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  });

  const [tmdbStatus, setTmdbStatus] = useState<TmdbStatusResponse | null>(null);
  const [catalogSource, setCatalogSource] = useState<'tmdb' | 'curated'>(
    'curated'
  );
  const [tmdbItems, setTmdbItems] = useState<CatalogTitle[]>([]);
  const [tmdbPage, setTmdbPage] = useState<number>(1);
  const [tmdbTotalPages, setTmdbTotalPages] = useState<number>(1);
  const [tmdbTotalResults, setTmdbTotalResults] = useState<number>(0);
  const [tmdbLoading, setTmdbLoading] = useState<boolean>(false);
  const [tmdbError, setTmdbError] = useState<string | null>(null);
  const [tmdbRefreshKey, setTmdbRefreshKey] = useState<number>(0);
  const [selectedTmdbActor, setSelectedTmdbActor] =
    useState<TmdbPersonResult | null>(null);
  const [selectedTmdbDirector, setSelectedTmdbDirector] =
    useState<TmdbPersonResult | null>(null);
  const [alternativesData, setAlternativesData] =
    useState<TmdbAlternativesResponse | null>(null);
  const [alternativesLoading, setAlternativesLoading] =
    useState<boolean>(false);
  const [showRelatedForFound, setShowRelatedForFound] =
    useState<boolean>(false);
  const [relatedSeedId, setRelatedSeedId] = useState<string | null>(null);
  const [pinnedRelatedTitle, setPinnedRelatedTitle] =
    useState<CatalogTitle | null>(null);
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState<boolean>(true);

  const [presets, setPresets] = useState<FilterPreset[]>(() =>
    loadSavedArray<FilterPreset>(STORAGE_KEYS.presets, [
      {
        id: 'preset-intl-thrillers',
        name: 'Top Rated International Thrillers (8.0+)',
        filters: {
          ...DEFAULT_FILTERS,
          languages: ['Korean', 'German', 'Spanish', 'Japanese'],
          genres: ['Thriller'],
          minRating: 8.0,
        },
        sortField: 'rating',
        sortDirection: 'desc',
        createdAt: 1,
      },
      {
        id: 'preset-weekend-mini',
        name: 'Weekend Limited Series',
        filters: {
          ...DEFAULT_FILTERS,
          types: ['Limited Series'],
        },
        sortField: 'year',
        sortDirection: 'desc',
        createdAt: 2,
      },
    ])
  );

  // Check whether TMDB_API_KEY is configured on the server
  useEffect(() => {
    let active = true;
    fetchTmdbStatus()
      .then((status) => {
        if (!active) return;
        setTmdbStatus(status);
        if (status.configured) {
          setCatalogSource('tmdb');
        }
      })
      .catch(() => {
        if (active) {
          setTmdbStatus({ configured: false, omdbConfigured: false });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const isTmdbLive = catalogSource === 'tmdb' && Boolean(tmdbStatus?.configured);

  // Fetch live streaming services available in the selected country from TMDB
  useEffect(() => {
    if (!tmdbStatus?.configured) {
      setRegionProviders(FALLBACK_STREAMING_PROVIDERS);
      return;
    }
    const controller = new AbortController();
    setLoadingProviders(true);
    fetchTmdbProviders(account.country, controller.signal)
      .then((list) => {
        if (list.length > 0) {
          setRegionProviders(list);
        } else {
          setRegionProviders(FALLBACK_STREAMING_PROVIDERS);
        }
      })
      .catch(() => {
        setRegionProviders(FALLBACK_STREAMING_PROVIDERS);
      })
      .finally(() => setLoadingProviders(false));

    return () => controller.abort();
  }, [account.country, tmdbStatus?.configured]);

  // Reset to page 1 when live TMDB query parameters change
  useEffect(() => {
    setTmdbPage(1);
  }, [
    account.country,
    selectedProviderIds,
    filters.search,
    filters.exactSearch,
    filters.types,
    filters.yearMin,
    filters.yearMax,
    filters.languages,
    filters.genres,
    filters.genreMatchMode,
    filters.minRating,
    selectedTmdbActor?.id,
    selectedTmdbDirector?.id,
    sortField,
    sortDirection,
    catalogSource,
  ]);

  // Fetch live streaming catalog titles from our server-side TMDB proxy (debounced to prevent slider request storms)
  useEffect(() => {
    if (!isTmdbLive) return;

    const controller = new AbortController();
    const hasSearch = filters.search.trim().length > 0;
    const delayMs = hasSearch ? 280 : 180;

    const timer = window.setTimeout(() => {
      setTmdbLoading(true);
      setTmdbError(null);

      let mediaType: 'all' | 'movie' | 'tv' = 'all';
      if (filters.types.length > 0) {
        const needsMovie = filters.types.some(
          (t) => t === 'Movie' || t === 'Documentary' || t === 'Anime'
        );
        const needsTv = filters.types.some(
          (t) =>
            t === 'Series' ||
            t === 'Limited Series' ||
            t === 'Documentary' ||
            t === 'Anime'
        );
        if (needsMovie && !needsTv) mediaType = 'movie';
        else if (!needsMovie && needsTv) mediaType = 'tv';
      }

      const tmdbSortBy: 'rating' | 'year' | 'title' | 'popularity' =
        sortField === 'rating' || sortField === 'year' || sortField === 'title'
          ? sortField
          : 'popularity';

      discoverStreamingTmdb(
        {
          region: account.country,
          providers: selectedProviderIds,
          mediaType,
          types: filters.types,
          page: tmdbPage,
          yearMin: filters.yearMin,
          yearMax: filters.yearMax,
          language: filters.languages[0],
          genres: filters.genres,
          genreMatchMode: filters.genreMatchMode,
          actorId: selectedTmdbActor?.id,
          directorId: selectedTmdbDirector?.id,
          minRating: filters.minRating,
          sortBy: tmdbSortBy,
          sortDir: sortDirection,
          search: filters.search,
          exactSearch: filters.exactSearch,
        },
        controller.signal
      )
        .then((res) => {
          setTmdbItems(res.items);
          setTmdbTotalPages(Math.max(1, res.totalPages));
          setTmdbTotalResults(res.totalResults);
          setTmdbLoading(false);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setTmdbError(
            err instanceof Error
              ? err.message
              : 'Could not load live catalog from TMDB.'
          );
          setTmdbLoading(false);
        });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    isTmdbLive,
    account.country,
    selectedProviderIds,
    tmdbPage,
    filters.search,
    filters.exactSearch,
    filters.types,
    filters.yearMin,
    filters.yearMax,
    filters.languages,
    filters.genres,
    filters.genreMatchMode,
    filters.minRating,
    selectedTmdbActor?.id,
    selectedTmdbDirector?.id,
    sortField,
    sortDirection,
    tmdbRefreshKey,
  ]);

  // Persist user preferences in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.account, JSON.stringify(account));
    } catch {
      // ignore quota errors
    }
  }, [account]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.providers,
        JSON.stringify(selectedProviderIds)
      );
    } catch {
      // ignore quota errors
    }
  }, [selectedProviderIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(watchlistIds));
    } catch {
      // ignore quota errors
    }
  }, [watchlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.tmdbWatchlistCache,
        JSON.stringify(savedTmdbTitles)
      );
    } catch {
      // ignore quota errors
    }
  }, [savedTmdbTitles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.presets, JSON.stringify(presets));
    } catch {
      // ignore quota errors
    }
  }, [presets]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.showServicesBar,
        String(showServicesBar)
      );
    } catch {
      // ignore quota errors
    }
  }, [showServicesBar]);

  const regionPlayableCatalog = useMemo(() => {
    return NETFLIX_CATALOG.filter((item) =>
      matchesAccountOverlay(item, account)
    );
  }, [account]);

  const filteredCatalog = useMemo(() => {
    return filterAndSortCatalog(
      NETFLIX_CATALOG,
      filters,
      sortField,
      sortDirection,
      account
    );
  }, [filters, sortField, sortDirection, account]);

  const displayedCatalog = useMemo(() => {
    if (!isTmdbLive) return filteredCatalog;
    if (sortField === 'language') {
      const dir = sortDirection === 'asc' ? 1 : -1;
      return [...tmdbItems].sort(
        (a, b) => a.language.localeCompare(b.language) * dir
      );
    }
    return tmdbItems;
  }, [isTmdbLive, tmdbItems, filteredCatalog, sortField, sortDirection]);

  // Reset on-demand related panel when the search query changes
  useEffect(() => {
    setShowRelatedForFound(false);
    setRelatedSeedId(null);
    setPinnedRelatedTitle(null);
  }, [filters.search]);

  const activeRelatedSeed = useMemo(() => {
    if (displayedCatalog.length === 0) return null;
    if (relatedSeedId) {
      const found = displayedCatalog.find((item) => item.id === relatedSeedId);
      if (found) return found;
    }
    return displayedCatalog[0];
  }, [displayedCatalog, relatedSeedId]);

  // Lookup similar/related streaming titles:
  // 1) When user clicks "Find Related Movies" inside an opened TitleDetailModal (pinnedRelatedTitle)
  // 2) Automatically when a searched title isn't in the active catalog
  // 3) On demand when a searched title IS found and user clicks "Show Related Movies"
  useEffect(() => {
    const query = filters.search.trim();
    const isPinnedRelated =
      activeNav === 'catalog' && Boolean(pinnedRelatedTitle);

    const isUnavailableSearch =
      !isPinnedRelated &&
      activeNav === 'catalog' &&
      query.length >= 2 &&
      displayedCatalog.length === 0 &&
      !(isTmdbLive && tmdbLoading) &&
      !(isTmdbLive && tmdbError);

    const isFoundRelatedLookup =
      !isPinnedRelated &&
      activeNav === 'catalog' &&
      query.length >= 2 &&
      displayedCatalog.length > 0 &&
      showRelatedForFound &&
      Boolean(activeRelatedSeed) &&
      !(isTmdbLive && tmdbLoading) &&
      !(isTmdbLive && tmdbError);

    if (!isPinnedRelated && !isUnavailableSearch && !isFoundRelatedLookup) {
      setAlternativesData(null);
      setAlternativesLoading(false);
      return;
    }

    const seedTitle = isPinnedRelated
      ? pinnedRelatedTitle
      : isFoundRelatedLookup
        ? activeRelatedSeed
        : null;

    if (!isTmdbLive) {
      setAlternativesLoading(false);
      setAlternativesData(
        findCuratedAlternatives(
          seedTitle ? seedTitle.title : query,
          NETFLIX_CATALOG,
          regionPlayableCatalog
        )
      );
      return;
    }

    let mediaType: 'all' | 'movie' | 'tv' = 'all';
    if (seedTitle?.mediaType) {
      mediaType = seedTitle.mediaType;
    } else if (filters.types.length > 0) {
      const needsMovie = filters.types.some(
        (t) => t === 'Movie' || t === 'Documentary' || t === 'Anime'
      );
      const needsTv = filters.types.some(
        (t) =>
          t === 'Series' ||
          t === 'Limited Series' ||
          t === 'Documentary' ||
          t === 'Anime'
      );
      if (needsMovie && !needsTv) mediaType = 'movie';
      else if (!needsMovie && needsTv) mediaType = 'tv';
    }

    const controller = new AbortController();
    setAlternativesLoading(true);
    const delayMs = isPinnedRelated || isFoundRelatedLookup ? 0 : 320;

    const timer = window.setTimeout(() => {
      fetchTmdbAlternatives(
        {
          query: seedTitle ? seedTitle.title : query,
          region: account.country,
          providers: selectedProviderIds,
          mediaType,
          tmdbId: seedTitle?.tmdbId,
        },
        controller.signal
      )
        .then((res) => {
          setAlternativesData(res);
          setAlternativesLoading(false);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setAlternativesData(null);
          setAlternativesLoading(false);
        });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    activeNav,
    pinnedRelatedTitle,
    filters.search,
    filters.types,
    displayedCatalog.length,
    showRelatedForFound,
    activeRelatedSeed,
    isTmdbLive,
    tmdbLoading,
    tmdbError,
    account.country,
    selectedProviderIds,
    regionPlayableCatalog,
  ]);

  const selectedProviderObjects = useMemo(() => {
    const idSet = new Set(selectedProviderIds);
    return regionProviders.filter((p) => idSet.has(p.id));
  }, [regionProviders, selectedProviderIds]);

  const activeServicesSummary = useMemo(() => {
    if (!isTmdbLive) return 'Netflix starter catalog';
    if (selectedProviderObjects.length === 0) {
      return `all streaming services in ${account.country}`;
    }
    const names = selectedProviderObjects.map((p) => shortProviderName(p.name));
    if (names.length <= 3) return names.join(', ');
    return `${names.slice(0, 3).join(', ')} +${names.length - 3}`;
  }, [isTmdbLive, selectedProviderObjects, account.country]);

  const watchlistItems = useMemo(() => {
    const byId = new Map<string, CatalogTitle>();
    for (const item of NETFLIX_CATALOG) {
      if (watchlistIds.includes(item.id)) byId.set(item.id, item);
    }
    for (const id of watchlistIds) {
      if (!byId.has(id) && savedTmdbTitles[id]) {
        byId.set(id, savedTmdbTitles[id]);
      }
    }
    return filterAndSortCatalog(
      Array.from(byId.values()),
      DEFAULT_FILTERS,
      sortField,
      sortDirection
    );
  }, [watchlistIds, savedTmdbTitles, sortField, sortDirection]);

  const activeFilterCount = useMemo(
    () =>
      countActiveFilters(filters) +
      (selectedTmdbActor ? 1 : 0) +
      (selectedTmdbDirector ? 1 : 0),
    [filters, selectedTmdbActor, selectedTmdbDirector]
  );

  const toggleWatchlist = useCallback(
    (id: string) => {
      const isCurrentlySaved = watchlistIds.includes(id);
      if (!isCurrentlySaved) {
        const altItems = alternativesData
          ? [
              ...alternativesData.groups.similar,
              ...alternativesData.groups.byActor,
              ...alternativesData.groups.byDirector,
              ...alternativesData.groups.byGenre,
            ]
          : [];
        const match =
          tmdbItems.find((t) => t.id === id) ||
          altItems.find((t) => t.id === id) ||
          (selectedTitle && selectedTitle.id === id ? selectedTitle : undefined);
        if (match && match.source === 'tmdb') {
          setSavedTmdbTitles((prev) => ({ ...prev, [id]: match }));
        }
      }
      setWatchlistIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    },
    [watchlistIds, alternativesData, tmdbItems, selectedTitle]
  );

  const handleToggleProvider = (id: number) => {
    setSelectedProviderIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleResetAllFilters = () => {
    setFilters((prev) => ({
      ...DEFAULT_FILTERS,
      exactSearch: prev.exactSearch,
    }));
    setSelectedTmdbActor(null);
    setSelectedTmdbDirector(null);
    setPinnedRelatedTitle(null);
    setShowRelatedForFound(false);
    setRelatedSeedId(null);
  };

  const handleSortClick = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'title' || field === 'language' ? 'asc' : 'desc');
    }
  };

  const handleFilterByActor = useCallback(
    (actor: string, tmdbPersonId?: number) => {
      setActiveNav('catalog');
      setPinnedRelatedTitle(null);
      if (isTmdbLive && tmdbPersonId) {
        setSelectedTmdbActor({
          id: tmdbPersonId,
          name: actor,
          department: 'Acting',
          knownFor: [],
        });
        return;
      }
      setFilters((prev) => ({
        ...prev,
        actors: prev.actors.includes(actor) ? prev.actors : [...prev.actors, actor],
      }));
    },
    [isTmdbLive]
  );

  const handleFilterByDirector = useCallback(
    (director: string, tmdbPersonId?: number) => {
      setActiveNav('catalog');
      setPinnedRelatedTitle(null);
      if (isTmdbLive) {
        if (tmdbPersonId) {
          setSelectedTmdbDirector({
            id: tmdbPersonId,
            name: director,
            department: 'Directing',
            knownFor: [],
          });
          return;
        }
        searchTmdbPerson(director, undefined, 'director')
          .then((results) => {
            if (results[0]) {
              setSelectedTmdbDirector(results[0]);
            }
          })
          .catch(() => {
            // ignore lookup error
          });
        return;
      }
      setFilters((prev) => ({ ...prev, director }));
    },
    [isTmdbLive]
  );

  const handleFilterByGenre = (genre: string) => {
    setActiveNav('catalog');
    setPinnedRelatedTitle(null);
    setFilters((prev) => ({
      ...prev,
      genres: prev.genres.includes(genre) ? prev.genres : [...prev.genres, genre],
    }));
  };

  const handleFilterByLanguage = (language: string) => {
    setActiveNav('catalog');
    setPinnedRelatedTitle(null);
    setFilters((prev) => ({
      ...prev,
      languages: prev.languages.includes(language)
        ? prev.languages
        : [...prev.languages, language],
    }));
  };

  const handleFindRelatedFromModal = useCallback((item: CatalogTitle) => {
    setActiveNav('catalog');
    setPinnedRelatedTitle(item);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleApplyCodeFilter = (partial: Partial<FilterState>) => {
    setFilters({ ...DEFAULT_FILTERS, ...partial });
    setActiveNav('catalog');
  };

  const handleSavePreset = (name: string) => {
    const newPreset: FilterPreset = {
      id: `preset-${Date.now()}`,
      name,
      filters: { ...filters },
      sortField,
      sortDirection,
      createdAt: Date.now(),
    };
    setPresets((prev) => [newPreset, ...prev]);
  };

  const handleApplyPreset = (preset: FilterPreset) => {
    setFilters({ ...preset.filters });
    setSortField(preset.sortField);
    setSortDirection(preset.sortDirection);
    setSelectedTmdbActor(null);
    setSelectedTmdbDirector(null);
    setPinnedRelatedTitle(null);
    setActiveNav('catalog');
  };

  const isQuickPrefilterActive = useCallback(
    (pf: QuickPrefilter): boolean => {
      if (selectedTmdbActor || selectedTmdbDirector || filters.search.trim()) {
        return false;
      }
      const target: FilterState = { ...DEFAULT_FILTERS, ...pf.filters };
      const sameArray = (a: string[], b: string[]) =>
        a.length === b.length && a.every((v, idx) => v === b[idx]);
      return (
        sameArray(filters.types, target.types) &&
        sameArray(filters.genres, target.genres) &&
        filters.genreMatchMode === target.genreMatchMode &&
        sameArray(filters.languages, target.languages) &&
        filters.yearMin === target.yearMin &&
        filters.yearMax === target.yearMax &&
        filters.minRating === target.minRating &&
        filters.director === target.director &&
        sameArray(filters.actors, target.actors) &&
        filters.originalsOnly === target.originalsOnly &&
        filters.awardsOnly === target.awardsOnly &&
        filters.durationBucket === target.durationBucket
      );
    },
    [filters, selectedTmdbActor, selectedTmdbDirector]
  );

  const handleToggleQuickPrefilter = (pf: QuickPrefilter) => {
    setSelectedTmdbActor(null);
    setSelectedTmdbDirector(null);
    setPinnedRelatedTitle(null);
    setActiveNav('catalog');
    if (isQuickPrefilterActive(pf)) {
      setFilters((prev) => ({
        ...DEFAULT_FILTERS,
        exactSearch: prev.exactSearch,
      }));
      return;
    }
    setFilters((prev) => ({
      ...DEFAULT_FILTERS,
      exactSearch: prev.exactSearch,
      ...pf.filters,
    }));
    setSortField(pf.sortField);
    setSortDirection(pf.sortDirection);
  };

  const handleDeletePreset = (id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const handleRandomPick = () => {
    const pool =
      displayedCatalog.length > 0 ? displayedCatalog : regionPlayableCatalog;
    if (pool.length === 0) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setSelectedTitle(picked);
  };

  const handleLaunchTitle = useCallback((_item: CatalogTitle) => {
    // External anchor opens directly in a new tab on Netflix or selected service
  }, []);

  const handleQuickCountryChange = (code: CountryCode) => {
    const info = COUNTRY_OPTIONS.find((c) => c.code === code);
    setAccount((prev) => ({
      ...prev,
      country: code,
      subtitleLanguage: info ? info.defaultSubtitle : prev.subtitleLanguage,
    }));
  };

  const handleExportWatchlistCsv = () => {
    const headers = [
      'Title',
      'Type',
      'Year',
      'Language',
      'Rating',
      'IMDb URL',
      'Netflix URL',
    ];
    const rows = watchlistItems.map((item) => [
      `"${item.title.replace(/"/g, '""')}"`,
      item.type,
      item.year,
      item.language,
      item.rating,
      buildImdbUrl(item),
      buildNetflixWatchUrl(item),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flixindex-watchlist-${account.country.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const activeFilterTokens = useMemo(() => {
    const tokens: { key: string; label: string; onRemove: () => void }[] = [];
    if (filters.search.trim()) {
      tokens.push({
        key: 'search',
        label: `Search: "${filters.search.trim()}"`,
        onRemove: () => setFilters((p) => ({ ...p, search: '' })),
      });
    }
    for (const type of filters.types) {
      tokens.push({
        key: `type-${type}`,
        label: type,
        onRemove: () =>
          setFilters((p) => ({
            ...p,
            types: p.types.filter((t) => t !== type),
          })),
      });
    }
    if (
      filters.yearMin > CATALOG_MIN_YEAR ||
      filters.yearMax < CATALOG_MAX_YEAR
    ) {
      tokens.push({
        key: 'years',
        label: `Years: ${filters.yearMin}–${filters.yearMax}`,
        onRemove: () =>
          setFilters((p) => ({
            ...p,
            yearMin: CATALOG_MIN_YEAR,
            yearMax: CATALOG_MAX_YEAR,
          })),
      });
    }
    for (const lang of filters.languages) {
      tokens.push({
        key: `lang-${lang}`,
        label: `Language: ${lang}`,
        onRemove: () =>
          setFilters((p) => ({
            ...p,
            languages: p.languages.filter((l) => l !== lang),
          })),
      });
    }
    if (selectedTmdbActor) {
      tokens.push({
        key: `tmdb-actor-${selectedTmdbActor.id}`,
        label: `Actor: ${selectedTmdbActor.name}`,
        onRemove: () => setSelectedTmdbActor(null),
      });
    }
    for (const actor of filters.actors) {
      tokens.push({
        key: `actor-${actor}`,
        label: `Actor: ${actor}`,
        onRemove: () =>
          setFilters((p) => ({
            ...p,
            actors: p.actors.filter((a) => a !== actor),
          })),
      });
    }
    for (const genre of filters.genres) {
      tokens.push({
        key: `genre-${genre}`,
        label: genre,
        onRemove: () =>
          setFilters((p) => ({
            ...p,
            genres: p.genres.filter((g) => g !== genre),
          })),
      });
    }
    if (selectedTmdbDirector) {
      tokens.push({
        key: `tmdb-director-${selectedTmdbDirector.id}`,
        label: `Director: ${selectedTmdbDirector.name}`,
        onRemove: () => setSelectedTmdbDirector(null),
      });
    }
    if (filters.director) {
      tokens.push({
        key: 'director',
        label: `Director: ${filters.director}`,
        onRemove: () => setFilters((p) => ({ ...p, director: '' })),
      });
    }
    if (filters.minRating > 0) {
      tokens.push({
        key: 'rating',
        label: `${isTmdbLive ? 'TMDB' : 'IMDb'} ${filters.minRating.toFixed(1)}+`,
        onRemove: () => setFilters((p) => ({ ...p, minRating: 0 })),
      });
    }
    for (const mat of filters.maturityRatings) {
      tokens.push({
        key: `mat-${mat}`,
        label: mat,
        onRemove: () =>
          setFilters((p) => ({
            ...p,
            maturityRatings: p.maturityRatings.filter((m) => m !== mat),
          })),
      });
    }
    if (filters.originalsOnly) {
      tokens.push({
        key: 'originals',
        label: 'Netflix Originals',
        onRemove: () => setFilters((p) => ({ ...p, originalsOnly: false })),
      });
    }
    if (filters.awardsOnly) {
      tokens.push({
        key: 'awards',
        label: 'Award Winners',
        onRemove: () => setFilters((p) => ({ ...p, awardsOnly: false })),
      });
    }
    if (filters.durationBucket !== 'all') {
      tokens.push({
        key: 'duration',
        label: `Length: ${filters.durationBucket.replace('_', ' ')}`,
        onRemove: () => setFilters((p) => ({ ...p, durationBucket: 'all' })),
      });
    }
    return tokens;
  }, [filters, selectedTmdbActor, selectedTmdbDirector, isTmdbLive]);

  return (
    <div className="min-h-screen bg-[#0b0b0d] text-zinc-100 flex flex-col">
      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="h-14 px-4 sm:px-6 border-b border-white/[0.08] flex items-center justify-between gap-8 shrink-0 bg-[#0d0d10]">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => setActiveNav('catalog')}
          className="text-xl font-display font-bold tracking-tight whitespace-nowrap shrink-0 text-left"
        >
          <span className="text-white">Flix</span>
          <span className="text-[#e50914]">Index</span>
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {(
            [
              { id: 'catalog', label: 'Catalog' },
              { id: 'actors', label: 'Actors' },
              { id: 'codes', label: 'Genre Codes' },
              {
                id: 'watchlist',
                label: `Watchlist (${watchlistIds.length})`,
              },
            ] as { id: ActiveNavSection; label: string }[]
          ).map((tab) => {
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveNav(tab.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#e50914] text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Always-present Clear Filters + Pick for Me */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetAllFilters}
            title="Clear all active filters and search"
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              activeFilterCount > 0 || pinnedRelatedTitle
                ? 'bg-[#1b1b24] hover:bg-[#252532] border-white/20 text-white'
                : 'bg-[#14141a] hover:bg-[#1c1c25] border-white/10 text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear Filters</span>
            <span className="sm:hidden">Clear</span>
            {activeFilterCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] text-[#e50914]">
                ({activeFilterCount})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handleRandomPick}
            disabled={displayedCatalog.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#e50914] hover:bg-[#f6121d] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Pick for Me</span>
          </button>
        </div>
      </header>

      {/* Mobile Nav Row (visible only < md) */}
      <div className="flex md:hidden items-center gap-5 px-4 py-2 border-b border-white/[0.08] overflow-x-auto text-xs font-medium bg-[#0f0f13]">
        {(
          [
            { id: 'catalog', label: 'Catalog' },
            { id: 'actors', label: 'Actors' },
            { id: 'codes', label: 'Genre Codes' },
            {
              id: 'watchlist',
              label: `Watchlist (${watchlistIds.length})`,
            },
          ] as { id: ActiveNavSection; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveNav(tab.id)}
            className={`py-1 whitespace-nowrap shrink-0 ${
              activeNav === tab.id
                ? 'text-white font-semibold'
                : 'text-zinc-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Streaming Services & Region Selector Strip (Hideable) */}
      {showServicesBar && (
        <StreamingProviderBar
          account={account}
          onCountryChange={handleQuickCountryChange}
          onSubtitleChange={(sub) =>
            setAccount((prev) => ({ ...prev, subtitleLanguage: sub }))
          }
          providers={regionProviders}
          selectedProviderIds={selectedProviderIds}
          onToggleProvider={handleToggleProvider}
          onClearProviders={() => setSelectedProviderIds([])}
          loadingProviders={loadingProviders}
          tmdbLiveMode={isTmdbLive}
          onHide={() => setShowServicesBar(false)}
        />
      )}

      {/* MAIN STANDALONE WORKSPACE */}
      <div className="flex-1 flex min-h-0">
        {activeNav === 'catalog' && (
          <FilterSidebar
            filters={filters}
            onChange={setFilters}
            onReset={handleResetAllFilters}
            regionCatalog={regionPlayableCatalog}
            presets={presets}
            onSavePreset={handleSavePreset}
            onApplyPreset={handleApplyPreset}
            onDeletePreset={handleDeletePreset}
            activeFilterCount={activeFilterCount}
            desktopOpen={desktopFiltersOpen}
            mobileOpen={mobileFiltersOpen}
            onCloseMobile={() => setMobileFiltersOpen(false)}
            tmdbLiveMode={isTmdbLive}
            selectedTmdbActor={selectedTmdbActor}
            onSelectTmdbActor={setSelectedTmdbActor}
            selectedTmdbDirector={selectedTmdbDirector}
            onSelectTmdbDirector={setSelectedTmdbDirector}
            quickPrefilters={QUICK_PREFILTERS}
            isQuickPrefilterActive={isQuickPrefilterActive}
            onToggleQuickPrefilter={handleToggleQuickPrefilter}
          />
        )}

        <main className="flex-1 min-w-0 px-4 sm:px-6 py-4 overflow-y-auto">
          {activeNav === 'catalog' && (
            <div className="space-y-4">
              {/* Compact Catalog Result Counter & Sort / View Toolbar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl font-display font-bold text-white tracking-tight">
                    Streaming Catalog
                  </h1>
                  <p className="text-xs text-zinc-400 mt-0.5 truncate">
                    {isTmdbLive ? (
                      <>
                        Showing{' '}
                        <span className="font-mono tabular-nums text-zinc-100 font-medium">
                          {displayedCatalog.length}
                        </span>{' '}
                        of{' '}
                        <span className="font-mono tabular-nums text-zinc-300">
                          {tmdbTotalResults.toLocaleString()}
                        </span>{' '}
                        titles on{' '}
                        <span className="text-zinc-200">
                          {activeServicesSummary}
                        </span>{' '}
                        ({account.country} · page{' '}
                        <span className="font-mono tabular-nums">
                          {tmdbPage}/{tmdbTotalPages}
                        </span>
                        )
                      </>
                    ) : (
                      <>
                        Showing{' '}
                        <span className="font-mono tabular-nums text-zinc-100 font-medium">
                          {filteredCatalog.length}
                        </span>{' '}
                        of{' '}
                        <span className="font-mono tabular-nums text-zinc-300">
                          {regionPlayableCatalog.length}
                        </span>{' '}
                        starter titles ({account.country})
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Prominent Catalog Search Input + Exact / Broad Toggle */}
                  <div className="flex items-center gap-1 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-52 md:w-60">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={filters.search}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            search: e.target.value,
                          }))
                        }
                        placeholder={
                          filters.exactSearch
                            ? 'Exact title (e.g. About Time)…'
                            : 'Search any movie or series…'
                        }
                        aria-label="Search movies or series"
                        className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#16161c] border border-white/10 rounded-md text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
                      />
                      {filters.search && (
                        <button
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({ ...prev, search: '' }))
                          }
                          aria-label="Clear search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFilters((prev) => ({
                          ...prev,
                          exactSearch: !prev.exactSearch,
                        }))
                      }
                      aria-pressed={filters.exactSearch}
                      title={
                        filters.exactSearch
                          ? 'Exact title match is ON (click for broad search)'
                          : 'Broad search is ON (click for exact title match)'
                      }
                      className={`px-2 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        filters.exactSearch
                          ? 'bg-[#e50914]/15 border-[#e50914] text-white'
                          : 'bg-[#16161c] border-white/10 text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {filters.exactSearch ? 'Exact' : 'Broad'}
                    </button>
                  </div>

                  {/* Show / Hide Streaming Services Strip Toggle */}
                  <button
                    type="button"
                    onClick={() => setShowServicesBar((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      showServicesBar
                        ? 'bg-[#16161c] hover:bg-[#1f1f28] border-white/10 text-zinc-300'
                        : 'bg-[#1c1c25] hover:bg-[#252532] border-white/20 text-white'
                    }`}
                    title={
                      showServicesBar
                        ? 'Hide streaming services bar'
                        : 'Show streaming services bar'
                    }
                  >
                    <Tv className="w-3.5 h-3.5 text-zinc-400" />
                    <span>
                      {showServicesBar
                        ? 'Hide Services'
                        : `Services (${account.country})`}
                    </span>
                  </button>

                  {/* Filters Panel Toggle (Desktop collapsible / Mobile drawer) */}
                  <button
                    type="button"
                    onClick={() => setDesktopFiltersOpen((v) => !v)}
                    className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      desktopFiltersOpen
                        ? 'bg-[#16161c] hover:bg-[#1f1f28] border-white/10 text-zinc-300'
                        : 'bg-[#1c1c25] hover:bg-[#252532] border-white/20 text-white'
                    }`}
                    title={
                      desktopFiltersOpen
                        ? 'Hide filters sidebar'
                        : 'Show filters & prefilters sidebar'
                    }
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
                    <span>
                      {desktopFiltersOpen ? 'Hide Filters' : 'Filters'}
                      {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(true)}
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#18181f] border border-white/10 rounded-md text-zinc-100 whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>
                      Filters
                      {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                    </span>
                  </button>

                  {/* Sort By Control */}
                  <div className="inline-flex items-center gap-1.5 bg-[#16161c] border border-white/10 rounded-md px-2.5 py-1">
                    <label
                      htmlFor="sort-field"
                      className="text-xs text-zinc-500 whitespace-nowrap"
                    >
                      Sort
                    </label>
                    <select
                      id="sort-field"
                      value={sortField}
                      onChange={(e) => setSortField(e.target.value as SortField)}
                      className="bg-transparent text-xs font-medium text-zinc-100 focus:outline-none pr-1"
                    >
                      <option value="rating" className="bg-[#16161c]">
                        {isTmdbLive ? 'TMDB Rating' : 'IMDb Rating'}
                      </option>
                      <option value="year" className="bg-[#16161c]">
                        Release Year
                      </option>
                      <option value="language" className="bg-[#16161c]">
                        Language
                      </option>
                      <option value="title" className="bg-[#16161c]">
                        Title (A–Z)
                      </option>
                      <option value="duration" className="bg-[#16161c]">
                        {isTmdbLive ? 'Popularity' : 'Runtime'}
                      </option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
                      }
                      className="p-1 rounded text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
                      aria-label={
                        sortDirection === 'desc'
                          ? 'Sort ascending'
                          : 'Sort descending'
                      }
                      title={
                        sortDirection === 'desc'
                          ? 'Descending (click for ascending)'
                          : 'Ascending (click for descending)'
                      }
                    >
                      {sortDirection === 'desc' ? (
                        <ArrowDownWideNarrow className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpNarrowWide className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Grid / Table View Mode Toggle */}
                  <div className="inline-flex items-center p-0.5 bg-[#16161c] border border-white/10 rounded-md">
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      className={`p-1.5 rounded transition-colors ${
                        viewMode === 'grid'
                          ? 'bg-zinc-200 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                      aria-label="Compact poster grid"
                      title="Compact poster grid"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      className={`p-1.5 rounded transition-colors ${
                        viewMode === 'table'
                          ? 'bg-zinc-200 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                      aria-label="Compact index table"
                      title="Compact index table"
                    >
                      <Table2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Clean Setup Notice when TMDB_API_KEY is not yet configured in AI Studio Secrets */}
              {tmdbStatus && !tmdbStatus.configured && (
                <div className="rounded-lg border border-white/[0.08] bg-[#131318] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <p className="text-zinc-400 leading-relaxed">
                    <span className="text-zinc-200 font-medium">
                      Connect live TMDB catalog:
                    </span>{' '}
                    Add{' '}
                    <code className="font-mono text-zinc-200">TMDB_API_KEY</code>{' '}
                    in AI Studio{' '}
                    <span className="text-zinc-200">Settings → Secrets</span> to
                    browse live Netflix, Prime Video, Disney+, HBO Max, VTM GO &
                    VRT MAX catalogs for {account.country}.
                  </p>
                  <a
                    href="https://www.themoviedb.org/settings/api"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1 rounded bg-[#1d1d26] hover:bg-[#272733] text-zinc-200 border border-white/10 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    Get Free TMDB Key
                  </a>
                </div>
              )}

              {/* Active Removable Filter Controls */}
              {activeFilterTokens.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeFilterTokens.map((tok) => (
                    <button
                      key={tok.key}
                      type="button"
                      onClick={tok.onRemove}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#1b1b22] hover:bg-[#262631] text-zinc-200 border border-white/10 rounded-md transition-colors"
                    >
                      <span>{tok.label}</span>
                      <X className="w-3 h-3 text-zinc-400" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="px-2 py-1 text-xs text-zinc-400 hover:text-white underline underline-offset-2"
                  >
                    Clear all
                  </button>
                </div>
              )}

              {/* Pinned Related Movies View (triggered from TitleDetailModal "Find Related Movies") */}
              {pinnedRelatedTitle ? (
                <SimilarAlternativesPanel
                  key={`pinned-${pinnedRelatedTitle.id}`}
                  variant="related"
                  onHide={() => setPinnedRelatedTitle(null)}
                  searchQuery={pinnedRelatedTitle.title}
                  activeServicesLabel={activeServicesSummary}
                  account={account}
                  data={alternativesData}
                  loading={alternativesLoading}
                  watchlistIds={watchlistIds}
                  selectedProviders={selectedProviderObjects}
                  onToggleWatchlist={toggleWatchlist}
                  onSelectTitle={setSelectedTitle}
                  onFilterByActor={handleFilterByActor}
                  onFilterByDirector={handleFilterByDirector}
                  onFilterByGenre={handleFilterByGenre}
                  onLaunchTitle={handleLaunchTitle}
                  onClearSearch={() => setPinnedRelatedTitle(null)}
                  onShowAllServices={
                    selectedProviderIds.length > 0
                      ? () => setSelectedProviderIds([])
                      : undefined
                  }
                />
              ) : isTmdbLive && tmdbLoading ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e50914]" />
                    <span>
                      Loading live catalog for {activeServicesSummary}…
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-9 gap-x-2.5 gap-y-4">
                    {Array.from({ length: 32 }).map((_, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <div className="aspect-[2/3] rounded-md bg-[#16161d] border border-white/[0.06]" />
                        <div className="h-3 w-4/5 rounded bg-[#16161d]" />
                        <div className="h-2.5 w-1/2 rounded bg-[#14141a]" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : isTmdbLive && tmdbError ? (
                <div className="py-14 px-6 text-center border border-white/[0.08] rounded-xl bg-[#111115] space-y-3">
                  <p className="text-sm font-display font-semibold text-zinc-100">
                    Could not reach TMDB
                  </p>
                  <p className="text-xs text-zinc-400 max-w-md mx-auto">
                    {tmdbError}
                  </p>
                  <div className="pt-2 flex items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTmdbRefreshKey((k) => k + 1)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#e50914] hover:bg-[#f6121d] text-white rounded-md transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatalogSource('curated')}
                      className="px-4 py-2 text-xs font-medium bg-[#1b1b22] hover:bg-[#25252f] text-zinc-200 border border-white/10 rounded-md transition-colors"
                    >
                      Use Starter Catalog
                    </button>
                  </div>
                </div>
              ) : displayedCatalog.length > 0 ? (
                <>
                  {viewMode === 'grid' ? (
                    <CatalogGrid
                      items={displayedCatalog}
                      account={account}
                      watchlistIds={watchlistIds}
                      selectedProviders={selectedProviderObjects}
                      onToggleWatchlist={toggleWatchlist}
                      onSelectTitle={setSelectedTitle}
                      onFilterByActor={handleFilterByActor}
                      onLaunchTitle={handleLaunchTitle}
                    />
                  ) : (
                    <CatalogTable
                      items={displayedCatalog}
                      account={account}
                      sortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSortClick}
                      watchlistIds={watchlistIds}
                      onToggleWatchlist={toggleWatchlist}
                      onSelectTitle={setSelectedTitle}
                      onFilterByActor={handleFilterByActor}
                      onLaunchTitle={handleLaunchTitle}
                    />
                  )}

                  {/* Option to show related movies & series when a searched title IS found */}
                  {filters.search.trim().length >= 2 && activeRelatedSeed && (
                    <div className="pt-4 border-t border-white/[0.08] space-y-4">
                      {!showRelatedForFound ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#121217] px-4 py-3">
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-medium text-zinc-100">
                              Want more like{' '}
                              <span className="text-white font-semibold">
                                {activeRelatedSeed.title}
                              </span>
                              ?
                            </p>
                            <p className="text-xs text-zinc-400">
                              Browse related streaming titles by similar plot,
                              cast, director, and genres on{' '}
                              {activeServicesSummary}.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowRelatedForFound(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#e50914] hover:bg-[#f6121d] text-white rounded-md transition-colors whitespace-nowrap shrink-0"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Show Related Movies</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {displayedCatalog.length > 1 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="text-zinc-500 mr-1">
                                Show related to:
                              </span>
                              {displayedCatalog.slice(0, 6).map((item) => {
                                const isSeed = item.id === activeRelatedSeed.id;
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setRelatedSeedId(item.id)}
                                    className={`px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap ${
                                      isSeed
                                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
                                        : 'bg-[#16161d] text-zinc-300 border-white/10 hover:border-white/25 hover:text-white'
                                    }`}
                                  >
                                    {item.title}{' '}
                                    <span className="opacity-65 font-mono tabular-nums">
                                      ({item.year})
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <SimilarAlternativesPanel
                            key={`related-${activeRelatedSeed.id}`}
                            variant="related"
                            onHide={() => setShowRelatedForFound(false)}
                            searchQuery={activeRelatedSeed.title}
                            activeServicesLabel={activeServicesSummary}
                            account={account}
                            data={alternativesData}
                            loading={alternativesLoading}
                            watchlistIds={watchlistIds}
                            selectedProviders={selectedProviderObjects}
                            onToggleWatchlist={toggleWatchlist}
                            onSelectTitle={setSelectedTitle}
                            onFilterByActor={handleFilterByActor}
                            onFilterByDirector={handleFilterByDirector}
                            onFilterByGenre={handleFilterByGenre}
                            onLaunchTitle={handleLaunchTitle}
                            onClearSearch={() =>
                              setFilters((prev) => ({ ...prev, search: '' }))
                            }
                            onShowAllServices={
                              selectedProviderIds.length > 0
                                ? () => setSelectedProviderIds([])
                                : undefined
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Pagination Bar */}
                  {isTmdbLive && tmdbTotalPages > 1 && (
                    <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-4 text-xs">
                      <button
                        type="button"
                        disabled={tmdbPage <= 1}
                        onClick={() => {
                          setTmdbPage((p) => Math.max(1, p - 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#16161c] hover:bg-[#22222b] disabled:opacity-40 text-zinc-200 border border-white/10 transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Previous</span>
                      </button>

                      <span className="font-mono tabular-nums text-zinc-400">
                        Page{' '}
                        <span className="text-zinc-100">{tmdbPage}</span> of{' '}
                        <span className="text-zinc-300">{tmdbTotalPages}</span>
                      </span>

                      <button
                        type="button"
                        disabled={tmdbPage >= tmdbTotalPages}
                        onClick={() => {
                          setTmdbPage((p) => Math.min(tmdbTotalPages, p + 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#16161c] hover:bg-[#22222b] disabled:opacity-40 text-zinc-200 border border-white/10 transition-colors"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </>
              ) : filters.search.trim().length >= 2 ? (
                <SimilarAlternativesPanel
                  key={filters.search.trim().toLowerCase()}
                  searchQuery={filters.search.trim()}
                  activeServicesLabel={activeServicesSummary}
                  account={account}
                  data={alternativesData}
                  loading={alternativesLoading}
                  watchlistIds={watchlistIds}
                  selectedProviders={selectedProviderObjects}
                  onToggleWatchlist={toggleWatchlist}
                  onSelectTitle={setSelectedTitle}
                  onFilterByActor={handleFilterByActor}
                  onFilterByDirector={handleFilterByDirector}
                  onFilterByGenre={handleFilterByGenre}
                  onLaunchTitle={handleLaunchTitle}
                  onClearSearch={() =>
                    setFilters((prev) => ({ ...prev, search: '' }))
                  }
                  onShowAllServices={
                    selectedProviderIds.length > 0
                      ? () => setSelectedProviderIds([])
                      : undefined
                  }
                />
              ) : (
                <div className="py-16 px-6 text-center border border-white/[0.08] rounded-xl bg-[#111115] space-y-3">
                  <p className="text-base font-display font-semibold text-zinc-100">
                    No titles match this exact filter combination
                  </p>
                  <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
                    Try selecting additional streaming services, relaxing a
                    genre/language filter, or widening the year range.
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleResetAllFilters}
                      className="px-4 py-2 text-xs font-semibold bg-[#e50914] hover:bg-[#f6121d] text-white rounded-md transition-colors"
                    >
                      Reset Filters
                    </button>
                    {selectedProviderIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedProviderIds([])}
                        className="px-4 py-2 text-xs font-medium bg-[#1b1b22] hover:bg-[#25252f] text-zinc-200 border border-white/10 rounded-md transition-colors"
                      >
                        Show All Services
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeNav === 'actors' && (
            <ActorsDirectoryView
              regionCatalog={regionPlayableCatalog}
              account={account}
              selectedActors={filters.actors}
              onSelectActor={handleFilterByActor}
              onSelectTitle={setSelectedTitle}
            />
          )}

          {activeNav === 'codes' && (
            <GenreCodesView
              regionCatalog={regionPlayableCatalog}
              account={account}
              onApplyCodeFilter={handleApplyCodeFilter}
            />
          )}

          {activeNav === 'watchlist' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-white/[0.08]">
                <div>
                  <h1 className="text-xl font-display font-bold text-white tracking-tight">
                    My Watchlist
                  </h1>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    <span className="font-mono tabular-nums text-zinc-200">
                      {watchlistItems.length}
                    </span>{' '}
                    saved titles ready to watch.
                  </p>
                </div>

                {watchlistItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportWatchlistCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#18181f] hover:bg-[#23232d] text-zinc-200 border border-white/10 rounded-md transition-colors whitespace-nowrap self-start sm:self-auto"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                )}
              </div>

              {watchlistItems.length > 0 ? (
                <CatalogGrid
                  items={watchlistItems}
                  account={account}
                  watchlistIds={watchlistIds}
                  selectedProviders={selectedProviderObjects}
                  onToggleWatchlist={toggleWatchlist}
                  onSelectTitle={setSelectedTitle}
                  onFilterByActor={handleFilterByActor}
                  onLaunchTitle={handleLaunchTitle}
                />
              ) : (
                <div className="py-16 text-center border border-white/[0.08] rounded-xl bg-[#111115] space-y-3">
                  <p className="text-sm text-zinc-300">
                    Your watchlist is empty.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveNav('catalog')}
                    className="px-4 py-2 text-xs font-semibold bg-[#e50914] hover:bg-[#f6121d] text-white rounded-md transition-colors"
                  >
                    Browse Catalog
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Title Detail Lightbox Modal with Multi-Service Launch Buttons */}
      {selectedTitle && (
        <TitleDetailModal
          item={selectedTitle}
          account={account}
          isSaved={watchlistIds.includes(selectedTitle.id)}
          onClose={() => setSelectedTitle(null)}
          onToggleWatchlist={toggleWatchlist}
          onFilterByActor={handleFilterByActor}
          onFilterByDirector={handleFilterByDirector}
          onFilterByGenre={handleFilterByGenre}
          onFilterByLanguage={handleFilterByLanguage}
          onLaunchTitle={handleLaunchTitle}
          onFindRelated={handleFindRelatedFromModal}
        />
      )}
    </div>
  );
}
