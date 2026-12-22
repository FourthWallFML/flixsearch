import {
  CATALOG_MAX_YEAR,
  CATALOG_MIN_YEAR,
  COUNTRY_OPTIONS,
} from '../data/netflixCatalog';
import {
  AccountOverlaySettings,
  CatalogTitle,
  CountryCode,
  FilterState,
  MaturityLimit,
  MaturityRating,
  SortDirection,
  SortField,
} from '../types/catalog';

export const DEFAULT_FILTERS: FilterState = {
  search: '',
  exactSearch: true,
  types: [],
  yearMin: CATALOG_MIN_YEAR,
  yearMax: CATALOG_MAX_YEAR,
  languages: [],
  includeDubsAndSubs: false,
  genres: [],
  genreMatchMode: 'any',
  actors: [],
  actorMatchMode: 'any',
  director: '',
  minRating: 0,
  maturityRatings: [],
  originalsOnly: false,
  awardsOnly: false,
  durationBucket: 'all',
};

export function detectDefaultAccountSettings(): AccountOverlaySettings {
  let detectedCode: CountryCode = 'US';
  try {
    const locale = navigator.language || 'en-US';
    const parts = locale.split('-');
    const region = (parts[1] || '').toUpperCase() as CountryCode;
    const matched = COUNTRY_OPTIONS.find((c) => c.code === region);
    if (matched) {
      detectedCode = matched.code;
    } else if (locale.toLowerCase().includes('be')) {
      detectedCode = 'BE';
    } else if (locale.toLowerCase().startsWith('nl')) {
      detectedCode = 'NL';
    } else if (locale.toLowerCase().startsWith('de')) {
      detectedCode = 'DE';
    } else if (locale.toLowerCase().startsWith('fr')) {
      detectedCode = 'FR';
    } else if (locale.toLowerCase().startsWith('es')) {
      detectedCode = 'ES';
    } else if (locale.toLowerCase().startsWith('ja')) {
      detectedCode = 'JP';
    } else if (locale.toLowerCase().startsWith('ko')) {
      detectedCode = 'KR';
    }
  } catch {
    detectedCode = 'US';
  }

  const countryInfo =
    COUNTRY_OPTIONS.find((c) => c.code === detectedCode) ?? COUNTRY_OPTIONS[0];

  return {
    profileName: 'Main Profile',
    country: countryInfo.code,
    onlyAvailableInCountry: true,
    subtitleLanguage: countryInfo.defaultSubtitle,
    requireSubtitles: true,
    preferredAudio: 'Original',
    requirePreferredAudio: false,
    maturityLimit: 'all',
    includeSDH: false,
  };
}

const MATURITY_ALLOWED_BY_LIMIT: Record<MaturityLimit, MaturityRating[]> = {
  all: ['PG', 'PG-13', 'R', 'TV-PG', 'TV-14', 'TV-MA'],
  teen: ['PG', 'PG-13', 'TV-PG', 'TV-14'],
  family: ['PG', 'TV-PG'],
};

export function matchesAccountOverlay(
  item: CatalogTitle,
  account: AccountOverlaySettings
): boolean {
  // Country region availability check
  if (
    account.onlyAvailableInCountry &&
    !item.availableCountries.includes(account.country)
  ) {
    return false;
  }

  // Account profile maturity cap
  const allowedMaturities = MATURITY_ALLOWED_BY_LIMIT[account.maturityLimit];
  if (!allowedMaturities.includes(item.maturity)) {
    return false;
  }

  // Account subtitle preference check
  if (
    account.requireSubtitles &&
    account.subtitleLanguage !== 'Any' &&
    !item.subtitles.includes(account.subtitleLanguage)
  ) {
    return false;
  }

  // SDH / Closed Captions requirement
  if (account.includeSDH && !item.hasSDH) {
    return false;
  }

  // Preferred dubbed audio requirement
  if (
    account.requirePreferredAudio &&
    account.preferredAudio !== 'Original' &&
    !item.audioLanguages.includes(account.preferredAudio)
  ) {
    return false;
  }

  return true;
}

export function getDurationSortValue(item: CatalogTitle): number {
  if (item.runtimeMinutes) return item.runtimeMinutes;
  if (item.episodes) return item.episodes * 50;
  if (item.seasons) return item.seasons * 420;
  return 0;
}

