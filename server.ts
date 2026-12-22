import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_LOGO_BASE = 'https://image.tmdb.org/t/p/w92';
const NETFLIX_PROVIDER_ID = 8;

// Transactional rent/buy-only stores to exclude from subscription/free streaming picker
const RENT_BUY_ONLY_PROVIDER_IDS = new Set([
  2,   // Apple TV (buy/rent)
  3,   // Google Play Movies
  7,   // Vudu
  10,  // Amazon Video (buy/rent, distinct from Amazon Prime Video 119)
  35,  // Rakuten TV
  68,  // Microsoft Store
  71,  // Pathé Thuis
  130, // Sky Store
  192, // YouTube (rent/buy)
]);

// Priority boost for widely used Belgian, Dutch & international streaming services
const PREFERRED_PROVIDER_PATTERNS: RegExp[] = [
  /^netflix$/i,
  /amazon prime video/i,
  /disney plus/i,
  /^(hbo )?max$/i,
  /vrt\s*max|vrt\s*nu/i,
  /vtm\s*go/i,
  /streamz/i,
  /goplay/i,
  /apple tv\+|apple tv plus/i,
  /skyshowtime/i,
  /videoland/i,
  /npo\s*(plus|start)/i,
  /canal\+/i,
  /viaplay/i,
  /mubi/i,
  /crunchyroll/i,
  /sooner/i,
];

// Simple bounded in-memory TTL cache to keep browsing responsive
interface CacheEntry {
  expiresAt: number;
  data: unknown;
}
const apiCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;

function getCached<T>(key: string): T | null {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    apiCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached(key: string, data: unknown): void {
  if (apiCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = apiCache.keys().next().value;
    if (oldestKey) apiCache.delete(oldestKey);
  }
  apiCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, data });
}

function getTmdbKey(): string {
  return (process.env.TMDB_API_KEY || '').trim();
}

function getOmdbKey(): string {
  return (process.env.OMDB_API_KEY || '').trim();
}

function safePosterUrl(posterPath: unknown, base = TMDB_IMAGE_BASE): string | undefined {
  if (typeof posterPath !== 'string') return undefined;
  if (!/^\/[a-zA-Z0-9._-]+$/.test(posterPath)) return undefined;
  return `${base}${posterPath}`;
}

function safeHttpsUrl(urlStr: unknown): string {
  if (typeof urlStr !== 'string') return '';
  try {
    const u = new URL(urlStr);
    return u.protocol === 'https:' ? u.toString() : '';
  } catch {
    return '';
  }
}

async function fetchTmdb(
  endpointPath: string,
  params: Record<string, string | number | undefined> = {}
): Promise<unknown> {
  const apiKey = getTmdbKey();
  if (!apiKey) {
    throw new Error('TMDB_NOT_CONFIGURED');
  }

  const url = new URL(`${TMDB_BASE_URL}${endpointPath}`);
  const isBearerToken = apiKey.includes('.') && apiKey.length > 40;

  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      url.searchParams.set(k, String(v));
    }
  }

  const cacheKey = `${endpointPath}?${url.searchParams.toString()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  if (!isBearerToken) {
    url.searchParams.set('api_key', apiKey);
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (isBearerToken) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const resp = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) {
    const status = resp.status;
    throw new Error(`TMDB_HTTP_${status}`);
  }
  const json = await resp.json();
  setCached(cacheKey, json);
  return json;
}

// Language code <-> name mapping
const LANGUAGE_CODE_TO_NAME: Record<string, string> = {
  en: 'English',
  nl: 'Dutch',
  ko: 'Korean',
  es: 'Spanish',
  ja: 'Japanese',
  de: 'German',
  fr: 'French',
  hi: 'Hindi',
  sv: 'Swedish',
  it: 'Italian',
  pt: 'Portuguese',
  da: 'Danish',
  tr: 'Turkish',
  zh: 'Mandarin',
  pl: 'Polish',
  no: 'Norwegian',
  th: 'Thai',
  ar: 'Arabic',
};

const LANGUAGE_NAME_TO_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(LANGUAGE_CODE_TO_NAME).map(([code, name]) => [
    name.toLowerCase(),
    code,
  ])
);

const MOVIE_GENRE_ID_TO_NAME: Record<number, string> = {
  28: 'Action',
  12: 'Action',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Drama',
  14: 'Fantasy',
  36: 'Historical',
  27: 'Horror',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  53: 'Thriller',
  10752: 'Historical',
};

const TV_GENRE_ID_TO_NAME: Record<number, string> = {
  10759: 'Action',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Drama',
  10765: 'Sci-Fi',
  9648: 'Mystery',
  10768: 'Historical',
};

const GENRE_NAME_TO_MOVIE_ID: Record<string, number> = {
  Action: 28,
  Adventure: 12,
  Animation: 16,
  Biography: 36,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Family: 10751,
  Fantasy: 14,
  'Film-Noir': 80,
  Historical: 36,
  History: 36,
  Horror: 27,
  Music: 10402,
  Musical: 10402,
  Mystery: 9648,
  Romance: 10749,
  'Sci-Fi': 878,
  Sport: 18,
  Thriller: 53,
  War: 10752,
  Western: 37,
};

const GENRE_NAME_TO_TV_ID: Record<string, number> = {
  Action: 10759,
  Adventure: 10759,
  Animation: 16,
  Biography: 99,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Family: 10751,
  Fantasy: 10765,
  'Film-Noir': 80,
  Historical: 10768,
  History: 10768,
  Horror: 9648,
  Music: 18,
  Musical: 18,
  Mystery: 9648,
  Romance: 18,
  'Sci-Fi': 10765,
  Sport: 99,
  Thriller: 80,
  War: 10768,
  Western: 37,
};

interface TmdbRawItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  original_language?: string;
  genre_ids?: number[];
  vote_average?: number;
  vote_count?: number;
  overview?: string;
  poster_path?: string | null;
  popularity?: number;
}

function formatVoteCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}K`;
  return String(count);
}

