import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Edit3, FolderOpen, Globe, ImagePlus, ListPlus, Play, Plus, Shuffle } from 'lucide-react';
import type { AlbumSummary, Playlist, Track } from '../types';
import { formatAudioSpec, formatDuration, formatTotalTime } from '../api';
import { extractAmbientColor } from '../audioEngine';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';

interface AlbumDetailHeroProps {
  album: AlbumSummary;
  tracks: Track[];
  currentTrackId: number | null;
  isPlaying: boolean;
  playlists: Playlist[];
  onBack: () => void;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onShuffleAlbum: (tracks: Track[]) => void;
  onQueueTracks: (tracks: Track[], next?: boolean) => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onEditTrack: (track: Track) => void;
  onEditAlbum: (tab?: 'details' | 'artwork' | 'tracks') => void;
  onAddToPlaylist: (playlistId: number, trackIds: number[]) => void;
  onChangeAlbumArt: (albumKey: string, file: File) => void;
  onRevealTrack: (trackId: number) => void;
  onSelectArtist: (artist: string) => void;
}

export const AlbumDetailHero: React.FC<AlbumDetailHeroProps> = ({
  album,
  tracks,
  currentTrackId,
  isPlaying,
  playlists,
  onBack,
  onPlayTrack,
  onShuffleAlbum,
  onQueueTracks,
  onRateTrack,
  onLoveTrack,
  onEditTrack,
  onEditAlbum,
  onAddToPlaylist,
  onChangeAlbumArt,
  onRevealTrack,
  onSelectArtist,
}) => {
  const [ambientRgb, setAmbientRgb] = useState('0, 196, 255');
  const [playlistMenuFor, setPlaylistMenuFor] = useState<number | 'album' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    extractAmbientColor(album.art_hash).then((rgb) => {
      if (active) setAmbientRgb(rgb);
    });
    return () => {
      active = false;
    };
  }, [album.art_hash]);

  const discNumbers = Array.from(new Set(tracks.map((t) => t.disc_num || 1))).sort((a, b) => a - b);
  const isMultiDisc = discNumbers.length > 1;
  const firstTrack = tracks[0];

  return (
    <div className="h-full overflow-y-auto" onClick={() => setPlaylistMenuFor(null)}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onChangeAlbumArt(album.album_key, f);
          e.target.value = '';
        }}
      />

      <div
        className="relative px-8 pt-6 pb-8 border-b border-sky-200/70 dark:border-sky-400/20"
        style={{
          background: `linear-gradient(180deg, rgba(0, 174, 255, 0.22) 0%, rgba(${ambientRgb}, 0.12) 48%, transparent 100%)`,
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-sky-200/80 hover:text-slate-950 dark:hover:text-cyan-200 mb-5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Albums
        </button>

        <div className="flex flex-col md:flex-row items-start md:items-end gap-7">
          <div className="relative group w-56 h-56 shrink-0">
            <AlbumArt
              artHash={album.art_hash}
              title={album.album}
              subtitle={album.album_artist}
              sizeHint="xl"
              rounded="rounded-xl"
              className="w-56 h-56 shadow-2xl ring-1 ring-sky-200 dark:ring-cyan-400/40 dark:shadow-[0_14px_40px_rgba(0,180,255,0.26)]"
            />
            <div className="absolute inset-x-2.5 bottom-2.5 opacity-0 group-hover:opacity-100 flex items-center justify-between gap-1.5 transition-opacity">
              <button
                type="button"
                onClick={() => onEditAlbum('artwork')}
                title="Search high-res cover art online"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn backdrop-blur-md cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                Find Art
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload local cover image"
                className="inline-flex items-center justify-center p-1.5 rounded-lg text-xs font-medium bg-[#051226]/85 border border-sky-400/40 text-sky-100 hover:bg-[#0A2345] backdrop-blur-md cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="space-y-1">
              <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-sky-50 lb-neon-text-glow leading-tight" style={{ textWrap: 'balance' }}>
                {album.album}
              </h1>
              <button
                type="button"
                onClick={() => onSelectArtist(album.album_artist)}
                className="text-base font-medium text-sky-600 dark:text-cyan-300 hover:underline text-left cursor-pointer"
              >
                {album.album_artist}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-sky-200/70 tabular-nums">
              {album.year && (
                <>
                  <span>{album.year}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {album.genre && (
                <>
                  <span>{album.genre}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}</span>
              <span aria-hidden="true">·</span>
              <span>{formatTotalTime(album.total_duration)}</span>
              {firstTrack && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-slate-700 dark:text-cyan-200/90">{formatAudioSpec(firstTrack)}</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => tracks[0] && onPlayTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn transition-all whitespace-nowrap cursor-pointer disabled:opacity-45"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Album
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onShuffleAlbum(tracks)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-sky-100/80 dark:bg-[#0B213D]/80 border border-sky-200 dark:border-sky-400/30 text-slate-900 dark:text-sky-100 hover:bg-sky-200/70 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 transition-all whitespace-nowrap cursor-pointer disabled:opacity-45"
              >
                <Shuffle className="w-4 h-4" />
                Shuffle
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onQueueTracks(tracks, true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-sky-100/80 dark:bg-[#0B213D]/80 border border-sky-200 dark:border-sky-400/30 text-slate-900 dark:text-sky-100 hover:bg-sky-200/70 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 transition-all whitespace-nowrap cursor-pointer disabled:opacity-45"
              >
                <ListPlus className="w-4 h-4" />
                Play Next
              </button>

              {playlists.length > 0 && (
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setPlaylistMenuFor((cur) => (cur === 'album' ? null : 'album'))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-sky-100/80 dark:bg-[#0B213D]/80 border border-sky-200 dark:border-sky-400/30 text-slate-900 dark:text-sky-100 hover:bg-sky-200/70 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Playlist
                  </button>
                  {playlistMenuFor === 'album' && (
                    <div className="absolute left-0 mt-1.5 w-48 py-1 rounded-lg bg-white dark:bg-[#08172E]/96 backdrop-blur-xl border border-sky-200 dark:border-cyan-400/45 shadow-xl dark:shadow-[0_12px_32px_rgba(0,175,255,0.28)] z-30">
                      {playlists.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            onAddToPlaylist(pl.id, tracks.map((t) => t.id));
                            setPlaylistMenuFor(null);
                          }}
                          className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-sky-100 hover:bg-sky-500/15 dark:hover:bg-cyan-400/18 hover:text-sky-700 dark:hover:text-cyan-200 truncate cursor-pointer"
                        >
                          {pl.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onEditAlbum('details')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-sky-100/80 dark:bg-[#0B213D]/80 border border-sky-200 dark:border-sky-400/30 text-slate-900 dark:text-sky-100 hover:bg-sky-200/70 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 transition-all whitespace-nowrap cursor-pointer disabled:opacity-45"
              >
                <Edit3 className="w-4 h-4" />
                Edit Album
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={() => onEditAlbum('artwork')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-sky-100/80 dark:bg-[#0B213D]/80 border border-sky-200 dark:border-sky-400/30 text-slate-900 dark:text-sky-100 hover:bg-sky-200/70 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 transition-all whitespace-nowrap cursor-pointer disabled:opacity-45"
              >
                <Globe className="w-4 h-4 text-sky-600 dark:text-cyan-300" />
                Find Artwork
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 py-4">
        {discNumbers.map((disc) => {
          const discTracks = tracks.filter((t) => (t.disc_num || 1) === disc);
          return (
            <div key={disc} className="mb-5">
              {isMultiDisc && (
                <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-sky-300/70 border-b border-sky-200/60 dark:border-sky-400/18 mb-1">
                  Disc {disc}
                </div>
              )}
              <div className="space-y-0.5">
                {discTracks.map((tr) => {
                  const active = currentTrackId === tr.id;
                  return (
                    <div
                      key={tr.id}
                      onDoubleClick={() => onPlayTrack(tr, tracks)}
                      className={`group grid grid-cols-[40px_1fr_110px_84px_64px_112px] items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-all cursor-pointer ${
                        active
                          ? 'bg-sky-500/14 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200'
                          : 'border border-transparent hover:bg-sky-100/60 dark:hover:bg-sky-400/10 dark:hover:border-sky-400/22 text-slate-800 dark:text-sky-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(tr, tracks)}
                        className="w-7 h-7 flex items-center justify-center rounded-md text-xs font-mono-num text-slate-500 dark:text-sky-300/60 group-hover:text-sky-600 dark:group-hover:text-cyan-300 cursor-pointer"
                      >
                        {active && isPlaying ? (
                          <span className="inline-flex items-end gap-0.5 h-3">
                            <span className="w-0.5 h-full bg-sky-500 dark:bg-cyan-300 lb-playing-bar" />
                            <span className="w-0.5 h-full bg-sky-500 dark:bg-cyan-300 lb-playing-bar" style={{ animationDelay: '0.2s' }} />
                            <span className="w-0.5 h-full bg-sky-500 dark:bg-cyan-300 lb-playing-bar" style={{ animationDelay: '0.4s' }} />
                          </span>
                        ) : (
                          <>
                            <span className="group-hover:hidden">{tr.track_num || '—'}</span>
                            <Play className="w-3.5 h-3.5 hidden group-hover:block fill-current" />
                          </>
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="font-medium truncate">{tr.title}</div>
                        {tr.artist !== album.album_artist && (
                          <div className="text-[11px] text-slate-500 dark:text-sky-200/60 truncate">{tr.artist}</div>
                        )}
                      </div>

                      <RatingStars rating={tr.rating} onChange={(r) => onRateTrack(tr.id, r)} />

                      <div className="text-right text-[11px] font-mono-num text-slate-400 dark:text-sky-300/55">
                        {tr.format}{tr.bitrate ? ` · ${tr.bitrate}` : ''}
                      </div>

                      <div className="text-right text-xs font-mono-num text-slate-500 dark:text-sky-200/65">
                        {formatDuration(tr.duration)}
                      </div>

                      <div className="flex items-center justify-end gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                        <LoveButton loved={tr.loved} onToggle={() => onLoveTrack(tr.id, !tr.loved)} size="xs" />
                        <button type="button" title="Add to Up Next" onClick={(e) => { e.stopPropagation(); onQueueTracks([tr], false); }} className="p-1.5 rounded text-slate-400 dark:text-sky-300/60 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                          <ListPlus className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" title="Edit tags & artwork" onClick={(e) => { e.stopPropagation(); onEditTrack(tr); }} className="p-1.5 rounded text-slate-400 dark:text-sky-300/60 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" title="Show in file manager" onClick={(e) => { e.stopPropagation(); onRevealTrack(tr.id); }} className="p-1.5 rounded text-slate-400 dark:text-sky-300/60 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
