import React, { useEffect, useState } from 'react';
import { Edit3, ListPlus, Play, Shuffle } from 'lucide-react';
import { api, formatDuration, formatTotalTime } from '../api';
import type { AlbumSummary, ArtistSummary, Track } from '../types';
import { AlbumArt, ArtMosaic } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';

interface ArtistsViewProps {
  artists: ArtistSummary[];
  selectedArtist: string;
  currentTrackId: number | null;
  isPlaying: boolean;
  onSelectArtist: (artist: string) => void;
  onSelectAlbum: (album: AlbumSummary) => void;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onShuffleTracks: (tracks: Track[]) => void;
  onQueueTracks: (tracks: Track[], next?: boolean) => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onEditTrack: (track: Track) => void;
}

export const ArtistsView: React.FC<ArtistsViewProps> = ({
  artists,
  selectedArtist,
  currentTrackId,
  isPlaying,
  onSelectArtist,
  onSelectAlbum,
  onPlayTrack,
  onShuffleTracks,
  onQueueTracks,
  onRateTrack,
  onLoveTrack,
  onEditTrack,
}) => {
  const [artistAlbums, setArtistAlbums] = useState<AlbumSummary[]>([]);
  const [artistTracks, setArtistTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);

  const activeName = selectedArtist || artists[0]?.name || '';
  const activeSummary = artists.find((a) => a.name === activeName) || null;

  useEffect(() => {
    if (!activeName) {
      setArtistAlbums([]);
      setArtistTracks([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all([
      api.albums({ artist: activeName, sort: 'year_desc' }),
      api.tracks({ artist: activeName, sort: 'album', limit: 1000 }),
    ])
      .then(([alRes, trRes]) => {
        if (cancelled) return;
        setArtistAlbums(alRes.albums);
        setArtistTracks(trRes.tracks);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeName]);

  if (artists.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500 dark:text-sky-300/55">
        No artists found in this filter.
      </div>
    );
  }

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left: Artist Directory */}
      <aside className="w-64 lg:w-72 shrink-0 border-r border-sky-200/80 dark:border-sky-400/18 flex flex-col min-h-0 bg-sky-50/70 dark:bg-[#061122]/70 backdrop-blur-lg">
        <div className="px-4 py-3 border-b border-sky-200/70 dark:border-sky-400/18 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300/55">
            Artists
          </span>
          <span className="font-mono-num text-[11px] text-slate-400 dark:text-sky-300/55">
            {artists.length.toLocaleString()}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {artists.map((artist) => {
            const active = artist.name === activeName;
            return (
              <button
                key={artist.name}
                type="button"
                onClick={() => onSelectArtist(artist.name)}
                className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-3 text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-500/14 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200'
                    : 'border border-transparent text-slate-700 dark:text-sky-100/80 hover:bg-sky-100/60 dark:hover:bg-sky-400/10'
                }`}
              >
                <ArtMosaic
                  artHashes={artist.art_hashes}
                  label={artist.name}
                  className="w-10 h-10 rounded-md shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium truncate">{artist.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-sky-200/60 truncate font-mono-num">
                    {artist.album_count} {artist.album_count === 1 ? 'album' : 'albums'} · {artist.track_count} tracks
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right: Artist Discography & Tracks */}
      <section className="flex-1 overflow-y-auto px-6 py-6 space-y-8 min-w-0">
        {activeSummary && (
          <div className="flex flex-wrap items-center justify-between gap-5 pb-6 border-b border-sky-200/70 dark:border-sky-400/18">
            <div className="flex items-center gap-5 min-w-0">
              <ArtMosaic
                artHashes={activeSummary.art_hashes}
                label={activeSummary.name}
                className="w-24 h-24 rounded-xl shadow-lg ring-1 ring-sky-200 dark:ring-cyan-400/35 dark:shadow-[0_10px_28px_rgba(0,180,255,0.22)] shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-widest text-sky-600 dark:text-cyan-300 font-semibold">
                  Artist Discography
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-sky-50 lb-neon-text-glow truncate mt-0.5">
                  {activeSummary.name}
                </h1>
                <div className="text-xs text-slate-500 dark:text-sky-200/65 mt-1.5 font-mono-num">
                  {activeSummary.album_count} {activeSummary.album_count === 1 ? 'Album' : 'Albums'} ·{' '}
                  {activeSummary.track_count} Tracks · {formatTotalTime(activeSummary.total_duration)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={artistTracks.length === 0}
                onClick={() => artistTracks[0] && onPlayTrack(artistTracks[0], artistTracks)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn text-xs font-semibold transition-all disabled:opacity-40 cursor-pointer"
              >
                <Play size={14} className="fill-current" />
                Play All
              </button>
              <button
                type="button"
                disabled={artistTracks.length === 0}
                onClick={() => onShuffleTracks(artistTracks)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-200 dark:border-sky-400/30 bg-white dark:bg-[#0B213D]/80 hover:bg-sky-50 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 text-xs font-medium text-slate-800 dark:text-sky-100 transition-all disabled:opacity-40 cursor-pointer"
              >
                <Shuffle size={13} />
                Shuffle
              </button>
              <button
                type="button"
                disabled={artistTracks.length === 0}
                onClick={() => onQueueTracks(artistTracks)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-200 dark:border-sky-400/30 bg-white dark:bg-[#0B213D]/80 hover:bg-sky-50 dark:hover:bg-[#103057] dark:hover:border-cyan-400/60 text-xs font-medium text-slate-800 dark:text-sky-100 transition-all disabled:opacity-40 cursor-pointer"
              >
                <ListPlus size={14} />
                Queue
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-xs text-slate-500 dark:text-sky-300/55 py-8">Loading discography…</div>
        ) : (
          <>
            {/* Albums Grid */}
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300/60">
                Albums ({artistAlbums.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
                {artistAlbums.map((alb) => (
                  <div key={alb.album_key} className="group flex flex-col">
                    <div
                      onClick={() => onSelectAlbum(alb)}
                      className="relative aspect-square rounded-lg overflow-hidden shadow-md cursor-pointer ring-1 ring-sky-200/80 dark:ring-sky-400/25 dark:group-hover:ring-cyan-400/75 dark:group-hover:shadow-[0_10px_24px_rgba(0,192,255,0.28)] transition-all"
                    >
                      <AlbumArt
                        artHash={alb.art_hash}
                        title={alb.album}
                        subtitle={alb.album_artist}
                        sizeHint="lg"
                        className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#030B1A]/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-end p-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const tracksOfAlbum = artistTracks.filter((t) => t.album_key === alb.album_key);
                            if (tracksOfAlbum[0]) onPlayTrack(tracksOfAlbum[0], tracksOfAlbum);
                          }}
                          title="Play Album"
                          className="w-9 h-9 rounded-full bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                        >
                          <Play size={15} className="fill-current ml-0.5" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectAlbum(alb)}
                      className="mt-2 text-left text-[13px] font-semibold text-slate-900 dark:text-sky-50 truncate hover:text-sky-600 dark:hover:text-cyan-300 cursor-pointer"
                    >
                      {alb.album}
                    </button>
                    <div className="text-[11px] text-slate-500 dark:text-sky-200/60 font-mono-num truncate">
                      {alb.year ? `${alb.year} · ` : ''}
                      {alb.track_count} tracks · {alb.formats}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Artist Tracks Grouped Table */}
            <div className="space-y-3 pb-8">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-300/60">
                All Tracks ({artistTracks.length})
              </h2>
              <div className="rounded-xl border border-sky-200/80 dark:border-sky-400/22 overflow-hidden bg-white/70 dark:bg-[#061326]/65 backdrop-blur-md">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-sky-200/80 dark:border-sky-400/18 text-[11px] uppercase tracking-wider text-slate-500 dark:text-sky-300/55">
                      <th className="py-2 pl-3 pr-2 w-10">#</th>
                      <th className="py-2 px-2">Title</th>
                      <th className="py-2 px-2 hidden md:table-cell">Album</th>
                      <th className="py-2 px-2 w-24 hidden lg:table-cell">Rating</th>
                      <th className="py-2 px-2 w-16 text-right">Time</th>
                      <th className="py-2 pl-2 pr-3 w-20 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-100 dark:divide-sky-400/10 text-[13px]">
                    {artistTracks.map((tr) => {
                      const active = tr.id === currentTrackId;
                      return (
                        <tr
                          key={tr.id}
                          onDoubleClick={() => onPlayTrack(tr, artistTracks)}
                          className={`group transition-colors ${
                            active
                              ? 'bg-sky-500/14 dark:bg-sky-500/22 text-sky-700 dark:text-cyan-200'
                              : 'hover:bg-sky-100/60 dark:hover:bg-sky-400/10 text-slate-800 dark:text-sky-100'
                          }`}
                        >
                          <td className="py-2 pl-3 pr-2 font-mono-num text-xs text-slate-400 dark:text-sky-300/60">
                            {active && isPlaying ? (
                              <span className="inline-flex items-end gap-[2px] h-3">
                                <span className="w-[2px] h-full bg-sky-500 dark:bg-cyan-300 lb-playing-bar" />
                                <span className="w-[2px] h-full bg-sky-500 dark:bg-cyan-300 lb-playing-bar [animation-delay:0.2s]" />
                                <span className="w-[2px] h-full bg-sky-500 dark:bg-cyan-300 lb-playing-bar [animation-delay:0.4s]" />
                              </span>
                            ) : (
                              tr.track_num || '·'
                            )}
                          </td>
                          <td className="py-2 px-2">
                            <button
                              type="button"
                              onClick={() => onPlayTrack(tr, artistTracks)}
                              className="font-medium text-left hover:underline cursor-pointer truncate max-w-[340px] block"
                            >
                              {tr.title}
                            </button>
                          </td>
                          <td className="py-2 px-2 text-xs text-slate-500 dark:text-sky-200/65 hidden md:table-cell truncate max-w-[240px]">
                            {tr.album}
                          </td>
                          <td className="py-2 px-2 hidden lg:table-cell">
                            <RatingStars rating={tr.rating} onChange={(r) => onRateTrack(tr.id, r)} size="xs" />
                          </td>
                          <td className="py-2 px-2 font-mono-num text-xs text-slate-500 dark:text-sky-200/65 text-right">
                            {formatDuration(tr.duration)}
                          </td>
                          <td className="py-2 pl-2 pr-3 text-right">
                            <div className="inline-flex items-center gap-1 opacity-70 group-hover:opacity-100">
                              <LoveButton loved={tr.loved} onToggle={() => onLoveTrack(tr.id, !tr.loved)} size="sm" />
                              <button
                                type="button"
                                onClick={() => onQueueTracks([tr], true)}
                                title="Play Next"
                                className="p-1 rounded hover:bg-sky-200/70 dark:hover:bg-sky-400/18 text-slate-500 dark:text-sky-300/65 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer"
                              >
                                <ListPlus size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditTrack(tr)}
                                title="Edit Tags & Artwork"
                                className="p-1 rounded hover:bg-sky-200/70 dark:hover:bg-sky-400/18 text-slate-500 dark:text-sky-300/65 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer"
                              >
                                <Edit3 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