function normalizeTmdbItem(
  raw: TmdbRawItem,
  mediaType: 'movie' | 'tv',
  region: string
) {
  const title = (mediaType === 'movie' ? raw.title : raw.name) || 'Untitled';
  const origTitle =
    mediaType === 'movie' ? raw.original_title : raw.original_name;
  const dateStr =
    (mediaType === 'movie' ? raw.release_date : raw.first_air_date) || '';
  const year = Number(dateStr.slice(0, 4)) || 2024;
  const langCode = (raw.original_language || 'en').toLowerCase();
  const language = LANGUAGE_CODE_TO_NAME[langCode] || langCode.toUpperCase();

  const genreMap =
    mediaType === 'movie' ? MOVIE_GENRE_ID_TO_NAME : TV_GENRE_ID_TO_NAME;
  const genres = Array.from(
    new Set(
      (raw.genre_ids || [])
        .map((id) => genreMap[id])
        .filter((g): g is string => Boolean(g))
    )
  );
  if (genres.length === 0) genres.push('Drama');

  const isDoc = genres.includes('Documentary');
  const isAnime = genres.includes('Animation') && langCode === 'ja';
  const type = isDoc
    ? 'Documentary'
    : isAnime
      ? 'Anime'
      : mediaType === 'movie'
        ? 'Movie'
        : 'Series';

  return {
    id: `tmdb-${mediaType}-${raw.id}`,
    tmdbId: raw.id,
    mediaType,
    netflixId: '',
    imdbId: '',
    imdbVotes: formatVoteCount(raw.vote_count || 0),
    title,
    originalTitle: origTitle && origTitle !== title ? origTitle : undefined,
    type,
    year,
    language,
    country: region,
    availableCountries: [region],
    audioLanguages: [language, 'English'],
    subtitles: ['English', 'Dutch', 'French', 'German', 'Spanish'],
    hasSDH: true,
    genres,
    cast: [],
    director: '',
    rating: Number(((raw.vote_average || 0)).toFixed(1)),
    popularity: raw.popularity || 0,
    maturity: mediaType === 'movie' ? 'PG-13' : 'TV-14',
    netflixOriginal: false,
    synopsis: raw.overview || 'No synopsis available.',
    posterImage: safePosterUrl(raw.poster_path),
    source: 'tmdb' as const,
    artStyle: {
      bgFrom: '#1c1d24',
      bgTo: '#0c0d11',
      accent: '#e50914',
      motif: 'aperture' as const,
      editionNumber: String(raw.id).slice(-3).padStart(3, '0'),
    },
  };
}

function validateRegion(input: unknown): string {
  const s = typeof input === 'string' ? input.trim().toUpperCase() : 'BE';
  return /^[A-Z]{2}$/.test(s) ? s : 'BE';
}

