import React, { useState } from 'react';
import {
  ArrowRight,
  Download,
  Monitor,
  Sliders,
  ShieldCheck,
  Layers,
  BookOpen,
  MessageSquare,
  Check,
  ShoppingBag,
  Usb,
  Gamepad2,
} from 'lucide-react';
import { GoshawkOSLivePreview } from '../GoshawkOSLivePreview';
import heroWorkstationImg from '../../assets/images/apexos_hero_desktop_1795349998610.jpg';
import gamingRigImg from '../../assets/images/calamares_slide_gaming_1795182150295.jpg';
import themesShowcaseImg from '../../assets/images/apexos_themes_showcase_1795349998654.jpg';
import type { GoshawkPageId, GoshawkReleaseInfo } from './types';

interface GoshawkHomePageProps {
  releaseInfo: GoshawkReleaseInfo;
  onNavigate: (page: GoshawkPageId, threadId?: string | null) => void;
}

type WinCompatLayerId = 'store' | 'runner' | 'mockingbird';

const VERIFIED_WINDOWS_HIGHLIGHTS = [
  { name: 'Notepad++', id: 'Notepad++.Notepad++', rating: 'Platinum', runtime: 'Pure Win32 · Instant' },
  { name: 'foobar2000', id: 'PeterPawlowski.foobar2000', rating: 'Platinum', runtime: 'Pure Win32 · PipeWire' },
  { name: 'Mp3tag', id: 'FlorianHeidenreich.Mp3tag', rating: 'Platinum', runtime: 'Dolphin Open With' },
  { name: 'Paint.NET', id: 'dotPDN.PaintDotNet', rating: 'Gold', runtime: 'VC++ 2022 · Isolated Sandbox' },
  { name: 'Mod Organizer 2', id: 'ModOrganizer2.ModOrganizer2', rating: 'Platinum', runtime: 'VC++ 2022 · Isolated Sandbox' },
  { name: 'Clip Studio Paint', id: 'Celsys.ClipStudioPaint', rating: 'Silver', runtime: 'VC++ 2022 + WebView2 · Sandbox' },
  { name: 'Scrivener', id: 'LiteratureAndLatte.Scrivener', rating: 'Silver', runtime: 'VC++ 2022 · Isolated Sandbox' },
];

