import { X } from 'lucide-react';
import { RARITY_META } from '../data/upgrades';
import { RollLogEntry } from '../types/game';

interface UpgradeRevealBannerProps {
  latestRoll: RollLogEntry | null;
  pendingRollCount: number;
  hasVaultColor: boolean;
  isDarkVoid: boolean;
  uiAligned: boolean;
  uiSmooth: boolean;
  onDismiss: () => void;
}

export default function UpgradeRevealBanner({
  latestRoll,
  pendingRollCount,
  hasVaultColor,
  isDarkVoid,
  uiAligned,
  uiSmooth,
  onDismiss,
}: UpgradeRevealBannerProps) {
  if (!latestRoll) return null;

  const rarityInfo = RARITY_META[latestRoll.rarity];
  const radiusClass = uiSmooth ? 'rounded-md' : 'rounded-none';
  const paddingClass = uiAligned ? 'px-4 py-3' : 'px-3 py-2.5';

  const frameClass = hasVaultColor
    ? isDarkVoid
      ? `${rarityInfo.colorBorderClass} ${rarityInfo.colorBgClass}`
      : `${rarityInfo.colorBorderClass} bg-zinc-950 text-white`
    : isDarkVoid
    ? 'border-zinc-700 bg-zinc-950 text-white'
    : 'border-black bg-zinc-50 text-black';

  const rarityTextClass = hasVaultColor
    ? rarityInfo.colorTextClass
    : isDarkVoid
    ? 'text-zinc-300'
    : 'text-zinc-700';

  const titleClass = hasVaultColor || isDarkVoid ? 'text-white' : 'text-black';
  const descClass = hasVaultColor || isDarkVoid ? 'text-zinc-300' : 'text-zinc-700';
  const metaClass = hasVaultColor || isDarkVoid ? 'text-zinc-500' : 'text-zinc-500';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border ${frameClass} ${radiusClass} ${paddingClass} flex items-start justify-between gap-3`}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider">
          <span className={`font-semibold ${rarityTextClass}`}>
            {rarityInfo.label}
          </span>
          <span className={`${metaClass} tabular-nums`}>
            #{latestRoll.rollNumber}
            {pendingRollCount > 1 ? ` (+${pendingRollCount - 1})` : ''}
          </span>
        </div>

        <p className={`text-sm font-semibold ${titleClass}`}>
          {latestRoll.name}
        </p>

        <p className={`text-xs ${descClass}`}>
          {latestRoll.description}
        </p>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Close"
        className={`flex h-6 w-6 shrink-0 items-center justify-center border ${
          hasVaultColor || isDarkVoid
            ? 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white'
            : 'border-zinc-300 text-zinc-600 hover:border-black hover:text-black'
        } ${uiSmooth ? 'rounded' : 'rounded-none'}`}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