export function formatDuration(item: CatalogTitle): string {
  if (item.runtimeMinutes) {
    const hrs = Math.floor(item.runtimeMinutes / 60);
    const mins = item.runtimeMinutes % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }
  if (item.seasons) {
    const sLabel = item.seasons === 1 ? '1 Season' : `${item.seasons} Seasons`;
    return item.episodes ? `${sLabel} · ${item.episodes} Ep` : sLabel;
  }
  return '—';
}

export function formatYearSpan(item: CatalogTitle): string {
  if (item.endYear && item.endYear !== item.year) {
    return `${item.year}–${item.endYear}`;
  }
  return `${item.year}`;
}

function normalizeSearchTitle(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripArticle(input: string): string {
  return input.replace(/^(the|a|an)\s+/i, '').trim();
}

export function isExactTitleMatch(
  title: string | undefined,
  query: string
): boolean {
  if (!title) return false;
  const nt = normalizeSearchTitle(title);
  const nq = normalizeSearchTitle(query);
  if (!nt || !nq) return false;
  if (nt === nq) return true;
  if (stripArticle(nt) === stripArticle(nq)) return true;
  if (nt.replace(/\s+/g, '') === nq.replace(/\s+/g, '')) return true;
  return false;
}

export function isTitlePrefixMatch(
  title: string | undefined,
  query: string
): boolean {
  if (!title) return false;
  const nt = normalizeSearchTitle(title);
  const nq = normalizeSearchTitle(query);
  if (!nt || !nq) return false;
  const st = stripArticle(nt);
  const sq = stripArticle(nq);
  return nt.startsWith(nq) || (sq.length >= 2 && st.startsWith(sq));
}

export function matchesFilters(
  item: CatalogTitle,
  filters: FilterState,
  account?: AccountOverlaySettings
): boolean {
  if (account && !matchesAccountOverlay(item, account)) {
    return false;
  }

  // Title search: exact/prefix match when exactSearch is enabled, broad contains search otherwise
  if (filters.search.trim()) {
    const q = filters.search.trim();
    if (filters.exactSearch) {
      const matchesTitle =
        isExactTitleMatch(item.title, q) ||
        isExactTitleMatch(item.originalTitle, q) ||
        isTitlePrefixMatch(item.title, q) ||
        isTitlePrefixMatch(item.originalTitle, q);
      if (!matchesTitle) return false;
    } else {
      const qLower = q.toLowerCase();
      const haystack = [
        item.title,
        item.originalTitle ?? '',
        item.director,
        item.language,
        item.country,
        item.year.toString(),
        ...item.cast,
        ...item.genres,
        item.synopsis,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(qLower)) return false;
    }
  }

  // Format / Type
  if (filters.types.length > 0 && !filters.types.includes(item.type)) {
    return false;
  }

  // Release Year Range
  if (item.year < filters.yearMin || item.year > filters.yearMax) {
    return false;
  }

  // Language (original audio only vs including dubbed/subtitled)
  if (filters.languages.length > 0) {
    if (filters.includeDubsAndSubs) {
      const available = new Set([
        item.language,
        ...item.audioLanguages,
        ...item.subtitles,
      ]);
      const hasAny = filters.languages.some((lang) => available.has(lang));
      if (!hasAny) return false;
    } else {
      if (!filters.languages.includes(item.language)) return false;
    }
  }

  // Genres (Match ANY or Match ALL)
  if (filters.genres.length > 0) {
    if (filters.genreMatchMode === 'all') {
      const matchesAll = filters.genres.every((g) => item.genres.includes(g));
      if (!matchesAll) return false;
    } else {
      const matchesAny = filters.genres.some((g) => item.genres.includes(g));
      if (!matchesAny) return false;
    }
  }

  // Actors (Match ANY or Match ALL)
  if (filters.actors.length > 0) {
    if (filters.actorMatchMode === 'all') {
      const matchesAll = filters.actors.every((a) => item.cast.includes(a));
      if (!matchesAll) return false;
    } else {
      const matchesAny = filters.actors.some((a) => item.cast.includes(a));
      if (!matchesAny) return false;
    }
  }

  // Director
  if (filters.director && item.director !== filters.director) {
    return false;
  }

  // Minimum Rating
  if (filters.minRating > 0 && item.rating < filters.minRating) {
    return false;
  }

  // Maturity Ratings
  if (
    filters.maturityRatings.length > 0 &&
    !filters.maturityRatings.includes(item.maturity)
  ) {
    return false;
  }

  // Netflix Originals Only
  if (filters.originalsOnly && !item.netflixOriginal) {
    return false;
  }

  // Award Winners / Nominees Only
  if (filters.awardsOnly && !item.awards) {
    return false;
  }

  // Duration / Length bucket
  if (filters.durationBucket !== 'all') {
    switch (filters.durationBucket) {
      case 'short_movie':
        if (!item.runtimeMinutes || item.runtimeMinutes > 105) return false;
        break;
      case 'standard_movie':
        if (
          !item.runtimeMinutes ||
          item.runtimeMinutes <= 105 ||
          item.runtimeMinutes > 140
        )
          return false;
        break;
      case 'epic_movie':
        if (!item.runtimeMinutes || item.runtimeMinutes <= 140) return false;
        break;
      case 'miniseries':
        if (!item.seasons || item.seasons !== 1) return false;
        break;
      case 'multiseason':
        if (!item.seasons || item.seasons < 2) return false;
        break;
    }
  }

  return true;
}

export function filterAndSortCatalog(
  catalog: CatalogTitle[],
  filters: FilterState,
  sortField: SortField,
  sortDirection: SortDirection,
  account?: AccountOverlaySettings
): CatalogTitle[] {
  const rawFiltered = catalog.filter((item) =>
    matchesFilters(item, filters, account)
  );

  // If exact search is enabled and exact title match(es) exist, show only exact title matches
  const searchQ = filters.search.trim();
  const exactFiltered =
    searchQ && filters.exactSearch
      ? rawFiltered.filter(
          (item) =>
            isExactTitleMatch(item.title, searchQ) ||
            isExactTitleMatch(item.originalTitle, searchQ)
        )
      : [];
  const filtered = exactFiltered.length > 0 ? exactFiltered : rawFiltered;

  const dir = sortDirection === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortField) {
      case 'rating':
        cmp = a.rating - b.rating;
        if (cmp === 0) cmp = a.year - b.year;
        break;
      case 'year':
        cmp = a.year - b.year;
        if (cmp === 0) cmp = a.rating - b.rating;
        break;
      case 'title':
        cmp = a.title.localeCompare(b.title);
        break;
      case 'language':
        cmp = a.language.localeCompare(b.language);
        if (cmp === 0) cmp = b.rating - a.rating;
        break;
      case 'duration':
        cmp = getDurationSortValue(a) - getDurationSortValue(b);
        break;
    }
    return cmp * dir;
  });
}

