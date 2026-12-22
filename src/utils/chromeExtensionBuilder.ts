import {
  COUNTRY_OPTIONS,
  NETFLIX_CATALOG,
  SUBTITLE_LANGUAGE_OPTIONS,
} from '../data/netflixCatalog';
import { AccountOverlaySettings } from '../types/catalog';
import { buildZipBlob, ZipEntryInput } from './zipBuilder';

export interface ExtensionTextFile {
  path: string;
  label: string;
  content: string;
}

function buildManifestJson(): string {
  return JSON.stringify(
    {
      manifest_version: 3,
      name: 'FlixIndex — Netflix Multi-Filter Overlay',
      version: '1.0.0',
      description:
        'Floating multi-filter overlay on Netflix to filter and sort by year, language, actors, country availability, and subtitle tracks.',
      permissions: ['storage', 'activeTab'],
      host_permissions: ['https://www.netflix.com/*'],
      action: {
        default_title: 'FlixIndex Netflix Overlay',
        default_popup: 'popup.html',
        default_icon: {
          '16': 'icons/icon16.png',
          '48': 'icons/icon48.png',
          '128': 'icons/icon128.png',
        },
      },
      icons: {
        '16': 'icons/icon16.png',
        '48': 'icons/icon48.png',
        '128': 'icons/icon128.png',
      },
      content_scripts: [
        {
          matches: ['https://www.netflix.com/*'],
          js: ['catalog-data.js', 'content.js'],
          run_at: 'document_idle',
        },
      ],
    },
    null,
    2
  );
}

function buildCatalogDataJs(account: AccountOverlaySettings): string {
  const compactCatalog = NETFLIX_CATALOG.map((item) => ({
    id: item.id,
    netflixId: item.netflixId,
    title: item.title,
    type: item.type,
    year: item.year,
    endYear: item.endYear || null,
    language: item.language,
    country: item.country,
    availableCountries: item.availableCountries,
    audioLanguages: item.audioLanguages,
    subtitles: item.subtitles,
    hasSDH: item.hasSDH,
    genres: item.genres,
    cast: item.cast,
    director: item.director,
    rating: item.rating,
    imdbId: item.imdbId,
    imdbVotes: item.imdbVotes,
    maturity: item.maturity,
    runtimeMinutes: item.runtimeMinutes || null,
    seasons: item.seasons || null,
    netflixOriginal: item.netflixOriginal,
    awards: item.awards || null,
    synopsis: item.synopsis,
  }));

  return `// FlixIndex bundled Netflix catalog & default account profile settings
window.__FLIXINDEX_DEFAULTS__ = ${JSON.stringify(account, null, 2)};
window.__FLIXINDEX_COUNTRIES__ = ${JSON.stringify(COUNTRY_OPTIONS, null, 2)};
window.__FLIXINDEX_SUBTITLES__ = ${JSON.stringify(SUBTITLE_LANGUAGE_OPTIONS, null, 2)};
window.__FLIXINDEX_CATALOG__ = ${JSON.stringify(compactCatalog, null, 2)};
`;
}

