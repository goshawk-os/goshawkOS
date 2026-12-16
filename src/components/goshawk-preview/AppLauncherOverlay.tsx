import React, { useState } from 'react';
import { Power, RotateCcw, Search, Settings } from 'lucide-react';
import { APP_CATALOG, resolveSimIcon, type AllAppsMode, type CCPageId, type WinId } from './types';

interface AppLauncherOverlayProps {
  isSimLight: boolean;
  isSimAlt: boolean;
  isSimPrism?: boolean;
  anchor: 'bottom-center' | 'bottom-left' | 'top-left';
  allAppsMode: AllAppsMode;
  accentHex: string;
  installedAppImages: Array<{ name: string; file: string; icon?: string }>;
  installedAppIds: string[];
  onClose: () => void;
  onFocusWin: (id: WinId) => void;
  onNavigateCC: (page: CCPageId) => void;
  onResetSession: () => void;
  onShowToast: (msg: string) => void;
}

interface LauncherEntry {
  id: string;
  name: string;
  category: string;
  icon: string;
  action: () => void;
}

export const AppLauncherOverlay: React.FC<AppLauncherOverlayProps> = ({
  isSimLight,
  isSimPrism = false,
  anchor,
  allAppsMode,
  accentHex,
  installedAppImages,
  installedAppIds,
  onClose,
  onFocusWin,
  onNavigateCC,
  onResetSession,
  onShowToast,
}) => {
  const [query, setQuery] = useState('');
  const iconMode = isSimPrism ? 'prism' : 'dark';

  const builtInApps: LauncherEntry[] = [
    {
      id: 'condor',
      name: 'Condor App Store',
      category: 'System',
      icon: resolveSimIcon('/goshawk-preview/icons/condor.svg', iconMode),
      action: () => onFocusWin('condor'),
    },
    {
      id: 'dolphin',
      name: 'Dolphin Files',
      category: 'System',
      icon: resolveSimIcon('/goshawk-preview/icons/dolphin.svg', iconMode),
      action: () => onFocusWin('dolphin'),
    },
    {
      id: 'aegis',
      name: 'Aegis Browser',
      category: 'Internet',
      icon: resolveSimIcon('/goshawk-preview/icons/aegis.svg', iconMode),
      action: () => onFocusWin('aegis'),
    },
    {
      id: 'steam',
      name: 'Steam',
      category: 'Gaming',
      icon: resolveSimIcon('/goshawk-preview/icons/steam.svg', iconMode),
      action: () => onFocusWin('steam'),
    },
    {
      id: 'settings',
      name: 'System Settings',
      category: 'System',
      icon: resolveSimIcon('/goshawk-preview/icons/systemsettings.svg', iconMode),
      action: () => {
        onFocusWin('control-centre');
        onNavigateCC('home');
      },
    },
    {
      id: 'kate',
      name: 'Kate Editor',
      category: 'Office',
      icon: resolveSimIcon('/goshawk-preview/icons/okular.svg', iconMode),
      action: () => onFocusWin('wps'),
    },
    {
      id: 'vlc',
      name: 'Raven Media Player',
      category: 'Media',
      icon: resolveSimIcon('/goshawk-preview/icons/raven.svg', iconMode),
      action: () => onFocusWin('vlc'),
    },
    {
      id: 'konsole',
      name: 'Konsole',
      category: 'System',
      icon: resolveSimIcon('/goshawk-preview/icons/konsole.svg', iconMode),
      action: () => onFocusWin('konsole'),
    },
    ...APP_CATALOG.filter((a) => installedAppIds.includes(a.id)).map((a) => ({
      id: a.id,
      name: a.name,
      category: a.category,
      icon: resolveSimIcon(a.icon, iconMode),
      action: () => onShowToast(`Launched ${a.name}`),
    })),
    ...installedAppImages.map((img) => ({
      id: img.file,
      name: img.name,
      category: 'AppImages',
      icon: resolveSimIcon(img.icon || '/goshawk-preview/icons/condor.svg', iconMode),
      action: () => onShowToast(`Launched ${img.name} (${img.file})`),
    })),
  ];

  const q = query.trim().toLowerCase();
  const filtered = builtInApps
    .filter((a) => !q || a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));

  const posClass =
    anchor === 'bottom-left'
      ? 'left-3 bottom-3'
      : anchor === 'top-left'
      ? 'left-3 top-3'
      : 'left-1/2 -translate-x-1/2 bottom-3';

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`absolute ${posClass} z-50 w-[440px] max-w-[92%] border backdrop-blur-2xl shadow-2xl overflow-hidden text-xs ${
        isSimPrism
          ? 'rounded-[14px] bg-[#071122]/90 border-[#00DBFF]/45 text-[#E8FBFF] shadow-[0_20px_54px_rgba(0,0,0,0.75),0_0_24px_rgba(0,219,255,0.2)]'
          : isSimLight
          ? 'rounded-[14px] bg-[#D6D4CE]/95 border-black/15 text-[#181A1E]'
          : 'rounded-[14px] bg-[#171A21]/95 border-white/14 text-white'
      }`}
    >
      <div className="p-3.5 border-b border-current/10">
        <div
          className={`flex items-center gap-2 px-3 py-2 border ${
            isSimPrism
              ? 'rounded-[8px] bg-[#0B1C34]/80 border-[#00DBFF]/35'
              : isSimLight
              ? 'rounded-[8px] bg-white/80 border-black/10'
              : 'rounded-[8px] bg-white/[0.06] border-white/12'
          }`}
        >
          <Search className="w-3.5 h-3.5 opacity-60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, files, or settings..."
            className="w-full bg-transparent outline-none text-xs"
            autoFocus
          />
        </div>
      </div>

      <div className="p-3.5 max-h-[290px] overflow-y-auto">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
            {allAppsMode === 'categories' ? 'Apps by Category' : 'Pinned & Installed Apps'}
          </span>
          <span className="text-[10px] opacity-60">{filtered.length} apps</span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {filtered.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => {
                app.action();
                onClose();
              }}
              className={`p-2 flex flex-col items-center gap-1.5 text-center transition-colors cursor-pointer ${
                isSimPrism
                  ? 'rounded-[9px] hover:bg-[#00DBFF]/15'
                  : isSimLight
                  ? 'rounded-[9px] hover:bg-black/[0.07]'
                  : 'rounded-[9px] hover:bg-white/[0.08]'
              }`}
            >
              <img src={app.icon} alt="" className="w-7 h-7 object-contain" />
              <span className="text-[11px] leading-tight line-clamp-2 font-medium">{app.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        className={`px-3.5 py-2.5 border-t flex items-center justify-between ${
          isSimLight ? 'bg-black/[0.04] border-black/10' : 'bg-white/[0.03] border-white/10'
        }`}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
            style={{ backgroundColor: accentHex }}
          >
            G
          </div>
          <span className="font-semibold text-[11px]">goshawk</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onFocusWin('control-centre');
              onNavigateCC('home');
              onClose();
            }}
            className="p-1.5 rounded-md hover:bg-current/10 cursor-pointer"
            title="System Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onResetSession();
              onClose();
            }}
            className="p-1.5 rounded-md hover:bg-current/10 cursor-pointer"
            title="Restart Preview Session"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onShowToast('Simulated power menu — live PC shuts down cleanly via systemd');
              onClose();
            }}
            className="p-1.5 rounded-md hover:bg-rose-500/20 text-rose-400 cursor-pointer"
            title="Power"
          >
            <Power className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
