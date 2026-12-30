import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  EyeOff,
  Lock,
  Plus,
  RotateCw,
  Search,
  Shield,
  ShieldOff,
  Trash2,
  X,
} from 'lucide-react';
import { downloadVerifiedAegisWindowsZip } from '../utils/downloadAegisWindows';

interface BrowserTab {
  id: string;
  title: string;
  url: string;
  view: 'newtab' | 'audit' | 'compat';
  blockedCount: number;
}

interface ShortcutItem {
  title: string;
  url: string;
}

const INITIAL_TABS: BrowserTab[] = [
  {
    id: 'tab-ntp',
    title: 'New Tab — Aegis',
    url: 'aegis://newtab',
    view: 'newtab',
    blockedCount: 0,
  },
  {
    id: 'tab-audit',
    title: 'Zero-Telemetry Audit',
    url: 'aegis://privacy-audit',
    view: 'audit',
    blockedCount: 19,
  },
  {
    id: 'tab-compat',
    title: 'Web Compatibility',
    url: 'aegis://compatibility',
    view: 'compat',
    blockedCount: 11,
  },
];

const INITIAL_SHORTCUTS: ShortcutItem[] = [
  { title: 'DuckDuckGo', url: 'https://duckduckgo.com' },
  { title: 'GitHub', url: 'https://github.com' },
  { title: 'Arch Wiki', url: 'https://wiki.archlinux.org' },
  { title: 'Wikipedia', url: 'https://en.wikipedia.org' },
  { title: 'Proton', url: 'https://proton.me' },
];

const SEARCH_ENGINES: Record<string, { name: string; base: string }> = {
  ddg: { name: 'DuckDuckGo', base: 'https://duckduckgo.com/?q=' },
  startpage: { name: 'Startpage', base: 'https://www.startpage.com/sp/search?query=' },
  brave: { name: 'Brave Search', base: 'https://search.brave.com/search?q=' },
  qwant: { name: 'Qwant', base: 'https://www.qwant.com/?q=' },
  kagi: { name: 'Kagi', base: 'https://kagi.com/search?q=' },
};

const ZERO_TELEMETRY_MATRIX = [
  {
    layer: 'Aegis CLI Flags',
    mechanism: 'Background networking, component updater, domain reliability, breakpad crash uploads, and hyperlink pings disabled at launch',
    compatibility: 'Full Blink + V8 + WebGPU + VA-API hardware decode',
  },
  {
    layer: 'Enterprise Policy',
    mechanism: 'Topics API, FLEDGE, Ad Measurement, Search Suggest, Spellcheck cloud lookups, and Google Sync locked off',
    compatibility: 'Automatic DNS-over-HTTPS + WebRTC non-proxied UDP guard',
  },
  {
    layer: 'Aegis Shield MV3',
    mechanism: '166 native C++-speed DeclarativeNetRequest rules + automatic utm_*/fbclid/gclid stripping + Sec-GPC: 1 header',
    compatibility: 'Excludes OAuth logins, CDNs, banking & video streaming hosts',
  },
  {
    layer: 'Fingerprint Guard',
    mechanism: 'Neutralizes Battery API & tracker sendBeacon pings, clamps CPU/RAM entropy, applies imperceptible 1-LSB canvas guard',
    compatibility: 'One-click Per-Site Compatibility Mode + Clear Site Data',
  },
];

