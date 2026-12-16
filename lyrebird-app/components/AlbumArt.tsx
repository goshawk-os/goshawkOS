import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';
import { artUrl } from '../api';

const PALETTES = [
  ['#0B2748', '#050C1A', '#00D4FF'],
  ['#0E224A', '#050B18', '#38BDF8'],
  ['#0A2F42', '#040D18', '#22D3EE'],
  ['#13224A', '#060B1A', '#60A5FA'],
  ['#082940', '#040B16', '#7DF2FF'],
  ['#0D2444', '#050B17', '#1E90FF'],
];

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

interface AlbumArtProps {
  artHash: string | null | undefined;
  title: string;
  subtitle?: string;
  className?: string;
  sizeHint?: 'sm' | 'md' | 'lg' | 'xl';
  rounded?: string;
}

export const AlbumArt: React.FC<AlbumArtProps> = ({
  artHash,
  title,
  subtitle,
  className = '',
  sizeHint = 'md',
  rounded = 'rounded-lg',
}) => {
  const [failed, setFailed] = useState(false);
  const src = artHash && !failed ? artUrl(artHash) : null;
  const palette = PALETTES[hashSeed(`${title}:${subtitle || ''}`) % PALETTES.length];
  const initials = (title || 'LB')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`relative aspect-square overflow-hidden shrink-0 select-none bg-[#06101F] ${rounded} ${className}`}
      style={!src ? { background: `radial-gradient(circle at 22% 18%, ${palette[0]} 0%, ${palette[1]} 100%)` } : undefined}
    >
      {src ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
          <Disc3
            className={
              sizeHint === 'sm' ? 'w-4 h-4 opacity-70' : sizeHint === 'xl' ? 'w-16 h-16 opacity-60' : 'w-8 h-8 opacity-65'
            }
            style={{ color: palette[2], filter: `drop-shadow(0 0 10px ${palette[2]}88)` }}
          />
          {sizeHint !== 'sm' && (
            <span
              className={`mt-1.5 font-semibold tracking-tight text-sky-100/90 line-clamp-1 ${
                sizeHint === 'xl' ? 'text-2xl' : sizeHint === 'lg' ? 'text-base' : 'text-xs'
              }`}
            >
              {initials}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

interface ArtMosaicProps {
  artHashes: string[];
  label: string;
  className?: string;
}

export const ArtMosaic: React.FC<ArtMosaicProps> = ({ artHashes, label, className = 'w-12 h-12' }) => {
  const unique = artHashes.filter(Boolean).slice(0, 4);
  if (unique.length === 0) {
    return <AlbumArt artHash={null} title={label} sizeHint="sm" className={className} rounded="rounded-md" />;
  }
  if (unique.length < 4) {
    return <AlbumArt artHash={unique[0]} title={label} sizeHint="sm" className={className} rounded="rounded-md" />;
  }
  return (
    <div className={`grid grid-cols-2 grid-rows-2 overflow-hidden rounded-md shrink-0 bg-[#06101F] ${className}`}>
      {unique.map((h, i) => (
        <img
          key={`${h}-${i}`}
          src={artUrl(h) || ''}
          alt={label}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ))}
    </div>
  );
};
