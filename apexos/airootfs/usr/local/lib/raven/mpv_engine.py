"""Lightweight, zero-dependency ctypes wrapper around libmpv + OpenGL Render API for Raven."""

from __future__ import annotations

import ctypes
import ctypes.util
import json
import os
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional


# Stable libmpv render API constants (<mpv/render.h> & <mpv/render_gl.h>)
MPV_RENDER_PARAM_INVALID = 0
MPV_RENDER_PARAM_API_TYPE = 1
MPV_RENDER_PARAM_OPENGL_INIT_PARAMS = 2
MPV_RENDER_PARAM_OPENGL_FBO = 3
MPV_RENDER_PARAM_FLIP_Y = 4

GET_PROC_ADDR_FN = ctypes.CFUNCTYPE(ctypes.c_void_p, ctypes.c_void_p, ctypes.c_char_p)
RENDER_UPDATE_FN = ctypes.CFUNCTYPE(None, ctypes.c_void_p)


class MpvRenderParam(ctypes.Structure):
    _fields_ = [
        ("type", ctypes.c_int),
        ("data", ctypes.c_void_p),
    ]


class MpvOpenGLInitParams(ctypes.Structure):
    # First 2 fields match libmpv.so.2; trailing NULL covers legacy libmpv.so.1 extra_exts.
    _fields_ = [
        ("get_proc_address", GET_PROC_ADDR_FN),
        ("get_proc_address_ctx", ctypes.c_void_p),
        ("extra_exts", ctypes.c_char_p),
    ]


class MpvOpenGLFbo(ctypes.Structure):
    _fields_ = [
        ("fbo", ctypes.c_int),
        ("w", ctypes.c_int),
        ("h", ctypes.c_int),
        ("internal_format", ctypes.c_int),
    ]


class MpvError(RuntimeError):
    """Raised when libmpv is unavailable or fails to initialize."""


def _load_libmpv() -> ctypes.CDLL:
    candidates = [
        "libmpv.so.2",
        "libmpv.so.1",
        "libmpv.so",
        ctypes.util.find_library("mpv"),
        "/usr/lib/libmpv.so.2",
        "/usr/lib/libmpv.so.1",
        "/usr/lib/x86_64-linux-gnu/libmpv.so.2",
        "/usr/lib/x86_64-linux-gnu/libmpv.so.1",
    ]
    for name in candidates:
        if not name:
            continue
        try:
            return ctypes.CDLL(name)
        except OSError:
            continue
    raise MpvError(
        "libmpv was not found on this system. Install it with: sudo pacman -S mpv"
    )


