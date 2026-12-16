"""Condor Windows App Store — Wine-Verified Windows Catalog & Winget Manifest Resolver."""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path
from typing import Any, Callable

WINGET_ID_RE = re.compile(r"^[a-zA-Z0-9._+-]{2,128}$")

# 46 iconic Windows desktop applications verified Platinum / Gold / Silver on Wine + Goshawk Seamless Runner.
WINDOWS_COMPAT_CATALOG: list[dict[str, Any]] = [
    # ── MEDIA & AUDIO ───────────────────────────────────────────────────────
    {
        "id": "PeterPawlowski.foobar2000",
        "winget_id": "PeterPawlowski.foobar2000",
        "name": "foobar2000",
        "developer": "Peter Pawlowski",
        "summary": "Lightweight audiophile player with modular UI and DSP components",
        "description": "Ultra-fast, bit-perfect audio player supporting FLAC, ALAC, Opus, DSD, ReplayGain, gapless playback, batch audio conversion, and thousands of community plugins.",
        "category": "Media",
        "compat_rating": "Platinum",
        "compat_notes": "Pure Win32 — launches instantly with zero extra runtimes required.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "2.24.3",
        "size_hint": "7 MB",
        "accent": "#38BDF8",
        "thumb_motif": "media",
        "featured": True,
        "match_keywords": ["foobar2000", "foobar"],
        "fallback_url": "https://www.foobar2000.org/files/foobar2000-x64_v2.24.3.exe",
    },
    {
        "id": "FlorianHeidenreich.Mp3tag",
        "winget_id": "FlorianHeidenreich.Mp3tag",
        "name": "Mp3tag",
        "developer": "Florian Heidenreich",
        "summary": "Universal batch audio metadata, cover art, and MusicBrainz tag editor",
        "description": "Edit ID3, Vorbis, MP4, and FLAC tags across thousands of tracks at once, fetch high-resolution album covers from Discogs and MusicBrainz, and rename files from metadata patterns.",
        "category": "Media",
        "compat_rating": "Platinum",
        "compat_notes": "Works out of the box including Dolphin right-click Open With integration.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "3.28",
        "size_hint": "6 MB",
        "accent": "#2563EB",
        "thumb_motif": "media",
        "featured": False,
        "match_keywords": ["mp3tag"],
        "fallback_url": "https://download.mp3tag.de/mp3tagv328-x64-setup.exe",
    },
    {
        "id": "AIMP.AIMP",
        "winget_id": "AIMP.AIMP",
        "name": "AIMP",
        "developer": "AIMP DevTeam",
        "summary": "Fast multi-format audio player with 20-band EQ and internet radio",
        "description": "Feature-rich desktop audio player with 32-bit float processing, 20-band equalizer, ReplayGain, audio converter, tag editor, and skinnable interface.",
        "category": "Media",
        "compat_rating": "Platinum",
        "compat_notes": "Flawless Win32 performance with PipeWire audio routing.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/AUTO", "/SILENT"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "5.40",
        "size_hint": "22 MB",
        "accent": "#F97316",
        "thumb_motif": "media",
        "featured": False,
        "match_keywords": ["aimp"],
        "fallback_url": "",
    },
    {
        "id": "SergeySerkov.TagScanner",
        "winget_id": "SergeySerkov.TagScanner",
        "name": "TagScanner",
        "developer": "Sergey Serkov",
        "summary": "Powerful batch music organizer, tagger, and playlist exporter",
        "description": "Rename audio files from tags, generate tags from filenames, fetch Discogs/Freedb album info, and export HTML/CSV music library catalogs.",
        "category": "Media",
        "compat_rating": "Platinum",
        "compat_notes": "Native Win32 executable with clean dark/light theme matching.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "6.1.18",
        "size_hint": "5 MB",
        "accent": "#0EA5E9",
        "thumb_motif": "media",
        "featured": False,
        "match_keywords": ["tagscanner"],
        "fallback_url": "",
    },
    {
        "id": "AndreWiethoff.ExactAudioCopy",
        "winget_id": "AndreWiethoff.ExactAudioCopy",
        "name": "Exact Audio Copy (EAC)",
        "developer": "Andre Wiethoff",
        "summary": "Bit-perfect Secure Mode audio CD ripper with AccurateRip",
        "description": "The gold-standard audio CD extraction suite featuring AccurateRip verification, CUE sheet generation, FLAC encoding, and drive offset calibration.",
        "category": "Media",
        "compat_rating": "Gold",
        "compat_notes": "Works cleanly for ripping and FLAC encoding; uses .NET 4.8 for metadata plugins.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": ["dotnet48"],
        "recommend_isolated": False,
        "arch": "win32",
        "version": "1.8",
        "size_hint": "6 MB",
        "accent": "#6366F1",
        "thumb_motif": "media",
        "featured": False,
        "match_keywords": ["exact audio copy", "eac"],
        "fallback_url": "",
    },
    {
        "id": "MediaArea.MediaInfo.GUI",
        "winget_id": "MediaArea.MediaInfo.GUI",
        "name": "MediaInfo GUI",
        "developer": "MediaArea.net",
        "summary": "Detailed technical inspector for video, audio, and subtitle codecs",
        "description": "Instantly inspect bitrates, HDR metadata, frame rates, audio channels, codecs, and container tracks for MKV, MP4, AVI, FLAC, and broadcast formats.",
        "category": "Media",
        "compat_rating": "Platinum",
        "compat_notes": "Zero dependencies, opens media files directly from Dolphin.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "25.03",
        "size_hint": "9 MB",
        "accent": "#10B981",
        "thumb_motif": "media",
        "featured": False,
        "match_keywords": ["mediainfo"],
        "fallback_url": "",
    },
    {
        "id": "Daum.PotPlayer",
        "winget_id": "Daum.PotPlayer",
        "name": "PotPlayer",
        "developer": "Kakao Corp.",
        "summary": "Feature-packed Windows video player with custom shaders and subtitles",
        "description": "Highly customizable media player with Direct3D shaders, extensive subtitle styling, frame-by-frame stepping, and bookmarking.",
        "category": "Media",
        "compat_rating": "Gold",
        "compat_notes": "Runs with DXVK hardware rendering and VC++ 2022 runtime.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": ["vcrun2022"],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "1.7.22492",
        "size_hint": "34 MB",
        "accent": "#EAB308",
        "thumb_motif": "media",
        "featured": False,
        "match_keywords": ["potplayer"],
        "fallback_url": "",
    },

    # ── DEVELOPER & NETWORKING ──────────────────────────────────────────────
    {
        "id": "Notepad++.Notepad++",
        "winget_id": "Notepad++.Notepad++",
        "name": "Notepad++",
        "developer": "Don Ho",
        "summary": "Blazing-fast tabbed text and source code editor with plugins",
        "description": "Iconic lightweight code editor supporting 80+ languages, regex search-and-replace across folders, macros, split-view comparison, and a huge plugin ecosystem.",
        "category": "Developer",
        "compat_rating": "Platinum",
        "compat_notes": "Flawless Win32 performance, full dark mode, and Linux file drag-and-drop.",
        "source_repo": "GitHub",
        "github_repo": "notepad-plus-plus/notepad-plus-plus",
        "asset_regex": r"npp\..*\.Installer\.x64\.exe$",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "8.7.9",
        "size_hint": "4.8 MB",
        "accent": "#22C55E",
        "thumb_motif": "code",
        "featured": True,
        "match_keywords": ["notepad++", "notepadplusplus"],
        "fallback_url": "",
    },
    {
        "id": "WinMerge.WinMerge",
        "winget_id": "WinMerge.WinMerge",
        "name": "WinMerge",
        "developer": "WinMerge Team",
        "summary": "Visual side-by-side file, folder, and 3-way merge comparison tool",
        "description": "Compare folders, source trees, images, binary files, and CSV tables side by side with inline syntax highlighting and conflict resolution.",
        "category": "Developer",
        "compat_rating": "Platinum",
        "compat_notes": "Pure Win32 — fast rendering and full Z:\\ Linux path support.",
        "source_repo": "GitHub",
        "github_repo": "WinMerge/winmerge",
        "asset_regex": r"WinMerge-.*-x64-Setup\.exe$",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "2.16.46",
        "size_hint": "12 MB",
        "accent": "#0EA5E9",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["winmerge"],
        "fallback_url": "",
    },
    {
        "id": "HeidiSQL.HeidiSQL",
        "winget_id": "HeidiSQL.HeidiSQL",
        "name": "HeidiSQL",
        "developer": "Ansgar Becker",
        "summary": "Fast database client for MariaDB, MySQL, PostgreSQL, MS SQL & SQLite",
        "description": "Connect to local or SSH-tunneled SQL databases, browse tables, edit schemas visually, run multi-tab queries, and export SQL dumps effortlessly.",
        "category": "Developer",
        "compat_rating": "Platinum",
        "compat_notes": "Officially tested under Wine by the HeidiSQL team.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "12.10",
        "size_hint": "18 MB",
        "accent": "#14B8A6",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["heidisql"],
        "fallback_url": "",
    },
    {
        "id": "WinSCP.WinSCP",
        "winget_id": "WinSCP.WinSCP",
        "name": "WinSCP",
        "developer": "Martin Prikryl",
        "summary": "Graphical SFTP, FTP, WebDAV, and Amazon S3 file manager",
        "description": "Dual-pane secure file transfer client with remote text editing, directory synchronization, PuTTY session import, and scripting automation.",
        "category": "Developer",
        "compat_rating": "Platinum",
        "compat_notes": "Runs cleanly with full SFTP/SCP networking and drag-and-drop.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "6.3.7",
        "size_hint": "11 MB",
        "accent": "#3B82F6",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["winscp"],
        "fallback_url": "",
    },
    {
        "id": "PuTTY.PuTTY",
        "winget_id": "PuTTY.PuTTY",
        "name": "PuTTY",
        "developer": "Simon Tatham",
        "summary": "Classic lightweight SSH, Telnet, and serial terminal client",
        "description": "Trusted SSH and serial console toolkit including PuTTYgen key generator and Pageant authentication agent.",
        "category": "Developer",
        "compat_rating": "Platinum",
        "compat_notes": "Instant startup, zero extra runtimes needed.",
        "source_repo": "Winget",
        "installer_type": "msi",
        "silent_args": ["/qn", "/norestart"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "0.83",
        "size_hint": "3.6 MB",
        "accent": "#64748B",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["putty"],
        "fallback_url": "",
    },
    {
        "id": "MHNexus.HxD",
        "winget_id": "MHNexus.HxD",
        "name": "HxD Hex Editor",
        "developer": "Maël Hörz",
        "summary": "Fast raw binary, checksum, and large-file hexadecimal editor",
        "description": "Open multi-gigabyte binary files instantaneously, compute MD5/SHA-256 hashes, compare byte streams, and export C/Python byte arrays.",
        "category": "Developer",
        "compat_rating": "Platinum",
        "compat_notes": "Zero dependencies, handles gigabyte files effortlessly.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "2.5.0",
        "size_hint": "3.2 MB",
        "accent": "#8B5CF6",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["hxd"],
        "fallback_url": "",
    },

    # ── CREATIVE, IMAGING & PDF ─────────────────────────────────────────────
    {
        "id": "IrfanSkiljan.IrfanView",
        "winget_id": "IrfanSkiljan.IrfanView",
        "name": "IrfanView",
        "developer": "Irfan Skiljan",
        "summary": "Ultra-fast graphic viewer, batch converter, and slideshow creator",
        "description": "Opens virtually every image format instantaneously with lossless JPG cropping, batch resizing/renaming, OCR plugins, and EXIF inspection.",
        "category": "Creative",
        "compat_rating": "Platinum",
        "compat_notes": "Classic Wine Platinum favorite — instant launch and Dolphin Open With support.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/silent", "/desktop=0", "/thumbs=0", "/group=1", "/allusers=0", "/assoc=0"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "4.70",
        "size_hint": "4.1 MB",
        "accent": "#EF4444",
        "thumb_motif": "creative",
        "featured": False,
        "match_keywords": ["irfanview", "i_view64"],
        "fallback_url": "",
    },
    {
        "id": "FastStone.Viewer",
        "winget_id": "FastStone.Viewer",
        "name": "FastStone Image Viewer",
        "developer": "FastStone Soft",
        "summary": "Fast image browser, side-by-side comparator, and RAW retouching tool",
        "description": "Compare up to four photos simultaneously with synchronized zoom, apply non-destructive curves/levels, batch convert RAWs, and annotate screenshots.",
        "category": "Creative",
        "compat_rating": "Platinum",
        "compat_notes": "Smooth Win32 UI with crisp HiDPI scaling and full folder browsing.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win32",
        "version": "7.9",
        "size_hint": "8.4 MB",
        "accent": "#06B6D4",
        "thumb_motif": "creative",
        "featured": False,
        "match_keywords": ["faststone", "fsviewer"],
        "fallback_url": "",
    },
    {
        "id": "SumatraPDF.SumatraPDF",
        "winget_id": "SumatraPDF.SumatraPDF",
        "name": "SumatraPDF",
        "developer": "Krzysztof Kowalczyk",
        "summary": "Instant lightweight reader for PDF, ePub, MOBI, CBZ, CBR & DjVu",
        "description": "Minimalist tabbed document and comic book reader that opens hundred-megabyte PDFs in milliseconds with keyboard navigation and SyncTeX.",
        "category": "Creative",
        "compat_rating": "Platinum",
        "compat_notes": "Zero dependencies, instant startup, supports opening PDFs directly from Dolphin.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["-s"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "3.5.2",
        "size_hint": "8.5 MB",
        "accent": "#EAB308",
        "thumb_motif": "office",
        "featured": False,
        "match_keywords": ["sumatrapdf"],
        "fallback_url": "",
    },
    {
        "id": "TrackerSoftware.PDF-XChangeEditor",
        "winget_id": "TrackerSoftware.PDF-XChangeEditor",
        "name": "PDF-XChange Editor",
        "developer": "Tracker Software",
        "summary": "Full-featured PDF editor with OCR, annotations, redaction & forms",
        "description": "Create, edit, comment, OCR-scan, merge, split, and digitally sign PDF documents with speed and precision unmatched by most native editors.",
        "category": "Productivity",
        "compat_rating": "Gold",
        "compat_notes": "Runs smoothly with VC++ 2022 + corefonts; printing routes cleanly through CUPS.",
        "source_repo": "Winget",
        "installer_type": "msi",
        "silent_args": ["/qn", "/norestart"],
        "runtimes": ["vcrun2022", "corefonts"],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "10.5.2",
        "size_hint": "385 MB",
        "accent": "#DC2626",
        "thumb_motif": "office",
        "featured": False,
        "match_keywords": ["pdf-xchange", "pdfxedit"],
        "fallback_url": "",
    },
    {
        "id": "XnSoft.XnView.Classic",
        "winget_id": "XnSoft.XnView.Classic",
        "name": "XnView Classic",
        "developer": "XnSoft",
        "summary": "Photo organizer and batch converter supporting 500+ image formats",
        "description": "Browse, batch convert, watermark, and inspect metadata across over 500 image and RAW file formats with tabbed browsing.",
        "category": "Creative",
        "compat_rating": "Platinum",
        "compat_notes": "Classic Win32 build runs effortlessly on Wine.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win32",
        "version": "2.52.1",
        "size_hint": "24 MB",
        "accent": "#F97316",
        "thumb_motif": "creative",
        "featured": False,
        "match_keywords": ["xnview"],
        "fallback_url": "",
    },
    {
        "id": "dotPDN.PaintDotNet",
        "winget_id": "dotPDN.PaintDotNet",
        "name": "Paint.NET",
        "developer": "dotPDN LLC",
        "summary": "Fast layer-based image and photo editor with plugin effects",
        "description": "Beloved Windows image editor combining approachable UI with layers, blending modes, curves, magic wand selection, and hundreds of community plugins.",
        "category": "Creative",
        "compat_rating": "Gold",
        "compat_notes": "Installs into its own isolated sandbox prefix with VC++ 2022 + DXVK acceleration.",
        "source_repo": "GitHub",
        "github_repo": "paintdotnet/release",
        "asset_regex": r"paint\.net\..*\.install\.x64\.zip$|paint\.net\..*\.x64\.msi$",
        "installer_type": "exe",
        "silent_args": [],
        "runtimes": ["vcrun2022", "corefonts"],
        "recommend_isolated": True,
        "arch": "win64",
        "version": "5.1.7",
        "size_hint": "72 MB",
        "accent": "#3B82F6",
        "thumb_motif": "creative",
        "featured": False,
        "match_keywords": ["paint.net", "paintdotnet"],
        "fallback_url": "",
    },
    {
        "id": "ShareX.ShareX",
        "winget_id": "ShareX.ShareX",
        "name": "ShareX",
        "developer": "ShareX Team",
        "summary": "Image editor, annotation toolkit, OCR, and file uploader workflow",
        "description": "Powerful image annotation studio with numbered callouts, blur/pixelate tools, color picker, QR generator, and custom upload destinations.",
        "category": "Creative",
        "compat_rating": "Gold",
        "compat_notes": "Image editor, annotation tools, and workflow utilities run well with .NET 4.8.",
        "source_repo": "GitHub",
        "github_repo": "ShareX/ShareX",
        "asset_regex": r"ShareX-.*-setup\.exe$",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": ["dotnet48"],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "17.0.0",
        "size_hint": "13 MB",
        "accent": "#0284C7",
        "thumb_motif": "creative",
        "featured": False,
        "match_keywords": ["sharex"],
        "fallback_url": "",
    },

    # ── UTILITIES & FILE MANAGEMENT ─────────────────────────────────────────
    {
        "id": "7zip.7zip",
        "winget_id": "7zip.7zip",
        "name": "7-Zip",
        "developer": "Igor Pavlov",
        "summary": "High-ratio file archiver for 7z, ZIP, RAR, ISO, and TAR archives",
        "description": "Fast, open-source archive manager with AES-256 encryption, multi-threaded LZMA2 compression, archive benchmarking, and integrity testing.",
        "category": "Utilities",
        "compat_rating": "Platinum",
        "compat_notes": "Pure Win32 — instant launch and full multi-core compression speed.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "24.09",
        "size_hint": "1.6 MB",
        "accent": "#334155",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["7-zip", "7zfm"],
        "fallback_url": "https://www.7-zip.org/a/7z2409-x64.exe",
    },
    {
        "id": "RARLab.WinRAR",
        "winget_id": "RARLab.WinRAR",
        "name": "WinRAR",
        "developer": "win.rar GmbH",
        "summary": "Classic RAR5 & ZIP archiver with recovery records and split volumes",
        "description": "Create and repair RAR5 archives with recovery records, split multi-volume archives, solid compression, and password encryption.",
        "category": "Utilities",
        "compat_rating": "Platinum",
        "compat_notes": "Runs identically to Windows with full Linux directory access via Z:\\.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "7.11",
        "size_hint": "3.7 MB",
        "accent": "#9333EA",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["winrar"],
        "fallback_url": "",
    },
    {
        "id": "Ghisler.TotalCommander",
        "winget_id": "Ghisler.TotalCommander",
        "name": "Total Commander",
        "developer": "Christian Ghisler",
        "summary": "Legendary dual-pane keyboard-driven file manager and FTP client",
        "description": "Orthodox two-panel file commander with multi-rename tool, built-in archive browsing, directory sync, FTP/SFTP plugins, and custom keyboard workflows.",
        "category": "Utilities",
        "compat_rating": "Platinum",
        "compat_notes": "Officially Wine-friendly; accesses your entire Linux filesystem cleanly.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": [],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "11.51",
        "size_hint": "10 MB",
        "accent": "#1D4ED8",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["total commander", "totalcmd"],
        "fallback_url": "",
    },
    {
        "id": "WinDirStat.WinDirStat",
        "winget_id": "WinDirStat.WinDirStat",
        "name": "WinDirStat",
        "developer": "WinDirStat Team",
        "summary": "Visual cushion-treemap disk space usage analyzer and cleanup tool",
        "description": "Scan any drive or Linux directory to visualize largest folders and file types with interactive color-coded treemaps.",
        "category": "Utilities",
        "compat_rating": "Platinum",
        "compat_notes": "Fast multi-threaded scan on Wine with zero extra runtimes.",
        "source_repo": "GitHub",
        "github_repo": "windirstat/windirstat",
        "asset_regex": r"WinDirStat-x64\.msi$",
        "installer_type": "msi",
        "silent_args": ["/qn", "/norestart"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "2.2.2",
        "size_hint": "2.4 MB",
        "accent": "#10B981",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["windirstat"],
        "fallback_url": "",
    },
    {
        "id": "TGRMNSoftware.BulkRenameUtility",
        "winget_id": "TGRMNSoftware.BulkRenameUtility",
        "name": "Bulk Rename Utility",
        "developer": "TGRMN Software",
        "summary": "Precision batch file renamer with regex, EXIF, ID3 & numbering",
        "description": "Preview and batch-rename thousands of files using regular expressions, date/EXIF stamps, MP3 metadata, case transforms, and custom padding.",
        "category": "Utilities",
        "compat_rating": "Platinum",
        "compat_notes": "Pure Win32 — live preview works seamlessly across Linux folders.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "4.0.0.6",
        "size_hint": "19 MB",
        "accent": "#0F766E",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["bulk rename"],
        "fallback_url": "",
    },
    {
        "id": "JAMSoftware.TreeSize.Free",
        "winget_id": "JAMSoftware.TreeSize.Free",
        "name": "TreeSize Free",
        "developer": "JAM Software",
        "summary": "Fast hierarchical folder size explorer with treemap breakdown",
        "description": "Inspect folder sizes down to individual files, sort by allocated space or age, and spot space hogs quickly.",
        "category": "Utilities",
        "compat_rating": "Gold",
        "compat_notes": "Works cleanly for scanning home and external drive paths via Z:\\.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "4.7.3",
        "size_hint": "15 MB",
        "accent": "#16A34A",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["treesize"],
        "fallback_url": "",
    },
    {
        "id": "CodeSector.TeraCopy",
        "winget_id": "CodeSector.TeraCopy",
        "name": "TeraCopy",
        "developer": "Code Sector",
        "summary": "Checksum-verified high-speed file copy and move utility",
        "description": "Copy large folder trees with automatic SHA-256/CRC verification, pause/resume queuing, and detailed error recovery.",
        "category": "Utilities",
        "compat_rating": "Gold",
        "compat_notes": "Standalone queue window and checksum verification run cleanly on Wine.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": ["vcrun2022"],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "3.17",
        "size_hint": "11 MB",
        "accent": "#2563EB",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["teracopy"],
        "fallback_url": "",
    },

    # ── PRODUCTIVITY & SECURITY ─────────────────────────────────────────────
    {
        "id": "DominikReichl.KeePass",
        "winget_id": "DominikReichl.KeePass",
        "name": "KeePass 2",
        "developer": "Dominik Reichl",
        "summary": "Classic encrypted local password vault with plugin ecosystem",
        "description": "Store credentials offline in AES-256/ChaCha20 KDBX databases with TOTP codes, password generator, and hundreds of plugins.",
        "category": "Productivity",
        "compat_rating": "Platinum",
        "compat_notes": "Runs smoothly with automatic .NET 4.8 / Wine Mono support.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": ["dotnet48"],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "2.58",
        "size_hint": "4.2 MB",
        "accent": "#2563EB",
        "thumb_motif": "office",
        "featured": False,
        "match_keywords": ["keepass"],
        "fallback_url": "",
    },
    {
        "id": "MoneyManagerEx.MoneyManagerEx",
        "winget_id": "MoneyManagerEx.MoneyManagerEx",
        "name": "Money Manager Ex",
        "developer": "MoneyManagerEx",
        "summary": "Personal finance, budgeting, accounts, and cash-flow tracker",
        "description": "Track checking, credit cards, stocks, recurring bills, and multi-currency budgets locally with rich reports and CSV/QIF import.",
        "category": "Productivity",
        "compat_rating": "Platinum",
        "compat_notes": "Clean native Win32 UI with VC++ 2022 runtime.",
        "source_repo": "GitHub",
        "github_repo": "moneymanagerex/moneymanagerex",
        "asset_regex": r"mmex-.*-win64\.exe$",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": ["vcrun2022"],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "1.9.0",
        "size_hint": "26 MB",
        "accent": "#059669",
        "thumb_motif": "office",
        "featured": False,
        "match_keywords": ["moneymanagerex", "mmex"],
        "fallback_url": "",
    },
    {
        "id": "Mobatek.MobaXterm",
        "winget_id": "Mobatek.MobaXterm",
        "name": "MobaXterm",
        "developer": "Mobatek",
        "summary": "Enhanced remote computing toolkit with SSH, SFTP, RDP & VNC",
        "description": "Manage remote servers with tabbed SSH terminals, integrated SFTP file browser, macro recorder, and multi-execution broadcast.",
        "category": "Developer",
        "compat_rating": "Gold",
        "compat_notes": "SSH, SFTP browser, and session manager run well under Wine.",
        "source_repo": "Winget",
        "installer_type": "msi",
        "silent_args": ["/qn", "/norestart"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win32",
        "version": "25.1",
        "size_hint": "31 MB",
        "accent": "#0EA5E9",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["mobaxterm"],
        "fallback_url": "",
    },

    # ── GAMING & MODDING ────────────────────────────────────────────────────
    {
        "id": "ModOrganizer2.ModOrganizer2",
        "winget_id": "ModOrganizer2.ModOrganizer2",
        "name": "Mod Organizer 2",
        "developer": "Mod Organizer 2 Team",
        "summary": "Virtual-filesystem mod manager for Skyrim, Fallout & Starfield",
        "description": "Keep your game folder spotless while managing hundreds of mods, load orders, LOOT sorting, and isolated profiles.",
        "category": "Gaming",
        "compat_rating": "Platinum",
        "compat_notes": "Runs in an isolated sandbox with VC++ 2022 for clean modding workflows.",
        "source_repo": "GitHub",
        "github_repo": "ModOrganizer2/modorganizer",
        "asset_regex": r"Mod\.Organizer-.*\.exe$",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": ["vcrun2022"],
        "recommend_isolated": True,
        "arch": "win64",
        "version": "2.5.2",
        "size_hint": "78 MB",
        "accent": "#6366F1",
        "thumb_motif": "gaming",
        "featured": False,
        "match_keywords": ["mod organizer", "modorganizer"],
        "fallback_url": "",
    },
    {
        "id": "NexusMods.Vortex",
        "winget_id": "NexusMods.Vortex",
        "name": "Vortex Mod Manager",
        "developer": "Nexus Mods",
        "summary": "Official Nexus Mods manager supporting 200+ PC games",
        "description": "Download, stage, sort, and resolve mod conflicts for Cyberpunk 2077, Baldur's Gate 3, Skyrim, Fallout, Stardew Valley, and more.",
        "category": "Gaming",
        "compat_rating": "Gold",
        "compat_notes": "Installs cleanly into an isolated Wine sandbox with .NET 4.8 + VC++ 2022.",
        "source_repo": "GitHub",
        "github_repo": "Nexus-Mods/Vortex",
        "asset_regex": r"vortex-setup-.*\.exe$",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": ["dotnet48", "vcrun2022"],
        "recommend_isolated": True,
        "arch": "win64",
        "version": "1.13.7",
        "size_hint": "118 MB",
        "accent": "#EA580C",
        "thumb_motif": "gaming",
        "featured": False,
        "match_keywords": ["vortex"],
        "fallback_url": "",
    },
    {
        "id": "Playnite.Playnite",
        "winget_id": "Playnite.Playnite",
        "name": "Playnite",
        "developer": "Josef Nemec",
        "summary": "Unified PC & emulator game library with rich metadata and themes",
        "description": "Unify Steam, GOG, Epic, itch.io, and retro emulator libraries into one customizable desktop or fullscreen controller interface.",
        "category": "Gaming",
        "compat_rating": "Gold",
        "compat_notes": "Isolated sandbox prefix with .NET 4.8 + DXVK for smooth library browsing.",
        "source_repo": "GitHub",
        "github_repo": "JosefNemec/Playnite",
        "asset_regex": r"Playnite.*\.exe$",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": ["dotnet48", "vcrun2022"],
        "recommend_isolated": True,
        "arch": "win32",
        "version": "10.36",
        "size_hint": "96 MB",
        "accent": "#7C3AED",
        "thumb_motif": "gaming",
        "featured": False,
        "match_keywords": ["playnite"],
        "fallback_url": "",
    },
    {
        "id": "CPUID.CPU-Z",
        "winget_id": "CPUID.CPU-Z",
        "name": "CPU-Z",
        "developer": "CPUID",
        "summary": "Classic processor, cache, and memory benchmark & hardware info tool",
        "description": "Inspect processor architecture, clock speeds, cache levels, and run quick single/multi-thread reference benchmarks.",
        "category": "Utilities",
        "compat_rating": "Gold",
        "compat_notes": "CPU info & benchmark tabs run cleanly in Wine; kernel sensor tabs are limited.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "2.15",
        "size_hint": "2.4 MB",
        "accent": "#7C3AED",
        "thumb_motif": "system",
        "featured": False,
        "match_keywords": ["cpu-z", "cpuz"],
        "fallback_url": "",
    },
    {
        "id": "voidtools.Everything",
        "winget_id": "voidtools.Everything",
        "name": "Everything",
        "developer": "voidtools",
        "summary": "Instant filename search engine with regex and folder indexing",
        "description": "Index folders and external drives for instantaneous as-you-type file search using wildcards, regex, size, and extension filters.",
        "category": "Utilities",
        "compat_rating": "Gold",
        "compat_notes": "Use Folder Indexing in Options > Indexes > Folders to index your Linux /home folders.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "1.4.1.1026",
        "size_hint": "1.8 MB",
        "accent": "#F59E0B",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["everything"],
        "fallback_url": "",
    },

    # ── SILVER TIER (USABLE WITH KNOWN MINOR CAVEATS) ───────────────────────
    {
        "id": "Celsys.ClipStudioPaint",
        "winget_id": "Celsys.ClipStudioPaint",
        "name": "Clip Studio Paint",
        "developer": "Celsys",
        "summary": "Illustration, manga, comics, and 2D animation studio",
        "description": "Professional pen-and-brush drawing workspace with vector ink layers, perspective rulers, 3D pose models, and cel animation timelines.",
        "category": "Creative",
        "compat_rating": "Silver",
        "compat_notes": "Drawing canvas, brushes, and layers work in an isolated prefix; the built-in Clip Studio Assets web login can occasionally require retry.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": [],
        "runtimes": ["vcrun2022", "webview2"],
        "recommend_isolated": True,
        "arch": "win64",
        "version": "3.2.0",
        "size_hint": "480 MB",
        "accent": "#64748B",
        "thumb_motif": "creative",
        "featured": False,
        "match_keywords": ["clip studio", "clipstudiopaint"],
        "fallback_url": "",
    },
    {
        "id": "LiteratureAndLatte.Scrivener",
        "winget_id": "LiteratureAndLatte.Scrivener",
        "name": "Scrivener",
        "developer": "Literature & Latte",
        "summary": "Long-form writing studio for novels, screenplays & research",
        "description": "Organize chapters on a virtual corkboard, keep research notes beside your draft, track word targets, and compile cleanly to ePub, DOCX, or PDF.",
        "category": "Productivity",
        "compat_rating": "Silver",
        "compat_notes": "Writing, binder organization, and compiling work reliably in an isolated prefix; occasional minor text-redraw or spellcheck quirks.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": ["vcrun2022", "corefonts"],
        "recommend_isolated": True,
        "arch": "win64",
        "version": "3.1.5.1",
        "size_hint": "158 MB",
        "accent": "#0284C7",
        "thumb_motif": "office",
        "featured": False,
        "match_keywords": ["scrivener"],
        "fallback_url": "",
    },
    {
        "id": "Foxit.FoxitReader",
        "winget_id": "Foxit.FoxitReader",
        "name": "Foxit PDF Reader",
        "developer": "Foxit Software",
        "summary": "Fast tabbed PDF viewer with markup, forms, and signing tools",
        "description": "Read, comment, highlight, fill interactive forms, and digitally sign PDF documents with a familiar ribbon toolbar.",
        "category": "Productivity",
        "compat_rating": "Silver",
        "compat_notes": "PDF viewing, printing, and annotations work cleanly; cloud account login and browser plugins are unavailable under Wine.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": ["vcrun2022", "corefonts"],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "2024.4",
        "size_hint": "195 MB",
        "accent": "#EA580C",
        "thumb_motif": "office",
        "featured": False,
        "match_keywords": ["foxit"],
        "fallback_url": "",
    },
    {
        "id": "JRiver.MediaCenter",
        "winget_id": "JRiver.MediaCenter",
        "name": "JRiver Media Center",
        "developer": "JRiver Inc.",
        "summary": "Audiophile media library, DSP studio, and theater hub",
        "description": "Manage massive local audio, video, and photo libraries with 64-bit audio DSP, parametric EQ, convolution filters, and rich metadata views.",
        "category": "Media",
        "compat_rating": "Silver",
        "compat_notes": "Core library management and audio playback work in an isolated prefix; some DLNA server and optical disc features vary.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/install", "/quiet"],
        "runtimes": ["vcrun2022", "corefonts"],
        "recommend_isolated": True,
        "arch": "win64",
        "version": "33.0.48",
        "size_hint": "52 MB",
        "accent": "#2563EB",
        "thumb_motif": "media",
        "featured": False,
        "match_keywords": ["jriver", "media center"],
        "fallback_url": "",
    },
    {
        "id": "AntibodySoftware.WizTree",
        "winget_id": "AntibodySoftware.WizTree",
        "name": "WizTree",
        "developer": "Antibody Software",
        "summary": "Rapid disk space analyzer with treemap and file-type breakdown",
        "description": "Visualize storage usage by folder, largest files, and file extensions with instant filtering and CSV export.",
        "category": "Utilities",
        "compat_rating": "Silver",
        "compat_notes": "Works well using standard folder scanning on Linux directories via Z:\\; direct NTFS MFT reading is Windows-only.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "4.24",
        "size_hint": "4.6 MB",
        "accent": "#0EA5E9",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["wiztree"],
        "fallback_url": "",
    },
    {
        "id": "CologneCodeCompany.XYplorer",
        "winget_id": "CologneCodeCompany.XYplorer",
        "name": "XYplorer",
        "developer": "Cologne Code Company",
        "summary": "Tabbed, scriptable Windows power file manager with dual panes",
        "description": "Fast multi-tab file explorer featuring color-coded tags, custom scripting, instant file search, and portable configuration.",
        "category": "Utilities",
        "compat_rating": "Silver",
        "compat_notes": "Browsing, tabs, scripting, and batch file ops work smoothly; minor preview-pane rendering quirks on some media formats.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win32",
        "version": "26.60",
        "size_hint": "7.5 MB",
        "accent": "#2563EB",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["xyplorer"],
        "fallback_url": "",
    },
    {
        "id": "MarekJasinski.FreeCommanderXE",
        "winget_id": "MarekJasinski.FreeCommanderXE",
        "name": "FreeCommander XE",
        "developer": "Marek Jasinski",
        "summary": "Dual-pane file manager with built-in viewer, splitter & archive tools",
        "description": "Feature-rich dual-panel explorer with folder comparison, batch renaming, checksum creation, and customizable toolbars.",
        "category": "Utilities",
        "compat_rating": "Silver",
        "compat_notes": "Dual-pane operations and folder sync work reliably; minor thumbnail-preview quirks on certain image formats.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/VERYSILENT", "/NORESTART"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win32",
        "version": "2025.921",
        "size_hint": "22 MB",
        "accent": "#0284C7",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["freecommander"],
        "fallback_url": "",
    },
    {
        "id": "FastCopy.FastCopy",
        "winget_id": "FastCopy.FastCopy",
        "name": "FastCopy",
        "developer": "SHIROUZU Hiroaki",
        "summary": "High-speed verified file copy, mirror sync, and wipe utility",
        "description": "Transfer massive folder trees with multi-threaded I/O, xxHash/SHA-256 verification, include/exclude filters, and diff mirroring.",
        "category": "Utilities",
        "compat_rating": "Silver",
        "compat_notes": "Standalone GUI copy/sync jobs run cleanly on Linux drives via Z:\\; Windows Explorer shell extensions do not apply.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/SILENT"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "5.8.1",
        "size_hint": "4.9 MB",
        "accent": "#0D9488",
        "thumb_motif": "utility",
        "featured": False,
        "match_keywords": ["fastcopy"],
        "fallback_url": "",
    },
    {
        "id": "AutoHotkey.AutoHotkey",
        "winget_id": "AutoHotkey.AutoHotkey",
        "name": "AutoHotkey v2",
        "developer": "AutoHotkey Foundation",
        "summary": "Windows macro, hotstring, and GUI automation scripting engine",
        "description": "Automate repetitive tasks, custom hotkeys, text expansion, and window macros inside your Wine Windows environment.",
        "category": "Utilities",
        "compat_rating": "Silver",
        "compat_notes": "Scripts and hotstrings automate Windows apps inside the same Wine prefix; does not hook native Linux Wayland windows.",
        "source_repo": "GitHub",
        "github_repo": "AutoHotkey/AutoHotkey",
        "asset_regex": r"AutoHotkey_2\..*_setup\.exe$",
        "installer_type": "exe",
        "silent_args": ["/silent"],
        "runtimes": [],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "2.0.19",
        "size_hint": "3.4 MB",
        "accent": "#16A34A",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["autohotkey"],
        "fallback_url": "",
    },
    {
        "id": "mRemoteNG.mRemoteNG",
        "winget_id": "mRemoteNG.mRemoteNG",
        "name": "mRemoteNG",
        "developer": "mRemoteNG Team",
        "summary": "Multi-tabbed remote connections manager for SSH, VNC & Telnet",
        "description": "Organize hundreds of server connections in folders with inherited credentials, tabbed terminals, and PuTTY integration.",
        "category": "Developer",
        "compat_rating": "Silver",
        "compat_notes": "Connection tree, SSH/PuTTY, and VNC tabs work with .NET 4.8; embedded ActiveX RDP sessions have quirks (use Remmina for RDP).",
        "source_repo": "GitHub",
        "github_repo": "mRemoteNG/mRemoteNG",
        "asset_regex": r"mRemoteNG-Installer-.*\.msi$",
        "installer_type": "msi",
        "silent_args": ["/qn", "/norestart"],
        "runtimes": ["dotnet48"],
        "recommend_isolated": False,
        "arch": "win64",
        "version": "1.77.3",
        "size_hint": "46 MB",
        "accent": "#4F46E5",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["mremoteng"],
        "fallback_url": "",
    },
    {
        "id": "LINQPad.LINQPad.8",
        "winget_id": "LINQPad.LINQPad.8",
        "name": "LINQPad 8",
        "developer": "Joseph Albahari",
        "summary": "Interactive C#, F# & VB .NET scratchpad and live SQL/EF query tool",
        "description": "Prototype C# snippets, inspect rich object graphs, run NuGet packages instantly, and query SQL databases with LINQ.",
        "category": "Developer",
        "compat_rating": "Silver",
        "compat_notes": "Runs in an isolated sandbox with VC++ 2022 + WebView2; occasional minor WPF redraw glitches on complex grids.",
        "source_repo": "Winget",
        "installer_type": "exe",
        "silent_args": ["/S"],
        "runtimes": ["vcrun2022", "webview2"],
        "recommend_isolated": True,
        "arch": "win64",
        "version": "8.7.6",
        "size_hint": "42 MB",
        "accent": "#7C3AED",
        "thumb_motif": "code",
        "featured": False,
        "match_keywords": ["linqpad"],
        "fallback_url": "",
    },
]

WINDOWS_CATALOG_BY_ID: dict[str, dict[str, Any]] = {
    item["id"].lower(): item for item in WINDOWS_COMPAT_CATALOG
}


def _http_json(url: str, timeout: float = 8.0) -> Any:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "GoshawkCondor/1.0 (+https://goshawk-os.com)",
            "Accept": "application/vnd.github+json, application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read(2 * 1024 * 1024).decode("utf-8", errors="ignore"))


def _http_text(url: str, timeout: float = 8.0) -> str:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "GoshawkCondor/1.0 (+https://goshawk-os.com)"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read(1024 * 1024).decode("utf-8", errors="ignore")


def _version_sort_key(ver: str) -> tuple[Any, ...]:
    parts: list[Any] = []
    for token in re.split(r"([0-9]+)", ver):
        if token.isdigit():
            parts.append((1, int(token)))
        elif token:
            parts.append((0, token.lower()))
    return tuple(parts)


def _github_web_release_assets(repo: str, timeout: float = 8.0) -> tuple[str, list[tuple[str, str]]]:
    """Resolve latest release tag and asset links via github.com web endpoints (no 60/hr API rate limit)."""
    req = urllib.request.Request(
        f"https://github.com/{repo}/releases/latest",
        headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) GoshawkCondor/1.0"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        final_url = resp.geturl()
    if "/releases/tag/" not in final_url:
        raise RuntimeError("No published latest release tag found")
    tag_part = final_url.split("/releases/tag/", 1)[1].split("?", 1)[0].strip("/")
    exp_url = f"https://github.com/{repo}/releases/expanded_assets/{tag_part}"
    req2 = urllib.request.Request(
        exp_url,
        headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) GoshawkCondor/1.0"},
    )
    with urllib.request.urlopen(req2, timeout=timeout) as resp2:
        html = resp2.read(2 * 1024 * 1024).decode("utf-8", errors="ignore")
    links = re.findall(r'href="(/[^"#]+/releases/download/[^"]+)"', html)
    assets: list[tuple[str, str]] = []
    seen: set[str] = set()
    for rel in links:
        full_url = "https://github.com" + rel
        if full_url in seen:
            continue
        seen.add(full_url)
        fname = urllib.parse.unquote(rel.split("/")[-1])
        assets.append((fname, full_url))
    return urllib.parse.unquote(tag_part).lstrip("vV"), assets


def _pick_github_asset(assets: list[tuple[str, str]], asset_regex: str, tag: str) -> dict[str, Any] | None:
    pattern = re.compile(asset_regex, re.IGNORECASE)
    for name, dl_url in assets:
        if name and dl_url.startswith("https://") and pattern.search(name):
            return {
                "url": dl_url,
                "filename": name,
                "version": tag,
                "sha256": None,
                "source": "GitHub Releases",
            }
    exe_candidates = [
        (name, dl_url) for name, dl_url in assets
        if name.lower().endswith((".exe", ".msi")) and dl_url.startswith("https://")
    ]
    if exe_candidates:
        exe_candidates.sort(
            key=lambda a: (
                0 if ("x64" in a[0].lower() or "64" in a[0].lower()) else 1,
                0 if ("setup" in a[0].lower() or "install" in a[0].lower()) else 1,
            )
        )
        best_name, best_url = exe_candidates[0]
        return {
            "url": best_url,
            "filename": best_name,
            "version": tag,
            "sha256": None,
            "source": "GitHub Releases",
        }
    return None


def _resolve_from_github_release(repo: str, asset_regex: str) -> tuple[dict[str, Any] | None, str | None]:
    # 1. Zero-rate-limit github.com web releases endpoint
    last_err: str | None = None
    try:
        tag, assets = _github_web_release_assets(repo, timeout=8.0)
        picked = _pick_github_asset(assets, asset_regex, tag)
        if picked:
            return picked, None
        last_err = f"GitHub release {tag} had no matching Windows installer asset"
    except urllib.error.HTTPError as e:
        last_err = f"GitHub web HTTP {e.code}"
    except Exception as e:
        last_err = str(e)

    # 2. Fallback to GitHub REST API
    try:
        data = _http_json(f"https://api.github.com/repos/{repo}/releases/latest", timeout=7.0)
        tag = str(data.get("tag_name") or "").lstrip("vV")
        api_assets = [
            (str(a.get("name") or ""), str(a.get("browser_download_url") or ""))
            for a in (data.get("assets") or [])
        ]
        picked = _pick_github_asset(api_assets, asset_regex, tag)
        if picked:
            return picked, None
    except urllib.error.HTTPError as e:
        last_err = f"GitHub API HTTP {e.code}" + (" (rate limited)" if e.code == 403 else "")
    except Exception as e:
        last_err = str(e)
    return None, last_err


def _parse_winget_installer_yaml(yaml_text: str, preferred_arch: str = "win64") -> dict[str, Any] | None:
    """Lightweight pure-Python parser for Microsoft winget-pkgs *.installer.yaml files."""
    entries: list[dict[str, str]] = []
    cur: dict[str, str] = {}
    in_installers = False
    top_silent = ""
    top_type = ""

    for raw_line in yaml_text.splitlines():
        line = raw_line.rstrip()
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue

        if not line.startswith(" ") and stripped.startswith("Installers:"):
            in_installers = True
            continue

        if not in_installers:
            if stripped.startswith("InstallerType:"):
                top_type = stripped.split(":", 1)[1].strip().strip("'\"")
            elif stripped.startswith("Silent:"):
                top_silent = stripped.split(":", 1)[1].strip().strip("'\"")
            continue

        if re.match(r"^\s*-\s+", line):
            if cur.get("InstallerUrl"):
                entries.append(cur)
            cur = {}
            after_dash = re.sub(r"^\s*-\s+", "", line, count=1)
            if ":" in after_dash:
                k, v = after_dash.split(":", 1)
                cur[k.strip()] = v.strip().strip("'\"")
        elif ":" in stripped:
            k, v = stripped.split(":", 1)
            k = k.strip()
            v = v.strip().strip("'\"")
            if k in ("Architecture", "InstallerUrl", "InstallerSha256", "InstallerType", "InstallerLocale", "Silent", "Scope"):
                if k not in cur or k == "InstallerUrl":
                    cur[k] = v

    if cur.get("InstallerUrl"):
        entries.append(cur)

    if not entries:
        return None

    want_arch = "x64" if preferred_arch == "win64" else "x86"

    def _score(e: dict[str, str]) -> tuple[int, int, int, int]:
        url = e.get("InstallerUrl", "")
        arch = e.get("Architecture", "").lower()
        itype = (e.get("InstallerType") or top_type).lower()
        locale = e.get("InstallerLocale", "").lower()
        is_https = 0 if url.startswith("https://") else 10
        bad_type = 5 if itype in ("msix", "appx", "store") or url.lower().endswith((".msix", ".appx", ".msixbundle")) else 0
        arch_rank = 0 if arch == want_arch else (1 if arch in ("x64", "x86", "neutral") else 3)
        locale_rank = 0 if (not locale or locale.startswith("en")) else 1
        return (is_https, bad_type, arch_rank, locale_rank)

    entries.sort(key=_score)
    best = entries[0]
    url = best.get("InstallerUrl", "")
    if not url.startswith("https://"):
        return None
    sha = best.get("InstallerSha256", "").strip()
    if not re.fullmatch(r"[0-9a-fA-F]{64}", sha):
        sha = ""
    return {
        "url": url,
        "sha256": sha.lower() if sha else None,
        "installer_type": (best.get("InstallerType") or top_type).lower(),
        "silent": best.get("Silent") or top_silent,
    }


def _winget_list_dir_web(rel_path: str, timeout: float = 8.0) -> list[dict[str, str]]:
    """List a directory in microsoft/winget-pkgs using GitHub's web JSON route (avoids 60/hr API rate limit)."""
    url = f"https://github.com/microsoft/winget-pkgs/tree/master/manifests/{urllib.parse.quote(rel_path)}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) GoshawkCondor/1.0",
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.loads(resp.read(2 * 1024 * 1024).decode("utf-8", errors="ignore"))
    items = (
        data.get("payload", {})
        .get("codeViewTreeRoute", {})
        .get("tree", {})
        .get("items", [])
    )
    out: list[dict[str, str]] = []
    for it in items:
        name = str(it.get("name") or "")
        ctype = str(it.get("contentType") or "")
        if name:
            out.append({"name": name, "type": "dir" if ctype == "directory" else "file"})
    return out


def _winget_list_dir_api(rel_path: str, timeout: float = 8.0) -> list[dict[str, str]]:
    items = _http_json(
        f"https://api.github.com/repos/microsoft/winget-pkgs/contents/manifests/{urllib.parse.quote(rel_path)}",
        timeout=timeout,
    )
    if not isinstance(items, list):
        return []
    out: list[dict[str, str]] = []
    for it in items:
        name = str(it.get("name") or "")
        if name:
            out.append({
                "name": name,
                "type": "dir" if it.get("type") == "dir" else "file",
                "download_url": str(it.get("download_url") or ""),
            })
    return out


def _resolve_from_winget_manifest(winget_id: str, preferred_arch: str = "win64") -> tuple[dict[str, Any] | None, str | None]:
    """Resolve the latest official installer URL & SHA-256 directly from microsoft/winget-pkgs."""
    parts = [p for p in winget_id.split(".") if p]
    if len(parts) < 2:
        return None, "Invalid Winget package identifier"
    first_letter = parts[0][0].lower()
    manifest_dir = "/".join([first_letter, *parts])

    last_err: str | None = None
    items: list[dict[str, str]] = []
    used_web = False
    try:
        items = _winget_list_dir_web(manifest_dir, timeout=8.0)
        used_web = True
    except urllib.error.HTTPError as e:
        last_err = f"Winget manifest HTTP {e.code}" + (" (package not in Winget)" if e.code == 404 else "")
        if e.code == 404:
            return None, last_err
    except Exception as e:
        last_err = str(e)

    if not items:
        try:
            items = _winget_list_dir_api(manifest_dir, timeout=8.0)
            used_web = False
        except urllib.error.HTTPError as e:
            last_err = (
                f"GitHub API HTTP {e.code}"
                + (" (package not in Winget)" if e.code == 404 else " (rate limited — wait a few minutes)" if e.code == 403 else "")
            )
            return None, last_err
        except Exception as e:
            return None, str(e)

    all_dirs = [it["name"] for it in items if it.get("type") == "dir"]
    # Filter to version directories (starts with digit or v+digit) so sub-packages like PlugIns/Lite/Inno are skipped
    ver_dirs = [d for d in all_dirs if re.match(r"^[vV]?\d", d)] or all_dirs
    if not ver_dirs:
        return None, "No version folders found in Winget manifest"
    ver_dirs.sort(key=_version_sort_key, reverse=True)

    for candidate_ver in ver_dirs[:3]:
        try:
            sub_path = f"{manifest_dir}/{candidate_ver}"
            files = _winget_list_dir_web(sub_path, timeout=8.0) if used_web else _winget_list_dir_api(sub_path, timeout=8.0)
            installer_yaml = next(
                (f for f in files if f["name"].endswith(".installer.yaml")),
                None,
            )
            if not installer_yaml:
                continue
            dl_url = installer_yaml.get("download_url") or (
                f"https://raw.githubusercontent.com/microsoft/winget-pkgs/master/manifests/"
                f"{urllib.parse.quote(manifest_dir)}/{urllib.parse.quote(candidate_ver)}/{urllib.parse.quote(installer_yaml['name'])}"
            )
            yaml_text = _http_text(dl_url, timeout=8.0)
            parsed = _parse_winget_installer_yaml(yaml_text, preferred_arch=preferred_arch)
            if not parsed:
                last_err = f"No HTTPS desktop installer found in Winget manifest v{candidate_ver}"
                continue
            parsed_url = urllib.parse.urlparse(parsed["url"])
            fname = os.path.basename(parsed_url.path) or f"{winget_id}.exe"
            return {
                "url": parsed["url"],
                "filename": urllib.parse.unquote(fname),
                "version": candidate_ver,
                "sha256": parsed.get("sha256"),
                "silent": parsed.get("silent") or "",
                "source": "Microsoft Winget",
            }, None
        except Exception as e:
            last_err = str(e)
            continue

    return None, last_err or "No compatible installer manifest found in Winget"


def resolve_windows_installer(entry: dict[str, Any]) -> dict[str, Any]:
    """Resolve the best live HTTPS installer URL for a curated or Winget Windows app."""
    preferred_arch = str(entry.get("arch") or "win64")
    errors: list[str] = []

    # 1. Direct GitHub Releases (fast, reliable, zero manifest indirection)
    gh_repo = str(entry.get("github_repo") or "").strip()
    if gh_repo:
        res, err = _resolve_from_github_release(gh_repo, str(entry.get("asset_regex") or r"\.(exe|msi)$"))
        if res:
            return res
        if err:
            errors.append(err)

    # 2. Official Microsoft Winget manifest repository (with SHA-256 verification)
    winget_id = str(entry.get("winget_id") or entry.get("id") or "").strip()
    if winget_id and WINGET_ID_RE.match(winget_id):
        res, err = _resolve_from_winget_manifest(winget_id, preferred_arch=preferred_arch)
        if res:
            return res
        if err:
            errors.append(err)

    # 3. Verified official direct fallback URL
    fallback_url = str(entry.get("fallback_url") or "").strip()
    if fallback_url.startswith("https://"):
        fname = os.path.basename(urllib.parse.urlparse(fallback_url).path) or f"{winget_id}.exe"
        return {
            "url": fallback_url,
            "filename": urllib.parse.unquote(fname),
            "version": str(entry.get("version") or "Latest"),
            "sha256": None,
            "source": "Official Direct",
        }

    reason = "; ".join(errors) if errors else "No reachable download source"
    raise RuntimeError(
        f"Could not resolve a live installer URL for {entry.get('name', winget_id)} ({reason})."
    )


def _load_winapps_installed() -> dict[str, dict[str, Any]]:
    reg = Path.home() / ".local/share/goshawk-winapps/installed_apps.json"
    if not reg.is_file():
        return {}
    try:
        raw = json.loads(reg.read_text(encoding="utf-8"))
        return raw if isinstance(raw, dict) else {}
    except Exception:
        return {}


def _load_store_map(data_dir: Path) -> dict[str, dict[str, Any]]:
    p = data_dir / "winapps_store.json"
    if not p.is_file():
        return {}
    try:
        raw = json.loads(p.read_text(encoding="utf-8"))
        return raw if isinstance(raw, dict) else {}
    except Exception:
        return {}


def _save_store_map(data_dir: Path, mapping: dict[str, dict[str, Any]]) -> None:
    p = data_dir / "winapps_store.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(mapping, indent=2), encoding="utf-8")


def _match_installed_winapp(
    entry: dict[str, Any],
    installed_winapps: dict[str, dict[str, Any]],
    store_map: dict[str, dict[str, Any]],
) -> tuple[str | None, dict[str, Any] | None]:
    # 1. Exact store tracking match
    tracked = store_map.get(entry["id"])
    if isinstance(tracked, dict):
        slug = str(tracked.get("slug") or "")
        if slug and slug in installed_winapps:
            return slug, installed_winapps[slug]

    # 2. Keyword match against goshawk-winexec installed registry
    keywords = [str(k).lower() for k in (entry.get("match_keywords") or [entry["name"].lower()])]
    for slug, info in installed_winapps.items():
        if not isinstance(info, dict):
            continue
        haystack = " ".join([
            slug.lower(),
            str(info.get("name") or "").lower(),
            str(info.get("target") or "").lower(),
        ])
        if any(kw and kw in haystack for kw in keywords):
            return slug, info
    return None, None


def get_windows_store_catalog(data_dir: Path) -> list[dict[str, Any]]:
    installed_winapps = _load_winapps_installed()
    store_map = _load_store_map(data_dir)
    out: list[dict[str, Any]] = []
    for item in WINDOWS_COMPAT_CATALOG:
        slug, winfo = _match_installed_winapp(item, installed_winapps, store_map)
        desktop_id = Path(str(winfo.get("desktop") or "")).name if winfo and winfo.get("desktop") else ""
        desktop_path = str(winfo.get("desktop") or "") if winfo else ""
        out.append({
            "id": item["id"],
            "winget_id": item["winget_id"],
            "name": item["name"],
            "developer": item["developer"],
            "summary": item["summary"],
            "description": item["description"],
            "category": item["category"],
            "source": "windows",
            "source_repo": item["source_repo"],
            "compat_rating": item["compat_rating"],
            "compat_notes": item["compat_notes"],
            "runtimes": list(item.get("runtimes") or []),
            "recommend_isolated": bool(item.get("recommend_isolated", False)),
            "arch": item.get("arch", "win64"),
            "silent_supported": bool(item.get("silent_args")),
            "version": item["version"],
            "size_hint": item["size_hint"],
            "accent": item["accent"],
            "thumb_motif": item["thumb_motif"],
            "featured": bool(item.get("featured", False)),
            "installed": bool(slug),
            "installed_slug": slug,
            "desktop_id": desktop_id,
            "desktop_path": desktop_path,
        })
    return out


def search_winget_live_packages(query: str, limit: int = 12) -> list[dict[str, Any]]:
    """Query public Winget index (winget.run) for additional Windows packages beyond the curated list."""
    q = query.strip()
    if len(q) < 2:
        return []
    try:
        url = f"https://api.winget.run/v2/packages?query={urllib.parse.quote(q)}&take={limit}"
        data = _http_json(url, timeout=5.0)
        pkgs = data.get("Packages") or []
        results: list[dict[str, Any]] = []
        for p in pkgs:
            wid = str(p.get("Id") or "").strip()
            if not wid or wid.lower() in WINDOWS_CATALOG_BY_ID:
                continue
            latest = p.get("Latest") or {}
            name = str(latest.get("Name") or wid)
            publisher = str(latest.get("Publisher") or wid.split(".")[0])
            desc = str(latest.get("Description") or "Windows package from Microsoft Winget repository.")
            versions = p.get("Versions") or []
            ver = str(versions[0] if versions else "Latest")
            results.append({
                "id": wid,
                "winget_id": wid,
                "name": name,
                "developer": publisher,
                "summary": desc[:140],
                "description": desc,
                "category": "Utilities",
                "source": "windows",
                "source_repo": "Winget",
                "compat_rating": "Community",
                "compat_notes": "Resolved live from Microsoft Winget. Not pre-tested — runs via Goshawk Seamless Runner (isolated sandbox recommended).",
                "runtimes": [],
                "recommend_isolated": True,
                "arch": "win64",
                "silent_supported": True,
                "version": ver,
                "size_hint": "Winget",
                "accent": "#0EA5E9",
                "thumb_motif": "utility",
                "featured": False,
                "installed": False,
                "installed_slug": None,
                "desktop_id": "",
                "desktop_path": "",
            })
        return results
    except Exception:
        return []


def install_windows_store_app(
    *,
    package_id: str,
    display_name: str,
    silent: bool,
    isolated: bool | None,
    data_dir: Path,
    cache_dir: Path,
    log_cb: Callable[[str, str | None], None],
    run_cmd_cb: Callable[[list[str]], int],
) -> tuple[bool, str]:
    """Download, verify, prepare runtimes, and install a Windows Store app via goshawk-winexec."""
    winexec_bin = shutil.which("goshawk-winexec") or (
        "/usr/local/bin/goshawk-winexec" if Path("/usr/local/bin/goshawk-winexec").is_file() else None
    )
    if not winexec_bin:
        return False, "Goshawk Seamless Windows Runner (/usr/local/bin/goshawk-winexec) is not installed."

    entry = WINDOWS_CATALOG_BY_ID.get(package_id.lower())
    if entry is None:
        if not WINGET_ID_RE.match(package_id):
            return False, "Invalid Winget package identifier."
        entry = {
            "id": package_id,
            "winget_id": package_id,
            "name": display_name or package_id,
            "arch": "win64",
            "silent_args": [],
            "runtimes": [],
            "recommend_isolated": True,
            "match_keywords": [package_id.split(".")[-1].lower()],
        }

    app_name = display_name or str(entry["name"])
    use_isolated = bool(entry.get("recommend_isolated", False)) if isolated is None else bool(isolated)
    arch = str(entry.get("arch") or "win64")

    # 1. Resolve live installer URL
    log_cb(f"Resolving latest Windows installer for {app_name} ({entry['winget_id']})…", f"Resolving {app_name}…")
    resolved = resolve_windows_installer(entry)
    dl_url = str(resolved["url"])
    if not dl_url.startswith("https://"):
        return False, "Blocked non-HTTPS installer download URL."

    raw_fname = os.path.basename(str(resolved.get("filename") or f"{package_id}.exe"))
    safe_fname = re.sub(r"[^a-zA-Z0-9._+-]", "_", raw_fname).lstrip(".") or f"{package_id}.exe"
    dl_dir = cache_dir / "win-downloads"
    dl_dir.mkdir(parents=True, exist_ok=True)
    dest_file = (dl_dir / safe_fname).resolve()
    if not dest_file.is_relative_to(dl_dir.resolve()):
        return False, "Invalid installer download path."

    log_cb(
        f"Source: {resolved.get('source', 'Winget')} · Version {resolved.get('version', 'Latest')}",
        f"Downloading {app_name}…",
    )
    log_cb(f"Downloading {dl_url}", None)

    # 2. Stream download with SHA-256 hashing
    hasher = hashlib.sha256()
    req = urllib.request.Request(
        dl_url,
        headers={"User-Agent": "GoshawkCondor/1.0 (+https://goshawk-os.com)"},
    )
    total_bytes = 0
    downloaded = 0
    last_pct_logged = -1
    with urllib.request.urlopen(req, timeout=60) as resp:
        total_bytes = int(resp.headers.get("Content-Length") or "0")
        with dest_file.open("wb") as fh:
            while True:
                chunk = resp.read(262144)
                if not chunk:
                    break
                fh.write(chunk)
                hasher.update(chunk)
                downloaded += len(chunk)
                if total_bytes > 0:
                    pct = int((downloaded * 100) / total_bytes)
                    if pct >= last_pct_logged + 20 or pct == 100:
                        last_pct_logged = pct
                        log_cb(
                            f"Downloaded {downloaded / (1024 * 1024):.1f} MB / {total_bytes / (1024 * 1024):.1f} MB ({pct}%)",
                            f"Downloading {app_name} ({pct}%)…",
                        )

    if downloaded < 16 * 1024:
        dest_file.unlink(missing_ok=True)
        return False, "Downloaded installer file was unexpectedly small or empty."

    # 3. Verify SHA-256 if Winget manifest provided one
    expected_sha = resolved.get("sha256")
    actual_sha = hasher.hexdigest().lower()
    if expected_sha:
        if actual_sha != str(expected_sha).lower():
            dest_file.unlink(missing_ok=True)
            return False, f"SHA-256 checksum mismatch for {safe_fname}. Download aborted for safety."
        log_cb(f"Verified SHA-256 checksum ({actual_sha[:16]}…)", "Checksum verified")

    # 4. Validate Windows binary magic bytes (PE MZ, MSI OLE, or ZIP PK)
    magic = dest_file.read_bytes()[:4]
    is_pe = magic[:2] == b"MZ"
    is_msi = magic == b"\xd0\xcf\x11\xe0"
    is_zip = magic[:2] == b"PK"
    if not (is_pe or is_msi or is_zip):
        dest_file.unlink(missing_ok=True)
        return False, f"Downloaded file ({safe_fname}) is not a valid Windows installer (.exe/.msi/.zip)."

    # 5. Pre-install required runtimes automatically
    runtimes = list(entry.get("runtimes") or [])
    runtime_flag_map = {
        "vcrun2022": "--install-vcrun",
        "dotnet48": "--install-dotnet48",
        "webview2": "--install-webview2",
        "corefonts": "--install-corefonts",
    }
    for rt in runtimes:
        flag = runtime_flag_map.get(rt)
        if flag:
            log_cb(f"Preparing Windows runtime: {rt}…", f"Preparing {rt}…")
            run_cmd_cb([winexec_bin, flag])

    before_winapps = set(_load_winapps_installed().keys())

    # 6. If the downloaded archive is a ZIP containing an installer or portable .exe
    installer_target = dest_file
    if is_zip:
        extract_dir = dl_dir / f"extract-{re.sub(r'[^a-zA-Z0-9_-]', '-', package_id.lower())}"
        if extract_dir.exists():
            shutil.rmtree(extract_dir, ignore_errors=True)
        extract_dir.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(dest_file, "r") as zf:
            res_root = extract_dir.resolve()
            for member in zf.infolist():
                target_p = (res_root / member.filename).resolve()
                if not target_p.is_relative_to(res_root):
                    return False, "Blocked unsafe path inside Windows zip archive."
            zf.extractall(res_root)
        candidates = sorted(
            [p for p in extract_dir.rglob("*") if p.is_file() and p.suffix.lower() in (".exe", ".msi")],
            key=lambda p: (0 if any(k in p.name.lower() for k in ("setup", "install")) else 1, len(p.parts)),
        )
        if not candidates:
            return False, "No .exe or .msi executable found inside downloaded Windows archive."
        installer_target = candidates[0]

    # 7. Run installer via Goshawk Seamless Windows Runner
    cmd = [winexec_bin]
    if use_isolated:
        cmd.append("--isolated")
    if arch in ("win32", "win64"):
        cmd.extend(["--arch", arch])
    cmd.append(str(installer_target))

    # Append silent flags when Silent Install mode is enabled
    silent_args = list(entry.get("silent_args") or [])
    if not silent_args and resolved.get("silent"):
        # Parse safe single-token switches from Winget manifest
        silent_args = [tok for tok in str(resolved["silent"]).split() if re.fullmatch(r"[A-Za-z0-9/=_.-]+", tok)]
    if silent and silent_args:
        cmd.extend(silent_args)
        log_cb(
            f"Running silent Windows installer via Goshawk Seamless Runner ({' '.join(silent_args)})…",
            f"Installing {app_name}…",
        )
    else:
        log_cb(
            f"Launching {app_name} installer via Goshawk Seamless Runner…",
            f"Running {app_name} setup…",
        )

    rc = run_cmd_cb(cmd)

    # 8. Record newly registered Windows app slug so Condor tracks Installed/Open/Uninstall state
    after_winapps = _load_winapps_installed()
    new_slugs = [s for s in after_winapps.keys() if s not in before_winapps]
    matched_slug = new_slugs[0] if new_slugs else None
    if not matched_slug:
        matched_slug, _ = _match_installed_winapp(entry, after_winapps, _load_store_map(data_dir))
    if matched_slug:
        smap = _load_store_map(data_dir)
        smap[entry["id"]] = {
            "slug": matched_slug,
            "version": str(resolved.get("version") or entry.get("version") or "Latest"),
            "name": app_name,
        }
        _save_store_map(data_dir, smap)

    if rc == 0:
        return True, f"Installed {app_name} (Windows App) & added to All Apps."
    return False, f"Windows installer exited with status {rc}."
