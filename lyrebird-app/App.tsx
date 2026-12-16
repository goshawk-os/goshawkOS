import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  FolderPlus,
  Moon,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { api, formatTotalTime, streamUrl } from './api';
import {
  DEFAULT_EQ_STATE,
  extractAmbientColor,
  LyrebirdAudioGraph,
  updateMediaSession,
} from './audioEngine';
import { AlbumDetailHero } from './components/AlbumDetailHero';
import { AlbumEditModal } from './components/AlbumEditModal';
import { AlbumWallView } from './components/AlbumWallView';
import { AllTracksView } from './components/AllTracksView';
import { ArtistsView } from './components/ArtistsView';
import { EqualizerModal } from './components/EqualizerModal';
import { FoldersModal } from './components/FoldersModal';
import { GenresView } from './components/GenresView';
import { PlayerBar } from './components/PlayerBar';
import { RightInspector } from './components/RightInspector';
import { Sidebar } from './components/Sidebar';
import { SplitBrowserView } from './components/SplitBrowserView';
import { TagEditorModal } from './components/TagEditorModal';
import { TheaterOverlay } from './components/TheaterOverlay';
import type {
  AlbumSummary,
  ArtistSummary,
  AutoArtworkStatus,
  EqState,
  GenreSummary,
  InspectorTab,
  LibraryFolder,
  LibrarySettings,
  LibraryStats,
  LyricsResult,
  Playlist,
  RepeatMode,
  ScanStatus,
  ThemeMode,
  ToastMessage,
  Track,
  ViewMode,
} from './types';

const EMPTY_STATS: LibraryStats = {
  tracks: 0,
  albums: 0,
  artists: 0,
  genres: 0,
  total_duration: 0,
  total_size: 0,
  lossless_count: 0,
  missing_art_albums: 0,
};

const EMPTY_SCAN: ScanStatus = {
  scanning: false,
  total_files: 0,
  processed_files: 0,
  added: 0,
  updated: 0,
  removed: 0,
  current_file: '',
  error: null,
  last_finished: null,
};

const EMPTY_AUTO_ART: AutoArtworkStatus = {
  running: false,
  total_albums: 0,
  processed_albums: 0,
  found: 0,
  skipped: 0,
  current_album: '',
  error: null,
  last_finished: null,
};

const DEFAULT_SETTINGS: LibrarySettings = {
  auto_fetch_art: true,
  embed_fetched_art: true,
};

