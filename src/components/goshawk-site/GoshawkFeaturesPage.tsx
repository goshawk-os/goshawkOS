import React from 'react';
import {
  Cpu,
  Gamepad2,
  Layers,
  Package,
  ShieldCheck,
  Sparkles,
  Sliders,
  HardDrive,
  Monitor,
  Music,
  FolderOpen,
  Bot,
  Download,
  ArrowRight,
  CheckCircle2,
  Globe,
  PlayCircle,
} from 'lucide-react';
import type { GoshawkPageId } from './types';

interface GoshawkFeaturesPageProps {
  onNavigate: (page: GoshawkPageId) => void;
}

const SUITE_APPS = [
  {
    name: 'Aegis Browser',
    tag: 'Zero-Telemetry Browser',
    icon: Globe,
    accent: 'text-sky-300 bg-sky-500/15 border-sky-500/25',
    summary:
      'Hardened, zero-telemetry web browser with built-in native C++ tracker blocking, URL tracking stripper, and clean single-icon dock grouping.',
    highlights: [
      '166 native tracker rules & 35 URL tracking parameters stripped',
      'Full Aegis UI branding & single-icon dock grouping across desktops',
      'Theme-matched icons across Goshawk, Coast & Prism',
    ],
  },
  {
    name: 'Raven Media Player',
    tag: 'Universal Media Player',
    icon: PlayCircle,
    accent: 'text-purple-300 bg-purple-500/15 border-purple-500/25',
    summary:
      'Sleek obsidian-glass player powered by embedded libmpv OpenGL rendering & FFmpeg—plays MKV, MP4, HEVC, AV1, FLAC, Opus, and network streams effortlessly.',
    highlights: [
      'Embedded OpenGL video surface (never spawns separate mpv windows)',
      '10-band Audio EQ, chapter scrub bar, A-B loop & subtitle sync',
      'Underlying mpv hidden cleanly; theme-matched icons across all 5 looks',
    ],
  },
  {
    name: 'Condor App Manager',
    tag: 'Linux + Windows Store',
    icon: Package,
    accent: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/25',
    summary:
      'Install and update native Arch/CachyOS packages, Flatpaks, .AppImage bundles, and 46+ Wine-verified Windows apps resolved live from Microsoft Winget & GitHub Releases.',
    highlights: [
      'Curated Platinum, Gold & Silver Windows apps with SHA-256 verification',
      'Multi-select batch installs, silent mode & automatic runtime prep',
      'Optional live Winget search plus automatic .AppImage menu integration',
    ],
  },
  {
    name: 'Seamless Windows Runner',
    tag: 'Double-Click .exe / .msi',
    icon: Layers,
    accent: 'text-sky-300 bg-sky-500/15 border-sky-500/25',
    summary:
      'Double-click supported Windows .exe and .msi installers just like on Windows. Goshawk prepares DXVK/VKD3D, VC++ 2022, .NET 4.8, and WebView2 quietly in the background.',
    highlights: [
      'Zero Wine/Bottles setup popups — plus per-app isolated sandboxes',
      'Automatic All Apps icons, KWin dock matching & Dolphin Open With',
      'Right-click portable .exe files to pin straight to All Apps',
    ],
  },
  {
    name: 'Mockingbird VM Studio',
    tag: 'KVM/QEMU & Coherence',
    icon: Monitor,
    accent: 'text-blue-300 bg-blue-500/15 border-blue-500/25',
    summary:
      'Hardware-accelerated KVM/QEMU virtual machine studio for Windows 11 & Linux guests with TPM 2.0, SPICE display, Coherence mode, qcow2 snapshots, and a native Windows Start widget.',
    highlights: [
      'One-click Windows 11 UEFI + TPM 2.0 & Linux VM setup wizard',
      'Fast SPICE remote-viewer display, Coherence mode & clipboard sync',
      'Instant qcow2 snapshots and native KDE Plasma Windows Start Menu widget',
    ],
  },
  {
    name: 'Vulture PC Cleaner',
    tag: 'Storage & Health',
    icon: HardDrive,
    accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/25',
    summary:
      'Keep SSD space spotless by safely clearing pacman caches, orphaned packages, browser caches, and temporary logs in one click.',
    highlights: [
      'Preview exact space savings before cleaning',
      'Safe Btrfs snapshot awareness and journal trim',
      'Zero background bloat or nagging popups',
    ],
  },
  {
    name: 'Goshawk Settings & Themes',
    tag: '5 Curated Desktop Themes',
    icon: Sliders,
    accent: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/25',
    summary:
      'Switch instantly between Goshawk Dark, Goshawk Light, Coast Dark, Coast Light, and Prism Neon—including dock layout, icons, and wallpapers.',
    highlights: [
      'Classic bottom taskbar or Coast floating dock + top menu bar',
      'Live theme switcher updates Plasma, Kvantum, Aurorae, and wallpapers',
      'Theme-matched native icons for Aegis, Raven, Condor, and every app',
    ],
  },
  {
    name: 'Merlin Assistant',
    tag: 'Guided Desktop Helper',
    icon: Bot,
    accent: 'text-violet-300 bg-violet-500/15 border-violet-500/25',
    summary:
      'Built-in local desktop helper for troubleshooting Linux commands, finding settings, and helping Windows switchers feel at home fast.',
    highlights: [
      'Explains commands clearly before running anything',
      'Quick links to drivers, displays, audio, and dual-boot fixes',
      'Respects your privacy with opt-in usage',
    ],
  },
  {
    name: 'Dolphin & Lyrebird',
    tag: 'Files & Music',
    icon: Music,
    accent: 'text-amber-300 bg-amber-500/15 border-amber-500/25',
    summary:
      'Pair KDE Dolphin as your default file manager with Lyrebird Music for fast file management, local media playback, and library organization.',
    highlights: [
      'Tabbed browsing, split view, instant search, and Places sidebar in Dolphin',
      'Gapless FLAC, MP3, Ogg, and Opus playback in Lyrebird',
      'Native KDE Plasma 6 media controls & tray integration',
    ],
  },
];

