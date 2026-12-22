export type TitleType =
  | 'Movie'
  | 'Series'
  | 'Limited Series'
  | 'Documentary'
  | 'Anime';

export type MaturityRating = 'PG' | 'PG-13' | 'R' | 'TV-PG' | 'TV-14' | 'TV-MA';

export type MaturityLimit = 'all' | 'teen' | 'family';

export type CountryCode =
  | 'BE'
  | 'NL'
  | 'US'
  | 'GB'
  | 'DE'
  | 'FR'
  | 'CA'
  | 'ES'
  | 'IT'
  | 'JP'
  | 'KR'
  | 'BR'
  | 'IN'
  | 'AU'
  | 'SE'
  | 'PL'
  | 'TR';

export interface CountryOption {
  code: CountryCode;
  name: string;
  defaultSubtitle: string;
  defaultAudio: string;
}

export interface AccountOverlaySettings {
  profileName: string;
  country: CountryCode;
  onlyAvailableInCountry: boolean;
  subtitleLanguage: string; // 'Any' or specific language
  requireSubtitles: boolean;
  preferredAudio: string; // 'Original' or specific language
  requirePreferredAudio: boolean;
  maturityLimit: MaturityLimit;
  includeSDH: boolean;
}

export type PosterMotif =
  | 'aperture'
  | 'horizon'
  | 'monolith'
  | 'lattice'
  | 'eclipse'
  | 'prism';

export interface PosterArtStyle {
  bgFrom: string;
  bgTo: string;
  accent: string;
  motif: PosterMotif;
  editionNumber: string;
}

export interface StreamingProvider {
  id: number;
  name: string;
  logoUrl?: string;
  priority: number;
  type?: 'flatrate' | 'free' | 'ads';
}

export interface CatalogTitle {
  id: string;
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  source?: 'curated' | 'tmdb';
  popularity?: number;
  providerIds?: number[];
  netflixId: string;
  title: string;
  originalTitle?: string;
  type: TitleType;
  year: number;
  endYear?: number;
  language: string;
  country: string;
  availableCountries: CountryCode[];
  audioLanguages: string[];
  subtitles: string[];
  hasSDH: boolean;
  genres: string[];
  cast: string[];
  director: string;
  rating: number;
  imdbId: string;
  imdbVotes: string;
  maturity: MaturityRating;
  runtimeMinutes?: number;
  seasons?: number;
  episodes?: number;
  netflixOriginal: boolean;
  awards?: string;
  synopsis: string;
  posterImage?: string;
  artStyle: PosterArtStyle;
}

export interface TmdbPersonResult {
  id: number;
  name: string;
  department: string;
  profileImage?: string;
  knownFor: string[];
}

export interface TmdbStatusResponse {
  configured: boolean;
  omdbConfigured: boolean;
}

export interface TmdbProvidersResponse {
  region: string;
  providers: StreamingProvider[];
}

export interface TmdbDiscoverResponse {
  region: string;
  page: number;
  totalPages: number;
  totalResults: number;
  items: CatalogTitle[];
}

export interface TmdbDetailResponse {
  id: number;
  imdbId: string;
  imdbRating: number | null;
  imdbVotes: string | null;
  imdbGenres?: string[];
  runtimeMinutes?: number;
  seasons?: number;
  episodes?: number;
  director: string;
  directorId?: number;
  cast: Array<{ id: number; name: string; character: string }>;
  spokenLanguages: string[];
  country: string;
  availableNetflixCountries: string[];
  regionProviders: StreamingProvider[];
  watchLink: string;
}

export interface MatchedUnavailableTitle {
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  title: string;
  year: number;
  posterImage?: string;
  rating: number;
  overview: string;
  director: { id?: number; name: string } | null;
  cast: Array<{ id?: number; name: string }>;
  genres: string[];
  availableOnOtherProviders: StreamingProvider[];
}

export interface TmdbAlternativesResponse {
  matchedTitle: MatchedUnavailableTitle | null;
  groups: {
    similar: CatalogTitle[];
    byActor: CatalogTitle[];
    byDirector: CatalogTitle[];
    byGenre: CatalogTitle[];
  };
}

export type SortField =
  | 'rating'
  | 'year'
  | 'title'
  | 'language'
  | 'duration';

export type SortDirection = 'asc' | 'desc';

export type DurationBucket =
  | 'all'
  | 'short_movie'
  | 'standard_movie'
  | 'epic_movie'
  | 'miniseries'
  | 'multiseason';

export interface FilterState {
  search: string;
  exactSearch: boolean;
  types: TitleType[];
  yearMin: number;
  yearMax: number;
  languages: string[];
  includeDubsAndSubs: boolean;
  genres: string[];
  genreMatchMode: 'any' | 'all';
  actors: string[];
  actorMatchMode: 'any' | 'all';
  director: string;
  minRating: number;
  maturityRatings: MaturityRating[];
  originalsOnly: boolean;
  awardsOnly: boolean;
  durationBucket: DurationBucket;
}

export interface FilterPreset {
  id: string;
  name: string;
  filters: FilterState;
  sortField: SortField;
  sortDirection: SortDirection;
  createdAt: number;
}

export interface NetflixGenreCode {
  code: string;
  name: string;
  category: string;
  description: string;
  matchingFilter: Partial<FilterState>;
}

export type ActiveNavSection = 'catalog' | 'actors' | 'codes' | 'watchlist';
export type ViewMode = 'grid' | 'table';