export const GoshawkHomePage: React.FC<GoshawkHomePageProps> = ({ releaseInfo, onNavigate }) => {
  const [activeWinLayer, setActiveWinLayer] = useState<WinCompatLayerId>('store');

  const scrollToPreview = () => {
    const el = document.getElementById('goshawk-live-preview');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background:
              'radial-gradient(900px 460px at 78% 18%, rgba(10,132,255,0.16), transparent 65%), radial-gradient(620px 380px at 14% 75%, rgba(245,158,11,0.06), transparent 65%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-[13px] font-medium text-[#409CFF]">
                Goshawk OS {releaseInfo.version} · Built for Effortless Windows App Compatibility
              </p>

              <h1 className="text-[36px] sm:text-[48px] lg:text-[54px] font-extrabold tracking-[-0.03em] leading-[1.06] text-white [text-wrap:balance]">
                Linux speed. Your Windows apps, right at home.
              </h1>

              <p className="text-[16px] sm:text-[17px] leading-[1.65] text-slate-300 max-w-xl">
                Switch from Windows without leaving your tools behind. Install verified Windows
                programs in one click from Condor&apos;s built-in Windows App Store, double-click{' '}
                <code className="font-mono text-sky-300">.exe</code> and{' '}
                <code className="font-mono text-sky-300">.msi</code> installers directly into All
                Apps, or run full Windows 11 apps seamlessly beside Linux windows with Mockingbird
                Coherence.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('download')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[14px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Goshawk OS</span>
                </button>
                <button
                  type="button"
                  onClick={scrollToPreview}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/[0.14] bg-white/[0.04] hover:bg-white/[0.09] text-white text-[14px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Monitor className="w-4 h-4 text-[#38BDF8]" />
                  <span>Try Live Desktop Preview</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-[13px] text-slate-300">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Built-in Windows App Store</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Double-click .exe &amp; Windows VM</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Steam Proton &amp; NVIDIA ready</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl overflow-hidden border border-white/[0.12] bg-[#0F141E] shadow-2xl">
                <img
                  src={heroWorkstationImg}
                  alt="Goshawk OS Workstation"
                  className="w-full aspect-[16/10] object-cover"
                />
                <div className="px-5 py-3.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-400">
                  <span>KDE Plasma 6 Wayland · BORE + scx_lavd · 3-Layer Windows Stack</span>
                  <span className="text-sky-300 font-medium">{releaseInfo.isoFilename}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Complete 3-Layer Windows Compatibility Stack */}
      <section id="windows-compatibility" className="border-b border-white/[0.08] bg-[#090D15]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-2.5">
              <p className="text-[13px] font-semibold text-[#38BDF8]">
                Three-Layer Windows Compatibility
              </p>
              <h2 className="text-[28px] sm:text-[38px] font-bold tracking-[-0.025em] leading-[1.12] text-white [text-wrap:balance]">
                One desktop for native Linux apps, verified Windows apps, and full Windows 11 Coherence
              </h2>
              <p className="text-[15px] text-slate-400 leading-relaxed max-w-2xl">
                Other Linux distros leave you configuring Wine prefixes, hunting for DLLs, or
                setting up virtual machines by hand. Goshawk OS integrates every Windows
                compatibility layer from day one—automatically picking the cleanest path for every
                app.
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToPreview}
              className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#38BDF8] hover:text-sky-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>Open Condor Windows Store in preview</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Proof metrics strip (unboxed typographic columns with tabular figures) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-6 border-y border-white/[0.08]">
            <div>
              <div className="text-[28px] sm:text-[32px] font-bold text-white tracking-tight tabular-nums">
                46+
              </div>
              <div className="text-[13px] text-slate-400 mt-0.5">
                Live-verified Wine apps in Condor (Platinum, Gold &amp; Silver)
              </div>
            </div>
            <div>
              <div className="text-[28px] sm:text-[32px] font-bold text-white tracking-tight tabular-nums">
                3 Layers
              </div>
              <div className="text-[13px] text-slate-400 mt-0.5">
                Condor Windows Store, Seamless .exe Runner &amp; Mockingbird VM
              </div>
            </div>
            <div>
              <div className="text-[28px] sm:text-[32px] font-bold text-white tracking-tight tabular-nums">
                4 Runtimes
              </div>
              <div className="text-[13px] text-slate-400 mt-0.5">
                VC++ 2022, .NET 4.8, WebView2 &amp; Corefonts prepped automatically
              </div>
            </div>
            <div>
              <div className="text-[28px] sm:text-[32px] font-bold text-white tracking-tight tabular-nums">
                Zero
              </div>
              <div className="text-[13px] text-slate-400 mt-0.5">
                Wine setup popups, Bottles configs, or terminal commands required
              </div>
            </div>
          </div>

          {/* Interactive Layer Selector */}
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#0F141E] border border-white/[0.08] w-fit">
            {[
              { id: 'store' as WinCompatLayerId, label: '01. Condor Windows App Store' },
              { id: 'runner' as WinCompatLayerId, label: '02. Double-Click .exe & .msi' },
              { id: 'mockingbird' as WinCompatLayerId, label: '03. Mockingbird Windows 11 VM' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveWinLayer(tab.id)}
                className={`px-4 py-2 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeWinLayer === tab.id
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Active Layer Detail Panel */}
          {activeWinLayer === 'store' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 rounded-2xl border border-white/[0.09] bg-[#0F141E] p-7 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <p className="text-[12px] font-medium text-sky-400">
                    Layer 01 · UniGetUI-Style Verified Catalog
                  </p>
                  <h3 className="text-[22px] font-bold text-white tracking-tight [text-wrap:balance]">
                    Install verified Windows apps in one click with Condor
                  </h3>
                  <p className="text-[14px] text-slate-300 leading-relaxed">
                    Open Condor&apos;s <strong className="text-white">Windows Apps</strong> view to
                    browse 46 curated Platinum, Gold, and Silver Windows programs—or search the live
                    Microsoft Winget repository on demand. Condor downloads official installers
                    directly from Winget and GitHub Releases, verifies SHA-256 checksums, prepares
                    required runtimes, and installs silently or interactively.
                  </p>
                  <ul className="space-y-2.5 pt-2 text-[13.5px] text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        Honest Wine compatibility tiers (Platinum, Gold &amp; Silver) with clear
                        runtime and caveat notes
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        Multi-select batch installs, silent/interactive toggle, and per-app isolated
                        sandboxes
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        Clean All Apps &amp; Dock shortcuts plus one-click uninstall tracking
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('download')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>Get Condor &amp; Goshawk OS</span>
                  </button>
                  <button
                    type="button"
                    onClick={scrollToPreview}
                    className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#38BDF8] hover:text-sky-300 cursor-pointer whitespace-nowrap"
                  >
                    <span>Try in live preview</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-white/[0.09] bg-[#0F141E] overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-white">
                    Featured Wine-Verified Windows Catalog
                  </span>
                  <span className="text-[12px] font-mono text-slate-400 tabular-nums">
                    Winget · GitHub Releases · SHA-256 Verified
                  </span>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[12px] text-slate-400 bg-white/[0.02]">
                        <th className="py-3 px-6 font-medium">Application</th>
                        <th className="py-3 px-4 font-medium hidden sm:table-cell">Package ID</th>
                        <th className="py-3 px-4 font-medium">Wine Rating</th>
                        <th className="py-3 px-6 font-medium text-right">Auto Setup</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {VERIFIED_WINDOWS_HIGHLIGHTS.map((app) => (
                        <tr key={app.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-3 px-6 font-semibold text-white whitespace-nowrap">
                            {app.name}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] text-slate-400 hidden sm:table-cell whitespace-nowrap">
                            {app.id}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`text-[12.5px] font-semibold ${
                                app.rating === 'Platinum'
                                  ? 'text-emerald-400'
                                  : app.rating === 'Gold'
                                    ? 'text-amber-300'
                                    : 'text-slate-300'
                              }`}
                            >
                              {app.rating}
                            </span>
                          </td>
                          <td className="py-3 px-6 text-right text-[12px] text-slate-400 whitespace-nowrap">
                            {app.runtime}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="px-6 py-3.5 border-t border-white/[0.08] text-[12px] text-slate-400 flex flex-wrap items-center justify-between gap-2 bg-white/[0.015]">
                  <span>
                    Plus 7-Zip, IrfanView, SumatraPDF, HeidiSQL, WinMerge, WinSCP, Total Commander,
                    KeePass 2, Vortex, Playnite, Foxit PDF Reader, WizTree &amp; more.
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeWinLayer === 'runner' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  {
                    step: '01. Double-Click Any .exe or .msi',
                    body: 'Download any supported Windows installer or portable tool and double-click it in Dolphin just like on Windows—or right-click and pick Run in Isolated Sandbox to keep complex apps in their own private prefix.',
                  },
                  {
                    step: '02. Silent Runtime & Graphics Prep',
                    body: 'Goshawk pre-warms its Wine + DXVK/VKD3D Vulkan graphics stack, PipeWire audio, CUPS printing, Wayland HiDPI scaling, and Windows fonts silently in the background with zero configuration popups.',
                  },
                  {
                    step: '03. Native All Apps, Dock & Open With',
                    body: 'Installed apps appear automatically in All Apps with crisp theme-matched icons, clean dock grouping, uninstaller clutter hidden, and Dolphin Open With file-type integration.',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-white/[0.09] bg-[#0F141E] p-6 space-y-2.5"
                  >
                    <h3 className="text-[16px] font-bold text-white">{item.step}</h3>
                    <p className="text-[14px] leading-relaxed text-slate-400">{item.body}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-white/[0.09] bg-[#0F141E] p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1.5">
                  <h4 className="text-[14.5px] font-semibold text-white">
                    Per-App Isolated Sandboxes
                  </h4>
                  <p className="text-[13.5px] text-slate-400 leading-relaxed">
                    Keep finicky apps in isolated prefixes so installing one app&apos;s runtimes
                    never breaks another.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-[14.5px] font-semibold text-white">
                    Portable .exe Pinning
                  </h4>
                  <p className="text-[13.5px] text-slate-400 leading-relaxed">
                    Right-click any standalone portable <code className="font-mono text-slate-200">.exe</code>{' '}
                    in Dolphin and choose <span className="text-slate-200">Pin Portable App to All Apps</span>.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-[14.5px] font-semibold text-white">
                    Automatic Runtime Helpers
                  </h4>
                  <p className="text-[13.5px] text-slate-400 leading-relaxed">
                    Built-in helpers handle Visual C++ 2022, .NET Framework 4.8, WebView2, and core
                    Windows fonts without manual winetricks guesswork.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeWinLayer === 'mockingbird' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 rounded-2xl border border-white/[0.09] bg-[#0F141E] p-7 space-y-5">
                <p className="text-[12px] font-medium text-sky-400">
                  Layer 03 · Hardware-Accelerated KVM/QEMU + FreeRDP Coherence
                </p>
                <h3 className="text-[22px] font-bold text-white tracking-tight [text-wrap:balance]">
                  When an app truly needs real Windows 11, Mockingbird runs it seamlessly on your Linux desktop
                </h3>
                <p className="text-[14px] text-slate-300 leading-relaxed">
                  Some heavy proprietary suites—like Adobe Creative Cloud, Microsoft 365 desktop, or
                  specialized tax and hardware utilities—refuse to run under Wine on any Linux
                  distro. Mockingbird bridges that final gap with a hardware-accelerated Windows 11
                  VM whose individual app windows float directly on your KDE Plasma 6 desktop via
                  Coherence mode.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {[
                    {
                      title: 'Native Windows Start Menu Widget',
                      desc: 'Launch and pin synced Windows 11 apps straight from a native Plasma 6 widget on your Goshawk dock.',
                    },
                    {
                      title: 'Instant Full Desktop ↔ Coherence Swap',
                      desc: 'Switch between seamless floating Windows app windows and the full Windows 11 desktop on the same live session.',
                    },
                    {
                      title: 'Right-Click "Open in Mockingbird"',
                      desc: 'Send any .exe or .msi straight from Dolphin into your Windows 11 VM with shared folders and clipboard sync.',
                    },
                    {
                      title: 'Zero Dual-Boot Reboots',
                      desc: 'Keep your Linux browsers, terminals, and workspaces running while opening Windows-only software side by side.',
                    },
                  ].map((feat) => (
                    <div key={feat.title} className="space-y-1">
                      <h4 className="text-[14px] font-semibold text-white">{feat.title}</h4>
                      <p className="text-[13px] text-slate-400 leading-relaxed">{feat.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-white/[0.09] bg-[#0F141E] p-7 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <h4 className="text-[16px] font-bold text-white">
                    Which layer should I use?
                  </h4>
                  <div className="space-y-4 text-[13.5px]">
                    <div className="pb-3.5 border-b border-white/[0.08]">
                      <div className="font-semibold text-emerald-400">
                        Condor Windows Store &amp; Seamless Runner
                      </div>
                      <p className="text-slate-400 mt-1 leading-relaxed">
                        Best for everyday Win32/.NET desktop apps, audio/photo utilities, dev tools,
                        and game mod managers. Native speed, tiny RAM footprint, zero Windows
                        license needed.
                      </p>
                    </div>
                    <div className="pb-3.5 border-b border-white/[0.08]">
                      <div className="font-semibold text-sky-400">
                        Steam Proton + BORE Gaming Kernel
                      </div>
                      <p className="text-slate-400 mt-1 leading-relaxed">
                        Best for Windows PC games—pre-tuned with NTSync, Gamescope, MangoHud, and
                        NVIDIA/AMD Vulkan drivers.
                      </p>
                    </div>
                    <div>
                      <div className="font-semibold text-blue-300">
                        Mockingbird Windows 11 Coherence VM
                      </div>
                      <p className="text-slate-400 mt-1 leading-relaxed">
                        Best for Adobe Creative Cloud, Microsoft 365 desktop, and strict
                        Windows-only enterprise or hardware suites.
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('features')}
                  className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#38BDF8] hover:text-sky-300 cursor-pointer whitespace-nowrap"
                >
                  <span>Explore Mockingbird &amp; the full Goshawk suite</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Interactive Live Desktop Simulator */}
      <section id="goshawk-live-preview" className="border-b border-white/[0.08] bg-[#0B0F17]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
          <div className="max-w-2xl mb-8 space-y-2">
            <p className="text-[13px] font-semibold text-[#38BDF8]">Interactive Desktop Tour</p>
            <h2 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.02em] text-white">
              Test Goshawk OS &amp; Condor Windows Store in your browser
            </h2>
            <p className="text-[15px] text-slate-400 leading-relaxed">
              Open Condor and click the <strong className="text-slate-200">Windows Apps</strong> tab
              to browse Wine-verified apps, switch between Goshawk Dark, Light, Coast, and Prism
              Neon, drag windows, and explore System Settings before downloading.
            </p>
          </div>

          <GoshawkOSLivePreview
            theme="dark"
            panelSurface="bg-[#111620] border-white/[0.1]"
            headingText="text-white"
            bodyText="text-slate-300"
            mutedText="text-slate-400"
            accentText="text-[#38BDF8]"
            dividerClass="border-white/[0.08]"
          />
        </div>
      </section>

      {/* Everyday Pillars */}
      <section className="border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: <ShoppingBag className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Condor Linux & Windows Store',
                desc: 'One calm app store for Flathub, CachyOS repos, drag-and-drop .AppImage bundles, and 46+ Wine-verified Windows apps resolved live from Winget & GitHub.',
              },
              {
                icon: <Layers className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Double-Click .exe & Coherence VMs',
                desc: 'Run supported Windows .exe and .msi apps natively via Seamless Runner with isolated sandboxes, or launch full Windows 11 apps side-by-side in Mockingbird Coherence.',
              },
              {
                icon: <Gamepad2 className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Tuned for Smooth PC Gaming',
                desc: 'Ships with the BORE gaming kernel, scx_lavd scheduler, NVIDIA Open KMS, Steam Proton, Gamescope, MangoHud, and NTSync pre-enabled.',
              },
              {
                icon: <Sliders className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Five Desktop Themes',
                desc: 'Swap between Goshawk Dark, Soft Dove Light, Coast Dark, Coast Light, and Prism Neon with crisp 4K wallpapers and matching icons.',
              },
              {
                icon: <ShieldCheck className="w-5 h-5 text-[#38BDF8]" />,
                title: 'Built-In Native Utilities',
                desc: 'Includes Aegis Browser, Raven Media Player, Vulture PC Cleaner, Merlin Assistant with Live USB Boot Rescue, Lyrebird Music, and Condor App Store.',
              },
              {
                icon: <Usb className="w-5 h-5 text-[#38BDF8]" />,
                title: '15-Minute Graphical Setup',
                desc: 'Try everything safely from a Live USB first, then install cleanly or dual-boot beside Windows with the guided Calamares installer.',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-white/[0.08] bg-[#0F141E] p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-400/20 flex items-center justify-center">
                  {card.icon}
                </div>
                <h3 className="text-[17px] font-bold text-white">{card.title}</h3>
                <p className="text-[14px] leading-relaxed text-slate-400">{card.desc}</p>
              </div>
            ))}
          </div>

          {/* Showcase split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl overflow-hidden border border-white/[0.1] bg-[#0F141E] flex flex-col">
              <img
                src={themesShowcaseImg}
                alt="Goshawk OS Light and Dark Themes"
                className="w-full h-60 object-cover"
              />
              <div className="p-6 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="text-[20px] font-bold text-white">
                    Designed to feel effortless from day one
                  </h3>
                  <p className="text-[14px] text-slate-400 leading-relaxed">
                    Choose a classic centered taskbar or the top-bar Goshawk Coast dock in one
                    click—no config files or terminal tweaks needed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('features')}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#38BDF8] hover:text-sky-300 pt-3 cursor-pointer"
                >
                  <span>Explore all Goshawk OS features</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-white/[0.1] bg-[#0F141E] flex flex-col">
              <img
                src={gamingRigImg}
                alt="Goshawk OS Gaming Engine"
                className="w-full h-60 object-cover"
              />
              <div className="p-6 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="text-[20px] font-bold text-white">
                    Ready for Steam, Proton &amp; high-refresh displays
                  </h3>
                  <p className="text-[14px] text-slate-400 leading-relaxed">
                    Wayland Adaptive Sync (VRR), NVIDIA Open drivers, 10 GB shader cache, and
                    GameMode work immediately after installation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('install')}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#38BDF8] hover:text-sky-300 pt-3 cursor-pointer"
                >
                  <span>Read the 15-minute setup guide</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Strip */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
        <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-[24px] font-bold text-white">Ready to try Goshawk OS?</h2>
            <p className="text-[14px] text-slate-400">
              Download the free ISO, follow our plain-English guide, or ask a question in the Help
              Forum.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('download')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[14px] font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Free</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('faqs')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.12] hover:bg-white/[0.06] text-slate-200 text-[14px] font-medium cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Read FAQs</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('forum')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.12] hover:bg-white/[0.06] text-slate-200 text-[14px] font-medium cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Help Forum</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