function validateInt(
  input: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const n = Number(input);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function validateFloat(
  input: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const n = Number(input);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeTitleForMatch(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingArticle(input: string): string {
  return input.replace(/^(the|a|an)\s+/i, '').trim();
}

function isExactTitleMatch(title: string | undefined, query: string): boolean {
  if (!title) return false;
  const nt = normalizeTitleForMatch(title);
  const nq = normalizeTitleForMatch(query);
  if (!nt || !nq) return false;
  if (nt === nq) return true;
  if (stripLeadingArticle(nt) === stripLeadingArticle(nq)) return true;
  if (nt.replace(/\s+/g, '') === nq.replace(/\s+/g, '')) return true;
  return false;
}

function isTitlePrefixMatch(title: string | undefined, query: string): boolean {
  if (!title) return false;
  const nt = normalizeTitleForMatch(title);
  const nq = normalizeTitleForMatch(query);
  if (!nt || !nq) return false;
  const st = stripLeadingArticle(nt);
  const sq = stripLeadingArticle(nq);
  return nt.startsWith(nq) || (sq.length >= 2 && st.startsWith(sq));
}

async function createServer() {
  const app = express();
  app.use(express.json());

  // 1. TMDB configuration status (never exposes keys)
  app.get('/api/tmdb/status', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean(getTmdbKey()),
      omdbConfigured: Boolean(getOmdbKey()),
    });
  });

  // 1b. Live streaming watch providers for user's region (BE, NL, US, etc.)
  app.get('/api/tmdb/providers', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({ error: 'TMDB_API_KEY not configured on server' });
      return;
    }

    const region = validateRegion(req.query.region);

    try {
      interface RawProvider {
        provider_id: number;
        provider_name: string;
        logo_path?: string | null;
        display_priority?: number;
        display_priorities?: Record<string, number>;
      }

      const [movieProv, tvProv] = (await Promise.all([
        fetchTmdb('/watch/providers/movie', { watch_region: region }),
        fetchTmdb('/watch/providers/tv', { watch_region: region }),
      ])) as [{ results?: RawProvider[] }, { results?: RawProvider[] }];

      const byId = new Map<
        number,
        { id: number; name: string; logoUrl?: string; priority: number }
      >();

      for (const raw of [...(movieProv.results || []), ...(tvProv.results || [])]) {
        if (!raw || typeof raw.provider_id !== 'number') continue;
        if (RENT_BUY_ONLY_PROVIDER_IDS.has(raw.provider_id)) continue;
        // Skip duplicate "with Ads" / "Kids" channel clutter if base exists later, keep clean priority
        const regionalPriority =
          raw.display_priorities?.[region] ?? raw.display_priority ?? 999;
        const existing = byId.get(raw.provider_id);
        if (!existing || regionalPriority < existing.priority) {
          byId.set(raw.provider_id, {
            id: raw.provider_id,
            name: raw.provider_name,
            logoUrl: safePosterUrl(raw.logo_path, TMDB_LOGO_BASE),
            priority: regionalPriority,
          });
        }
      }

      const preferredRank = (name: string): number => {
        const idx = PREFERRED_PROVIDER_PATTERNS.findIndex((re) => re.test(name));
        return idx === -1 ? 999 : idx;
      };

      const providers = Array.from(byId.values())
        .sort((a, b) => {
          const ra = preferredRank(a.name);
          const rb = preferredRank(b.name);
          if (ra !== rb) return ra - rb;
          if (a.priority !== b.priority) return a.priority - b.priority;
          return a.name.localeCompare(b.name);
        })
        .slice(0, 40);

      res.json({ region, providers });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TMDB_PROVIDERS_ERROR';
      res.status(502).json({ error: msg });
    }
  });

  // 2. Search actors / directors / people on TMDB
  app.get('/api/tmdb/search/person', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({ error: 'TMDB_API_KEY not configured on server' });
      return;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const role =
      req.query.role === 'director' || req.query.role === 'actor'
        ? req.query.role
        : undefined;
    if (q.length < 2 || q.length > 80) {
      res.json({ results: [] });
      return;
    }

    try {
      const data = (await fetchTmdb('/search/person', {
        query: q,
        include_adult: 'false',
        page: 1,
      })) as {
        results?: Array<{
          id: number;
          name: string;
          known_for_department?: string;
          popularity?: number;
          profile_path?: string | null;
          known_for?: Array<{ title?: string; name?: string }>;
        }>;
      };

      const raw = data.results || [];
      const sorted = [...raw].sort((a, b) => {
        if (role === 'director') {
          const score = (dept?: string) =>
            dept === 'Directing'
              ? 3
              : dept === 'Writing' || dept === 'Production' || dept === 'Creator'
                ? 2
                : 1;
          const diff = score(b.known_for_department) - score(a.known_for_department);
          if (diff !== 0) return diff;
        } else if (role === 'actor') {
          const score = (dept?: string) => (dept === 'Acting' ? 2 : 1);
          const diff = score(b.known_for_department) - score(a.known_for_department);
          if (diff !== 0) return diff;
        }
        return (b.popularity || 0) - (a.popularity || 0);
      });

      const results = sorted.slice(0, 12).map((p) => ({
        id: p.id,
        name: p.name,
        department: p.known_for_department || 'Acting',
        profileImage: safePosterUrl(p.profile_path),
        knownFor: (p.known_for || [])
          .map((k) => k.title || k.name)
          .filter(Boolean)
          .slice(0, 3),
      }));

      res.json({ results });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TMDB error';
      res.status(502).json({ error: msg });
    }
  });

  // 3. Live multi-provider streaming discovery via TMDB (Netflix, Prime, Disney+, Max, VTM GO, VRT MAX, etc.)
  app.get('/api/tmdb/discover', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({ error: 'TMDB_API_KEY not configured on server' });
      return;
    }

    const region = validateRegion(req.query.region);
    const mediaTypeParam =
      req.query.mediaType === 'movie' || req.query.mediaType === 'tv'
        ? req.query.mediaType
        : 'all';
    const page = validateInt(req.query.page, 1, 1, 50);
    const yearMin = validateInt(req.query.yearMin, 1970, 1900, 2030);
    const yearMax = validateInt(req.query.yearMax, 2026, 1900, 2030);
    const minRating = validateFloat(req.query.minRating, 0, 0, 9.5);
    const searchQ =
      typeof req.query.search === 'string'
        ? req.query.search.trim().slice(0, 80)
        : '';
    const exactSearch = req.query.exactSearch !== 'false';
    const langName =
      typeof req.query.language === 'string'
        ? req.query.language.trim().toLowerCase()
        : '';
    const langCode = LANGUAGE_NAME_TO_CODE[langName] ||
      (/^[a-z]{2}$/.test(langName) ? langName : undefined);

    // Selected TMDB watch provider IDs (empty => all streaming services in region)
    const rawProviderIds =
      typeof req.query.providers === 'string'
        ? req.query.providers
            .split(',')
            .map((p) => p.trim())
            .filter((p) => /^\d+$/.test(p))
            .map(Number)
            .slice(0, 15)
        : [];
    const providerIdSet = new Set(rawProviderIds);
    const withWatchProviders =
      rawProviderIds.length > 0 ? rawProviderIds.join('|') : undefined;

    const rawGenres =
      typeof req.query.genres === 'string'
        ? req.query.genres
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean)
            .slice(0, 6)
        : [];
    const genreMatchAll = req.query.genreMatchMode === 'all';
    const genreSeparator = genreMatchAll ? ',' : '|';

    const ALLOWED_TITLE_TYPES = new Set([
      'Movie',
      'Series',
      'Limited Series',
      'Documentary',
      'Anime',
    ]);
    const selectedTypes = new Set(
      typeof req.query.types === 'string'
        ? req.query.types
            .split(',')
            .map((t) => t.trim())
            .filter((t) => ALLOWED_TITLE_TYPES.has(t))
        : []
    );
    const excludeDocumentary =
      selectedTypes.size > 0 &&
      !selectedTypes.has('Documentary') &&
      !rawGenres.includes('Documentary');
    const onlyDocumentary =
      selectedTypes.size === 1 && selectedTypes.has('Documentary');
    const onlyAnime =
      selectedTypes.size === 1 && selectedTypes.has('Anime');
    const onlyLimitedSeries =
      selectedTypes.size === 1 && selectedTypes.has('Limited Series');

    const matchesSelectedTypes = (
      item: ReturnType<typeof normalizeTmdbItem>
    ): boolean => {
      if (selectedTypes.size === 0) return true;
      if (rawGenres.includes('Documentary') && item.type === 'Documentary') {
        if (item.mediaType === 'movie' && selectedTypes.has('Movie')) return true;
        if (
          item.mediaType === 'tv' &&
          (selectedTypes.has('Series') || selectedTypes.has('Limited Series'))
        ) {
          return true;
        }
      }
      if (item.type === 'Series' && selectedTypes.has('Limited Series')) {
        return true;
      }
      return selectedTypes.has(item.type);
    };

    const buildWithGenres = (
      genreIds: number[]
    ): { withGenres?: string; postFilterAnyGenres: boolean } => {
      const forcedIds: number[] = [];
      if (onlyDocumentary) forcedIds.push(99);
      if (onlyAnime) forcedIds.push(16);

      if (forcedIds.length === 0) {
        return {
          withGenres: genreIds.length ? genreIds.join(genreSeparator) : undefined,
          postFilterAnyGenres: false,
        };
      }
      if (genreIds.length === 0) {
        return { withGenres: forcedIds.join(','), postFilterAnyGenres: false };
      }
      if (genreMatchAll || genreIds.length === 1) {
        return {
          withGenres: Array.from(new Set([...forcedIds, ...genreIds])).join(','),
          postFilterAnyGenres: false,
        };
      }
      return { withGenres: forcedIds.join(','), postFilterAnyGenres: true };
    };

    const actorIdStr =
      typeof req.query.actorId === 'string' && /^\d+$/.test(req.query.actorId)
        ? req.query.actorId
        : undefined;
    const directorIdStr =
      typeof req.query.directorId === 'string' &&
      /^\d+$/.test(req.query.directorId)
        ? req.query.directorId
        : undefined;

    const sortBy =
      req.query.sortBy === 'year' ||
      req.query.sortBy === 'rating' ||
      req.query.sortBy === 'title' ||
      req.query.sortBy === 'popularity'
        ? req.query.sortBy
        : 'popularity';
    const sortDir = req.query.sortDir === 'asc' ? 'asc' : 'desc';

    type RegionProviderBlock = {
      flatrate?: Array<{ provider_id: number }>;
      free?: Array<{ provider_id: number }>;
      ads?: Array<{ provider_id: number }>;
    };

    const getStreamProviderIds = (block?: RegionProviderBlock): number[] => {
      if (!block) return [];
      const ids = new Set<number>();
      for (const list of [block.flatrate, block.free, block.ads]) {
        for (const p of list || []) {
          if (typeof p.provider_id === 'number') ids.add(p.provider_id);
        }
      }
      return Array.from(ids);
    };

    try {
      // If user typed a title search query, use TMDB search & verify availability on selected services in user's region
      if (searchQ) {
        const searchData = (await fetchTmdb('/search/multi', {
          query: searchQ,
          include_adult: 'false',
          page,
        })) as {
          results?: TmdbRawItem[];
          total_results?: number;
          total_pages?: number;
        };

        const mediaResults = (searchData.results || []).filter(
          (r) =>
            (r.media_type === 'movie' || r.media_type === 'tv') &&
            (mediaTypeParam === 'all' || r.media_type === mediaTypeParam)
        );

        let candidates: TmdbRawItem[];
        if (exactSearch) {
          // Enforce exact title match (ignoring case, accents, punctuation & leading articles).
          // Only fall back to strict title-prefix matches when no exact title exists on TMDB.
          const exactMatches = mediaResults.filter(
            (r) =>
              isExactTitleMatch(r.title || r.name, searchQ) ||
              isExactTitleMatch(r.original_title || r.original_name, searchQ)
          );
          const prefixMatches =
            exactMatches.length === 0
              ? mediaResults.filter(
                  (r) =>
                    isTitlePrefixMatch(r.title || r.name, searchQ) ||
                    isTitlePrefixMatch(
                      r.original_title || r.original_name,
                      searchQ
                    )
                )
              : [];

          candidates = (exactMatches.length > 0 ? exactMatches : prefixMatches)
            .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
            .slice(0, 14);
        } else {
          // Broad search mode: return all TMDB multi-search matches available on selected services
          candidates = mediaResults.slice(0, 18);
        }

        const checked = await Promise.all(
          candidates.map(async (item) => {
            const mt = item.media_type === 'movie' ? 'movie' : 'tv';
            try {
              const provData = (await fetchTmdb(
                `/${mt}/${item.id}/watch/providers`
              )) as {
                results?: Record<string, RegionProviderBlock>;
              };
              const availableIds = getStreamProviderIds(
                provData.results?.[region]
              );
              if (availableIds.length === 0) return null;
              if (
                providerIdSet.size > 0 &&
                !availableIds.some((id) => providerIdSet.has(id))
              ) {
                return null;
              }
              return {
                ...normalizeTmdbItem(item, mt, region),
                providerIds: availableIds,
              };
            } catch {
              return null;
            }
          })
        );

        const items = checked.filter(
          (
            item
          ): item is ReturnType<typeof normalizeTmdbItem> & {
            providerIds: number[];
          } => item !== null && matchesSelectedTypes(item)
        );
        res.json({
          region,
          page,
          totalPages: Math.min(searchData.total_pages || 1, 20),
          totalResults: items.length,
          items,
        });
        return;
      }

      // Helper to fetch TMDB movie pages
      const fetchMovies = async (pagesToFetch: number[]) => {
        const movieGenres = rawGenres
          .map((g) => GENRE_NAME_TO_MOVIE_ID[g])
          .filter(Boolean);
        const { withGenres, postFilterAnyGenres } = buildWithGenres(movieGenres);
        const tmdbSort =
          sortBy === 'rating'
            ? `vote_average.${sortDir}`
            : sortBy === 'year'
              ? `primary_release_date.${sortDir}`
              : sortBy === 'title'
                ? `original_title.${sortDir}`
                : `popularity.${sortDir}`;

        const effectivePages =
          directorIdStr || actorIdStr ? pagesToFetch.slice(0, 2) : pagesToFetch;

        const [responses, directedIds] = await Promise.all([
          Promise.all(
            effectivePages.map((p) =>
              fetchTmdb('/discover/movie', {
                with_watch_providers: withWatchProviders,
                watch_region: region,
                with_watch_monetization_types: 'flatrate|free|ads',
                include_adult: 'false',
                page: p,
                sort_by: tmdbSort,
                'primary_release_date.gte': `${yearMin}-01-01`,
                'primary_release_date.lte': `${yearMax}-12-31`,
                with_original_language: langCode || (onlyAnime ? 'ja' : undefined),
                with_genres: withGenres,
                without_genres: excludeDocumentary ? '99' : undefined,
                with_cast: actorIdStr,
                with_crew: directorIdStr,
                'vote_average.gte': minRating > 0 ? minRating : undefined,
                'vote_count.gte':
                  sortBy === 'rating' || minRating > 0
                    ? yearMin >= 2025
                      ? 5
                      : 40
                    : undefined,
              })
            )
          ) as Promise<
            Array<{
              results?: TmdbRawItem[];
              total_results?: number;
              total_pages?: number;
            }>
          >,
          directorIdStr
            ? (fetchTmdb(`/person/${directorIdStr}/movie_credits`)
                .then((c) => {
                  const crew =
                    (c as { crew?: Array<{ id: number; job?: string }> })
                      .crew || [];
                  return new Set(
                    crew.filter((x) => x.job === 'Director').map((x) => x.id)
                  );
                })
                .catch(() => new Set<number>()) as Promise<Set<number>>)
            : Promise.resolve(null),
        ]);

        const seen = new Set<number>();
        const combined: ReturnType<typeof normalizeTmdbItem>[] = [];
        const filterToDirected = directedIds && directedIds.size > 0;
        for (const data of responses) {
          for (const r of data.results || []) {
            if (filterToDirected && !directedIds.has(r.id)) continue;
            if (!seen.has(r.id)) {
              seen.add(r.id);
              const normalized = normalizeTmdbItem(r, 'movie', region);
              if (!matchesSelectedTypes(normalized)) continue;
              if (
                postFilterAnyGenres &&
                !normalized.genres.some((g) => rawGenres.includes(g))
              ) {
                continue;
              }
              combined.push(normalized);
            }
          }
        }
        const first = responses[0] || {};
        return {
          items: combined,
          totalResults: filterToDirected
            ? combined.length
            : first.total_results || 0,
          totalPages: filterToDirected ? 1 : first.total_pages || 1,
        };
      };

      const fetchTv = async (pagesToFetch: number[]) => {
        if (actorIdStr || directorIdStr) {
          let candidateShows: TmdbRawItem[] = [];
          if (actorIdStr && directorIdStr) {
            const [actorCreds, dirCreds] = (await Promise.all([
              fetchTmdb(`/person/${actorIdStr}/tv_credits`),
              fetchTmdb(`/person/${directorIdStr}/tv_credits`),
            ])) as [
              { cast?: TmdbRawItem[] },
              { crew?: Array<TmdbRawItem & { job?: string; department?: string }> },
            ];
            const dirIds = new Set((dirCreds.crew || []).map((s) => s.id));
            candidateShows = (actorCreds.cast || []).filter((s) =>
              dirIds.has(s.id)
            );
          } else if (actorIdStr) {
            const credits = (await fetchTmdb(
              `/person/${actorIdStr}/tv_credits`
            )) as { cast?: TmdbRawItem[] };
            candidateShows = credits.cast || [];
          } else if (directorIdStr) {
            const credits = (await fetchTmdb(
              `/person/${directorIdStr}/tv_credits`
            )) as {
              crew?: Array<TmdbRawItem & { job?: string; department?: string }>;
            };
            const crew = credits.crew || [];
            const directing = crew.filter(
              (s) =>
                s.department === 'Directing' ||
                s.job === 'Director' ||
                s.job === 'Creator'
            );
            candidateShows = directing.length > 0 ? directing : crew;
          }

          const seenIds = new Set<number>();
          const topTv: TmdbRawItem[] = [];
          for (const show of candidateShows.sort(
            (a, b) => (b.popularity || 0) - (a.popularity || 0)
          )) {
            if (!seenIds.has(show.id)) {
              seenIds.add(show.id);
              topTv.push(show);
            }
            if (topTv.length >= 10) break;
          }

          const verifiedTv = await Promise.all(
            topTv.map(async (show) => {
              try {
                const prov = (await fetchTmdb(
                  `/tv/${show.id}/watch/providers`
                )) as {
                  results?: Record<string, RegionProviderBlock>;
                };
                const availableIds = getStreamProviderIds(
                  prov.results?.[region]
                );
                if (availableIds.length === 0) return null;
                if (
                  providerIdSet.size > 0 &&
                  !availableIds.some((id) => providerIdSet.has(id))
                ) {
                  return null;
                }
                return normalizeTmdbItem(show, 'tv', region);
              } catch {
                return null;
              }
            })
          );
          const list = verifiedTv.filter(
            (x): x is ReturnType<typeof normalizeTmdbItem> =>
              x !== null && matchesSelectedTypes(x)
          );
          return { items: list, totalResults: list.length, totalPages: 1 };
        }

        const tvGenres = rawGenres
          .map((g) => GENRE_NAME_TO_TV_ID[g])
          .filter(Boolean);
        const { withGenres, postFilterAnyGenres } = buildWithGenres(tvGenres);
        const tmdbSort =
          sortBy === 'rating'
            ? `vote_average.${sortDir}`
            : sortBy === 'year'
              ? `first_air_date.${sortDir}`
              : sortBy === 'title'
                ? `name.${sortDir}`
                : `popularity.${sortDir}`;

        const responses = (await Promise.all(
          pagesToFetch.map((p) =>
            fetchTmdb('/discover/tv', {
              with_watch_providers: withWatchProviders,
              watch_region: region,
              with_watch_monetization_types: 'flatrate|free|ads',
              include_adult: 'false',
              page: p,
              sort_by: tmdbSort,
              'first_air_date.gte': `${yearMin}-01-01`,
              'first_air_date.lte': `${yearMax}-12-31`,
              with_original_language: langCode || (onlyAnime ? 'ja' : undefined),
              with_genres: withGenres,
              without_genres: excludeDocumentary ? '99' : undefined,
              with_type: onlyLimitedSeries ? '2' : undefined,
              'vote_average.gte': minRating > 0 ? minRating : undefined,
              'vote_count.gte':
                sortBy === 'rating' || minRating > 0
                  ? yearMin >= 2025
                    ? 3
                    : 25
                  : undefined,
            })
          )
        )) as Array<{
          results?: TmdbRawItem[];
          total_results?: number;
          total_pages?: number;
        }>;

        const seen = new Set<number>();
        const combined: ReturnType<typeof normalizeTmdbItem>[] = [];
        for (const data of responses) {
          for (const r of data.results || []) {
            if (!seen.has(r.id)) {
              seen.add(r.id);
              const normalized = normalizeTmdbItem(r, 'tv', region);
              if (onlyLimitedSeries && normalized.type === 'Series') {
                normalized.type = 'Limited Series';
              }
              if (!matchesSelectedTypes(normalized)) continue;
              if (
                postFilterAnyGenres &&
                !normalized.genres.some((g) => rawGenres.includes(g))
              ) {
                continue;
              }
              combined.push(normalized);
            }
          }
        }
        const first = responses[0] || {};
        return {
          items: combined,
          totalResults: first.total_results || 0,
          totalPages: first.total_pages || 1,
        };
      };

      let items: ReturnType<typeof normalizeTmdbItem>[] = [];
      let totalResults = 0;
      let totalPages = 1;

      if (mediaTypeParam === 'movie') {
        const p1 = (page - 1) * 4 + 1;
        const m = await fetchMovies([p1, p1 + 1, p1 + 2, p1 + 3]);
        items = m.items;
        totalResults = m.totalResults;
        totalPages = Math.max(1, Math.ceil(m.totalPages / 4));
      } else if (mediaTypeParam === 'tv') {
        const p1 = (page - 1) * 4 + 1;
        const t = await fetchTv([p1, p1 + 1, p1 + 2, p1 + 3]);
        items = t.items;
        totalResults = t.totalResults;
        totalPages = Math.max(1, Math.ceil(t.totalPages / 4));
      } else {
        const p1 = (page - 1) * 2 + 1;
        const [m, t] = await Promise.all([
          fetchMovies([p1, p1 + 1]),
          fetchTv([p1, p1 + 1]),
        ]);
        items = [...m.items, ...t.items];
        totalResults = m.totalResults + t.totalResults;
        totalPages = Math.max(1, Math.ceil(Math.max(m.totalPages, t.totalPages) / 2));
      }

      // Apply unified sort across merged results
      const dir = sortDir === 'asc' ? 1 : -1;
      items.sort((a, b) => {
        if (sortBy === 'rating') return (a.rating - b.rating) * dir;
        if (sortBy === 'year') return (a.year - b.year) * dir;
        if (sortBy === 'title') return a.title.localeCompare(b.title) * dir;
        return (a.popularity - b.popularity) * dir;
      });

      res.json({
        region,
        page,
        totalPages: Math.min(totalPages, 50),
        totalResults,
        items,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TMDB_ERROR';
      res.status(502).json({ error: msg });
    }
  });

  // 3b. When a searched title isn't in the active streaming catalog, suggest available alternatives
  // grouped by similar titles, lead actors/actresses, director/creator, and genres
  app.get('/api/tmdb/alternatives', async (req: Request, res: Response) => {
    if (!getTmdbKey()) {
      res.status(503).json({ error: 'TMDB_API_KEY not configured on server' });
      return;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const directTmdbId =
      typeof req.query.tmdbId === 'string' && /^\d+$/.test(req.query.tmdbId)
        ? Number(req.query.tmdbId)
        : null;
    const region = validateRegion(req.query.region);
    const mediaTypeParam =
      req.query.mediaType === 'movie' || req.query.mediaType === 'tv'
        ? req.query.mediaType
        : 'all';

    if (!directTmdbId && q.length < 2) {
      res.json({
        matchedTitle: null,
        groups: { similar: [], byActor: [], byDirector: [], byGenre: [] },
      });
      return;
    }

    const rawProviderIds =
      typeof req.query.providers === 'string'
        ? req.query.providers
            .split(',')
            .map((p) => p.trim())
            .filter((p) => /^\d+$/.test(p))
            .map(Number)
            .slice(0, 15)
        : [];
    const providerIdSet = new Set(rawProviderIds);
    const withWatchProviders =
      rawProviderIds.length > 0 ? rawProviderIds.join('|') : undefined;

    type ProvEntry = {
      provider_id: number;
      provider_name: string;
      logo_path?: string | null;
      display_priority?: number;
    };
    type RegionProvBlock = {
      link?: string;
      flatrate?: ProvEntry[];
      free?: ProvEntry[];
      ads?: ProvEntry[];
    };

    const extractStreamProviders = (block?: RegionProvBlock) => {
      const map = new Map<
        number,
        {
          id: number;
          name: string;
          logoUrl?: string;
          priority: number;
          type: 'flatrate' | 'free' | 'ads';
        }
      >();
      const add = (
        list: ProvEntry[] | undefined,
        type: 'flatrate' | 'free' | 'ads'
      ) => {
        for (const p of list || []) {
          if (!map.has(p.provider_id)) {
            map.set(p.provider_id, {
              id: p.provider_id,
              name: p.provider_name,
              logoUrl: safePosterUrl(p.logo_path, TMDB_LOGO_BASE),
              priority: p.display_priority ?? 99,
              type,
            });
          }
        }
      };
      add(block?.flatrate, 'flatrate');
      add(block?.free, 'free');
      add(block?.ads, 'ads');
      return Array.from(map.values()).sort((a, b) => a.priority - b.priority);
    };

    const matchesSelectedProviders = (availableIds: number[]): boolean => {
      if (availableIds.length === 0) return false;
      if (providerIdSet.size === 0) return true;
      return availableIds.some((id) => providerIdSet.has(id));
    };

    try {
      let targetId: number | null = directTmdbId;
      let mt: 'movie' | 'tv' = mediaTypeParam === 'tv' ? 'tv' : 'movie';

      if (!targetId || mediaTypeParam === 'all') {
        const searchData = (await fetchTmdb('/search/multi', {
          query: q,
          include_adult: 'false',
          page: 1,
        })) as { results?: TmdbRawItem[] };

        const mediaCandidates = (searchData.results || []).filter(
          (r) =>
            (r.media_type === 'movie' || r.media_type === 'tv') &&
            (mediaTypeParam === 'all' || r.media_type === mediaTypeParam)
        );

        const rankMatch = (r: TmdbRawItem): number => {
          const t = r.title || r.name;
          const ot = r.original_title || r.original_name;
          if (isExactTitleMatch(t, q) || isExactTitleMatch(ot, q)) return 3;
          if (isTitlePrefixMatch(t, q) || isTitlePrefixMatch(ot, q)) return 2;
          return 1;
        };

        const candidate = [...mediaCandidates].sort((a, b) => {
          const rankDiff = rankMatch(b) - rankMatch(a);
          if (rankDiff !== 0) return rankDiff;
          return (b.popularity || 0) - (a.popularity || 0);
        })[0];

        if (!candidate) {
          res.json({
            matchedTitle: null,
            groups: { similar: [], byActor: [], byDirector: [], byGenre: [] },
          });
          return;
        }
        targetId = candidate.id;
        mt = candidate.media_type === 'tv' ? 'tv' : 'movie';
      }

      const detail = (await fetchTmdb(`/${mt}/${targetId}`, {
        append_to_response: 'credits,recommendations,similar,watch/providers',
      })) as {
        id: number;
        title?: string;
        name?: string;
        release_date?: string;
        first_air_date?: string;
        overview?: string;
        poster_path?: string | null;
        vote_average?: number;
        genres?: Array<{ id: number; name: string }>;
        credits?: {
          cast?: Array<{ id: number; name: string }>;
          crew?: Array<{ id: number; name: string; job?: string }>;
        };
        created_by?: Array<{ id: number; name: string }>;
        recommendations?: { results?: TmdbRawItem[] };
        similar?: { results?: TmdbRawItem[] };
        'watch/providers'?: {
          results?: Record<string, RegionProvBlock>;
        };
      };

      const sourceTitle =
        (mt === 'movie' ? detail.title : detail.name) || 'Untitled';
      const sourceDate =
        (mt === 'movie' ? detail.release_date : detail.first_air_date) || '';
      const sourceYear = Number(sourceDate.slice(0, 4)) || 2024;
      const topCast = (detail.credits?.cast || []).slice(0, 4).map((c) => ({
        id: c.id,
        name: c.name,
      }));
      const directorObj =
        mt === 'movie'
          ? (detail.credits?.crew || []).find((c) => c.job === 'Director')
          : detail.created_by?.[0];
      const director = directorObj
        ? { id: directorObj.id, name: directorObj.name }
        : null;
      const genres = (detail.genres || []).slice(0, 4);
      const regionProvs = extractStreamProviders(
        detail['watch/providers']?.results?.[region]
      );

      const excludeId = detail.id;

      // 1. Similar & Recommended titles that ARE available on the user's selected services
      const fetchSimilarAvailable = async () => {
        const rawPool = [
          ...(detail.recommendations?.results || []),
          ...(detail.similar?.results || []),
        ];
        const uniquePool: TmdbRawItem[] = [];
        const seen = new Set<number>([excludeId]);
        for (const r of rawPool) {
          if (!seen.has(r.id)) {
            seen.add(r.id);
            uniquePool.push(r);
          }
          if (uniquePool.length >= 10) break;
        }
        const checked = await Promise.all(
          uniquePool.map(async (item) => {
            try {
              const prov = (await fetchTmdb(
                `/${mt}/${item.id}/watch/providers`
              )) as { results?: Record<string, RegionProvBlock> };
              const avail = extractStreamProviders(prov.results?.[region]);
              if (!matchesSelectedProviders(avail.map((p) => p.id))) {
                return null;
              }
              return normalizeTmdbItem(item, mt, region);
            } catch {
              return null;
            }
          })
        );
        return checked.filter(
          (x): x is ReturnType<typeof normalizeTmdbItem> => Boolean(x)
        );
      };

      // 2. Titles featuring the same lead actors / actresses
      const fetchByActor = async () => {
        if (topCast.length === 0) return [];
        const movieData = (await fetchTmdb('/discover/movie', {
          with_watch_providers: withWatchProviders,
          watch_region: region,
          with_watch_monetization_types: 'flatrate|free|ads',
          with_cast: topCast
            .slice(0, 3)
            .map((a) => a.id)
            .join('|'),
          include_adult: 'false',
          sort_by: 'popularity.desc',
          page: 1,
        })) as { results?: TmdbRawItem[] };

        const items = (movieData.results || [])
          .filter((r) => !(mt === 'movie' && r.id === excludeId))
          .slice(0, 16)
          .map((r) => normalizeTmdbItem(r, 'movie', region));

        // If searching a TV show, also check lead actor's TV credits
        if (mt === 'tv' && topCast[0]) {
          try {
            const tvCreds = (await fetchTmdb(
              `/person/${topCast[0].id}/tv_credits`
            )) as { cast?: TmdbRawItem[] };
            const topTv = (tvCreds.cast || [])
              .filter((s) => s.id !== excludeId)
              .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
              .slice(0, 8);
            const verified = await Promise.all(
              topTv.map(async (show) => {
                try {
                  const prov = (await fetchTmdb(
                    `/tv/${show.id}/watch/providers`
                  )) as { results?: Record<string, RegionProvBlock> };
                  const avail = extractStreamProviders(prov.results?.[region]);
                  if (!matchesSelectedProviders(avail.map((p) => p.id))) {
                    return null;
                  }
                  return normalizeTmdbItem(show, 'tv', region);
                } catch {
                  return null;
                }
              })
            );
            const tvList = verified.filter(
              (x): x is ReturnType<typeof normalizeTmdbItem> => Boolean(x)
            );
            return [...tvList, ...items].slice(0, 16);
          } catch {
            return items;
          }
        }
        return items;
      };

      // 3. Titles by the same Director / Creator
      const fetchByDirector = async () => {
        if (!director) return [];
        if (mt === 'movie') {
          const data = (await fetchTmdb('/discover/movie', {
            with_watch_providers: withWatchProviders,
            watch_region: region,
            with_watch_monetization_types: 'flatrate|free|ads',
            with_crew: String(director.id),
            include_adult: 'false',
            sort_by: 'popularity.desc',
            page: 1,
          })) as { results?: TmdbRawItem[] };
          return (data.results || [])
            .filter((r) => r.id !== excludeId)
            .slice(0, 14)
            .map((r) => normalizeTmdbItem(r, 'movie', region));
        }

        try {
          const tvCreds = (await fetchTmdb(
            `/person/${director.id}/tv_credits`
          )) as { crew?: TmdbRawItem[] };
          const seen = new Set<number>([excludeId]);
          const uniqueShows: TmdbRawItem[] = [];
          for (const s of (tvCreds.crew || []).sort(
            (a, b) => (b.popularity || 0) - (a.popularity || 0)
          )) {
            if (!seen.has(s.id)) {
              seen.add(s.id);
              uniqueShows.push(s);
            }
            if (uniqueShows.length >= 8) break;
          }
          const verified = await Promise.all(
            uniqueShows.map(async (show) => {
              try {
                const prov = (await fetchTmdb(
                  `/tv/${show.id}/watch/providers`
                )) as { results?: Record<string, RegionProvBlock> };
                const avail = extractStreamProviders(prov.results?.[region]);
                if (!matchesSelectedProviders(avail.map((p) => p.id))) {
                  return null;
                }
                return normalizeTmdbItem(show, 'tv', region);
              } catch {
                return null;
              }
            })
          );
          return verified.filter(
            (x): x is ReturnType<typeof normalizeTmdbItem> => Boolean(x)
          );
        } catch {
          return [];
        }
      };

      // 4. Top-rated & popular titles sharing the exact same Genres
      const fetchByGenre = async () => {
        if (genres.length === 0) return [];
        const strictIds = genres
          .slice(0, 2)
          .map((g) => g.id)
          .join(',');
        const data = (await fetchTmdb(`/discover/${mt}`, {
          with_watch_providers: withWatchProviders,
          watch_region: region,
          with_watch_monetization_types: 'flatrate|free|ads',
          with_genres: strictIds,
          include_adult: 'false',
          sort_by: 'popularity.desc',
          page: 1,
        })) as { results?: TmdbRawItem[] };

        let results = (data.results || []).filter((r) => r.id !== excludeId);
        if (results.length < 6 && genres.length > 1) {
          const relaxed = (await fetchTmdb(`/discover/${mt}`, {
            with_watch_providers: withWatchProviders,
            watch_region: region,
            with_watch_monetization_types: 'flatrate|free|ads',
            with_genres: genres
              .slice(0, 3)
              .map((g) => g.id)
              .join('|'),
            include_adult: 'false',
            sort_by: 'popularity.desc',
            page: 1,
          })) as { results?: TmdbRawItem[] };
          const seen = new Set(results.map((r) => r.id));
          for (const r of relaxed.results || []) {
            if (r.id !== excludeId && !seen.has(r.id)) {
              seen.add(r.id);
              results.push(r);
            }
          }
        }
        return results
          .slice(0, 18)
          .map((r) => normalizeTmdbItem(r, mt, region));
      };

      const [similar, byActor, byDirector, byGenre] = await Promise.all([
        fetchSimilarAvailable(),
        fetchByActor(),
        fetchByDirector(),
        fetchByGenre(),
      ]);

      res.json({
        matchedTitle: {
          tmdbId: detail.id,
          mediaType: mt,
          title: sourceTitle,
          year: sourceYear,
          posterImage: safePosterUrl(detail.poster_path),
          rating: Number((detail.vote_average || 0).toFixed(1)),
          overview: detail.overview || '',
          director,
          cast: topCast,
          genres: genres.map((g) => g.name),
          availableOnOtherProviders: regionProvs,
        },
        groups: {
          similar,
          byActor,
          byDirector,
          byGenre,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TMDB_ALTERNATIVES_ERROR';
      res.status(502).json({ error: msg });
    }
  });

  // 4. Full title details + credits + IMDb ID + optional live OMDb IMDb rating
  app.get(
    '/api/tmdb/details/:mediaType/:id',
    async (req: Request, res: Response) => {
      if (!getTmdbKey()) {
        res.status(503).json({ error: 'TMDB_API_KEY not configured on server' });
        return;
      }

      const mediaType =
        req.params.mediaType === 'movie' || req.params.mediaType === 'tv'
          ? req.params.mediaType
          : null;
      const id = /^\d+$/.test(req.params.id) ? req.params.id : null;
      const region = validateRegion(req.query.region);

      if (!mediaType || !id) {
        res.status(400).json({ error: 'Invalid mediaType or id' });
        return;
      }

      try {
        const detail = (await fetchTmdb(`/${mediaType}/${id}`, {
          append_to_response: 'credits,external_ids,watch/providers',
        })) as {
          id: number;
          runtime?: number;
          number_of_seasons?: number;
          number_of_episodes?: number;
          spoken_languages?: Array<{ english_name?: string }>;
          production_countries?: Array<{ name?: string }>;
          credits?: {
            cast?: Array<{ id: number; name: string; character?: string }>;
            crew?: Array<{ id?: number; name: string; job?: string }>;
          };
          created_by?: Array<{ id?: number; name: string }>;
          external_ids?: { imdb_id?: string };
          'watch/providers'?: {
            results?: Record<
              string,
              {
                link?: string;
                flatrate?: Array<{
                  provider_id: number;
                  provider_name: string;
                  logo_path?: string | null;
                  display_priority?: number;
                }>;
                free?: Array<{
                  provider_id: number;
                  provider_name: string;
                  logo_path?: string | null;
                  display_priority?: number;
                }>;
                ads?: Array<{
                  provider_id: number;
                  provider_name: string;
                  logo_path?: string | null;
                  display_priority?: number;
                }>;
              }
            >;
          };
        };

        const imdbId = detail.external_ids?.imdb_id || '';
        const cast = (detail.credits?.cast || []).slice(0, 12).map((c) => ({
          id: c.id,
          name: c.name,
          character: c.character || '',
        }));

        let director = '';
        let directorId: number | undefined;
        if (mediaType === 'movie') {
          const dirObj = (detail.credits?.crew || []).find(
            (c) => c.job === 'Director'
          );
          director = dirObj?.name || '';
          directorId = dirObj?.id;
        } else {
          director = detail.created_by?.[0]?.name || '';
          directorId = detail.created_by?.[0]?.id;
        }

        const providerResults = detail['watch/providers']?.results || {};
        const availableNetflixCountries = Object.entries(providerResults)
          .filter(([, val]) =>
            (val.flatrate || []).some((p) => p.provider_id === NETFLIX_PROVIDER_ID)
          )
          .map(([code]) => code);

        // Extract all streaming services (subscription, free, ads) carrying this title in user's region
        const regionBlock = providerResults[region];
        const regionProviderMap = new Map<
          number,
          {
            id: number;
            name: string;
            logoUrl?: string;
            priority: number;
            type: 'flatrate' | 'free' | 'ads';
          }
        >();
        const addProviders = (
          list:
            | Array<{
                provider_id: number;
                provider_name: string;
                logo_path?: string | null;
                display_priority?: number;
              }>
            | undefined,
          type: 'flatrate' | 'free' | 'ads'
        ) => {
          for (const p of list || []) {
            if (!regionProviderMap.has(p.provider_id)) {
              regionProviderMap.set(p.provider_id, {
                id: p.provider_id,
                name: p.provider_name,
                logoUrl: safePosterUrl(p.logo_path, TMDB_LOGO_BASE),
                priority: p.display_priority ?? 99,
                type,
              });
            }
          }
        };
        addProviders(regionBlock?.flatrate, 'flatrate');
        addProviders(regionBlock?.free, 'free');
        addProviders(regionBlock?.ads, 'ads');
        const regionProviders = Array.from(regionProviderMap.values()).sort(
          (a, b) => a.priority - b.priority
        );

        // Optional live IMDb rating & exact IMDb genres via OMDb if OMDB_API_KEY is configured
        let imdbRating: number | null = null;
        let imdbVotes: string | null = null;
        let imdbGenres: string[] = [];
        const omdbKey = getOmdbKey();
        if (omdbKey && imdbId && /^tt\d+$/.test(imdbId)) {
          try {
            const omdbCacheKey = `omdb:${imdbId}`;
            let omdbData = getCached<{
              imdbRating?: string;
              imdbVotes?: string;
              Genre?: string;
            }>(omdbCacheKey);
            if (!omdbData) {
              const omdbUrl = new URL('https://www.omdbapi.com/');
              omdbUrl.searchParams.set('i', imdbId);
              omdbUrl.searchParams.set('apikey', omdbKey);
              const omdbResp = await fetch(omdbUrl.toString());
              if (omdbResp.ok) {
                omdbData = (await omdbResp.json()) as {
                  imdbRating?: string;
                  imdbVotes?: string;
                  Genre?: string;
                };
                setCached(omdbCacheKey, omdbData);
              }
            }
            if (omdbData?.imdbRating && omdbData.imdbRating !== 'N/A') {
              const parsed = Number(omdbData.imdbRating);
              if (Number.isFinite(parsed)) imdbRating = parsed;
            }
            if (omdbData?.imdbVotes && omdbData.imdbVotes !== 'N/A') {
              imdbVotes = omdbData.imdbVotes;
            }
            if (omdbData?.Genre && omdbData.Genre !== 'N/A') {
              imdbGenres = omdbData.Genre.split(',')
                .map((g) => g.trim())
                .filter((g) => g.length > 0 && g.length <= 40)
                .slice(0, 10);
            }
          } catch {
            // graceful fallback to TMDB rating & genres
          }
        }

        res.json({
          id: detail.id,
          imdbId,
          imdbRating,
          imdbVotes,
          imdbGenres,
          runtimeMinutes: detail.runtime || undefined,
          seasons: detail.number_of_seasons || undefined,
          episodes: detail.number_of_episodes || undefined,
          director,
          directorId,
          cast,
          spokenLanguages: (detail.spoken_languages || [])
            .map((l) => l.english_name)
            .filter(Boolean),
          country: detail.production_countries?.[0]?.name || region,
          availableNetflixCountries,
          regionProviders,
          watchLink: safeHttpsUrl(regionBlock?.link),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'TMDB_DETAIL_ERROR';
        res.status(502).json({ error: msg });
      }
    }
  );

  // Vite dev middleware or production static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FlixIndex server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
