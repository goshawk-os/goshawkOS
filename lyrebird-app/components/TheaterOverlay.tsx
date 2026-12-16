import React, { useState } from 'react';
import { Minimize2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import type { LyricsResult, RepeatMode, Track } from '../types';
import { formatAudioSpec, formatDuration } from '../api';
import { AlbumArt } from './AlbumArt';
import { LoveButton, RatingStars } from './RatingStars';
import { SpectrumCanvas } from './SpectrumCanvas';

interface TheaterOverlayProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  ambientRgb: string;
  analyser: AnalyserNode | null;
  lyrics: LyricsResult;
  queue: Track[];
  queueIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onRateTrack: (trackId: number, rating: number) => void;
  onLoveTrack: (trackId: number, loved: boolean) => void;
  onJumpQueue: (index: number) => void;
}

export const TheaterOverlay: React.FC<TheaterOverlayProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  ambientRgb,
  analyser,
  lyrics,
  queue,
  queueIndex,
  shuffle,
  repeat,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onRateTrack,
  onLoveTrack,
  onJumpQueue,
}) => {
  const [sideTab, setSideTab] = useState<'queue' | 'lyrics'>(lyrics.synced.length > 0 || lyrics.plain ? 'lyrics' : 'queue');
  const safeDuration = duration > 0 ? duration : track.duration || 0;
  const pct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;

  let activeSyncedIdx = -1;
  for (let i = 0; i < lyrics.synced.length; i++) {
    if (lyrics.synced[i].time <= currentTime + 0.15) activeSyncedIdx = i;
    else break;
  }

  return (
    <div
      className="lb-always-dark fixed inset-0 z-50 flex flex-col text-sky-50 overflow-hidden"
      style={{
        background: `radial-gradient(circle at 26% 42%, rgba(0, 178, 255, 0.28) 0%, rgba(${ambientRgb}, 0.14) 28%, rgba(4, 10, 22, 0.97) 60%, #020610 100%)`,
      }}
    >
      <div className="h-14 px-7 flex items-center justify-between shrink-0 border-b border-sky-400/18 bg-[#050E1D]/65 backdrop-blur-xl">
        <div className="text-xs font-medium text-sky-200/70">
          Theater Mode · <span className="font-mono-num text-cyan-200">{formatAudioSpec(track)}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0A203E]/80 hover:bg-[#10305C] border border-sky-400/35 hover:border-cyan-400/70 text-sky-50 transition-all cursor-pointer"
        >
          <Minimize2 className="w-3.5 h-3.5 text-cyan-300" />
          Exit Theater
        </button>
      </div>

      <div className="flex-1 min-h-0 px-10 pb-8 grid grid-cols-1 lg:grid-cols-[minmax(360px,520px)_1fr] gap-12 items-center max-w-[1280px] w-full mx-auto">
        <div className="flex flex-col items-center">
          <div className="w-full max-w-[440px] rounded-2xl overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.75),0_0_42px_rgba(0,192,255,0.28)] ring-1 ring-cyan-400/45">
            <AlbumArt artHash={track.art_hash} title={track.album} subtitle={track.album_artist} sizeHint="xl" rounded="rounded-none" className="w-full" />
          </div>
          <div className="w-full max-w-[440px] mt-5 px-3 py-2 rounded-xl bg-[#051124]/75 border border-sky-400/25 shadow-[0_0_20px_rgba(0,180,255,0.14)]">
            <SpectrumCanvas analyser={analyser} isPlaying={isPlaying} accentRgb="0, 212, 255" height={54} bars={48} />
          </div>
        </div>

        <div className="flex flex-col h-full max-h-[560px] justify-between min-h-0">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-3xl font-bold tracking-tight text-sky-50 lb-neon-text-glow leading-tight" style={{ textWrap: 'balance' }}>
                  {track.title}
                </h1>
                <div className="mt-1.5 text-lg font-medium text-cyan-300 truncate">{track.artist}</div>
                <div className="mt-0.5 text-sm text-sky-200/65 truncate">
                  {track.album}{track.year ? ` · ${track.year}` : ''}{track.genre ? ` · ${track.genre}` : ''}
                </div>
              </div>
              <LoveButton loved={track.loved} onToggle={() => onLoveTrack(track.id, !track.loved)} size="md" />
            </div>
            <RatingStars rating={track.rating} onChange={(r) => onRateTrack(track.id, r)} size="sm" />
          </div>

          <div className="my-5 flex-1 min-h-0 flex flex-col rounded-xl bg-[#061327]/78 backdrop-blur-xl border border-sky-400/28 shadow-[0_0_28px_rgba(0,164,255,0.14)] overflow-hidden">
            <div className="px-3 py-2 flex items-center gap-2 border-b border-sky-400/20">
              <button
                type="button"
                onClick={() => setSideTab('lyrics')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  sideTab === 'lyrics'
                    ? 'lb-neon-active text-cyan-200'
                    : 'border border-transparent text-sky-200/60 hover:text-sky-50'
                }`}
              >
                Lyrics
              </button>
              <button
                type="button"
                onClick={() => setSideTab('queue')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  sideTab === 'queue'
                    ? 'lb-neon-active text-cyan-200'
                    : 'border border-transparent text-sky-200/60 hover:text-sky-50'
                }`}
              >
                Up Next ({Math.max(0, queue.length - queueIndex - 1)})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {sideTab === 'lyrics' ? (
                lyrics.synced.length > 0 ? (
                  <div className="space-y-2.5">
                    {lyrics.synced.map((line, i) => (
                      <button
                        key={`${line.time}-${i}`}
                        type="button"
                        onClick={() => onSeek(line.time)}
                        className={`block text-left leading-relaxed transition-all cursor-pointer ${
                          i === activeSyncedIdx
                            ? 'text-lg font-semibold text-cyan-300 lb-neon-text-glow'
                            : 'text-sm text-sky-200/50 hover:text-sky-100'
                        }`}
                      >
                        {line.text || '♪'}
                      </button>
                    ))}
                  </div>
                ) : lyrics.plain ? (
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-sky-100/85">{lyrics.plain}</pre>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-sky-300/50">No embedded or .lrc lyrics for this track.</div>
                )
              ) : (
                <div className="space-y-1">
                  {queue.slice(queueIndex + 1, queueIndex + 30).map((qTrack, rel) => {
                    const realIdx = queueIndex + 1 + rel;
                    return (
                      <button
                        key={`${qTrack.id}-${realIdx}`}
                        type="button"
                        onClick={() => onJumpQueue(realIdx)}
                        className="w-full flex items-center gap-3 p-1.5 rounded-lg hover:bg-sky-400/12 border border-transparent hover:border-sky-400/25 text-left transition-all cursor-pointer"
                      >
                        <AlbumArt artHash={qTrack.art_hash} title={qTrack.album} sizeHint="sm" className="w-9 h-9" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-sky-50 truncate">{qTrack.title}</div>
                          <div className="text-[11px] text-sky-200/60 truncate">{qTrack.artist}</div>
                        </div>
                        <span className="text-xs font-mono-num text-sky-300/60">{formatDuration(qTrack.duration)}</span>
                      </button>
                    );
                  })}
                  {queue.length <= queueIndex + 1 && <div className="py-8 text-center text-xs text-sky-300/50">End of queue.</div>}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-10 text-right text-xs font-mono-num text-sky-200/70">{formatDuration(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={safeDuration || 100}
                step={0.1}
                value={Math.min(currentTime, safeDuration || 100)}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="lb-slider flex-1"
                style={{
                  background: `linear-gradient(to right, #1e7bff 0%, #00d4ff ${pct}%, rgba(56,189,248,0.22) ${pct}%)`,
                  height: 5,
                  borderRadius: 999,
                }}
              />
              <span className="w-10 text-left text-xs font-mono-num text-sky-200/70">{formatDuration(safeDuration)}</span>
            </div>

            <div className="flex items-center justify-center gap-5">
              <button
                type="button"
                onClick={onToggleShuffle}
                className={`p-2 rounded-lg transition-all cursor-pointer ${
                  shuffle ? 'text-cyan-300 bg-sky-400/18 border border-cyan-400/45 shadow-[0_0_12px_rgba(0,212,255,0.3)]' : 'text-sky-200/65 hover:text-sky-50'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button type="button" onClick={onPrev} className="p-2 text-sky-100 hover:text-cyan-200 cursor-pointer">
                <SkipBack className="w-5 h-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                className="w-12 h-12 rounded-full lb-neon-btn flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
              </button>
              <button type="button" onClick={onNext} className="p-2 text-sky-100 hover:text-cyan-200 cursor-pointer">
                <SkipForward className="w-5 h-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onCycleRepeat}
                className={`p-2 rounded-lg transition-all cursor-pointer ${
                  repeat !== 'off' ? 'text-cyan-300 bg-sky-400/18 border border-cyan-400/45 shadow-[0_0_12px_rgba(0,212,255,0.3)]' : 'text-sky-200/65 hover:text-sky-50'
                }`}
              >
                {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
