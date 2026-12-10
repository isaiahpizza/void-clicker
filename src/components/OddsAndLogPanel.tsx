import { useEffect } from 'react';
import {
  ASCEND_UPGRADE,
  BEAT_UPGRADE,
  RARITY_META,
  RARITY_ORDER,
  UPGRADE_CATALOG,
} from '../data/upgrades';
import { ColorZone, RollLogEntry } from '../types/game';

export type PanelTab = 'inventory' | 'history' | 'odds';

interface OddsAndLogPanelProps {
  ownedCounts: Record<string, number>;
  recentRolls: RollLogEntry[];
  unlockedColors: Set<ColorZone>;
  hasVaultColor: boolean;
  hasIndigoCards?: boolean;
  hasTealHeaders?: boolean;
  isDarkVoid: boolean;
  uiAligned: boolean;
  uiSmooth: boolean;
  showInventoryTab: boolean;
  showHistoryTab: boolean;
  showOddsTab: boolean;
  activeTab: PanelTab;
  onChangeTab: (tab: PanelTab) => void;
}

const COLOR_ZONE_LABELS: Record<ColorZone, string> = {
  crimson_button: 'Button',
  emerald_hud: 'Roll Bar',
  cobalt_arcade: 'Arcade',
  amber_vault: 'Labels',
  violet_backdrop: 'Backdrop',
  gold_popups: 'Popups',
  cyan_sparks: 'Sparks',
  rose_stats: 'Stats',
  teal_headers: 'Headers',
  indigo_cards: 'Cards',
  orange_crits: 'Crits',
  lime_arcade_borders: 'Arcade Trim',
};

