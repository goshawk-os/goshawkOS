import React from 'react';
import { RotateCcw, Sliders, X } from 'lucide-react';
import { DEFAULT_EQ_STATE, EQ_LABELS, EQ_PRESETS } from '../audioEngine';
import type { EqState } from '../types';

interface EqualizerModalProps {
  eq: EqState;
  onChange: (next: EqState) => void;
  onClose: () => void;
}

export const EqualizerModal: React.FC<EqualizerModalProps> = ({ eq, onChange, onClose }) => {
  const handlePreset = (name: string) => {
    const gains = EQ_PRESETS[name];
    if (!gains) return;
    onChange({ ...eq, enabled: true, preset: name, bands: [...gains] });
  };

  const handleBand = (idx: number, val: number) => {
    const nextBands = [...eq.bands];
    nextBands[idx] = val;
    onChange({ ...eq, enabled: true, preset: 'Custom', bands: nextBands });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020814]/78 backdrop-blur-md p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl rounded-2xl border border-sky-200 dark:border-cyan-400/40 bg-white lb-glass-modal text-slate-900 dark:text-sky-50 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-sky-200/80 dark:border-sky-400/20">
          <div className="flex items-center gap-3">
            <Sliders size={18} className="text-sky-600 dark:text-cyan-300 dark:drop-shadow-[0_0_8px_rgba(0,212,255,0.8)]" />
            <div>
              <h2 className="text-base font-semibold tracking-tight">10-Band Audiophile Equalizer</h2>
              <p className="text-xs text-slate-500 dark:text-sky-200/65">
                Real-time Web Audio biquad filter bank with preamp compensation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-500 dark:text-sky-300/70 hover:text-slate-900 dark:hover:text-cyan-200 hover:bg-sky-100 dark:hover:bg-sky-400/15 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChange({ ...eq, enabled: !eq.enabled })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  eq.enabled
                    ? 'bg-sky-600 text-white lb-neon-btn'
                    : 'bg-sky-100 dark:bg-[#0B213D]/80 border border-sky-200 dark:border-sky-400/28 text-slate-600 dark:text-sky-200/75'
                }`}
              >
                {eq.enabled ? 'EQ Active' : 'EQ Bypassed'}
              </button>

              <select
                value={eq.preset}
                onChange={(e) => handlePreset(e.target.value)}
                aria-label="Equalizer Preset"
                className="lb-neon-input px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-50 dark:bg-[#081931] border border-sky-200 dark:border-sky-400/35 text-slate-900 dark:text-sky-100 focus:outline-none focus:border-sky-500 cursor-pointer"
              >
                {Object.keys(EQ_PRESETS).map((p) => (
                  <option key={p} value={p} className="bg-white dark:bg-[#08162B]">
                    {p}
                  </option>
                ))}
                {eq.preset === 'Custom' && (
                  <option value="Custom" className="bg-white dark:bg-[#08162B]">
                    Custom
                  </option>
                )}
              </select>
            </div>

            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_EQ_STATE, enabled: eq.enabled, crossfade: eq.crossfade })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-sky-200/70 hover:text-slate-900 dark:hover:text-cyan-200 hover:bg-sky-100 dark:hover:bg-sky-400/15 transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              Reset Flat
            </button>
          </div>

          <div className="grid grid-cols-11 gap-2 pt-2">
            <div className="flex flex-col items-center gap-2 pr-2 border-r border-sky-200 dark:border-sky-400/22">
              <span className="font-mono-num text-[11px] text-sky-600 dark:text-cyan-300 font-medium">
                {eq.preamp > 0 ? `+${eq.preamp.toFixed(1)}` : eq.preamp.toFixed(1)}
              </span>
              <div className="h-44 flex items-center justify-center">
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={eq.preamp}
                  onChange={(e) => onChange({ ...eq, preamp: parseFloat(e.target.value) })}
                  aria-label="Preamp dB"
                  className="lb-slider w-40 -rotate-90 bg-sky-200/80 dark:bg-sky-400/22 rounded-full"
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-sky-300/70">Pre</span>
            </div>

            {EQ_LABELS.map((label, idx) => {
              const val = eq.bands[idx] ?? 0;
              return (
                <div key={label} className="flex flex-col items-center gap-2">
                  <span className={`font-mono-num text-[11px] ${val !== 0 ? 'text-sky-600 dark:text-cyan-300' : 'text-slate-500 dark:text-sky-200/60'}`}>
                    {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                  </span>
                  <div className="h-44 flex items-center justify-center">
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={val}
                      onChange={(e) => handleBand(idx, parseFloat(e.target.value))}
                      aria-label={`${label} Hz`}
                      className="lb-slider w-40 -rotate-90 bg-sky-200/80 dark:bg-sky-400/22 rounded-full"
                    />
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-500 dark:text-sky-200/65">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
