import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { downloadVerifiedRavenLinuxTarGz } from '../utils/downloadRavenLinux';
import {
  ArrowLeft,
  Camera,
  Captions,
  Download,
  FolderOpen,
  Globe,
  ListMusic,
  Maximize,
  Minimize,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

type MediaKind = 'demo-video' | 'demo-audio' | 'video' | 'audio';
type DrawerTab = 'queue' | 'audio' | 'video';
type AspectMode = 'auto' | '16:9' | '21:9' | '4:3' | 'fill';

interface ChapterMarker {
  time: number;
  title: string;
}

interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

interface QueueItem {
  id: string;
  title: string;
  subtitle: string;
  kind: MediaKind;
  src?: string;
  duration: number;
  chapters?: ChapterMarker[];
  cues?: SubtitleCue[];
}

const EQ_BANDS = [
  { freq: 60, label: '60' },
  { freq: 170, label: '170' },
  { freq: 310, label: '310' },
  { freq: 600, label: '600' },
  { freq: 1000, label: '1K' },
  { freq: 3000, label: '3K' },
  { freq: 6000, label: '6K' },
  { freq: 12000, label: '12K' },
  { freq: 14000, label: '14K' },
  { freq: 16000, label: '16K' },
] as const;

const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Cinema: [4, 3, 1, -1, 0, 2, 3, 2, 2, 3],
  'Bass Boost': [7, 6, 4, 1, 0, 0, 0, 1, 1, 2],
  'Vocal Clarity': [-2, -2, 0, 3, 5, 4, 2, 0, -1, -2],
  'Late Night': [-4, -2, 1, 3, 4, 2, 0, -2, -3, -4],
  Electronic: [5, 4, 1, -2, -1, 2, 4, 5, 4, 5],
  Studio: [1, 1, 0, 0, 0, 1, 1, 2, 1, 1],
};

const SPEED_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

const DEMO_REEL_CHAPTERS: ChapterMarker[] = [
  { time: 0, title: 'Obsidian Horizon' },
  { time: 30, title: 'Luminous Wing' },
  { time: 60, title: 'Prism Acoustics' },
  { time: 90, title: 'Midnight Coast' },
];

const DEMO_REEL_CUES: SubtitleCue[] = [
  { start: 1, end: 8, text: 'Raven Media Player — native libmpv & FFmpeg playback for Goshawk OS.' },
  { start: 9, end: 18, text: 'Drop any MP4, MKV, WebM, MOV, MP3, FLAC, or subtitle file onto this stage.' },
  { start: 30, end: 40, text: 'Chapter 2 · Luminous Wing — try the 10-band Audio EQ or picture sliders.' },
  { start: 60, end: 72, text: 'Chapter 3 · Prism Acoustics — adjust playback speed, A-B loops, or subtitle timing.' },
  { start: 90, end: 105, text: 'Chapter 4 · Midnight Coast — press S at any time to capture a lossless PNG frame.' },
];

const INITIAL_QUEUE: QueueItem[] = [
  {
    id: 'demo-obsidian-reel',
    title: 'Obsidian Horizon — Studio Reel',
    subtitle: 'Interactive 4K Canvas · 4 Chapters · Web Audio EQ',
    kind: 'demo-video',
    duration: 120,
    chapters: DEMO_REEL_CHAPTERS,
    cues: DEMO_REEL_CUES,
  },
  {
    id: 'demo-nocturne-audio',
    title: 'Midnight Prism — Lossless Synth Suite',
    subtitle: 'Audio Studio Visualizer · Live 48-Band Spectrum',
    kind: 'demo-audio',
    duration: 96,
    chapters: [
      { time: 0, title: 'Overture' },
      { time: 32, title: 'Harmonic Drift' },
      { time: 64, title: 'Sub-Bass Resolve' },
    ],
  },
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseTimestamp(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function parseSubtitles(content: string): SubtitleCue[] {
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;
    const timeLineIndex = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIndex === -1) continue;
    const [startRaw, endRaw] = lines[timeLineIndex].split('-->');
    if (!startRaw || !endRaw) continue;
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw.split(/\s+/)[0]);
    const text = lines
      .slice(timeLineIndex + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '');
    if (text && end > start) {
      cues.push({ start, end, text });
    }
  }
  return cues;
}

function isAudioFilename(name: string, mime?: string): boolean {
  if (mime && mime.startsWith('audio/')) return true;
  return /\.(mp3|flac|wav|ogg|opus|m4a|aac|wma|aiff|alac)$/i.test(name);
}

function isSubtitleFilename(name: string): boolean {
  return /\.(srt|vtt)$/i.test(name);
}

