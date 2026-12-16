import React, { useState } from 'react';
import { FolderOpen, FolderPlus, Globe, Loader2, RefreshCw, Square, Trash2, X } from 'lucide-react';
import type { AutoArtworkStatus, LibraryFolder, LibrarySettings, ScanStatus } from '../types';

interface FoldersModalProps {
  folders: LibraryFolder[];
  scanStatus: ScanStatus;
  missingArtCount: number;
  autoArtwork: AutoArtworkStatus;
  settings: LibrarySettings;
  defaultMusicDir: string;
  hasNativePicker: boolean;
  mutagenAvailable: boolean;
  onPickFolder: () => Promise<void>;
  onAddPath: (path: string) => Promise<void>;
  onRemoveFolder: (folderId: number) => Promise<void>;
  onScan: (full: boolean) => Promise<void>;
  onUpdateSettings: (patch: Partial<LibrarySettings>) => Promise<void>;
  onStartAutoArtwork: () => Promise<void>;
  onStopAutoArtwork: () => Promise<void>;
  onClose: () => void;
}

export const FoldersModal: React.FC<FoldersModalProps> = ({
  folders,
  scanStatus,
  missingArtCount,
  autoArtwork,
  settings,
  defaultMusicDir,
  hasNativePicker,
  mutagenAvailable,
  onPickFolder,
  onAddPath,
  onRemoveFolder,
  onScan,
  onUpdateSettings,
  onStartAutoArtwork,
  onStopAutoArtwork,
  onClose,
}) => {
  const [manualPath, setManualPath] = useState(defaultMusicDir || '');
  const [busy, setBusy] = useState(false);

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualPath.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await onAddPath(trimmed);
      setManualPath('');
    } finally {
      setBusy(false);
    }
  };

  const progressPct =
    scanStatus.total_files > 0
      ? Math.min(100, Math.round((scanStatus.processed_files / scanStatus.total_files) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#020814]/78 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-sky-200 dark:border-cyan-400/40 bg-white lb-glass-modal text-slate-900 dark:text-sky-50 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-sky-200/80 dark:border-sky-400/20">
          <div className="flex items-center gap-3">
            <FolderOpen size={18} className="text-sky-600 dark:text-cyan-300 dark:drop-shadow-[0_0_8px_rgba(0,212,255,0.8)]" />
            <div>
              <h2 className="text-base font-semibold tracking-tight">Music Library Folders</h2>
              <p className="text-xs text-slate-500 dark:text-sky-200/65">
                Add one or more folders containing FLAC, MP3, M4A, Opus, OGG, WAV, or ALAC albums
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-500 dark:text-sky-300/70 hover:text-slate-900 dark:hover:text-cyan-200 hover:bg-sky-100 dark:hover:bg-sky-400/15 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Action Row */}
          <div className="flex flex-wrap items-center gap-3">
            {hasNativePicker && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onPickFolder();
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
              >
                <FolderPlus size={15} />
                Browse Folder…
              </button>
            )}

            <button
              type="button"
              disabled={scanStatus.scanning || folders.length === 0}
              onClick={() => onScan(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-200 dark:border-sky-400/32 bg-sky-50 dark:bg-[#0B213D]/80 hover:bg-sky-100 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 text-xs font-medium text-slate-800 dark:text-sky-100 transition-all cursor-pointer disabled:opacity-40"
            >
              <RefreshCw size={13} className={scanStatus.scanning ? 'animate-spin text-cyan-300' : ''} />
              Quick Rescan
            </button>

            <button
              type="button"
              disabled={scanStatus.scanning || folders.length === 0}
              onClick={() => onScan(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-200 dark:border-sky-400/32 bg-sky-50 dark:bg-[#0B213D]/80 hover:bg-sky-100 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 text-xs font-medium text-slate-800 dark:text-sky-100 transition-all cursor-pointer disabled:opacity-40"
            >
              Rebuild Tags & Art
            </button>
          </div>

          {/* Manual Folder Path Input */}
          <form onSubmit={handleManualAdd} className="flex items-center gap-2">
            <input
              type="text"
              value={manualPath}
              onChange={(e) => setManualPath(e.target.value)}
              placeholder="/home/you/Music or /mnt/media/FLAC"
              className="lb-neon-input flex-1 px-3.5 py-2 rounded-lg text-xs font-mono-num bg-sky-50 dark:bg-[#061428] border border-sky-200 dark:border-sky-400/35 text-slate-900 dark:text-sky-50 placeholder:text-slate-400 dark:placeholder:text-sky-300/45 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={busy || !manualPath.trim()}
              className="px-4 py-2 rounded-lg bg-sky-700 dark:bg-[#0F2F58] hover:bg-sky-600 dark:hover:bg-[#154278] border border-transparent dark:border-cyan-400/45 text-white text-xs font-semibold transition-all cursor-pointer disabled:opacity-40"
            >
              Add Path
            </button>
          </form>

          {/* Live Scan Progress */}
          {scanStatus.scanning && (
            <div className="rounded-lg border border-cyan-400/40 bg-sky-500/10 dark:bg-cyan-400/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-sky-700 dark:text-cyan-200">
                  Indexing music library…
                </span>
                <span className="font-mono-num text-sky-700 dark:text-cyan-200">
                  {scanStatus.processed_files.toLocaleString()} / {scanStatus.total_files.toLocaleString()} ({progressPct}%)
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-sky-500/20 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#1E82FF] to-[#00E5FF] shadow-[0_0_8px_rgba(0,212,255,0.85)] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {scanStatus.current_file && (
                <div className="text-[11px] font-mono-num text-slate-600 dark:text-sky-200/65 truncate">
                  {scanStatus.current_file}
                </div>
              )}
            </div>
          )}

          {/* Watched Folders List */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300/60">
              Watched Folders ({folders.length})
            </div>
            {folders.length === 0 ? (
              <div className="rounded-lg border border-dashed border-sky-300 dark:border-sky-400/30 p-6 text-center text-xs text-slate-500 dark:text-sky-200/65">
                No folders added yet. Click <strong>Browse Folder…</strong> or paste a music directory path above.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-sky-200/70 dark:divide-sky-400/15 rounded-lg border border-sky-200 dark:border-sky-400/25">
                {folders.map((folder) => (
                  <div key={folder.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono-num text-slate-900 dark:text-sky-50 truncate">
                        {folder.path}
                      </div>
                      {!folder.exists && (
                        <div className="text-[11px] text-rose-400">Folder currently unavailable or unmounted</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFolder(folder.id)}
                      title="Remove folder from library"
                      className="p-1.5 rounded-md text-slate-400 dark:text-sky-300/60 hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Automatic Missing Album Art Panel */}
          <div className="rounded-xl border border-sky-200 dark:border-sky-400/25 bg-sky-50/70 dark:bg-[#061427]/75 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Globe size={16} className="text-sky-600 dark:text-cyan-300 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-sky-50">
                    Online Album Art &amp; Auto-Fill
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-sky-200/65">
                    {missingArtCount > 0
                      ? `${missingArtCount} ${missingArtCount === 1 ? 'album is' : 'albums are'} currently missing cover art`
                      : 'All albums in your library have cover art'}
                  </div>
                </div>
              </div>

              {autoArtwork.running ? (
                <button
                  type="button"
                  onClick={() => void onStopAutoArtwork()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                >
                  <Square size={12} className="fill-current" />
                  Stop ({autoArtwork.processed_albums}/{autoArtwork.total_albums})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={missingArtCount === 0}
                  onClick={() => void onStartAutoArtwork()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn text-xs font-semibold transition-all cursor-pointer disabled:opacity-40"
                >
                  <Globe size={13} />
                  Find Missing Art Now
                </button>
              )}
            </div>

            {autoArtwork.running && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-sky-700 dark:text-cyan-200 font-mono-num">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Loader2 size={12} className="animate-spin shrink-0 text-cyan-300" />
                    <span className="truncate">{autoArtwork.current_album || 'Searching online…'}</span>
                  </span>
                  <span className="shrink-0 ml-2">
                    {autoArtwork.found} found · {autoArtwork.skipped} skipped
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-sky-500/20 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#1E82FF] to-[#00E5FF] shadow-[0_0_8px_rgba(0,212,255,0.85)] transition-all duration-200"
                    style={{
                      width: `${
                        autoArtwork.total_albums > 0
                          ? Math.min(100, Math.round((autoArtwork.processed_albums / autoArtwork.total_albums) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1 text-[11px] text-slate-600 dark:text-sky-200/75">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.auto_fetch_art}
                  onChange={(e) => void onUpdateSettings({ auto_fetch_art: e.target.checked })}
                  className="accent-cyan-400"
                />
                Automatically fetch missing album art after library scans
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.embed_fetched_art}
                  onChange={(e) => void onUpdateSettings({ embed_fetched_art: e.target.checked })}
                  className="accent-cyan-400"
                />
                Embed covers inside audio files
              </label>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-sky-300/55 flex items-center justify-between pt-1">
            <span>
              Tag engine: {mutagenAvailable ? 'Mutagen (embedded art + read/write tags)' : 'Built-in reader (install python-mutagen for tag write-back)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
