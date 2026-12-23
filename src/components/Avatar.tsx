import { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-20 h-20 text-2xl',
  xl: 'w-28 h-28 text-3xl',
};

const GRADIENT_PALETTES = [
  'linear-gradient(135deg, #2D5A58 0%, #173435 100%)',
  'linear-gradient(135deg, #354E6E 0%, #192A40 100%)',
  'linear-gradient(135deg, #5C4738 0%, #2D211A 100%)',
  'linear-gradient(135deg, #3C5642 0%, #1B2C20 100%)',
  'linear-gradient(135deg, #5A4154 0%, #2B1D29 100%)',
];

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'R';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function pickGradient(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i++) {
    sum += name.charCodeAt(i);
  }
  return GRADIENT_PALETTES[sum % GRADIENT_PALETTES.length];
}

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src && src !== failedSrc);

  return (
    <div
      className={`${SIZE_CLASSES[size]} relative shrink-0 rounded-full overflow-hidden flex items-center justify-center font-semibold text-white/95 select-none ${className}`}
      style={{
        background: showImage ? 'var(--rune-surface-alt)' : pickGradient(name),
        border: '1px solid var(--rune-border)',
      }}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={() => setFailedSrc(src ?? null)}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}
