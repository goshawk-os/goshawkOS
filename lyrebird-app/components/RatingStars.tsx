import React from 'react';
import { Heart, Star } from 'lucide-react';

interface RatingStarsProps {
  rating: number;
  onChange: (next: number) => void;
  size?: 'xs' | 'sm';
}

export const RatingStars: React.FC<RatingStarsProps> = ({ rating, onChange, size = 'xs' }) => {
  const iconCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3';
  return (
    <div className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= rating;
        return (
          <button
            key={star}
            type="button"
            title={`Rate ${star} star${star > 1 ? 's' : ''}`}
            onClick={() => onChange(rating === star ? 0 : star)}
            className={`p-0.5 rounded transition-colors cursor-pointer ${
              active
                ? 'text-sky-500 dark:text-cyan-300 hover:text-sky-400 dark:hover:text-cyan-200 dark:drop-shadow-[0_0_6px_rgba(0,212,255,0.8)]'
                : 'text-slate-400/40 dark:text-sky-400/25 hover:text-sky-500 dark:hover:text-cyan-300/80'
            }`}
          >
            <Star className={iconCls} fill={active ? 'currentColor' : 'none'} />
          </button>
        );
      })}
    </div>
  );
};

interface LoveButtonProps {
  loved: boolean;
  onToggle: () => void;
  size?: 'xs' | 'sm' | 'md';
}

export const LoveButton: React.FC<LoveButtonProps> = ({ loved, onToggle, size = 'sm' }) => {
  const iconCls = size === 'md' ? 'w-4 h-4' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3';
  return (
    <button
      type="button"
      title={loved ? 'Remove from Loved' : 'Love track'}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
        loved
          ? 'text-rose-500 dark:text-rose-400 hover:text-rose-400 dark:hover:text-rose-300 dark:drop-shadow-[0_0_7px_rgba(251,113,133,0.75)]'
          : 'text-slate-400 hover:text-rose-400 dark:text-sky-300/45 dark:hover:text-rose-400'
      }`}
    >
      <Heart className={iconCls} fill={loved ? 'currentColor' : 'none'} />
    </button>
  );
};
