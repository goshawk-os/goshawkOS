import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, ListPlus, Play } from 'lucide-react';
import type { AlbumSummary, ArtistSummary, GenreSummary, Track } from '../types';
import { api, formatDuration } from '../api';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';

interface SplitBrowserViewProps {
  genres: GenreSummary[];
  artists: ArtistSummary[];
  albums: AlbumSummary[];
  searchQuery: string;
  currentTrackId: number | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onQueueTracks: (tracks: Track[], next?: boolean) => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onEditTrack: (track: Track) => void;
  onOpenAlbum: (albumKey: string) => void;
}

export const SplitBrowserView: React.FC<SplitBrowserViewProps> = ({
  genres,
  artists,
  albums,
  searchQuery,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onQueueTracks,
  onRateTrack,
  onLoveTrack,
  onEditTrack,
  onOpenAlbum,
}) => {
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [selectedArtist, setSelectedArtist] = useState<string>('');
  const [selectedAlbumKey, setSelectedAlbumKey] = useState<string>('');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);

  const visibleArtists = useMemo(() => {
    if (!selectedGenre) return artists;
    const valid = new Set(albums.filter((a) => (a.genre || 'Unspecified') === selectedGenre).map((a) => a.album_artist));
    return artists.filter((ar) => valid.has(ar.name));
  }, [artists, albums, selectedGenre]);

  const visibleAlbums = useMemo(() => {
    return albums.filter((a) => {
      if (selectedGenre && (a.genre || 'Unspecified') !== selectedGenre) return false;
      if (selectedArtist && a.album_artist !== selectedArtist) return false;
      return true;
    });
  }, [albums, selectedGenre, selectedArtist]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .tracks({ q: searchQuery, genre: selectedGenre, artist: selectedArtist, album_key: selectedAlbumKey, sort: 'album', limit: 1200 })
      .then((res) => { if (active) setTracks(res.tracks); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [searchQuery, selectedGenre, selectedArtist, selectedAlbumKey]);

  const albumGroups = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const t of tracks) {
      const list = map.get(t.album_key);
      if (list) list.push(t);
      else map.set(t.album_key, [t]);
    }
    return Array.from(map.entries());
  }, [tracks]);

  const colItemCls = (active: boolean) =>
    `w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 transition-all cursor-pointer ${
      active
        ? 'bg-sky-500/18 text-sky-700 dark:bg-[#0B366B]/70 dark:text-cyan-200 dark:shadow-[inset_2px_0_0_#00e0ff] font-semibold'
        : 'text-slate-700 dark:text-sky-100/75 hover:bg-sky-100/70 dark:hover:bg-sky-400/10'
    }`;

  return (
    <div className="h-full flex flex-col">
      <div className="h-[220px] shrink-0 grid grid-cols-3 border-b border-sky-200/80 dark:border-sky-400/20 bg-sky-50/70 dark:bg-[#061122]/75 backdrop-blur-lg">
        <div className="flex flex-col border-r border-sky-200/80 dark:border-sky-400/18 min-h-0">
          <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300/60 border-b border-sky-200/70 dark:border-sky-400/18 flex justify-between">
            <span>Genre</span>
            <span className="tabular-nums">{genres.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto">
            <button type="button" onClick={() => { setSelectedGenre(''); setSelectedArtist(''); setSelectedAlbumKey(''); }} className={colItemCls(selectedGenre === '')}>
              <span className="truncate">All Genres</span>
            </button>
            {genres.map((g) => (
              <button key={g.name} type="button" onClick={() => { setSelectedGenre(g.name); setSelectedArtist(''); setSelectedAlbumKey(''); }} className={colItemCls(selectedGenre === g.name)}>
                <span className="truncate">{g.name}</span>
                <span className="text-[11px] tabular-nums opacity-60">{g.album_count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col border-r border-sky-200/80 dark:border-sky-400/18 min-h-0">
          <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300/60 border-b border-sky-200/70 dark:border-sky-400/18 flex justify-between">
            <span>Album Artist</span>
            <span className="tabular-nums">{visibleArtists.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto">
            <button type="button" onClick={() => { setSelectedArtist(''); setSelectedAlbumKey(''); }} className={colItemCls(selectedArtist === '')}>
              <span className="truncate">All Artists ({visibleArtists.length})</span>
            </button>
            {visibleArtists.map((ar) => (
              <button key={ar.name} type="button" onClick={() => { setSelectedArtist(ar.name); setSelectedAlbumKey(''); }} className={colItemCls(selectedArtist === ar.name)}>
                <span className="truncate">{ar.name}</span>
                <span className="text-[11px] tabular-nums opacity-60">{ar.album_count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col min-h-0">
          <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300/60 border-b border-sky-200/70 dark:border-sky-400/18 flex justify-between">
            <span>Album</span>
            <span className="tabular-nums">{visibleAlbums.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto">
            <button type="button" onClick={() => setSelectedAlbumKey('')} className={colItemCls(selectedAlbumKey === '')}>
              <span className="truncate">All Albums ({visibleAlbums.length})</span>
            </button>
            {visibleAlbums.map((alb) => (
              <button key={alb.album_key} type="button" onClick={() => setSelectedAlbumKey(alb.album_key)} className={colItemCls(selectedAlbumKey === alb.album_key)}>
                <span className="truncate">{alb.album}</span>
                {alb.year && <span className="text-[11px] tabular-nums opacity-60 shrink-0">{alb.year}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
        {loading && tracks.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-sky-300/55">Loading tracks...</div>
        ) : albumGroups.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-sky-300/55">No tracks match the current selection.</div>
        ) : (
          albumGroups.map(([albumKey, groupTracks]) => {
            const first = groupTracks[0];
            return (
              <div key={albumKey} className="flex items-start gap-5 pb-5 border-b border-sky-200/60 dark:border-sky-400/16 last:border-b-0">
                <div className="w-[112px] shrink-0 sticky top-2">
                  <div onClick={() => onOpenAlbum(albumKey)} className="group relative cursor-pointer rounded-lg overflow-hidden shadow-md ring-1 ring-sky-200 dark:ring-sky-400/30 dark:hover:ring-cyan-400/75 dark:hover:shadow-[0_8px_24px_rgba(0,192,255,0.28)] transition-all">
                    <AlbumArt artHash={first.art_hash} title={first.album} subtitle={first.album_artist} sizeHint="md" rounded="rounded-none" className="w-[112px] h-[112px]" />
                    <button
                      type="button"
                      title="Play album"
                      onClick={(e) => { e.stopPropagation(); onPlayTrack(groupTracks[0], groupTracks); }}
                      className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 w-8 h-8 rounded-full bg-sky-600 text-white lb-neon-btn flex items-center justify-center transition-opacity cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </button>
                  </div>
                  <div className="mt-2 text-[11px] text-slate-500 dark:text-sky-300/60 tabular-nums">
                    {first.year ? `${first.year} · ` : ''}{first.format}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <button type="button" onClick={() => onOpenAlbum(albumKey)} className="text-[15px] font-semibold text-slate-900 dark:text-sky-50 hover:text-sky-600 dark:hover:text-cyan-300 truncate text-left cursor-pointer">
                        {first.album}
                      </button>
                      <span className="ml-2 text-xs text-slate-500 dark:text-sky-200/65">
                        {first.album_artist}{first.genre ? ` · ${first.genre}` : ''}
                      </span>
                    </div>
                    <button type="button" onClick={() => onQueueTracks(groupTracks, true)} className="text-[11px] font-medium text-slate-500 dark:text-sky-300/70 hover:text-sky-600 dark:hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer">
                      Queue album
                    </button>
                  </div>

                  <div className="space-y-0.5">
                    {groupTracks.map((tr) => {
                      const active = currentTrackId === tr.id;
                      return (
                        <div
                          key={tr.id}
                          onDoubleClick={() => onPlayTrack(tr, tracks)}
                          className={`group grid grid-cols-[32px_1fr_98px_56px_74px] items-center gap-2.5 px-2 py-1.5 rounded-md text-[13px] cursor-pointer transition-all ${
                            active
                              ? 'bg-sky-500/14 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200 font-medium'
                              : 'border border-transparent hover:bg-sky-100/60 dark:hover:bg-sky-400/10 text-slate-800 dark:text-sky-100'
                          }`}
                        >
                          <button type="button" onClick={() => onPlayTrack(tr, tracks)} className="text-xs font-mono-num text-slate-400 dark:text-sky-300/60 group-hover:text-sky-600 dark:group-hover:text-cyan-300 text-center cursor-pointer">
                            {active && isPlaying ? '▶' : tr.track_num || '·'}
                          </button>
                          <div className="min-w-0 truncate">
                            <span>{tr.title}</span>
                            {tr.artist !== first.album_artist && <span className="ml-2 text-xs text-slate-400 dark:text-sky-300/55">· {tr.artist}</span>}
                          </div>
                          <RatingStars rating={tr.rating} onChange={(r) => onRateTrack(tr.id, r)} />
                          <div className="text-right text-xs font-mono-num text-slate-500 dark:text-sky-200/65">
                            {formatDuration(tr.duration)}
                          </div>
                          <div className="flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                            <LoveButton loved={tr.loved} onToggle={() => onLoveTrack(tr.id, !tr.loved)} size="xs" />
                            <button type="button" title="Queue next" onClick={(e) => { e.stopPropagation(); onQueueTracks([tr], true); }} className="p-1 text-slate-400 dark:text-sky-300/65 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                              <ListPlus className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" title="Edit tags" onClick={(e) => { e.stopPropagation(); onEditTrack(tr); }} className="p-1 text-slate-400 dark:text-sky-300/65 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