export function countActiveFilters(filters: FilterState): number {
  let count = 0;
  if (filters.search.trim()) count += 1;
  count += filters.types.length;
  if (
    filters.yearMin > CATALOG_MIN_YEAR ||
    filters.yearMax < CATALOG_MAX_YEAR
  ) {
    count += 1;
  }
  count += filters.languages.length;
  count += filters.genres.length;
  count += filters.actors.length;
  if (filters.director) count += 1;
  if (filters.minRating > 0) count += 1;
  count += filters.maturityRatings.length;
  if (filters.originalsOnly) count += 1;
  if (filters.awardsOnly) count += 1;
  if (filters.durationBucket !== 'all') count += 1;
  return count;
}

export function buildNetflixTitleUrl(item: CatalogTitle): string {
  if (item.netflixId) {
    return `https://www.netflix.com/title/${item.netflixId}`;
  }
  return `https://www.netflix.com/search?q=${encodeURIComponent(item.title)}`;
}

export function buildNetflixWatchUrl(item: CatalogTitle): string {
  if (item.netflixId) {
    return `https://www.netflix.com/watch/${item.netflixId}`;
  }
  return `https://www.netflix.com/search?q=${encodeURIComponent(item.title)}`;
}

export function buildImdbUrl(item: CatalogTitle): string {
  if (item.imdbId && /^tt\d+$/.test(item.imdbId)) {
    return `https://www.imdb.com/title/${item.imdbId}/`;
  }
  return `https://www.imdb.com/find/?q=${encodeURIComponent(item.title)}`;
}

export interface ActorSummary {
  name: string;
  titles: CatalogTitle[];
  languages: string[];
  avgRating: number;
  latestYear: number;
}

