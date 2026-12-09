export type Rarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'unique';

export type UpgradeCategory = 'power' | 'ui' | 'game' | 'color' | 'audio';

export type ColorZone =
  | 'crimson_button'
  | 'emerald_hud'
  | 'cobalt_arcade'
  | 'amber_vault'
  | 'violet_backdrop'
  | 'gold_popups'
  | 'cyan_sparks'
  | 'rose_stats'
  | 'teal_headers'
  | 'indigo_cards'
  | 'orange_crits'
  | 'lime_arcade_borders';

export type MiniGameId = 'snake' | 'pong' | 'breakout' | 'tetris';

export type ArcadeGameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface UpgradeEffects {
  addClickPower?: number;
  multiplyClickPower?: number;
  addAutoClicksPerSec?: number;
  addCritChance?: number;
  addCritMultiplier?: number;
  instantClicks?: number;
  uiFlag?:
    | 'roll_meter'
    | 'click_stats'
    | 'upgrade_list'
    | 'roll_history'
    | 'drop_odds'
    | 'nav_links'
    | 'reset_button'
    | 'black_background'
    | 'margin_repair'
    | 'readable_fonts'
    | 'smooth_corners'
    | 'floating_popups'
    | 'button_spring'
    | 'structured_console'
    | 'spacebar_click'
    | 'enter_click'
    | 'roll_percent'
    | 'cps_badge'
    | 'button_sheen'
    | 'retro_grid'
    | 'double_borders'
    | 'manual_stat'
    | 'theme_studio'
    | 'button_glow'
    | 'wide_button'
    | 'tall_button'
    | 'gradient_bar'
    | 'crit_badge'
    | 'power_badge'
    | 'total_badge'
    | 'card_shadow'
    | 'scanlines'
    | 'spotlight_bg'
    | 'c_click'
    | 'click_combo_hud'
    | 'ascend'
    | 'beat_game';
  audioTier?:
    | 'basic_beep'
    | 'arcade_clicks'
    | 'roll_chime'
    | 'game_sfx'
    | 'pitch_combo'
    | 'bass_thump'
    | 'ambient_drone'
    | 'crit_fanfare'
    | 'whisper_echo'
    | 'retro_chord'
    | 'auto_tick'
    | 'woodblock_pop'
    | 'crit_shimmer'
    | 'roll_chord'
    | 'quarter_fanfare';
  sensoryFlag?:
    | 'click_ripple'
    | 'crit_shake'
    | 'click_sparks'
    | 'tab_counter'
    | 'crit_flash'
    | 'roll_confetti'
    | 'button_tilt'
    | 'hover_pulse'
    | 'milestone_flash'
    | 'crit_ring'
    | 'confetti_colors';
  unlockGame?: MiniGameId;
  unlockColor?: ColorZone;
}

export interface UpgradeDefinition {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  category: UpgradeCategory;
  repeatable: boolean;
  effects: UpgradeEffects;
}

export interface RollLogEntry {
  rollNumber: number;
  upgradeId: string;
  rarity: Rarity;
  name: string;
  description: string;
  timestamp: number;
}

export interface CustomThemeSettings {
  bgColor: string | null;
  accentColor: string | null;
  bgImage: string | null;
  bgDim: number;
}

export interface PersistedSave {
  totalClicks: number;
  manualClicksCount: number;
  rollProgress: number;
  totalRolls: number;
  ownedCounts: Record<string, number>;
  recentRolls: RollLogEntry[];
  highScores: Record<MiniGameId, number>;
  soundMuted: boolean;
  customTheme?: CustomThemeSettings;
  ascensions?: number;
  beaten?: boolean;
}
