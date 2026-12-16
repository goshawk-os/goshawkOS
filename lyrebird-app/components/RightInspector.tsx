import React, { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Edit3, Maximize2, Sparkles, Trash2, X } from 'lucide-react';
import type { InspectorTab, LyricsResult, Track } from '../types';
import { formatAudioSpec, formatDuration } from '../api';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';
import { SpectrumCanvas } from './SpectrumCanvas';

interface RightInspectorProps {
  tab: InspectorTab;
  onTabChange: (t: InspectorTab) => void;
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  ambientRgb: string;
  analyser: AnalyserNode | null;
  queue: Track[];
  queueIndex: number;
  autoDj: boolean;
  onToggleAutoDj: () => void;
  lyrics: LyricsResult;
  lyricsLoading: boolean;
  onJumpQueue: (index: number) => void;
  onRemoveQueue: (index: number) => void;
  onMoveQueue: (index: number, delta: -1 | 1) => void;
  onClearQueue: () => void;
  onSeek: (time: number) => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onEditTrack: (track: Track) => void;
  onOpenAlbum: (albumKey: string) => void;
  onOpenArtist: (artist: string) => void;
  onOpenTheater: () => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  tab,
  onTabChange,
  currentTrack,
  isPlaying,
  currentTime,
  ambientRgb,
  analyser,
  queue,
  queueIndex,
  autoDj,
  onToggleAutoDj,
  lyrics,
  lyricsLoading,
  onJumpQueue,
  onRemoveQueue,
  onMoveQueue,
  onClearQueue,
  onSeek,
  onRateTrack,
  onLoveTrack,
  onEditTrack,
  onOpenAlbum,
  onOpenArtist,
  onOpenTheater,
}) => {
  const activeLyricRef = useRef<HTMLButtonElement | null>(null);

  let activeSyncedIdx = -1;
  if (lyrics.synced.length > 0) {
    for (let i = 0; i < lyrics.synced.length; i++) {
      if (lyrics.synced[i].time <= currentTime + 0.15) activeSyncedIdx = i;
      else break;
    }
  }

  useEffect(() => {
    if (tab === 'lyrics' && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeSyncedIdx, tab]);

  const tabBtn = (active: boolean) =>
    `flex-1 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap cursor-pointer ${
      active
        ? 'bg-white text-sky-700 shadow-sm lb-neon-active dark:text-cyan-200'
        : 'border border-transparent text-slate-500 dark:text-sky-200/60 hover:text-slate-900 dark:hover:text-sky-50'
    }`;

  return (
    <aside className="w-[324px] shrink-0 h-full flex flex-col border-l border-sky-200/80 dark:border-sky-400/20 bg-white/85 lb-glass-panel">
      <div className="px-3.5 h-14 flex items-center border-b border-sky-200/70 dark:border-sky-400/18 shrink-0">
        <div className="w-full flex items-center gap-1 p-1 rounded-lg bg-sky-100/80 dark:bg-[#051020]/90 border border-sky-200/70 dark:border-sky-400/22">
          <button type="button" onClick={() => onTabChange('now_playing')} className={tabBtn(tab === 'now_playing')}>
            Now Playing
          </button>
          <button type="button" onClick={() => onTabChange('queue')} className={tabBtn(tab === 'queue')}>
            Up Next ({Math.max(0, queue.length - queueIndex - 1)})
          </button>
          <button type="button" onClick={() => onTabChange('lyrics')} className={tabBtn(tab === 'lyrics')}>
            Lyrics
          </button>
        </div>
      </div>

      {tab === 'now_playing' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!currentTrack ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-slate-500 dark:text-sky-200/55">
              <p className="text-sm font-medium text-slate-700 dark:text-sky-100">Nothing playing yet</p>
              <p className="mt-1 text-xs opacity-80">Double-click any album or track to begin listening.</p>
            </div>
          ) : (
            <>
              <div
                onClick={onOpenTheater}
                className="group relative cursor-pointer rounded-xl overflow-hidden shadow-xl ring-1 ring-sky-200 dark:ring-cyan-400/35 dark:shadow-[0_12px_34px_rgba(0,175,255,0.24)]"
              >
                <AlbumArt artHash={currentTrack.art_hash} title={currentTrack.album} subtitle={currentTrack.album_artist} sizeHint="xl" rounded="rounded-none" className="w-full" />
                <div className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity p-2 rounded-lg bg-[#041022]/80 border border-cyan-400/45 text-cyan-200 backdrop-blur-md">
                  <Maximize2 className="w-4 h-4" />
                </div>
              </div>

              <div className="rounded-lg px-2 py-1.5 dark:bg-[#051022]/75 dark:border dark:border-sky-400/20">
                <SpectrumCanvas analyser={analyser} isPlaying={isPlaying} accentRgb={ambientRgb} height={42} bars={34} />
              </div>

              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-950 dark:text-sky-50 leading-snug">{currentTrack.title}</h2>
                  <LoveButton loved={currentTrack.loved} onToggle={() => onLoveTrack(currentTrack.id, !currentTrack.loved)} size="md" />
                </div>
                <button type="button" onClick={() => onOpenArtist(currentTrack.album_artist)} className="block text-sm font-medium text-sky-600 dark:text-cyan-300 hover:underline truncate max-w-full text-left cursor-pointer">
                  {currentTrack.artist}
                </button>
                <button type="button" onClick={() => onOpenAlbum(currentTrack.album_key)} className="block text-xs text-slate-500 dark:text-sky-200/65 hover:text-slate-900 dark:hover:text-sky-50 truncate max-w-full text-left cursor-pointer">
                  {currentTrack.album}{currentTrack.year ? ` · ${currentTrack.year}` : ''}
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-sky-200/70 dark:border-sky-400/18">
                <RatingStars rating={currentTrack.rating} onChange={(r) => onRateTrack(currentTrack.id, r)} size="sm" />
                <button type="button" onClick={() => onEditTrack(currentTrack)} className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-sky-200/70 hover:text-sky-600 dark:hover:text-cyan-300 transition-colors cursor-pointer">
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Tags
                </button>
              </div>

              <div className="pt-2 border-t border-sky-200/70 dark:border-sky-400/18 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 dark:text-sky-300/50">Audio</span>
                  <span className="font-mono-num text-slate-700 dark:text-cyan-200/90 text-right">{formatAudioSpec(currentTrack)}</span>
                </div>
                {currentTrack.genre && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400 dark:text-sky-300/50">Genre</span>
                    <span className="text-slate-700 dark:text-sky-100/85 text-right truncate">{currentTrack.genre}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 dark:text-sky-300/50">Plays</span>
                  <span className="tabular-nums text-slate-700 dark:text-sky-100/85">{currentTrack.play_count}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 dark:text-sky-300/50">Track</span>
                  <span className="tabular-nums text-slate-700 dark:text-sky-100/85">{currentTrack.track_num || '—'} · Disc {currentTrack.disc_num || 1}</span>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'queue' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-sky-200/70 dark:border-sky-400/18 shrink-0">
            <button
              type="button"
              onClick={onToggleAutoDj}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                autoDj
                  ? 'bg-sky-500/18 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200'
                  : 'border border-transparent bg-sky-100/70 dark:bg-[#0B203B]/75 text-slate-600 dark:text-sky-200/70 hover:text-slate-900 dark:hover:text-sky-50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-DJ: {autoDj ? 'On' : 'Off'}
            </button>
            {queue.length > 0 && (
              <button type="button" onClick={onClearQueue} className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-sky-200/65 hover:text-rose-400 transition-colors cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {queue.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-sky-300/50">Queue is empty.</div>
            ) : (
              queue.map((tr, idx) => {
                const isCurrent = idx === queueIndex;
                return (
                  <div
                    key={`${tr.id}-${idx}`}
                    onClick={() => onJumpQueue(idx)}
                    className={`group flex items-center gap-2.5 p-1.5 rounded-lg cursor-pointer transition-all ${
                      isCurrent
                        ? 'bg-sky-500/15 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200'
                        : idx < queueIndex
                        ? 'border border-transparent opacity-50 hover:opacity-85 hover:bg-sky-100/60 dark:hover:bg-sky-400/10'
                        : 'border border-transparent hover:bg-sky-100/60 dark:hover:bg-sky-400/10 text-slate-800 dark:text-sky-100'
                    }`}
                  >
                    <AlbumArt artHash={tr.art_hash} title={tr.album} sizeHint="sm" className="w-9 h-9" rounded="rounded" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{tr.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-sky-200/60 truncate">
                        {tr.artist} · <span className="font-mono-num">{formatDuration(tr.duration)}</span>
                      </div>
                    </div>
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                      {idx > 0 && (
                        <button type="button" onClick={() => onMoveQueue(idx, -1)} className="p-1 text-slate-400 dark:text-sky-300/65 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                          <ArrowUp className="w-3 h-3" />
                        </button>
                      )}
                      {idx < queue.length - 1 && (
                        <button type="button" onClick={() => onMoveQueue(idx, 1)} className="p-1 text-slate-400 dark:text-sky-300/65 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer">
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      )}
                      <button type="button" onClick={() => onRemoveQueue(idx)} className="p-1 text-slate-400 dark:text-sky-300/65 hover:text-rose-400 cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'lyrics' && (
        <div className="flex-1 overflow-y-auto p-4">
          {!currentTrack ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-sky-300/50">Play a track to display lyrics.</div>
          ) : lyricsLoading ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-sky-300/55">Loading lyrics...</div>
          ) : lyrics.synced.length > 0 ? (
            <div className="space-y-2.5 pb-16">
              <div className="text-[11px] text-slate-400 dark:text-sky-300/50 mb-3">
                Synced · {lyrics.source} (click any line to seek)
              </div>
              {lyrics.synced.map((line, i) => {
                const isActive = i === activeSyncedIdx;
                return (
                  <button
                    key={`${line.time}-${i}`}
                    ref={isActive ? activeLyricRef : null}
                    type="button"
                    onClick={() => onSeek(line.time)}
                    className={`block w-full text-left leading-relaxed transition-all cursor-pointer ${
                      isActive
                        ? 'text-[15px] font-semibold text-sky-600 dark:text-cyan-300 lb-neon-text-glow'
                        : 'text-[13px] text-slate-500 dark:text-sky-200/55 hover:text-slate-900 dark:hover:text-sky-100'
                    }`}
                  >
                    {line.text || '♪'}
                  </button>
                );
              })}
            </div>
          ) : lyrics.plain ? (
            <div className="space-y-3">
              <div className="text-[11px] text-slate-400 dark:text-sky-300/50">{lyrics.source}</div>
              <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-slate-700 dark:text-sky-100/85">{lyrics.plain}</pre>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-slate-500 dark:text-sky-200/60 space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-sky-100">No lyrics found</p>
              <p className="text-xs opacity-80 leading-relaxed">
                Lyrebird automatically loads embedded lyrics or companion <code>.lrc</code> / <code>.txt</code> files next to your music. You can also paste lyrics in Edit Tags.
              </p>
              <button
                type="button"
                onClick={() => onEditTrack(currentTrack)}
                className="mt-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-100 dark:bg-[#0B213D] border border-sky-200 dark:border-sky-400/35 text-slate-800 dark:text-cyan-200 hover:bg-sky-200/80 dark:hover:bg-[#103057] dark:hover:border-cyan-400/65 transition-all cursor-pointer"
              >
                Add Lyrics in Tag Editor
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