const CORE_PILLARS = [
  {
    icon: Cpu,
    title: 'CachyOS BORE + scx_lavd Kernel',
    body: 'Compiled with x86-64-v3 optimizations and responsive desktop scheduling so apps launch snappily even under heavy CPU load.',
  },
  {
    icon: Gamepad2,
    title: 'Gaming Ready Out of the Box',
    body: 'Steam, Proton, Gamescope, GameMode, MangoHud, and Vulkan drivers (NVIDIA Open, AMD RADV, Intel ANV) are configured automatically.',
  },
  {
    icon: Layers,
    title: 'KDE Plasma 6 Wayland Polish',
    body: 'Fractional display scaling, variable refresh rate (FreeSync / G-Sync), HDR support, and silky frosted-glass desktop blur.',
  },
  {
    icon: ShieldCheck,
    title: 'Zero Telemetry & Ads',
    body: 'No forced online accounts, no lock-screen promotions, no surprise reboots, and full local ownership of your files and updates.',
  },
];

export const GoshawkFeaturesPage: React.FC<GoshawkFeaturesPageProps> = ({ onNavigate }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      {/* Header */}
      <div className="max-w-3xl space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
          <Sparkles className="w-4 h-4" />
          What&apos;s Included
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          A complete desktop suite built for speed, gaming, and daily calm
        </h1>
        <p className="text-base sm:text-lg text-slate-400 leading-relaxed">
          Goshawk OS pairs a high-performance Arch &amp; CachyOS foundation with native desktop
          tools designed so you never have to fight your operating system.
        </p>
      </div>

      {/* Core Pillars */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {CORE_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-3"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-300">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-white">{pillar.title}</h2>
              <p className="text-sm text-slate-400 leading-relaxed">{pillar.body}</p>
            </div>
          );
        })}
      </div>

      {/* Three-Layer Windows Compatibility Spotlight */}
      <div className="rounded-2xl border border-sky-500/25 bg-[#0b1220] p-7 sm:p-9 space-y-7">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold text-sky-400">
              Best-in-Class Windows Compatibility
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Three built-in ways to run your Windows software—without fighting Wine
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-400 leading-relaxed">
              Most Linux distributions stop at a bare Wine install. Goshawk OS combines a curated
              Winget-backed Windows App Store, silent double-click installer integration, and a full
              KVM Windows 11 Coherence VM so every workflow has a clean path.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('download')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-sky-400 hover:text-sky-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Download Goshawk OS</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2 border-t border-white/10">
          <div className="space-y-2.5 pt-4">
            <h3 className="text-base font-bold text-white">01. Condor Windows App Store</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Browse 46 live-verified Platinum, Gold, and Silver Windows apps—plus live Winget
              search. Install with SHA-256 verification, batch queues, silent switches, and
              automatic VC++ 2022, .NET 4.8, WebView2, and Corefonts setup.
            </p>
          </div>
          <div className="space-y-2.5 pt-4">
            <h3 className="text-base font-bold text-white">02. Seamless .exe &amp; .msi Runner</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Double-click any Windows installer in Dolphin or pin standalone portable{' '}
              <code className="font-mono text-slate-200">.exe</code> utilities straight into All
              Apps. Includes DXVK/VKD3D Vulkan graphics, PipeWire audio, CUPS printing, and per-app
              isolated sandboxes.
            </p>
          </div>
          <div className="space-y-2.5 pt-4">
            <h3 className="text-base font-bold text-white">03. Mockingbird VM Studio</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              For Adobe Creative Cloud, Microsoft 365 desktop, or hardware-locked tools, Mockingbird
              runs full Windows 11 or Linux KVM virtual machines with TPM 2.0, SPICE display,
              Coherence mode, instant snapshots, and a native KDE Plasma Windows Start Menu widget.
            </p>
          </div>
        </div>
      </div>

      {/* Native Goshawk Suite */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400 mb-2">
              Native Desktop Suite
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Purpose-built apps, zero terminal guesswork
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200 transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            Try the interactive desktop simulator
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {SUITE_APPS.map((app) => {
            const Icon = app.icon;
            return (
              <div
                key={app.name}
                className="rounded-2xl border border-white/10 bg-[#0c1322] p-6 flex flex-col justify-between gap-5 hover:border-white/20 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center ${app.accent}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[12px] font-medium text-slate-400">
                      {app.tag}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{app.name}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{app.summary}</p>
                </div>

                <ul className="space-y-2 pt-3 border-t border-white/10">
                  {app.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="rounded-2xl border border-blue-500/25 bg-gradient-to-r from-blue-600/15 via-[#0c1528] to-cyan-500/15 p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold text-white">Ready to experience Goshawk OS?</h2>
          <p className="text-sm text-slate-300">
            Download the live ISO or test Goshawk OS safely from a USB drive today.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('download')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors"
          >
            <Download className="w-4 h-4" />
            Download ISO
          </button>
          <button
            type="button"
            onClick={() => onNavigate('install')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/15 transition-colors"
          >
            Read Install Guide
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
