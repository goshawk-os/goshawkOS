import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import { APP_CATALOG, resolveSimIcon, type CCPageId, type WinId } from './types';

interface LaunchpadOverlayProps {
  isSimLight: boolean;
  isSimPrism?: boolean;
  installedAppImages: Array<{ name: string; file: string; icon?: string }>;
  installedAppIds: string[];
  onClose: () => void;
  onFocusWin: (id: WinId) => void;
  onNavigateCC: (page: CCPageId) => void;
  onShowToast: (msg: string) => void;
}

export const LaunchpadOverlay: React.FC<LaunchpadOverlayProps> = ({
  isSimLight,
  isSimPrism = false,
  installedAppImages,
  installedAppIds,
  onClose,
  onFocusWin,
  onNavigateCC,
  onShowToast,
}) => {
  const [query, setQuery] = useState('');
  const iconMode = isSimPrism
    ? 'prism'
    : isSimLight
    ? 'coast-light'
    : 'coast-dark';

  const items = [
    { id: 'dolphin', name: 'Files', icon: resolveSimIcon('/goshawk-preview/icons/dolphin.svg', iconMode), run: () => onFocusWin('dolphin') },
    { id: 'aegis', name: 'Aegis', icon: resolveSimIcon('/goshawk-preview/icons/aegis.svg', iconMode), run: () => onFocusWin('aegis') },
    { id: 'condor', name: 'Condor', icon: resolveSimIcon('/goshawk-preview/icons/condor.svg', iconMode), run: () => onFocusWin('condor') },
    { id: 'steam', name: 'Steam', icon: resolveSimIcon('/goshawk-preview/icons/steam.svg', iconMode), run: () => onFocusWin('steam') },
    {
      id: 'settings',
      name: 'Settings',
      icon: resolveSimIcon('/goshawk-preview/icons/systemsettings.svg', iconMode),
      run: () => {
        onFocusWin('control-centre');
        onNavigateCC('home');
      },
    },
    { id: 'kate', name: 'Kate', icon: resolveSimIcon('/goshawk-preview/icons/okular.svg', iconMode), run: () => onFocusWin('wps') },
    { id: 'vlc', name: 'Raven', icon: resolveSimIcon('/goshawk-preview/icons/raven.svg', iconMode), run: () => onFocusWin('vlc') },
    { id: 'konsole', name: 'Konsole', icon: resolveSimIcon('/goshawk-preview/icons/konsole.svg', iconMode), run: () => onFocusWin('konsole') },
    ...APP_CATALOG.filter((a) => installedAppIds.includes(a.id)).map((a) => ({
      id: a.id,
      name: a.name,
      icon: resolveSimIcon(a.icon, iconMode),
      run: () => onShowToast(`Launched ${a.name}`),
    })),
    ...installedAppImages.map((img) => ({
      id: img.file,
      name: img.name,
      icon: resolveSimIcon(img.icon || '/goshawk-preview/icons/condor.svg', iconMode),
      run: () => onShowToast(`Launched ${img.name}`),
    })),
  ].filter((a) => !query.trim() || a.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div
      onClick={onClose}
      className={`absolute inset-0 z-50 backdrop-blur-2xl flex flex-col items-center p-6 ${
        isSimPrism
          ? 'bg-[#040B18]/82 text-[#E8FBFF]'
          : isSimLight
          ? 'bg-white/75 text-[#111827]'
          : 'bg-[#0B0F17]/82 text-white'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl flex flex-col items-center gap-6"
      >
        <div className="w-full flex items-center justify-between gap-3">
          <div className="w-8" />
          <div
            className={`w-72 flex items-center gap-2 px-3 py-1.5 border ${
              isSimPrism
                ? 'rounded-full bg-[#09182E]/85 border-[#00DBFF]/45 shadow-[0_0_16px_rgba(0,219,255,0.2)]'
                : isSimLight
                ? 'rounded-full bg-white/80 border-black/15'
                : 'rounded-full bg-white/10 border-white/15'
            }`}
          >
            <Search className={`w-3.5 h-3.5 ${isSimPrism ? 'text-[#00DBFF]' : 'opacity-60'}`} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Goshawk App Grid"
              className="w-full bg-transparent outline-none text-xs"
              autoFocus
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-current/10 cursor-pointer"
            aria-label="Close App Grid"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="w-full grid grid-cols-4 sm:grid-cols-5 gap-4">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.run();
                onClose();
              }}
              className={`group flex flex-col items-center gap-2 p-2.5 transition-all cursor-pointer ${
                isSimPrism
                  ? 'rounded-2xl hover:bg-[#00DBFF]/14'
                  : 'rounded-2xl hover:bg-current/10'
              }`}
            >
              <img
                src={item.icon}
                alt=""
                className="w-11 h-11 object-contain transition-transform duration-150 group-hover:scale-110 drop-shadow-lg"
              />
              <span className="text-[11px] font-medium text-center leading-tight line-clamp-2">
                {item.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