export function extractActorsIndex(catalog: CatalogTitle[]): ActorSummary[] {
  const map = new Map<string, CatalogTitle[]>();
  for (const item of catalog) {
    for (const actor of item.cast) {
      const list = map.get(actor) ?? [];
      list.push(item);
      map.set(actor, list);
    }
  }

  return Array.from(map.entries())
    .map(([name, titles]) => {
      const languages = Array.from(new Set(titles.map((t) => t.language)));
      const avgRating =
        titles.reduce((sum, t) => sum + t.rating, 0) / titles.length;
      const latestYear = Math.max(...titles.map((t) => t.year));
      return {
        name,
        titles: titles.sort((a, b) => b.year - a.year),
        languages,
        avgRating: Number(avgRating.toFixed(1)),
        latestYear,
      };
    })
    .sort((a, b) => {
      if (b.titles.length !== a.titles.length) {
        return b.titles.length - a.titles.length;
      }
      return b.avgRating - a.avgRating;
    });
}

/**
 * Generates a real, self-contained JavaScript bookmarklet & Tampermonkey userscript
 * that mounts FlixIndex as a floating translucent overlay directly on top of netflix.com
 * while signed into the user's real Netflix account, preserving their region, profile,
 * audio, and subtitle preferences.
 */
export function generateNetflixOverlayUserscript(
  appOrigin: string,
  account: AccountOverlaySettings
): string {
  const safeOrigin = appOrigin || 'https://netflix.com';
  return `// ==UserScript==
// @name         FlixIndex — Netflix Multi-Filter Overlay
// @namespace    https://flixindex.app
// @version      1.0.0
// @description  Floating multi-filter overlay on netflix.com for sorting by year, language, actors, country & subtitles
// @match        https://www.netflix.com/*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';
  if (document.getElementById('flixindex-overlay-root')) return;

  // Detect active Netflix page locale / profile metadata if present
  const htmlLang = document.documentElement.lang || '${account.country.toLowerCase()}';
  const params = new URLSearchParams({
    embed: '1',
    country: '${account.country}',
    sub: '${account.subtitleLanguage}',
    audio: '${account.preferredAudio}',
    maturity: '${account.maturityLimit}',
    locale: htmlLang,
  });

  // Floating toggle button anchored bottom-right on netflix.com
  const trigger = document.createElement('button');
  trigger.id = 'flixindex-overlay-trigger';
  trigger.textContent = 'FlixIndex Filters';
  Object.assign(trigger.style, {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    zIndex: '2147483646',
    background: '#E50914',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 16px',
    fontFamily: 'system-ui, sans-serif',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    boxShadow: '0 10px 30px rgba(0,0,0,0.55)',
  });

  // Fullscreen translucent overlay container
  const root = document.createElement('div');
  root.id = 'flixindex-overlay-root';
  Object.assign(root.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '2147483647',
    background: 'rgba(8, 8, 10, 0.78)',
    backdropFilter: 'blur(12px)',
    display: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
  });

  const frameWrap = document.createElement('div');
  Object.assign(frameWrap.style, {
    width: '100%',
    maxWidth: '1360px',
    height: '88vh',
    borderRadius: '14px',
    overflow: 'hidden',
    border: '1px solid rgba(255,255,255,0.12)',
    background: '#0B0B0D',
    boxShadow: '0 24px 80px rgba(0,0,0,0.85)',
    position: 'relative',
  });

  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Close Overlay (Esc)';
  Object.assign(closeBtn.style, {
    position: 'absolute',
    top: '12px',
    right: '16px',
    zIndex: '10',
    background: 'rgba(20,20,24,0.9)',
    color: '#F4F4F5',
    border: '1px solid rgba(255,255,255,0.16)',
    borderRadius: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    cursor: 'pointer',
  });

  const iframe = document.createElement('iframe');
  iframe.src = '${safeOrigin}?' + params.toString();
  Object.assign(iframe.style, {
    width: '100%',
    height: '100%',
    border: 'none',
  });

  // Listen for Play / Open requests from the FlixIndex overlay so titles launch in this Netflix tab
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'FLIXINDEX_OPEN_TITLE' && event.data.netflixId) {
      window.location.href = 'https://www.netflix.com/watch/' + event.data.netflixId;
    }
  });

  const toggle = (open) => {
    root.style.display = open ? 'flex' : 'none';
  };

  trigger.addEventListener('click', () => toggle(true));
  closeBtn.addEventListener('click', () => toggle(false));
  root.addEventListener('click', (e) => {
    if (e.target === root) toggle(false);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') toggle(false);
  });

  frameWrap.appendChild(closeBtn);
  frameWrap.appendChild(iframe);
  root.appendChild(frameWrap);
  document.body.appendChild(trigger);
  document.body.appendChild(root);
})();`;
}