export default function OddsAndLogPanel({
  ownedCounts,
  recentRolls,
  unlockedColors,
  hasVaultColor,
  hasIndigoCards = false,
  hasTealHeaders = false,
  isDarkVoid,
  uiAligned,
  uiSmooth,
  showInventoryTab,
  showHistoryTab,
  showOddsTab,
  activeTab: tab,
  onChangeTab: setTab,
}: OddsAndLogPanelProps) {
  useEffect(() => {
    const visibleTabs: PanelTab[] = [];
    if (showInventoryTab) visibleTabs.push('inventory');
    if (showHistoryTab) visibleTabs.push('history');
    if (showOddsTab) visibleTabs.push('odds');
    if (visibleTabs.length > 0 && !visibleTabs.includes(tab)) {
      setTab(visibleTabs[0]);
    }
  }, [showInventoryTab, showHistoryTab, showOddsTab, tab, setTab]);

  if (!showInventoryTab && !showHistoryTab && !showOddsTab) {
    return null;
  }

  const radiusClass = uiSmooth ? 'rounded-md' : 'rounded-none';
  const tabRadius = uiSmooth ? 'rounded' : 'rounded-none';
  const paddingClass = uiAligned ? 'p-4' : 'p-2.5';

  const hasAscendOwned = (ownedCounts[ASCEND_UPGRADE.id] ?? 0) > 0;
  const hasBeatOwned = (ownedCounts[BEAT_UPGRADE.id] ?? 0) > 0;
  const regularOwned = UPGRADE_CATALOG.filter((u) => (ownedCounts[u.id] ?? 0) > 0);
  const ownedUpgrades = [
    ...regularOwned,
    ...(hasAscendOwned ? [ASCEND_UPGRADE] : []),
    ...(hasBeatOwned ? [BEAT_UPGRADE] : []),
  ];
  const totalVisibleCatalog =
    UPGRADE_CATALOG.length + (hasAscendOwned ? 1 : 0) + (hasBeatOwned ? 1 : 0);
  const colorUpgrades = UPGRADE_CATALOG.filter((u) => u.category === 'color');

  const panelClass = hasVaultColor
    ? isDarkVoid
      ? 'border-amber-500/35 bg-zinc-950 text-white'
      : 'border-amber-500/50 bg-zinc-50 text-black'
    : hasIndigoCards
    ? isDarkVoid
      ? 'border-indigo-500/40 bg-indigo-950/35 text-white'
      : 'border-indigo-400/50 bg-indigo-50 text-black'
    : isDarkVoid
    ? 'border-zinc-800 bg-black text-white'
    : 'border-zinc-300 bg-white text-black';

  const borderMuted = isDarkVoid ? 'border-zinc-800' : 'border-zinc-200';
  const headerDivider = hasTealHeaders
    ? 'border-b-2 border-teal-500/50'
    : `border-b ${borderMuted}`;
  const textPrimary = hasTealHeaders
    ? isDarkVoid
      ? 'text-teal-300'
      : 'text-teal-700'
    : isDarkVoid
    ? 'text-white'
    : 'text-black';
  const textMuted = isDarkVoid ? 'text-zinc-400' : 'text-zinc-600';
  const subSurface = hasIndigoCards
    ? isDarkVoid
      ? 'bg-indigo-950/40'
      : 'bg-indigo-100/60'
    : isDarkVoid
    ? 'bg-zinc-950'
    : 'bg-zinc-50';

  return (
    <section
      id="upgrades"
      className={`border ${panelClass} ${radiusClass} ${paddingClass} flex flex-col gap-3`}
    >
      <div className={`flex flex-wrap items-center justify-between gap-2 ${headerDivider} pb-2.5`}>
        <div className={`flex items-center gap-1 p-0.5 border ${borderMuted} ${subSurface} ${tabRadius}`}>
          {showInventoryTab && (
            <button
              type="button"
              onClick={() => setTab('inventory')}
              className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${tabRadius} ${
                tab === 'inventory'
                  ? hasVaultColor
                    ? 'bg-amber-400 text-black'
                    : isDarkVoid
                    ? 'bg-white text-black'
                    : 'bg-black text-white'
                  : `${textMuted} hover:${textPrimary}`
              }`}
            >
              Upgrades ({ownedUpgrades.length}/{totalVisibleCatalog})
            </button>
          )}
          {showHistoryTab && (
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${tabRadius} ${
                tab === 'history'
                  ? hasVaultColor
                    ? 'bg-amber-400 text-black'
                    : isDarkVoid
                    ? 'bg-white text-black'
                    : 'bg-black text-white'
                  : `${textMuted} hover:${textPrimary}`
              }`}
            >
              Log ({recentRolls.length})
            </button>
          )}
          {showOddsTab && (
            <button
              type="button"
              id="drop-rates"
              onClick={() => setTab('odds')}
              className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${tabRadius} ${
                tab === 'odds'
                  ? hasVaultColor
                    ? 'bg-amber-400 text-black'
                    : isDarkVoid
                    ? 'bg-white text-black'
                    : 'bg-black text-white'
                  : `${textMuted} hover:${textPrimary}`
              }`}
            >
              Odds
            </button>
          )}
        </div>

        <span className={`text-xs tabular-nums ${textMuted}`}>
          {unlockedColors.size}/{colorUpgrades.length} colors
        </span>
      </div>

      {tab === 'inventory' && showInventoryTab && (
        <div className="flex flex-col gap-3">
          {ownedUpgrades.length === 0 ? (
            <div className={`border border-dashed ${borderMuted} p-4 text-center text-xs ${textMuted}`}>
              None yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ownedUpgrades.map((item) => {
                const rarity = RARITY_META[item.rarity];
                return (
                  <div
                    key={item.id}
                    className={`border px-3 py-2 ${
                      hasVaultColor
                        ? isDarkVoid
                          ? `${rarity.colorBorderClass} ${rarity.colorBgClass}`
                          : `${rarity.colorBorderClass} bg-zinc-950 text-white`
                        : `${borderMuted} ${subSurface}`
                    } ${tabRadius}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-xs font-semibold ${
                          hasVaultColor || isDarkVoid ? 'text-white' : 'text-black'
                        }`}
                      >
                        {item.name}
                      </h3>
                      <span
                        className={`text-[11px] uppercase tracking-wider font-medium ${
                          hasVaultColor
                            ? rarity.colorTextClass
                            : isDarkVoid
                            ? 'text-zinc-400'
                            : 'text-zinc-500'
                        }`}
                      >
                        {rarity.label}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 text-xs ${
                        hasVaultColor || isDarkVoid ? 'text-zinc-300' : 'text-zinc-600'
                      }`}
                    >
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className={`border-t ${borderMuted} pt-3`}>
            <h3 className={`text-[11px] uppercase tracking-wider font-medium ${textMuted}`}>
              Colors
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {colorUpgrades.map((cu) => {
                const zone = cu.effects.unlockColor!;
                const owned = unlockedColors.has(zone);
                return (
                  <div
                    key={cu.id}
                    className={`border px-2.5 py-1.5 text-xs ${
                      owned && hasVaultColor
                        ? 'border-rose-500/50 bg-rose-950/85 text-zinc-100'
                        : owned
                        ? isDarkVoid
                          ? 'border-zinc-600 bg-zinc-900 text-zinc-100'
                          : 'border-zinc-900 bg-zinc-900 text-white'
                        : isDarkVoid
                        ? 'border-zinc-900 bg-black text-zinc-600'
                        : 'border-zinc-200 bg-white text-zinc-400'
                    } ${tabRadius}`}
                  >
                    <div className="truncate font-medium">
                      {owned ? cu.name : COLOR_ZONE_LABELS[zone]}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && showHistoryTab && (
        <div className="flex flex-col gap-1.5">
          {recentRolls.length === 0 ? (
            <div className={`border border-dashed ${borderMuted} p-4 text-center text-xs ${textMuted}`}>
              No rolls yet.
            </div>
          ) : (
            recentRolls.map((entry) => {
              const rarity = RARITY_META[entry.rarity];
              return (
                <div
                  key={`${entry.rollNumber}-${entry.timestamp}`}
                  className={`flex items-center justify-between gap-2 border px-2.5 py-1.5 text-xs ${borderMuted} ${subSurface} ${tabRadius}`}
                >
                  <div className="min-w-0 truncate">
                    <span className="text-zinc-500 tabular-nums mr-2">
                      #{entry.rollNumber}
                    </span>
                    <span
                      className={`font-semibold mr-2 ${
                        hasVaultColor
                          ? isDarkVoid
                            ? rarity.colorTextClass
                            : 'text-amber-700'
                          : isDarkVoid
                          ? 'text-zinc-300'
                          : 'text-zinc-700'
                      }`}
                    >
                      {rarity.label}
                    </span>
                    <span className={`font-medium ${textPrimary}`}>{entry.name}</span>
                    <span className={`ml-1.5 ${textMuted}`}>· {entry.description}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'odds' && showOddsTab && (
        <div className={`overflow-x-auto border ${borderMuted} ${tabRadius}`}>
          <table className="w-full text-left text-xs">
            <thead className={`border-b ${borderMuted} ${subSurface} ${textMuted}`}>
              <tr>
                <th className="px-3 py-1.5 font-medium">Rarity</th>
                <th className="px-3 py-1.5 font-medium">Weight</th>
                <th className="px-3 py-1.5 font-medium">Odds</th>
                <th className="px-3 py-1.5 font-medium">Pool</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDarkVoid ? 'divide-zinc-900' : 'divide-zinc-200'}`}>
              {RARITY_ORDER.map((r) => {
                const meta = RARITY_META[r];
                const countInPool = UPGRADE_CATALOG.filter((u) => u.rarity === r).length;
                return (
                  <tr key={r} className={isDarkVoid ? 'bg-black' : 'bg-white'}>
                    <td
                      className={`px-3 py-1.5 font-semibold ${
                        hasVaultColor
                          ? isDarkVoid
                            ? meta.colorTextClass
                            : 'text-amber-800'
                          : textPrimary
                      }`}
                    >
                      {meta.label}
                    </td>
                    <td className={`px-3 py-1.5 tabular-nums ${isDarkVoid ? 'text-zinc-300' : 'text-zinc-700'}`}>
                      {meta.nominalPercent}
                    </td>
                    <td className={`px-3 py-1.5 tabular-nums ${isDarkVoid ? 'text-zinc-300' : 'text-zinc-700'}`}>
                      {meta.effectivePercent}%
                    </td>
                    <td className={`px-3 py-1.5 tabular-nums ${textMuted}`}>
                      {countInPool}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