function buildContentJs(): string {
  return `// FlixIndex Manifest V3 Content Script — Self-contained Shadow DOM Overlay for netflix.com
(function () {
  'use strict';
  if (window.__FLIXINDEX_MOUNTED__) return;
  window.__FLIXINDEX_MOUNTED__ = true;

  const CATALOG = window.__FLIXINDEX_CATALOG__ || [];
  const COUNTRIES = window.__FLIXINDEX_COUNTRIES__ || [];
  const SUBTITLES = window.__FLIXINDEX_SUBTITLES__ || [];
  const DEFAULT_SETTINGS = window.__FLIXINDEX_DEFAULTS__ || {
    profileName: 'Main Profile',
    country: 'US',
    onlyAvailableInCountry: true,
    subtitleLanguage: 'English',
    requireSubtitles: true,
    preferredAudio: 'Original',
    requirePreferredAudio: false,
    maturityLimit: 'all',
    includeSDH: false,
  };

  const MATURITY_MAP = {
    all: ['PG', 'PG-13', 'R', 'TV-PG', 'TV-14', 'TV-MA'],
    teen: ['PG', 'PG-13', 'TV-PG', 'TV-14'],
    family: ['PG', 'TV-PG'],
  };

  let settings = Object.assign({}, DEFAULT_SETTINGS);
  let state = {
    open: false,
    sourceTab: 'catalog', // 'catalog' | 'page'
    search: '',
    type: 'All',
    language: 'All',
    genre: 'All',
    actor: '',
    yearMin: 1994,
    yearMax: 2026,
    minRating: 0,
    sortBy: 'rating',
    sortDir: 'desc',
    pageTitles: [],
  };

  // Load saved Chrome storage settings
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['flixindex_settings'], (res) => {
      if (res && res.flixindex_settings) {
        settings = Object.assign({}, DEFAULT_SETTINGS, res.flixindex_settings);
        render();
      }
    });
  }

  function saveSettings() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ flixindex_settings: settings });
    }
  }

  // Scan live Netflix page DOM to capture titles currently shown in the user's logged-in account
  function scanLiveNetflixPage() {
    const found = new Map();
    const links = document.querySelectorAll('a[href*="/watch/"], a[href*="/title/"]');
    links.forEach((a) => {
      const href = a.getAttribute('href') || '';
      const match = href.match(/\\/(watch|title)\\/(\\d+)/);
      if (!match) return;
      const netflixId = match[2];
      const aria = (a.getAttribute('aria-label') || '').trim();
      const img = a.querySelector('img');
      const alt = img ? (img.getAttribute('alt') || '').trim() : '';
      const imgSrc = img ? img.getAttribute('src') || '' : '';
      const rawTitle = aria || alt || (a.textContent || '').trim();
      const cleanTitle = rawTitle.replace(/^Play\\s+/i, '').trim();
      if (!cleanTitle || cleanTitle.length > 90) return;

      if (!found.has(netflixId)) {
        const norm = cleanTitle.toLowerCase();
        const indexed = CATALOG.find(
          (c) => c.netflixId === netflixId || c.title.toLowerCase() === norm
        );
        found.set(netflixId, {
          netflixId,
          title: indexed ? indexed.title : cleanTitle,
          poster: imgSrc,
          year: indexed ? indexed.year : null,
          language: indexed ? indexed.language : 'Account Library',
          rating: indexed ? indexed.rating : null,
          imdbId: indexed ? indexed.imdbId : null,
          imdbVotes: indexed ? indexed.imdbVotes : null,
          cast: indexed ? indexed.cast : [],
          genres: indexed ? indexed.genres : [],
          type: indexed ? indexed.type : 'On Your Page',
          subtitles: indexed ? indexed.subtitles : [],
        });
      }
    });

    // Try detecting active Netflix profile name from top-right avatar button
    const profileBtn = document.querySelector('.account-dropdown-button, a[aria-label*="Account"]');
    if (profileBtn) {
      const label = profileBtn.getAttribute('aria-label') || '';
      const cleanProfile = label.replace(/\\s*[–-]\\s*Account.*$/i, '').trim();
      if (cleanProfile && cleanProfile.length < 30) {
        settings.profileName = cleanProfile;
      }
    }

    state.pageTitles = Array.from(found.values());
  }

  // Mount isolated Shadow DOM host so Netflix CSS cannot break the overlay
  const host = document.createElement('div');
  host.id = 'flixindex-chrome-ext-host';
  Object.assign(host.style, {
    position: 'fixed',
    zIndex: '2147483647',
    top: '0',
    left: '0',
    width: '0',
    height: '0',
  });
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = \`
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .fi-fab {
      position: fixed; bottom: 24px; right: 24px; z-index: 2147483647;
      background: #E50914; color: #fff; border: none; border-radius: 8px;
      padding: 11px 18px; font-size: 13px; font-weight: 600; cursor: pointer;
      box-shadow: 0 12px 32px rgba(0,0,0,0.65); display: flex; align-items: center; gap: 8px;
      transition: transform 140ms ease, background 140ms ease;
    }
    .fi-fab:hover { background: #F6121D; transform: translateY(-1px); }
    .fi-backdrop {
      position: fixed; inset: 0; background: rgba(7, 7, 10, 0.76);
      backdrop-filter: blur(10px); display: flex; align-items: center; justify-content: center;
      padding: 20px; z-index: 2147483647;
    }
    .fi-panel {
      width: 100%; max-width: 1220px; height: 86vh; background: #0D0D11;
      border: 1px solid rgba(255,255,255,0.12); border-radius: 12px;
      color: #F4F4F5; display: flex; flex-direction: column; overflow: hidden;
      box-shadow: 0 28px 90px rgba(0,0,0,0.85);
    }
    .fi-header {
      padding: 14px 20px; border-bottom: 1px solid rgba(255,255,255,0.08);
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
      background: #111116;
    }
    .fi-brand { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
    .fi-brand span { color: #E50914; }
    .fi-tabs { display: flex; gap: 18px; }
    .fi-tab {
      background: none; border: none; border-bottom: 2px solid transparent;
      color: #A1A1AA; font-size: 13px; font-weight: 500; padding: 6px 2px; cursor: pointer;
    }
    .fi-tab.active { color: #fff; border-bottom-color: #E50914; }
    .fi-close {
      background: #1B1B22; color: #E4E4E7; border: 1px solid rgba(255,255,255,0.12);
      border-radius: 6px; padding: 6px 12px; font-size: 12px; cursor: pointer;
    }
    .fi-close:hover { background: #262630; color: #fff; }
    .fi-account-bar {
      padding: 10px 20px; background: #14141A; border-bottom: 1px solid rgba(255,255,255,0.08);
      display: flex; flex-wrap: wrap; align-items: center; gap: 12px; font-size: 12px; color: #D4D4D8;
    }
    .fi-select, .fi-input {
      background: #1C1C24; color: #F4F4F5; border: 1px solid rgba(255,255,255,0.12);
      border-radius: 6px; padding: 6px 10px; font-size: 12px; outline: none;
    }
    .fi-select:focus, .fi-input:focus { border-color: #E50914; }
    .fi-body { flex: 1; display: flex; min-height: 0; overflow: hidden; }
    .fi-sidebar {
      width: 260px; flex-shrink: 0; background: #111116; border-right: 1px solid rgba(255,255,255,0.08);
      padding: 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 14px;
    }
    .fi-field label { display: block; font-size: 11px; color: #A1A1AA; margin-bottom: 5px; font-weight: 500; }
    .fi-field .fi-input, .fi-field .fi-select { width: 100%; }
    .fi-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .fi-main { flex: 1; padding: 18px 20px; overflow-y: auto; }
    .fi-toolbar {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 10px; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.08);
    }
    .fi-count { font-size: 13px; color: #A1A1AA; }
    .fi-count strong { color: #fff; font-variant-numeric: tabular-nums; }
    .fi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
    .fi-card {
      background: #14141A; border: 1px solid rgba(255,255,255,0.08); border-radius: 8px;
      padding: 14px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px;
    }
    .fi-card:hover { border-color: rgba(255,255,255,0.22); }
    .fi-card-img { width: 100%; height: 124px; object-fit: cover; border-radius: 5px; margin-bottom: 8px; background: #1C1C24; }
    .fi-card-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .fi-title { font-size: 14px; font-weight: 600; color: #fff; margin: 0; }
    .fi-score { font-family: ui-monospace, monospace; font-size: 12px; color: #E4E4E7; font-variant-numeric: tabular-nums; }
    .fi-meta { font-size: 12px; color: #A1A1AA; margin: 4px 0 0; }
    .fi-cast { font-size: 11px; color: #71717A; margin: 6px 0 0; line-height: 1.4; }
    .fi-cast button {
      background: none; border: none; color: #A1A1AA; padding: 0; font-size: 11px; cursor: pointer;
    }
    .fi-cast button:hover { color: #fff; text-decoration: underline; }
    .fi-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.06); }
    .fi-play {
      background: #E50914; color: #fff; border: none; border-radius: 5px; padding: 6px 12px;
      font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none;
    }
    .fi-play:hover { background: #F6121D; }
    .fi-sub-ok { font-size: 11px; color: #34D399; }
    .fi-reset {
      background: #1C1C24; color: #D4D4D8; border: 1px solid rgba(255,255,255,0.1);
      border-radius: 6px; padding: 7px 10px; font-size: 12px; cursor: pointer; width: 100%;
    }
    .fi-reset:hover { background: #272732; color: #fff; }
    .fi-check { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; user-select: none; }
    .fi-check input { accent-color: #E50914; }
    @media (max-width: 780px) {
      .fi-body { flex-direction: column; }
      .fi-sidebar { width: 100%; max-height: 220px; border-right: none; border-bottom: 1px solid rgba(255,255,255,0.08); }
    }
  \`;
  shadow.appendChild(styleEl);

  const root = document.createElement('div');
  shadow.appendChild(root);

  function getFilteredItems() {
    if (state.sourceTab === 'page') {
      const q = state.search.trim().toLowerCase();
      return state.pageTitles.filter((item) => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          (item.cast || []).some((a) => a.toLowerCase().includes(q))
        );
      });
    }

    const allowedMaturity = MATURITY_MAP[settings.maturityLimit] || MATURITY_MAP.all;
    const q = state.search.trim().toLowerCase();
    const actorQ = state.actor.trim().toLowerCase();

    const filtered = CATALOG.filter((item) => {
      if (settings.onlyAvailableInCountry && !item.availableCountries.includes(settings.country)) return false;
      if (!allowedMaturity.includes(item.maturity)) return false;
      if (settings.requireSubtitles && settings.subtitleLanguage !== 'Any' && !item.subtitles.includes(settings.subtitleLanguage)) return false;
      if (settings.includeSDH && !item.hasSDH) return false;
      if (state.type !== 'All' && item.type !== state.type) return false;
      if (state.language !== 'All' && item.language !== state.language) return false;
      if (state.genre !== 'All' && !item.genres.includes(state.genre)) return false;
      if (item.year < state.yearMin || item.year > state.yearMax) return false;
      if (state.minRating > 0 && item.rating < state.minRating) return false;
      if (actorQ && !item.cast.some((a) => a.toLowerCase().includes(actorQ))) return false;
      if (q) {
        const blob = [item.title, item.director, item.language, ...item.cast, ...item.genres, item.synopsis].join(' ').toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });

    const dir = state.sortDir === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      let cmp = 0;
      if (state.sortBy === 'rating') cmp = a.rating - b.rating;
      else if (state.sortBy === 'year') cmp = a.year - b.year;
      else if (state.sortBy === 'language') cmp = a.language.localeCompare(b.language);
      else if (state.sortBy === 'title') cmp = a.title.localeCompare(b.title);
      return cmp * dir;
    });
    return filtered;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function render() {
    if (!state.open) {
      root.innerHTML = \`
        <button class="fi-fab" id="fi-open-btn" type="button">
          FlixIndex Filters (\${escapeHtml(settings.country)})
        </button>
      \`;
      const btn = shadow.getElementById('fi-open-btn');
      if (btn) {
        btn.addEventListener('click', () => {
          scanLiveNetflixPage();
          state.open = true;
          render();
        });
      }
      return;
    }

    const languages = ['All', ...Array.from(new Set(CATALOG.map((i) => i.language))).sort()];
    const genres = ['All', ...Array.from(new Set(CATALOG.flatMap((i) => i.genres))).sort()];
    const types = ['All', 'Movie', 'Series', 'Limited Series', 'Documentary', 'Anime'];
    const items = getFilteredItems();

    root.innerHTML = \`
      <div class="fi-backdrop" id="fi-backdrop">
        <div class="fi-panel" id="fi-panel">
          <div class="fi-header">
            <div class="fi-brand">Flix<span>Index</span></div>
            <div class="fi-tabs">
              <button type="button" class="fi-tab \${state.sourceTab === 'catalog' ? 'active' : ''}" data-tab="catalog">
                Multi-Filter Catalog
              </button>
              <button type="button" class="fi-tab \${state.sourceTab === 'page' ? 'active' : ''}" data-tab="page">
                On This Netflix Page (\${state.pageTitles.length})
              </button>
            </div>
            <button type="button" class="fi-close" id="fi-close-btn">Close (Esc)</button>
          </div>

          <div class="fi-account-bar">
            <span>Profile: <strong>\${escapeHtml(settings.profileName)}</strong></span>
            <select class="fi-select" id="fi-country">
              \${COUNTRIES.map((c) => \`<option value="\${c.code}" \${settings.country === c.code ? 'selected' : ''}>\${escapeHtml(c.name)} (\${c.code})</option>\`).join('')}
            </select>
            <select class="fi-select" id="fi-subtitle">
              \${SUBTITLES.map((s) => \`<option value="\${escapeHtml(s)}" \${settings.subtitleLanguage === s ? 'selected' : ''}>\${s === 'Any' ? 'Any subtitles' : escapeHtml(s) + ' subtitles'}</option>\`).join('')}
            </select>
            <label class="fi-check">
              <input type="checkbox" id="fi-country-lock" \${settings.onlyAvailableInCountry ? 'checked' : ''} />
              <span>Playable in \${escapeHtml(settings.country)}</span>
            </label>
            <label class="fi-check">
              <input type="checkbox" id="fi-sub-lock" \${settings.requireSubtitles ? 'checked' : ''} />
              <span>Require subtitles</span>
            </label>
          </div>

          <div class="fi-body">
            <aside class="fi-sidebar">
              <div class="fi-field">
                <label for="fi-search">Search title, actor, director</label>
                <input id="fi-search" class="fi-input" type="text" value="\${escapeHtml(state.search)}" placeholder="e.g. Dark, Korean, Murphy..." />
              </div>
              <div class="fi-field">
                <label for="fi-actor">Filter by Actor</label>
                <input id="fi-actor" class="fi-input" type="text" value="\${escapeHtml(state.actor)}" placeholder="e.g. Cillian Murphy" />
              </div>
              <div class="fi-field">
                <label for="fi-type">Format</label>
                <select id="fi-type" class="fi-select">
                  \${types.map((t) => \`<option value="\${t}" \${state.type === t ? 'selected' : ''}>\${t}</option>\`).join('')}
                </select>
              </div>
              <div class="fi-field">
                <label for="fi-lang">Original Language</label>
                <select id="fi-lang" class="fi-select">
                  \${languages.map((l) => \`<option value="\${escapeHtml(l)}" \${state.language === l ? 'selected' : ''}>\${escapeHtml(l)}</option>\`).join('')}
                </select>
              </div>
              <div class="fi-field">
                <label for="fi-genre">Genre</label>
                <select id="fi-genre" class="fi-select">
                  \${genres.map((g) => \`<option value="\${escapeHtml(g)}" \${state.genre === g ? 'selected' : ''}>\${escapeHtml(g)}</option>\`).join('')}
                </select>
              </div>
              <div class="fi-field">
                <label>Release Year Range</label>
                <div class="fi-row-2">
                  <input id="fi-ymin" class="fi-input" type="number" min="1990" max="2026" value="\${state.yearMin}" />
                  <input id="fi-ymax" class="fi-input" type="number" min="1990" max="2026" value="\${state.yearMax}" />
                </div>
              </div>
              <div class="fi-field">
                <label for="fi-rating">Minimum IMDb Rating</label>
                <select id="fi-rating" class="fi-select">
                  <option value="0" \${state.minRating === 0 ? 'selected' : ''}>Any IMDb rating</option>
                  <option value="7.5" \${state.minRating === 7.5 ? 'selected' : ''}>IMDb 7.5+</option>
                  <option value="8" \${state.minRating === 8 ? 'selected' : ''}>IMDb 8.0+</option>
                  <option value="8.5" \${state.minRating === 8.5 ? 'selected' : ''}>IMDb 8.5+</option>
                </select>
              </div>
              <button type="button" class="fi-reset" id="fi-reset-btn">Reset Filters</button>
            </aside>

            <main class="fi-main">
              <div class="fi-toolbar">
                <div class="fi-count">Showing <strong>\${items.length}</strong> titles</div>
                <div style="display:flex;gap:8px;align-items:center;">
                  <select class="fi-select" id="fi-sort">
                    <option value="rating" \${state.sortBy === 'rating' ? 'selected' : ''}>Sort: IMDb Rating</option>
                    <option value="year" \${state.sortBy === 'year' ? 'selected' : ''}>Sort: Release Year</option>
                    <option value="language" \${state.sortBy === 'language' ? 'selected' : ''}>Sort: Language</option>
                    <option value="title" \${state.sortBy === 'title' ? 'selected' : ''}>Sort: Title (A–Z)</option>
                  </select>
                  <button type="button" class="fi-close" id="fi-sort-dir">\${state.sortDir === 'desc' ? 'Desc ↓' : 'Asc ↑'}</button>
                </div>
              </div>

              <div class="fi-grid">
                \${items.map((item) => \`
                  <div class="fi-card">
                    <div>
                      \${item.poster ? \`<img class="fi-card-img" src="\${escapeHtml(item.poster)}" alt="\${escapeHtml(item.title)}" />\` : ''}
                      <div class="fi-card-top">
                        <h3 class="fi-title">\${escapeHtml(item.title)}</h3>
                        \${item.rating ? \`<a class="fi-score" style="color:#F5C518;text-decoration:none;white-space:nowrap;" href="https://www.imdb.com/title/\${escapeHtml(item.imdbId || '')}/" target="_blank" rel="noopener noreferrer">★ \${item.rating.toFixed(1)} IMDb</a>\` : \`<a class="fi-score" style="color:#A1A1AA;text-decoration:none;white-space:nowrap;font-size:11px;" href="https://www.imdb.com/find/?q=\${encodeURIComponent(item.title)}" target="_blank" rel="noopener noreferrer">IMDb ↗</a>\`}
                      </div>
                      <p class="fi-meta">
                        \${item.year ? item.year + ' · ' : ''}\${escapeHtml(item.language)} · \${escapeHtml(item.type)}\${item.imdbVotes ? ' · ' + escapeHtml(item.imdbVotes) + ' votes' : ''}
                      </p>
                      \${item.cast && item.cast.length ? \`
                        <p class="fi-cast">
                          \${item.cast.slice(0, 3).map((a) => \`<button type="button" data-actor="\${escapeHtml(a)}">\${escapeHtml(a)}</button>\`).join(' · ')}
                        </p>
                      \` : ''}
                    </div>
                    <div class="fi-actions">
                      <span class="fi-sub-ok">
                        \${settings.subtitleLanguage === 'Any' ? 'Ready to play' : escapeHtml(settings.subtitleLanguage) + ' subs'}
                      </span>
                      <a class="fi-play" href="https://www.netflix.com/watch/\${escapeHtml(item.netflixId)}">Play</a>
                    </div>
                  </div>
                \`).join('')}
              </div>
            </main>
          </div>
        </div>
      </div>
    \`;

    // Wire events cleanly
    shadow.getElementById('fi-close-btn')?.addEventListener('click', () => {
      state.open = false;
      render();
    });
    shadow.getElementById('fi-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'fi-backdrop') {
        state.open = false;
        render();
      }
    });
    shadow.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.sourceTab = btn.getAttribute('data-tab');
        if (state.sourceTab === 'page') scanLiveNetflixPage();
        render();
      });
    });
    shadow.getElementById('fi-country')?.addEventListener('change', (e) => {
      settings.country = e.target.value;
      const match = COUNTRIES.find((c) => c.code === settings.country);
      if (match) settings.subtitleLanguage = match.defaultSubtitle;
      saveSettings();
      render();
    });
    shadow.getElementById('fi-subtitle')?.addEventListener('change', (e) => {
      settings.subtitleLanguage = e.target.value;
      saveSettings();
      render();
    });
    shadow.getElementById('fi-country-lock')?.addEventListener('change', (e) => {
      settings.onlyAvailableInCountry = e.target.checked;
      saveSettings();
      render();
    });
    shadow.getElementById('fi-sub-lock')?.addEventListener('change', (e) => {
      settings.requireSubtitles = e.target.checked;
      saveSettings();
      render();
    });
    shadow.getElementById('fi-search')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      render();
      const el = shadow.getElementById('fi-search');
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    });
    shadow.getElementById('fi-actor')?.addEventListener('input', (e) => {
      state.actor = e.target.value;
      render();
      const el = shadow.getElementById('fi-actor');
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    });
    shadow.getElementById('fi-type')?.addEventListener('change', (e) => { state.type = e.target.value; render(); });
    shadow.getElementById('fi-lang')?.addEventListener('change', (e) => { state.language = e.target.value; render(); });
    shadow.getElementById('fi-genre')?.addEventListener('change', (e) => { state.genre = e.target.value; render(); });
    shadow.getElementById('fi-ymin')?.addEventListener('change', (e) => { state.yearMin = Number(e.target.value) || 1994; render(); });
    shadow.getElementById('fi-ymax')?.addEventListener('change', (e) => { state.yearMax = Number(e.target.value) || 2026; render(); });
    shadow.getElementById('fi-rating')?.addEventListener('change', (e) => { state.minRating = Number(e.target.value) || 0; render(); });
    shadow.getElementById('fi-sort')?.addEventListener('change', (e) => { state.sortBy = e.target.value; render(); });
    shadow.getElementById('fi-sort-dir')?.addEventListener('click', () => {
      state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      render();
    });
    shadow.getElementById('fi-reset-btn')?.addEventListener('click', () => {
      state.search = ''; state.type = 'All'; state.language = 'All'; state.genre = 'All';
      state.actor = ''; state.yearMin = 1994; state.yearMax = 2026; state.minRating = 0;
      render();
    });
    shadow.querySelectorAll('[data-actor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.actor = btn.getAttribute('data-actor') || '';
        state.sourceTab = 'catalog';
        render();
      });
    });
  }

  // Listen for toggle messages from the Chrome toolbar popup
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.type === 'FLIXINDEX_TOGGLE') {
        scanLiveNetflixPage();
        state.open = !state.open;
        render();
      }
      if (msg && msg.type === 'FLIXINDEX_SETTINGS_UPDATED' && msg.settings) {
        settings = Object.assign({}, settings, msg.settings);
        render();
      }
    });
  }

  // Keyboard shortcut: Alt+F opens/closes overlay; Escape closes it
  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      scanLiveNetflixPage();
      state.open = !state.open;
      render();
    } else if (e.key === 'Escape' && state.open) {
      state.open = false;
      render();
    }
  });

  render();
})();
`;
}

function buildPopupHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>FlixIndex Overlay</title>
  <style>
    body {
      margin: 0; padding: 16px; width: 300px; background: #0D0D11; color: #F4F4F5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .brand { font-size: 18px; font-weight: 700; margin: 0 0 4px; }
    .brand span { color: #E50914; }
    .sub { font-size: 12px; color: #A1A1AA; margin: 0 0 14px; line-height: 1.4; }
    .field { margin-bottom: 12px; }
    label { display: block; font-size: 11px; color: #A1A1AA; margin-bottom: 4px; }
    select {
      width: 100%; background: #181820; color: #F4F4F5; border: 1px solid rgba(255,255,255,0.12);
      border-radius: 6px; padding: 7px 10px; font-size: 12px;
    }
    .btn {
      width: 100%; padding: 9px 14px; border-radius: 6px; border: none; font-size: 13px;
      font-weight: 600; cursor: pointer; margin-top: 6px;
    }
    .btn-primary { background: #E50914; color: #fff; }
    .btn-primary:hover { background: #F6121D; }
    .btn-secondary { background: #1C1C24; color: #E4E4E7; border: 1px solid rgba(255,255,255,0.1); }
    .hint { font-size: 11px; color: #71717A; margin-top: 10px; text-align: center; }
  </style>
</head>
<body>
  <h1 class="brand">Flix<span>Index</span></h1>
  <p class="sub">Multi-filter overlay for your Netflix account.</p>

  <div class="field">
    <label for="country">Country / Region</label>
    <select id="country"></select>
  </div>

  <div class="field">
    <label for="subtitle">Subtitle Language</label>
    <select id="subtitle"></select>
  </div>

  <button id="toggleBtn" class="btn btn-primary" type="button">Toggle Overlay on Netflix</button>
  <button id="openNetflixBtn" class="btn btn-secondary" type="button">Open Netflix.com</button>
  <p class="hint">Shortcut on Netflix: Alt + F</p>

  <script src="catalog-data.js"></script>
  <script src="popup.js"></script>
</body>
</html>`;
}

function buildPopupJs(): string {
  return `(function () {
  const countries = window.__FLIXINDEX_COUNTRIES__ || [];
  const subtitles = window.__FLIXINDEX_SUBTITLES__ || [];
  const defaults = window.__FLIXINDEX_DEFAULTS__ || { country: 'US', subtitleLanguage: 'English' };

  const countrySel = document.getElementById('country');
  const subSel = document.getElementById('subtitle');
  const toggleBtn = document.getElementById('toggleBtn');
  const openNetflixBtn = document.getElementById('openNetflixBtn');

  countries.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c.code;
    opt.textContent = c.name + ' (' + c.code + ')';
    countrySel.appendChild(opt);
  });

  subtitles.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s;
    opt.textContent = s === 'Any' ? 'Any subtitles' : s;
    subSel.appendChild(opt);
  });

  let current = Object.assign({}, defaults);

  chrome.storage.local.get(['flixindex_settings'], (res) => {
    if (res && res.flixindex_settings) {
      current = Object.assign({}, defaults, res.flixindex_settings);
    }
    countrySel.value = current.country;
    subSel.value = current.subtitleLanguage;
  });

  function pushUpdate() {
    chrome.storage.local.set({ flixindex_settings: current });
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        chrome.tabs.sendMessage(tabs[0].id, {
          type: 'FLIXINDEX_SETTINGS_UPDATED',
          settings: current,
        }).catch(() => {});
      }
    });
  }

  countrySel.addEventListener('change', () => {
    current.country = countrySel.value;
    const match = countries.find((c) => c.code === current.country);
    if (match) {
      current.subtitleLanguage = match.defaultSubtitle;
      subSel.value = current.subtitleLanguage;
    }
    pushUpdate();
  });

  subSel.addEventListener('change', () => {
    current.subtitleLanguage = subSel.value;
    pushUpdate();
  });

  toggleBtn.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (tab && tab.url && tab.url.includes('netflix.com') && tab.id) {
        chrome.tabs.sendMessage(tab.id, { type: 'FLIXINDEX_TOGGLE' }).catch(() => {});
        window.close();
      } else {
        chrome.tabs.create({ url: 'https://www.netflix.com/browse' });
      }
    });
  });

  openNetflixBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://www.netflix.com/browse' });
  });
})();`;
}

function buildReadmeTxt(account: AccountOverlaySettings): string {
  return `FlixIndex — Netflix Multi-Filter Overlay (Chrome Extension)
