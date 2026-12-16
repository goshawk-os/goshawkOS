import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Cpu,
  KeyRound,
  RefreshCw,
  Server,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import type { ProviderId, ProviderInfo, ProvidersOverview } from '../types';

interface ProviderSettingsModalProps {
  open: boolean;
  overview: ProvidersOverview | null;
  activeProvider: ProviderId;
  busy: boolean;
  onClose: () => void;
  onSelectProvider: (payload: {
    provider: ProviderId;
    ollama_url?: string;
    custom_url?: string;
    custom_model?: string;
  }) => Promise<void>;
  onSetupKeyDialog: (provider: ProviderId) => Promise<void>;
  onRefresh: () => Promise<void>;
}

const PROVIDER_ICON: Record<ProviderId, React.ReactNode> = {
  ollama: <Cpu size={16} className="text-emerald-600 dark:text-emerald-400" />,
  groq: <Sparkles size={16} className="text-amber-600 dark:text-amber-400" />,
  openrouter: <Cloud size={16} className="text-sky-600 dark:text-sky-400" />,
  gemini: <Sparkles size={16} className="text-blue-600 dark:text-blue-400" />,
  openai_compat: <Server size={16} className="text-violet-600 dark:text-violet-400" />,
};

export const ProviderSettingsModal: React.FC<ProviderSettingsModalProps> = ({
  open,
  overview,
  activeProvider,
  busy,
  onClose,
  onSelectProvider,
  onSetupKeyDialog,
  onRefresh,
}) => {
  const [selectedTab, setSelectedTab] = useState<ProviderId>(activeProvider);
  const [ollamaUrl, setOllamaUrl] = useState<string>('http://127.0.0.1:11434');
  const [customUrl, setCustomUrl] = useState<string>('http://127.0.0.1:1234/v1');
  const [customModel, setCustomModel] = useState<string>('');
  const [copiedCmd, setCopiedCmd] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      setSelectedTab(activeProvider);
    }
  }, [open, activeProvider]);

  useEffect(() => {
    if (overview) {
      setOllamaUrl(overview.ollama_url || 'http://127.0.0.1:11434');
      setCustomUrl(overview.custom_url || 'http://127.0.0.1:1234/v1');
      setCustomModel(overview.custom_model || '');
    }
  }, [overview]);

  if (!open) return null;

  const providers: ProviderInfo[] = overview?.providers || [];
  const inspected = providers.find((p) => p.id === selectedTab) || providers[0];

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    }).catch(() => {});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="provider-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E131F] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="provider-modal-title" className="text-sm font-bold text-slate-900 dark:text-white">
              AI Providers &amp; Free Agents
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Switch between 100% free local Ollama, free cloud tiers (Groq, OpenRouter), Google Gemini, or any OpenAI-compatible server.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onRefresh()}
              title="Re-scan local Ollama & provider status"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close provider settings"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Provider cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {providers.map((p) => {
              const isSelected = p.id === selectedTab;
              const isActive = p.id === activeProvider;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedTab(p.id)}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-blue-500 bg-blue-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {PROVIDER_ICON[p.id]}
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {p.label}
                      </span>
                    </div>
                    {isActive && (
                      <span className="text-[10.5px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400">{p.badge}</span>
                    <span
                      className={
                        p.ready
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-amber-600 dark:text-amber-400 font-medium'
                      }
                    >
                      {p.ready ? 'Ready' : p.id === 'ollama' ? 'Not running' : 'Needs setup'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail panel for selected provider */}
          {inspected && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111723] p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {PROVIDER_ICON[inspected.id]}
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {inspected.label}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {inspected.description}
                  </p>
                </div>
                {inspected.ready && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 size={13} />
                    <span>Ready</span>
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300 font-mono-num bg-slate-100 dark:bg-slate-900/90 px-3 py-2 rounded border border-slate-200 dark:border-slate-800">
                Status: {inspected.status_note}
              </div>

              {/* Ollama local endpoint settings */}
              {inspected.id === 'ollama' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="ollama-url-input"
                      className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      Local Ollama Server URL
                    </label>
                    <input
                      id="ollama-url-input"
                      type="url"
                      value={ollamaUrl}
                      onChange={(e) => setOllamaUrl(e.target.value)}
                      placeholder="http://127.0.0.1:11434"
                      className="w-full h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Terminal size={12} />
                        <span>Quick Goshawk OS Install (100% Free &amp; Offline)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy('sudo pacman -S ollama && sudo systemctl enable --now ollama && ollama pull qwen2.5:7b')
                        }
                        className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {copiedCmd ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                    <code className="block text-[11px] font-mono-num text-slate-800 dark:text-slate-200 break-all">
                      sudo pacman -S ollama &amp;&amp; sudo systemctl enable --now ollama &amp;&amp; ollama pull qwen2.5:7b
                    </code>
                  </div>
                </div>
              )}

              {/* Custom OpenAI-compatible settings */}
              {inspected.id === 'openai_compat' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="custom-url-input"
                      className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      OpenAI-Compatible Base URL (e.g. LM Studio, llama.cpp, Cerebras, Mistral)
                    </label>
                    <input
                      id="custom-url-input"
                      type="url"
                      value={customUrl}
                      onChange={(e) => setCustomUrl(e.target.value)}
                      placeholder="http://127.0.0.1:1234/v1"
                      className="w-full h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="custom-model-input"
                      className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      Model ID (optional — auto-detected from /models if blank)
                    </label>
                    <input
                      id="custom-model-input"
                      type="text"
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                      placeholder="e.g. qwen2.5-7b-instruct"
                      className="w-full h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      API key optional for local servers. Stored locally with 0600 permissions if set.
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onSetupKeyDialog('openai_compat')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      <KeyRound size={13} />
                      <span>Set Optional Key (KDE Dialog)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Cloud providers (Groq, OpenRouter, Gemini) — native OS kdialog / CLI only (keys never touch browser) */}
              {inspected.requires_key && (
                <div className="space-y-2.5">
                  <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {inspected.setup_hint}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onSetupKeyDialog(inspected.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      <KeyRound size={13} />
                      <span>{inspected.configured ? 'Update Key via KDE Dialog' : 'Configure Key via KDE Dialog'}</span>
                    </button>
                    <code className="text-[11px] font-mono-num px-2.5 py-1.5 rounded bg-slate-200/70 dark:bg-slate-900 text-slate-800 dark:text-slate-200">
                      merlin-assistant --setup --provider {inspected.id}
                    </code>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    For security, API keys are entered via native KDE password prompt or Konsole and saved to{' '}
                    <span className="font-mono-num">~/.config/merlin-assistant/env</span> (0600) — never exposed to the browser.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#0B0F17]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          {inspected && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                await onSelectProvider({
                  provider: inspected.id,
                  ...(inspected.id === 'ollama' ? { ollama_url: ollamaUrl } : {}),
                  ...(inspected.id === 'openai_compat'
                    ? { custom_url: customUrl, custom_model: customModel }
                    : {}),
                });
                onClose();
              }}
              className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Use {inspected.short_label} &amp; Refresh Models
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
