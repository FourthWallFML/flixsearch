import {
  CountryCode,
  StreamingProvider,
  TitleType,
  TmdbAlternativesResponse,
  TmdbDetailResponse,
  TmdbDiscoverResponse,
  TmdbPersonResult,
  TmdbProvidersResponse,
  TmdbStatusResponse,
} from '../types/catalog';

export async function fetchTmdbStatus(): Promise<TmdbStatusResponse> {
  const resp = await fetch('/api/tmdb/status');
  if (!resp.ok) {
    return { configured: false, omdbConfigured: false };
  }
  return (await resp.json()) as TmdbStatusResponse;
}

export async function fetchTmdbProviders(
  region: CountryCode,
  signal?: AbortSignal
): Promise<StreamingProvider[]> {
  const qs = new URLSearchParams({ region });
  const resp = await fetch(`/api/tmdb/providers?${qs.toString()}`, { signal });
  if (!resp.ok) {
    return [];
  }
  const data = (await resp.json()) as TmdbProvidersResponse;
  return data.providers ?? [];
}

export interface DiscoverParams {
  region: CountryCode;
  providers?: number[];
  mediaType: 'all' | 'movie' | 'tv';
  types?: TitleType[];
  page: number;
  yearMin: number;
  yearMax: number;
  language?: string;
  genres?: string[];
  genreMatchMode?: 'any' | 'all';
  actorId?: number;
  directorId?: number;
  minRating?: number;
  sortBy?: 'rating' | 'year' | 'title' | 'popularity';
  sortDir?: 'asc' | 'desc';
  search?: string;
  exactSearch?: boolean;
}

export async function discoverStreamingTmdb(
  params: DiscoverParams,
  signal?: AbortSignal
): Promise<TmdbDiscoverResponse> {
  const qs = new URLSearchParams();
  qs.set('region', params.region);
  if (params.providers && params.providers.length > 0) {
    qs.set('providers', params.providers.join(','));
  }
  qs.set('mediaType', params.mediaType);
  if (params.types && params.types.length > 0) {
    qs.set('types', params.types.join(','));
  }
  qs.set('page', String(params.page));
  qs.set('yearMin', String(params.yearMin));
  qs.set('yearMax', String(params.yearMax));
  if (params.language) qs.set('language', params.language);
  if (params.genres && params.genres.length > 0) {
    qs.set('genres', params.genres.join(','));
    if (params.genreMatchMode) qs.set('genreMatchMode', params.genreMatchMode);
  }
  if (params.actorId) qs.set('actorId', String(params.actorId));
  if (params.directorId) qs.set('directorId', String(params.directorId));
  if (params.minRating && params.minRating > 0) {
    qs.set('minRating', String(params.minRating));
  }
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  if (params.sortDir) qs.set('sortDir', params.sortDir);
  if (params.search && params.search.trim()) {
    qs.set('search', params.search.trim());
    if (params.exactSearch !== undefined) {
      qs.set('exactSearch', String(params.exactSearch));
    }
  }

  const resp = await fetch(`/api/tmdb/discover?${qs.toString()}`, { signal });
  if (!resp.ok) {
    const body = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `HTTP ${resp.status}`);
  }
  return (await resp.json()) as TmdbDiscoverResponse;
}

export async function searchTmdbPerson(
  query: string,
  signal?: AbortSignal,
  role?: 'actor' | 'director'
): Promise<TmdbPersonResult[]> {
  if (query.trim().length < 2) return [];
  const qs = new URLSearchParams({ q: query.trim() });
  if (role) qs.set('role', role);
  const resp = await fetch(`/api/tmdb/search/person?${qs.toString()}`, {
    signal,
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as { results?: TmdbPersonResult[] };
  return data.results ?? [];
}

export async function fetchTmdbTitleDetails(
  mediaType: 'movie' | 'tv',
  tmdbId: number,
  region: CountryCode,
  signal?: AbortSignal
): Promise<TmdbDetailResponse> {
  const qs = new URLSearchParams({ region });
  const resp = await fetch(
    `/api/tmdb/details/${mediaType}/${tmdbId}?${qs.toString()}`,
    { signal }
  );
  if (!resp.ok) {
    throw new Error(`Detail lookup failed (${resp.status})`);
  }
  return (await resp.json()) as TmdbDetailResponse;
}

export async function fetchTmdbAlternatives(
  params: {
    query: string;
    region: CountryCode;
    providers?: number[];
    mediaType?: 'all' | 'movie' | 'tv';
    tmdbId?: number;
  },
  signal?: AbortSignal
): Promise<TmdbAlternativesResponse> {
  const qs = new URLSearchParams({
    q: params.query.trim(),
    region: params.region,
    mediaType: params.mediaType || 'all',
  });
  if (params.tmdbId) {
    qs.set('tmdbId', String(params.tmdbId));
  }
  if (params.providers && params.providers.length > 0) {
    qs.set('providers', params.providers.join(','));
  }
  const resp = await fetch(`/api/tmdb/alternatives?${qs.toString()}`, {
    signal,
  });
  if (!resp.ok) {
    return {
      matchedTitle: null,
      groups: { similar: [], byActor: [], byDirector: [], byGenre: [] },
    };
  }
  return (await resp.json()) as TmdbAlternativesResponse;
}
