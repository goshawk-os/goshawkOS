import React, { useState } from 'react';
import { Edit3, FolderOpen, ListPlus, Play, Plus, Shuffle, Trash2 } from 'lucide-react';
import type { Playlist, Track } from '../types';
import { formatDuration } from '../api';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';

interface AllTracksViewProps {
  title: string;
  subtitle?: string;
  tracks: Track[];
  total: number;
  loading: boolean;
  sort: string;
  onSortChange: (s: string) => void;
  hasMore: boolean;
  onLoadMore: () => void;
  currentTrackId: number | null;
  isPlaying: boolean;
  playlists: Playlist[];
  activePlaylistId?: number | null;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onShuffleTracks: (tracks: Track[]) => void;
  onQueueTracks: (tracks: Track[], next?: boolean) => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onEditTrack: (track: Track) => void;
  onAddToPlaylist: (playlistId: number, trackIds: number[]) => void;
  onRemoveFromPlaylist?: (playlistId: number, trackId: number) => void;
  onRevealTrack: (trackId: number) => void;
  onOpenAlbum: (albumKey: string) => void;
}

export const AllTracksView: React.FC<AllTracksViewProps> = ({
  title,
  subtitle,
  tracks,
  total,
  loading,
  sort,
  onSortChange,
  hasMore,
  onLoadMore,
  currentTrackId,
  isPlaying,
  playlists,
  activePlaylistId,
  onPlayTrack,
  onShuffleTracks,
  onQueueTracks,
  onRateTrack,
  onLoveTrack,
  onEditTrack,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onRevealTrack,
  onOpenAlbum,
}) => {
  const [playlistMenuId, setPlaylistMenuId] = useState<number | null>(null);

  return (
    <div className="h-full flex flex-col" onClick={() => setPlaylistMenuId(null)}>
      <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 border-b border-sky-200/70 dark:border-sky-400/18 shrink-0">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-sky-50 truncate">{title}</h1>
          <span className="text-xs text-slate-500 dark:text-sky-300/60 tabular-nums whitespace-nowrap">
            {total.toLocaleString()} {total === 1 ? 'track' : 'tracks'}
            {subtitle ? ` · ${subtitle}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!activePlaylistId && (
            <select
              value={sort}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort tracks"
              className="lb-neon-input px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-50 dark:bg-[#081931] border border-sky-200 dark:border-sky-400/32 text-slate-800 dark:text-sky-100 focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              <option value="album" className="bg-white dark:bg-[#08162B]">Sort: Artist / Album</option>
              <option value="title" className="bg-white dark:bg-[#08162B]">Sort: Title (A–Z)</option>
              <option value="artist" className="bg-white dark:bg-[#08162B]">Sort: Artist (A–Z)</option>
              <option value="year_desc" className="bg-white dark:bg-[#08162B]">Sort: Year (Newest)</option>
              <option value="recent" className="bg-white dark:bg-[#08162B]">Sort: Recently Added</option>
              <option value="plays" className="bg-white dark:bg-[#08162B]">Sort: Most Played</option>
              <option value="rating" className="bg-white dark:bg-[#08162B]">Sort: Top Rated</option>
              <option value="duration" className="bg-white dark:bg-[#08162B]">Sort: Longest</option>
            </select>
          )}
          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn disabled:opacity-45 transition-all whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Play
          </button>
          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => onShuffleTracks(tracks)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-100/80 dark:bg-[#0B213D]/80 border border-sky-200 dark:border-sky-400/30 text-slate-900 dark:text-sky-100 hover:bg-sky-200/70 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 disabled:opacity-45 transition-all whitespace-nowrap cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[44px_minmax(180px,2fr)_minmax(130px,1.2fr)_minmax(140px,1.3fr)_54px_96px_64px_56px_112px] items-center gap-3 px-6 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300/55 border-b border-sky-200/70 dark:border-sky-400/18 shrink-0">
        <span></span>
        <span>Title</span>
        <span>Artist</span>
        <span>Album</span>
        <span className="text-right">Year</span>
        <span>Rating</span>
        <span className="text-right">Format</span>
        <span className="text-right">Time</span>
        <span></span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-1.5">
        {loading && tracks.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-sky-300/55">Loading tracks...</div>
        ) : tracks.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-sky-300/55">No tracks in this view yet.</div>
        ) : (
          <div className="space-y-0.5">
            {tracks.map((tr) => {
              const active = currentTrackId === tr.id;
              return (
                <div
                  key={tr.id}
                  onDoubleClick={() => onPlayTrack(tr, tracks)}
                  className={`group grid grid-cols-[44px_minmax(180px,2fr)_minmax(130px,1.2fr)_minmax(140px,1.3fr)_54px_96px_64px_56px_112px] items-center gap-3 px-2 py-1.5 rounded-lg text-[13px] cursor-pointer transition-all ${
                    active
                      ? 'bg-sky-500/14 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200'
                      : 'border border-transparent hover:bg-sky-100/60 dark:hover:bg-sky-400/10 dark:hover:border-sky-400/22 text-slate-800 dark:text-sky-100'
                  }`}
                >
                  <button type="button" onClick={() => onPlayTrack(tr, tracks)} className="relative w-9 h-9 rounded overflow-hidden shrink-0 cursor-pointer">
                    <AlbumArt artHash={tr.art_hash} title={tr.album} sizeHint="sm" className="w-9 h-9" rounded="rounded" />
                    <span className={`absolute inset-0 bg-[#041226]/65 flex items-center justify-center text-cyan-200 transition-opacity ${active && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </span>
                  </button>

                  <div className="font-medium truncate">{tr.title}</div>
                  <div className="text-slate-600 dark:text-sky-200/70 truncate text-xs">{tr.artist}</div>
                  <button type="button" onClick={(e) => { e.stopPropagation(); onOpenAlbum(tr.album_key); }} className="text-left text-slate-600 dark:text-sky-200/70 hover:text-sky-600 dark:hover:text-cyan-300 truncate text-xs cursor-pointer">
                    {tr.album}
                  </button>
                  <div className="text-right text-xs tabular-nums text-slate-500 dark:text-sky-300/55">{tr.year || '—'}</div>
                  <RatingStars rating={tr.rating} onChange={(r) => onRateTrack(tr.id, r)} />
                  <div className="text-right text-[11px] font-mono-num text-slate-400 dark:text-sky-300/55">{tr.format}</div>
                  <div className="text-right text-xs font-mono-num text-slate-500 dark:text-sky-200/65">{formatDuration(tr.duration)}</div>

                  <div className="relative flex items-center justify-end gap-0.5 opacity-55 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                    <LoveButton loved={tr.loved} onToggle={() => onLoveTrack(tr.id, !tr.loved)} size="xs" />
                    <button type="button" title="Play Next" onClick={() => onQueueTracks([tr], true)} className="p-1 text-slate-400 dark:text-sky-300/60 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                      <ListPlus className="w-3.5 h-3.5" />
                    </button>
                    {playlists.length > 0 && !activePlaylistId && (
                      <button type="button" title="Add to playlist" onClick={() => setPlaylistMenuId((cur) => (cur === tr.id ? null : tr.id))} className="p-1 text-slate-400 dark:text-sky-300/60 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {activePlaylistId && onRemoveFromPlaylist && (
                      <button type="button" title="Remove from playlist" onClick={() => onRemoveFromPlaylist(activePlaylistId, tr.id)} className="p-1 text-slate-400 dark:text-sky-300/60 hover:text-rose-400 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button type="button" title="Edit tags & artwork" onClick={() => onEditTrack(tr)} className="p-1 text-slate-400 dark:text-sky-300/60 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" title="Show in file manager" onClick={() => onRevealTrack(tr.id)} className="p-1 text-slate-400 dark:text-sky-300/60 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>

                    {playlistMenuId === tr.id && (
                      <div className="absolute right-0 top-7 w-44 py-1 rounded-lg bg-white dark:bg-[#08172E]/96 backdrop-blur-xl border border-sky-200 dark:border-cyan-400/45 shadow-xl dark:shadow-[0_12px_32px_rgba(0,175,255,0.28)] z-30">
                        {playlists.map((pl) => (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                              onAddToPlaylist(pl.id, [tr.id]);
                              setPlaylistMenuId(null);
                            }}
                            className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-sky-100 hover:bg-sky-500/15 dark:hover:bg-cyan-400/18 hover:text-sky-700 dark:hover:text-cyan-200 truncate cursor-pointer"
                          >
                            {pl.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {hasMore && (
              <div className="py-4 text-center">
                <button
                  type="button"
                  onClick={onLoadMore}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-sky-100 dark:bg-[#0B213D] border border-sky-200 dark:border-sky-400/35 text-slate-800 dark:text-cyan-200 hover:bg-sky-200/80 dark:hover:bg-[#103057] dark:hover:border-cyan-400/65 transition-all cursor-pointer"
                >
                  Load more tracks ({tracks.length.toLocaleString()} of {total.toLocaleString()})
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
