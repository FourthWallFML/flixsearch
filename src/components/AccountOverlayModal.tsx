import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Globe,
  LocateFixed,
  Puzzle,
  Subtitles,
  User,
  X,
} from 'lucide-react';
import {
  AUDIO_PREFERENCE_OPTIONS,
  COUNTRY_OPTIONS,
  NETFLIX_CATALOG,
  SUBTITLE_LANGUAGE_OPTIONS,
} from '../data/netflixCatalog';
import {
  AccountOverlaySettings,
  CountryCode,
  MaturityLimit,
} from '../types/catalog';
import {
  downloadChromeExtensionZip,
  getChromeExtensionTextFiles,
} from '../utils/chromeExtensionBuilder';
import {
  detectDefaultAccountSettings,
  matchesAccountOverlay,
} from '../utils/filterCatalog';

interface AccountOverlayModalProps {
  account: AccountOverlaySettings;
  onChange: (next: AccountOverlaySettings) => void;
  initialTab?: 'account' | 'install';
  onClose: () => void;
}

export function AccountOverlayModal({
  account,
  onChange,
  initialTab = 'account',
  onClose,
}: AccountOverlayModalProps) {
  const [activeTab, setActiveTab] = useState<'account' | 'install'>(initialTab);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showFiles, setShowFiles] = useState(false);
  const [selectedFilePath, setSelectedFilePath] = useState('manifest.json');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const matchingCount = useMemo(
    () =>
      NETFLIX_CATALOG.filter((item) => matchesAccountOverlay(item, account))
        .length,
    [account]
  );

  const extensionFiles = useMemo(
    () => getChromeExtensionTextFiles(account),
    [account]
  );

  const activeFile =
    extensionFiles.find((f) => f.path === selectedFilePath) ??
    extensionFiles[0];

  const handleAutoDetect = () => {
    const detected = detectDefaultAccountSettings();
    onChange({
      ...account,
      country: detected.country,
      subtitleLanguage: detected.subtitleLanguage,
    });
  };

  const handleCountryChange = (code: CountryCode) => {
    const info = COUNTRY_OPTIONS.find((c) => c.code === code);
    onChange({
      ...account,
      country: code,
      subtitleLanguage: info ? info.defaultSubtitle : account.subtitleLanguage,
    });
  };

  const handleDownloadExtension = async () => {
    setDownloading(true);
    try {
      await downloadChromeExtensionZip(account);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 3500);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyExtensionsUrl = async () => {
    try {
      await navigator.clipboard.writeText('chrome://extensions');
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-overlay-heading"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#121217] border border-white/[0.12] rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <h2
              id="account-overlay-heading"
              className="text-xl font-display font-bold text-white"
            >
              Netflix Account & Chrome Extension
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Set your country and subtitle preferences, or download the
              ready-to-install Chrome Extension to run FlixIndex directly inside
              Netflix.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tab Switch */}
        <div className="px-6 pt-4">
          <div className="inline-flex items-center gap-1 p-1 bg-[#191920] rounded-lg border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'account'
                  ? 'bg-[#e50914] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Country, Account & Subtitles</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('install')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'install'
                  ? 'bg-[#e50914] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Puzzle className="w-3.5 h-3.5" />
              <span>Chrome Extension</span>
            </button>
          </div>
        </div>

        {activeTab === 'account' ? (
          <div className="p-6 space-y-6">
            {/* Live match readout */}
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.08] text-xs">
              <span className="text-zinc-400">
                Titles currently playable with these account settings
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-white">
                {matchingCount} / {NETFLIX_CATALOG.length}
              </span>
            </div>

            {/* Profile & Region */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="profile-name-input"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Netflix Profile Name
                </label>
                <input
                  id="profile-name-input"
                  type="text"
                  value={account.profileName}
                  onChange={(e) =>
                    onChange({ ...account, profileName: e.target.value })
                  }
                  placeholder="Main Profile"
                  className="w-full px-3 py-2 text-xs bg-[#18181f] border border-white/10 rounded-md text-zinc-100 focus:border-[#e50914] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="country-region-select"
                    className="text-xs font-medium text-zinc-300 flex items-center gap-1.5"
                  >
                    <Globe className="w-3.5 h-3.5 text-zinc-400" />
                    <span>My Country / Region</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoDetect}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white transition-colors"
                  >
                    <LocateFixed className="w-3 h-3" />
                    <span>Auto-detect</span>
                  </button>
                </div>
                <select
                  id="country-region-select"
                  value={account.country}
                  onChange={(e) =>
                    handleCountryChange(e.target.value as CountryCode)
                  }
                  className="w-full px-3 py-2 text-xs bg-[#18181f] border border-white/10 rounded-md text-zinc-100 focus:border-[#e50914] focus:outline-none"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={account.onlyAvailableInCountry}
                onChange={(e) =>
                  onChange({
                    ...account,
                    onlyAvailableInCountry: e.target.checked,
                  })
                }
                className="mt-0.5 accent-[#e50914]"
              />
              <span>
                <strong className="text-zinc-100 font-medium block">
                  Only show movies & series playing in my country
                </strong>
                <span className="text-zinc-500">
                  Hides regionally licensed titles unavailable in{' '}
                  {account.country}.
                </span>
              </span>
            </label>

            {/* Subtitles & Audio Preferences */}
            <div className="pt-4 border-t border-white/[0.08] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="subtitle-lang-select"
                    className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    <Subtitles className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Subtitle Language</span>
                  </label>
                  <select
                    id="subtitle-lang-select"
                    value={account.subtitleLanguage}
                    onChange={(e) =>
                      onChange({
                        ...account,
                        subtitleLanguage: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#18181f] border border-white/10 rounded-md text-zinc-100 focus:border-[#e50914] focus:outline-none"
                  >
                    {SUBTITLE_LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang === 'Any' ? 'Any subtitle language' : lang}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="audio-lang-select"
                    className="block text-xs font-medium text-zinc-300 mb-1.5"
                  >
                    Preferred Audio Track
                  </label>
                  <select
                    id="audio-lang-select"
                    value={account.preferredAudio}
                    onChange={(e) =>
                      onChange({ ...account, preferredAudio: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#18181f] border border-white/10 rounded-md text-zinc-100 focus:border-[#e50914] focus:outline-none"
                  >
                    {AUDIO_PREFERENCE_OPTIONS.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang === 'Original'
                          ? 'Original Audio (recommended)'
                          : `${lang} Dub`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={account.requireSubtitles}
                    onChange={(e) =>
                      onChange({
                        ...account,
                        requireSubtitles: e.target.checked,
                      })
                    }
                    className="accent-[#e50914]"
                  />
                  <span>
                    Only show titles that include{' '}
                    <span className="text-white font-medium">
                      {account.subtitleLanguage}
                    </span>{' '}
                    subtitles
                  </span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={account.includeSDH}
                    onChange={(e) =>
                      onChange({ ...account, includeSDH: e.target.checked })
                    }
                    className="accent-[#e50914]"
                  />
                  <span>Require SDH / Closed Captions (CC)</span>
                </label>

                {account.preferredAudio !== 'Original' && (
                  <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={account.requirePreferredAudio}
                      onChange={(e) =>
                        onChange({
                          ...account,
                          requirePreferredAudio: e.target.checked,
                        })
                      }
                      className="accent-[#e50914]"
                    />
                    <span>
                      Require dubbed audio in{' '}
                      <span className="text-white font-medium">
                        {account.preferredAudio}
                      </span>
                    </span>
                  </label>
                )}
              </div>
            </div>

            {/* Profile Maturity Setting */}
            <div className="pt-4 border-t border-white/[0.08]">
              <span className="block text-xs font-medium text-zinc-300 mb-2">
                Account Profile Maturity Limit
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      value: 'all',
                      label: 'All Titles',
                      sub: 'Up to TV-MA & R',
                    },
                    {
                      value: 'teen',
                      label: 'Teen',
                      sub: 'Up to TV-14 & PG-13',
                    },
                    {
                      value: 'family',
                      label: 'Family',
                      sub: 'PG & TV-PG only',
                    },
                  ] as { value: MaturityLimit; label: string; sub: string }[]
                ).map((opt) => {
                  const active = account.maturityLimit === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onChange({ ...account, maturityLimit: opt.value })
                      }
                      className={`p-3 rounded-lg text-left border transition-colors ${
                        active
                          ? 'bg-[#e50914]/15 border-[#e50914] text-white'
                          : 'bg-[#18181f] border-white/[0.08] text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <span className="block text-xs font-semibold">
                        {opt.label}
                      </span>
                      <span className="block text-[11px] text-zinc-400 mt-0.5">
                        {opt.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('install')}
                className="text-xs text-zinc-400 hover:text-white underline underline-offset-2"
              >
                Download as Chrome Extension →
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-lg bg-[#e50914] hover:bg-[#f6121d] text-white text-xs font-semibold transition-colors"
              >
                Apply to Overlay
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-6">
            {/* Primary Download Call-to-Action */}
            <div className="pb-5 border-b border-white/[0.08] space-y-3">
              <p className="text-xs text-zinc-300 leading-relaxed">
                Download a complete, self-contained{' '}
                <strong className="text-white">Chrome Extension</strong>{' '}
                pre-configured for{' '}
                <span className="font-mono text-zinc-100">
                  {account.country}
                </span>{' '}
                with{' '}
                <span className="font-mono text-zinc-100">
                  {account.subtitleLanguage}
                </span>{' '}
                subtitles. It runs natively inside your signed-in{' '}
                <span className="font-mono text-zinc-100">netflix.com</span>{' '}
                tab, scans titles on your live Netflix page, and lets you filter
                by year, language, actors, and subtitles without leaving
                Netflix.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadExtension}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#e50914] hover:bg-[#f6121d] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {downloaded ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Extension ZIP Downloaded</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>
                        {downloading
                          ? 'Building Extension...'
                          : 'Download Chrome Extension (.zip)'}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyExtensionsUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#1a1a22] hover:bg-[#24242f] text-zinc-200 border border-white/10 text-xs font-medium transition-colors"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied chrome://extensions</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy chrome://extensions</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Plain-English 4-Step Install Guide */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-zinc-200 tracking-wide">
                How to install in Google Chrome (30 seconds)
              </h3>
              <ol className="space-y-2.5 text-xs text-zinc-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono tabular-nums text-[#e50914] font-semibold shrink-0">
                    01.
                  </span>
                  <span>
                    <strong className="text-white">Unzip the file</strong> you
                    just downloaded (double-click it on Mac, or right-click →
                    Extract All on Windows).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono tabular-nums text-[#e50914] font-semibold shrink-0">
                    02.
                  </span>
                  <span>
                    Open a new Chrome tab, paste{' '}
                    <span className="font-mono text-zinc-100">
                      chrome://extensions
                    </span>{' '}
                    into the address bar, and press Enter.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono tabular-nums text-[#e50914] font-semibold shrink-0">
                    03.
                  </span>
                  <span>
                    Turn on <strong className="text-white">Developer mode</strong>{' '}
                    (the toggle in the top-right corner of the page).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono tabular-nums text-[#e50914] font-semibold shrink-0">
                    04.
                  </span>
                  <span>
                    Click <strong className="text-white">Load unpacked</strong>{' '}
                    (top-left), pick the unzipped folder, then open{' '}
                    <span className="font-mono text-zinc-100">netflix.com</span>
                    . A red{' '}
                    <strong className="text-white">FlixIndex Filters</strong>{' '}
                    button will appear in the bottom-right corner (or press{' '}
                    <span className="font-mono text-zinc-100">Alt + F</span>).
                  </span>
                </li>
              </ol>
            </div>

            {/* Collapsible Extension Source Inspector */}
            <div className="pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setShowFiles((prev) => !prev)}
                className="flex items-center justify-between w-full text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                <span>
                  Inspect extension files included in the ZIP (
                  {extensionFiles.length + 3} files)
                </span>
                {showFiles ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showFiles && (
                <div className="mt-3 space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {extensionFiles.map((file) => (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedFilePath(file.path)}
                        className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                          activeFile.path === file.path
                            ? 'bg-zinc-200 text-zinc-950 font-medium'
                            : 'bg-[#191920] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {file.path}
                      </button>
                    ))}
                  </div>
                  <pre className="p-3.5 rounded-lg bg-[#0b0b0e] border border-white/[0.08] text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-56 leading-relaxed">
                    {activeFile.content}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
