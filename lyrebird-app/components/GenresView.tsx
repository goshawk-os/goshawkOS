import React from 'react';
import type { GenreSummary } from '../types';
import { ArtMosaic } from './AlbumArt';

interface GenresViewProps {
  genres: GenreSummary[];
  onSelectGenre: (genre: string) => void;
}

export const GenresView: React.FC<GenresViewProps> = ({ genres, onSelectGenre }) => {
  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-3.5 flex items-baseline gap-3 border-b border-sky-200/70 dark:border-sky-400/18 shrink-0">
        <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-sky-50">Genres</h1>
        <span className="text-xs text-slate-500 dark:text-sky-300/60 tabular-nums">{genres.length} genres</span>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {genres.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-sky-300/55">No genres indexed yet.</div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-5">
            {genres.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => onSelectGenre(g.name)}
                className="group text-left flex flex-col rounded-xl p-3 bg-white/80 dark:bg-[#071529]/75 backdrop-blur-md border border-sky-200/80 dark:border-sky-400/24 hover:border-sky-500 dark:hover:border-cyan-400/75 dark:hover:shadow-[0_10px_28px_rgba(0,192,255,0.24)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <ArtMosaic artHashes={g.art_hashes} label={g.name} className="w-full aspect-square rounded-lg shadow-sm" />
                <div className="mt-3 text-sm font-semibold text-slate-900 dark:text-sky-50 group-hover:text-sky-600 dark:group-hover:text-cyan-200 transition-colors truncate">{g.name}</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-sky-200/65 tabular-nums">
                  {g.album_count} {g.album_count === 1 ? 'album' : 'albums'} · {g.track_count} tracks
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
