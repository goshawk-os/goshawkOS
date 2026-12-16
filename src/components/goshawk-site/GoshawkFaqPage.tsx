import React, { useState } from 'react';
import { HelpCircle, ChevronDown, MessageSquare, Download, ArrowRight } from 'lucide-react';
import type { GoshawkPageId } from './types';

interface GoshawkFaqPageProps {
  onNavigate: (page: GoshawkPageId) => void;
}

const FAQ_ITEMS = [
  {
    q: 'Is Goshawk OS completely free to download and use?',
    a: 'Yes. Goshawk OS is free, open-source Linux with no license keys, no subscriptions, no ads, and no forced cloud accounts.',
  },
  {
    q: 'Can I keep Windows 11 installed alongside Goshawk OS?',
    a: 'Yes. During installation, Calamares offers an "Install alongside" option that installs Goshawk OS into free space and creates a clean boot menu so you can choose Windows or Goshawk OS each time you start your PC.',
  },
  {
    q: 'Will my Steam and PC games work on Goshawk OS?',
    a: 'Thousands of Windows PC games run smoothly through Steam Proton, Gamescope, GameMode, and Vulkan drivers that come pre-configured out of the box. Note that some competitive multiplayer games using kernel-level Windows anti-cheat may still require Windows.',
  },
  {
    q: 'Does Goshawk OS include a Windows App Store?',
    a: 'Yes. Open Condor App Manager and select the Windows Apps tab to browse 46 curated Platinum, Gold, and Silver Wine-verified Windows apps—including Notepad++, foobar2000, Mp3tag, 7-Zip, IrfanView, Paint.NET, HeidiSQL, Mod Organizer 2, Scrivener, Clip Studio Paint, and WizTree—plus optional live search across Microsoft Winget. Condor downloads official installers with SHA-256 verification, prepares required runtimes (VC++ 2022, .NET 4.8, WebView2, Corefonts), and supports batch installs and isolated sandboxes.',
  },
  {
    q: 'Can I install Windows .exe or .msi programs directly on Goshawk OS?',
    a: 'Yes. For supported Windows desktop programs, simply double-click any .exe or .msi file in Dolphin just like on Windows (or right-click to install into an isolated sandbox). Goshawk OS handles Wine, DXVK/VKD3D Vulkan graphics, PipeWire audio, CUPS printing, and HiDPI scaling silently in the background, then places the app straight into All Apps with matching dock icons and Dolphin Open With support. For standalone portable .exe apps, right-click the file and choose "Pin Portable App to All Apps."',
  },
  {
    q: 'What if I need Adobe Creative Cloud, Microsoft 365, or a specialized Windows 11 program?',
    a: 'For heavy proprietary suites or hardware-locked utilities that cannot run in Wine on any Linux distro, use Mockingbird VM Studio—Goshawk OS’s built-in hardware-accelerated KVM/QEMU Windows 11 VM with FreeRDP Coherence mode. Individual Windows 11 app windows float seamlessly alongside your Linux apps, complete with a native Windows Start Menu widget on your dock, shared folders, clipboard sync, and right-click "Open in Mockingbird" support.',
  },
  {
    q: 'Does Goshawk OS work with NVIDIA, AMD, and Intel graphics cards?',
    a: 'Yes. The installer automatically detects your GPU and configures NVIDIA Open kernel drivers, AMD RADV Mesa drivers, or Intel ANV Vulkan drivers automatically.',
  },
  {
    q: 'How do I install Linux apps on Goshawk OS?',
    a: 'Open Condor App Manager from the taskbar or App Launcher. You can browse and install native packages, Flatpak apps, or drop any downloaded .AppImage file directly into Condor to integrate it cleanly into your menu.',
  },
  {
    q: 'Can I switch between the classic taskbar layout and the Coast dock layout?',
    a: 'Yes. Open Goshawk Settings → Themes & Appearance and choose Goshawk Dark, Goshawk Light, Goshawk Coast Dark, Goshawk Coast Light, or Goshawk Prism Neon. Switching takes just a few seconds and updates your panel, theme-matched icons, blur, and wallpaper together.',
  },
  {
    q: 'What browser and media player come preinstalled?',
    a: 'Goshawk OS ships with Aegis Browser (zero-telemetry Chromium with built-in tracker shielding) and Raven Media Player (universal obsidian-glass player powered by embedded libmpv & FFmpeg for MKV, MP4, HEVC, AV1, FLAC, and streams). Their underlying Chromium and mpv engines are hidden cleanly from menus so you only ever see Aegis and Raven.',
  },
  {
    q: 'Do I have to use the terminal?',
    a: 'No. Everyday tasks — installing apps, running updates, switching themes, cleaning disk space, and configuring hardware — all have clean graphical tools. The terminal is always there if you want it.',
  },
];

export const GoshawkFaqPage: React.FC<GoshawkFaqPageProps> = ({ onNavigate }) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
          <HelpCircle className="w-4 h-4" />
          Frequently Asked Questions
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Answers for Windows &amp; Linux switchers
        </h1>
        <p className="text-base text-slate-400 leading-relaxed">
          Everything you need to know about trying Goshawk OS, gaming, hardware compatibility, and
          keeping your existing files safe.
        </p>
      </div>

      <div className="space-y-3">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className={`rounded-2xl border transition-colors ${
                isOpen
                  ? 'border-blue-500/40 bg-[#0d1628]'
                  : 'border-white/10 bg-[#0b1220] hover:border-white/20'
              }`}
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left"
              >
                <span className="text-base font-semibold text-white">{item.q}</span>
                <ChevronDown
                  className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180 text-blue-300' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-6 pb-5 text-sm text-slate-300 leading-relaxed border-t border-white/5 pt-3">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0c1322] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Still have a question?</h2>
          <p className="text-sm text-slate-400 mt-1">
            Post in the Goshawk OS Support Forum or grab the Live USB to test on your PC.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('forum')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold border border-white/10 transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            Ask the Forum
          </button>
          <button
            type="button"
            onClick={() => onNavigate('download')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors"
          >
            <Download className="w-4 h-4" />
            Download ISO
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