export const RavenPlayerShowcase: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const subInputRef = useRef<HTMLInputElement | null>(null);
  const scrubRef = useRef<HTMLDivElement | null>(null);

  // Web Audio graph refs for real 10-band EQ + visualizer + synth demo audio
  const audioCtxRef = useRef<AudioContext | null>(null);
  const eqFiltersRef = useRef<BiquadFilterNode[]>([]);
  const masterGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaElementSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const synthNodesRef = useRef<{
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    subOsc: OscillatorNode;
    lfo: OscillatorNode;
    lfoGain: GainNode;
    synthGain: GainNode;
    filter: BiquadFilterNode;
  } | null>(null);

  const [queue, setQueue] = useState<QueueItem[]>(INITIAL_QUEUE);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(120);
  const [volume, setVolume] = useState<number>(80);
  const [muted, setMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');

  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);

  const [eqBands, setEqBands] = useState<number[]>(() => [...EQ_PRESETS.Flat]);
  const [eqPreset, setEqPreset] = useState<string>('Flat');

  const [brightness, setBrightness] = useState<number>(0);
  const [contrast, setContrast] = useState<number>(0);
  const [saturation, setSaturation] = useState<number>(0);
  const [aspectMode, setAspectMode] = useState<AspectMode>('auto');

  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(true);
  const [subDelay, setSubDelay] = useState<number>(0);
  const [customSubName, setCustomSubName] = useState<string>('Built-in Studio Captions');

  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('queue');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [urlModalOpen, setUrlModalOpen] = useState<boolean>(false);
  const [urlDraft, setUrlDraft] = useState<string>('');
  const [hoverTime, setHoverTime] = useState<{ pct: number; sec: number; chapter?: string } | null>(
    null
  );
  const [osdMessage, setOsdMessage] = useState<string>('');
  const [videoMeta, setVideoMeta] = useState<string>('');
  const osdTimerRef = useRef<number | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  const activeItem = queue[activeIndex] || queue[0];
  const isDemoItem = activeItem?.kind === 'demo-video' || activeItem?.kind === 'demo-audio';
  const isAudioVisualMode = activeItem?.kind === 'demo-audio' || activeItem?.kind === 'audio';

  const showOsd = useCallback((msg: string) => {
    setOsdMessage(msg);
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => setOsdMessage(''), 1900);
  }, []);

  // Ensure Web Audio 10-band EQ chain exists
  const ensureAudioGraph = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const filters = EQ_BANDS.map((b, i) => {
        const f = ctx.createBiquadFilter();
        f.type = i === 0 ? 'lowshelf' : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = b.freq;
        f.Q.value = 1.2;
        f.gain.value = eqBands[i] ?? 0;
        return f;
      });
      const masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : Math.min(1.5, volume / 100);

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;

      for (let i = 0; i < filters.length - 1; i++) {
        filters[i].connect(filters[i + 1]);
      }
      filters[filters.length - 1].connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      eqFiltersRef.current = filters;
      masterGainRef.current = masterGain;
      analyserRef.current = analyser;
    }

    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }, [eqBands, muted, volume]);

  // Connect HTMLVideoElement to the Web Audio 10-band EQ when playing local/blob media
  const connectVideoElementToAudioGraph = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const ctx = ensureAudioGraph();
    if (!ctx || !eqFiltersRef.current.length) return;
    if (!mediaElementSourceRef.current) {
      try {
        const src = ctx.createMediaElementSource(video);
        src.connect(eqFiltersRef.current[0]);
        mediaElementSourceRef.current = src;
      } catch {
        // Already connected or cross-origin restricted — browser plays audio natively
      }
    }
  }, [ensureAudioGraph]);

  // Ambient studio synthesizer for demo tracks so 10-band EQ & audio visualizer work live
  const syncDemoSynth = useCallback(
    (shouldSound: boolean) => {
      if (!shouldSound) {
        if (synthNodesRef.current && audioCtxRef.current) {
          try {
            synthNodesRef.current.synthGain.gain.setTargetAtTime(
              0,
              audioCtxRef.current.currentTime,
              0.08
            );
          } catch {
            // ignore
          }
        }
        return;
      }
      const ctx = audioCtxRef.current;
      if (!ctx || ctx.state !== 'running' || !eqFiltersRef.current.length) return;
      if (!synthNodesRef.current) {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const synthGain = ctx.createGain();

        osc1.type = 'triangle';
        osc2.type = 'sine';
        subOsc.type = 'sine';
        osc1.frequency.value = 146.83; // D3
        osc2.frequency.value = 220.0; // A3
        subOsc.frequency.value = 73.42; // D2

        filter.type = 'lowpass';
        filter.frequency.value = 920;
        filter.Q.value = 2.4;

        lfo.type = 'sine';
        lfo.frequency.value = 0.22;
        lfoGain.gain.value = 340;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        synthGain.gain.value = 0;

        osc1.connect(filter);
        osc2.connect(filter);
        subOsc.connect(filter);
        filter.connect(synthGain);
        synthGain.connect(eqFiltersRef.current[0]);

        osc1.start();
        osc2.start();
        subOsc.start();
        lfo.start();

        synthNodesRef.current = { osc1, osc2, subOsc, lfo, lfoGain, synthGain, filter };
      }

      const targetGain = activeItem?.kind === 'demo-audio' ? 0.14 : 0.08;
      synthNodesRef.current.synthGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.12);
    },
    [activeItem?.kind]
  );

  // Sync EQ gains to Web Audio filters
  useEffect(() => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    eqFiltersRef.current.forEach((f, idx) => {
      f.gain.setTargetAtTime(eqBands[idx] ?? 0, ctx.currentTime, 0.04);
    });
  }, [eqBands]);

  // Sync volume & mute to masterGain & HTMLMediaElement
  useEffect(() => {
    const gain = masterGainRef.current;
    const ctx = audioCtxRef.current;
    if (gain && ctx) {
      gain.gain.setTargetAtTime(muted ? 0 : Math.min(1.5, volume / 100), ctx.currentTime, 0.04);
    }
    if (videoRef.current) {
      videoRef.current.muted = muted;
      // Keep element volume at 1 when routed through GainNode for >100% boost, else scale natively
      videoRef.current.volume = mediaElementSourceRef.current
        ? 1
        : Math.min(1, Math.max(0, volume / 100));
    }
  }, [volume, muted]);

  // Sync playbackRate
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Clean up audio context & blob URLs on unmount
  useEffect(() => {
    return () => {
      if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Switch active track
  useEffect(() => {
    setLoopA(null);
    setLoopB(null);
    setCurrentTime(0);
    setDuration(activeItem?.duration || 120);
    setVideoMeta('');

    if (!isDemoItem && videoRef.current && activeItem?.src) {
      syncDemoSynth(false);
      videoRef.current.src = activeItem.src;
      videoRef.current.playbackRate = playbackRate;
      if (isPlaying) {
        videoRef.current.play().catch(() => {});
      }
    } else if (isDemoItem && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.removeAttribute('src');
      videoRef.current.load();
    }
  }, [activeIndex, activeItem?.id]);

  // Handle demo play/pause & synth chord progression
  useEffect(() => {
    if (!isDemoItem) {
      syncDemoSynth(false);
      return;
    }
    if (!isPlaying) {
      syncDemoSynth(false);
      return;
    }
    syncDemoSynth(true);

    let last = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000) * playbackRate;
      last = now;
      setCurrentTime((prev) => {
        let next = prev + dt;
        if (loopA !== null && loopB !== null && next >= loopB) {
          next = loopA;
        } else if (next >= (activeItem?.duration || 120)) {
          if (repeatMode === 'one') {
            next = 0;
          } else if (repeatMode === 'all') {
            next = 0;
          } else {
            setIsPlaying(false);
            return activeItem?.duration || 120;
          }
        }
        // Subtle harmonic evolution across chapters
        if (synthNodesRef.current && audioCtxRef.current) {
          const chordIdx = Math.floor(next / 15) % 4;
          const roots = [146.83, 130.81, 164.81, 123.47];
          const fifths = [220.0, 196.0, 246.94, 185.0];
          const t = audioCtxRef.current.currentTime;
          synthNodesRef.current.osc1.frequency.setTargetAtTime(
            roots[chordIdx] * (playbackRate > 1.5 ? 1.12 : 1),
            t,
            0.35
          );
          synthNodesRef.current.osc2.frequency.setTargetAtTime(fifths[chordIdx], t, 0.35);
          synthNodesRef.current.subOsc.frequency.setTargetAtTime(roots[chordIdx] / 2, t, 0.35);
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isDemoItem, isPlaying, playbackRate, loopA, loopB, repeatMode, activeItem?.duration, syncDemoSynth]);

  // Procedural 60fps Obsidian Studio Reel + Live 48-Band Audio Visualizer canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!isDemoItem && !isAudioVisualMode) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const freqBuf = new Uint8Array(128);

    const draw = (nowMs: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width * dpr));
      const h = Math.max(200, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const t = isDemoItem ? currentTime : nowMs / 1000;
      const chapterIdx = Math.min(3, Math.floor(t / 30));

      // Background obsidian gradient shifts softly by chapter
      const bg = ctx.createLinearGradient(0, 0, w, h);
      if (isAudioVisualMode) {
        bg.addColorStop(0, '#070812');
        bg.addColorStop(0.55, '#0D1020');
        bg.addColorStop(1, '#060810');
      } else if (chapterIdx === 0) {
        bg.addColorStop(0, '#06070F');
        bg.addColorStop(0.5, '#121329');
        bg.addColorStop(1, '#060C18');
      } else if (chapterIdx === 1) {
        bg.addColorStop(0, '#090714');
        bg.addColorStop(0.5, '#1B1136');
        bg.addColorStop(1, '#071422');
      } else if (chapterIdx === 2) {
        bg.addColorStop(0, '#050B14');
        bg.addColorStop(0.5, '#0D2136');
        bg.addColorStop(1, '#120C28');
      } else {
        bg.addColorStop(0, '#060912');
        bg.addColorStop(0.5, '#0E1A2B');
        bg.addColorStop(1, '#090712');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Ambient luminous ribbons for video demo mode
      if (!isAudioVisualMode) {
        const cx = w * (0.5 + 0.14 * Math.sin(t * 0.35));
        const cy = h * (0.44 + 0.08 * Math.cos(t * 0.28));
        const orb1 = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * 0.55);
        orb1.addColorStop(0, chapterIdx % 2 === 0 ? 'rgba(139,92,246,0.34)' : 'rgba(56,189,248,0.34)');
        orb1.addColorStop(0.55, 'rgba(56,189,248,0.09)');
        orb1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = orb1;
        ctx.fillRect(0, 0, w, h);

        // Sweeping geometric light waves
        for (let r = 0; r < 5; r++) {
          ctx.beginPath();
          const amp = h * (0.045 + r * 0.012);
          const baseY = h * (0.46 + (r - 2) * 0.055);
          for (let x = 0; x <= w; x += Math.max(8, w / 90)) {
            const nx = x / w;
            const y =
              baseY +
              Math.sin(nx * 5.2 + t * (0.7 + r * 0.15) + r * 0.9) * amp +
              Math.cos(nx * 9.0 - t * 0.45 + r) * (amp * 0.32);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          const lineGrad = ctx.createLinearGradient(0, baseY, w, baseY);
          lineGrad.addColorStop(0, 'rgba(139,92,246,0.02)');
          lineGrad.addColorStop(0.35, `rgba(139,92,246,${0.26 - r * 0.03})`);
          lineGrad.addColorStop(0.68, `rgba(56,189,248,${0.32 - r * 0.04})`);
          lineGrad.addColorStop(1, 'rgba(56,189,248,0.02)');
          ctx.strokeStyle = lineGrad;
          ctx.lineWidth = (2.2 - r * 0.25) * dpr;
          ctx.stroke();
        }

        // Subtle center obsidian emblem watermark
        const ringR = Math.min(w, h) * 0.14;
        ctx.save();
        ctx.translate(w * 0.5, h * 0.45);
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.11)';
        ctx.lineWidth = 1.5 * dpr;
        ctx.stroke();

        // Sweeping progress arc
        const prog = duration > 0 ? (t / duration) * Math.PI * 2 : 0;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + prog);
        const arcGrad = ctx.createLinearGradient(-ringR, 0, ringR, 0);
        arcGrad.addColorStop(0, '#8B5CF6');
        arcGrad.addColorStop(1, '#38BDF8');
        ctx.strokeStyle = arcGrad;
        ctx.lineWidth = 3 * dpr;
        ctx.stroke();

        // Luminous play prism silhouette inside ring
        ctx.beginPath();
        const pr = ringR * 0.42;
        ctx.moveTo(-pr * 0.65, -pr * 0.85);
        ctx.lineTo(pr * 0.95, 0);
        ctx.lineTo(-pr * 0.65, pr * 0.85);
        ctx.closePath();
        ctx.fillStyle = 'rgba(241,245,249,0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(226,232,240,0.45)';
        ctx.lineWidth = 1.6 * dpr;
        ctx.stroke();
        ctx.restore();

        // Quiet chapter caption in top-left of cinema stage
        const activeChap =
          activeItem?.chapters &&
          [...activeItem.chapters].reverse().find((c) => t >= c.time);
        if (activeChap) {
          ctx.save();
          ctx.font = `600 ${Math.round(13 * dpr)}px Inter, system-ui, sans-serif`;
          ctx.fillStyle = 'rgba(226,232,240,0.58)';
          ctx.fillText(
            `CHAPTER ${chapterIdx + 1} · ${activeChap.title.toUpperCase()}`,
            28 * dpr,
            36 * dpr
          );
          ctx.restore();
        }
      } else {
        // Audio Studio 48-band live spectrum visualizer
        const analyser = analyserRef.current;
        let hasRealFreq = false;
        if (analyser && isPlaying) {
          analyser.getByteFrequencyData(freqBuf);
          for (let i = 0; i < 48; i++) {
            if (freqBuf[i] > 2) {
              hasRealFreq = true;
              break;
            }
          }
        }

        const bars = 48;
        const barAreaW = Math.min(w * 0.72, 720 * dpr);
        const startX = (w - barAreaW) / 2;
        const gap = 4 * dpr;
        const barW = Math.max(3 * dpr, (barAreaW - gap * (bars - 1)) / bars);
        const maxBarH = h * 0.34;
        const baseY = h * 0.64;

        // Soft studio halo
        const halo = ctx.createRadialGradient(w / 2, baseY - maxBarH * 0.35, 0, w / 2, baseY, w * 0.35);
        halo.addColorStop(0, 'rgba(139,92,246,0.25)');
        halo.addColorStop(0.55, 'rgba(56,189,248,0.08)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < bars; i++) {
          const eqIdx = Math.min(9, Math.floor((i / bars) * 10));
          const eqBoost = 1 + (eqBands[eqIdx] || 0) / 18;
          let mag = 0.08;
          if (hasRealFreq) {
            mag = (freqBuf[i] / 255) * eqBoost;
          } else if (isPlaying) {
            const wave =
              0.38 +
              0.32 * Math.sin(t * 2.8 + i * 0.33) +
              0.22 * Math.cos(t * 4.2 - i * 0.52);
            const env = Math.sin((i / (bars - 1)) * Math.PI);
            mag = Math.max(0.08, wave * (0.45 + 0.55 * env) * eqBoost);
          }
          const bh = Math.min(maxBarH, Math.max(6 * dpr, mag * maxBarH));
          const x = startX + i * (barW + gap);
          const y = baseY - bh;

          const barGrad = ctx.createLinearGradient(x, y, x, baseY);
          barGrad.addColorStop(0, '#38BDF8');
          barGrad.addColorStop(0.55, '#8B5CF6');
          barGrad.addColorStop(1, 'rgba(139,92,246,0.22)');

          ctx.fillStyle = barGrad;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, bh, 3 * dpr);
          ctx.fill();

          // Subtle reflection
          ctx.fillStyle = 'rgba(139,92,246,0.12)';
          ctx.beginPath();
          ctx.roundRect(x, baseY + 3 * dpr, barW, bh * 0.22, 2 * dpr);
          ctx.fill();
        }

        // Track title centered above spectrum
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = `700 ${Math.round(22 * dpr)}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(activeItem?.title || 'Audio Studio', w / 2, h * 0.24);
        ctx.font = `500 ${Math.round(13 * dpr)}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(activeItem?.subtitle || '10-Band Equalizer Active', w / 2, h * 0.24 + 26 * dpr);
        ctx.restore();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isDemoItem, isAudioVisualMode, currentTime, duration, isPlaying, eqBands, activeItem]);

  // Toggle play/pause
  const togglePlay = useCallback(() => {
    ensureAudioGraph();
    if (isDemoItem) {
      setIsPlaying((prev) => {
        const next = !prev;
        showOsd(next ? 'Playing' : 'Paused');
        return next;
      });
    } else if (videoRef.current) {
      connectVideoElementToAudioGraph();
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
        showOsd('Playing');
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
        showOsd('Paused');
      }
    }
  }, [isDemoItem, ensureAudioGraph, connectVideoElementToAudioGraph, showOsd]);

  const seekTo = useCallback(
    (targetSec: number) => {
      const clamped = Math.max(0, Math.min(duration || 1, targetSec));
      setCurrentTime(clamped);
      if (!isDemoItem && videoRef.current) {
        videoRef.current.currentTime = clamped;
      }
    },
    [duration, isDemoItem]
  );

  const seekRelative = useCallback(
    (delta: number) => {
      seekTo(currentTime + delta);
      showOsd(`${delta > 0 ? '+' : ''}${delta}s`);
    },
    [currentTime, seekTo, showOsd]
  );

  const playNext = useCallback(() => {
    if (queue.length <= 1) {
      seekTo(0);
      return;
    }
    if (shuffle) {
      let idx = activeIndex;
      while (idx === activeIndex && queue.length > 1) {
        idx = Math.floor(Math.random() * queue.length);
      }
      setActiveIndex(idx);
    } else {
      setActiveIndex((prev) => (prev + 1) % queue.length);
    }
    setIsPlaying(true);
  }, [queue.length, shuffle, activeIndex, seekTo]);

  const playPrev = useCallback(() => {
    if (currentTime > 3) {
      seekTo(0);
      return;
    }
    if (queue.length <= 1) {
      seekTo(0);
      return;
    }
    setActiveIndex((prev) => (prev - 1 + queue.length) % queue.length);
    setIsPlaying(true);
  }, [currentTime, queue.length, seekTo]);

  const cycleSpeed = useCallback(() => {
    const idx = SPEED_STEPS.findIndex((s) => Math.abs(s - playbackRate) < 0.01);
    const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    setPlaybackRate(next);
    showOsd(`Speed ${next}×`);
  }, [playbackRate, showOsd]);

  const toggleABLoop = useCallback(() => {
    if (loopA === null) {
      setLoopA(currentTime);
      showOsd(`Loop A set (${formatTime(currentTime)})`);
    } else if (loopB === null) {
      if (currentTime > loopA + 0.5) {
        setLoopB(currentTime);
        showOsd(`A-B Loop ${formatTime(loopA)} → ${formatTime(currentTime)}`);
      } else {
        setLoopA(null);
        showOsd('A-B Loop cleared');
      }
    } else {
      setLoopA(null);
      setLoopB(null);
      showOsd('A-B Loop cleared');
    }
  }, [loopA, loopB, currentTime, showOsd]);

  const captureSnapshot = useCallback(() => {
    try {
      const out = document.createElement('canvas');
      if (!isDemoItem && !isAudioVisualMode && videoRef.current && videoRef.current.videoWidth) {
        out.width = videoRef.current.videoWidth;
        out.height = videoRef.current.videoHeight;
        const c = out.getContext('2d');
        if (c) {
          c.filter = `brightness(${100 + brightness}%) contrast(${100 + contrast}%) saturate(${100 + saturation}%)`;
          c.drawImage(videoRef.current, 0, 0, out.width, out.height);
        }
      } else if (canvasRef.current) {
        out.width = canvasRef.current.width;
        out.height = canvasRef.current.height;
        const c = out.getContext('2d');
        if (c) {
          c.filter = `brightness(${100 + brightness}%) contrast(${100 + contrast}%) saturate(${100 + saturation}%)`;
          c.drawImage(canvasRef.current, 0, 0);
        }
      } else {
        return;
      }
      const link = document.createElement('a');
      link.download = `raven-snapshot-${Date.now()}.png`;
      link.href = out.toDataURL('image/png');
      link.click();
      showOsd('Snapshot saved (.png)');
    } catch {
      showOsd('Snapshot unavailable for cross-origin stream');
    }
  }, [isDemoItem, isAudioVisualMode, brightness, contrast, saturation, showOsd]);

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const ingestFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (!list.length) return;
      ensureAudioGraph();

      const addedMedia: QueueItem[] = [];
      let loadedSub: { name: string; cues: SubtitleCue[] } | null = null;

      for (const file of list) {
        if (isSubtitleFilename(file.name)) {
          const text = await file.text();
          const parsed = parseSubtitles(text);
          if (parsed.length) {
            loadedSub = { name: file.name, cues: parsed };
          }
          continue;
        }
        const url = URL.createObjectURL(file);
        objectUrlsRef.current.push(url);
        const audio = isAudioFilename(file.name, file.type);
        const ext = file.name.split('.').pop()?.toUpperCase() || 'MEDIA';
        addedMedia.push({
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: file.name.replace(/\.[^.]+$/, ''),
          subtitle: `${ext} · ${(file.size / (1024 * 1024)).toFixed(1)} MB`,
          kind: audio ? 'audio' : 'video',
          src: url,
          duration: 0,
        });
      }

      if (loadedSub) {
        const sub = loadedSub;
        setQueue((prev) =>
          prev.map((item, idx) =>
            idx === activeIndex ? { ...item, cues: sub.cues } : item
          )
        );
        setCustomSubName(sub.name);
        setSubtitlesEnabled(true);
        showOsd(`Subtitles loaded (${sub.cues.length} cues)`);
      }

      if (addedMedia.length) {
        const startIdx = queue.length;
        setQueue((prev) => [...prev, ...addedMedia]);
        setActiveIndex(startIdx);
        setIsPlaying(true);
        showOsd(
          addedMedia.length === 1
            ? `Loaded ${addedMedia[0].title}`
            : `Added ${addedMedia.length} media files`
        );
      }
    },
    [activeIndex, ensureAudioGraph, queue.length, showOsd]
  );

  const openStreamUrl = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = urlDraft.trim();
      if (!trimmed) return;
      ensureAudioGraph();
      const audio = isAudioFilename(trimmed);
      let label = trimmed;
      try {
        const u = new URL(trimmed);
        label = decodeURIComponent(u.pathname.split('/').pop() || u.hostname);
      } catch {
        // keep trimmed
      }
      const item: QueueItem = {
        id: `url-${Date.now()}`,
        title: label || 'Network Stream',
        subtitle: trimmed,
        kind: audio ? 'audio' : 'video',
        src: trimmed,
        duration: 0,
      };
      const nextIdx = queue.length;
      setQueue((prev) => [...prev, item]);
      setActiveIndex(nextIdx);
      setIsPlaying(true);
      setUrlDraft('');
      setUrlModalOpen(false);
      showOsd('Opening network stream');
    },
    [urlDraft, ensureAudioGraph, queue.length, showOsd]
  );

  const applyEqPreset = (name: string) => {
    const preset = EQ_PRESETS[name];
    if (!preset) return;
    ensureAudioGraph();
    setEqPreset(name);
    setEqBands([...preset]);
    showOsd(`EQ Preset: ${name}`);
  };

  const updateEqBand = (index: number, db: number) => {
    ensureAudioGraph();
    setEqPreset('Custom');
    setEqBands((prev) => {
      const next = [...prev];
      next[index] = db;
      return next;
    });
  };

  // Keyboard shortcuts matching native Raven
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekRelative(e.shiftKey ? 30 : 5);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekRelative(e.shiftKey ? -30 : -5);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setVolume((v) => {
          const next = Math.min(150, v + 5);
          showOsd(`Volume ${next}%`);
          return next;
        });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => {
          const next = Math.max(0, v - 5);
          showOsd(`Volume ${next}%`);
          return next;
        });
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => {
          showOsd(!m ? 'Muted' : `Volume ${volume}%`);
          return !m;
        });
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key === ']') {
        setPlaybackRate((r) => {
          const next = Math.min(4, Math.round((r + 0.25) * 100) / 100);
          showOsd(`Speed ${next}×`);
          return next;
        });
      } else if (e.key === '[') {
        setPlaybackRate((r) => {
          const next = Math.max(0.25, Math.round((r - 0.25) * 100) / 100);
          showOsd(`Speed ${next}×`);
          return next;
        });
      } else if (e.key === 'Backspace') {
        setPlaybackRate(1);
        showOsd('Speed 1×');
      } else if (e.key.toLowerCase() === 'l') {
        toggleABLoop();
      } else if (e.key.toLowerCase() === 's') {
        captureSnapshot();
      } else if (e.key.toLowerCase() === 'q') {
        setDrawerOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, seekRelative, toggleFullscreen, toggleABLoop, captureSnapshot, volume, showOsd]);

  const activeCueText = useMemo(() => {
    if (!subtitlesEnabled || !activeItem?.cues?.length) return '';
    const t = currentTime - subDelay;
    const match = activeItem.cues.find((c) => t >= c.start && t <= c.end);
    return match?.text || '';
  }, [subtitlesEnabled, activeItem?.cues, currentTime, subDelay]);

  const videoFilterStyle = useMemo(
    () => ({
      filter: `brightness(${100 + brightness}%) contrast(${100 + contrast}%) saturate(${100 + saturation}%)`,
    }),
    [brightness, contrast, saturation]
  );

  const aspectClass = useMemo(() => {
    if (aspectMode === 'fill') return 'w-full h-full object-cover';
    if (aspectMode === '16:9') return 'aspect-video max-h-full max-w-full w-full object-contain';
    if (aspectMode === '21:9') return 'aspect-[21/9] max-h-full max-w-full w-full object-contain';
    if (aspectMode === '4:3') return 'aspect-[4/3] max-h-full max-w-full h-full object-contain';
    return 'max-h-full max-w-full w-full h-full object-contain';
  }, [aspectMode]);

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const handleScrubPointer = (clientX: number) => {
    const el = scrubRef.current;
    if (!el || !duration) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    seekTo(pct * duration);
  };

  const handleScrubHover = (clientX: number) => {
    const el = scrubRef.current;
    if (!el || !duration) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const sec = pct * duration;
    const chapter = activeItem?.chapters
      ? [...activeItem.chapters].reverse().find((c) => sec >= c.time)?.title
      : undefined;
    setHoverTime({ pct: pct * 100, sec, chapter });
  };

  return (
    <div
      ref={stageRef}
      className="h-screen w-screen overflow-hidden bg-[#050609] text-slate-100 flex flex-col select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        if (e.dataTransfer.files?.length) {
          void ingestFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden native pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,audio/*,.mkv,.avi,.mov,.flv,.wmv,.ts,.m2ts,.flac,.opus,.ogg,.m4a,.wav,.aac,.webm,.mp4,.mp3,.srt,.vtt"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void ingestFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={subInputRef}
        type="file"
        accept=".srt,.vtt"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            void ingestFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Top Obsidian Chrome Bar — 3-Zone Contract */}
      <header className="h-14 shrink-0 px-4 bg-[#0A0D14]/90 backdrop-blur-xl border-b border-white/[0.08] flex items-center justify-between gap-4 z-20">
        {/* Left: Navigation & Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Goshawk OS</span>
          </a>
          <div className="h-5 w-px bg-white/[0.1] shrink-0" />
          <img src="/raven.svg" alt="Raven Media Player" className="w-7 h-7 object-contain shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-bold tracking-tight text-white whitespace-nowrap">
                Raven
              </span>
              <span className="text-[12px] text-slate-400 truncate hidden md:inline">
                {activeItem?.title}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate hidden sm:block">
              {videoMeta || activeItem?.subtitle}
            </p>
          </div>
        </div>

        {/* Center: Media Open Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-[12.5px] font-medium text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Open Media</span>
          </button>
          <button
            type="button"
            onClick={() => setUrlModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[12.5px] font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span className="hidden sm:inline">Open URL</span>
          </button>
          <button
            type="button"
            onClick={() => subInputRef.current?.click()}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[12.5px] font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Captions className="w-3.5 h-3.5 text-slate-300" />
            <span>Load Subtitles</span>
          </button>
        </div>

        {/* Right: Inspector Toggle & Native Linux Download */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (drawerOpen && drawerTab === 'audio') {
                setDrawerOpen(false);
              } else {
                setDrawerTab('audio');
                setDrawerOpen(true);
              }
            }}
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              drawerOpen && drawerTab === 'audio'
                ? 'bg-[#8B5CF6]/20 text-[#DDD6FE] border border-[#8B5CF6]/40'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06] border border-transparent'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>EQ</span>
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              drawerOpen
                ? 'bg-white/[0.1] text-white border border-white/[0.14]'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06] border border-transparent'
            }`}
            title="Toggle Queue & Inspector (Q)"
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Inspector</span>
          </button>
          <a
            href="/download/raven.tar.gz"
            download="raven.tar.gz"
            onClick={(e) => {
              e.preventDefault();
              void downloadVerifiedRavenLinuxTarGz().then((res) => {
                if (res.ok) showOsd('Downloading raven.tar.gz');
                else if (res.error) showOsd(res.error);
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] hover:brightness-110 text-[#050609] text-[12.5px] font-bold transition-all whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download Linux</span>
          </a>
        </div>
      </header>

      {/* Main Content Area: Stage + Collapsible Inspector Drawer */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Video / Audio Cinema Stage */}
        <main className="flex-1 min-w-0 relative bg-[#040508] flex flex-col justify-between overflow-hidden">
          {/* Media Viewport */}
          <div
            className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden cursor-pointer"
            onClick={togglePlay}
            onDoubleClick={toggleFullscreen}
          >
            {/* Procedural Studio Reel & Audio Spectrum Canvas */}
            {(isDemoItem || isAudioVisualMode) && (
              <canvas
                ref={canvasRef}
                style={videoFilterStyle}
                className="w-full h-full block"
              />
            )}

            {/* Real HTML5 Video / Audio Element */}
            <video
              ref={videoRef}
              playsInline
              crossOrigin="anonymous"
              style={videoFilterStyle}
              className={
                isDemoItem || isAudioVisualMode
                  ? 'hidden'
                  : `${aspectClass} transition-all duration-150`
              }
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (Number.isFinite(v.duration) && v.duration > 0) {
                  setDuration(v.duration);
                }
                if (v.videoWidth && v.videoHeight) {
                  setVideoMeta(`${v.videoWidth}×${v.videoHeight} · Local Hardware Decode`);
                } else {
                  setVideoMeta('Audio Track · 10-Band Web Audio EQ');
                }
              }}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                const t = v.currentTime;
                if (loopA !== null && loopB !== null && t >= loopB) {
                  v.currentTime = loopA;
                  setCurrentTime(loopA);
                  return;
                }
                setCurrentTime(t);
              }}
              onEnded={() => {
                if (repeatMode === 'one') {
                  seekTo(0);
                  videoRef.current?.play().catch(() => {});
                } else if (repeatMode === 'all' || activeIndex < queue.length - 1) {
                  playNext();
                } else {
                  setIsPlaying(false);
                }
              }}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onError={() => {
                setIsPlaying(false);
                showOsd('Browser cannot decode this codec — native Raven Linux supports MKV/HEVC/AV1/DTS via libmpv');
              }}
            />

            {/* Cinema Subtitle Overlay */}
            {activeCueText && (
              <div className="pointer-events-none absolute bottom-6 inset-x-6 flex justify-center z-10">
                <div className="max-w-2xl px-4 py-2 rounded-lg bg-[#050609]/80 backdrop-blur-md border border-white/[0.08] text-center text-[15px] sm:text-[17px] font-medium text-white leading-snug shadow-2xl whitespace-pre-line">
                  {activeCueText}
                </div>
              </div>
            )}

            {/* Brief OSD Toast */}
            {osdMessage && (
              <div className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#0B0E16]/90 backdrop-blur-xl border border-white/[0.14] text-[13px] font-medium text-white shadow-2xl z-20">
                {osdMessage}
              </div>
            )}

            {/* Drag-and-Drop Curtain */}
            {isDraggingFile && (
              <div className="absolute inset-4 rounded-2xl border-2 border-dashed border-[#38BDF8] bg-[#060914]/90 backdrop-blur-md flex flex-col items-center justify-center gap-3 z-30">
                <Upload className="w-10 h-10 text-[#38BDF8]" />
                <p className="text-[18px] font-bold text-white">Drop media or subtitles into Raven</p>
                <p className="text-[13px] text-slate-300">
                  MP4 · WebM · MOV · MP3 · FLAC · WAV · OGG · SRT · VTT
                </p>
              </div>
            )}
          </div>

          {/* Floating Obsidian-Glass Bottom Transport Bar */}
          <div className="shrink-0 px-4 pb-4 pt-2 bg-gradient-to-t from-[#040508] via-[#040508]/95 to-transparent z-20">
            <div className="max-w-5xl mx-auto rounded-2xl bg-[#0B0E16]/90 backdrop-blur-2xl border border-white/[0.1] px-4 py-3 shadow-[0_16px_48px_rgba(0,0,0,0.65)] space-y-2.5">
              {/* Chapter-Aware Scrub Bar */}
              <div className="relative pt-1 pb-1">
                {hoverTime && (
                  <div
                    className="pointer-events-none absolute -top-9 -translate-x-1/2 px-2.5 py-1 rounded-md bg-[#111624] border border-white/[0.14] text-[11px] font-mono text-white whitespace-nowrap shadow-xl"
                    style={{ left: `${Math.min(94, Math.max(6, hoverTime.pct))}%` }}
                  >
                    {formatTime(hoverTime.sec)}
                    {hoverTime.chapter ? ` · ${hoverTime.chapter}` : ''}
                  </div>
                )}
                <div
                  ref={scrubRef}
                  role="slider"
                  aria-label="Seek timeline"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(currentTime)}
                  tabIndex={0}
                  onMouseMove={(e) => handleScrubHover(e.clientX)}
                  onMouseLeave={() => setHoverTime(null)}
                  onMouseDown={(e) => {
                    handleScrubPointer(e.clientX);
                    const onMove = (ev: MouseEvent) => handleScrubPointer(ev.clientX);
                    const onUp = () => {
                      window.removeEventListener('mousemove', onMove);
                      window.removeEventListener('mouseup', onUp);
                    };
                    window.addEventListener('mousemove', onMove);
                    window.addEventListener('mouseup', onUp);
                  }}
                  className="group relative h-3 flex items-center cursor-pointer"
                >
                  <div className="w-full h-1.5 group-hover:h-2 transition-all rounded-full bg-white/[0.12] relative overflow-hidden">
                    {/* A-B Loop Highlight */}
                    {loopA !== null && duration > 0 && (
                      <div
                        className="absolute inset-y-0 bg-amber-400/45"
                        style={{
                          left: `${(loopA / duration) * 100}%`,
                          width: `${(((loopB ?? duration) - loopA) / duration) * 100}%`,
                        }}
                      />
                    )}
                    {/* Filled Progress */}
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8]"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  {/* Chapter Tick Markers */}
                  {activeItem?.chapters?.map((ch) =>
                    ch.time > 0 && duration > 0 ? (
                      <span
                        key={ch.time}
                        title={ch.title}
                        className="pointer-events-none absolute top-1/2 -translate-y-1/2 w-0.5 h-2.5 bg-white/70 rounded-full"
                        style={{ left: `${(ch.time / duration) * 100}%` }}
                      />
                    ) : null
                  )}
                  {/* Scrub Thumb */}
                  <div
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_12px_rgba(56,189,248,0.9)] scale-90 group-hover:scale-110 transition-transform"
                    style={{ left: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Transport Controls Row */}
              <div className="flex items-center justify-between gap-3">
                {/* Left Transport */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={playPrev}
                    className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                    title="Previous track"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="w-9 h-9 rounded-xl bg-white hover:bg-slate-200 text-[#050609] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    title="Play / Pause (Space)"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={playNext}
                    className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                    title="Next track"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  <div className="ml-2 text-[12px] font-mono tabular-nums text-slate-300 whitespace-nowrap">
                    <span className="text-white">{formatTime(currentTime)}</span>
                    <span className="text-slate-500 mx-1">/</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                {/* Right Utilities */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={cycleSpeed}
                    className={`px-2.5 py-1.5 rounded-lg text-[12px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      playbackRate !== 1
                        ? 'bg-[#8B5CF6]/25 text-[#DDD6FE]'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                    title="Playback speed ([ / ])"
                  >
                    {playbackRate}×
                  </button>

                  <button
                    type="button"
                    onClick={toggleABLoop}
                    className={`hidden sm:inline-flex px-2.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      loopA !== null
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                    title="Set A-B Loop (L)"
                  >
                    {loopA === null ? 'A-B' : loopB === null ? 'A→…' : 'A↔B'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSubtitlesEnabled((s) => {
                        showOsd(!s ? 'Subtitles On' : 'Subtitles Off');
                        return !s;
                      });
                    }}
                    className={`p-2 rounded-lg transition-colors cursor-pointer ${
                      subtitlesEnabled
                        ? 'text-[#38BDF8] bg-[#38BDF8]/12'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.08]'
                    }`}
                    title="Toggle Subtitles"
                  >
                    <Captions className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={captureSnapshot}
                    className="hidden sm:inline-flex p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                    title="Capture Snapshot PNG (S)"
                  >
                    <Camera className="w-4 h-4" />
                  </button>

                  {/* Volume Control */}
                  <div className="hidden md:flex items-center gap-1.5 pl-1">
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                      title="Mute (M)"
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={150}
                      value={muted ? 0 : volume}
                      onChange={(e) => {
                        ensureAudioGraph();
                        const val = Number(e.target.value);
                        setMuted(val === 0);
                        setVolume(val);
                      }}
                      aria-label="Volume"
                      className="w-20 accent-[#38BDF8] cursor-pointer"
                    />
                    <span className="w-9 text-[11px] font-mono tabular-nums text-slate-400">
                      {muted ? '0%' : `${volume}%`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                    title="Fullscreen (F)"
                  >
                    {isFullscreen ? (
                      <Minimize className="w-4 h-4" />
                    ) : (
                      <Maximize className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* Right Collapsible Obsidian-Glass Inspector Drawer */}
        {drawerOpen && (
          <aside className="w-80 shrink-0 bg-[#0A0D14]/95 backdrop-blur-2xl border-l border-white/[0.08] flex flex-col min-h-0 z-20">
            {/* Segmented Tab Header */}
            <div className="p-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex-1 grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                {(
                  [
                    ['queue', 'Queue'],
                    ['audio', 'Audio & EQ'],
                    ['video', 'Video'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDrawerTab(id)}
                    className={`py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      drawerTab === id
                        ? 'bg-[#8B5CF6]/25 text-white border border-[#8B5CF6]/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                title="Close Inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {drawerTab === 'queue' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-slate-300">
                      Up Next · {queue.length} {queue.length === 1 ? 'item' : 'items'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShuffle((s) => !s);
                          showOsd(!shuffle ? 'Shuffle On' : 'Shuffle Off');
                        }}
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          shuffle
                            ? 'text-[#38BDF8] bg-[#38BDF8]/15'
                            : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                        }`}
                        title="Shuffle"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next =
                            repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off';
                          setRepeatMode(next);
                          showOsd(`Repeat: ${next}`);
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          repeatMode !== 'off'
                            ? 'text-[#A78BFA] bg-[#8B5CF6]/20'
                            : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                        }`}
                        title="Cycle Repeat Mode"
                      >
                        <Repeat className="w-3.5 h-3.5" />
                        <span>{repeatMode === 'one' ? '1' : repeatMode === 'all' ? 'All' : ''}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {queue.map((item, idx) => {
                      const active = idx === activeIndex;
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            ensureAudioGraph();
                            setActiveIndex(idx);
                            setIsPlaying(true);
                          }}
                          className={`group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/40 text-white'
                              : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06] text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8] text-[#050609]'
                                  : 'bg-white/[0.06] text-slate-400'
                              }`}
                            >
                              {item.kind === 'audio' || item.kind === 'demo-audio' ? (
                                <Music className="w-4 h-4" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[12.5px] font-semibold truncate">{item.title}</div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          {queue.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setQueue((prev) => prev.filter((_, i) => i !== idx));
                                if (idx < activeIndex) setActiveIndex((a) => a - 1);
                                else if (idx === activeIndex) setActiveIndex(0);
                              }}
                              className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-400 cursor-pointer transition-opacity"
                              title="Remove from queue"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Chapters list when available */}
                  {activeItem?.chapters && activeItem.chapters.length > 0 && (
                    <div className="pt-3 border-t border-white/[0.08] space-y-2">
                      <span className="text-[12px] font-semibold text-slate-300">Chapters</span>
                      <div className="space-y-1">
                        {activeItem.chapters.map((ch, i) => (
                          <button
                            key={ch.time}
                            type="button"
                            onClick={() => {
                              seekTo(ch.time);
                              showOsd(ch.title);
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-[12px] text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                          >
                            <span className="truncate">
                              {i + 1}. {ch.title}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 ml-2 shrink-0">
                              {formatTime(ch.time)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 rounded-xl border border-dashed border-white/[0.16] hover:border-[#38BDF8]/60 hover:bg-white/[0.04] text-[12.5px] font-semibold text-slate-200 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#38BDF8]" />
                    <span>Add Local Video, Audio, or Subtitles</span>
                  </button>
                </div>
              )}

              {drawerTab === 'audio' && (
                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-slate-200">
                        10-Band Audio Equalizer
                      </span>
                      <button
                        type="button"
                        onClick={() => applyEqPreset('Flat')}
                        className="text-[11px] text-[#38BDF8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.keys(EQ_PRESETS).map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => applyEqPreset(name)}
                          className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium transition-colors cursor-pointer ${
                            eqPreset === name
                              ? 'bg-[#8B5CF6]/25 text-white border border-[#8B5CF6]/45'
                              : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] border border-white/[0.06]'
                          }`}
                        >
                          {name}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2 pt-2">
                      {EQ_BANDS.map((band, idx) => (
                        <div key={band.freq} className="grid grid-cols-[34px_1fr_38px] items-center gap-2">
                          <span className="text-[11px] font-mono text-slate-400">{band.label}</span>
                          <input
                            type="range"
                            min={-12}
                            max={12}
                            step={1}
                            value={eqBands[idx]}
                            onChange={(e) => updateEqBand(idx, Number(e.target.value))}
                            className="w-full accent-[#8B5CF6] cursor-pointer"
                          />
                          <span className="text-[11px] font-mono tabular-nums text-right text-slate-300">
                            {eqBands[idx] > 0 ? `+${eqBands[idx]}` : eqBands[idx]}dB
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Subtitle timing & track */}
                  <div className="pt-4 border-t border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-slate-200">
                        Subtitles &amp; Sync Delay
                      </span>
                      <button
                        type="button"
                        onClick={() => subInputRef.current?.click()}
                        className="text-[11.5px] font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                      >
                        Load .SRT / .VTT
                      </button>
                    </div>
                    <p className="text-[11.5px] text-slate-400 truncate">{customSubName}</p>
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] border border-white/[0.06] px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setSubDelay((d) => Math.round((d - 0.1) * 10) / 10)}
                        className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[12px] font-mono cursor-pointer"
                      >
                        -0.1s
                      </button>
                      <span className="text-[12px] font-mono tabular-nums text-slate-200">
                        {subDelay > 0 ? `+${subDelay.toFixed(1)}s` : `${subDelay.toFixed(1)}s`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSubDelay((d) => Math.round((d + 0.1) * 10) / 10)}
                        className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[12px] font-mono cursor-pointer"
                      >
                        +0.1s
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {drawerTab === 'video' && (
                <div className="space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-slate-200">
                        Picture Controls
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setBrightness(0);
                          setContrast(0);
                          setSaturation(0);
                          setAspectMode('auto');
                          showOsd('Picture reset');
                        }}
                        className="text-[11px] text-[#38BDF8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>

                    {[
                      { label: 'Brightness', val: brightness, set: setBrightness },
                      { label: 'Contrast', val: contrast, set: setContrast },
                      { label: 'Saturation', val: saturation, set: setSaturation },
                    ].map((ctrl) => (
                      <div key={ctrl.label} className="space-y-1">
                        <div className="flex justify-between text-[12px]">
                          <span className="text-slate-300">{ctrl.label}</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {ctrl.val > 0 ? `+${ctrl.val}` : ctrl.val}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={ctrl.val}
                          onChange={(e) => ctrl.set(Number(e.target.value))}
                          className="w-full accent-[#38BDF8] cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
                    <span className="text-[12px] font-semibold text-slate-200">Aspect Ratio</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['auto', '16:9', '21:9', '4:3', 'fill'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            setAspectMode(mode);
                            showOsd(`Aspect: ${mode.toUpperCase()}`);
                          }}
                          className={`py-1.5 rounded-lg text-[12px] font-semibold uppercase transition-colors cursor-pointer ${
                            aspectMode === mode
                              ? 'bg-[#38BDF8]/20 text-[#E0F2FE] border border-[#38BDF8]/45'
                              : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] border border-white/[0.06]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] space-y-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-200">
                      <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                      <span>Native Linux Engine</span>
                    </div>
                    <p className="text-[12px] text-slate-400 leading-relaxed">
                      Preinstalled on Goshawk OS as the default player. Powered by{' '}
                      <span className="text-slate-200">libmpv &amp; FFmpeg</span> with GPU hardware
                      decoding for MKV, HEVC, AV1, ProRes, FLAC, Opus, DTS, HLS, and RTSP streams.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Open Stream URL Modal */}
      {urlModalOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={() => setUrlModalOpen(false)}
        >
          <form
            onSubmit={openStreamUrl}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0D111A] border border-white/[0.12] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-white">Open Network Stream</h2>
              <button
                type="button"
                onClick={() => setUrlModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[12.5px] text-slate-400">
              Paste a direct video or audio URL (MP4, WebM, MP3, OGG). The native Raven Linux app
              also opens HLS, DASH, RTSP, and YouTube streams via libmpv.
            </p>
            <input
              type="url"
              required
              autoFocus
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://example.com/movie.mp4"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#06080E] border border-white/[0.12] focus:border-[#38BDF8] outline-none text-[13px] text-white placeholder:text-slate-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUrlModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-white/[0.12] text-[13px] font-medium text-slate-300 hover:bg-white/[0.06] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] text-[#050609] text-[13px] font-bold cursor-pointer"
              >
                Play Stream
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default RavenPlayerShowcase;
