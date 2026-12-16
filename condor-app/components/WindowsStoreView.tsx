import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  LayoutGrid,
  List,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AppThumbnail } from './AppThumbnail';
import type { AppCategory, WindowsCompatRating, WindowsStoreApp } from '../types';

interface WindowsStoreViewProps {
  apps: WindowsStoreApp[];
  loading: boolean;
  category: AppCategory;
  searchQuery: string;
  includeLiveWinget: boolean;
  onToggleLiveWinget: (next: boolean) => void;
  silentInstall: boolean;
  onToggleSilentInstall: (next: boolean) => void;
  runningTargetIds: Set<string>;
  onSelectDetail: (app: WindowsStoreApp) => void;
  onInstallOne: (app: WindowsStoreApp, opts: { silent: boolean; isolated: boolean | null }) => void;
  onInstallBatch: (apps: WindowsStoreApp[], opts: { silent: boolean }) => void;
  onLaunch: (app: WindowsStoreApp) => void;
  onUninstall: (app: WindowsStoreApp) => void;
}

function ratingColorClass(rating: WindowsCompatRating): string {
  if (rating === 'Platinum') return 'text-emerald-600 dark:text-emerald-400';
  if (rating === 'Gold') return 'text-amber-600 dark:text-amber-400';
  if (rating === 'Silver') return 'text-slate-600 dark:text-slate-300';
  return 'text-sky-600 dark:text-sky-400';
}

function formatRuntimeSummary(app: WindowsStoreApp): string {
  const parts: string[] = [];
  for (const rt of app.runtimes) {
    if (rt === 'dotnet48') parts.push('.NET 4.8');
    else if (rt === 'vcrun2022') parts.push('VC++ 2022');
    else if (rt === 'webview2') parts.push('WebView2');
    else if (rt === 'corefonts') parts.push('Core Fonts');
    else parts.push(rt);
  }
  if (app.recommend_isolated) parts.push('Sandbox');
  return parts.length > 0 ? parts.join(' · ') : 'Pure Win32';
}

