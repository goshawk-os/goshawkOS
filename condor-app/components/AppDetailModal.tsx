import React, { useEffect, useState } from 'react';
import { X, Download, ExternalLink, Trash2, Shield, ShieldCheck } from 'lucide-react';
import { AppThumbnail } from './AppThumbnail';
import type { AppSource, ThumbMotif, WindowsCompatRating } from '../types';

export interface DetailAppModel {
  id: string;
  name: string;
  summary: string;
  description: string;
  category: string;
  source: AppSource;
  package_id: string;
  version: string;
  size_label: string;
  developer: string;
  accent: string;
  thumb_motif: ThumbMotif;
  icon_url: string | null;
  thumb_url: string | null;
  installed: boolean;
  removable: boolean;
  protected: boolean;
  desktop_id?: string;
  desktop_path?: string;
  exec?: string;
  compat_rating?: WindowsCompatRating;
  compat_notes?: string;
  runtimes?: string[];
  recommend_isolated?: boolean;
  source_repo?: string;
  arch?: 'win64' | 'win32';
  silent_supported?: boolean;
}

interface AppDetailModalProps {
  app: DetailAppModel | null;
  busy: boolean;
  onClose: () => void;
  onInstall: (app: DetailAppModel, opts?: { silent: boolean; isolated: boolean }) => void;
  onLaunch: (app: DetailAppModel) => void;
  onUninstall: (app: DetailAppModel) => void;
}

function sourceLabel(src: AppSource, repo?: string): string {
  switch (src) {
    case 'flatpak':
      return 'Flathub';
    case 'pacman':
      return 'Arch / CachyOS';
    case 'aur':
      return 'AUR';
    case 'appimage':
      return 'AppImage';
    case 'portable':
      return 'Portable';
    case 'windows':
      return repo ? `Windows (${repo})` : 'Windows App';
    case 'goshawk':
      return 'Goshawk Suite';
    case 'desktop':
      return 'User Shortcut';
    default:
      return 'System';
  }
}

export const AppDetailModal: React.FC<AppDetailModalProps> = ({
  app,
  busy,
  onClose,
  onInstall,
  onLaunch,
  onUninstall,
}) => {
  const [useSilent, setUseSilent] = useState(true);
  const [useIsolated, setUseIsolated] = useState(false);

  useEffect(() => {
    if (!app) return;
    setUseSilent(app.silent_supported !== false);
    setUseIsolated(Boolean(app.recommend_isolated));
  }, [app]);

  if (!app) return null;

  const isWindowsStoreApp = app.source === 'windows' && Boolean(app.compat_rating);
  const runtimeLabels = (app.runtimes || []).map((rt) => {
    if (rt === 'dotnet48') return '.NET 4.8';
    if (rt === 'vcrun2022') return 'VC++ 2022';
    if (rt === 'webview2') return 'WebView2';
    if (rt === 'corefonts') return 'Core Fonts';
    return rt;
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <AppThumbnail
            name={app.name}
            accent={app.accent}
            motif={app.thumb_motif}
            iconUrl={app.icon_url}
            thumbUrl={app.thumb_url}
            className="max-h-64"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="absolute top-3.5 right-3.5 p-2 rounded-xl bg-black/55 hover:bg-black/75 text-white backdrop-blur-sm cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {app.name}
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{app.developer}</span>
                <span>·</span>
                <span>{app.category}</span>
                <span>·</span>
                <span>{sourceLabel(app.source, app.source_repo)}</span>
                <span>·</span>
                <span className="font-mono-num">{app.version}</span>
                {app.size_label && app.size_label !== '—' && (
                  <>
                    <span>·</span>
                    <span className="font-mono-num">{app.size_label}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {app.installed ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onLaunch(app)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open
                  </button>
                  {app.removable && !app.protected ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUninstall(app)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/12 hover:bg-rose-600/20 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Uninstall
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <Shield className="w-3.5 h-3.5" />
                      System Core
                    </span>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onInstall(
                      app,
                      isWindowsStoreApp ? { silent: useSilent, isolated: useIsolated } : undefined
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  {busy ? 'Installing…' : 'Install'}
                </button>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {app.description || app.summary}
          </p>

          {isWindowsStoreApp && (
            <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.07] space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    app.compat_rating === 'Platinum'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : app.compat_rating === 'Gold'
                        ? 'text-amber-600 dark:text-amber-400'
                        : app.compat_rating === 'Silver'
                          ? 'text-slate-600 dark:text-slate-300'
                          : 'text-sky-600 dark:text-sky-400'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    Wine Compatibility: {app.compat_rating}
                    {app.compat_rating === 'Silver' ? ' (Minor Caveats)' : ''}
                  </span>
                </span>
                <span className="text-slate-500 dark:text-slate-400 font-mono-num">
                  {runtimeLabels.length > 0 ? `Auto-runtimes: ${runtimeLabels.join(' · ')}` : 'Pure Win32 (no extra runtimes)'}
                </span>
              </div>

              {app.compat_notes && (
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  {app.compat_notes}
                </p>
              )}

              {!app.installed && (
                <div className="flex flex-wrap items-center gap-5 pt-1 text-slate-700 dark:text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useSilent}
                      onChange={(e) => setUseSilent(e.target.checked)}
                      className="rounded border-slate-300 dark:border-white/20 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>Silent unattended setup</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useIsolated}
                      onChange={(e) => setUseIsolated(e.target.checked)}
                      className="rounded border-slate-300 dark:border-white/20 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>Install in isolated Wine sandbox</span>
                  </label>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.07] grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-slate-400 dark:text-slate-500">Package ID</div>
              <div
                className="font-mono-num text-slate-800 dark:text-slate-200 mt-0.5 truncate"
                title={app.package_id}
              >
                {app.package_id}
              </div>
            </div>
            <div>
              <div className="text-slate-400 dark:text-slate-500">Source</div>
              <div className="text-slate-800 dark:text-slate-200 mt-0.5">
                {sourceLabel(app.source, app.source_repo)}
              </div>
            </div>
            <div>
              <div className="text-slate-400 dark:text-slate-500">Status</div>
              <div className="text-slate-800 dark:text-slate-200 mt-0.5">
                {app.installed ? 'Installed' : 'Available'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