const EMPTY_LYRICS: LyricsResult = {
  synced: [],
  plain: '',
  source: '',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function fileToBase64DataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export const LyrebirdApp: React.FC = () => {
  // Keepalive heartbeat for local desktop server lifecycle
  useEffect(() => {
    const ping = () => {
      fetch('/api/ping', { cache: 'no-store' }).catch(() => {});
    };
    ping();
    const id = window.setInterval(ping, 10000);
    return () => window.clearInterval(id);
  }, []);

  // Theme
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const q = new URLSearchParams(window.location.search).get('theme');
    if (q === 'light' || q === 'dark' || q === 'midnight') return q;
    return readStorage<ThemeMode>('lyrebird_theme', 'dark');
  });

  // Backend capabilities & library state
  const [mutagenAvailable, setMutagenAvailable] = useState(false);
  const [hasNativePicker, setHasNativePicker] = useState(false);
  const [defaultMusicDir, setDefaultMusicDir] = useState('');
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [stats, setStats] = useState<LibraryStats>(EMPTY_STATS);
  const [scanStatus, setScanStatus] = useState<ScanStatus>(EMPTY_SCAN);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [artists, setArtists] = useState<ArtistSummary[]>([]);
  const [genres, setGenres] = useState<GenreSummary[]>([]);

  // Navigation & search
  const [view, setView] = useState<ViewMode>('albums');
  const [activePlaylistId, setActivePlaylistId] = useState<number | null>(null);
  const [activeGenre, setActiveGenre] = useState('');
  const [selectedArtist, setSelectedArtist] = useState('');
  const [selectedAlbum, setSelectedAlbum] = useState<AlbumSummary | null>(null);
  const [selectedAlbumTracks, setSelectedAlbumTracks] = useState<Track[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);

  // Album wall preferences
  const [coverSize, setCoverSize] = useState<number>(() => readStorage('lyrebird_cover_size', 188));
  const [albumSort, setAlbumSort] = useState<string>(() => readStorage('lyrebird_album_sort', 'artist'));

  // Tracks view pagination & sort
  const [viewTracks, setViewTracks] = useState<Track[]>([]);
  const [viewTracksTotal, setViewTracksTotal] = useState(0);
  const [viewTracksLoading, setViewTracksLoading] = useState(false);
  const [trackSort, setTrackSort] = useState<string>('artist');

  // Playback engine & queue
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioGraphRef = useRef<LyrebirdAudioGraph | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState<number>(() => readStorage('lyrebird_volume', 0.85));
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [autoDj, setAutoDj] = useState<boolean>(() => readStorage('lyrebird_autodj', false));
  const [eq, setEq] = useState<EqState>(() => readStorage('lyrebird_eq', DEFAULT_EQ_STATE));
  const [ambientRgb, setAmbientRgb] = useState('0, 196, 255');
  const [lyrics, setLyrics] = useState<LyricsResult>(EMPTY_LYRICS);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const playedRecordedRef = useRef<number | null>(null);

  // Panels & modals
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(() => readStorage('lyrebird_inspector', true));
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('now_playing');
  const [theaterOpen, setTheaterOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [editingAlbumState, setEditingAlbumState] = useState<{
    album: AlbumSummary;
    tracks: Track[];
    tab: 'details' | 'artwork' | 'tracks';
  } | null>(null);
  const [autoArtwork, setAutoArtwork] = useState<AutoArtworkStatus>(EMPTY_AUTO_ART);
  const [librarySettings, setLibrarySettings] = useState<LibrarySettings>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentTrack = queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;

  const pushToast = useCallback((title: string, detail?: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, detail, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Persist user preferences
  useEffect(() => {
    localStorage.setItem('lyrebird_theme', JSON.stringify(theme));
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('lyrebird_cover_size', JSON.stringify(coverSize));
  }, [coverSize]);

  useEffect(() => {
    localStorage.setItem('lyrebird_album_sort', JSON.stringify(albumSort));
  }, [albumSort]);

  useEffect(() => {
    localStorage.setItem('lyrebird_volume', JSON.stringify(volume));
  }, [volume]);

  useEffect(() => {
    localStorage.setItem('lyrebird_autodj', JSON.stringify(autoDj));
  }, [autoDj]);

  useEffect(() => {
    localStorage.setItem('lyrebird_inspector', JSON.stringify(inspectorOpen));
  }, [inspectorOpen]);

  useEffect(() => {
    localStorage.setItem('lyrebird_eq', JSON.stringify(eq));
    audioGraphRef.current?.applyEq(eq);
  }, [eq]);

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(searchInput.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Refresh core library collections
  const refreshLibrary = useCallback(async () => {
    try {
      const [st, fl, pl, gn] = await Promise.all([
        api.stats(),
        api.folders(),
        api.playlists(),
        api.genres(),
      ]);
      setStats(st);
      setFolders(fl.folders);
      setPlaylists(pl.playlists);
      setGenres(gn.genres);
    } catch {
      // ignore transient errors during boot
    }
  }, []);

  // Fetch albums & artists whenever filters/sort/search change
  const refreshAlbumsAndArtists = useCallback(async () => {
    try {
      const [alRes, arRes] = await Promise.all([
        api.albums({
          q: searchQuery || undefined,
          genre: activeGenre || undefined,
          lossless: view === 'lossless' ? true : undefined,
          sort: albumSort,
        }),
        api.artists({
          q: searchQuery || undefined,
          genre: activeGenre || undefined,
        }),
      ]);
      setAlbums(alRes.albums);
      setArtists(arRes.artists);
    } catch {
      // ignore
    }
  }, [searchQuery, activeGenre, view, albumSort]);

  // Boot health & initial data
  useEffect(() => {
    api
      .health()
      .then((h) => {
        setMutagenAvailable(h.mutagen);
        setHasNativePicker(h.has_native_picker);
        setDefaultMusicDir(h.default_music_dir);
      })
      .catch(() => {});
    refreshLibrary();
    api
      .scanStatus()
      .then((st) => setScanStatus(st))
      .catch(() => {});
    api
      .settings()
      .then((s) => setLibrarySettings(s))
      .catch(() => {});
    api
      .autoArtworkStatus()
      .then((st) => setAutoArtwork(st))
      .catch(() => {});
  }, [refreshLibrary]);

  useEffect(() => {
    refreshAlbumsAndArtists();
  }, [refreshAlbumsAndArtists]);

  // Poll scan status while scanning
  const wasScanningRef = useRef(false);
  useEffect(() => {
    if (!scanStatus.scanning) {
      if (wasScanningRef.current) {
        wasScanningRef.current = false;
        refreshLibrary();
        refreshAlbumsAndArtists();
        pushToast(
          'Library scan complete',
          `${scanStatus.added} added, ${scanStatus.updated} updated`,
          'success'
        );
        // Check if auto-artwork fetcher kicked off automatically after scan
        api
          .autoArtworkStatus()
          .then((st) => setAutoArtwork(st))
          .catch(() => {});
      }
      return;
    }
    wasScanningRef.current = true;
    const id = window.setInterval(() => {
      api
        .scanStatus()
        .then((st) => setScanStatus(st))
        .catch(() => {});
    }, 650);
    return () => window.clearInterval(id);
  }, [scanStatus.scanning, scanStatus.added, scanStatus.updated, refreshLibrary, refreshAlbumsAndArtists, pushToast]);

  // Poll automatic missing artwork fetcher while running and refresh album covers live
  const wasFetchingArtRef = useRef(false);
  const lastArtFoundRef = useRef(0);
  useEffect(() => {
    if (!autoArtwork.running) {
      if (wasFetchingArtRef.current) {
        wasFetchingArtRef.current = false;
        lastArtFoundRef.current = 0;
        refreshLibrary();
        refreshAlbumsAndArtists();
        pushToast(
          'Artwork search finished',
          `Found ${autoArtwork.found} album cover(s)${autoArtwork.skipped ? ` · ${autoArtwork.skipped} skipped` : ''}`,
          'success'
        );
      }
      return;
    }
    wasFetchingArtRef.current = true;
    const id = window.setInterval(() => {
      api
        .autoArtworkStatus()
        .then((st) => {
          setAutoArtwork(st);
          if (st.found > lastArtFoundRef.current) {
            lastArtFoundRef.current = st.found;
            refreshLibrary();
            refreshAlbumsAndArtists();
          }
        })
        .catch(() => {});
    }, 900);
    return () => window.clearInterval(id);
  }, [autoArtwork.running, autoArtwork.found, autoArtwork.skipped, refreshLibrary, refreshAlbumsAndArtists, pushToast]);

  const handleStartAutoArtwork = useCallback(async () => {
    try {
      const res = await api.startAutoArtwork({
        embed_in_files: librarySettings.embed_fetched_art,
        save_cover_file: true,
      });
      setAutoArtwork(res.status);
      if (res.started) {
        pushToast('Searching for missing album art…', 'Covers will appear automatically as they are found.', 'info');
      }
    } catch (err) {
      pushToast('Artwork search error', err instanceof Error ? err.message : undefined, 'error');
    }
  }, [librarySettings.embed_fetched_art, pushToast]);

  const handleStopAutoArtwork = useCallback(async () => {
    try {
      const res = await api.stopAutoArtwork();
      setAutoArtwork(res.status);
      pushToast('Stopped artwork fetcher');
    } catch {
      // ignore
    }
  }, [pushToast]);

  const handleUpdateSettings = useCallback(
    async (patch: Partial<LibrarySettings>) => {
      try {
        const next = await api.updateSettings(patch);
        setLibrarySettings(next);
      } catch (err) {
        pushToast('Failed to update setting', err instanceof Error ? err.message : undefined, 'error');
      }
    },
    [pushToast]
  );

  const handleOpenAlbumEditor = useCallback(
    async (alb: AlbumSummary, tab: 'details' | 'artwork' | 'tracks' = 'details') => {
      try {
        const res = await api.tracks({ album_key: alb.album_key, sort: 'album', limit: 500 });
        setEditingAlbumState({ album: alb, tracks: res.tracks, tab });
      } catch {
        pushToast('Could not load album tracks', undefined, 'error');
      }
    },
    [pushToast]
  );

  // Fetch tracks for track-based views (tracks, recent, most_played, top_rated, loved, lossless, playlist)
  const isTrackListView = useMemo(
    () =>
      view === 'tracks' ||
      view === 'recent' ||
      view === 'most_played' ||
      view === 'top_rated' ||
      view === 'loved' ||
      view === 'lossless' ||
      view === 'playlist',
    [view]
  );

  const loadTrackView = useCallback(
    async (offset = 0, append = false) => {
      if (!isTrackListView) return;
      setViewTracksLoading(true);
      try {
        const filter =
          view === 'recent' ||
          view === 'most_played' ||
          view === 'top_rated' ||
          view === 'loved' ||
          view === 'lossless'
            ? view
            : undefined;
        const effectiveSort =
          view === 'recent'
            ? 'date_added'
            : view === 'most_played'
            ? 'play_count'
            : view === 'top_rated'
            ? 'rating'
            : trackSort;
        const res = await api.tracks({
          q: searchQuery || undefined,
          genre: activeGenre || undefined,
          filter,
          playlist_id: view === 'playlist' && activePlaylistId ? activePlaylistId : undefined,
          sort: effectiveSort,
          limit: 200,
          offset,
        });
        setViewTracks((prev) => (append ? [...prev, ...res.tracks] : res.tracks));
        setViewTracksTotal(res.total);
      } catch {
        // ignore
      } finally {
        setViewTracksLoading(false);
      }
    },
    [isTrackListView, view, activePlaylistId, searchQuery, activeGenre, trackSort]
  );

  useEffect(() => {
    if (isTrackListView && !selectedAlbum) {
      loadTrackView(0, false);
    }
  }, [isTrackListView, selectedAlbum, loadTrackView]);

  // Open an album detail view by summary or album_key
  const openAlbumSummary = useCallback(async (alb: AlbumSummary) => {
    setSelectedAlbum(alb);
    try {
      const res = await api.tracks({ album_key: alb.album_key, sort: 'track', limit: 500 });
      setSelectedAlbumTracks(res.tracks);
    } catch {
      setSelectedAlbumTracks([]);
    }
  }, []);

  const openAlbumByKey = useCallback(
    async (albumKey: string) => {
      const existing = albums.find((a) => a.album_key === albumKey);
      if (existing) {
        await openAlbumSummary(existing);
        return;
      }
      try {
        const res = await api.tracks({ album_key: albumKey, sort: 'track', limit: 500 });
        if (res.tracks.length === 0) return;
        const first = res.tracks[0];
        const summary: AlbumSummary = {
          album_key: albumKey,
          album: first.album,
          album_artist: first.album_artist || first.artist,
          year: first.year,
          genre: first.genre,
          track_count: res.tracks.length,
          total_duration: res.tracks.reduce((acc, t) => acc + t.duration, 0),
          art_hash: first.art_hash,
          formats: first.format,
          avg_rating: first.rating,
          total_plays: res.tracks.reduce((acc, t) => acc + t.play_count, 0),
          date_added: first.date_added,
        };
        setSelectedAlbum(summary);
        setSelectedAlbumTracks(res.tracks);
      } catch {
        // ignore
      }
    },
    [albums, openAlbumSummary]
  );

  // Audio playback controls
  const ensureAudioGraph = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!audioGraphRef.current) {
      audioGraphRef.current = new LyrebirdAudioGraph();
    }
    audioGraphRef.current.attach(el, eq);
    audioGraphRef.current.resume();
  }, [eq]);

  const startTrackAt = useCallback(
    (nextQueue: Track[], index: number) => {
      if (index < 0 || index >= nextQueue.length) return;
      setQueue(nextQueue);
      setQueueIndex(index);
      playedRecordedRef.current = null;
      const tr = nextQueue[index];
      const el = audioRef.current;
      if (el) {
        ensureAudioGraph();
        el.src = streamUrl(tr.id);
        el.volume = muted ? 0 : volume;
        el.play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    },
    [ensureAudioGraph, muted, volume]
  );

  const handlePlayTrack = useCallback(
    (track: Track, list: Track[]) => {
      const idx = list.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        startTrackAt(list, idx);
      } else {
        startTrackAt([track], 0);
      }
    },
    [startTrackAt]
  );

  const handleShuffleTracks = useCallback(
    (list: Track[]) => {
      if (list.length === 0) return;
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      setShuffle(true);
      startTrackAt(copy, 0);
    },
    [startTrackAt]
  );

  const handleQueueTracks = useCallback(
    (tracksToAdd: Track[], playNext = false) => {
      if (tracksToAdd.length === 0) return;
      setQueue((prev) => {
        if (prev.length === 0) {
          setTimeout(() => startTrackAt(tracksToAdd, 0), 0);
          return tracksToAdd;
        }
        if (playNext && queueIndex >= 0) {
          const next = [...prev];
          next.splice(queueIndex + 1, 0, ...tracksToAdd);
          return next;
        }
        return [...prev, ...tracksToAdd];
      });
      pushToast(
        playNext ? 'Queued to play next' : 'Added to playing queue',
        `${tracksToAdd.length} ${tracksToAdd.length === 1 ? 'track' : 'tracks'}`,
        'info'
      );
    },
    [queueIndex, startTrackAt, pushToast]
  );

  const handlePlayAlbum = useCallback(
    async (alb: AlbumSummary) => {
      try {
        const res = await api.tracks({ album_key: alb.album_key, sort: 'track', limit: 500 });
        if (res.tracks.length > 0) startTrackAt(res.tracks, 0);
      } catch {
        // ignore
      }
    },
    [startTrackAt]
  );

  const handleQueueAlbum = useCallback(
    async (alb: AlbumSummary) => {
      try {
        const res = await api.tracks({ album_key: alb.album_key, sort: 'track', limit: 500 });
        if (res.tracks.length > 0) handleQueueTracks(res.tracks, false);
      } catch {
        // ignore
      }
    },
    [handleQueueTracks]
  );

  const handleTogglePlay = useCallback(() => {
    const el = audioRef.current;
    if (!el || !currentTrack) return;
    ensureAudioGraph();
    if (el.paused) {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, ensureAudioGraph]);

  const handleSeek = useCallback((seconds: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  const handleNext = useCallback(async () => {
    if (queue.length === 0) return;
    if (repeat === 'one') {
      handleSeek(0);
      audioRef.current?.play().catch(() => {});
      return;
    }
    if (shuffle && queue.length > 1) {
      let nextIdx = queueIndex;
      while (nextIdx === queueIndex) {
        nextIdx = Math.floor(Math.random() * queue.length);
      }
      startTrackAt(queue, nextIdx);
      return;
    }
    if (queueIndex + 1 < queue.length) {
      startTrackAt(queue, queueIndex + 1);
      return;
    }
    if (autoDj && currentTrack) {
      try {
        const res = await api.autoDj(
          currentTrack.id,
          queue.map((t) => t.id),
          8
        );
        if (res.tracks.length > 0) {
          const extended = [...queue, ...res.tracks];
          startTrackAt(extended, queue.length);
          return;
        }
      } catch {
        // fallback to stop/repeat
      }
    }
    if (repeat === 'all') {
      startTrackAt(queue, 0);
    } else {
      setIsPlaying(false);
    }
  }, [queue, queueIndex, repeat, shuffle, autoDj, currentTrack, handleSeek, startTrackAt]);

  const handlePrev = useCallback(() => {
    if (queue.length === 0) return;
    if (currentTime > 3) {
      handleSeek(0);
      return;
    }
    if (queueIndex > 0) {
      startTrackAt(queue, queueIndex - 1);
    } else if (repeat === 'all') {
      startTrackAt(queue, queue.length - 1);
    } else {
      handleSeek(0);
    }
  }, [queue, queueIndex, currentTime, repeat, handleSeek, startTrackAt]);

  // Sync audio element volume
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  // Extract ambient album color + fetch lyrics + update KDE MediaSession when track changes
  useEffect(() => {
    if (!currentTrack) {
      setAmbientRgb('0, 196, 255');
      setLyrics(EMPTY_LYRICS);
      return;
    }
    let cancelled = false;
    extractAmbientColor(currentTrack.art_hash).then((rgb) => {
      if (!cancelled) setAmbientRgb(rgb);
    });
    setLyricsLoading(true);
    api
      .lyrics(currentTrack.id)
      .then((res) => {
        if (!cancelled) setLyrics(res);
      })
      .catch(() => {
        if (!cancelled) setLyrics(EMPTY_LYRICS);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.art_hash]);

  useEffect(() => {
    updateMediaSession(currentTrack, isPlaying, {
      onPlay: handleTogglePlay,
      onPause: handleTogglePlay,
      onPrev: handlePrev,
      onNext: () => {
        handleNext();
      },
      onSeek: handleSeek,
    });
  }, [currentTrack, isPlaying, handleTogglePlay, handlePrev, handleNext, handleSeek]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (e.key === 'Escape' && theaterOpen) {
        setTheaterOpen(false);
        return;
      }
      if (inInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.ctrlKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.ctrlKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 't' && currentTrack) {
        setTheaterOpen((v) => !v);
      } else if (e.key.toLowerCase() === 's') {
        setShuffle((s) => !s);
      } else if (e.key.toLowerCase() === 'r') {
        setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleNext, handlePrev, theaterOpen, currentTrack]);

  // Track mutations (rating, loved, metadata) synced across all lists & queue
  const patchTrackInState = useCallback((updated: Track) => {
    setQueue((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setViewTracks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedAlbumTracks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  }, []);

  const handleRateTrack = useCallback(
    async (trackId: number, rating: number) => {
      try {
        const res = await api.updateRating(trackId, { rating });
        patchTrackInState(res.track);
      } catch {
        pushToast('Could not update rating', undefined, 'error');
      }
    },
    [patchTrackInState, pushToast]
  );

  const handleLoveTrack = useCallback(
    async (trackId: number, loved: boolean) => {
      try {
        const res = await api.updateRating(trackId, { loved });
        patchTrackInState(res.track);
      } catch {
        pushToast('Could not update favorite', undefined, 'error');
      }
    },
    [patchTrackInState, pushToast]
  );

  const handleChangeAlbumArt = useCallback(
    async (albumKey: string, file: File) => {
      try {
        const b64 = await fileToBase64DataUrl(file);
        const res = await api.updateAlbumArt(albumKey, b64, true);
        setSelectedAlbum((prev) =>
          prev && prev.album_key === albumKey ? { ...prev, art_hash: res.art_hash } : prev
        );
        setSelectedAlbumTracks((prev) =>
          prev.map((t) => (t.album_key === albumKey ? { ...t, art_hash: res.art_hash } : t))
        );
        setQueue((prev) =>
          prev.map((t) => (t.album_key === albumKey ? { ...t, art_hash: res.art_hash } : t))
        );
        refreshAlbumsAndArtists();
        pushToast(
          'Album artwork updated',
          res.saved_folder_cover ? 'Saved cover.jpg in album folder' : 'Cached in library',
          'success'
        );
      } catch (err) {
        pushToast('Failed to update artwork', (err as Error).message, 'error');
      }
    },
    [refreshAlbumsAndArtists, pushToast]
  );

  const handleRevealTrack = useCallback(
    async (trackId: number) => {
      try {
        await api.revealInFileManager(trackId);
      } catch (err) {
        pushToast('Could not open file manager', (err as Error).message, 'error');
      }
    },
    [pushToast]
  );

  // Playlist mutations
  const handleCreatePlaylist = useCallback(
    async (name: string) => {
      try {
        const res = await api.createPlaylist(name);
        setPlaylists(res.playlists);
        setView('playlist');
        setActivePlaylistId(res.playlist.id);
        setSelectedAlbum(null);
        pushToast('Playlist created', name, 'success');
      } catch (err) {
        pushToast('Could not create playlist', (err as Error).message, 'error');
      }
    },
    [pushToast]
  );

  const handleDeletePlaylist = useCallback(
    async (playlistId: number) => {
      try {
        const res = await api.deletePlaylist(playlistId);
        setPlaylists(res.playlists);
        if (activePlaylistId === playlistId) {
          setActivePlaylistId(null);
          setView('albums');
        }
      } catch {
        pushToast('Could not delete playlist', undefined, 'error');
      }
    },
    [activePlaylistId, pushToast]
  );

  const handleAddToPlaylist = useCallback(
    async (playlistId: number, trackIds: number[]) => {
      try {
        const res = await api.addTracksToPlaylist(playlistId, trackIds);
        setPlaylists(res.playlists);
        pushToast('Added to playlist', `${trackIds.length} track(s)`, 'success');
      } catch {
        pushToast('Could not add to playlist', undefined, 'error');
      }
    },
    [pushToast]
  );

  const handleRemoveFromPlaylist = useCallback(
    async (playlistId: number, trackId: number) => {
      try {
        const res = await api.removeTrackFromPlaylist(playlistId, trackId);
        setPlaylists(res.playlists);
        setViewTracks((prev) => prev.filter((t) => t.id !== trackId));
        setViewTracksTotal((prev) => Math.max(0, prev - 1));
      } catch {
        pushToast('Could not remove track', undefined, 'error');
      }
    },
    [pushToast]
  );

  // Folder & scanner actions
  const handlePickFolder = useCallback(async () => {
    try {
      const picked = await api.pickFolder(defaultMusicDir);
      if (picked.path) {
        const added = await api.addFolder(picked.path, true);
        setFolders(added.folders);
        const st = await api.scanStatus();
        setScanStatus(st);
        pushToast('Music folder added', picked.path, 'success');
      }
    } catch (err) {
      pushToast('Could not add folder', (err as Error).message, 'error');
    }
  }, [defaultMusicDir, pushToast]);

  const handleAddPath = useCallback(
    async (path: string) => {
      try {
        const added = await api.addFolder(path, true);
        setFolders(added.folders);
        const st = await api.scanStatus();
        setScanStatus(st);
        pushToast('Music folder added', path, 'success');
      } catch (err) {
        pushToast('Invalid folder path', (err as Error).message, 'error');
      }
    },
    [pushToast]
  );

  const handleRemoveFolder = useCallback(
    async (folderId: number) => {
      try {
        const res = await api.removeFolder(folderId);
        setFolders(res.folders);
        refreshLibrary();
        refreshAlbumsAndArtists();
      } catch (err) {
        pushToast('Could not remove folder', (err as Error).message, 'error');
      }
    },
    [refreshLibrary, refreshAlbumsAndArtists, pushToast]
  );

  const handleStartScan = useCallback(
    async (full = false) => {
      try {
        const res = await api.startScan(full);
        setScanStatus(res.status);
      } catch (err) {
        pushToast('Scan failed to start', (err as Error).message, 'error');
      }
    },
    [pushToast]
  );

  // Queue inspector mutations
  const handleRemoveQueue = useCallback(
    (idx: number) => {
      setQueue((prev) => prev.filter((_, i) => i !== idx));
      setQueueIndex((cur) => {
        if (idx < cur) return cur - 1;
        if (idx === cur) return Math.min(cur, queue.length - 2);
        return cur;
      });
    },
    [queue.length]
  );

  const handleMoveQueue = useCallback((idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    setQueue((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setQueueIndex((cur) => {
      if (cur === idx) return target;
      if (cur === target) return idx;
      return cur;
    });
  }, []);

  const handleClearQueue = useCallback(() => {
    if (currentTrack) {
      setQueue([currentTrack]);
      setQueueIndex(0);
    } else {
      setQueue([]);
      setQueueIndex(-1);
    }
  }, [currentTrack]);

  // Derived view heading for AllTracksView
  const trackViewTitle = useMemo(() => {
    if (view === 'recent') return 'Recently Added';
    if (view === 'most_played') return 'Most Played';
    if (view === 'top_rated') return 'Top Rated (4★+)';
    if (view === 'loved') return 'Loved Tracks';
    if (view === 'lossless') return 'Hi-Res & Lossless';
    if (view === 'playlist') {
      return playlists.find((p) => p.id === activePlaylistId)?.name || 'Playlist';
    }
    return 'All Tracks';
  }, [view, playlists, activePlaylistId]);

  const cycleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'midnight' : prev === 'midnight' ? 'light' : 'dark'));
  };

  const bgClass =
    theme === 'midnight'
      ? 'lb-neon-shell-void text-sky-50'
      : theme === 'dark'
      ? 'lb-neon-shell text-sky-50'
      : 'bg-[#F0F7FF] text-slate-900';

  const isEmptyLibrary = stats.tracks === 0 && !scanStatus.scanning;

  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden select-none ${bgClass}`}>
      {/* Hidden native HTML5 audio engine */}
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          if (
            currentTrack &&
            playedRecordedRef.current !== currentTrack.id &&
            el.currentTime >= Math.min(30, (el.duration || 30) * 0.45)
          ) {
            playedRecordedRef.current = currentTrack.id;
            api.recordPlay(currentTrack.id).catch(() => {});
          }
        }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          handleNext();
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      {/* Main 3-Pane Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Navigation Sidebar */}
        <Sidebar
          view={view}
          activePlaylistId={activePlaylistId}
          onSelectView={(v) => {
            setView(v);
            setSelectedAlbum(null);
            if (v !== 'playlist') setActivePlaylistId(null);
          }}
          onSelectPlaylist={(id) => {
            setView('playlist');
            setActivePlaylistId(id);
            setSelectedAlbum(null);
          }}
          playlists={playlists}
          onCreatePlaylist={handleCreatePlaylist}
          onDeletePlaylist={handleDeletePlaylist}
          stats={stats}
          scanStatus={scanStatus}
          onOpenFolders={() => setFoldersOpen(true)}
          onRescan={() => handleStartScan(false)}
        />

        {/* Center Main Stage */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative overflow-hidden">
          {/* Top Command & Search Bar */}
          <header className="h-14 shrink-0 px-5 border-b border-sky-200/80 dark:border-sky-400/20 flex items-center justify-between gap-4 bg-white/85 dark:bg-[#060F1E]/80 backdrop-blur-xl z-20 dark:shadow-[0_1px_20px_rgba(0,160,255,0.10)]">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-cyan-300/70 pointer-events-none"
              />
              <input
                ref={searchRef}
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search artists, albums, tracks, genres… (Ctrl+F)"
                className="lb-neon-input w-full pl-9 pr-8 py-1.5 rounded-lg text-xs bg-sky-50/80 dark:bg-[#071529]/85 border border-sky-200 dark:border-sky-400/35 text-slate-900 dark:text-sky-50 placeholder:text-slate-400 dark:placeholder:text-sky-300/45 focus:outline-none focus:border-sky-500 transition-all"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-sky-300/60 dark:hover:text-cyan-200 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {scanStatus.scanning && (
                <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-md bg-sky-500/15 dark:bg-cyan-400/15 border border-sky-400/35 text-sky-700 dark:text-cyan-200 text-[11px] font-mono-num dark:shadow-[0_0_12px_rgba(0,200,255,0.2)]">
                  <RefreshCw size={12} className="animate-spin text-cyan-400" />
                  Scanning {scanStatus.processed_files}/{scanStatus.total_files}
                </div>
              )}

              <button
                type="button"
                onClick={() => setFoldersOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-sky-200 dark:border-sky-400/30 bg-sky-50/80 dark:bg-[#0A1D36]/80 hover:bg-sky-100 dark:hover:bg-[#0E2B4F]/90 dark:hover:border-cyan-400/65 dark:hover:shadow-[0_0_14px_rgba(0,196,255,0.25)] text-slate-800 dark:text-sky-100 transition-all cursor-pointer"
              >
                <FolderPlus size={14} className="text-sky-600 dark:text-cyan-300" />
                <span className="hidden sm:inline">Music Folders</span>
              </button>

              <button
                type="button"
                onClick={cycleTheme}
                title={`Theme: ${theme === 'dark' ? 'Neon Blue' : theme === 'midnight' ? 'Void Neon Blue' : 'Light Frost'} (click to switch)`}
                aria-label="Switch theme"
                className="p-2 rounded-lg text-slate-500 dark:text-sky-300/80 hover:text-slate-900 dark:hover:text-cyan-200 hover:bg-sky-100 dark:hover:bg-sky-400/15 border border-transparent dark:hover:border-cyan-400/35 transition-all cursor-pointer"
              >
                {theme === 'light' ? (
                  <Sun size={15} />
                ) : theme === 'midnight' ? (
                  <Sparkles size={15} className="text-cyan-300 drop-shadow-[0_0_8px_rgba(0,224,255,0.85)]" />
                ) : (
                  <Moon size={15} className="text-sky-300" />
                )}
              </button>
            </div>
          </header>

          {/* Active Stage Content */}
          {isEmptyLibrary ? (
            <div className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
              <div className="max-w-lg w-full text-center space-y-6 p-8 rounded-2xl dark:bg-[#071326]/75 dark:backdrop-blur-xl dark:border dark:border-sky-400/25 dark:shadow-[0_0_40px_rgba(0,160,255,0.16)]">
                <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-sky-500/25 to-cyan-400/20 border border-cyan-400/50 flex items-center justify-center shadow-[0_0_32px_rgba(0,204,255,0.35)]">
                  <Disc3 size={38} className="text-sky-600 dark:text-cyan-300 drop-shadow-[0_0_10px_rgba(0,212,255,0.75)]" />
                </div>
                <div className="space-y-2">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-sky-50 lb-neon-text-glow">
                    Welcome to Lyrebird
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-sky-200/70 leading-relaxed">
                    Built for large multi-artist music collections with high-resolution album artwork,
                    3-column MusicBee browsing, synchronized lyrics, and a 10-band audiophile equalizer.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {hasNativePicker ? (
                    <button
                      type="button"
                      onClick={handlePickFolder}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white lb-neon-btn text-sm font-semibold transition-all cursor-pointer"
                    >
                      <FolderPlus size={17} />
                      Add Music Folder
                    </button>
                  ) : null}
                  {defaultMusicDir && (
                    <button
                      type="button"
                      onClick={() => handleAddPath(defaultMusicDir)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-sky-200 dark:border-sky-400/35 bg-white dark:bg-[#0B203B]/80 hover:bg-sky-50 dark:hover:bg-[#0F2D52] dark:hover:border-cyan-400/65 text-sm font-medium text-slate-800 dark:text-sky-100 transition-all cursor-pointer"
                    >
                      Scan {defaultMusicDir}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFoldersOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-sky-200 dark:border-sky-400/30 text-sm font-medium text-slate-700 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-sky-400/12 dark:hover:border-cyan-400/55 transition-all cursor-pointer"
                  >
                    Manage Folders
                  </button>
                </div>
              </div>
            </div>
          ) : selectedAlbum ? (
            <AlbumDetailHero
              album={selectedAlbum}
              tracks={selectedAlbumTracks}
              currentTrackId={currentTrack?.id ?? null}
              isPlaying={isPlaying}
              playlists={playlists}
              onBack={() => setSelectedAlbum(null)}
              onPlayTrack={handlePlayTrack}
              onShuffleAlbum={handleShuffleTracks}
              onQueueTracks={handleQueueTracks}
              onRateTrack={handleRateTrack}
              onLoveTrack={handleLoveTrack}
              onEditTrack={(tr) => setEditingTrack(tr)}
              onEditAlbum={(tab = 'details') =>
                setEditingAlbumState({ album: selectedAlbum, tracks: selectedAlbumTracks, tab })
              }
              onAddToPlaylist={handleAddToPlaylist}
              onChangeAlbumArt={handleChangeAlbumArt}
              onRevealTrack={handleRevealTrack}
              onSelectArtist={(artist) => {
                setSelectedAlbum(null);
                setSelectedArtist(artist);
                setView('artists');
              }}
            />
          ) : view === 'albums' ? (
            <AlbumWallView
              albums={albums}
              coverSize={coverSize}
              onCoverSizeChange={setCoverSize}
              sort={albumSort}
              onSortChange={setAlbumSort}
              activeGenre={activeGenre}
              onClearGenre={() => setActiveGenre('')}
              missingArtCount={stats.missing_art_albums || 0}
              autoArtwork={autoArtwork}
              onStartAutoArtwork={() => void handleStartAutoArtwork()}
              onStopAutoArtwork={() => void handleStopAutoArtwork()}
              onSelectAlbum={openAlbumSummary}
              onPlayAlbum={handlePlayAlbum}
              onQueueAlbum={handleQueueAlbum}
              onEditAlbum={(alb, tab) => void handleOpenAlbumEditor(alb, tab)}
              onSelectArtist={(artist) => {
                setSelectedArtist(artist);
                setView('artists');
              }}
            />
          ) : view === 'split' ? (
            <SplitBrowserView
              genres={genres}
              artists={artists}
              albums={albums}
              searchQuery={searchQuery}
              currentTrackId={currentTrack?.id ?? null}
              isPlaying={isPlaying}
              onPlayTrack={handlePlayTrack}
              onQueueTracks={handleQueueTracks}
              onRateTrack={handleRateTrack}
              onLoveTrack={handleLoveTrack}
              onEditTrack={(tr) => setEditingTrack(tr)}
              onOpenAlbum={openAlbumByKey}
            />
          ) : view === 'artists' ? (
            <ArtistsView
              artists={artists}
              selectedArtist={selectedArtist}
              currentTrackId={currentTrack?.id ?? null}
              isPlaying={isPlaying}
              onSelectArtist={setSelectedArtist}
              onSelectAlbum={openAlbumSummary}
              onPlayTrack={handlePlayTrack}
              onShuffleTracks={handleShuffleTracks}
              onQueueTracks={handleQueueTracks}
              onRateTrack={handleRateTrack}
              onLoveTrack={handleLoveTrack}
              onEditTrack={(tr) => setEditingTrack(tr)}
            />
          ) : view === 'genres' ? (
            <GenresView
              genres={genres}
              onSelectGenre={(g) => {
                setActiveGenre(g);
                setView('albums');
              }}
            />
          ) : (
            <AllTracksView
              title={trackViewTitle}
              subtitle={
                view === 'tracks'
                  ? `${stats.tracks.toLocaleString()} tracks · ${formatTotalTime(stats.total_duration)}`
                  : undefined
              }
              tracks={viewTracks}
              total={viewTracksTotal}
              loading={viewTracksLoading}
              sort={trackSort}
              onSortChange={setTrackSort}
              hasMore={viewTracks.length < viewTracksTotal}
              onLoadMore={() => loadTrackView(viewTracks.length, true)}
              currentTrackId={currentTrack?.id ?? null}
              isPlaying={isPlaying}
              playlists={playlists}
              activePlaylistId={view === 'playlist' ? activePlaylistId : null}
              onPlayTrack={handlePlayTrack}
              onShuffleTracks={handleShuffleTracks}
              onQueueTracks={handleQueueTracks}
              onRateTrack={handleRateTrack}
              onLoveTrack={handleLoveTrack}
              onEditTrack={(tr) => setEditingTrack(tr)}
              onAddToPlaylist={handleAddToPlaylist}
              onRemoveFromPlaylist={view === 'playlist' ? handleRemoveFromPlaylist : undefined}
              onRevealTrack={handleRevealTrack}
              onOpenAlbum={openAlbumByKey}
            />
          )}
        </main>

        {/* Right Inspector: Now Playing Cover + Spectrum / Queue / Lyrics */}
        {inspectorOpen && (
          <RightInspector
            tab={inspectorTab}
            onTabChange={setInspectorTab}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            currentTime={currentTime}
            ambientRgb={ambientRgb}
            analyser={audioGraphRef.current?.getAnalyser() ?? null}
            queue={queue}
            queueIndex={queueIndex}
            autoDj={autoDj}
            onToggleAutoDj={() => setAutoDj((v) => !v)}
            lyrics={lyrics}
            lyricsLoading={lyricsLoading}
            onJumpQueue={(idx) => startTrackAt(queue, idx)}
            onRemoveQueue={handleRemoveQueue}
            onMoveQueue={handleMoveQueue}
            onClearQueue={handleClearQueue}
            onSeek={handleSeek}
            onRateTrack={handleRateTrack}
            onLoveTrack={handleLoveTrack}
            onEditTrack={(tr) => setEditingTrack(tr)}
            onOpenAlbum={openAlbumByKey}
            onOpenArtist={(artist) => {
              setSelectedAlbum(null);
              setSelectedArtist(artist);
              setView('artists');
            }}
            onOpenTheater={() => currentTrack && setTheaterOpen(true)}
          />
        )}
      </div>

      {/* Bottom Transport Bar */}
      <PlayerBar
        track={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        eq={eq}
        isTheater={theaterOpen}
        inspectorOpen={inspectorOpen}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={() => {
          handleNext();
        }}
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setMuted(false);
          setVolume(v);
        }}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
        }
        onOpenEq={() => setEqOpen(true)}
        onToggleTheater={() => currentTrack && setTheaterOpen((v) => !v)}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onRateTrack={handleRateTrack}
        onLoveTrack={handleLoveTrack}
        onArtistClick={(artist) => {
          setSelectedAlbum(null);
          setSelectedArtist(artist);
          setView('artists');
        }}
        onAlbumClick={openAlbumByKey}
      />

      {/* Full-Canvas Theater Showcase Overlay */}
      {theaterOpen && currentTrack && (
        <TheaterOverlay
          track={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          ambientRgb={ambientRgb}
          analyser={audioGraphRef.current?.getAnalyser() ?? null}
          lyrics={lyrics}
          queue={queue}
          queueIndex={queueIndex}
          shuffle={shuffle}
          repeat={repeat}
          onClose={() => setTheaterOpen(false)}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={() => {
            handleNext();
          }}
          onSeek={handleSeek}
          onToggleShuffle={() => setShuffle((s) => !s)}
          onCycleRepeat={() =>
            setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
          }
          onRateTrack={handleRateTrack}
          onLoveTrack={handleLoveTrack}
          onJumpQueue={(idx) => startTrackAt(queue, idx)}
        />
      )}

      {/* Equalizer Modal */}
      {eqOpen && (
        <EqualizerModal eq={eq} onChange={setEq} onClose={() => setEqOpen(false)} />
      )}

      {/* Music Library Folders & Auto-Artwork Modal */}
      {foldersOpen && (
        <FoldersModal
          folders={folders}
          scanStatus={scanStatus}
          missingArtCount={stats.missing_art_albums || 0}
          autoArtwork={autoArtwork}
          settings={librarySettings}
          defaultMusicDir={defaultMusicDir}
          hasNativePicker={hasNativePicker}
          mutagenAvailable={mutagenAvailable}
          onPickFolder={handlePickFolder}
          onAddPath={handleAddPath}
          onRemoveFolder={handleRemoveFolder}
          onScan={handleStartScan}
          onUpdateSettings={handleUpdateSettings}
          onStartAutoArtwork={handleStartAutoArtwork}
          onStopAutoArtwork={handleStopAutoArtwork}
          onClose={() => setFoldersOpen(false)}
        />
      )}

      {/* Single Track Tag & Artwork Editor Modal */}
      {editingTrack && (
        <TagEditorModal
          track={editingTrack}
          onClose={() => setEditingTrack(null)}
          onSaved={(updated, message) => {
            patchTrackInState(updated);
            refreshLibrary();
            refreshAlbumsAndArtists();
            if (selectedAlbum) {
              void openAlbumByKey(updated.album_key);
            }
            setEditingTrack(null);
            pushToast('Track details saved', message, 'success');
          }}
        />
      )}

      {/* Batch Album Tag & Online Artwork Editor Modal */}
      {editingAlbumState && (
        <AlbumEditModal
          album={editingAlbumState.album}
          tracks={editingAlbumState.tracks}
          initialTab={editingAlbumState.tab}
          onClose={() => setEditingAlbumState(null)}
          onSaved={async (newAlbumKey, message) => {
            setEditingAlbumState(null);
            await Promise.all([refreshLibrary(), refreshAlbumsAndArtists()]);
            if (selectedAlbum) {
              const alRes = await api.albums({});
              const refreshed = alRes.albums.find((a) => a.album_key === newAlbumKey);
              if (refreshed) {
                await openAlbumSummary(refreshed);
              }
            }
            pushToast('Album updated', message, 'success');
          }}
        />
      )}

      {/* Subtle Neon Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-24 right-5 z-50 flex flex-col gap-2 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-2.5 rounded-lg border backdrop-blur-xl text-xs max-w-xs ${
                t.tone === 'error'
                  ? 'bg-rose-950/92 border-rose-400/55 text-rose-100 shadow-[0_8px_28px_rgba(244,63,94,0.28)]'
                  : t.tone === 'success'
                  ? 'bg-[#07182E]/95 border-cyan-400/60 text-sky-50 shadow-[0_8px_28px_rgba(0,204,255,0.28)]'
                  : 'bg-[#071528]/95 border-sky-400/40 text-sky-50 shadow-[0_8px_24px_rgba(0,150,255,0.22)]'
              }`}
            >
              <div className="font-semibold">{t.title}</div>
              {t.detail && <div className="text-[11px] text-sky-200/75 mt-0.5 truncate">{t.detail}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
