import {
  CatalogTitle,
  TmdbAlternativesResponse,
} from '../types/catalog';
import { isExactTitleMatch, isTitlePrefixMatch } from './filterCatalog';

// Lightweight seed directory for well-known titles not in the 48-title starter list
// so offline/starter search can still suggest similar titles by actor, director & genre.
interface ExternalReferenceTitle {
  title: string;
  year: number;
  director: string;
  cast: string[];
  genres: string[];
  rating: number;
  overview: string;
}

const REFERENCE_TITLES: ExternalReferenceTitle[] = [
  {
    title: 'Oppenheimer',
    year: 2023,
    director: 'Christopher Nolan',
    cast: ['Cillian Murphy', 'Emily Blunt', 'Matt Damon', 'Robert Downey Jr.'],
    genres: ['Drama', 'Historical', 'Thriller'],
    rating: 8.3,
    overview:
      'The story of J. Robert Oppenheimer and his role in the development of the atomic bomb.',
  },
  {
    title: 'Dune: Part Two',
    year: 2024,
    director: 'Denis Villeneuve',
    cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson', 'Javier Bardem'],
    genres: ['Sci-Fi', 'Action', 'Drama'],
    rating: 8.5,
    overview:
      'Paul Atreides unites with the Fremen while on a path of revenge against the conspirators who destroyed his family.',
  },
  {
    title: 'Inception',
    year: 2010,
    director: 'Christopher Nolan',
    cast: ['Leonardo DiCaprio', 'Cillian Murphy', 'Tom Hardy', 'Elliot Page'],
    genres: ['Sci-Fi', 'Thriller', 'Action'],
    rating: 8.8,
    overview:
      'A thief who steals corporate secrets through dream-sharing technology is tasked with planting an idea.',
  },
  {
    title: 'The Bear',
    year: 2022,
    director: 'Christopher Storer',
    cast: ['Jeremy Allen White', 'Ayo Edebiri', 'Ebon Moss-Bachrach'],
    genres: ['Drama', 'Comedy'],
    rating: 8.6,
    overview:
      'A young chef from the fine dining world returns to Chicago to run his family sandwich shop.',
  },
  {
    title: 'Severance',
    year: 2022,
    director: 'Ben Stiller',
    cast: ['Adam Scott', 'Britt Lower', 'Zach Cherry', 'John Turturro'],
    genres: ['Sci-Fi', 'Thriller', 'Mystery', 'Drama'],
    rating: 8.7,
    overview:
      'Mark leads a team of office workers whose memories have been surgically divided between work and personal lives.',
  },
  {
    title: 'Parasite',
    year: 2019,
    director: 'Bong Joon-ho',
    cast: ['Song Kang-ho', 'Lee Sun-kyun', 'Cho Yeo-jeong', 'Choi Woo-shik'],
    genres: ['Thriller', 'Drama', 'Comedy'],
    rating: 8.5,
    overview:
      'Greed and class discrimination threaten the newly formed symbiotic relationship between the wealthy Park family and the destitute Kim clan.',
  },
  {
    title: 'About Time',
    year: 2013,
    director: 'Richard Curtis',
    cast: ['Domhnall Gleeson', 'Rachel McAdams', 'Bill Nighy', 'Tom Hollander'],
    genres: ['Romance', 'Drama', 'Comedy'],
    rating: 7.8,
    overview:
      'At the age of 21, Tim discovers he can travel in time and change what happens and has happened in his own life.',
  },
];

export function findCuratedAlternatives(
  query: string,
  allCatalog: CatalogTitle[],
  availableCatalog: CatalogTitle[]
): TmdbAlternativesResponse {
  const q = query.trim().toLowerCase();
  if (q.length < 2) {
    return {
      matchedTitle: null,
      groups: { similar: [], byActor: [], byDirector: [], byGenre: [] },
    };
  }

  // Prefer exact title match first, then strict start-of-title prefix match
  const catalogMatch =
    allCatalog.find(
      (t) =>
        isExactTitleMatch(t.title, query) ||
        isExactTitleMatch(t.originalTitle, query)
    ) ||
    allCatalog.find(
      (t) =>
        isTitlePrefixMatch(t.title, query) ||
        isTitlePrefixMatch(t.originalTitle, query)
    );
  const refMatch = !catalogMatch
    ? REFERENCE_TITLES.find((r) => isExactTitleMatch(r.title, query)) ||
      REFERENCE_TITLES.find((r) => isTitlePrefixMatch(r.title, query))
    : undefined;

  if (!catalogMatch && !refMatch) {
    // Keyword fallback: match any genre or cast or director fragment directly
    const byActor = availableCatalog.filter((t) =>
      t.cast.some((a) => a.toLowerCase().includes(q))
    );
    const byDirector = availableCatalog.filter((t) =>
      t.director.toLowerCase().includes(q)
    );
    const byGenre = availableCatalog.filter((t) =>
      t.genres.some((g) => g.toLowerCase().includes(q))
    );
    return {
      matchedTitle: null,
      groups: {
        similar: availableCatalog.slice(0, 12),
        byActor: byActor.slice(0, 12),
        byDirector: byDirector.slice(0, 12),
        byGenre: byGenre.slice(0, 12),
      },
    };
  }

  const targetTitle = catalogMatch ? catalogMatch.title : refMatch!.title;
  const targetYear = catalogMatch ? catalogMatch.year : refMatch!.year;
  const targetDirector = catalogMatch
    ? catalogMatch.director
    : refMatch!.director;
  const targetCast = catalogMatch ? catalogMatch.cast : refMatch!.cast;
  const targetGenres = catalogMatch ? catalogMatch.genres : refMatch!.genres;
  const targetRating = catalogMatch ? catalogMatch.rating : refMatch!.rating;
  const targetOverview = catalogMatch
    ? catalogMatch.synopsis
    : refMatch!.overview;
  const targetId = catalogMatch?.id;

  const pool = availableCatalog.filter((t) => t.id !== targetId);
  const castSet = new Set(targetCast.map((a) => a.toLowerCase()));
  const genreSet = new Set(targetGenres.map((g) => g.toLowerCase()));
  const dirLower = targetDirector.toLowerCase();

  const byActor = pool.filter((t) =>
    t.cast.some((a) => castSet.has(a.toLowerCase()))
  );
  const byDirector = pool.filter(
    (t) => dirLower && t.director.toLowerCase() === dirLower
  );
  const byGenre = pool
    .map((t) => ({
      item: t,
      overlap: t.genres.filter((g) => genreSet.has(g.toLowerCase())).length,
    }))
    .filter((x) => x.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || b.item.rating - a.item.rating)
    .map((x) => x.item)
    .slice(0, 16);

  const similar = pool
    .map((t) => {
      let score = 0;
      if (dirLower && t.director.toLowerCase() === dirLower) score += 5;
      score +=
        t.cast.filter((a) => castSet.has(a.toLowerCase())).length * 4;
      score +=
        t.genres.filter((g) => genreSet.has(g.toLowerCase())).length * 2;
      return { item: t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.item.rating - a.item.rating)
    .map((x) => x.item)
    .slice(0, 16);

  return {
    matchedTitle: {
      title: targetTitle,
      year: targetYear,
      posterImage: catalogMatch?.posterImage,
      rating: targetRating,
      overview: targetOverview,
      director: targetDirector ? { name: targetDirector } : null,
      cast: targetCast.map((name) => ({ name })),
      genres: targetGenres,
      availableOnOtherProviders: [],
    },
    groups: {
      similar,
      byActor,
      byDirector,
      byGenre,
    },
  };
}