export const AegisBrowserShowcase: React.FC<{ onBackHome?: () => void }> = ({ onBackHome }) => {
  const [tabs, setTabs] = useState<BrowserTab[]>(INITIAL_TABS);
  const [activeTabId, setActiveTabId] = useState<string>('tab-ntp');
  const [privateMode, setPrivateMode] = useState<boolean>(false);
  const [shieldOpen, setShieldOpen] = useState<boolean>(false);
  const [omniboxText, setOmniboxText] = useState<string>('aegis://newtab');

  // Interactive Shield controls
  const [trackersOn, setTrackersOn] = useState<boolean>(true);
  const [paramsOn, setParamsOn] = useState<boolean>(true);
  const [gpcOn, setGpcOn] = useState<boolean>(true);
  const [fpGuardOn, setFpGuardOn] = useState<boolean>(true);
  const [siteCompatMode, setSiteCompatMode] = useState<boolean>(false);
  const [shieldNotice, setShieldNotice] = useState<string>('');

  // Interactive New Tab controls
  const [engine, setEngine] = useState<string>('ddg');
  const [ntpQuery, setNtpQuery] = useState<string>('');
  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(INITIAL_SHORTCUTS);
  const [addingShortcut, setAddingShortcut] = useState<boolean>(false);
  const [newScTitle, setNewScTitle] = useState<string>('');
  const [newScUrl, setNewScUrl] = useState<string>('');
  const [copiedInstall, setCopiedInstall] = useState<boolean>(false);
  const [downloadingWin, setDownloadingWin] = useState<boolean>(false);
  const [downloadErr, setDownloadErr] = useState<string>('');
  const [platform, setPlatform] = useState<'linux' | 'windows'>(() =>
    typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent || '')
      ? 'windows'
      : 'linux'
  );

  const isPreviewHost =
    typeof window !== 'undefined' && /\.run\.app$/i.test(window.location?.hostname || '');
  const linuxInstallCmd = isPreviewHost
    ? 'tar -xzf ~/Downloads/aegis-browser.tar.gz && bash ./aegis-browser/install.sh'
    : 'curl -fsSL https://goshawk-os.com/download/aegis-browser.tar.gz | tar -xz && bash ./aegis-browser/install.sh';
  const windowsInstallCmd = isPreviewHost
    ? 'Expand-Archive "$env:USERPROFILE\\Downloads\\aegis-browser-windows.zip" "$env:TEMP\\aegis-win" -Force; & "$env:TEMP\\aegis-win\\aegis-browser-windows\\install.ps1"'
    : '$z="$env:TEMP\\aegis-win.zip"; iwr "https://goshawk-os.com/download/aegis-browser-windows.zip" -OutFile $z; Expand-Archive $z "$env:TEMP\\aegis-win" -Force; & "$env:TEMP\\aegis-win\\aegis-browser-windows\\install.ps1"';
  const installCmd = platform === 'windows' ? windowsInstallCmd : linuxInstallCmd;
  const downloadHref =
    platform === 'windows' ? '/download/aegis-browser-windows.zip?v=3' : '/download/aegis-browser.tar.gz';
  const downloadFilename =
    platform === 'windows' ? 'aegis-browser-windows.zip' : 'aegis-browser.tar.gz';

  const handleDownloadClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (platform !== 'windows') return;
    e.preventDefault();
    if (downloadingWin) return;
    setDownloadErr('');
    setDownloadingWin(true);
    try {
      const result = await downloadVerifiedAegisWindowsZip();
      if (!result.ok && result.error) {
        setDownloadErr(result.error);
      }
    } finally {
      setDownloadingWin(false);
    }
  };

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  const totalBlocked = useMemo(
    () => tabs.reduce((acc, t) => acc + t.blockedCount, 0) + (trackersOn ? 142 : 0),
    [tabs, trackersOn]
  );

  const selectTab = (tab: BrowserTab) => {
    setActiveTabId(tab.id);
    setOmniboxText(tab.url);
    setShieldOpen(false);
  };

  const addNewTab = () => {
    const id = `tab-${Date.now()}`;
    const created: BrowserTab = {
      id,
      title: 'New Tab — Aegis',
      url: 'aegis://newtab',
      view: 'newtab',
      blockedCount: 0,
    };
    setTabs((prev) => [...prev, created]);
    setActiveTabId(id);
    setOmniboxText(created.url);
    setShieldOpen(false);
  };

  const closeTab = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tabs.length === 1) return;
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeTabId === id) {
      const fallback = next[next.length - 1];
      setActiveTabId(fallback.id);
      setOmniboxText(fallback.url);
    }
  };

  const navigateActiveView = (view: BrowserTab['view'], title: string, url: string) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, view, title, url } : t))
    );
    setOmniboxText(url);
  };

  const handleOmniboxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = omniboxText.trim();
    if (!raw) return;
    if (raw === 'aegis://newtab') {
      navigateActiveView('newtab', 'New Tab — Aegis', 'aegis://newtab');
      return;
    }
    if (raw === 'aegis://privacy-audit' || raw.includes('privacy')) {
      navigateActiveView('audit', 'Zero-Telemetry Audit', 'aegis://privacy-audit');
      return;
    }
    if (raw === 'aegis://compatibility' || raw.includes('compat')) {
      navigateActiveView('compat', 'Web Compatibility', 'aegis://compatibility');
      return;
    }
    const base = SEARCH_ENGINES[engine]?.base || SEARCH_ENGINES.ddg.base;
    const cleaned = raw.replace(/[?&](utm_[a-z]+|fbclid|gclid|msclkid)=[^&]*/gi, '');
    navigateActiveView('audit', `Search: ${cleaned.slice(0, 22)}`, `${base}${encodeURIComponent(cleaned)}`);
  };

  const handleNtpSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = ntpQuery.trim();
    if (!q) return;
    const base = SEARCH_ENGINES[engine]?.base || SEARCH_ENGINES.ddg.base;
    setOmniboxText(`${base}${encodeURIComponent(q)}`);
    navigateActiveView('audit', `Private Search: ${q.slice(0, 18)}`, `${base}${encodeURIComponent(q)}`);
    setNtpQuery('');
  };

  const handleAddShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    const t = newScTitle.trim();
    let u = newScUrl.trim();
    if (!t || !u) return;
    if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
    setShortcuts((prev) => [...prev, { title: t, url: u }]);
    setNewScTitle('');
    setNewScUrl('');
    setAddingShortcut(false);
  };

  const handleBurnSiteData = () => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, blockedCount: 0 } : t))
    );
    setShieldNotice('Cookies, cache & local storage cleared for current origin.');
    window.setTimeout(() => setShieldNotice(''), 2600);
  };

  const copyInstallCommand = () => {
    navigator.clipboard?.writeText(installCmd).catch(() => {});
    setCopiedInstall(true);
    window.setTimeout(() => setCopiedInstall(false), 2200);
  };

  return (
    <div className="min-h-screen bg-[#05080F] text-[#E6F4FF] selection:bg-[#00F0FF]/25 selection:text-[#00F0FF]">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#05080F]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href={onBackHome ? '#top' : '/'}
            onClick={(e) => {
              if (onBackHome) {
                e.preventDefault();
                onBackHome();
              }
            }}
            className="text-[18px] font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Aegis Browser
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[14px] font-medium text-[#9AB2CC]">
            <a href="#preview" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Live Preview
            </a>
            <a href="#privacy" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Zero Telemetry
            </a>
            <a href="#architecture" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#install" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Install
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={downloadHref}
              download={downloadFilename}
              onClick={handleDownloadClick}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00E5FF] hover:bg-[#3BF0FF] text-[#05080F] text-[13px] font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>
                {platform === 'windows'
                  ? downloadingWin
                    ? 'Preparing ZIP…'
                    : 'Download for Windows'
                  : 'Download Aegis'}
              </span>
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-6xl mx-auto px-6 py-14 space-y-20">
        {/* Hero Proposition + Interactive Browser Frame */}
        <section id="preview" className="space-y-8">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-[#8AA4C2]">
              <span className="text-[#00F0FF] font-semibold">Aegis Core Engine</span>
              <span aria-hidden="true">·</span>
              <span>Zero Telemetry</span>
              <span aria-hidden="true">·</span>
              <span>Full Web Compatibility</span>
              <span aria-hidden="true">·</span>
              <span>Linux, Goshawk OS &amp; Windows 10/11</span>
            </div>
            <h1 className="text-[clamp(2.25rem,4.2vw,3.5rem)] font-bold tracking-[-0.03em] leading-[1.08] text-white [text-wrap:balance]">
              A clean, crisp Aegis browser rebuilt for silence and speed.
            </h1>
            <p className="text-[16px] text-[#A2B8D2] leading-relaxed max-w-2xl">
              Aegis strips out Google telemetry, background pings, and ad-tracking APIs while
              keeping Blink rendering, GPU acceleration, and modern site compatibility intact —
              wrapped in a sharp neon obsidian interface for Linux and Windows.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={downloadHref}
                download={downloadFilename}
                onClick={handleDownloadClick}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00E5FF] hover:bg-[#3BF0FF] text-[#05080F] text-[14px] font-bold transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>
                  {platform === 'windows'
                    ? downloadingWin
                      ? 'Preparing ZIP…'
                      : 'Download for Windows (.zip)'
                    : 'Download for Linux (.tar.gz)'}
                </span>
              </a>
              <button
                type="button"
                onClick={() => setPlatform((p) => (p === 'windows' ? 'linux' : 'windows'))}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/[0.14] hover:border-[#00F0FF]/50 hover:bg-white/[0.04] text-[#D7E8FA] text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {platform === 'windows' ? 'Switch to Linux' : 'Switch to Windows 10/11'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPrivateMode((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/[0.14] hover:border-[#FF2A85]/60 hover:bg-white/[0.04] text-[#D7E8FA] text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <EyeOff className="w-4 h-4 text-[#FF4D9D]" />
                <span>{privateMode ? 'Exit Private Frame' : 'Preview Private Frame'}</span>
              </button>
            </div>
          </div>

          {/* Interactive Neon Obsidian Browser Window */}
          <div
            className={`rounded-xl border transition-colors overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.65)] ${
              privateMode
                ? 'border-[#FF2A85]/45 bg-[#0C0716]'
                : 'border-[#00F0FF]/30 bg-[#070B14]'
            }`}
          >
            {/* Native Tab Strip */}
            <div
              className={`flex items-center justify-between gap-2 px-3 pt-2.5 border-b border-white/[0.07] ${
                privateMode ? 'bg-[#110920]' : 'bg-[#05080F]'
              }`}
            >
              <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 flex-1">
                {tabs.map((tab) => {
                  const isActive = tab.id === activeTab.id;
                  return (
                    <div
                      key={tab.id}
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => selectTab(tab)}
                      className={`group flex items-center gap-2.5 px-3.5 py-2 rounded-t-lg text-[12.5px] font-medium cursor-pointer transition-colors max-w-[210px] shrink-0 border-t border-x ${
                        isActive
                          ? privateMode
                            ? 'bg-[#170E2B] border-[#FF2A85]/50 text-white'
                            : 'bg-[#0B111E] border-[#00F0FF]/45 text-white'
                          : 'bg-transparent border-transparent text-[#859EB8] hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <img src="/aegis.svg" alt="" className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tab.title}</span>
                      {tabs.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => closeTab(tab.id, e)}
                          aria-label={`Close ${tab.title}`}
                          className="p-0.5 rounded hover:bg-white/10 text-[#7D95B2] hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={addNewTab}
                  aria-label="New tab"
                  className="p-1.5 rounded-md text-[#859EB8] hover:text-[#00F0FF] hover:bg-white/[0.05] transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="hidden sm:flex items-center gap-2 pb-2 pr-1 text-[11.5px] text-[#859EB8] shrink-0">
                <span>{privateMode ? 'Private Window' : 'Isolated Profile'}</span>
              </div>
            </div>

            {/* Browser Toolbar & Omnibox */}
            <div
              className={`relative flex items-center gap-2.5 px-3 py-2.5 border-b border-white/[0.08] ${
                privateMode ? 'bg-[#170E2B]' : 'bg-[#0B111E]'
              }`}
            >
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => navigateActiveView('newtab', 'New Tab — Aegis', 'aegis://newtab')}
                  aria-label="Back to New Tab"
                  className="p-1.5 rounded-md text-[#8EA7C4] hover:text-[#00F0FF] hover:bg-white/[0.06] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateActiveView('audit', 'Zero-Telemetry Audit', 'aegis://privacy-audit')}
                  aria-label="Open Privacy Audit"
                  className="p-1.5 rounded-md text-[#8EA7C4] hover:text-[#00F0FF] hover:bg-white/[0.06] cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOmniboxText(activeTab.url)}
                  aria-label="Reload tab"
                  className="p-1.5 rounded-md text-[#8EA7C4] hover:text-[#00F0FF] hover:bg-white/[0.06] cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleOmniboxSubmit} className="flex-1 min-w-0">
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-[#060A13] transition-colors ${
                    privateMode
                      ? 'border-[#FF2A85]/40 focus-within:border-[#FF2A85]'
                      : 'border-[#00F0FF]/25 focus-within:border-[#00F0FF]'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 text-[#00F0FF] shrink-0" />
                  <input
                    type="text"
                    value={omniboxText}
                    onChange={(e) => setOmniboxText(e.target.value)}
                    aria-label="Address bar"
                    className="w-full bg-transparent text-[13px] font-mono text-[#00F0FF] placeholder:text-[#5E7694] outline-none"
                  />
                </div>
              </form>

              {/* Aegis Shield Toolbar Button */}
              <button
                type="button"
                onClick={() => setShieldOpen((o) => !o)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  siteCompatMode
                    ? 'border-[#FF2A85]/50 bg-[#FF2A85]/15 text-[#FF7AB5]'
                    : 'border-[#00F0FF]/50 bg-[#00F0FF]/12 text-[#00F0FF] hover:bg-[#00F0FF]/20'
                }`}
              >
                {siteCompatMode ? <ShieldOff className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
                <span className="font-mono tabular-nums">
                  {siteCompatMode ? 'COMPAT' : activeTab.blockedCount}
                </span>
              </button>

              {/* Interactive Aegis Shield Popover */}
              {shieldOpen && (
                <div className="absolute right-3 top-14 z-20 w-[320px] rounded-xl border border-[#00F0FF]/35 bg-[#070B14] p-4 shadow-[0_16px_50px_rgba(0,0,0,0.85)] space-y-3.5">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src="/aegis.svg" alt="" className="w-7 h-7 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-white">Aegis Shield</div>
                        <div className="text-[11.5px] text-[#8AA4C2] truncate">{activeTab.url}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSiteCompatMode((v) => !v)}
                      className={`px-2.5 py-1 rounded-md border text-[11.5px] font-bold cursor-pointer whitespace-nowrap ${
                        siteCompatMode
                          ? 'border-[#FF2A85]/50 bg-[#FF2A85]/15 text-[#FF7AB5]'
                          : 'border-[#00F0FF]/50 bg-[#00F0FF]/12 text-[#00F0FF]'
                      }`}
                    >
                      {siteCompatMode ? 'Compat Mode' : 'Shields On'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg bg-[#0C1322] border border-white/[0.08] px-3 py-2">
                      <div className="text-[11px] text-[#8AA4C2]">This tab</div>
                      <div className="font-mono tabular-nums text-[18px] font-bold text-[#00F0FF]">
                        {siteCompatMode ? 0 : activeTab.blockedCount}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#0C1322] border border-white/[0.08] px-3 py-2">
                      <div className="text-[11px] text-[#8AA4C2]">Session total</div>
                      <div className="font-mono tabular-nums text-[18px] font-bold text-[#FF5CA8]">
                        {totalBlocked}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-[12.5px]">
                    {[
                      { label: 'Tracker & Ad Blocker', val: trackersOn, set: setTrackersOn },
                      { label: 'Clean URL Parameters', val: paramsOn, set: setParamsOn },
                      { label: 'Global Privacy Control (GPC)', val: gpcOn, set: setGpcOn },
                      { label: 'Fingerprint Guard', val: fpGuardOn, set: setFpGuardOn },
                    ].map((opt) => (
                      <label
                        key={opt.label}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B101D] border border-white/[0.06] cursor-pointer"
                      >
                        <span className="text-[#DCEBFA] font-medium">{opt.label}</span>
                        <input
                          type="checkbox"
                          checked={opt.val}
                          onChange={(e) => opt.set(e.target.checked)}
                          className="accent-[#00F0FF] w-4 h-4 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleBurnSiteData}
                    className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg border border-[#FF2A85]/45 bg-[#FF2A85]/12 hover:bg-[#FF2A85]/22 text-[#FF7AB5] text-[12.5px] font-semibold cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Current Site Data</span>
                  </button>
                  {shieldNotice && (
                    <p className="text-[11.5px] text-[#00F0FF] text-center">{shieldNotice}</p>
                  )}
                </div>
              )}
            </div>

            {/* Browser Viewport */}
            <div className="min-h-[430px] p-6 sm:p-10 bg-[radial-gradient(ellipse_70%_45%_at_50%_-5%,rgba(0,240,255,0.13),transparent_68%),radial-gradient(ellipse_48%_35%_at_88%_95%,rgba(255,42,133,0.09),transparent_68%),#05080F]">
              {activeTab.view === 'newtab' && (
                <div className="max-w-2xl mx-auto space-y-8 py-4">
                  <div className="flex items-center justify-between text-[12.5px] text-[#8AA4C2]">
                    <div className="flex items-center gap-2.5">
                      <img src="/aegis.svg" alt="Aegis" className="w-7 h-7" />
                      <span className="font-bold text-[16px] text-white">Aegis</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="text-[#00F0FF]">{totalBlocked} blocked</span>
                      <span aria-hidden="true">·</span>
                      <span>Zero telemetry</span>
                    </div>
                  </div>

                  <div className="text-center space-y-1.5">
                    <h2 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-white">
                      Private. Crisp. Instant.
                    </h2>
                    <p className="text-[13.5px] text-[#8AA4C2]">
                      Local-only New Tab Page with zero sponsored tiles and zero network pings.
                    </p>
                  </div>

                  <form
                    onSubmit={handleNtpSearch}
                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-1.5 rounded-xl bg-[#0B111E] border border-[#00F0FF]/35 shadow-[0_0_32px_rgba(0,240,255,0.08)]"
                  >
                    <select
                      value={engine}
                      onChange={(e) => setEngine(e.target.value)}
                      aria-label="Private search engine"
                      className="px-3 py-2.5 rounded-lg bg-[#060A13] border border-white/[0.08] text-[#BFEFFF] text-[13px] font-semibold outline-none cursor-pointer"
                    >
                      {Object.entries(SEARCH_ENGINES).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2 flex-1 px-2">
                      <Search className="w-4 h-4 text-[#6B84A3] shrink-0" />
                      <input
                        type="text"
                        value={ntpQuery}
                        onChange={(e) => setNtpQuery(e.target.value)}
                        placeholder="Search privately or enter a web address…"
                        className="w-full py-2 bg-transparent text-[14px] text-white placeholder:text-[#6B84A3] outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-lg bg-[#00E5FF] hover:bg-[#3BF0FF] text-[#05080F] text-[13px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      Search
                    </button>
                  </form>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[#8AA4C2]">Shortcuts</span>
                      <button
                        type="button"
                        onClick={() => setAddingShortcut((v) => !v)}
                        className="text-[12.5px] font-semibold text-[#00F0FF] hover:underline cursor-pointer"
                      >
                        {addingShortcut ? 'Cancel' : 'Add shortcut'}
                      </button>
                    </div>

                    {addingShortcut && (
                      <form
                        onSubmit={handleAddShortcut}
                        className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-lg bg-[#0B111E] border border-[#00F0FF]/30"
                      >
                        <input
                          type="text"
                          value={newScTitle}
                          onChange={(e) => setNewScTitle(e.target.value)}
                          placeholder="Title (e.g. MDN)"
                          className="px-3 py-1.5 rounded-md bg-[#060A13] border border-white/[0.1] text-[13px] text-white outline-none"
                        />
                        <input
                          type="text"
                          value={newScUrl}
                          onChange={(e) => setNewScUrl(e.target.value)}
                          placeholder="https://developer.mozilla.org"
                          className="px-3 py-1.5 rounded-md bg-[#060A13] border border-white/[0.1] text-[13px] text-white outline-none"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-md bg-[#00E5FF] text-[#05080F] text-[13px] font-bold cursor-pointer"
                        >
                          Save Shortcut
                        </button>
                      </form>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {shortcuts.map((sc, idx) => (
                        <button
                          key={`${sc.title}-${idx}`}
                          type="button"
                          onClick={() =>
                            navigateActiveView('compat', sc.title, sc.url)
                          }
                          className="flex flex-col items-center gap-2.5 p-4 rounded-xl bg-[#0B111E]/90 border border-white/[0.08] hover:border-[#00F0FF]/45 hover:-translate-y-0.5 transition-all cursor-pointer"
                        >
                          <span
                            className={`w-9 h-9 rounded-lg flex items-center justify-center font-mono text-[13px] font-bold border ${
                              idx % 2 === 0
                                ? 'bg-[#00F0FF]/10 border-[#00F0FF]/30 text-[#00F0FF]'
                                : 'bg-[#FF2A85]/10 border-[#FF2A85]/30 text-[#FF6BA9]'
                            }`}
                          >
                            {sc.title.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="text-[12.5px] font-medium text-[#E6F4FF] truncate max-w-full">
                            {sc.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab.view === 'audit' && (
                <div className="max-w-3xl mx-auto space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-[22px] font-bold text-white">Zero-Telemetry Verification</h2>
                    <p className="text-[13.5px] text-[#9AB2CC]">
                      Every outbound Google service, background updater, and ad-tracking API is disabled before the first packet leaves your machine.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      { k: 'UMA Metrics & Crash Uploads', v: 'Disabled via policy & --disable-breakpad' },
                      { k: 'Background Networking & Pings', v: 'Disabled via --disable-background-networking --no-pings' },
                      { k: 'Privacy Sandbox (Topics/FLEDGE)', v: 'Disabled in Aegis feature flags & policy' },
                      { k: 'URL Tracking Parameters', v: '35 parameters stripped in native C++ DNR engine' },
                      { k: 'WebRTC Local IP Exposure', v: 'disable_non_proxied_udp (Meet/Discord safe)' },
                      { k: 'Default Search Engine', v: 'DuckDuckGo (zero keystroke suggest leaks)' },
                    ].map((row) => (
                      <div
                        key={row.k}
                        className="p-4 rounded-lg bg-[#0B111E] border border-white/[0.08] space-y-1"
                      >
                        <div className="text-[13px] font-semibold text-white">{row.k}</div>
                        <div className="text-[12px] font-mono text-[#00F0FF]">{row.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab.view === 'compat' && (
                <div className="max-w-3xl mx-auto space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-[22px] font-bold text-white">Privacy Without Breaking the Web</h2>
                    <p className="text-[13.5px] text-[#9AB2CC]">
                      Aegis avoids aggressive breakage hacks — banking, OAuth logins, WebRTC calls, WebGL, and 4K video continue working out of the box.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-[13px]">
                    <div className="p-4 rounded-lg bg-[#0B111E] border border-white/[0.08] space-y-1.5">
                      <div className="font-bold text-white">First-Party Safe</div>
                      <p className="text-[#9AB2CC] leading-relaxed">
                        Tracker blocking targets third-party ad &amp; analytics hosts only, leaving logins, CAPTCHAs, and checkouts intact.
                      </p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#0B111E] border border-white/[0.08] space-y-1.5">
                      <div className="font-bold text-white">1-Click Compat Mode</div>
                      <p className="text-[#9AB2CC] leading-relaxed">
                        Click the Neon Shield button in the toolbar to pause shields for the active domain and reload instantly.
                      </p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#0B111E] border border-white/[0.08] space-y-1.5">
                      <div className="font-bold text-white">Hardware Accelerated</div>
                      <p className="text-[#9AB2CC] leading-relaxed">
                        Native Wayland Ozone support plus VA-API GPU video decoding keeps scrolling crisp and CPU usage low.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Core Capabilities — Asymmetric Editorial Bento */}
        <section id="privacy" className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-[28px] font-bold tracking-tight text-white">
              Engineered for silence, speed, and everyday compatibility
            </h2>
            <p className="text-[15px] text-[#9AB2CC]">
              Every privacy control in Aegis runs natively inside the Aegis engine rather than slowing down pages with heavy JavaScript overlays.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-7 p-6 rounded-xl bg-[#0B111E] border border-white/[0.08] space-y-3">
              <h3 className="text-[17px] font-bold text-white">01. Zero-Telemetry Aegis Core</h3>
              <p className="text-[14px] text-[#A2B8D2] leading-relaxed">
                Runs on a zero-telemetry hardened Blink engine with all Google API keys stripped from the environment, UMA crash reporters disabled, Privacy Sandbox Topics/FLEDGE killed, full Aegis UI branding, and an isolated profile at <code className="text-[#00F0FF] font-mono text-[12.5px]">~/.config/aegis-browser/profile</code>.
              </p>
            </div>
            <div className="md:col-span-5 p-6 rounded-xl bg-[#0B111E] border border-white/[0.08] space-y-3">
              <h3 className="text-[17px] font-bold text-white">02. Native C++ Tracker Shield</h3>
              <p className="text-[14px] text-[#A2B8D2] leading-relaxed">
                Uses native Manifest V3 DeclarativeNetRequest to drop 166 ad, telemetry, and session-recording hosts and strip 35 tracking query parameters before requests ever hit the network.
              </p>
            </div>
            <div className="md:col-span-5 p-6 rounded-xl bg-[#0B111E] border border-white/[0.08] space-y-3">
              <h3 className="text-[17px] font-bold text-white">03. Compatibility-First Fingerprinting Guard</h3>
              <p className="text-[14px] text-[#A2B8D2] leading-relaxed">
                Sends <code className="text-[#00F0FF] font-mono text-[12.5px]">Sec-GPC: 1</code>, blocks battery fingerprinting, clamps CPU/RAM entropy, and protects canvas readback without distorting charts, games, or video calls.
              </p>
            </div>
            <div className="md:col-span-7 p-6 rounded-xl bg-[#0B111E] border border-white/[0.08] space-y-3">
              <h3 className="text-[17px] font-bold text-white">04. Neon Obsidian Frame &amp; Instant New Tab</h3>
              <p className="text-[14px] text-[#A2B8D2] leading-relaxed">
                Pairs a zero-overhead native Aegis dark theme (deep obsidian frame, electric cyan omnibox &amp; toolbar icons, neon magenta private frame) with a local-only New Tab Page that loads in milliseconds.
              </p>
            </div>
          </div>
        </section>

        {/* Architecture Breakdown Table */}
        <section id="architecture" className="space-y-5">
          <h2 className="text-[24px] font-bold tracking-tight text-white">
            Four-Layer Privacy &amp; Compatibility Architecture
          </h2>
          <div className="rounded-xl border border-white/[0.08] bg-[#0B111E] overflow-x-auto">
            <table className="w-full text-left text-[13.5px] border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#8AA4C2] text-[12px]">
                  <th className="py-3.5 px-5 font-semibold">Layer</th>
                  <th className="py-3.5 px-5 font-semibold">Zero-Telemetry Protection</th>
                  <th className="py-3.5 px-5 font-semibold">Compatibility Guarantee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {ZERO_TELEMETRY_MATRIX.map((item) => (
                  <tr key={item.layer}>
                    <td className="py-3.5 px-5 font-semibold text-white whitespace-nowrap">
                      {item.layer}
                    </td>
                    <td className="py-3.5 px-5 text-[#B4C8DF]">{item.mechanism}</td>
                    <td className="py-3.5 px-5 text-[#00F0FF]">{item.compatibility}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Download & Install */}
        <section
          id="install"
          className="rounded-xl border border-[#00F0FF]/30 bg-[#0B111E] p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[22px] font-bold text-white">
                {platform === 'windows'
                  ? 'Install Aegis Browser on Windows 10 & 11'
                  : 'Install Aegis Browser on Linux & Goshawk OS'}
              </h2>
              <p className="text-[14px] text-[#9AB2CC]">
                {platform === 'windows'
                  ? 'Auto-installs the zero-telemetry Aegis Web Engine with full Aegis UI branding, enforces HKCU privacy policies (no Admin UAC required), adds native Start Menu & Desktop icons, and registers in Windows Default Apps.'
                  : 'Includes the hardened launcher, in-browser Aegis UI branding, zero-telemetry policy, Neon Obsidian theme, Aegis Shield MV3 extension, and Start Menu integration.'}
              </p>
            </div>

            <div className="inline-flex items-center rounded-lg bg-[#05080F] border border-white/[0.1] p-1">
              <button
                type="button"
                onClick={() => {
                  setPlatform('linux');
                  setCopiedInstall(false);
                }}
                className={`px-3.5 py-1.5 rounded-md text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  platform === 'linux'
                    ? 'bg-[#00E5FF] text-[#05080F]'
                    : 'text-[#9AB2CC] hover:text-white'
                }`}
              >
                Linux &amp; Goshawk OS
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlatform('windows');
                  setCopiedInstall(false);
                }}
                className={`px-3.5 py-1.5 rounded-md text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  platform === 'windows'
                    ? 'bg-[#00E5FF] text-[#05080F]'
                    : 'text-[#9AB2CC] hover:text-white'
                }`}
              >
                Windows 10 / 11
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="text-[13.5px] text-[#B4C8DF]">
              {platform === 'windows'
                ? 'Extract the ZIP and double-click Install-Aegis.bat, or run the PowerShell command below:'
                : 'Download the standalone archive or run the one-line installer in your terminal:'}
            </div>
            <a
              href={downloadHref}
              download={downloadFilename}
              onClick={handleDownloadClick}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00E5FF] hover:bg-[#3BF0FF] text-[#05080F] text-[14px] font-bold transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {platform === 'windows' && downloadingWin
                  ? 'Preparing ZIP…'
                  : `Download ${downloadFilename}`}
              </span>
            </a>
          </div>

          {downloadErr && (
            <p className="text-[13px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
              {downloadErr}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 rounded-lg bg-[#05080F] border border-white/[0.1] px-4 py-3 font-mono text-[12.5px] text-[#00F0FF] overflow-x-auto">
            <code className="whitespace-nowrap">{installCmd}</code>
            <button
              type="button"
              onClick={copyInstallCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedInstall ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedInstall ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="text-[13px] text-[#8AA4C2]">
            Run <code className="text-white font-mono">aegis</code> to browse,{' '}
            <code className="text-white font-mono">aegis --private</code> for a Neon Private Window, or{' '}
            <code className="text-white font-mono">aegis --diagnostics</code> to verify zero-telemetry status anytime.
            {platform === 'windows' && (
              <span>
                {' '}To remove later, double-click <code className="text-white font-mono">Uninstall-Aegis.bat</code> or uninstall from Windows Settings.
              </span>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.07] py-8 mt-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#7D95B2]">
          <span>Aegis Browser · Built for Goshawk OS, Linux &amp; Windows</span>
          <a href="/" className="hover:text-white transition-colors">
            Return to Goshawk OS
          </a>
        </div>
      </footer>
    </div>
  );
};
