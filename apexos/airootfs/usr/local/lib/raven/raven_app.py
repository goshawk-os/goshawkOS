#!/usr/bin/env python3
"""
Raven Media Player — Sleek Obsidian-Glass Universal Media Player for Goshawk OS
Powered by libmpv / FFmpeg + PyQt6
"""

from __future__ import annotations

import datetime
import math
import os
import random
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

from PyQt6.QtCore import QEvent, QPoint, QRect, QSize, Qt, QTimer, QUrl, pyqtSignal
from PyQt6.QtGui import (
    QAction,
    QColor,
    QDragEnterEvent,
    QDropEvent,
    QFont,
    QIcon,
    QKeyEvent,
    QLinearGradient,
    QOpenGLContext,
    QPainter,
    QPen,
    QWheelEvent,
)
from PyQt6.QtOpenGLWidgets import QOpenGLWidget
from PyQt6.QtWidgets import (
    QApplication,
    QCheckBox,
    QComboBox,
    QFileDialog,
    QFrame,
    QHBoxLayout,
    QInputDialog,
    QLabel,
    QListWidget,
    QListWidgetItem,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QScrollArea,
    QSizePolicy,
    QSlider,
    QStackedLayout,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

from mpv_engine import MpvEngine, MpvError

APP_VERSION = "1.0.0"

MEDIA_EXTENSIONS = {
    ".mkv", ".mp4", ".m4v", ".webm", ".avi", ".mov", ".wmv", ".flv", ".ts",
    ".m2ts", ".mts", ".vob", ".mpg", ".mpeg", ".ogv", ".3gp", ".3g2", ".mxf",
    ".divx", ".f4v", ".rmvb", ".asf",
    ".flac", ".mp3", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".wav", ".aiff",
    ".aif", ".alac", ".ape", ".wv", ".wma", ".ac3", ".dts", ".mka",
}
SUBTITLE_EXTENSIONS = {".srt", ".ass", ".ssa", ".vtt", ".sub", ".idx", ".sup"}
PLAYLIST_EXTENSIONS = {".m3u", ".m3u8", ".pls"}

EQ_FREQS = ["62", "125", "250", "500", "1K", "2K", "4K", "8K", "12K", "16K"]
EQ_PRESETS: Dict[str, List[int]] = {
    "Flat": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    "Cinema": [4, 3, 1, 0, 1, 2, 3, 2, 3, 2],
    "Bass Boost": [7, 6, 4, 2, 0, 0, 0, 1, 1, 0],
    "Vocal Clarity": [-2, -1, 1, 3, 5, 5, 3, 1, 0, -1],
    "Late Night": [-3, -1, 2, 3, 3, 2, 1, 0, -2, -3],
    "Electronic": [5, 4, 1, -1, 0, 2, 4, 5, 4, 3],
    "Studio": [1, 1, 0, 0, 1, 1, 2, 2, 2, 1],
}

SPEED_STEPS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0, 4.0]


def format_time(seconds: float) -> str:
    if seconds < 0 or math.isnan(seconds) or math.isinf(seconds):
        return "0:00"
    total = int(seconds)
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"


def resolve_raven_icon() -> QIcon:
    themed = QIcon.fromTheme("raven")
    if not themed.isNull():
        return themed
    for candidate in (
        "/usr/share/icons/Goshawk/scalable/apps/raven.svg",
        "/usr/share/icons/hicolor/scalable/apps/raven.svg",
        "/usr/share/pixmaps/raven.svg",
    ):
        if os.path.isfile(candidate):
            return QIcon(candidate)
    return QIcon.fromTheme("multimedia-video-player")


class SeekSlider(QSlider):
    """Click-anywhere seek bar with chapter tick marks."""

    def __init__(self, parent: Optional[QWidget] = None) -> None:
        super().__init__(Qt.Orientation.Horizontal, parent)
        self.setRange(0, 10000)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self._chapters: List[float] = []
        self._duration: float = 0.0

    def set_chapters(self, chapters: List[Dict[str, Any]], duration: float) -> None:
        self._duration = max(0.0, duration)
        self._chapters = []
        if self._duration > 0:
            for ch in chapters:
                t = ch.get("time")
                if isinstance(t, (int, float)) and 0 < t < self._duration:
                    self._chapters.append(float(t))
        self.update()

    def mousePressEvent(self, event: Any) -> None:  # noqa: N802
        if event.button() == Qt.MouseButton.LeftButton and self.width() > 0:
            ratio = max(0.0, min(1.0, event.position().x() / float(self.width())))
            val = int(round(self.minimum() + ratio * (self.maximum() - self.minimum())))
            self.setValue(val)
            self.sliderMoved.emit(val)
            event.accept()
            return
        super().mousePressEvent(event)

    def paintEvent(self, event: Any) -> None:  # noqa: N802
        super().paintEvent(event)
        if not self._chapters or self._duration <= 0 or self.width() <= 0:
            return
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        pen = QPen(QColor(248, 250, 252, 165))
        pen.setWidthF(1.5)
        painter.setPen(pen)
        cy = self.height() // 2
        for t in self._chapters:
            x = int((t / self._duration) * self.width())
            painter.drawLine(x, cy - 4, x, cy + 4)
        painter.end()