===========================================================

Pre-configured for:
- Country: ${account.country}
- Subtitle Language: ${account.subtitleLanguage}
- Maturity Limit: ${account.maturityLimit}

HOW TO INSTALL IN GOOGLE CHROME (Takes 30 seconds):
1. Unzip this folder somewhere you won't delete it (for example, Documents/FlixIndex-Extension).
2. Open Google Chrome and type:  chrome://extensions  into the address bar, then press Enter.
3. Turn ON "Developer mode" using the switch in the top-right corner.
4. Click "Load unpacked" in the top-left corner and select this unzipped folder.
5. Open https://www.netflix.com and click the red "FlixIndex Filters" button in the bottom-right corner (or press Alt+F).
`;
}

export function getChromeExtensionTextFiles(
  account: AccountOverlaySettings
): ExtensionTextFile[] {
  return [
    {
      path: 'manifest.json',
      label: 'manifest.json',
      content: buildManifestJson(),
    },
    {
      path: 'content.js',
      label: 'content.js (Netflix Overlay)',
      content: buildContentJs(),
    },
    {
      path: 'popup.html',
      label: 'popup.html',
      content: buildPopupHtml(),
    },
    {
      path: 'popup.js',
      label: 'popup.js',
      content: buildPopupJs(),
    },
    {
      path: 'catalog-data.js',
      label: 'catalog-data.js',
      content: buildCatalogDataJs(account),
    },
    {
      path: 'README.txt',
      label: 'README.txt',
      content: buildReadmeTxt(account),
    },
  ];
}

async function renderPngIcon(size: number): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const r = Math.round(size * 0.22);
    ctx.fillStyle = '#0D0D11';
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, r);
    ctx.fill();

    // Inner crimson cinema bar
    const pad = Math.round(size * 0.14);
    ctx.fillStyle = '#E50914';
    ctx.beginPath();
    ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, Math.max(2, Math.round(r * 0.55)));
    ctx.fill();

    // Crisp white FI monogram
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(size * 0.44)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FI', size / 2, size / 2 + size * 0.03);
  }

  return new Promise<Uint8Array>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(new Uint8Array(0));
        return;
      }
      blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)));
    }, 'image/png');
  });
}

export async function downloadChromeExtensionZip(
  account: AccountOverlaySettings
): Promise<void> {
  const textFiles = getChromeExtensionTextFiles(account);
  const [icon16, icon48, icon128] = await Promise.all([
    renderPngIcon(16),
    renderPngIcon(48),
    renderPngIcon(128),
  ]);

  const entries: ZipEntryInput[] = [
    ...textFiles.map((f) => ({ path: f.path, content: f.content })),
    { path: 'icons/icon16.png', content: icon16 },
    { path: 'icons/icon48.png', content: icon48 },
    { path: 'icons/icon128.png', content: icon128 },
  ];

  const zipBlob = buildZipBlob(entries);
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `flixindex-chrome-extension-${account.country.toLowerCase()}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
