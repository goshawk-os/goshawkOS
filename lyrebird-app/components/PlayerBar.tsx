import React from 'react';
import {
  Maximize2,
  PanelRight,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatAudioSpec, formatDuration } from '../api';
import type { EqState, RepeatMode, Track } from '../types';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';

interface PlayerBarProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  eq: EqState;
  isTheater: boolean;
  inspectorOpen: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onOpenEq: () => void;
  onToggleTheater: () => void;
  onToggleInspector: () => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onArtistClick: (artist: string) => void;
  onAlbumClick: (albumKey: string) => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeat,
  eq,
  isTheater,
  inspectorOpen,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onOpenEq,
  onToggleTheater,
  onToggleInspector,
  onRateTrack,
  onLoveTrack,
  onArtistClick,
  onAlbumClick,
}) => {
  const safeDuration = duration > 0 ? duration : track?.duration || 0;
  const pct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;

  return (
    <footer className="h-[84px] shrink-0 border-t border-sky-200 dark:border-sky-400/28 bg-white/95 lb-glass-bar px-4 flex items-center justify-between gap-4 z-30">
      {/* Left: Now Playing Cover + Title + Artist/Album */}
      <div className="flex items-center gap-3.5 min-w-0 w-[29%] max-w-[370px]">
        {track ? (
          <>
            <button
              type="button"
              onClick={onToggleTheater}
              title={isTheater ? 'Exit Theater Mode' : 'Open Theater Mode (T)'}
              className="group relative shrink-0 cursor-pointer rounded-md dark:ring-1 dark:ring-cyan-400/35 dark:shadow-[0_0_16px_rgba(0,188,255,0.22)]"
            >
              <AlbumArt
                artHash={track.art_hash}
                title={track.album}
                subtitle={track.album_artist}
                sizeHint="sm"
                rounded="rounded-md"
                className="w-[54px] h-[54px] shadow-md"
              />
              <span className="absolute inset-0 rounded-md bg-[#041022]/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-cyan-200">
                <Maximize2 size={14} />
              </span>
            </button>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[13px] font-semibold text-slate-900 dark:text-sky-50 truncate">
                  {track.title}
                </span>
                <LoveButton
                  loved={track.loved}
                  onToggle={() => onLoveTrack(track.id, !track.loved)}
                  size="sm"
                />
              </div>
              <div className="text-xs text-slate-500 dark:text-sky-200/70 truncate">
                <button
                  type="button"
                  onClick={() => onArtistClick(track.album_artist || track.artist)}
                  className="hover:text-sky-600 dark:hover:text-cyan-300 hover:underline cursor-pointer"
                >
                  {track.artist}
                </button>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onAlbumClick(track.album_key)}
                  className="hover:text-sky-600 dark:hover:text-cyan-300 hover:underline cursor-pointer"
                >
                  {track.album}
                </button>
              </div>
              <div className="hidden sm:flex items-center gap-2 pt-0.5">
                <RatingStars rating={track.rating} onChange={(r) => onRateTrack(track.id, r)} size="xs" />
                <span className="font-mono-num text-[10px] text-slate-400 dark:text-sky-300/55 truncate">
                  {formatAudioSpec(track)}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="text-xs text-slate-400 dark:text-sky-300/50 pl-1">
            Select any track or album to begin listening
          </div>
        )}
      </div>

      {/* Center: Transport Controls + Glowing Blue Scrubber */}
      <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5 min-w-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleShuffle}
            title="Shuffle (S)"
            aria-label="Toggle Shuffle"
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              shuffle
                ? 'text-sky-600 dark:text-cyan-300 dark:drop-shadow-[0_0_8px_rgba(0,216,255,0.85)]'
                : 'text-slate-500 dark:text-sky-200/60 hover:text-slate-900 dark:hover:text-sky-50'
            }`}
          >
            <Shuffle size={15} />
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={!track}
            title="Previous Track (Ctrl+Left)"
            aria-label="Previous Track"
            className="p-1.5 rounded-md text-slate-700 dark:text-sky-100 hover:text-slate-950 dark:hover:text-cyan-200 disabled:opacity-35 transition-colors cursor-pointer"
          >
            <SkipBack size={18} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!track}
            title="Play / Pause (Space)"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 rounded-full bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn flex items-center justify-center transition-all duration-150 hover:scale-105 disabled:opacity-35 cursor-pointer"
          >
            {isPlaying ? <Pause size={18} className="fill-current" /> : <Play size={18} className="fill-current ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!track}
            title="Next Track (Ctrl+Right)"
            aria-label="Next Track"
            className="p-1.5 rounded-md text-slate-700 dark:text-sky-100 hover:text-slate-950 dark:hover:text-cyan-200 disabled:opacity-35 transition-colors cursor-pointer"
          >
            <SkipForward size={18} className="fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            title={`Repeat: ${repeat} (R)`}
            aria-label="Cycle Repeat Mode"
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              repeat !== 'off'
                ? 'text-sky-600 dark:text-cyan-300 dark:drop-shadow-[0_0_8px_rgba(0,216,255,0.85)]'
                : 'text-slate-500 dark:text-sky-200/60 hover:text-slate-900 dark:hover:text-sky-50'
            }`}
          >
            {repeat === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
          </button>
        </div>

        {/* Progress Scrubber */}
        <div className="w-full flex items-center gap-2.5">
          <span className="font-mono-num text-[11px] text-slate-500 dark:text-sky-200/65 w-10 text-right shrink-0">
            {formatDuration(currentTime)}
          </span>
          <div className="relative flex-1 h-4 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-sky-200/80 dark:bg-sky-400/20 overflow-hidden pointer-events-none">
              <div
                className="h-full bg-gradient-to-r from-[#1E7BFF] via-[#00C8FF] to-[#7DF2FF] rounded-full shadow-[0_0_10px_rgba(0,212,255,0.8)]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={safeDuration || 1}
              step={0.25}
              value={Math.min(currentTime, safeDuration || 1)}
              disabled={!track}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              aria-label="Seek track position"
              className="lb-slider lb-slider-overlay absolute inset-0 w-full h-full disabled:cursor-default"
            />
          </div>
          <span className="font-mono-num text-[11px] text-slate-500 dark:text-sky-200/65 w-10 shrink-0">
            {formatDuration(safeDuration)}
          </span>
        </div>
      </div>

      {/* Right: EQ, Theater, Inspector Drawer, Volume */}
      <div className="flex items-center justify-end gap-2 w-[26%] max-w-[300px] shrink-0">
        <button
          type="button"
          onClick={onOpenEq}
          title={eq.enabled ? `Equalizer (${eq.preset})` : 'Equalizer (Off)'}
          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
            eq.enabled
              ? 'bg-sky-500/18 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200'
              : 'border border-transparent text-slate-500 dark:text-sky-200/65 hover:text-slate-900 dark:hover:text-sky-50 hover:bg-sky-100 dark:hover:bg-sky-400/12'
          }`}
        >
          <Sliders size={14} />
          <span className="hidden xl:inline">EQ</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheater}
          title="Theater Showcase Mode (T)"
          aria-label="Toggle Theater Mode"
          className={`p-1.5 rounded-md transition-all cursor-pointer ${
            isTheater
              ? 'bg-sky-500/18 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200'
              : 'border border-transparent text-slate-500 dark:text-sky-200/65 hover:text-slate-900 dark:hover:text-sky-50 hover:bg-sky-100 dark:hover:bg-sky-400/12'
          }`}
        >
          <Maximize2 size={15} />
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          title="Toggle Now Playing, Queue & Lyrics Panel"
          aria-label="Toggle Inspector Panel"
          className={`p-1.5 rounded-md transition-all cursor-pointer ${
            inspectorOpen
              ? 'bg-sky-500/18 text-sky-700 border border-sky-400/45 lb-neon-active dark:text-cyan-200'
              : 'border border-transparent text-slate-500 dark:text-sky-200/65 hover:text-slate-900 dark:hover:text-sky-50 hover:bg-sky-100 dark:hover:bg-sky-400/12'
          }`}
        >
          <PanelRight size={15} />
        </button>

        <div className="hidden sm:flex items-center gap-2 pl-1">
          <button
            type="button"
            onClick={onToggleMute}
            title="Mute (M)"
            aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
            className="p-1.5 rounded-md text-slate-500 dark:text-sky-200/65 hover:text-slate-900 dark:hover:text-cyan-200 cursor-pointer"
          >
            {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          {(() => {
            const effectiveVol = muted ? 0 : volume;
            const volPct = Math.round(Math.max(0, Math.min(1, effectiveVol)) * 100);
            return (
              <div
                className="relative w-24 h-5 flex items-center"
                title={`Volume: ${volPct}%`}
              >
                <div className="w-full h-1.5 rounded-full bg-sky-200 dark:bg-sky-400/20 overflow-hidden pointer-events-none">
                  <div
                    className="h-full bg-gradient-to-r from-[#1E7BFF] via-[#00C8FF] to-[#7DF2FF] rounded-full shadow-[0_0_8px_rgba(0,212,255,0.75)] transition-[width] duration-75"
                    style={{ width: `${volPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={effectiveVol}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  aria-label="Volume"
                  className="lb-slider lb-slider-overlay absolute inset-0 w-full h-full"
                />
              </div>
            );
          })()}
        </div>
      </div>
    </footer>
  );
};
