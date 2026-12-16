import React from 'react';
import { Edit3, Globe, ListPlus, Loader2, Play, Square } from 'lucide-react';
import type { AlbumSummary, AutoArtworkStatus } from '../types';
import { AlbumArt } from './AlbumArt';

interface AlbumWallViewProps {
  albums: AlbumSummary[];
  coverSize: number;
  onCoverSizeChange: (v: number) => void;
  sort: string;
  onSortChange: (v: string) => void;
  activeGenre: string;
  onClearGenre: () => void;
  missingArtCount: number;
  autoArtwork: AutoArtworkStatus;
  onStartAutoArtwork: () => void;
  onStopAutoArtwork: () => void;
  onSelectAlbum: (album: AlbumSummary) => void;
  onPlayAlbum: (album: AlbumSummary) => void;
  onQueueAlbum: (album: AlbumSummary) => void;
  onEditAlbum: (album: AlbumSummary, tab?: 'details' | 'artwork' | 'tracks') => void;
  onSelectArtist: (artist: string) => void;
}

export const AlbumWallView: React.FC<AlbumWallViewProps> = ({
  albums,
  coverSize,
  onCoverSizeChange,
  sort,
  onSortChange,
  activeGenre,
  onClearGenre,
  missingArtCount,
  autoArtwork,
  onStartAutoArtwork,
  onStopAutoArtwork,
  onSelectAlbum,
  onPlayAlbum,
  onQueueAlbum,
  onEditAlbum,
  onSelectArtist,
}) => {
  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-4 border-b border-sky-200/70 dark:border-sky-400/18 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-sky-50 whitespace-nowrap">
            {activeGenre ? `${activeGenre} Albums` : 'Album Wall'}
          </h1>
          <span className="text-xs text-slate-500 dark:text-sky-300/60 tabular-nums whitespace-nowrap">
            {albums.length.toLocaleString()} {albums.length === 1 ? 'album' : 'albums'}
          </span>
          {activeGenre && (
            <button type="button" onClick={onClearGenre} className="text-xs font-medium text-sky-600 dark:text-cyan-300 hover:underline whitespace-nowrap cursor-pointer">
              Clear genre filter
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {autoArtwork.running ? (
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-sky-500/15 dark:bg-cyan-400/15 border border-sky-400/35 text-sky-700 dark:text-cyan-200 text-xs font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
              <span className="font-mono-num whitespace-nowrap">
                Art {autoArtwork.processed_albums}/{autoArtwork.total_albums} ({autoArtwork.found} found)
              </span>
              <button
                type="button"
                onClick={onStopAutoArtwork}
                title="Stop fetching missing artwork"
                className="p-0.5 rounded hover:bg-sky-500/20 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
              </button>
            </div>
          ) : missingArtCount > 0 ? (
            <button
              type="button"
              onClick={onStartAutoArtwork}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 dark:bg-cyan-400/15 dark:hover:bg-cyan-400/25 border border-sky-400/40 dark:border-cyan-400/45 text-sky-700 dark:text-cyan-200 transition-all whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              Find Missing Art ({missingArtCount})
            </button>
          ) : null}

          <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-sky-200/70">
            <span className="whitespace-nowrap">Cover Size</span>
            <input
              type="range"
              min={136}
              max={260}
              step={8}
              value={coverSize}
              onChange={(e) => onCoverSizeChange(Number(e.target.value))}
              className="lb-slider w-24 accent-cyan-400"
              style={{
                background: `linear-gradient(to right, #1e7bff 0%, #00d4ff ${((coverSize - 136) / 124) * 100}%, rgba(56,189,248,0.22) 0%)`,
                height: 4,
                borderRadius: 999,
              }}
            />
          </label>

          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Sort albums"
            className="lb-neon-input px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-50 dark:bg-[#081931] border border-sky-200 dark:border-sky-400/32 text-slate-800 dark:text-sky-100 focus:outline-none focus:border-sky-500 cursor-pointer"
          >
            <option value="artist" className="bg-white dark:bg-[#08162B]">Sort: Album Artist</option>
            <option value="album" className="bg-white dark:bg-[#08162B]">Sort: Album Title</option>
            <option value="year_desc" className="bg-white dark:bg-[#08162B]">Sort: Year (Newest)</option>
            <option value="year_asc" className="bg-white dark:bg-[#08162B]">Sort: Year (Oldest)</option>
            <option value="recent" className="bg-white dark:bg-[#08162B]">Sort: Recently Added</option>
            <option value="plays" className="bg-white dark:bg-[#08162B]">Sort: Most Played</option>
            <option value="rating" className="bg-white dark:bg-[#08162B]">Sort: Highest Rated</option>
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {albums.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-sky-300/55">
            No matching albums found.
          </div>
        ) : (
          <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${coverSize}px, 1fr))` }}>
            {albums.map((alb) => (
              <div key={alb.album_key} onClick={() => onSelectAlbum(alb)} className="group cursor-pointer flex flex-col">
                <div className="relative rounded-xl overflow-hidden shadow-md ring-1 ring-sky-200/80 dark:ring-sky-400/22 dark:group-hover:ring-cyan-400/75 dark:group-hover:shadow-[0_10px_28px_rgba(0,192,255,0.28)] transition-all duration-200 ease-out group-hover:-translate-y-1">
                  <AlbumArt
                    artHash={alb.art_hash}
                    title={alb.album}
                    subtitle={alb.album_artist}
                    sizeHint={coverSize >= 200 ? 'lg' : 'md'}
                    rounded="rounded-none"
                    className="w-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#030B1A]/88 via-[#041226]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex flex-col justify-between p-2.5">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        title="Edit album tags & find cover art"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditAlbum(alb, alb.art_hash ? 'details' : 'artwork');
                        }}
                        className="w-8 h-8 rounded-full bg-[#06162C]/80 hover:bg-[#0A2548] border border-sky-400/40 hover:border-cyan-300 text-sky-100 flex items-center justify-center backdrop-blur-md transition-transform hover:scale-105 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-end justify-between">
                      <button
                        type="button"
                        title="Add album to queue"
                        onClick={(e) => { e.stopPropagation(); onQueueAlbum(alb); }}
                        className="w-9 h-9 rounded-full bg-[#06162C]/80 hover:bg-[#0A2548] border border-sky-400/40 hover:border-cyan-300 text-sky-100 flex items-center justify-center backdrop-blur-md transition-transform hover:scale-105 cursor-pointer"
                      >
                        <ListPlus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Play album"
                        onClick={(e) => { e.stopPropagation(); onPlayAlbum(alb); }}
                        className="w-10 h-10 rounded-full bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 min-w-0 px-0.5">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-sky-50 group-hover:text-sky-600 dark:group-hover:text-cyan-200 transition-colors truncate leading-snug">
                    {alb.album}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-slate-500 dark:text-sky-200/65 truncate">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onSelectArtist(alb.album_artist); }}
                      className="truncate hover:text-sky-600 dark:hover:text-cyan-300 hover:underline text-left cursor-pointer"
                    >
                      {alb.album_artist}
                    </button>
                    {alb.year && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums shrink-0">{alb.year}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