class MpvGlWidget(QOpenGLWidget):
    """Native OpenGL video surface driven directly by libmpv's render API (Wayland + X11)."""

    frame_ready = pyqtSignal()

    def __init__(self, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self._engine: Optional[MpvEngine] = None
        self._gl_error: Optional[str] = None
        self.setMouseTracking(True)
        self.setUpdateBehavior(QOpenGLWidget.UpdateBehavior.PartialUpdate)
        self.frame_ready.connect(self.update, Qt.ConnectionType.QueuedConnection)
        self.frameSwapped.connect(self._on_frame_swapped)

    def set_engine(self, engine: Optional[MpvEngine]) -> None:
        self._engine = engine
        if engine and self.isValid() and not engine.has_gl_render:
            self.makeCurrent()
            self._attach_render_context()
            self.doneCurrent()

    def _attach_render_context(self) -> None:
        if not self._engine or self._engine.has_gl_render:
            return
        ctx = QOpenGLContext.currentContext()
        if not ctx:
            return

        def _get_proc(name: bytes) -> int:
            cur = QOpenGLContext.currentContext()
            if not cur:
                return 0
            ptr = cur.getProcAddress(name)
            return int(ptr) if ptr else 0

        try:
            self._engine.init_gl_render(_get_proc, self.frame_ready.emit)
            ctx.aboutToBeDestroyed.connect(self.cleanup_gl)
            self.update()
        except Exception as exc:
            self._gl_error = str(exc)

    def initializeGL(self) -> None:  # noqa: N802
        self._attach_render_context()

    def paintGL(self) -> None:  # noqa: N802
        if not self._engine or not self._engine.has_gl_render:
            return
        dpr = self.devicePixelRatioF()
        w = max(1, int(round(self.width() * dpr)))
        h = max(1, int(round(self.height() * dpr)))
        self._engine.render_gl(self.defaultFramebufferObject(), w, h)

    def _on_frame_swapped(self) -> None:
        if self._engine and self._engine.has_gl_render:
            self._engine.report_swap()

    def cleanup_gl(self) -> None:
        if self._engine and self._engine.has_gl_render:
            try:
                self.makeCurrent()
                self._engine.free_gl_render()
                self.doneCurrent()
            except Exception:
                pass


class AudioVisualizerWidget(QWidget):
    """Sleek obsidian studio audio backdrop rendered when playing audio-only media."""

    def __init__(self, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self._title = "Audio Playback"
        self._meta = ""
        self._playing = False
        self._phase = 0.0
        self._timer = QTimer(self)
        self._timer.setInterval(45)
        self._timer.timeout.connect(self._tick)

    def set_track_info(self, title: str, meta: str, playing: bool) -> None:
        self._title = title or "Audio Track"
        self._meta = meta
        self._playing = playing
        if playing and self.isVisible():
            if not self._timer.isActive():
                self._timer.start()
        else:
            self._timer.stop()
        self.update()

    def _tick(self) -> None:
        self._phase += 0.16
        self.update()

    def showEvent(self, event: Any) -> None:  # noqa: N802
        super().showEvent(event)
        if self._playing and not self._timer.isActive():
            self._timer.start()

    def hideEvent(self, event: Any) -> None:  # noqa: N802
        super().hideEvent(event)
        self._timer.stop()

    def paintEvent(self, _event: Any) -> None:  # noqa: N802
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        w, h = self.width(), self.height()

        bg = QLinearGradient(0, 0, w, h)
        bg.setColorAt(0.0, QColor("#060911"))
        bg.setColorAt(0.5, QColor("#0B1120"))
        bg.setColorAt(1.0, QColor("#070A12"))
        painter.fillRect(0, 0, w, h, bg)

        # Animated studio spectrum bars
        bars = 40
        total_w = min(w - 120, 620)
        start_x = (w - total_w) / 2.0
        step = total_w / float(bars)
        bar_w = max(4.0, step * 0.56)
        base_y = h * 0.54
        max_h = min(130.0, h * 0.28)

        bar_grad = QLinearGradient(start_x, base_y - max_h, start_x + total_w, base_y)
        bar_grad.setColorAt(0.0, QColor("#38BDF8"))
        bar_grad.setColorAt(0.55, QColor("#6366F1"))
        bar_grad.setColorAt(1.0, QColor("#22D3EE"))

        painter.setPen(Qt.PenStyle.NoPen)
        painter.setBrush(bar_grad)
        for i in range(bars):
            norm = abs((i - bars / 2.0) / (bars / 2.0))
            envelope = max(0.18, 1.0 - norm * 0.82)
            if self._playing:
                wave = (
                    0.5
                    + 0.32 * math.sin(self._phase + i * 0.42)
                    + 0.18 * math.cos(self._phase * 1.45 - i * 0.27)
                )
            else:
                wave = 0.22
            bh = max(8.0, max_h * envelope * wave)
            x = start_x + i * step
            painter.drawRoundedRect(
                QRect(int(x), int(base_y - bh / 2), int(bar_w), int(bh)), 3, 3
            )

        # Track title & codec
        painter.setPen(QColor("#F8FAFC"))
        title_font = QFont("Sans", 18, QFont.Weight.DemiBold)
        painter.setFont(title_font)
        painter.drawText(
            QRect(48, int(base_y + max_h * 0.55), w - 96, 36),
            Qt.AlignmentFlag.AlignCenter,
            self._title,
        )
        if self._meta:
            painter.setPen(QColor("#94A3B8"))
            meta_font = QFont("Sans", 10)
            painter.setFont(meta_font)
            painter.drawText(
                QRect(48, int(base_y + max_h * 0.55 + 36), w - 96, 24),
                Qt.AlignmentFlag.AlignCenter,
                self._meta,
            )
        painter.end()


RAVEN_STYLESHEET = """
QMainWindow, QWidget {
  background-color: #070A11;
  color: #E2E8F0;
  font-family: "Plus Jakarta Sans", "Noto Sans", "DejaVu Sans", sans-serif;
  font-size: 13px;
}
#TopBar {
  background-color: rgba(11, 16, 28, 242);
  border-bottom: 1px solid rgba(148, 163, 184, 34);
}
#TransportBar {
  background-color: rgba(11, 16, 28, 245);
  border-top: 1px solid rgba(148, 163, 184, 38);
}
#SideDrawer {
  background-color: #0B101C;
  border-left: 1px solid rgba(148, 163, 184, 38);
}
QPushButton {
  background-color: rgba(255, 255, 255, 13);
  color: #E2E8F0;
  border: 1px solid rgba(255, 255, 255, 22);
  border-radius: 8px;
  padding: 6px 12px;
  font-weight: 600;
}
QPushButton:hover {
  background-color: rgba(56, 189, 248, 36);
  border-color: rgba(56, 189, 248, 120);
  color: #FFFFFF;
}
QPushButton:pressed {
  background-color: rgba(56, 189, 248, 60);
}
QPushButton:checked {
  background-color: rgba(56, 189, 248, 52);
  border-color: #38BDF8;
  color: #FFFFFF;
}
QPushButton#PrimaryBtn {
  background-color: #0EA5E9;
  border: none;
  color: #040812;
  font-weight: 700;
  padding: 8px 18px;
  border-radius: 9px;
}
QPushButton#PrimaryBtn:hover {
  background-color: #38BDF8;
}
QPushButton#PlayBtn {
  background-color: #38BDF8;
  border: none;
  color: #050914;
  font-weight: 800;
  font-size: 15px;
  min-width: 40px;
  max-width: 40px;
  min-height: 40px;
  max-height: 40px;
  border-radius: 20px;
  padding: 0;
}
QPushButton#PlayBtn:hover {
  background-color: #7DD3FC;
}
QPushButton#IconBtn {
  background-color: transparent;
  border: 1px solid transparent;
  padding: 6px 9px;
  border-radius: 7px;
  color: #CBD5E1;
}
QPushButton#IconBtn:hover {
  background-color: rgba(255, 255, 255, 18);
  color: #FFFFFF;
}
QPushButton#IconBtn:checked {
  background-color: rgba(56, 189, 248, 42);
  border-color: rgba(56, 189, 248, 140);
  color: #E0F2FE;
}
QSlider::groove:horizontal {
  height: 5px;
  background: rgba(148, 163, 184, 52);
  border-radius: 2px;
}
QSlider::sub-page:horizontal {
  background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 #0EA5E9, stop:1 #818CF8);
  border-radius: 2px;
}
QSlider::handle:horizontal {
  width: 13px;
  height: 13px;
  margin: -4px 0;
  border-radius: 6px;
  background: #F8FAFC;
  border: 2px solid #38BDF8;
}
QSlider::groove:vertical {
  width: 5px;
  background: rgba(148, 163, 184, 52);
  border-radius: 2px;
}
QSlider::add-page:vertical {
  background: #38BDF8;
  border-radius: 2px;
}
QSlider::handle:vertical {
  width: 12px;
  height: 12px;
  margin: 0 -4px;
  border-radius: 6px;
  background: #F8FAFC;
  border: 2px solid #38BDF8;
}
QComboBox {
  background-color: #111827;
  border: 1px solid rgba(148, 163, 184, 56);
  border-radius: 7px;
  padding: 5px 10px;
  color: #F8FAFC;
}
QComboBox QAbstractItemView {
  background-color: #0F172A;
  color: #F8FAFC;
  selection-background-color: #0EA5E9;
  selection-color: #050914;
}
QListWidget {
  background-color: #080C15;
  border: 1px solid rgba(148, 163, 184, 34);
  border-radius: 10px;
  padding: 4px;
  outline: none;
}
QListWidget::item {
  padding: 8px 10px;
  border-radius: 6px;
  color: #CBD5E1;
}
QListWidget::item:selected {
  background-color: rgba(56, 189, 248, 42);
  color: #FFFFFF;
}
QListWidget::item:hover {
  background-color: rgba(255, 255, 255, 14);
}
QTabWidget::pane {
  border: none;
  background: transparent;
}
QTabBar::tab {
  background: rgba(255, 255, 255, 10);
  color: #94A3B8;
  padding: 7px 12px;
  border-radius: 7px;
  margin-right: 4px;
  font-weight: 600;
}
QTabBar::tab:selected {
  background: rgba(56, 189, 248, 42);
  color: #FFFFFF;
}
"""


class RavenWindow(QMainWindow):
    def __init__(self, initial_files: List[str]) -> None:
        super().__init__()
        self.setWindowTitle("Raven Media Player")
        self.setWindowIcon(resolve_raven_icon())
        self.resize(1240, 760)
        self.setMinimumSize(680, 420)
        self.setAcceptDrops(True)
        self.setMouseTracking(True)

        self._config_dir = Path.home() / ".local" / "share" / "raven"
        self._config_dir.mkdir(parents=True, exist_ok=True)

        self._playlist: List[str] = []
        self._current_index: int = -1
        self._shuffle = False
        self._repeat_mode = 0  # 0=Off, 1=All, 2=One
        self._ab_a: Optional[float] = None
        self._ab_b: Optional[float] = None
        self._seeking = False
        self._duration = 0.0
        self._last_eof = False
        self._last_track_sig = ""
        self._mini_mode = False
        self._saved_geometry: Optional[bytes] = None
        self._engine: Optional[MpvEngine] = None

        self._build_ui()

        # Initialize vo=libmpv engine and bind it to the embedded QOpenGLWidget
        self._init_engine()

        self._poll_timer = QTimer(self)
        self._poll_timer.setInterval(200)
        self._poll_timer.timeout.connect(self._poll_state)
        self._poll_timer.start()

        self._osd_hide_timer = QTimer(self)
        self._osd_hide_timer.setSingleShot(True)
        self._osd_hide_timer.setInterval(3000)
        self._osd_hide_timer.timeout.connect(self._auto_hide_chrome)

        self._toast_timer = QTimer(self)
        self._toast_timer.setSingleShot(True)
        self._toast_timer.setInterval(2200)
        self._toast_timer.timeout.connect(lambda: self.osd_toast.hide())

        if initial_files:
            # Show the embedded OpenGL video surface immediately so initializeGL fires on window show
            self.stage_stack.setCurrentIndex(1)
            QTimer.singleShot(60, lambda: self.open_paths(initial_files, auto_play=True))

    # ------------------------------------------------------------------ UI Build
    def _build_ui(self) -> None:
        root = QWidget(self)
        self.setCentralWidget(root)
        outer = QVBoxLayout(root)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        # Top Bar
        self.top_bar = QFrame()
        self.top_bar.setObjectName("TopBar")
        self.top_bar.setFixedHeight(48)
        top_layout = QHBoxLayout(self.top_bar)
        top_layout.setContentsMargins(14, 0, 14, 0)
        top_layout.setSpacing(10)

        brand_lbl = QLabel("Raven")
        brand_lbl.setStyleSheet("font-size: 15px; font-weight: 800; color: #38BDF8; letter-spacing: 0.4px;")
        top_layout.addWidget(brand_lbl)

        self.title_label = QLabel("No media loaded")
        self.title_label.setStyleSheet("font-size: 13px; font-weight: 600; color: #F1F5F9;")
        self.title_label.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Preferred)
        top_layout.addWidget(self.title_label)

        self.codec_label = QLabel("")
        self.codec_label.setStyleSheet("font-size: 11.5px; color: #94A3B8; font-family: monospace;")
        top_layout.addWidget(self.codec_label)

        open_btn = QPushButton("Open File")
        open_btn.setObjectName("IconBtn")
        open_btn.clicked.connect(self.open_file_dialog)
        top_layout.addWidget(open_btn)

        url_btn = QPushButton("Stream URL")
        url_btn.setObjectName("IconBtn")
        url_btn.clicked.connect(self.open_url_dialog)
        top_layout.addWidget(url_btn)

        self.pin_btn = QPushButton("Pin")
        self.pin_btn.setObjectName("IconBtn")
        self.pin_btn.setCheckable(True)
        self.pin_btn.setToolTip("Always on Top (T)")
        self.pin_btn.toggled.connect(self._toggle_always_on_top)
        top_layout.addWidget(self.pin_btn)

        self.mini_btn = QPushButton("Mini")
        self.mini_btn.setObjectName("IconBtn")
        self.mini_btn.setCheckable(True)
        self.mini_btn.setToolTip("Compact Floating Player")
        self.mini_btn.toggled.connect(self._toggle_mini_mode)
        top_layout.addWidget(self.mini_btn)

        self.drawer_btn = QPushButton("Studio & Queue")
        self.drawer_btn.setObjectName("IconBtn")
        self.drawer_btn.setCheckable(True)
        self.drawer_btn.setToolTip("Playlist, Tracks & 10-Band EQ (P / E)")
        self.drawer_btn.toggled.connect(self._toggle_drawer)
        top_layout.addWidget(self.drawer_btn)

        outer.addWidget(self.top_bar)

        # Middle area: Stage + Collapsible Side Drawer
        middle = QHBoxLayout()
        middle.setContentsMargins(0, 0, 0, 0)
        middle.setSpacing(0)

        stage_wrap = QWidget()
        stage_wrap.setMouseTracking(True)
        self.stage_stack = QStackedLayout(stage_wrap)
        self.stage_stack.setStackingMode(QStackedLayout.StackingMode.StackOne)

        # Page 0: Empty Obsidian Dropzone
        self.dropzone = self._build_dropzone()
        self.stage_stack.addWidget(self.dropzone)

        # Page 1: Embedded libmpv OpenGL Video Surface (native Wayland & X11)
        self.video_surface = MpvGlWidget()
        self.video_surface.installEventFilter(self)
        self.stage_stack.addWidget(self.video_surface)

        # Page 2: Audio Studio Visualizer
        self.audio_view = AudioVisualizerWidget()
        self.stage_stack.addWidget(self.audio_view)

        self.stage_stack.setCurrentIndex(0)

        # Subtle floating OSD toast overlaid at top-left of main window
        self.osd_toast = QLabel("", self)
        self.osd_toast.setStyleSheet(
            "background-color: rgba(11, 16, 28, 228);"
            "color: #F8FAFC;"
            "border: 1px solid rgba(56, 189, 248, 120);"
            "border-radius: 8px;"
            "padding: 6px 12px;"
            "font-size: 12.5px;"
            "font-weight: 600;"
        )
        self.osd_toast.hide()

        middle.addWidget(stage_wrap, 1)

        # Side Drawer (Queue + Tracks/EQ/Video)
        self.drawer = self._build_drawer()
        self.drawer.setVisible(False)
        middle.addWidget(self.drawer)

        outer.addLayout(middle, 1)

        # Bottom Transport Bar
        self.transport_bar = QFrame()
        self.transport_bar.setObjectName("TransportBar")
        t_outer = QVBoxLayout(self.transport_bar)
        t_outer.setContentsMargins(16, 8, 16, 10)
        t_outer.setSpacing(6)

        # Scrub row
        scrub_row = QHBoxLayout()
        scrub_row.setSpacing(10)
        self.time_cur = QLabel("0:00")
        self.time_cur.setStyleSheet("font-family: monospace; font-size: 12px; color: #CBD5E1;")
        self.time_cur.setFixedWidth(56)
        scrub_row.addWidget(self.time_cur)

        self.seek_slider = SeekSlider()
        self.seek_slider.sliderPressed.connect(self._on_seek_start)
        self.seek_slider.sliderReleased.connect(self._on_seek_end)
        self.seek_slider.sliderMoved.connect(self._on_seek_move)
        scrub_row.addWidget(self.seek_slider, 1)

        self.time_tot = QLabel("0:00")
        self.time_tot.setStyleSheet("font-family: monospace; font-size: 12px; color: #94A3B8;")
        self.time_tot.setFixedWidth(56)
        self.time_tot.setAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)
        scrub_row.addWidget(self.time_tot)
        t_outer.addLayout(scrub_row)

        # Controls row
        ctrl_row = QHBoxLayout()
        ctrl_row.setSpacing(8)

        prev_btn = QPushButton("⏮")
        prev_btn.setObjectName("IconBtn")
        prev_btn.setToolTip("Previous in Queue (PgUp)")
        prev_btn.clicked.connect(self.play_previous)
        ctrl_row.addWidget(prev_btn)

        back_btn = QPushButton("-10s")
        back_btn.setObjectName("IconBtn")
        back_btn.clicked.connect(lambda: self._seek_rel(-10))
        ctrl_row.addWidget(back_btn)

        self.play_btn = QPushButton("▶")
        self.play_btn.setObjectName("PlayBtn")
        self.play_btn.setToolTip("Play / Pause (Space)")
        self.play_btn.clicked.connect(self._toggle_play)
        ctrl_row.addWidget(self.play_btn)

        fwd_btn = QPushButton("+10s")
        fwd_btn.setObjectName("IconBtn")
        fwd_btn.clicked.connect(lambda: self._seek_rel(10))
        ctrl_row.addWidget(fwd_btn)

        next_btn = QPushButton("⏭")
        next_btn.setObjectName("IconBtn")
        next_btn.setToolTip("Next in Queue (PgDown)")
        next_btn.clicked.connect(self.play_next)
        ctrl_row.addWidget(next_btn)

        ctrl_row.addSpacing(8)

        self.mute_btn = QPushButton("🔊")
        self.mute_btn.setObjectName("IconBtn")
        self.mute_btn.setToolTip("Mute (M)")
        self.mute_btn.clicked.connect(self._toggle_mute)
        ctrl_row.addWidget(self.mute_btn)

        self.vol_slider = QSlider(Qt.Orientation.Horizontal)
        self.vol_slider.setRange(0, 150)
        self.vol_slider.setValue(100)
        self.vol_slider.setFixedWidth(104)
        self.vol_slider.valueChanged.connect(self._on_volume_changed)
        ctrl_row.addWidget(self.vol_slider)

        self.vol_lbl = QLabel("100%")
        self.vol_lbl.setStyleSheet("font-family: monospace; font-size: 11.5px; color: #94A3B8;")
        self.vol_lbl.setFixedWidth(40)
        ctrl_row.addWidget(self.vol_lbl)

        ctrl_row.addStretch(1)

        self.ab_btn = QPushButton("A-B")
        self.ab_btn.setObjectName("IconBtn")
        self.ab_btn.setToolTip("Set A-B Loop (L)")
        self.ab_btn.clicked.connect(self._cycle_ab_loop)
        ctrl_row.addWidget(self.ab_btn)

        self.speed_btn = QPushButton("1.0×")
        self.speed_btn.setObjectName("IconBtn")
        self.speed_btn.setToolTip("Cycle Playback Speed ([ / ])")
        self.speed_btn.clicked.connect(self._cycle_speed)
        ctrl_row.addWidget(self.speed_btn)

        shot_btn = QPushButton("Snap")
        shot_btn.setObjectName("IconBtn")
        shot_btn.setToolTip("Save Screenshot to ~/Pictures/Raven (S)")
        shot_btn.clicked.connect(self._take_screenshot)
        ctrl_row.addWidget(shot_btn)

        self.fs_btn = QPushButton("⛶")
        self.fs_btn.setObjectName("IconBtn")
        self.fs_btn.setToolTip("Fullscreen (F)")
        self.fs_btn.clicked.connect(self._toggle_fullscreen)
        ctrl_row.addWidget(self.fs_btn)

        t_outer.addLayout(ctrl_row)
        outer.addWidget(self.transport_bar)

    def _build_dropzone(self) -> QWidget:
        w = QWidget()
        layout = QVBoxLayout(w)
        layout.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.setSpacing(14)

        icon_lbl = QLabel()
        icon_lbl.setPixmap(resolve_raven_icon().pixmap(QSize(78, 78)))
        icon_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(icon_lbl)

        heading = QLabel("Raven Media Player")
        heading.setStyleSheet("font-size: 24px; font-weight: 800; color: #F8FAFC;")
        heading.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(heading)

        sub = QLabel(
            "Drop any video, audio file, folder, or subtitle here.\n"
            "MKV · MP4 · WebM · AVI · MOV · HEVC · AV1 · FLAC · MP3 · Opus · HLS/RTSP Streams"
        )
        sub.setStyleSheet("font-size: 13px; color: #94A3B8; line-height: 1.5;")
        sub.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(sub)

        btn_row = QHBoxLayout()
        btn_row.setSpacing(10)
        btn_row.setAlignment(Qt.AlignmentFlag.AlignCenter)

        open_file = QPushButton("Open Video or Audio")
        open_file.setObjectName("PrimaryBtn")
        open_file.clicked.connect(self.open_file_dialog)
        btn_row.addWidget(open_file)

        open_dir = QPushButton("Open Folder")
        open_dir.clicked.connect(self.open_folder_dialog)
        btn_row.addWidget(open_dir)

        open_url = QPushButton("Open Network Stream")
        open_url.clicked.connect(self.open_url_dialog)
        btn_row.addWidget(open_url)

        layout.addLayout(btn_row)
        return w

    def _build_drawer(self) -> QFrame:
        drawer = QFrame()
        drawer.setObjectName("SideDrawer")
        drawer.setFixedWidth(340)
        d_layout = QVBoxLayout(drawer)
        d_layout.setContentsMargins(12, 12, 12, 12)
        d_layout.setSpacing(10)

        self.drawer_tabs = QTabWidget()

        # Tab 1: Playlist Queue
        q_tab = QWidget()
        q_layout = QVBoxLayout(q_tab)
        q_layout.setContentsMargins(0, 8, 0, 0)
        q_layout.setSpacing(8)

        q_top = QHBoxLayout()
        add_btn = QPushButton("+ Add")
        add_btn.clicked.connect(self.open_file_dialog)
        q_top.addWidget(add_btn)

        self.shuffle_btn = QPushButton("Shuffle")
        self.shuffle_btn.setCheckable(True)
        self.shuffle_btn.toggled.connect(self._toggle_shuffle)
        q_top.addWidget(self.shuffle_btn)

        self.repeat_btn = QPushButton("Repeat: Off")
        self.repeat_btn.clicked.connect(self._cycle_repeat)
        q_top.addWidget(self.repeat_btn)

        clr_btn = QPushButton("Clear")
        clr_btn.clicked.connect(self._clear_playlist)
        q_top.addWidget(clr_btn)
        q_layout.addLayout(q_top)

        self.playlist_widget = QListWidget()
        self.playlist_widget.itemDoubleClicked.connect(self._on_playlist_double_click)
        q_layout.addWidget(self.playlist_widget, 1)
        self.drawer_tabs.addTab(q_tab, "Queue")

        # Tab 2: Audio & Subtitles + 10-Band EQ
        a_scroll = QScrollArea()
        a_scroll.setWidgetResizable(True)
        a_scroll.setFrameShape(QFrame.Shape.NoFrame)
        a_tab = QWidget()
        a_layout = QVBoxLayout(a_tab)
        a_layout.setContentsMargins(0, 8, 4, 8)
        a_layout.setSpacing(10)

        a_layout.addWidget(self._section_label("Audio Track"))
        self.audio_combo = QComboBox()
        self.audio_combo.currentIndexChanged.connect(self._on_audio_track_changed)
        a_layout.addWidget(self.audio_combo)

        a_layout.addWidget(self._section_label("Subtitle Track"))
        self.sub_combo = QComboBox()
        self.sub_combo.currentIndexChanged.connect(self._on_sub_track_changed)
        a_layout.addWidget(self.sub_combo)

        sub_row = QHBoxLayout()
        load_sub_btn = QPushButton("Load .srt / .ass")
        load_sub_btn.clicked.connect(self._load_subtitle_dialog)
        sub_row.addWidget(load_sub_btn)

        sub_minus = QPushButton("-0.1s")
        sub_minus.clicked.connect(lambda: self._nudge_sub_delay(-0.1))
        sub_row.addWidget(sub_minus)

        self.sub_delay_lbl = QLabel("0.0s")
        self.sub_delay_lbl.setStyleSheet("font-family: monospace; color: #94A3B8;")
        self.sub_delay_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        sub_row.addWidget(self.sub_delay_lbl)

        sub_plus = QPushButton("+0.1s")
        sub_plus.clicked.connect(lambda: self._nudge_sub_delay(0.1))
        sub_row.addWidget(sub_plus)
        a_layout.addLayout(sub_row)

        a_layout.addSpacing(6)
        eq_head = QHBoxLayout()
        eq_head.addWidget(self._section_label("10-Band Equalizer"))
        self.eq_preset_combo = QComboBox()
        self.eq_preset_combo.addItems(list(EQ_PRESETS.keys()))
        self.eq_preset_combo.currentTextChanged.connect(self._apply_eq_preset)
        eq_head.addWidget(self.eq_preset_combo)
        a_layout.addLayout(eq_head)

        eq_box = QHBoxLayout()
        eq_box.setSpacing(4)
        self.eq_sliders: List[QSlider] = []
        for freq in EQ_FREQS:
            col = QVBoxLayout()
            col.setAlignment(Qt.AlignmentFlag.AlignHCenter)
            s = QSlider(Qt.Orientation.Vertical)
            s.setRange(-12, 12)
            s.setValue(0)
            s.setFixedHeight(110)
            s.valueChanged.connect(self._on_eq_changed)
            col.addWidget(s, 0, Qt.AlignmentFlag.AlignHCenter)
            fl = QLabel(freq)
            fl.setStyleSheet("font-size: 10px; color: #94A3B8; font-family: monospace;")
            fl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            col.addWidget(fl)
            eq_box.addLayout(col)
            self.eq_sliders.append(s)
        a_layout.addLayout(eq_box)
        a_layout.addStretch(1)
        a_scroll.setWidget(a_tab)
        self.drawer_tabs.addTab(a_scroll, "Audio & EQ")

        # Tab 3: Video & Hardware
        v_tab = QWidget()
        v_layout = QVBoxLayout(v_tab)
        v_layout.setContentsMargins(0, 8, 0, 0)
        v_layout.setSpacing(10)

        v_layout.addWidget(self._section_label("Aspect Ratio"))
        self.aspect_combo = QComboBox()
        self.aspect_combo.addItems(["Auto", "16:9", "21:9", "4:3", "16:10", "1:1"])
        self.aspect_combo.currentTextChanged.connect(self._on_aspect_changed)
        v_layout.addWidget(self.aspect_combo)

        self.hwdec_chk = QCheckBox("GPU Hardware Decoding (VAAPI / NVDEC)")
        self.hwdec_chk.setChecked(True)
        self.hwdec_chk.toggled.connect(lambda on: self._engine and self._engine.set_hwdec(on))
        v_layout.addWidget(self.hwdec_chk)

        self.deint_chk = QCheckBox("Deinterlace Broadcast Video")
        self.deint_chk.setChecked(False)
        self.deint_chk.toggled.connect(lambda on: self._engine and self._engine.set_deinterlace(on))
        v_layout.addWidget(self.deint_chk)

        v_layout.addSpacing(4)
        v_layout.addWidget(self._section_label("Picture Adjustments"))
        self.vid_sliders: Dict[str, QSlider] = {}
        for key, label in (
            ("brightness", "Brightness"),
            ("contrast", "Contrast"),
            ("saturation", "Saturation"),
            ("gamma", "Gamma"),
        ):
            row = QHBoxLayout()
            lbl = QLabel(label)
            lbl.setFixedWidth(78)
            lbl.setStyleSheet("color: #CBD5E1; font-size: 12px;")
            row.addWidget(lbl)
            sl = QSlider(Qt.Orientation.Horizontal)
            sl.setRange(-50, 50)
            sl.setValue(0)
            sl.valueChanged.connect(self._on_video_eq_changed)
            row.addWidget(sl, 1)
            v_layout.addLayout(row)
            self.vid_sliders[key] = sl

        reset_vid = QPushButton("Reset Picture")
        reset_vid.clicked.connect(self._reset_video_eq)
        v_layout.addWidget(reset_vid)
        v_layout.addStretch(1)
        self.drawer_tabs.addTab(v_tab, "Video")

        d_layout.addWidget(self.drawer_tabs, 1)
        return drawer

    @staticmethod
    def _section_label(text: str) -> QLabel:
        lbl = QLabel(text)
        lbl.setStyleSheet("font-size: 11.5px; font-weight: 700; color: #94A3B8;")
        return lbl

    # ------------------------------------------------------------------ Engine
    def _init_engine(self) -> None:
        try:
            self._engine = MpvEngine(config_dir=self._config_dir)
            self.video_surface.set_engine(self._engine)
        except MpvError as exc:
            QMessageBox.critical(self, "Raven Media Player — Engine Missing", str(exc))
            self._engine = None

    def _show_toast(self, text: str) -> None:
        self.osd_toast.setText(text)
        self.osd_toast.adjustSize()
        self.osd_toast.move(18, 62 if self.top_bar.isVisible() else 18)
        self.osd_toast.raise_()
        self.osd_toast.show()
        self._toast_timer.start()

    # ------------------------------------------------------------------ Files & Queue
    def open_file_dialog(self) -> None:
        files, _ = QFileDialog.getOpenFileNames(
            self,
            "Open Media — Raven",
            str(Path.home() / "Videos" if (Path.home() / "Videos").is_dir() else Path.home()),
            "All Media (*.mkv *.mp4 *.m4v *.webm *.avi *.mov *.wmv *.flv *.ts *.m2ts *.mpg *.mpeg *.ogv *.3gp *.flac *.mp3 *.m4a *.aac *.ogg *.opus *.wav *.aiff *.m3u *.m3u8);;All Files (*)",
        )
        if files:
            self.open_paths(files, auto_play=True)

    def open_folder_dialog(self) -> None:
        folder = QFileDialog.getExistingDirectory(
            self,
            "Open Media Folder — Raven",
            str(Path.home() / "Videos" if (Path.home() / "Videos").is_dir() else Path.home()),
        )
        if folder:
            self.open_paths([folder], auto_play=True)

    def open_url_dialog(self) -> None:
        url, ok = QInputDialog.getText(
            self,
            "Open Network Stream — Raven",
            "Enter HTTP, HLS (.m3u8), RTSP, or media URL:",
        )
        if ok and url.strip():
            self.open_paths([url.strip()], auto_play=True)

    def open_paths(self, raw_paths: List[str], auto_play: bool = True) -> None:
        added_media: List[str] = []
        for raw in raw_paths:
            if raw.startswith(("http://", "https://", "rtsp://", "rtmp://", "mms://")):
                added_media.append(raw)
                continue
            p = Path(raw).expanduser()
            if p.is_file():
                ext = p.suffix.lower()
                if ext in SUBTITLE_EXTENSIONS and self._engine:
                    self._engine.add_subtitle(str(p))
                    self._show_toast(f"Subtitle loaded: {p.name}")
                    continue
                if ext in PLAYLIST_EXTENSIONS:
                    for line in p.read_text(encoding="utf-8", errors="ignore").splitlines():
                        s = line.strip()
                        if not s or s.startswith("#"):
                            continue
                        target = s if "://" in s else str((p.parent / s).resolve())
                        added_media.append(target)
                    continue
                added_media.append(str(p.resolve()))
            elif p.is_dir():
                for child in sorted(p.rglob("*")):
                    if child.is_file() and child.suffix.lower() in MEDIA_EXTENSIONS:
                        added_media.append(str(child.resolve()))

        if not added_media:
            return

        start_idx = len(self._playlist)
        for item in added_media:
            self._playlist.append(item)
            self.playlist_widget.addItem(QListWidgetItem(os.path.basename(item) or item))

        if auto_play:
            self.play_index(start_idx)

    def play_index(self, idx: int) -> None:
        if not self._engine or idx < 0 or idx >= len(self._playlist):
            return
        self._current_index = idx
        self._last_eof = False
        self._ab_a = None
        self._ab_b = None
        self.ab_btn.setText("A-B")
        self._engine.set_ab_loop(None, None)

        target = self._playlist[idx]
        self.stage_stack.setCurrentIndex(1)
        self._engine.load_file(target)
        self.playlist_widget.setCurrentRow(idx)
        self.title_label.setText(os.path.basename(target) or target)
        self.setWindowTitle(f"{os.path.basename(target) or target} — Raven")

    def play_next(self) -> None:
        if not self._playlist:
            return
        if self._shuffle and len(self._playlist) > 1:
            choices = [i for i in range(len(self._playlist)) if i != self._current_index]
            self.play_index(random.choice(choices))
            return
        nxt = self._current_index + 1
        if nxt < len(self._playlist):
            self.play_index(nxt)
        elif self._repeat_mode == 1:
            self.play_index(0)

    def play_previous(self) -> None:
        if not self._playlist:
            return
        if self._engine and self._engine.get_float("time-pos", 0.0) > 4.0:
            self._engine.seek_absolute(0.0)
            return
        prv = self._current_index - 1
        if prv >= 0:
            self.play_index(prv)
        elif self._repeat_mode == 1:
            self.play_index(len(self._playlist) - 1)

    def _on_playlist_double_click(self, item: QListWidgetItem) -> None:
        row = self.playlist_widget.row(item)
        if row >= 0:
            self.play_index(row)

    def _clear_playlist(self) -> None:
        self._playlist.clear()
        self.playlist_widget.clear()
        self._current_index = -1
        if self._engine:
            self._engine.stop()
        self.stage_stack.setCurrentIndex(0)
        self.title_label.setText("No media loaded")
        self.codec_label.setText("")
        self.setWindowTitle("Raven Media Player")

    # ------------------------------------------------------------------ Transport Actions
    def _toggle_play(self) -> None:
        if not self._engine:
            return
        if self._current_index < 0:
            if self._playlist:
                self.play_index(0)
            else:
                self.open_file_dialog()
            return
        self._engine.toggle_pause()

    def _seek_rel(self, delta: float) -> None:
        if self._engine:
            self._engine.seek_relative(delta)
            sign = "+" if delta > 0 else ""
            self._show_toast(f"Seek {sign}{int(delta)}s")

    def _on_seek_start(self) -> None:
        self._seeking = True

    def _on_seek_move(self, val: int) -> None:
        if self._duration > 0:
            target = (val / 10000.0) * self._duration
            self.time_cur.setText(format_time(target))
            if self._engine and not self._seeking:
                self._engine.seek_absolute(target)

    def _on_seek_end(self) -> None:
        self._seeking = False
        if self._engine and self._duration > 0:
            target = (self.seek_slider.value() / 10000.0) * self._duration
            self._engine.seek_absolute(target)

    def _on_volume_changed(self, value: int) -> None:
        self.vol_lbl.setText(f"{value}%")
        if self._engine:
            self._engine.set_volume(float(value))

    def _toggle_mute(self) -> None:
        if self._engine:
            self._engine.toggle_mute()

    def _cycle_speed(self) -> None:
        if not self._engine:
            return
        cur = self._engine.get_float("speed", 1.0)
        nxt = SPEED_STEPS[0]
        for s in SPEED_STEPS:
            if s > cur + 0.01:
                nxt = s
                break
        self._engine.set_speed(nxt)
        self.speed_btn.setText(f"{nxt:g}×")
        self._show_toast(f"Speed {nxt:g}×")

    def _nudge_speed(self, delta: float) -> None:
        if not self._engine:
            return
        cur = self._engine.get_float("speed", 1.0)
        nxt = max(0.25, min(4.0, round(cur + delta, 2)))
        self._engine.set_speed(nxt)
        self.speed_btn.setText(f"{nxt:g}×")
        self._show_toast(f"Speed {nxt:g}×")

    def _cycle_ab_loop(self) -> None:
        if not self._engine or self._current_index < 0:
            return
        now = self._engine.get_float("time-pos", 0.0)
        if self._ab_a is None:
            self._ab_a = now
            self._ab_b = None
            self.ab_btn.setText("A-…")
            self._show_toast(f"Loop A set at {format_time(now)}")
        elif self._ab_b is None:
            self._ab_b = max(self._ab_a + 0.5, now)
            self._engine.set_ab_loop(self._ab_a, self._ab_b)
            self.ab_btn.setText("A-B ✓")
            self._show_toast(f"Loop {format_time(self._ab_a)} → {format_time(self._ab_b)}")
        else:
            self._ab_a = None
            self._ab_b = None
            self._engine.set_ab_loop(None, None)
            self.ab_btn.setText("A-B")
            self._show_toast("A-B Loop cleared")

    def _take_screenshot(self) -> None:
        if not self._engine or self._current_index < 0:
            return
        ts = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        out = Path.home() / "Pictures" / "Raven" / f"raven-{ts}.png"
        if self._engine.take_screenshot(out):
            self._show_toast(f"Saved {out.name}")
        else:
            self._show_toast("Screenshot unavailable for audio-only track")

    def _toggle_shuffle(self, checked: bool) -> None:
        self._shuffle = checked

    def _cycle_repeat(self) -> None:
        self._repeat_mode = (self._repeat_mode + 1) % 3
        labels = ("Repeat: Off", "Repeat: All", "Repeat: One")
        self.repeat_btn.setText(labels[self._repeat_mode])

    def _toggle_drawer(self, checked: bool) -> None:
        self.drawer.setVisible(checked)

    def _toggle_always_on_top(self, checked: bool) -> None:
        self.setWindowFlag(Qt.WindowType.WindowStaysOnTopHint, checked)
        self.show()
        self._show_toast("Always on Top: ON" if checked else "Always on Top: OFF")

    def _toggle_mini_mode(self, checked: bool) -> None:
        self._mini_mode = checked
        if checked:
            self._saved_geometry = bytes(self.saveGeometry())
            self.drawer_btn.setChecked(False)
            self.pin_btn.setChecked(True)
            self.setMinimumSize(380, 240)
            self.resize(480, 300)
        else:
            self.setMinimumSize(680, 420)
            if self._saved_geometry:
                self.restoreGeometry(self._saved_geometry)

    def _toggle_fullscreen(self) -> None:
        if self.isFullScreen():
            self.showNormal()
            self.top_bar.show()
            self.transport_bar.show()
            self.unsetCursor()
        else:
            self.drawer_btn.setChecked(False)
            self.showFullScreen()
            self._osd_hide_timer.start()

    def _auto_hide_chrome(self) -> None:
        if self.isFullScreen() and self._engine and not self._engine.get_bool("pause", True):
            self.top_bar.hide()
            self.transport_bar.hide()
            self.setCursor(Qt.CursorShape.BlankCursor)

    # ------------------------------------------------------------------ Audio / Sub / Video
    def _on_audio_track_changed(self, idx: int) -> None:
        if idx < 0 or not self._engine:
            return
        tid = self.audio_combo.itemData(idx)
        if tid is not None:
            self._engine.set_audio_track(str(tid))

    def _on_sub_track_changed(self, idx: int) -> None:
        if idx < 0 or not self._engine:
            return
        tid = self.sub_combo.itemData(idx)
        if tid is not None:
            self._engine.set_sub_track(str(tid))

    def _load_subtitle_dialog(self) -> None:
        sub_file, _ = QFileDialog.getOpenFileName(
            self,
            "Load External Subtitle — Raven",
            str(Path.home()),
            "Subtitles (*.srt *.ass *.ssa *.vtt *.sub);;All Files (*)",
        )
        if sub_file and self._engine:
            self._engine.add_subtitle(sub_file)
            self._show_toast(f"Subtitle: {os.path.basename(sub_file)}")

    def _nudge_sub_delay(self, delta: float) -> None:
        if not self._engine:
            return
        cur = self._engine.get_float("sub-delay", 0.0)
        nxt = round(cur + delta, 2)
        self._engine.set_sub_delay(nxt)
        self.sub_delay_lbl.setText(f"{nxt:+.1f}s")
        self._show_toast(f"Subtitle delay {nxt:+.1f}s")

    def _apply_eq_preset(self, name: str) -> None:
        preset = EQ_PRESETS.get(name)
        if not preset:
            return
        for sl, val in zip(self.eq_sliders, preset):
            sl.blockSignals(True)
            sl.setValue(val)
            sl.blockSignals(False)
        self._on_eq_changed()

    def _on_eq_changed(self) -> None:
        if not self._engine:
            return
        gains = [float(sl.value()) for sl in self.eq_sliders]
        self._engine.set_equalizer(gains)

    def _on_aspect_changed(self, label: str) -> None:
        if self._engine:
            self._engine.set_aspect("auto" if label == "Auto" else label)

    def _on_video_eq_changed(self) -> None:
        if not self._engine:
            return
        self._engine.set_video_eq(
            brightness=self.vid_sliders["brightness"].value(),
            contrast=self.vid_sliders["contrast"].value(),
            saturation=self.vid_sliders["saturation"].value(),
            gamma=self.vid_sliders["gamma"].value(),
        )

    def _reset_video_eq(self) -> None:
        for sl in self.vid_sliders.values():
            sl.blockSignals(True)
            sl.setValue(0)
            sl.blockSignals(False)
        self._on_video_eq_changed()

    # ------------------------------------------------------------------ Polling Loop
    def _poll_state(self) -> None:
        if not self._engine:
            return
        st = self._engine.get_state()
        if st["idle"]:
            return

        duration = st["duration"]
        pos = st["time_pos"]
        self._duration = duration

        if not self._seeking:
            self.time_cur.setText(format_time(pos))
            self.time_tot.setText(format_time(duration))
            if duration > 0:
                self.seek_slider.blockSignals(True)
                self.seek_slider.setValue(int(min(10000, max(0, (pos / duration) * 10000))))
                self.seek_slider.blockSignals(False)

        self.play_btn.setText("▶" if st["paused"] else "⏸")
        self.mute_btn.setText("🔇" if st["mute"] else "🔊")
        self.speed_btn.setText(f"{st['speed']:g}×")
        self.sub_delay_lbl.setText(f"{st['sub_delay']:+.1f}s")

        # Update codec summary
        meta_parts: List[str] = []
        if st["width"] and st["height"]:
            meta_parts.append(f"{st['width']}×{st['height']}")
        if st["video_codec"]:
            meta_parts.append(st["video_codec"])
        if st["fps"] >= 1.0:
            meta_parts.append(f"{st['fps']:.0f}fps")
        if st["audio_codec"]:
            meta_parts.append(st["audio_codec"])
        if st["hwdec_current"] and st["hwdec_current"] != "no":
            meta_parts.append(st["hwdec_current"].upper())
        meta_str = " · ".join(meta_parts)
        self.codec_label.setText(meta_str)

        # Switch cleanly between Video Canvas and Audio Studio Visualizer
        if st["has_video"]:
            if self.stage_stack.currentIndex() != 1:
                self.stage_stack.setCurrentIndex(1)
        else:
            if self.stage_stack.currentIndex() != 2:
                self.stage_stack.setCurrentIndex(2)
            self.audio_view.set_track_info(st["title"], meta_str, not st["paused"])

        # Refresh track dropdowns & chapters when track list changes
        sig = f"{st['path']}|{len(st['tracks'])}|{len(st['chapters'])}"
        if sig != self._last_track_sig:
            self._last_track_sig = sig
            self._sync_track_selectors(st["tracks"])
            self.seek_slider.set_chapters(st["chapters"], duration)

        # Handle end-of-file auto-advance / repeat
        if st["eof"] and not self._last_eof:
            self._last_eof = True
            if self._repeat_mode == 2:
                self._engine.seek_absolute(0.0)
                self._engine.set_pause(False)
            else:
                self.play_next()
        elif not st["eof"]:
            self._last_eof = False

    def _sync_track_selectors(self, tracks: List[Dict[str, Any]]) -> None:
        self.audio_combo.blockSignals(True)
        self.sub_combo.blockSignals(True)
        self.audio_combo.clear()
        self.sub_combo.clear()

        self.audio_combo.addItem("None (Muted)", "no")
        self.sub_combo.addItem("Off", "no")

        sel_a = 0
        sel_s = 0
        for t in tracks:
            if not isinstance(t, dict):
                continue
            ttype = t.get("type")
            tid = t.get("id")
            lang = t.get("lang") or ""
            title = t.get("title") or ""
            codec = (t.get("codec") or "").upper()
            label = " · ".join([p for p in (title, lang.upper(), codec) if p]) or f"Track {tid}"
            if ttype == "audio":
                self.audio_combo.addItem(label, str(tid))
                if t.get("selected"):
                    sel_a = self.audio_combo.count() - 1
            elif ttype == "sub":
                self.sub_combo.addItem(label, str(tid))
                if t.get("selected"):
                    sel_s = self.sub_combo.count() - 1

        self.audio_combo.setCurrentIndex(sel_a)
        self.sub_combo.setCurrentIndex(sel_s)
        self.audio_combo.blockSignals(False)
        self.sub_combo.blockSignals(False)

    # ------------------------------------------------------------------ Events
    def eventFilter(self, obj: Any, event: QEvent) -> bool:  # noqa: N802
        if obj is self.video_surface:
            if event.type() == QEvent.Type.MouseButtonDblClick:
                self._toggle_fullscreen()
                return True
            if event.type() == QEvent.Type.MouseMove:
                self._wake_chrome()
        return super().eventFilter(obj, event)

    def _wake_chrome(self) -> None:
        if self.isFullScreen():
            self.top_bar.show()
            self.transport_bar.show()
            self.unsetCursor()
            self._osd_hide_timer.start()

    def mouseMoveEvent(self, event: Any) -> None:  # noqa: N802
        self._wake_chrome()
        super().mouseMoveEvent(event)

    def wheelEvent(self, event: QWheelEvent) -> None:  # noqa: N802
        delta = 5 if event.angleDelta().y() > 0 else -5
        self.vol_slider.setValue(max(0, min(150, self.vol_slider.value() + delta)))
        self._show_toast(f"Volume {self.vol_slider.value()}%")

    def dragEnterEvent(self, event: QDragEnterEvent) -> None:  # noqa: N802
        if event.mimeData() and event.mimeData().hasUrls():
            event.acceptProposedAction()

    def dropEvent(self, event: QDropEvent) -> None:  # noqa: N802
        if not event.mimeData():
            return
        paths: List[str] = []
        for url in event.mimeData().urls():
            if url.isLocalFile():
                paths.append(url.toLocalFile())
            else:
                paths.append(url.toString())
        if paths:
            self.open_paths(paths, auto_play=True)

    def keyPressEvent(self, event: QKeyEvent) -> None:  # noqa: N802
        key = event.key()
        mods = event.modifiers()
        if key == Qt.Key.Key_Space:
            self._toggle_play()
        elif key == Qt.Key.Key_F:
            self._toggle_fullscreen()
        elif key == Qt.Key.Key_Escape and self.isFullScreen():
            self._toggle_fullscreen()
        elif key == Qt.Key.Key_Right:
            self._seek_rel(30 if mods & Qt.KeyboardModifier.ShiftModifier else 5)
        elif key == Qt.Key.Key_Left:
            self._seek_rel(-30 if mods & Qt.KeyboardModifier.ShiftModifier else -5)
        elif key == Qt.Key.Key_Up:
            self.vol_slider.setValue(min(150, self.vol_slider.value() + 5))
            self._show_toast(f"Volume {self.vol_slider.value()}%")
        elif key == Qt.Key.Key_Down:
            self.vol_slider.setValue(max(0, self.vol_slider.value() - 5))
            self._show_toast(f"Volume {self.vol_slider.value()}%")
        elif key == Qt.Key.Key_M:
            self._toggle_mute()
        elif key == Qt.Key.Key_BracketRight:
            self._nudge_speed(0.25)
        elif key == Qt.Key.Key_BracketLeft:
            self._nudge_speed(-0.25)
        elif key == Qt.Key.Key_Backspace and self._engine:
            self._engine.set_speed(1.0)
            self._show_toast("Speed 1.0×")
        elif key == Qt.Key.Key_Period and self._engine:
            self._engine.frame_step()
        elif key == Qt.Key.Key_Comma and self._engine:
            self._engine.frame_back_step()
        elif key == Qt.Key.Key_L:
            self._cycle_ab_loop()
        elif key == Qt.Key.Key_S:
            self._take_screenshot()
        elif key == Qt.Key.Key_P:
            self.drawer_tabs.setCurrentIndex(0)
            self.drawer_btn.setChecked(not self.drawer_btn.isChecked())
        elif key == Qt.Key.Key_E:
            self.drawer_tabs.setCurrentIndex(1)
            self.drawer_btn.setChecked(not self.drawer_btn.isChecked())
        elif key == Qt.Key.Key_T:
            self.pin_btn.setChecked(not self.pin_btn.isChecked())
        elif key == Qt.Key.Key_O and mods & Qt.KeyboardModifier.ControlModifier:
            self.open_file_dialog()
        elif key == Qt.Key.Key_U and mods & Qt.KeyboardModifier.ControlModifier:
            self.open_url_dialog()
        elif key == Qt.Key.Key_PageDown:
            self.play_next()
        elif key == Qt.Key.Key_PageUp:
            self.play_previous()
        else:
            super().keyPressEvent(event)

    def closeEvent(self, event: Any) -> None:  # noqa: N802
        self._poll_timer.stop()
        self.video_surface.cleanup_gl()
        if self._engine:
            self._engine.destroy()
            self._engine = None
        super().closeEvent(event)


def main() -> int:
    QApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts)
    app = QApplication(sys.argv)
    app.setApplicationName("Raven")
    app.setDesktopFileName("raven")
    app.setWindowIcon(resolve_raven_icon())
    app.setStyleSheet(RAVEN_STYLESHEET)

    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    win = RavenWindow(args)
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
