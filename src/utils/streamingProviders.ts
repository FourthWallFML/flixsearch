import { StreamingProvider } from '../types/catalog';

// Default provider list displayed before live TMDB region providers load (or in starter mode)
export const FALLBACK_STREAMING_PROVIDERS: StreamingProvider[] = [
  { id: 8, name: 'Netflix', priority: 1 },
  { id: 119, name: 'Amazon Prime Video', priority: 2 },
  { id: 337, name: 'Disney Plus', priority: 3 },
  { id: 1899, name: 'Max', priority: 4 },
  { id: 1855, name: 'VRT MAX', priority: 5 },
  { id: 1856, name: 'VTM GO', priority: 6 },
  { id: 1715, name: 'Streamz', priority: 7 },
  { id: 350, name: 'Apple TV Plus', priority: 8 },
  { id: 1773, name: 'SkyShowtime', priority: 9 },
  { id: 11, name: 'MUBI', priority: 10 },
];

export function shortProviderName(name: string): string {
  const n = name.trim();
  if (/^amazon prime video$/i.test(n)) return 'Prime Video';
  if (/^disney plus$/i.test(n)) return 'Disney+';
  if (/^apple tv plus$/i.test(n)) return 'Apple TV+';
  if (/^max$/i.test(n)) return 'HBO Max';
  if (/^hbo max$/i.test(n)) return 'HBO Max';
  if (/^vrt\s*nu$/i.test(n)) return 'VRT MAX';
  return n;
}

export function getProviderAccentColor(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('netflix')) return '#e50914';
  if (lower.includes('prime')) return '#00a8e1';
  if (lower.includes('disney')) return '#113ccf';
  if (lower.includes('max') && !lower.includes('vrt')) return '#002be7';
  if (lower.includes('vrt')) return '#00d26a';
  if (lower.includes('vtm')) return '#ff2e63';
  if (lower.includes('streamz')) return '#f59e0b';
  if (lower.includes('apple')) return '#e4e4e7';
  if (lower.includes('goplay')) return '#06b6d4';
  if (lower.includes('videoland')) return '#e11d48';
  if (lower.includes('npo')) return '#f97316';
  return '#71717a';
}

export function buildProviderLaunchUrl(
  providerName: string,
  title: string,
  netflixId?: string,
  fallbackWatchLink?: string
): string {
  const q = encodeURIComponent(title);
  const lower = providerName.toLowerCase();

  if (lower.includes('netflix')) {
    if (netflixId && /^\d+$/.test(netflixId)) {
      return `https://www.netflix.com/title/${netflixId}`;
    }
    return `https://www.netflix.com/search?q=${q}`;
  }
  if (lower.includes('prime')) {
    return `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`;
  }
  if (lower.includes('disney')) {
    return `https://www.disneyplus.com/search?q=${q}`;
  }
  if (lower.includes('hbo') || lower === 'max') {
    return `https://play.max.com/search?q=${q}`;
  }
  if (lower.includes('vrt')) {
    return `https://www.vrt.be/vrtmax/zoeken/?q=${q}`;
  }
  if (lower.includes('vtm')) {
    return `https://www.vtmgo.be/vtmgo/zoeken?q=${q}`;
  }
  if (lower.includes('streamz')) {
    return `https://www.streamz.be/streamz/zoeken?q=${q}`;
  }
  if (lower.includes('goplay')) {
    return `https://www.goplay.be/zoeken?q=${q}`;
  }
  if (lower.includes('apple')) {
    return `https://tv.apple.com/search?term=${q}`;
  }
  if (lower.includes('videoland')) {
    return `https://www.videoland.com/zoeken?q=${q}`;
  }
  if (lower.includes('npo')) {
    return `https://npo.nl/start/zoeken?query=${q}`;
  }
  if (lower.includes('skyshowtime')) {
    return `https://www.skyshowtime.com/watch/search?q=${q}`;
  }
  if (lower.includes('viaplay')) {
    return `https://viaplay.com/search?query=${q}`;
  }
  if (lower.includes('canal')) {
    return `https://www.canalplus.com/recherche/?q=${q}`;
  }
  if (lower.includes('mubi')) {
    return `https://mubi.com/en/search/films?query=${q}`;
  }
  if (lower.includes('crunchyroll')) {
    return `https://www.crunchyroll.com/search?q=${q}`;
  }
  if (fallbackWatchLink && fallbackWatchLink.startsWith('https://')) {
    return fallbackWatchLink;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(`${title} ${providerName}`)}`;
}
