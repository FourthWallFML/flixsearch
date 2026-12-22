import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Globe, Search, Subtitles } from 'lucide-react';
import {
  COUNTRY_OPTIONS,
  SUBTITLE_LANGUAGE_OPTIONS,
} from '../data/netflixCatalog';
import {
  AccountOverlaySettings,
  CountryCode,
  StreamingProvider,
} from '../types/catalog';
import {
  getProviderAccentColor,
  shortProviderName,
} from '../utils/streamingProviders';

interface StreamingProviderBarProps {
  account: AccountOverlaySettings;
  onCountryChange: (code: CountryCode) => void;
  onSubtitleChange: (subtitle: string) => void;
  providers: StreamingProvider[];
  selectedProviderIds: number[];
  onToggleProvider: (id: number) => void;
  onClearProviders: () => void;
  onHide?: () => void;
  loadingProviders?: boolean;
  tmdbLiveMode: boolean;
}

const VISIBLE_PROVIDER_COUNT = 10;

export function StreamingProviderBar({
  account,
  onCountryChange,
  onSubtitleChange,
  providers,
  selectedProviderIds,
  onToggleProvider,
  onClearProviders,
  onHide,
  loadingProviders = false,
  tmdbLiveMode,
}: StreamingProviderBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [providerSearch, setProviderSearch] = useState('');

  const { primaryProviders, extraProviders } = useMemo(() => {
    // Keep any currently-selected provider visible in the top row too
    const top = providers.slice(0, VISIBLE_PROVIDER_COUNT);
    const topIds = new Set(top.map((p) => p.id));
    const selectedOutside = providers.filter(
      (p) => !topIds.has(p.id) && selectedProviderIds.includes(p.id)
    );
    const combinedTop = [...top, ...selectedOutside];
    const combinedTopIds = new Set(combinedTop.map((p) => p.id));
    const rest = providers.filter((p) => !combinedTopIds.has(p.id));
    return { primaryProviders: combinedTop, extraProviders: rest };
  }, [providers, selectedProviderIds]);

  const filteredExtraProviders = useMemo(() => {
    const q = providerSearch.trim().toLowerCase();
    if (!q) return extraProviders;
    return extraProviders.filter((p) =>
      shortProviderName(p.name).toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q)
    );
  }, [extraProviders, providerSearch]);

  const allSelected = selectedProviderIds.length === 0;

  return (
    <div className="border-b border-white/[0.08] bg-[#101014] px-4 sm:px-6 py-2.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 flex-1 min-w-0">
          {/* Region & Subtitle Compact Controls */}
          <div className="flex items-center gap-2 pr-3 border-r border-white/[0.08] shrink-0">
            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <label htmlFor="region-select" className="sr-only">
                Country
              </label>
              <select
                id="region-select"
                value={account.country}
                onChange={(e) => onCountryChange(e.target.value as CountryCode)}
                className="bg-[#18181f] border border-white/10 rounded px-2 py-1 text-xs text-zinc-100 focus:border-[#e50914] focus:outline-none"
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            {!tmdbLiveMode && (
              <div className="flex items-center gap-1.5">
                <Subtitles className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <label htmlFor="sub-select" className="sr-only">
                  Subtitles
                </label>
                <select
                  id="sub-select"
                  value={account.subtitleLanguage}
                  onChange={(e) => onSubtitleChange(e.target.value)}
                  className="bg-[#18181f] border border-white/10 rounded px-2 py-1 text-xs text-zinc-100 focus:border-[#e50914] focus:outline-none"
                >
                  {SUBTITLE_LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang === 'Any' ? 'Any subs' : `${lang} subs`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Multi-Select Streaming Services Strip */}
          <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onClearProviders}
              className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                allSelected
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
                  : 'bg-[#16161d] text-zinc-300 border-white/[0.08] hover:border-white/20 hover:text-white'
              }`}
            >
              All Services
            </button>

            {primaryProviders.map((prov) => {
              const active = selectedProviderIds.includes(prov.id);
              const label = shortProviderName(prov.name);
              return (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => onToggleProvider(prov.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#e50914]/15 text-white border-[#e50914] font-medium'
                      : 'bg-[#16161d] text-zinc-300 border-white/[0.08] hover:border-white/20 hover:text-white'
                  }`}
                >
                  {prov.logoUrl ? (
                    <img
                      src={prov.logoUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 rounded-[3px] object-cover shrink-0"
                    />
                  ) : (
                    <span
                      className="w-2 h-2 rounded-[2px] shrink-0"
                      style={{ backgroundColor: getProviderAccentColor(prov.name) }}
                    />
                  )}
                  <span>{label}</span>
                  {active && <Check className="w-3 h-3 text-[#e50914] shrink-0" />}
                </button>
              );
            })}

            {extraProviders.length > 0 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md bg-[#16161d] hover:bg-[#1f1f29] text-zinc-400 hover:text-zinc-100 border border-white/[0.08] transition-colors whitespace-nowrap shrink-0"
              >
                <span>
                  {expanded ? 'Less' : `+${extraProviders.length} more`}
                </span>
                {expanded ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            )}

            {loadingProviders && (
              <span className="text-[11px] text-zinc-500 pl-1">
                Loading {account.country} services…
              </span>
            )}
          </div>
        </div>

        {onHide && (
          <button
            type="button"
            onClick={onHide}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-zinc-400 hover:text-zinc-100 rounded hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
            title="Hide streaming services bar"
          >
            <span>Hide</span>
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Expandable Full Region Provider Picker */}
      {expanded && extraProviders.length > 0 && (
        <div className="pt-2 border-t border-white/[0.06] space-y-2">
          <div className="relative max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={providerSearch}
              onChange={(e) => setProviderSearch(e.target.value)}
              placeholder={`Filter streaming services in ${account.country}…`}
              className="w-full pl-8 pr-3 py-1 text-xs bg-[#17171f] border border-white/10 rounded text-zinc-100 placeholder:text-zinc-500 focus:border-[#e50914] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
            {filteredExtraProviders.map((prov) => {
              const active = selectedProviderIds.includes(prov.id);
              const label = shortProviderName(prov.name);
              return (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => onToggleProvider(prov.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#e50914]/15 text-white border-[#e50914] font-medium'
                      : 'bg-[#16161d] text-zinc-400 border-white/[0.08] hover:border-white/20 hover:text-zinc-100'
                  }`}
                >
                  {prov.logoUrl ? (
                    <img
                      src={prov.logoUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 rounded-[3px] object-cover shrink-0"
                    />
                  ) : (
                    <span
                      className="w-2 h-2 rounded-[2px] shrink-0"
                      style={{
                        backgroundColor: getProviderAccentColor(prov.name),
                      }}
                    />
                  )}
                  <span>{label}</span>
                </button>
              );
            })}
            {filteredExtraProviders.length === 0 && (
              <span className="text-xs text-zinc-500 py-1">
                No streaming services match "{providerSearch}"
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
