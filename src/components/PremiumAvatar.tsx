import { useState } from 'react';
import { Crown, BadgeCheck, Heart } from 'lucide-react';
import { NISHI_PORTRAIT_URL } from '../types';

interface PremiumAvatarProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnline?: boolean;
  showBadge?: boolean;
  showRing?: boolean;
  alt?: string;
}

const SIZE_CLASSES: Record<NonNullable<PremiumAvatarProps['size']>, string> = {
  xs: 'h-4 w-4',
  sm: 'h-7 w-7',
  md: 'h-10 w-10',
  lg: 'h-16 w-16',
  xl: 'h-24 w-24',
};

export function PremiumAvatar({
  size = 'md',
  showOnline = false,
  showBadge = false,
  showRing = false,
  alt = 'নিশি',
}: PremiumAvatarProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center">
      <div
        className={`relative rounded-full ${
          showRing
            ? 'p-[2px] bg-gradient-to-tr from-pink-500 via-fuchsia-400 to-violet-500 shadow-[0_0_22px_-4px_rgba(244,114,182,0.65)]'
            : ''
        }`}
      >
        <div
          className={`${SIZE_CLASSES[size]} overflow-hidden rounded-full bg-gradient-to-br from-pink-950 via-violet-950 to-[#0d0a16] ${
            showRing ? 'ring-2 ring-[#0b0812]' : 'ring-1 ring-white/10'
          } flex items-center justify-center`}
        >
          {failed ? (
            <Heart className="h-1/2 w-1/2 text-pink-300" />
          ) : (
            <img
              src={NISHI_PORTRAIT_URL}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="h-full w-full object-cover object-top"
            />
          )}
        </div>
      </div>

      {showOnline && (
        <span
          aria-label="অনলাইন"
          className={`absolute bottom-0 right-0 rounded-full bg-emerald-400 ring-2 ring-[#0c0914] ${
            size === 'xl'
              ? 'h-4 w-4'
              : size === 'lg'
              ? 'h-3.5 w-3.5'
              : 'h-2.5 w-2.5'
          }`}
        />
      )}

      {showBadge && (
        <span
          title="Premium Verified"
          className={`absolute -top-0.5 -right-0.5 flex items-center justify-center rounded-full bg-gradient-to-tr from-pink-500 via-fuchsia-500 to-violet-500 text-white ring-2 ring-[#0c0914] premium-badge-glow ${
            size === 'xl' ? 'h-6 w-6' : 'h-4.5 w-4.5'
          }`}
        >
          <Crown className={size === 'xl' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} />
        </span>
      )}
    </div>
  );
}

export function VerifiedBadge({ label }: { label?: string }) {
  return (
    <span
      title="Nishi Premium Verified"
      className="inline-flex shrink-0 items-center gap-1 text-pink-400"
    >
      <BadgeCheck className="h-4 w-4 fill-pink-500/20 text-pink-400" />
      {label && (
        <span className="text-[11px] font-medium tracking-wide text-pink-200/90">
          {label}
        </span>
      )}
    </span>
  );
}