export const WindowsStoreView: React.FC<WindowsStoreViewProps> = ({
  apps,
  loading,
  category,
  searchQuery,
  includeLiveWinget,
  onToggleLiveWinget,
  silentInstall,
  onToggleSilentInstall,
  runningTargetIds,
  onSelectDetail,
  onInstallOne,
  onInstallBatch,
  onLaunch,
  onUninstall,
}) => {
  const [ratingFilter, setRatingFilter] = useState<'all' | 'Platinum' | 'Gold' | 'Silver'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apps.filter((app) => {
      if (category !== 'All' && app.category !== category) return false;
      if (ratingFilter !== 'all' && app.compat_rating !== ratingFilter) return false;
      if (q) {
        return (
          app.name.toLowerCase().includes(q) ||
          app.summary.toLowerCase().includes(q) ||
          app.winget_id.toLowerCase().includes(q) ||
          app.developer.toLowerCase().includes(q) ||
          app.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [apps, category, ratingFilter, searchQuery]);

  const selectableVisible = useMemo(
    () => filteredApps.filter((a) => !a.installed && !runningTargetIds.has(a.winget_id)),
    [filteredApps, runningTargetIds]
  );

  const selectedApps = useMemo(
    () => apps.filter((a) => selectedIds.has(a.id) && !a.installed),
    [apps, selectedIds]
  );

  const allVisibleSelected =
    selectableVisible.length > 0 && selectableVisible.every((a) => selectedIds.has(a.id));

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const a of selectableVisible) next.delete(a.id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const a of selectableVisible) next.add(a.id);
        return next;
      });
    }
  };

  const platinumCount = useMemo(
    () => apps.filter((a) => a.compat_rating === 'Platinum').length,
    [apps]
  );
  const goldCount = useMemo(
    () => apps.filter((a) => a.compat_rating === 'Gold').length,
    [apps]
  );
  const silverCount = useMemo(
    () => apps.filter((a) => a.compat_rating === 'Silver').length,
    [apps]
  );
  const installedCount = useMemo(() => apps.filter((a) => a.installed).length, [apps]);
  const batchBusy = runningTargetIds.has('windows-batch');

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header & Summary Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Windows Apps
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Wine-verified Windows software from Winget &amp; GitHub — installed silently with
            automatic runtimes, 1080p HiDPI scaling, and All Apps shortcuts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
          <span>
            <strong className="text-emerald-600 dark:text-emerald-400">{platinumCount}</strong>{' '}
            Platinum
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-amber-600 dark:text-amber-400">{goldCount}</strong> Gold
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-700 dark:text-slate-200">{silverCount}</strong> Silver
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-900 dark:text-white">{installedCount}</strong> installed
          </span>
        </div>
      </div>

      {/* UniGetUI-style Toolbar: Compatibility Filter, Install Options & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-y border-slate-200/80 dark:border-white/[0.07]">
        <div className="flex flex-wrap items-center gap-3">
          {/* Interactive Compatibility Segmented Filter */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-[#151C2B] p-1 rounded-xl border border-slate-200/70 dark:border-white/[0.06] text-xs">
            {(
              [
                { id: 'all', label: 'All Verified' },
                { id: 'Platinum', label: 'Platinum' },
                { id: 'Gold', label: 'Gold' },
                { id: 'Silver', label: 'Silver' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRatingFilter(tab.id)}
                className={`px-3 py-1 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  ratingFilter === tab.id
                    ? 'bg-white dark:bg-[#222C42] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Silent Install Mode Toggle */}
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={silentInstall}
              onChange={(e) => onToggleSilentInstall(e.target.checked)}
              className="rounded border-slate-300 dark:border-white/20 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <span>Silent install</span>
          </label>

          {/* Optional Live Winget Search Toggle */}
          <label
            className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none whitespace-nowrap"
            title="When typing in the search bar, also query Microsoft Winget for additional Windows apps not yet in the curated list."
          >
            <input
              type="checkbox"
              checked={includeLiveWinget}
              onChange={(e) => onToggleLiveWinget(e.target.checked)}
              className="rounded border-slate-300 dark:border-white/20 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <span>Search live Winget</span>
          </label>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num whitespace-nowrap">
            {loading ? 'Refreshing catalog…' : `${filteredApps.length} packages`}
          </span>

          {/* View Mode Toggle */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-[#151C2B] p-1 rounded-xl border border-slate-200/70 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Package table view"
              title="UniGetUI package table view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-[#222C42] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Card grid view"
              title="Card grid view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-[#222C42] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* UniGetUI Batch Selection Action Bar */}
      {selectedApps.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-blue-600/10 dark:bg-blue-500/12 border border-blue-500/30">
          <div className="text-xs text-slate-800 dark:text-slate-200">
            <strong className="font-mono-num">{selectedApps.length}</strong> Windows{' '}
            {selectedApps.length === 1 ? 'package' : 'packages'} selected ·{' '}
            <span className="text-slate-500 dark:text-slate-400">
              {selectedApps
                .slice(0, 4)
                .map((a) => a.name)
                .join(', ')}
              {selectedApps.length > 4 ? ` +${selectedApps.length - 4} more` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={batchBusy}
              onClick={() => {
                onInstallBatch(selectedApps, { silent: silentInstall });
                setSelectedIds(new Set());
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {batchBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Install Selected ({selectedApps.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Loading / Empty / Content */}
      {loading && filteredApps.length === 0 ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-2.5">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          <span className="text-sm">Loading Wine-compatible Windows packages…</span>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="rounded-2xl p-12 text-center bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07] space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No matching Wine-verified Windows apps found.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Try clearing your category filter, enable{' '}
            <strong className="text-slate-700 dark:text-slate-200">Search live Winget</strong> to
            query Microsoft Winget directly, or drop any <code className="font-mono">.exe</code> /{' '}
            <code className="font-mono">.msi</code> into Condor.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* ==================== UNIGETUI-STYLE PACKAGE TABLE ==================== */
        <div className="rounded-2xl bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-white/[0.02] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="w-10 pl-4 pr-2 py-2.5">
                    <button
                      type="button"
                      onClick={toggleAllVisible}
                      aria-label={allVisibleSelected ? 'Deselect all visible' : 'Select all visible'}
                      className={`w-4 h-4 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                        allVisibleSelected
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-slate-300 dark:border-white/25 hover:border-blue-500'
                      }`}
                    >
                      {allVisibleSelected && <Check className="w-3 h-3" />}
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Application</th>
                  <th className="py-2.5 px-3 hidden lg:table-cell">Package ID</th>
                  <th className="py-2.5 px-3">Version</th>
                  <th className="py-2.5 px-3">Wine Rating</th>
                  <th className="py-2.5 px-3 hidden xl:table-cell">Runtime &amp; Mode</th>
                  <th className="py-2.5 px-3 hidden md:table-cell">Source</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06] text-xs">
                {filteredApps.map((app) => {
                  const isBusy = runningTargetIds.has(app.winget_id) || batchBusy;
                  const checked = selectedIds.has(app.id);
                  return (
                    <tr
                      key={app.id}
                      onClick={() => onSelectDetail(app)}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.025] transition-colors cursor-pointer"
                    >
                      <td
                        className="pl-4 pr-2 py-3 align-middle"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={app.installed || isBusy}
                          onClick={() => toggleRow(app.id)}
                          aria-label={`Select ${app.name}`}
                          className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                            app.installed
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500 cursor-default'
                              : checked
                                ? 'bg-blue-600 border-blue-600 text-white cursor-pointer'
                                : 'border-slate-300 dark:border-white/25 hover:border-blue-500 cursor-pointer'
                          }`}
                        >
                          {(checked || app.installed) && <Check className="w-3 h-3" />}
                        </button>
                      </td>

                      <td className="py-3 px-3 align-middle max-w-[280px]">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-display font-bold text-xs shrink-0"
                            style={{ backgroundColor: app.accent }}
                          >
                            {app.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {app.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {app.summary}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 align-middle hidden lg:table-cell">
                        <span
                          className="font-mono-num text-[11px] text-slate-600 dark:text-slate-400 block max-w-[210px] truncate"
                          title={app.winget_id}
                        >
                          {app.winget_id}
                        </span>
                      </td>

                      <td className="py-3 px-3 align-middle whitespace-nowrap">
                        <span className="font-mono-num text-[11px] text-slate-700 dark:text-slate-300">
                          {app.version}
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 text-[11px]">
                          {' '}
                          · {app.size_hint}
                        </span>
                      </td>

                      <td className="py-3 px-3 align-middle whitespace-nowrap" title={app.compat_notes}>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${ratingColorClass(
                            app.compat_rating
                          )}`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>{app.compat_rating}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 align-middle hidden xl:table-cell whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">
                        {formatRuntimeSummary(app)}
                      </td>

                      <td className="py-3 px-3 align-middle hidden md:table-cell whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">
                        {app.source_repo} · {app.arch === 'win64' ? 'x64' : 'x86'}
                      </td>

                      <td
                        className="py-3 pl-3 pr-4 align-middle text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {app.installed ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onLaunch(app)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.14] text-slate-800 dark:text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => onUninstall(app)}
                              aria-label={`Uninstall ${app.name}`}
                              title={`Uninstall ${app.name}`}
                              className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/12 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              onInstallOne(app, {
                                silent: silentInstall,
                                isolated: null,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            <span>{isBusy ? 'Installing' : 'Install'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ==================== CARD GRID VIEW ==================== */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredApps.map((app) => {
            const isBusy = runningTargetIds.has(app.winget_id) || batchBusy;
            return (
              <div
                key={app.id}
                onClick={() => onSelectDetail(app)}
                className="group rounded-2xl overflow-hidden bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-white/[0.07] hover:border-blue-500/50 transition-all cursor-pointer flex flex-col"
              >
                <AppThumbnail
                  name={app.name}
                  accent={app.accent}
                  motif={app.thumb_motif}
                  iconUrl={null}
                  thumbUrl={null}
                />
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                        {app.name}
                      </h3>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${ratingColorClass(
                          app.compat_rating
                        )}`}
                      >
                        {app.compat_rating}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {app.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num truncate">
                      {app.source_repo} · {app.size_hint}
                    </span>
                    {app.installed ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onLaunch(app);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Open
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          onInstallOne(app, { silent: silentInstall, isolated: null });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        {isBusy ? 'Installing' : 'Install'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
