import React, { useEffect, useRef } from 'react';

interface SpectrumCanvasProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  accentRgb?: string;
  height?: number;
  bars?: number;
  className?: string;
}

export const SpectrumCanvas: React.FC<SpectrumCanvasProps> = ({
  analyser,
  isPlaying,
  accentRgb = '0, 212, 255',
  height = 48,
  bars = 36,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : new Uint8Array(64);
    const smoothed = new Float32Array(bars);
    const peaks = new Float32Array(bars);

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 260;
      const h = height;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      if (analyser && isPlaying) analyser.getByteFrequencyData(data);
      else data.fill(0);

      const gap = 3;
      const barW = Math.max(2, (w - gap * (bars - 1)) / bars);
      const usableBins = Math.min(data.length, 68);

      const barGrad = ctx.createLinearGradient(0, h, 0, 0);
      barGrad.addColorStop(0, 'rgba(18, 98, 255, 0.78)');
      barGrad.addColorStop(0.55, 'rgba(0, 198, 255, 0.94)');
      barGrad.addColorStop(1, 'rgba(150, 246, 255, 1)');

      for (let i = 0; i < bars; i++) {
        const binIdx = Math.min(usableBins - 1, Math.floor((i / bars) * usableBins));
        const target = isPlaying ? data[binIdx] / 255 : 0.045;
        smoothed[i] = smoothed[i] * 0.72 + target * 0.28;
        peaks[i] = Math.max(smoothed[i], peaks[i] - 0.014);

        const barH = Math.max(2.5, smoothed[i] * (h - 5));
        const x = i * (barW + gap);
        const y = h - barH;

        ctx.shadowColor = smoothed[i] > 0.12 ? 'rgba(0, 212, 255, 0.75)' : `rgba(${accentRgb}, 0.25)`;
        ctx.shadowBlur = smoothed[i] > 0.12 ? 9 : 3;
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, Math.min(3, barW / 2));
        ctx.fill();

        if (isPlaying && peaks[i] > 0.14) {
          const peakY = Math.max(1, h - peaks[i] * (h - 5) - 2.5);
          ctx.shadowColor = 'rgba(125, 242, 255, 0.95)';
          ctx.shadowBlur = 6;
          ctx.fillStyle = '#c8f8ff';
          ctx.fillRect(x, peakY, barW, 1.8);
        }
      }
      ctx.restore();

      if (isPlaying || smoothed.some((v) => v > 0.05) || peaks.some((v) => v > 0.06)) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [analyser, isPlaying, accentRgb, height, bars]);

  return <canvas ref={canvasRef} style={{ height }} className={`w-full block ${className}`} />;
};
