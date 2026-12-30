import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  Upload,
  Search,
  RotateCcw,
  Layers,
  Terminal,
  ArrowLeft,
  FolderPlus,
  Image as ImageIcon,
  Type,
  Shield,
  Package,
  FileCode2,
} from 'lucide-react';
import {
  ACCENT_PALETTE,
  CAMO_SCHEMES,
  FINISH_PALETTE,
  KDE_CATEGORY_OPTIONS,
  MISSING_APP_PRESETS,
  VANGUARD_EMBLEMS,
  buildPackInstallerScript,
  buildSingleIconInstallCommand,
  buildVanguardSvg,
  createDefaultIconConfig,
  deriveMonogram,
  sanitizeIconFilename,
  smartClassifyMissingIcon,
  tintUploadedImageDataUrl,
  type VanguardAccentKey,
  type VanguardArtworkMode,
  type VanguardCamoPattern,
  type VanguardChassisShape,
  type VanguardEmblemFinish,
  type VanguardIconConfig,
  type VanguardKdeCategory,
  type VanguardUploadStyle,
} from './vanguardSvgEngine';
import { downloadVerifiedTarGz } from '../../utils/downloadVerifiedArchive';

type StudioTab = 'designer' | 'queue' | 'linux';
type StageBackdrop = 'mtp' | 'plasma-dark' | 'light' | 'grid';

const STORAGE_KEY = 'nato_vanguard_custom_pack_v1';
const LEGACY_STORAGE_KEY = 'british_vanguard_custom_pack_v1';

const SAMPLE_MISSING_LIST = `com.heroicgameslauncher.hgl | Heroic Games Launcher
com.usebottles.bottles | Bottles
org.prismlauncher.PrismLauncher | Prism Launcher
mullvad-vpn | Mullvad VPN
org.kde.kdenlive | Kdenlive
org.qbittorrent.qBittorrent | qBittorrent
signal-desktop | Signal
btop | btop++ Monitor`;

