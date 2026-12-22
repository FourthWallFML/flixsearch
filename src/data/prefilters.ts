import { FilterState, SortDirection, SortField } from '../types/catalog';

export interface QuickPrefilter {
  id: string;
  label: string;
  description: string;
  filters: Partial<FilterState>;
  sortField: SortField;
  sortDirection: SortDirection;
}

export const QUICK_PREFILTERS: QuickPrefilter[] = [
  {
    id: '90s-action-movies',
    label: '90s Action Movies',
    description: 'High-octane 1990–1999 action films',
    filters: {
      types: ['Movie'],
      genres: ['Action'],
      yearMin: 1990,
      yearMax: 1999,
      minRating: 6.5,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: '80s-scifi-classics',
    label: '80s Sci-Fi Classics',
    description: 'Iconic 1980–1989 science fiction movies',
    filters: {
      types: ['Movie'],
      genres: ['Sci-Fi'],
      yearMin: 1980,
      yearMax: 1989,
      minRating: 6.5,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: '2000s-romcoms',
    label: '2000s Rom-Coms',
    description: 'Romantic comedies from 2000–2009',
    filters: {
      types: ['Movie'],
      genres: ['Romance', 'Comedy'],
      genreMatchMode: 'all',
      yearMin: 2000,
      yearMax: 2009,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'top-thrillers',
    label: 'Top Thrillers 7.5+',
    description: 'Critically acclaimed suspense movies',
    filters: {
      types: ['Movie'],
      genres: ['Thriller'],
      minRating: 7.5,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'new-2025-2026-movies',
    label: 'New 2025–26 Movies',
    description: 'Latest movie releases streaming now',
    filters: {
      types: ['Movie'],
      yearMin: 2025,
      yearMax: 2026,
    },
    sortField: 'year',
    sortDirection: 'desc',
  },
  {
    id: 'bingeable-limited-series',
    label: 'Limited Series 7.0+',
    description: 'Self-contained miniseries to finish in a weekend',
    filters: {
      types: ['Limited Series'],
      minRating: 7.0,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'korean-thrillers',
    label: 'Korean Thrillers',
    description: 'Top-rated Korean thrillers & crime dramas',
    filters: {
      languages: ['Korean'],
      genres: ['Thriller', 'Crime'],
      genreMatchMode: 'any',
      minRating: 7.0,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: '90s-crime-noir',
    label: '90s Crime Movies',
    description: 'Essential 1990s crime & heist films',
    filters: {
      types: ['Movie'],
      genres: ['Crime'],
      yearMin: 1990,
      yearMax: 1999,
      minRating: 7.2,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'mind-bending-scifi',
    label: 'Mind-Bending Sci-Fi',
    description: 'High-concept sci-fi & mystery films rated 7.2+',
    filters: {
      types: ['Movie'],
      genres: ['Sci-Fi', 'Mystery'],
      genreMatchMode: 'any',
      minRating: 7.2,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'feel-good-comedies',
    label: 'Top Comedies 7.0+',
    description: 'Well-reviewed comedy movies for an easy watch',
    filters: {
      types: ['Movie'],
      genres: ['Comedy'],
      minRating: 7.0,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'horror-night',
    label: 'Horror Movie Night',
    description: 'Scariest well-rated horror movies',
    filters: {
      types: ['Movie'],
      genres: ['Horror'],
      minRating: 6.5,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'documentaries',
    label: 'Top Documentaries',
    description: 'Highest-rated documentary films & series',
    filters: {
      types: ['Documentary'],
      minRating: 7.2,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'acclaimed-anime',
    label: 'Acclaimed Anime 7.5+',
    description: 'Top Japanese anime movies & series',
    filters: {
      types: ['Anime'],
      minRating: 7.5,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'family-movie-night',
    label: 'Family Movie Night',
    description: 'Crowd-pleasing family films rated 6.8+',
    filters: {
      types: ['Movie'],
      genres: ['Family'],
      minRating: 6.8,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: 'french-cinema',
    label: 'French Cinema 7.0+',
    description: 'Top-rated French-language films',
    filters: {
      types: ['Movie'],
      languages: ['French'],
      minRating: 7.0,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
  {
    id: '70s-80s-classics',
    label: '70s & 80s Classics',
    description: 'Timeless movies from 1970–1989 rated 7.5+',
    filters: {
      types: ['Movie'],
      yearMin: 1970,
      yearMax: 1989,
      minRating: 7.5,
    },
    sortField: 'rating',
    sortDirection: 'desc',
  },
];