class MpvEngine:
    """Thread-safe controller for an embedded vo=libmpv OpenGL playback instance."""

    EQ_BANDS = ("1b", "2b", "3b", "4b", "5b", "6b", "7b", "8b", "9b", "10b")

    def __init__(self, config_dir: Path) -> None:
        self._lib = _load_libmpv()
        self._bind_symbols()

        self._handle = self._lib.mpv_create()
        if not self._handle:
            raise MpvError("mpv_create() failed.")

        self._render_ctx: Optional[int] = None
        self._get_proc_cb: Any = None
        self._update_cb: Any = None
        self._api_type_buf = ctypes.create_string_buffer(b"opengl")

        watch_later = config_dir / "watch_later"
        watch_later.mkdir(parents=True, exist_ok=True)

        # vo=libmpv renders frames strictly into Raven's QOpenGLWidget framebuffer —
        # works natively on Wayland & X11 and can NEVER spawn a separate mpv window.
        options = {
            "vo": "libmpv",
            "force-window": "no",
            "hwdec": "auto-safe",
            "gpu-hwdec-interop": "auto",
            "keep-open": "yes",
            "idle": "yes",
            "osc": "no",
            "osd-level": "0",
            "input-default-bindings": "no",
            "input-vo-keyboard": "no",
            "cursor-autohide": "no",
            "save-position-on-quit": "yes",
            "watch-later-directory": str(watch_later),
            "sub-auto": "fuzzy",
            "sub-font": "Sans",
            "sub-font-size": "44",
            "sub-color": "#F8FAFC",
            "sub-border-size": "2.2",
            "sub-border-color": "#D0060910",
            "sub-shadow-offset": "1.5",
            "tone-mapping": "bt.2446a",
            "audio-file-auto": "fuzzy",
            "volume-max": "150",
            "demuxer-max-bytes": "150MiB",
            "demuxer-max-back-bytes": "50MiB",
            "ytdl": "yes",
        }
        for key, val in options.items():
            self._lib.mpv_set_option_string(
                self._handle, key.encode("utf-8"), val.encode("utf-8")
            )

        rc = self._lib.mpv_initialize(self._handle)
        if rc < 0:
            self._lib.mpv_terminate_destroy(self._handle)
            self._handle = None
            raise MpvError(f"mpv_initialize() failed with error code {rc}.")

        self._eq_gains: List[float] = [0.0] * 10
        self._destroyed = False

    def _bind_symbols(self) -> None:
        lib = self._lib
        lib.mpv_create.restype = ctypes.c_void_p
        lib.mpv_initialize.argtypes = [ctypes.c_void_p]
        lib.mpv_initialize.restype = ctypes.c_int
        lib.mpv_terminate_destroy.argtypes = [ctypes.c_void_p]
        lib.mpv_terminate_destroy.restype = None
        lib.mpv_set_option_string.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_char_p]
        lib.mpv_set_option_string.restype = ctypes.c_int
        lib.mpv_set_property_string.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_char_p]
        lib.mpv_set_property_string.restype = ctypes.c_int
        lib.mpv_get_property_string.argtypes = [ctypes.c_void_p, ctypes.c_char_p]
        lib.mpv_get_property_string.restype = ctypes.c_void_p
        lib.mpv_free.argtypes = [ctypes.c_void_p]
        lib.mpv_free.restype = None
        lib.mpv_command.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_char_p)]
        lib.mpv_command.restype = ctypes.c_int

        # libmpv OpenGL Render API
        lib.mpv_render_context_create.argtypes = [
            ctypes.POINTER(ctypes.c_void_p),
            ctypes.c_void_p,
            ctypes.POINTER(MpvRenderParam),
        ]
        lib.mpv_render_context_create.restype = ctypes.c_int
        lib.mpv_render_context_set_update_callback.argtypes = [
            ctypes.c_void_p,
            RENDER_UPDATE_FN,
            ctypes.c_void_p,
        ]
        lib.mpv_render_context_set_update_callback.restype = None
        lib.mpv_render_context_render.argtypes = [
            ctypes.c_void_p,
            ctypes.POINTER(MpvRenderParam),
        ]
        lib.mpv_render_context_render.restype = ctypes.c_int
        lib.mpv_render_context_report_swap.argtypes = [ctypes.c_void_p]
        lib.mpv_render_context_report_swap.restype = None
        lib.mpv_render_context_free.argtypes = [ctypes.c_void_p]
        lib.mpv_render_context_free.restype = None

    @property
    def has_gl_render(self) -> bool:
        return bool(self._render_ctx) and not self._destroyed

    def init_gl_render(
        self,
        get_proc_address: Callable[[bytes], int],
        on_update: Callable[[], None],
    ) -> None:
        """Attach libmpv's OpenGL renderer to the currently active Qt OpenGL context."""
        if self._destroyed or not self._handle or self._render_ctx:
            return

        def _proc_wrapper(_ctx: Any, name: bytes) -> int:
            try:
                return int(get_proc_address(name) or 0)
            except Exception:
                return 0

        def _update_wrapper(_ctx: Any) -> None:
            try:
                on_update()
            except Exception:
                pass

        # Keep strong references on self so Python GC never collects active C callbacks
        self._get_proc_cb = GET_PROC_ADDR_FN(_proc_wrapper)
        self._update_cb = RENDER_UPDATE_FN(_update_wrapper)

        gl_init = MpvOpenGLInitParams(
            get_proc_address=self._get_proc_cb,
            get_proc_address_ctx=None,
            extra_exts=None,
        )
        params = (MpvRenderParam * 3)(
            MpvRenderParam(MPV_RENDER_PARAM_API_TYPE, ctypes.addressof(self._api_type_buf)),
            MpvRenderParam(MPV_RENDER_PARAM_OPENGL_INIT_PARAMS, ctypes.addressof(gl_init)),
            MpvRenderParam(MPV_RENDER_PARAM_INVALID, None),
        )

        ctx_ptr = ctypes.c_void_p()
        rc = self._lib.mpv_render_context_create(ctypes.byref(ctx_ptr), self._handle, params)
        if rc < 0 or not ctx_ptr.value:
            raise MpvError(f"mpv_render_context_create() failed with error code {rc}.")

        self._render_ctx = int(ctx_ptr.value)
        self._lib.mpv_render_context_set_update_callback(
            self._render_ctx, self._update_cb, None
        )

    def render_gl(self, fbo: int, width: int, height: int) -> None:
        if self._destroyed or not self._render_ctx or width <= 0 or height <= 0:
            return
        fbo_struct = MpvOpenGLFbo(fbo=int(fbo), w=int(width), h=int(height), internal_format=0)
        flip_y = ctypes.c_int(1)
        params = (MpvRenderParam * 3)(
            MpvRenderParam(MPV_RENDER_PARAM_OPENGL_FBO, ctypes.addressof(fbo_struct)),
            MpvRenderParam(MPV_RENDER_PARAM_FLIP_Y, ctypes.addressof(flip_y)),
            MpvRenderParam(MPV_RENDER_PARAM_INVALID, None),
        )
        self._lib.mpv_render_context_render(self._render_ctx, params)

    def report_swap(self) -> None:
        if not self._destroyed and self._render_ctx:
            self._lib.mpv_render_context_report_swap(self._render_ctx)

    def free_gl_render(self) -> None:
        """Must be called while the owning OpenGL context is current."""
        if self._render_ctx:
            ctx = self._render_ctx
            self._render_ctx = None
            try:
                self._lib.mpv_render_context_set_update_callback(ctx, RENDER_UPDATE_FN(0), None)
                self._lib.mpv_render_context_free(ctx)
            except Exception:
                pass

    def command(self, *args: str) -> int:
        if self._destroyed or not self._handle:
            return -1
        c_args = (ctypes.c_char_p * (len(args) + 1))()
        for idx, arg in enumerate(args):
            c_args[idx] = str(arg).encode("utf-8")
        c_args[len(args)] = None
        return int(self._lib.mpv_command(self._handle, c_args))

    def set_prop(self, name: str, value: Any) -> int:
        if self._destroyed or not self._handle:
            return -1
        if isinstance(value, bool):
            val_str = "yes" if value else "no"
        else:
            val_str = str(value)
        return int(
            self._lib.mpv_set_property_string(
                self._handle, name.encode("utf-8"), val_str.encode("utf-8")
            )
        )

    def get_prop(self, name: str, default: Optional[str] = None) -> Optional[str]:
        if self._destroyed or not self._handle:
            return default
        ptr = self._lib.mpv_get_property_string(self._handle, name.encode("utf-8"))
        if not ptr:
            return default
        try:
            raw = ctypes.cast(ptr, ctypes.c_char_p).value
            return raw.decode("utf-8", errors="replace") if raw is not None else default
        finally:
            self._lib.mpv_free(ptr)

    def get_float(self, name: str, default: float = 0.0) -> float:
        raw = self.get_prop(name)
        if raw is None:
            return default
        try:
            return float(raw)
        except ValueError:
            return default

    def get_bool(self, name: str, default: bool = False) -> bool:
        raw = self.get_prop(name)
        if raw is None:
            return default
        return raw.strip().lower() in ("yes", "true", "1")

    def get_json(self, name: str, default: Any = None) -> Any:
        raw = self.get_prop(name)
        if not raw:
            return default
        try:
            return json.loads(raw)
        except Exception:
            return default

    # High-level playback controls
    def load_file(self, path_or_url: str) -> None:
        self.command("loadfile", path_or_url, "replace")
        self.set_prop("pause", False)

    def toggle_pause(self) -> None:
        self.command("cycle", "pause")

    def set_pause(self, paused: bool) -> None:
        self.set_prop("pause", paused)

    def stop(self) -> None:
        self.command("stop")

    def seek_absolute(self, seconds: float) -> None:
        self.command("seek", f"{max(0.0, seconds):.3f}", "absolute")

    def seek_relative(self, delta: float) -> None:
        self.command("seek", f"{delta:.3f}", "relative")

    def frame_step(self) -> None:
        self.command("frame-step")

    def frame_back_step(self) -> None:
        self.command("frame-back-step")

    def set_volume(self, volume: float) -> None:
        self.set_prop("volume", f"{max(0.0, min(150.0, volume)):.1f}")

    def toggle_mute(self) -> None:
        self.command("cycle", "mute")

    def set_speed(self, speed: float) -> None:
        self.set_prop("speed", f"{max(0.25, min(4.0, speed)):.2f}")

    def set_audio_track(self, track_id: str) -> None:
        self.set_prop("aid", track_id)

    def set_sub_track(self, track_id: str) -> None:
        self.set_prop("sid", track_id)

    def add_subtitle(self, sub_path: str) -> None:
        self.command("sub-add", sub_path, "select")

    def set_sub_delay(self, seconds: float) -> None:
        self.set_prop("sub-delay", f"{seconds:.2f}")

    def set_aspect(self, ratio: str) -> None:
        self.set_prop("video-aspect-override", "-1" if ratio == "auto" else ratio)

    def set_hwdec(self, enabled: bool) -> None:
        self.set_prop("hwdec", "auto-safe" if enabled else "no")

    def set_deinterlace(self, enabled: bool) -> None:
        self.set_prop("deinterlace", "yes" if enabled else "no")

    def set_video_eq(
        self,
        brightness: int = 0,
        contrast: int = 0,
        saturation: int = 0,
        gamma: int = 0,
    ) -> None:
        self.set_prop("brightness", str(max(-100, min(100, brightness))))
        self.set_prop("contrast", str(max(-100, min(100, contrast))))
        self.set_prop("saturation", str(max(-100, min(100, saturation))))
        self.set_prop("gamma", str(max(-100, min(100, gamma))))

    def set_ab_loop(self, a: Optional[float], b: Optional[float]) -> None:
        self.set_prop("ab-loop-a", "no" if a is None else f"{a:.3f}")
        self.set_prop("ab-loop-b", "no" if b is None else f"{b:.3f}")

    def set_equalizer(self, gains_db: List[float]) -> None:
        """Apply a 10-band graphic equalizer (-12 dB to +12 dB) via FFmpeg superequalizer."""
        self._eq_gains = [max(-12.0, min(12.0, float(g))) for g in gains_db[:10]]
        while len(self._eq_gains) < 10:
            self._eq_gains.append(0.0)

        if all(abs(g) < 0.15 for g in self._eq_gains):
            self.set_prop("af", "")
            return

        def db_to_lin(db: float) -> float:
            return max(0.15, min(3.8, 10.0 ** (db / 20.0)))

        g = [db_to_lin(v) for v in self._eq_gains]
        mapped = [
            g[0], g[0], g[1], g[1], g[2], g[2], g[3], g[3],
            g[4], g[4], g[5], g[6], g[7], g[7], g[8], g[8], g[9], g[9],
        ]
        params = ":".join(f"{idx + 1}b={val:.3f}" for idx, val in enumerate(mapped))
        self.set_prop("af", f"lavfi=[superequalizer={params}]")

    def take_screenshot(self, output_path: Path) -> bool:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        rc = self.command("screenshot-to-file", str(output_path), "subtitles")
        return rc == 0 and output_path.is_file()

    def get_state(self) -> Dict[str, Any]:
        tracks = self.get_json("track-list", []) or []
        chapters = self.get_json("chapter-list", []) or []
        has_video = any(
            isinstance(t, dict)
            and t.get("type") == "video"
            and not t.get("albumart", False)
            for t in tracks
        )
        path = self.get_prop("path", "") or ""
        return {
            "idle": self.get_bool("idle-active", True),
            "path": path,
            "title": self.get_prop("media-title", "") or (os.path.basename(path) if path else ""),
            "time_pos": self.get_float("time-pos", 0.0),
            "duration": self.get_float("duration", 0.0),
            "paused": self.get_bool("pause", True),
            "eof": self.get_bool("eof-reached", False),
            "volume": self.get_float("volume", 100.0),
            "mute": self.get_bool("mute", False),
            "speed": self.get_float("speed", 1.0),
            "sub_delay": self.get_float("sub-delay", 0.0),
            "video_codec": (self.get_prop("video-codec", "") or "").split(" ")[0].upper(),
            "audio_codec": (self.get_prop("audio-codec-name", "") or "").upper(),
            "width": int(self.get_float("width", 0.0)),
            "height": int(self.get_float("height", 0.0)),
            "fps": self.get_float("estimated-vf-fps", 0.0),
            "hwdec_current": self.get_prop("hwdec-current", "") or "",
            "tracks": tracks,
            "chapters": chapters,
            "has_video": has_video,
        }

    def destroy(self) -> None:
        if not self._destroyed and self._handle:
            self._destroyed = True
            self.free_gl_render()
            try:
                self._lib.mpv_terminate_destroy(self._handle)
            finally:
                self._handle = None