function loadSavedPack(): VanguardIconConfig[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const VanguardIconMakerApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StudioTab>('designer');
  const [config, setConfig] = useState<VanguardIconConfig>(() =>
    createDefaultIconConfig({
      iconName: 'com.heroicgameslauncher.hgl',
      displayName: 'Heroic Games',
      emblemId: 'sa80-rifle',
      subLabel: 'HGL',
    })
  );
  const [savedPack, setSavedPack] = useState<VanguardIconConfig[]>(() => loadSavedPack());
  const [presetSearch, setPresetSearch] = useState('');
  const [emblemSearch, setEmblemSearch] = useState('');
  const [emblemGroup, setEmblemGroup] = useState<'all' | 'military' | 'apps' | 'system'>('all');
  const [backdrop, setBackdrop] = useState<StageBackdrop>('mtp');
  const [batchInput, setBatchInput] = useState('');
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedLinuxCmd, setCopiedLinuxCmd] = useState(false);
  const [copiedSyncCmd, setCopiedSyncCmd] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadingApp, setDownloadingApp] = useState(false);
  const [downloadErr, setDownloadErr] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.title = 'NATO Vanguard Icon Studio — KDE Plasma 6 Missing Icon Maker';
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedPack));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedPack]);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const svgMarkup = useMemo(() => buildVanguardSvg(config, 'bvstage'), [config]);
  const svgDataUri = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`,
    [svgMarkup]
  );

  const singleInstallCmd = useMemo(
    () => buildSingleIconInstallCommand(config, buildVanguardSvg(config)),
    [config]
  );

  const isPreviewHost =
    typeof window !== 'undefined' &&
    !['goshawk-os.com', 'www.goshawk-os.com'].includes(window.location.hostname.toLowerCase());

  const linuxAppInstallCmd = isPreviewHost
    ? `tar -xzf ~/Downloads/nato-vanguard-icon-maker.tar.gz -C /tmp && bash /tmp/nato-vanguard-icon-maker/install-vanguard-icon-studio.sh`
    : `curl -fsSL https://goshawk-os.com/download/nato-vanguard-icon-maker.tar.gz -o /tmp/nv-icon-maker.tar.gz && tar -xzf /tmp/nv-icon-maker.tar.gz -C /tmp && bash /tmp/nato-vanguard-icon-maker/install-vanguard-icon-studio.sh`;

  const updateConfig = useCallback(<K extends keyof VanguardIconConfig>(key: K, value: VanguardIconConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }, []);

  const applyPreset = useCallback((preset: (typeof MISSING_APP_PRESETS)[number]) => {
    setConfig(
      createDefaultIconConfig({
        iconName: preset.iconName,
        displayName: preset.displayName,
        category: preset.category,
        shape: preset.shape ?? 'plate',
        accent: preset.accent ?? 'brass',
        emblemId: preset.emblemId,
        emblemFinish: preset.emblemFinish ?? 'brass',
        subLabel: preset.subLabel ?? '',
        mode: 'emblem',
      })
    );
  }, []);

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const rawUrl = String(reader.result || '');
        if (!rawUrl.startsWith('data:')) return;
        const tinted = await tintUploadedImageDataUrl(rawUrl, config.uploadStyle);
        const derivedName = sanitizeIconFilename(file.name.replace(/\.[^.]+$/, ''));
        setConfig((prev) => ({
          ...prev,
          mode: 'upload',
          uploadDataUrl: rawUrl,
          uploadTintedUrl: tinted,
          iconName: prev.iconName === 'custom-vanguard-icon' ? derivedName : prev.iconName,
        }));
        flashNotice(`Loaded ${file.name} into NATO Vanguard chassis`);
      };
      reader.readAsDataURL(file);
    },
    [config.uploadStyle, flashNotice]
  );

  const handleUploadStyleChange = useCallback(
    async (style: VanguardUploadStyle) => {
      setConfig((prev) => ({ ...prev, uploadStyle: style }));
      if (config.uploadDataUrl) {
        const tinted = await tintUploadedImageDataUrl(config.uploadDataUrl, style);
        setConfig((prev) => ({ ...prev, uploadTintedUrl: tinted }));
      }
    },
    [config.uploadDataUrl]
  );

  const handleSaveToPack = useCallback(() => {
    const cleanName = sanitizeIconFilename(config.iconName);
    const normalized: VanguardIconConfig = { ...config, iconName: cleanName };
    setSavedPack((prev) => {
      const idx = prev.findIndex(
        (item) => item.iconName.toLowerCase() === cleanName.toLowerCase() && item.category === normalized.category
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...normalized, id: prev[idx].id };
        return next;
      }
      return [normalized, ...prev];
    });
    flashNotice(`Saved ${cleanName}.svg to custom pack`);
  }, [config, flashNotice]);

  const handleDownloadSvg = useCallback(
    (target: VanguardIconConfig = config) => {
      const cleanName = sanitizeIconFilename(target.iconName);
      const finalSvg = buildVanguardSvg(target);
      const blob = new Blob([finalSvg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cleanName}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      flashNotice(`Downloaded ${cleanName}.svg`);
    },
    [config, flashNotice]
  );

  const handleDownloadPng = useCallback(() => {
    const cleanName = sanitizeIconFilename(config.iconName);
    const finalSvg = buildVanguardSvg(config);
    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(finalSvg)}`;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 256, 256);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cleanName}-256px.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        flashNotice(`Downloaded ${cleanName}-256px.png`);
      }, 'image/png');
    };
    img.src = svgUrl;
  }, [config, flashNotice]);

  const handleCopyInstallCmd = useCallback(() => {
    navigator.clipboard?.writeText(singleInstallCmd).catch(() => {});
    setCopiedCmd(true);
    flashNotice('Copied one-line KDE install command');
    window.setTimeout(() => setCopiedCmd(false), 2000);
  }, [singleInstallCmd, flashNotice]);

  const handleGenerateBatch = useCallback(() => {
    const lines = batchInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('#') && !s.startsWith('['));
    if (lines.length === 0) return;

    const generated = lines.map((line) => smartClassifyMissingIcon(line));
    setSavedPack((prev) => {
      const map = new Map<string, VanguardIconConfig>();
      for (const item of prev) {
        map.set(`${item.category}:${item.iconName.toLowerCase()}`, item);
      }
      for (const item of generated) {
        map.set(`${item.category}:${item.iconName.toLowerCase()}`, item);
      }
      return Array.from(map.values());
    });
    setBatchInput('');
    flashNotice(`Added ${generated.length} icons to your NATO Vanguard pack`);
  }, [batchInput, flashNotice]);

  const handleDownloadPackInstaller = useCallback(() => {
    const pack = savedPack.length > 0 ? savedPack : [config];
    const script = buildPackInstallerScript(pack);
    const blob = new Blob([script], { type: 'text/x-shellscript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'install-custom-nato-vanguard-icons.sh';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flashNotice(`Exported KDE installer for ${pack.length} icon(s)`);
  }, [savedPack, config, flashNotice]);

  const handleDownloadNativeApp = useCallback(async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setDownloadErr(null);
    setDownloadingApp(true);
    try {
      await downloadVerifiedTarGz('nato-vanguard-icon-maker.tar.gz');
      flashNotice('Downloaded NATO Vanguard Icon Studio for Linux');
    } catch (err) {
      setDownloadErr(err instanceof Error ? err.message : 'Download failed. Please retry.');
    } finally {
      setDownloadingApp(false);
    }
  }, [flashNotice]);

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    if (!q) return MISSING_APP_PRESETS;
    return MISSING_APP_PRESETS.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.iconName.toLowerCase().includes(q) ||
        p.group.toLowerCase().includes(q)
    );
  }, [presetSearch]);

  const filteredEmblems = useMemo(() => {
    const q = emblemSearch.trim().toLowerCase();
    return VANGUARD_EMBLEMS.filter((e) => {
      if (emblemGroup !== 'all' && e.group !== emblemGroup) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.keywords.some((k) => k.includes(q))
      );
    });
  }, [emblemSearch, emblemGroup]);

  const stageBgClass =
    backdrop === 'mtp'
      ? 'bg-cover bg-center'
      : backdrop === 'plasma-dark'
        ? 'bg-[#121711]'
        : backdrop === 'light'
          ? 'bg-[#EAE5D5]'
          : 'bg-[#151B14]';

  const stageStyle =
    backdrop === 'mtp'
      ? { backgroundImage: 'linear-gradient(rgba(10,16,26,0.48), rgba(10,16,26,0.64)), url(/nato-vanguard-preview/vanguard-wallpaper.jpg)' }
      : backdrop === 'grid'
        ? {
            backgroundImage:
              'linear-gradient(45deg, #1E271C 25%, transparent 25%), linear-gradient(-45deg, #1E271C 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1E271C 75%), linear-gradient(-45deg, transparent 75%, #1E271C 75%)',
            backgroundSize: '20px 20px',
            backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
          }
        : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#0D110C] text-[#ECE6D3] antialiased" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-14 border-b border-[#2A3425] bg-[#111610]/95 backdrop-blur-md">
        <div className="max-w-[1520px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <a
              href="/download"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#9CA48E] hover:text-[#ECE6D3] transition-colors whitespace-nowrap shrink-0"
              title="Back to Goshawk OS Downloads"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Downloads</span>
            </a>
            <span className="text-[#3A4634]" aria-hidden="true">/</span>
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <img
                src="/nato-vanguard-preview/apps/nato-vanguard-logo.svg"
                alt="NATO Vanguard"
                className="w-7 h-7 object-contain shrink-0"
              />
              <span
                className="text-[16px] font-bold tracking-tight text-[#F3EDD9] whitespace-nowrap"
                style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                NATO Vanguard Icon Studio
              </span>
            </div>
          </div>

          {/* Zone 2: Clean Single-Line Navigation */}
          <nav aria-label="Workspace navigation" className="hidden md:flex items-center gap-6">
            {(
              [
                ['designer', 'Icon Designer'],
                ['queue', `Missing Queue (${savedPack.length})`],
                ['linux', 'Linux Desktop App'],
              ] as const
            ).map(([id, label]) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative py-1.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#F3EDD9]' : 'text-[#9BA38D] hover:text-[#ECE6D3]'
                  }`}
                >
                  {label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[15px] h-[2px] bg-[#D4A843]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadSvg(config)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4A843] hover:bg-[#E4BB58] text-[#11160F] text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download SVG</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Workspace Tabs */}
      <div className="md:hidden border-b border-[#2A3425] bg-[#111610] px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {(
          [
            ['designer', 'Icon Designer'],
            ['queue', `Missing Queue (${savedPack.length})`],
            ['linux', 'Linux App'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`px-3 py-1.5 rounded-md text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === id
                ? 'bg-[#D4A843]/20 text-[#F3EDD9] border border-[#D4A843]/50'
                : 'text-[#9BA38D]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Live Toast Notice */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg border border-[#D4A843]/60 bg-[#141B12] text-[#F3EDD9] text-[13px] font-medium shadow-xl flex items-center gap-2"
        >
          <Check className="w-4 h-4 text-[#D4A843] shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* WORKSPACE 1: ICON DESIGNER */}
      {activeTab === 'designer' && (
        <main className="flex-1 max-w-[1520px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#263022]">
          {/* Left Column: Missing App Presets & Saved Pack */}
          <aside className="lg:col-span-3 flex flex-col bg-[#111610] min-h-0">
            <div className="p-4 border-b border-[#263022] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2
                  className="text-[14px] font-bold text-[#F3EDD9]"
                  style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
                >
                  Common Missing Apps
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setConfig(
                      createDefaultIconConfig({
                        iconName: 'my-missing-app',
                        displayName: 'My Missing App',
                        mode: 'monogram',
                        monogram: 'MA',
                        subLabel: '',
                      })
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#394633] hover:border-[#D4A843]/60 text-[12px] font-medium text-[#D8C99B] hover:text-[#F3EDD9] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Blank</span>
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#88917B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={presetSearch}
                  onChange={(e) => setPresetSearch(e.target.value)}
                  placeholder="Filter apps or Flatpak IDs..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[#0B0F0A] border border-[#2C3627] focus:border-[#D4A843] focus:outline-none text-[13px] text-[#ECE6D3] placeholder-[#747D68]"
                />
              </div>
            </div>

            <div className="max-h-[340px] lg:max-h-[430px] overflow-y-auto divide-y divide-[#1E271B]">
              {filteredPresets.map((preset) => {
                const isSelected =
                  config.iconName.toLowerCase() === preset.iconName.toLowerCase();
                return (
                  <button
                    key={preset.iconName}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#1D2619]' : 'hover:bg-[#171E14]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#ECE6D3] truncate">
                        {preset.displayName}
                      </div>
                      <div className="text-[11.5px] font-mono text-[#8A927D] truncate">
                        {preset.iconName}
                      </div>
                    </div>
                    <span className="text-[11px] text-[#9BA38D] whitespace-nowrap shrink-0">
                      {preset.group}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Saved Pack Mini-List */}
            <div className="mt-auto border-t border-[#263022] p-4 space-y-2.5 bg-[#0F140E]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#D8C99B]">
                  Saved Custom Pack
                </span>
                <span className="text-[12px] font-mono tabular-nums text-[#9BA38D]">
                  {savedPack.length} icon{savedPack.length === 1 ? '' : 's'}
                </span>
              </div>
              {savedPack.length === 0 ? (
                <p className="text-[12px] text-[#858E78] leading-relaxed">
                  Click <strong className="text-[#D8C99B]">Save to Pack</strong> to collect multiple
                  missing icons and export one KDE installer script.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-[170px] overflow-y-auto pr-1">
                  {savedPack.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 py-1 px-2 rounded-md hover:bg-[#1A2217]"
                    >
                      <button
                        type="button"
                        onClick={() => setConfig(item)}
                        className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                      >
                        <img
                          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildVanguardSvg(item, `th${item.id.slice(-5)}`))}`}
                          alt={item.displayName}
                          className="w-6 h-6 shrink-0"
                        />
                        <span className="text-[12px] text-[#ECE6D3] truncate">
                          {item.iconName}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedPack((prev) => prev.filter((x) => x.id !== item.id))
                        }
                        className="p-1 text-[#858E78] hover:text-[#E35D6E] cursor-pointer"
                        aria-label={`Remove ${item.iconName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {savedPack.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('queue')}
                      className="w-full mt-1 py-1.5 rounded-md border border-[#394633] hover:border-[#D4A843]/60 text-[12px] font-medium text-[#D8C99B] hover:text-[#F3EDD9] transition-colors cursor-pointer"
                    >
                      Manage &amp; Export All ({savedPack.length})
                    </button>
                  )}
                </div>
              )}
            </div>
          </aside>

          {/* Center Column: Dominant Live Inspection Stage */}
          <section className="lg:col-span-5 flex flex-col bg-[#0D110C]">
            {/* Stage Toolbar */}
            <div className="px-5 py-3 border-b border-[#263022] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1
                  className="text-[15px] font-bold text-[#F3EDD9] truncate"
                  style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
                >
                  {config.displayName || 'Untitled Icon'}
                </h1>
                <div className="text-[12px] font-mono text-[#969E88] truncate">
                  {config.category}/{sanitizeIconFilename(config.iconName)}.svg
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#151B13] border border-[#283223]">
                {(
                  [
                    ['mtp', 'MTP'],
                    ['plasma-dark', 'Dark'],
                    ['light', 'Light'],
                    ['grid', 'Grid'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBackdrop(id)}
                    className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      backdrop === id
                        ? 'bg-[#283324] text-[#F3EDD9]'
                        : 'text-[#8F9882] hover:text-[#ECE6D3]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* 256px Live Stage */}
            <div
              className={`relative flex-1 min-h-[310px] flex flex-col items-center justify-center p-8 ${stageBgClass}`}
              style={stageStyle}
            >
              <img
                src={svgDataUri}
                alt={config.displayName}
                className="w-56 h-56 sm:w-64 sm:h-64 object-contain drop-shadow-[0_18px_30px_rgba(0,0,0,0.65)] transition-transform duration-150"
              />
            </div>

            {/* Multi-Size KDE Plasma Legibility Strip */}
            <div className="px-5 py-4 border-t border-[#263022] bg-[#111610] space-y-4">
              <div className="flex items-end justify-between gap-3 overflow-x-auto pb-1">
                {[128, 64, 48, 32, 22].map((sz) => (
                  <div key={sz} className="flex flex-col items-center gap-1.5 shrink-0">
                    <div
                      className="flex items-center justify-center"
                      style={{ width: Math.max(sz, 32), height: Math.max(sz, 32) }}
                    >
                      <img
                        src={svgDataUri}
                        alt={`${sz}px preview`}
                        style={{ width: sz, height: sz }}
                        className="object-contain"
                      />
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-[#8F9882]">
                      {sz}px
                    </span>
                  </div>
                ))}
              </div>

              {/* Live KDE Plasma 6 Taskbar Cohesion Check */}
              <div className="pt-3 border-t border-[#222B1E] space-y-2">
                <div className="text-[11.5px] font-medium text-[#969E88]">
                  KDE Plasma 6 Panel Cohesion Check (sitting alongside NATO Vanguard icons)
                </div>
                <div className="h-11 rounded-md bg-[#232D1F] border border-[#7D8E5D]/60 px-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src="/nato-vanguard-preview/apps/nato-vanguard-logo.svg" alt="" className="w-6 h-6" />
                    <img src="/nato-vanguard-preview/apps/dolphin.svg" alt="" className="w-6 h-6" />
                    <img src="/nato-vanguard-preview/apps/firefox.svg" alt="" className="w-6 h-6" />
                    <img src="/nato-vanguard-preview/apps/konsole.svg" alt="" className="w-6 h-6" />
                    <div className="relative p-1 rounded bg-[#D4AE54]/20 border border-[#D4AE54]/70">
                      <img src={svgDataUri} alt={config.displayName} className="w-6 h-6" />
                    </div>
                    <img src="/nato-vanguard-preview/apps/steam.svg" alt="" className="w-6 h-6" />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#E6C770]">
                    <span>14:30</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveToPack}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#232E1E] hover:bg-[#2E3C28] border border-[#D4A843]/55 text-[#F3EDD9] text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4 text-[#D4A843]" />
                  <span>Save to Pack</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#171E14] hover:bg-[#222B1E] border border-[#323D2D] text-[#ECE6D3] text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-[#C5B386]" />
                  <span>Export PNG</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyInstallCmd}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#171E14] hover:bg-[#222B1E] border border-[#323D2D] text-[#ECE6D3] text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedCmd ? (
                    <Check className="w-4 h-4 text-[#548C5E]" />
                  ) : (
                    <Terminal className="w-4 h-4 text-[#D4A843]" />
                  )}
                  <span>{copiedCmd ? 'Copied Command' : 'Copy KDE Install Cmd'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfig(createDefaultIconConfig())}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[#969E88] hover:text-[#ECE6D3] text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ml-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </section>

          {/* Right Column: Tactical Drafting Inspector */}
          <aside className="lg:col-span-4 bg-[#111610] overflow-y-auto divide-y divide-[#242E20]">
            {/* Section 1: Target Identity */}
            <div className="p-5 space-y-3.5">
              <h3
                className="text-[13.5px] font-bold text-[#F3EDD9]"
                style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                1. Target Icon Identity
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[12px] text-[#9BA38D]">XDG Icon Name (filename)</span>
                  <input
                    type="text"
                    value={config.iconName}
                    onChange={(e) => updateConfig('iconName', e.target.value)}
                    placeholder="e.g. heroic, org.kde.krita"
                    className="w-full px-3 py-1.5 rounded-md bg-[#0B0F0A] border border-[#2C3627] focus:border-[#D4A843] focus:outline-none text-[13px] font-mono text-[#ECE6D3]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] text-[#9BA38D]">App Display Name</span>
                  <input
                    type="text"
                    value={config.displayName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setConfig((prev) => ({
                        ...prev,
                        displayName: val,
                        monogram:
                          prev.mode === 'monogram'
                            ? prev.monogram
                            : deriveMonogram(val, prev.iconName),
                      }));
                    }}
                    placeholder="e.g. Heroic Games"
                    className="w-full px-3 py-1.5 rounded-md bg-[#0B0F0A] border border-[#2C3627] focus:border-[#D4A843] focus:outline-none text-[13px] text-[#ECE6D3]"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[12px] text-[#9BA38D]">KDE Theme Directory</span>
                <select
                  value={config.category}
                  onChange={(e) => {
                    const cat = e.target.value as VanguardKdeCategory;
                    setConfig((prev) => ({
                      ...prev,
                      category: cat,
                      shape: cat === 'scalable/places' ? 'folder' : prev.shape === 'folder' ? 'plate' : prev.shape,
                    }));
                  }}
                  className="w-full px-3 py-1.5 rounded-md bg-[#0B0F0A] border border-[#2C3627] focus:border-[#D4A843] focus:outline-none text-[13px] text-[#ECE6D3]"
                >
                  {KDE_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Section 2: Chassis & Camouflage */}
            <div className="p-5 space-y-4">
              <h3
                className="text-[13.5px] font-bold text-[#F3EDD9]"
                style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                2. Armored Chassis &amp; NATO Camo
              </h3>

              <div className="space-y-1.5">
                <span className="text-[12px] text-[#9BA38D]">Chassis Shape</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ['plate', 'Plate'],
                      ['shield', 'Shield'],
                      ['roundel', 'Roundel'],
                      ['folder', 'Folder'],
                    ] as Array<[VanguardChassisShape, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateConfig('shape', id)}
                      className={`py-1.5 px-2 rounded-md text-[12.5px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                        config.shape === id
                          ? 'bg-[#232E1E] border-[#D4A843] text-[#F3EDD9]'
                          : 'bg-[#0B0F0A] border-[#283223] text-[#9BA38D] hover:text-[#ECE6D3]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-[#9BA38D]">Camouflage Pattern</span>
                  <span className="text-[11.5px] font-mono tabular-nums text-[#8F9882]">
                    {config.camo === 'none' ? 'Off' : `${config.camoOpacity}%`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(Object.keys(CAMO_SCHEMES) as VanguardCamoPattern[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => updateConfig('camo', key)}
                      className={`py-1.5 px-1.5 rounded-md text-[11.5px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                        config.camo === key
                          ? 'bg-[#232E1E] border-[#D4A843] text-[#F3EDD9]'
                          : 'bg-[#0B0F0A] border-[#283223] text-[#9BA38D] hover:text-[#ECE6D3]'
                      }`}
                    >
                      {key === 'mtp'
                        ? 'MTP'
                        : key === 'dpm'
                          ? 'Wood'
                          : key === 'desert'
                            ? 'Tan'
                            : key === 'night'
                              ? 'Naval'
                              : 'Solid'}
                    </button>
                  ))}
                </div>
                {config.camo !== 'none' && (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={config.camoOpacity}
                    onChange={(e) => updateConfig('camoOpacity', Number(e.target.value))}
                    className="w-full accent-[#D4A843] cursor-pointer mt-1"
                    aria-label="Camouflage opacity"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <span className="text-[12px] text-[#9BA38D]">Regimental Trim Accent</span>
                <div className="flex flex-wrap items-center gap-2">
                  {(Object.keys(ACCENT_PALETTE) as VanguardAccentKey[]).map((key) => {
                    const swatch = ACCENT_PALETTE[key];
                    const active = config.accent === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updateConfig('accent', key)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#232E1E] border-[#D4A843] text-[#F3EDD9]'
                            : 'bg-[#0B0F0A] border-[#283223] text-[#9BA38D] hover:text-[#ECE6D3]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-sm shrink-0 border border-black/40"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span>{swatch.label.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-[12.5px] text-[#D8C99B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.rivets}
                    onChange={(e) => updateConfig('rivets', e.target.checked)}
                    className="accent-[#D4A843] rounded"
                  />
                  <span>Hex Rivets</span>
                </label>
                <label className="inline-flex items-center gap-2 text-[12.5px] text-[#D8C99B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.broadArrow}
                    onChange={(e) => updateConfig('broadArrow', e.target.checked)}
                    className="accent-[#D4A843] rounded"
                  />
                  <span>Broad Arrow (↑)</span>
                </label>
                <label className="inline-flex items-center gap-2 text-[12.5px] text-[#D8C99B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.sheen}
                    onChange={(e) => updateConfig('sheen', e.target.checked)}
                    className="accent-[#D4A843] rounded"
                  />
                  <span>Armor Sheen</span>
                </label>
              </div>
            </div>

            {/* Section 3: Center Artwork */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3
                  className="text-[13.5px] font-bold text-[#F3EDD9]"
                  style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
                >
                  3. Center Insignia &amp; Artwork
                </h3>
              </div>

              {/* Mode Switcher */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0F0A] border border-[#283223]">
                {(
                  [
                    ['emblem', 'Emblem', Shield],
                    ['monogram', 'Monogram', Type],
                    ['upload', 'Convert File', Upload],
                  ] as Array<[VanguardArtworkMode, string, React.FC<{ className?: string }>]>
                ).map(([id, label, IconComp]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updateConfig('mode', id)}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      config.mode === id
                        ? 'bg-[#253120] text-[#F3EDD9]'
                        : 'text-[#8F9882] hover:text-[#ECE6D3]'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* Mode A: Emblem Library */}
              {config.mode === 'emblem' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-[#88917B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={emblemSearch}
                        onChange={(e) => setEmblemSearch(e.target.value)}
                        placeholder="Search weapons, insignia, apps..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#0B0F0A] border border-[#2C3627] focus:border-[#D4A843] focus:outline-none text-[12.5px] text-[#ECE6D3] placeholder-[#747D68]"
                      />
                    </div>
                    <select
                      value={emblemGroup}
                      onChange={(e) => setEmblemGroup(e.target.value as typeof emblemGroup)}
                      className="px-2 py-1.5 rounded-md bg-[#0B0F0A] border border-[#2C3627] text-[12px] text-[#D8C99B]"
                      aria-label="Filter emblem group"
                    >
                      <option value="all">All ({VANGUARD_EMBLEMS.length})</option>
                      <option value="military">Military</option>
                      <option value="apps">Apps</option>
                      <option value="system">System</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 max-h-[210px] overflow-y-auto pr-1">
                    {filteredEmblems.map((emb) => {
                      const selected = config.emblemId === emb.id;
                      const previewSvg = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
                        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${emb.render('#D4A843', '#D8C99B')}</svg>`
                      )}`;
                      return (
                        <button
                          key={emb.id}
                          type="button"
                          onClick={() => updateConfig('emblemId', emb.id)}
                          title={emb.name}
                          className={`p-2 rounded-md border flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#232E1E] border-[#D4A843] text-[#F3EDD9]'
                              : 'bg-[#0B0F0A] border-[#242E20] hover:border-[#495941] text-[#9BA38D]'
                          }`}
                        >
                          <img src={previewSvg} alt={emb.name} className="w-8 h-8 object-contain" />
                          <span className="text-[10px] leading-tight text-center truncate w-full">
                            {emb.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mode B: Stencil Monogram */}
              {config.mode === 'monogram' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[12px] text-[#9BA38D]">Callsign (1–4 chars)</span>
                      <input
                        type="text"
                        maxLength={4}
                        value={config.monogram}
                        onChange={(e) => updateConfig('monogram', e.target.value.toUpperCase())}
                        className="w-full px-3 py-1.5 rounded-md bg-[#0B0F0A] border border-[#2C3627] focus:border-[#D4A843] focus:outline-none text-[14px] font-mono font-bold uppercase tracking-widest text-[#ECE6D3]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[12px] text-[#9BA38D]">
                        Font Size ({config.monogramSize}px)
                      </span>
                      <input
                        type="range"
                        min={22}
                        max={46}
                        value={config.monogramSize}
                        onChange={(e) => updateConfig('monogramSize', Number(e.target.value))}
                        className="w-full accent-[#D4A843] mt-2 cursor-pointer"
                      />
                    </label>
                  </div>
                  <label className="inline-flex items-center gap-2 text-[12.5px] text-[#D8C99B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.rankBars}
                      onChange={(e) => updateConfig('rankBars', e.target.checked)}
                      className="accent-[#D4A843]"
                    />
                    <span>Show Stencil Framing Bars</span>
                  </label>
                </div>
              )}

              {/* Mode C: Upload Existing Icon to Convert */}
              {config.mode === 'upload' && (
                <div className="space-y-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/svg+xml,image/webp,image/x-icon,image/jpeg"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadFile(f);
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-5 px-4 rounded-lg border border-dashed border-[#4E5E44] hover:border-[#D4A843] bg-[#0B0F0A] text-center space-y-1.5 transition-colors cursor-pointer"
                  >
                    <Upload className="w-5 h-5 text-[#D4A843] mx-auto" />
                    <div className="text-[13px] font-semibold text-[#ECE6D3]">
                      {config.uploadDataUrl
                        ? 'Replace Existing App Icon (.png / .svg)'
                        : 'Upload App Icon (.png, .svg, .webp)'}
                    </div>
                    <div className="text-[11.5px] text-[#8A927D]">
                      Embeds directly inside the NATO Vanguard plate for KDE Plasma 6
                    </div>
                  </button>

                  <div className="space-y-1.5">
                    <span className="text-[12px] text-[#9BA38D]">Color Treatment</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          ['brass', 'Brass'],
                          ['khaki', 'Khaki'],
                          ['stencil', 'Stencil'],
                          ['original', 'Original'],
                        ] as Array<[VanguardUploadStyle, string]>
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleUploadStyleChange(id)}
                          className={`py-1.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer ${
                            config.uploadStyle === id
                              ? 'bg-[#232E1E] border-[#D4A843] text-[#F3EDD9]'
                              : 'bg-[#0B0F0A] border-[#283223] text-[#9BA38D]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Artwork Finish, Scale, Offset, Sub-Label */}
              <div className="pt-3 border-t border-[#222B1E] space-y-3">
                {config.mode !== 'upload' && (
                  <div className="space-y-1.5">
                    <span className="text-[12px] text-[#9BA38D]">Insignia Finish</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(Object.keys(FINISH_PALETTE) as VanguardEmblemFinish[]).map((key) => {
                        const fin = FINISH_PALETTE[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => updateConfig('emblemFinish', key)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium border cursor-pointer ${
                              config.emblemFinish === key
                                ? 'bg-[#232E1E] border-[#D4A843] text-[#F3EDD9]'
                                : 'bg-[#0B0F0A] border-[#283223] text-[#9BA38D]'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-sm"
                              style={{ backgroundColor: fin.previewHex }}
                            />
                            <span>{fin.label.split(' ')[0]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[12px]">
                      <span className="text-[#9BA38D]">Scale</span>
                      <span className="font-mono tabular-nums text-[#D8C99B]">
                        {config.artworkScale}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={135}
                      value={config.artworkScale}
                      onChange={(e) => updateConfig('artworkScale', Number(e.target.value))}
                      className="w-full accent-[#D4A843] cursor-pointer"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[12px]">
                      <span className="text-[#9BA38D]">Vertical Shift</span>
                      <span className="font-mono tabular-nums text-[#D8C99B]">
                        {config.artworkOffsetY > 0
                          ? `+${config.artworkOffsetY}`
                          : config.artworkOffsetY}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-14}
                      max={14}
                      value={config.artworkOffsetY}
                      onChange={(e) => updateConfig('artworkOffsetY', Number(e.target.value))}
                      className="w-full accent-[#D4A843] cursor-pointer"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[12px] text-[#9BA38D]">
                    Optional Bottom Stencil Tag (0–5 chars, replaces Broad Arrow)
                  </span>
                  <input
                    type="text"
                    maxLength={5}
                    value={config.subLabel}
                    onChange={(e) => updateConfig('subLabel', e.target.value.toUpperCase())}
                    placeholder="Leave blank for Broad Arrow ↑"
                    className="w-full px-3 py-1.5 rounded-md bg-[#0B0F0A] border border-[#2C3627] focus:border-[#D4A843] focus:outline-none text-[13px] font-mono uppercase text-[#ECE6D3] placeholder-[#6B745F]"
                  />
                </label>
              </div>
            </div>
          </aside>
        </main>
      )}

      {/* WORKSPACE 2: MISSING APP BATCH QUEUE */}
      {activeTab === 'queue' && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#263022] pb-5">
            <div className="space-y-1 max-w-2xl">
              <h1
                className="text-[24px] font-bold text-[#F3EDD9]"
                style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                Batch Missing Icon Queue
              </h1>
              <p className="text-[14px] text-[#A2AA94]">
                Paste missing icon names from your KDE Plasma 6 system (or from{' '}
                <code className="font-mono text-[#E6C365]">nato-vanguard-sync --list-missing</code>
                ), auto-generate matching NATO Vanguard icons, tweak any individual icon in the
                designer, and export a single KDE Plasma 6 installer script.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPackInstaller}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4A843] hover:bg-[#E4BB58] text-[#11160F] text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileCode2 className="w-4 h-4" />
                <span>
                  Download KDE Installer ({savedPack.length > 0 ? savedPack.length : 1})
                </span>
              </button>
              {savedPack.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedPack([]);
                    flashNotice('Cleared saved custom pack');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#3A4634] hover:border-[#C83244] text-[#B8BDA8] hover:text-[#F06A7A] text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear Pack</span>
                </button>
              )}
            </div>
          </div>

          {/* Batch Paste Input */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <label htmlFor="batch-missing-input" className="text-[13.5px] font-semibold text-[#F3EDD9]">
                  Paste Missing Icon Names (one per line)
                </label>
                <button
                  type="button"
                  onClick={() => setBatchInput(SAMPLE_MISSING_LIST)}
                  className="text-[12px] font-medium text-[#D4A843] hover:underline cursor-pointer"
                >
                  Load Example List
                </button>
              </div>
              <textarea
                id="batch-missing-input"
                rows={8}
                value={batchInput}
                onChange={(e) => setBatchInput(e.target.value)}
                placeholder={'com.heroicgameslauncher.hgl | Heroic Games\nmullvad-vpn | Mullvad VPN\norg.kde.kdenlive\nfolder-projects'}
                className="w-full p-3.5 rounded-lg bg-[#0B0F0A] border border-[#2C3627] focus:border-[#D4A843] focus:outline-none text-[13px] font-mono text-[#ECE6D3] placeholder-[#6B745F]"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] text-[#8F9882]">
                  Supports <code className="font-mono text-[#C5B386]">icon-name</code> or{' '}
                  <code className="font-mono text-[#C5B386]">icon-name | App Label</code>
                </span>
                <button
                  type="button"
                  onClick={handleGenerateBatch}
                  disabled={!batchInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#232E1E] hover:bg-[#2F3D28] disabled:opacity-45 border border-[#D4A843]/55 text-[#F3EDD9] text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-[#D4A843]" />
                  <span>Auto-Generate Icons</span>
                </button>
              </div>

              <div className="pt-3 border-t border-[#242E20] space-y-2">
                <div className="text-[12.5px] font-semibold text-[#D8C99B]">
                  Find missing icons on your Linux PC
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0B0F0A] border border-[#2C3627] px-3 py-2 font-mono text-[12px] text-[#E6C365]">
                  <code className="truncate">nato-vanguard-sync --list-missing</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText('nato-vanguard-sync --list-missing').catch(() => {});
                      setCopiedSyncCmd(true);
                      window.setTimeout(() => setCopiedSyncCmd(false), 1800);
                    }}
                    className="p-1.5 rounded bg-[#1B2317] hover:bg-[#273222] text-[#ECE6D3] shrink-0 cursor-pointer"
                    aria-label="Copy sync command"
                  >
                    {copiedSyncCmd ? <Check className="w-3.5 h-3.5 text-[#548C5E]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Generated Pack Grid */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#F3EDD9]">
                  Your Custom NATO Vanguard Pack
                </h2>
                <span className="text-[12.5px] font-mono tabular-nums text-[#9BA38D]">
                  {savedPack.length} ready to install
                </span>
              </div>

              {savedPack.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#33402D] bg-[#111610] p-10 text-center space-y-3">
                  <Layers className="w-7 h-7 text-[#8A927D] mx-auto" />
                  <div className="text-[14px] font-semibold text-[#ECE6D3]">
                    No custom icons in your pack yet
                  </div>
                  <p className="text-[13px] text-[#969E88] max-w-md mx-auto">
                    Paste missing icon names on the left, or save an icon from the Icon Designer to
                    build a downloadable KDE Plasma 6 install script.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('designer')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#232E1E] border border-[#D4A843]/55 text-[#F3EDD9] text-[13px] font-semibold cursor-pointer"
                  >
                    <span>Open Icon Designer</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedPack.map((item) => {
                    const thumb = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
                      buildVanguardSvg(item, `q${item.id.slice(-6)}`)
                    )}`;
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-lg border border-[#2A3425] bg-[#121811] flex items-center gap-3.5"
                      >
                        <img
                          src={thumb}
                          alt={item.displayName}
                          className="w-14 h-14 object-contain shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-[13.5px] font-semibold text-[#F3EDD9] truncate">
                            {item.displayName}
                          </div>
                          <div className="text-[11.5px] font-mono text-[#969E88] truncate">
                            {item.iconName}.svg
                          </div>
                          <div className="text-[11px] text-[#7D8772] truncate">
                            {item.category}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setConfig(item);
                              setActiveTab('designer');
                            }}
                            className="px-2.5 py-1 rounded bg-[#212B1C] hover:bg-[#2E3C28] text-[11.5px] font-medium text-[#F3EDD9] cursor-pointer"
                          >
                            Edit
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDownloadSvg(item)}
                              className="p-1.5 rounded bg-[#182015] hover:bg-[#253020] text-[#D8C99B] cursor-pointer"
                              title="Download SVG"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSavedPack((prev) => prev.filter((x) => x.id !== item.id))
                              }
                              className="p-1.5 rounded bg-[#182015] hover:bg-[#311A1E] text-[#969E88] hover:text-[#F06A7A] cursor-pointer"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </main>
      )}

      {/* WORKSPACE 3: NATIVE LINUX KDE PLASMA 6 DESKTOP APP */}
      {activeTab === 'linux' && (
        <main className="flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-10 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-b border-[#263022] pb-8">
            <div className="lg:col-span-7 space-y-4">
              <div className="text-[12.5px] font-medium text-[#D4A843]">
                Native Linux Desktop Utility · Zero Root Required · KDE Plasma 6
              </div>
              <h1
                className="text-[28px] sm:text-[32px] font-bold text-[#F3EDD9] leading-tight"
                style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
              >
                NATO Vanguard Icon Studio for Linux
              </h1>
              <p className="text-[15px] text-[#AEB6A0] leading-relaxed">
                Install this lightweight local app right into your KDE Plasma 6 Application
                Launcher. It automatically scans every installed <code className="font-mono text-[#E6C365]">.desktop</code>{' '}
                app, Flatpak, Snap, Wine app, and System Settings module on your PC, lists every
                icon missing from <strong className="text-[#F3EDD9]">Nato-Vanguard</strong>,
                lets you craft or convert icons in one click, and writes them straight into your
                icon theme with automatic Plasma cache refresh.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="/download/nato-vanguard-icon-maker.tar.gz"
                  download="nato-vanguard-icon-maker.tar.gz"
                  onClick={handleDownloadNativeApp}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4A843] hover:bg-[#E4BB58] text-[#11160F] text-[13.5px] font-bold transition-colors whitespace-nowrap"
                >
                  <Package className="w-4 h-4" />
                  <span>
                    {downloadingApp
                      ? 'Preparing archive…'
                      : 'Download Linux App (.tar.gz)'}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => setActiveTab('designer')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#3A4634] hover:border-[#D4A843]/60 text-[#ECE6D3] text-[13.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Use Web Designer Instead</span>
                </button>
              </div>

              {downloadErr && (
                <p className="text-[13px] text-[#F06A7A] bg-[#2D1418] border border-[#C83244]/50 rounded-lg px-3.5 py-2">
                  {downloadErr}
                </p>
              )}
            </div>

            <div className="lg:col-span-5 rounded-lg border border-[#2C3627] bg-[#121811] p-5 space-y-3.5">
              <div className="text-[13.5px] font-bold text-[#F3EDD9]">
                What the Local Linux App Does
              </div>
              <ul className="space-y-2.5 text-[13px] text-[#B5BCA7]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D4A843] shrink-0 mt-0.5" />
                  <span>
                    Scans <code className="font-mono text-[#D8C99B]">/usr/share/applications</code>,
                    Flatpak, Snap, local launchers &amp; KDE System Settings KCMs live.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D4A843] shrink-0 mt-0.5" />
                  <span>
                    Shows every missing icon side-by-side with its current fallback icon so you can
                    re-skin it or assign an allied NATO emblem.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D4A843] shrink-0 mt-0.5" />
                  <span>
                    Saves directly into <code className="font-mono text-[#D8C99B]">Nato-Vanguard</code>{' '}
                    and runs <code className="font-mono text-[#D8C99B]">gtk-update-icon-cache</code>{' '}
                    &amp; <code className="font-mono text-[#D8C99B]">kbuildsycoca6</code> automatically.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D4A843] shrink-0 mt-0.5" />
                  <span>
                    Zero pip packages needed — pure Python 3 stdlib backend + desktop launcher entry.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="space-y-3">
            <h2
              className="text-[16px] font-bold text-[#F3EDD9]"
              style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
            >
              Install on KDE Plasma 6 / Goshawk OS
            </h2>
            <p className="text-[13.5px] text-[#A2AA94]">
              {isPreviewHost
                ? 'Click Download Linux App above, then run this command in Konsole (adds "NATO Vanguard Icon Studio" to your Application Launcher):'
                : 'Run this single command in Konsole (installs cleanly into ~/.local with no sudo required):'}
            </p>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-[#0A0E09] border border-[#D4A843]/35 px-4 py-3 font-mono text-[12.5px] text-[#E6C365] overflow-x-auto">
              <code className="whitespace-nowrap">{linuxAppInstallCmd}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(linuxAppInstallCmd).catch(() => {});
                  setCopiedLinuxCmd(true);
                  flashNotice('Copied Linux installer command');
                  window.setTimeout(() => setCopiedLinuxCmd(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1E281B] hover:bg-[#2A3725] text-[#F3EDD9] text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
              >
                {copiedLinuxCmd ? <Check className="w-3.5 h-3.5 text-[#548C5E]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLinuxCmd ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </main>
      )}
    </div>
  );
};

export default VanguardIconMakerApp;
