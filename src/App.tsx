import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import ArcadeDock from './components/ArcadeDock';
import OddsAndLogPanel, { PanelTab } from './components/OddsAndLogPanel';
import ThemeStudioPanel, { resolveWallpaperSrc } from './components/ThemeStudioPanel';
import UpgradeRevealBanner from './components/UpgradeRevealBanner';
import {
  ASCEND_UPGRADE,
  BEAT_UPGRADE,
  getClicksForNextUpgrade,
  rollRandomUpgrade,
  UPGRADE_CATALOG,
} from './data/upgrades';
import {
  ColorZone,
  CustomThemeSettings,
  MiniGameId,
  PersistedSave,
  RollLogEntry,
  UpgradeDefinition,
} from './types/game';
import { AudioConfig, soundEngine } from './utils/sound';

const STORAGE_KEY = 'void_clicker_save_v3';

interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  label: string;
  isCrit: boolean;
}

interface RippleBurst {
  id: number;
  large?: boolean;
}

interface SparkDot {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  color?: string;
}

const DEFAULT_CUSTOM_THEME: CustomThemeSettings = {
  bgColor: null,
  accentColor: null,
  bgImage: null,
  bgDim: 0.45,
};

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.56;
}

const DEFAULT_SAVE: PersistedSave = {
  totalClicks: 0,
  manualClicksCount: 0,
  rollProgress: 0,
  totalRolls: 0,
  ownedCounts: {},
  recentRolls: [],
  highScores: {
    snake: 0,
    pong: 0,
    breakout: 0,
    tetris: 0,
  },
  soundMuted: false,
  ascensions: 0,
  beaten: false,
  customTheme: { ...DEFAULT_CUSTOM_THEME },
};

function loadSave(): PersistedSave {
  if (typeof window === 'undefined') return DEFAULT_SAVE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<PersistedSave>;
    const rawTheme = parsed.customTheme;
    return {
      totalClicks: Number(parsed.totalClicks) || 0,
      manualClicksCount: Number(parsed.manualClicksCount) || 0,
      rollProgress: Number(parsed.rollProgress) || 0,
      totalRolls: Number(parsed.totalRolls) || 0,
      ownedCounts: parsed.ownedCounts ?? {},
      recentRolls: Array.isArray(parsed.recentRolls) ? parsed.recentRolls : [],
      highScores: {
        snake: parsed.highScores?.snake ?? 0,
        pong: parsed.highScores?.pong ?? 0,
        breakout: parsed.highScores?.breakout ?? 0,
        tetris: parsed.highScores?.tetris ?? 0,
      },
      soundMuted: Boolean(parsed.soundMuted),
      ascensions: Number(parsed.ascensions) || 0,
      beaten: Boolean(parsed.beaten),
      customTheme: {
        bgColor:
          typeof rawTheme?.bgColor === 'string' ? rawTheme.bgColor : null,
        accentColor:
          typeof rawTheme?.accentColor === 'string' ? rawTheme.accentColor : null,
        bgImage:
          typeof rawTheme?.bgImage === 'string'
            ? resolveWallpaperSrc(rawTheme.bgImage)
            : null,
        bgDim:
          typeof rawTheme?.bgDim === 'number'
            ? Math.min(0.85, Math.max(0.15, rawTheme.bgDim))
            : DEFAULT_CUSTOM_THEME.bgDim,
      },
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

export default function App() {
  const [save, setSave] = useState<PersistedSave>(() => loadSave());
  const saveRef = useRef<PersistedSave>(save);
  const [latestRoll, setLatestRoll] = useState<RollLogEntry | null>(null);
  const [batchRollCount, setBatchRollCount] = useState(0);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [ripples, setRipples] = useState<RippleBurst[]>([]);
  const [sparks, setSparks] = useState<SparkDot[]>([]);
  const [isShaking, setIsShaking] = useState(false);
  const [isCritFlashing, setIsCritFlashing] = useState(false);
  const [isButtonTilted, setIsButtonTilted] = useState(false);
  const [isMeterFlashing, setIsMeterFlashing] = useState(false);
  const [clickStreak, setClickStreak] = useState(0);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showAscendModal, setShowAscendModal] = useState(false);
  const [activePanelTab, setActivePanelTab] = useState<PanelTab>('inventory');

  const popupIdRef = useRef(1);
  const comboRef = useRef(0);
  const manualCarryRef = useRef(0);
  const autoCarryRef = useRef(0);
  const streakTimerRef = useRef<number | null>(null);
  const clickButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    saveRef.current = save;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }, [save]);

  const derived = useMemo(() => {
    let basePower = 1;
    let powerMult = 1;
    let autoPerSec = 0;
    let critChance = 0;
    let critMult = 3;

    const ascensions = save.ascensions ?? 0;
    critChance += ascensions * 0.05;
    critMult += ascensions * 0.5;

    const uiFlags = new Set<string>();
    const audioTiers = new Set<string>();
    const sensoryFlags = new Set<string>();
    const unlockedColors = new Set<ColorZone>();
    const unlockedGames: MiniGameId[] = [];
    let ownedRegularCount = 0;

    for (const upgrade of UPGRADE_CATALOG) {
      const owned = (save.ownedCounts[upgrade.id] ?? 0) > 0;
      if (!owned) continue;
      ownedRegularCount += 1;

      const fx = upgrade.effects;
      if (fx.addClickPower) basePower += fx.addClickPower;
      if (fx.multiplyClickPower) powerMult *= fx.multiplyClickPower;
      if (fx.addAutoClicksPerSec) autoPerSec += fx.addAutoClicksPerSec;
      if (fx.addCritChance) critChance += fx.addCritChance;
      if (fx.addCritMultiplier) critMult += fx.addCritMultiplier;
      if (fx.uiFlag) uiFlags.add(fx.uiFlag);
      if (fx.audioTier) audioTiers.add(fx.audioTier);
      if (fx.sensoryFlag) sensoryFlags.add(fx.sensoryFlag);
      if (fx.unlockGame && !unlockedGames.includes(fx.unlockGame)) {
        unlockedGames.push(fx.unlockGame);
      }
      if (fx.unlockColor) unlockedColors.add(fx.unlockColor);
    }

    const uiAscend = (save.ownedCounts[ASCEND_UPGRADE.id] ?? 0) > 0;
    const uiBeatGame = (save.ownedCounts[BEAT_UPGRADE.id] ?? 0) > 0;

    const hasBasicBeep = audioTiers.has('basic_beep');
    const hasArcadeClicks = audioTiers.has('arcade_clicks');
    const hasRollChime = audioTiers.has('roll_chime');
    const hasGameSfx = audioTiers.has('game_sfx');
    const hasPitchCombo = audioTiers.has('pitch_combo');
    const hasBassThump = audioTiers.has('bass_thump');
    const hasAmbientDrone = audioTiers.has('ambient_drone');
    const hasCritFanfare = audioTiers.has('crit_fanfare');
    const hasWhisperEcho = audioTiers.has('whisper_echo');
    const hasRetroChord = audioTiers.has('retro_chord');
    const hasAutoTick = audioTiers.has('auto_tick');
    const hasWoodblockPop = audioTiers.has('woodblock_pop');
    const hasCritShimmer = audioTiers.has('crit_shimmer');
    const hasRollChord = audioTiers.has('roll_chord');
    const hasQuarterFanfare = audioTiers.has('quarter_fanfare');
    const hasAnyAudio =
      hasBasicBeep ||
      hasArcadeClicks ||
      hasRollChime ||
      hasGameSfx ||
      hasPitchCombo ||
      hasBassThump ||
      hasAmbientDrone ||
      hasCritFanfare ||
      hasWhisperEcho ||
      hasRetroChord ||
      hasAutoTick ||
      hasWoodblockPop ||
      hasCritShimmer ||
      hasRollChord ||
      hasQuarterFanfare;

    // Max click power = 3, max auto-clicks = 3
    const cappedClickPower = Math.min(
      3,
      Math.max(1, Number((basePower * powerMult).toFixed(2)))
    );
    const cappedAutoCps = Math.min(3, Number(autoPerSec.toFixed(2)));

    return {
      clickPower: cappedClickPower,
      autoClicksPerSec: cappedAutoCps,
      critChance: Math.min(0.75, critChance),
      critMultiplier: Number(critMult.toFixed(2)),
      uiRollMeter: uiFlags.has('roll_meter'),
      uiClickStats: uiFlags.has('click_stats'),
      uiUpgradeList: uiFlags.has('upgrade_list'),
      uiRollHistory: uiFlags.has('roll_history'),
      uiDropOdds: uiFlags.has('drop_odds'),
      uiNavLinks: uiFlags.has('nav_links'),
      uiResetButton: uiFlags.has('reset_button'),
      isDarkVoid: uiFlags.has('black_background'),
      uiAligned: uiFlags.has('margin_repair'),
      uiReadableFonts: uiFlags.has('readable_fonts'),
      uiSmooth: uiFlags.has('smooth_corners'),
      uiFloatingPopups: uiFlags.has('floating_popups'),
      uiButtonSpring: uiFlags.has('button_spring'),
      uiStructured: uiFlags.has('structured_console'),
      uiSpacebarClick: uiFlags.has('spacebar_click'),
      uiEnterClick: uiFlags.has('enter_click'),
      uiCClick: uiFlags.has('c_click'),
      uiRollPercent: uiFlags.has('roll_percent'),
      uiCpsBadge: uiFlags.has('cps_badge'),
      uiPowerBadge: uiFlags.has('power_badge'),
      uiCritBadge: uiFlags.has('crit_badge'),
      uiTotalBadge: uiFlags.has('total_badge'),
      uiClickComboHud: uiFlags.has('click_combo_hud'),
      uiButtonSheen: uiFlags.has('button_sheen'),
      uiButtonGlow: uiFlags.has('button_glow'),
      uiWideButton: uiFlags.has('wide_button'),
      uiTallButton: uiFlags.has('tall_button'),
      uiGradientBar: uiFlags.has('gradient_bar'),
      uiCardShadow: uiFlags.has('card_shadow'),
      uiScanlines: uiFlags.has('scanlines'),
      uiSpotlightBg: uiFlags.has('spotlight_bg'),
      uiRetroGrid: uiFlags.has('retro_grid'),
      uiDoubleBorders: uiFlags.has('double_borders'),
      uiManualStat: uiFlags.has('manual_stat'),
      uiThemeStudio: uiFlags.has('theme_studio'),
      uiAscend,
      uiBeatGame,
      ownedUpgradeCount:
        ownedRegularCount + (uiAscend ? 1 : 0) + (uiBeatGame ? 1 : 0),
      hasAnyAudio,
      hasBasicBeep,
      hasArcadeClicks,
      hasRollChime,
      hasGameSfx,
      hasPitchCombo,
      hasBassThump,
      hasAmbientDrone,
      hasCritFanfare,
      hasWhisperEcho,
      hasRetroChord,
      hasAutoTick,
      hasWoodblockPop,
      hasCritShimmer,
      hasRollChord,
      hasQuarterFanfare,
      hasClickRipple: sensoryFlags.has('click_ripple'),
      hasCritShake: sensoryFlags.has('crit_shake'),
      hasClickSparks: sensoryFlags.has('click_sparks'),
      hasTabCounter: sensoryFlags.has('tab_counter'),
      hasCritFlash: sensoryFlags.has('crit_flash'),
      hasRollConfetti: sensoryFlags.has('roll_confetti'),
      hasButtonTilt: sensoryFlags.has('button_tilt'),
      hasHoverPulse: sensoryFlags.has('hover_pulse'),
      hasMilestoneFlash: sensoryFlags.has('milestone_flash'),
      hasCritRing: sensoryFlags.has('crit_ring'),
      hasConfettiColors: sensoryFlags.has('confetti_colors'),
      unlockedGames,
      unlockedColors,
      hasCrimsonButton: unlockedColors.has('crimson_button'),
      hasEmeraldHud: unlockedColors.has('emerald_hud'),
      hasArcadeColor: unlockedColors.has('cobalt_arcade'),
      hasVaultColor: unlockedColors.has('amber_vault'),
      hasVioletBackdrop: unlockedColors.has('violet_backdrop'),
      hasGoldPopups: unlockedColors.has('gold_popups'),
      hasCyanSparks: unlockedColors.has('cyan_sparks'),
      hasRoseStats: unlockedColors.has('rose_stats'),
      hasTealHeaders: unlockedColors.has('teal_headers'),
      hasIndigoCards: unlockedColors.has('indigo_cards'),
      hasOrangeCrits: unlockedColors.has('orange_crits'),
      hasLimeArcadeBorders: unlockedColors.has('lime_arcade_borders'),
    };
  }, [save.ownedCounts, save.ascensions]);

  const audioConfig: AudioConfig = useMemo(
    () => ({
      enabled: derived.hasAnyAudio && !save.soundMuted,
      hasBasicBeep: derived.hasBasicBeep,
      hasArcadeClicks: derived.hasArcadeClicks,
      hasRollChime: derived.hasRollChime,
      hasGameSfx: derived.hasGameSfx,
      hasPitchCombo: derived.hasPitchCombo,
      hasBassThump: derived.hasBassThump,
      hasAmbientDrone: derived.hasAmbientDrone,
      hasCritFanfare: derived.hasCritFanfare,
      hasWhisperEcho: derived.hasWhisperEcho,
      hasRetroChord: derived.hasRetroChord,
      hasAutoTick: derived.hasAutoTick,
      hasWoodblockPop: derived.hasWoodblockPop,
      hasCritShimmer: derived.hasCritShimmer,
      hasRollChord: derived.hasRollChord,
      hasQuarterFanfare: derived.hasQuarterFanfare,
    }),
    [
      derived.hasAnyAudio,
      derived.hasBasicBeep,
      derived.hasArcadeClicks,
      derived.hasRollChime,
      derived.hasGameSfx,
      derived.hasPitchCombo,
      derived.hasBassThump,
      derived.hasAmbientDrone,
      derived.hasCritFanfare,
      derived.hasWhisperEcho,
      derived.hasRetroChord,
      derived.hasAutoTick,
      derived.hasWoodblockPop,
      derived.hasCritShimmer,
      derived.hasRollChord,
      derived.hasQuarterFanfare,
      save.soundMuted,
    ]
  );

  const currentTheme = save.customTheme ?? DEFAULT_CUSTOM_THEME;
  const activeBgColor = derived.uiThemeStudio ? currentTheme.bgColor : null;
  const activeAccentColor = derived.uiThemeStudio ? currentTheme.accentColor : null;
  const activeBgImage = derived.uiThemeStudio ? currentTheme.bgImage : null;
  const activeBgDim = currentTheme.bgDim ?? DEFAULT_CUSTOM_THEME.bgDim;

  const effectiveIsDark = activeBgImage
    ? activeBgDim >= 0.35
      ? true
      : activeBgColor
      ? !isLightHex(activeBgColor)
      : derived.isDarkVoid
    : activeBgColor
    ? !isLightHex(activeBgColor)
    : derived.isDarkVoid;

  // Sync html/body background with white start, Rare black unlock, or custom Theme Studio color
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const bg = activeBgColor ?? (derived.isDarkVoid ? '#000000' : '#ffffff');
    const fg = effectiveIsDark ? '#ffffff' : '#000000';
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    document.body.style.color = fg;
  }, [activeBgColor, derived.isDarkVoid, effectiveIsDark]);

  // Live Tab Counter sensory upgrade (one thing: total clicks in tab title)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (derived.hasTabCounter) {
      document.title = `${save.totalClicks.toLocaleString()} clicks · void-clicker`;
    } else {
      document.title = 'Void Clicker';
    }
  }, [derived.hasTabCounter, save.totalClicks]);

  // Ambient Drone audio lifecycle
  useEffect(() => {
    soundEngine.syncAmbientDrone(
      audioConfig.enabled && audioConfig.hasAmbientDrone
    );
    return () => soundEngine.stopAmbientDrone();
  }, [audioConfig.enabled, audioConfig.hasAmbientDrone]);

  const gameSoundEnabled = audioConfig.enabled && audioConfig.hasGameSfx;

  const awardClicks = useCallback(
    (amount: number, isManual: boolean) => {
      if (amount <= 0) return;

      const prev = saveRef.current;
      let nextTotalClicks = prev.totalClicks + amount;
      const nextManual = prev.manualClicksCount + (isManual ? 1 : 0);
      let nextProgress = prev.rollProgress + amount;
      let nextRolls = prev.totalRolls;
      const nextOwned = { ...prev.ownedCounts };
      let nextHistory = [...prev.recentRolls];
      const rolledEntries: RollLogEntry[] = [];

      let ownedRegularCount = UPGRADE_CATALOG.filter(
        (u) => (nextOwned[u.id] ?? 0) > 0
      ).length;
      let hasAscend = (nextOwned[ASCEND_UPGRADE.id] ?? 0) > 0;
      let hasBeat = (nextOwned[BEAT_UPGRADE.id] ?? 0) > 0;
      const ascensions = prev.ascensions ?? 0;

      while (
        nextProgress >=
        getClicksForNextUpgrade(
          ownedRegularCount + (hasAscend ? 1 : 0) + (hasBeat ? 1 : 0),
          ascensions,
          hasAscend,
          hasBeat
        )
      ) {
        nextProgress -= getClicksForNextUpgrade(
          ownedRegularCount + (hasAscend ? 1 : 0) + (hasBeat ? 1 : 0),
          ascensions,
          hasAscend,
          hasBeat
        );
        nextRolls += 1;

        const won: UpgradeDefinition | null = rollRandomUpgrade(nextOwned);
        if (!won) {
          nextTotalClicks += 250;
          continue;
        }

        nextOwned[won.id] = 1;
        if (won.id === ASCEND_UPGRADE.id) {
          hasAscend = true;
        } else if (won.id === BEAT_UPGRADE.id) {
          hasBeat = true;
        } else {
          ownedRegularCount += 1;
        }
        if (won.effects.instantClicks) {
          nextTotalClicks += won.effects.instantClicks;
        }

        const entry: RollLogEntry = {
          rollNumber: nextRolls,
          upgradeId: won.id,
          rarity: won.rarity,
          name: won.name,
          description: won.description,
          timestamp: Date.now() + nextRolls,
        };
        rolledEntries.push(entry);
        nextHistory = [entry, ...nextHistory].slice(0, 40);
      }

      const nextSave: PersistedSave = {
        ...prev,
        totalClicks: nextTotalClicks,
        manualClicksCount: nextManual,
        rollProgress: nextProgress,
        totalRolls: nextRolls,
        ownedCounts: nextOwned,
        recentRolls: nextHistory,
        beaten: Boolean(prev.beaten || hasBeat),
      };

      saveRef.current = nextSave;
      setSave(nextSave);

      if (rolledEntries.length > 0) {
        const last = rolledEntries[rolledEntries.length - 1];
        setLatestRoll(last);
        setBatchRollCount(rolledEntries.length);
        soundEngine.playUpgradeRoll(audioConfig, last.rarity);

        if (derived.hasMilestoneFlash) {
          setIsMeterFlashing(true);
          window.setTimeout(() => setIsMeterFlashing(false), 320);
        }

        if (derived.hasRollConfetti && clickButtonRef.current) {
          const rect = clickButtonRef.current.getBoundingClientRect();
          const cx = rect.width / 2;
          const cy = rect.height / 2;
          const palette = ['#f43f5e', '#fbbf24', '#34d399', '#38bdf8', '#a78bfa'];
          const confetti: SparkDot[] = Array.from({ length: 12 }, (_, i) => {
            const angle = (Math.PI * 2 * i) / 12;
            const dist = 38 + Math.random() * 34;
            return {
              id: popupIdRef.current++,
              x: cx,
              y: cy,
              tx: Math.round(Math.cos(angle) * dist),
              ty: Math.round(Math.sin(angle) * dist),
              color: derived.hasConfettiColors
                ? palette[i % palette.length]
                : undefined,
            };
          });
          setSparks((prevSp) => [...prevSp.slice(-18), ...confetti]);
          const cIds = new Set(confetti.map((c) => c.id));
          window.setTimeout(() => {
            setSparks((prevSp) => prevSp.filter((s) => !cIds.has(s.id)));
          }, 440);
        }
      }
    },
    [audioConfig, derived.hasConfettiColors, derived.hasMilestoneFlash, derived.hasRollConfetti]
  );

  // Auto-clicker tick loop
  useEffect(() => {
    if (derived.autoClicksPerSec <= 0) return;

    const tickMs = 200;
    const timer = window.setInterval(() => {
      autoCarryRef.current += derived.autoClicksPerSec * (tickMs / 1000);
      const wholeClicks = Math.floor(autoCarryRef.current);
      if (wholeClicks >= 1) {
        autoCarryRef.current -= wholeClicks;
        soundEngine.playAutoTick(audioConfig);
        awardClicks(wholeClicks, false);
      }
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [derived.autoClicksPerSec, awardClicks, audioConfig]);

  const handleMainClick = useCallback(
    (clientX?: number, clientY?: number) => {
      const isCrit =
        derived.critChance > 0 && Math.random() < derived.critChance;
      const rawGain = isCrit
        ? derived.clickPower * derived.critMultiplier
        : derived.clickPower;

      manualCarryRef.current += rawGain;
      const gained = Math.max(1, Math.floor(manualCarryRef.current));
      manualCarryRef.current = Math.max(0, manualCarryRef.current - gained);

      comboRef.current += 1;
      const nextCombo = comboRef.current;

      soundEngine.playClick(
        audioConfig,
        isCrit,
        nextCombo - 1,
        saveRef.current.manualClicksCount + 1
      );
      if (audioConfig.enabled && audioConfig.hasAmbientDrone) {
        soundEngine.syncAmbientDrone(true);
      }
      awardClicks(gained, true);

      if (derived.hasPitchCombo || derived.uiClickComboHud) {
        setClickStreak(nextCombo);
        if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
        streakTimerRef.current = window.setTimeout(() => {
          comboRef.current = 0;
          setClickStreak(0);
        }, 1200);
      }

      if (derived.hasButtonTilt) {
        setIsButtonTilted(true);
        window.setTimeout(() => setIsButtonTilted(false), 120);
      }

      if (derived.hasCritShake && isCrit) {
        setIsShaking(true);
        window.setTimeout(() => setIsShaking(false), 240);
      }

      if (derived.hasCritFlash && isCrit) {
        setIsCritFlashing(true);
        window.setTimeout(() => setIsCritFlashing(false), 180);
      }

      if (derived.hasClickRipple || (derived.hasCritRing && isCrit)) {
        const rid = popupIdRef.current++;
        const newRipples: RippleBurst[] = [
          ...(derived.hasClickRipple ? [{ id: rid }] : []),
          ...(derived.hasCritRing && isCrit
            ? [{ id: popupIdRef.current++, large: true }]
            : []),
        ];
        if (newRipples.length > 0) {
          const rIds = new Set(newRipples.map((r) => r.id));
          setRipples((prev) => [...prev.slice(-4), ...newRipples]);
          window.setTimeout(() => {
            setRipples((prev) => prev.filter((r) => !rIds.has(r.id)));
          }, 390);
        }
      }

      if (derived.hasClickSparks && clickButtonRef.current) {
        const rect = clickButtonRef.current.getBoundingClientRect();
        const x = clientX !== undefined ? clientX - rect.left : rect.width / 2;
        const y = clientY !== undefined ? clientY - rect.top : rect.height / 2;
        const palette = ['#f43f5e', '#fbbf24', '#34d399', '#38bdf8', '#a78bfa', '#fb923c'];
        const batch: SparkDot[] = Array.from({ length: 6 }, (_, i) => {
          const angle = (Math.PI * 2 * i) / 6 + (Math.random() * 0.5 - 0.25);
          const dist = 26 + Math.random() * 24;
          return {
            id: popupIdRef.current++,
            x,
            y,
            tx: Math.round(Math.cos(angle) * dist),
            ty: Math.round(Math.sin(angle) * dist),
            color: derived.hasConfettiColors
              ? palette[Math.floor(Math.random() * palette.length)]
              : undefined,
          };
        });
        setSparks((prev) => [...prev.slice(-18), ...batch]);
        const batchIds = new Set(batch.map((b) => b.id));
        window.setTimeout(() => {
          setSparks((prev) => prev.filter((s) => !batchIds.has(s.id)));
        }, 430);
      }

      if (derived.uiFloatingPopups && clickButtonRef.current) {
        const rect = clickButtonRef.current.getBoundingClientRect();
        const x =
          clientX !== undefined ? clientX - rect.left : rect.width / 2;
        const y =
          clientY !== undefined ? clientY - rect.top : rect.height / 2;
        const id = popupIdRef.current++;
        setPopups((prev) => [
          ...prev.slice(-10),
          {
            id,
            x,
            y,
            label: isCrit ? `+${gained} CRIT` : `+${gained}`,
            isCrit,
          },
        ]);
        window.setTimeout(() => {
          setPopups((prev) => prev.filter((p) => p.id !== id));
        }, 650);
      }
    },
    [
      audioConfig,
      awardClicks,
      derived.clickPower,
      derived.critChance,
      derived.critMultiplier,
      derived.hasButtonTilt,
      derived.hasClickRipple,
      derived.hasClickSparks,
      derived.hasConfettiColors,
      derived.hasCritFlash,
      derived.hasCritRing,
      derived.hasCritShake,
      derived.hasPitchCombo,
      derived.uiClickComboHud,
      derived.uiFloatingPopups,
    ]
  );

  // Spacebar / Enter / C click shortcuts
  useEffect(() => {
    if (!derived.uiSpacebarClick && !derived.uiEnterClick && !derived.uiCClick) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (derived.uiSpacebarClick && e.code === 'Space') {
        e.preventDefault();
        handleMainClick();
      } else if (derived.uiEnterClick && e.code === 'Enter') {
        e.preventDefault();
        handleMainClick();
      } else if (derived.uiCClick && e.key.toLowerCase() === 'c') {
        handleMainClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    derived.uiSpacebarClick,
    derived.uiEnterClick,
    derived.uiCClick,
    handleMainClick,
  ]);

  const handleUpdateHighScore = useCallback((gameId: MiniGameId, score: number) => {
    setSave((prev) => {
      if (score <= (prev.highScores[gameId] ?? 0)) return prev;
      return {
        ...prev,
        highScores: {
          ...prev.highScores,
          [gameId]: score,
        },
      };
    });
  }, []);

  const handleEarnBonusClicks = useCallback(
    (clicks: number) => {
      awardClicks(clicks, false);
    },
    [awardClicks]
  );

  const handleConfirmReset = () => {
    manualCarryRef.current = 0;
    autoCarryRef.current = 0;
    comboRef.current = 0;
    setClickStreak(0);
    soundEngine.stopAmbientDrone();
    setLatestRoll(null);
    setBatchRollCount(0);
    setPopups([]);
    setRipples([]);
    setSparks([]);
    saveRef.current = DEFAULT_SAVE;
    setSave(DEFAULT_SAVE);
    window.localStorage.removeItem(STORAGE_KEY);
    setShowResetModal(false);
  };

  const handleConfirmAscend = () => {
    manualCarryRef.current = 0;
    autoCarryRef.current = 0;
    comboRef.current = 0;
    setClickStreak(0);
    soundEngine.stopAmbientDrone();
    setLatestRoll(null);
    setBatchRollCount(0);
    setPopups([]);
    setRipples([]);
    setSparks([]);
    const prev = saveRef.current;
    const nextSave: PersistedSave = {
      ...DEFAULT_SAVE,
      ascensions: (prev.ascensions ?? 0) + 1,
      beaten: prev.beaten,
      highScores: prev.highScores,
      soundMuted: prev.soundMuted,
      customTheme: prev.customTheme,
    };
    saveRef.current = nextSave;
    setSave(nextSave);
    setShowAscendModal(false);
  };

  const clicksNeeded = getClicksForNextUpgrade(
    derived.ownedUpgradeCount,
    save.ascensions ?? 0,
    derived.uiAscend,
    derived.uiBeatGame
  );
  const progressPct = Math.min(100, (save.rollProgress / clicksNeeded) * 100);

  const isDarkVoid = effectiveIsDark;
  const hasLedgerTabs =
    derived.uiUpgradeList || derived.uiRollHistory || derived.uiDropOdds;
  const hasHudElements = derived.uiRollMeter || derived.uiClickStats;
  const hasAnySectionBelow =
    hasHudElements ||
    hasLedgerTabs ||
    derived.uiThemeStudio ||
    derived.uiAscend ||
    derived.uiBeatGame ||
    derived.unlockedGames.length > 0;

  const fontClass = derived.uiReadableFonts ? 'font-body-evolved' : 'font-raw';
  const headingFontClass = derived.uiReadableFonts ? 'font-display-evolved' : 'font-raw';
  const monoClass = derived.uiReadableFonts ? 'font-mono-evolved' : 'font-raw';
  const radiusClass = derived.uiSmooth ? 'rounded-md' : 'rounded-none';
  const btnRadiusClass = derived.uiSmooth ? 'rounded' : 'rounded-none';

  const rootBgClass = activeBgImage
    ? isDarkVoid
      ? 'bg-transparent text-white'
      : 'bg-transparent text-black'
    : activeBgColor
    ? isDarkVoid
      ? 'text-white'
      : 'text-black'
    : isDarkVoid
    ? 'bg-black text-white'
    : 'bg-white text-black';

  const pageBackdropStyle: CSSProperties | undefined = (() => {
    const layers: string[] = [];
    const sizes: string[] = [];
    if (derived.uiSpotlightBg) {
      layers.push(
        isDarkVoid
          ? 'radial-gradient(circle 420px at 50% 28%, rgba(255, 255, 255, 0.08), transparent 72%)'
          : 'radial-gradient(circle 420px at 50% 28%, rgba(0, 0, 0, 0.06), transparent 72%)'
      );
      sizes.push('100% 100%');
    }
    if (derived.hasVioletBackdrop) {
      layers.push(
        isDarkVoid
          ? 'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(139, 92, 246, 0.2), transparent 70%)'
          : 'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(139, 92, 246, 0.12), transparent 70%)'
      );
      sizes.push('100% 100%');
    }
    if (derived.uiRetroGrid) {
      const line = isDarkVoid
        ? 'rgba(255, 255, 255, 0.045)'
        : 'rgba(0, 0, 0, 0.045)';
      layers.push(
        `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`
      );
      sizes.push('36px 36px', '36px 36px');
    }
    const style: CSSProperties = {};
    if (activeBgColor && !activeBgImage) {
      style.backgroundColor = activeBgColor;
    }
    if (layers.length > 0) {
      style.backgroundImage = layers.join(', ');
      style.backgroundSize = sizes.join(', ');
    }
    return Object.keys(style).length > 0 ? style : undefined;
  })();

  const headerBorderClass = derived.hasTealHeaders
    ? 'border-b-2 border-teal-500/65'
    : derived.uiNavLinks || derived.uiResetButton
    ? derived.hasVioletBackdrop
      ? 'border-b border-violet-500/35'
      : isDarkVoid
      ? 'border-b border-zinc-800'
      : 'border-b border-zinc-300'
    : '';

  const shadowClass = derived.uiCardShadow
    ? isDarkVoid
      ? 'shadow-lg shadow-black/60'
      : 'shadow-md shadow-zinc-900/10'
    : '';

  const primarySurfaceClass = (() => {
    if (!hasHudElements && !derived.uiAligned && !activeBgImage) {
      return '';
    }
    const doubleFrame = derived.uiDoubleBorders
      ? isDarkVoid
        ? 'ring-1 ring-inset ring-zinc-700'
        : 'ring-1 ring-inset ring-zinc-400'
      : '';
    if (derived.uiStructured) {
      if (derived.hasVioletBackdrop) {
        return `${
          isDarkVoid
            ? 'border border-violet-500/35 bg-zinc-950'
            : 'border border-violet-400/50 bg-zinc-50'
        } ${doubleFrame} ${shadowClass}`;
      }
      return `${
        isDarkVoid
          ? 'border border-zinc-800 bg-zinc-950'
          : 'border border-zinc-300 bg-zinc-50'
      } ${doubleFrame} ${shadowClass}`;
    }
    if (derived.uiAligned || activeBgImage) {
      return `${
        isDarkVoid ? 'border border-zinc-800 bg-black' : 'border border-zinc-300 bg-white'
      } ${doubleFrame} ${shadowClass}`;
    }
    return `${
      isDarkVoid
        ? 'border border-zinc-700 bg-black'
        : 'border border-zinc-400 bg-white'
    } ${doubleFrame} ${shadowClass}`;
  })();

  const mainButtonClasses = (() => {
    const sheenClass = derived.uiButtonSheen ? 'hover:-translate-y-0.5' : '';
    const hoverPulseClass = derived.hasHoverPulse ? 'hover:scale-[1.015]' : '';
    const tiltClass = isButtonTilted ? '-rotate-1 translate-y-[1px]' : '';
    const glowClass = derived.uiButtonGlow
      ? activeAccentColor
        ? 'shadow-[0_0_20px_rgba(255,255,255,0.2)]'
        : derived.hasCrimsonButton
        ? 'shadow-[0_0_20px_rgba(239,68,68,0.35)]'
        : isDarkVoid
        ? 'shadow-[0_0_18px_rgba(255,255,255,0.18)]'
        : 'shadow-[0_0_18px_rgba(0,0,0,0.14)]'
      : '';
    const flashClass = isCritFlashing
      ? derived.hasOrangeCrits
        ? 'ring-2 ring-orange-400'
        : 'ring-2 ring-amber-300'
      : '';
    const sharpRadius = derived.uiSmooth ? 'rounded-md' : 'rounded-none';
    if (activeAccentColor) {
      return `border transition-all hover:brightness-110 ${sharpRadius} ${sheenClass} ${hoverPulseClass} ${tiltClass} ${glowClass} ${flashClass}`;
    }
    if (derived.hasCrimsonButton) {
      return `border border-red-500 bg-red-600 text-white hover:bg-red-500 ${sharpRadius} ${sheenClass} ${hoverPulseClass} ${tiltClass} ${glowClass} ${flashClass}`;
    }
    if (!derived.uiSmooth) {
      return `${
        isDarkVoid
          ? 'border border-zinc-400 bg-zinc-900 text-white hover:bg-zinc-800 rounded-none'
          : 'border border-black bg-zinc-100 text-black hover:bg-zinc-200 rounded-none'
      } ${sheenClass} ${hoverPulseClass} ${tiltClass} ${glowClass} ${flashClass}`;
    }
    return `${
      isDarkVoid
        ? 'border border-white bg-white text-black hover:bg-zinc-200 rounded-md'
        : 'border border-black bg-black text-white hover:bg-zinc-800 rounded-md'
    } ${sheenClass} ${hoverPulseClass} ${tiltClass} ${glowClass} ${flashClass}`;
  })();

  const mainButtonStyle: CSSProperties | undefined = activeAccentColor
    ? {
        backgroundColor: activeAccentColor,
        borderColor: activeAccentColor,
        color: isLightHex(activeAccentColor) ? '#000000' : '#ffffff',
      }
    : undefined;

  const progressFillClass = `${
    derived.hasEmeraldHud
      ? 'bg-emerald-500'
      : isDarkVoid
      ? 'bg-zinc-200'
      : 'bg-black'
  } ${derived.uiGradientBar ? 'bg-gradient-to-r from-white/0 via-white/35 to-white/0' : ''} ${
    isMeterFlashing ? 'brightness-150' : ''
  }`;
  const hudAccentText = derived.hasEmeraldHud
    ? isDarkVoid
      ? 'text-emerald-400'
      : 'text-emerald-700'
    : derived.hasRoseStats
    ? isDarkVoid
      ? 'text-rose-400'
      : 'text-rose-600'
    : isDarkVoid
    ? 'text-white'
    : 'text-black';
  const statValueColorClass = derived.hasRoseStats
    ? isDarkVoid
      ? 'text-rose-400'
      : 'text-rose-600'
    : isDarkVoid
    ? 'text-white'
    : 'text-black';

  const mutedTextClass = isDarkVoid ? 'text-zinc-400' : 'text-zinc-600';
  const subtleBorderClass = isDarkVoid ? 'border-zinc-800' : 'border-zinc-300';

  const handleChangeCustomTheme = useCallback((nextTheme: CustomThemeSettings) => {
    setSave((prev) => ({
      ...prev,
      customTheme: nextTheme,
    }));
  }, []);

  const handleResetCustomTheme = useCallback(() => {
    setSave((prev) => ({
      ...prev,
      customTheme: { ...DEFAULT_CUSTOM_THEME },
    }));
  }, []);

  return (
    <div
      style={pageBackdropStyle}
      className={`relative min-h-screen transition-colors duration-300 ${rootBgClass} ${fontClass}`}
    >

      {activeBgImage && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={activeBgImage}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 bg-black transition-opacity duration-200"
            style={{ opacity: activeBgDim }}
          />
        </div>
      )}

      {derived.uiScanlines && (
        <div
          className="pointer-events-none fixed inset-0 z-20 opacity-[0.045]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, #000000 3px, #000000 4px)',
          }}
        />
      )}

      {/* Top Bar: Always keeps void-clicker at the top; controls unlock via upgrades */}
      <header
        className={`relative z-10 ${headerBorderClass} ${
          activeBgImage
            ? isDarkVoid
              ? 'bg-black/45 backdrop-blur-sm'
              : 'bg-white/75 backdrop-blur-sm'
            : ''
        } ${derived.uiAligned ? 'px-6 py-4' : 'px-3 py-3'}`}
      >
        <div
          className={`mx-auto flex items-center justify-between gap-8 ${
            derived.uiAligned ? 'max-w-[1200px]' : 'max-w-3xl'
          }`}
        >
          <a
            href="#top"
            className={`text-lg font-bold tracking-tight whitespace-nowrap shrink-0 ${
              derived.hasTealHeaders
                ? isDarkVoid
                  ? 'text-teal-300'
                  : 'text-teal-700'
                : isDarkVoid
                ? 'text-white'
                : 'text-black'
            } ${headingFontClass}`}
          >
            void-clicker
          </a>

          {derived.uiNavLinks && (
            <nav
              className={`hidden md:flex items-center gap-6 text-sm ${
                derived.hasTealHeaders
                  ? isDarkVoid
                    ? 'text-teal-400/80'
                    : 'text-teal-700/80'
                  : mutedTextClass
              }`}
            >
              <a
                href="#clicker"
                className={`transition-colors whitespace-nowrap shrink-0 ${
                  isDarkVoid ? 'hover:text-white' : 'hover:text-black'
                }`}
              >
                Clicker
              </a>
              {derived.unlockedGames.length > 0 && (
                <a
                  href="#arcade"
                  className={`transition-colors whitespace-nowrap shrink-0 ${
                    isDarkVoid ? 'hover:text-white' : 'hover:text-black'
                  }`}
                >
                  Arcade
                </a>
              )}
              {derived.uiUpgradeList && (
                <a
                  href="#upgrades"
                  onClick={() => setActivePanelTab('inventory')}
                  className={`transition-colors whitespace-nowrap shrink-0 ${
                    isDarkVoid ? 'hover:text-white' : 'hover:text-black'
                  }`}
                >
                  Upgrades
                </a>
              )}
              {derived.uiDropOdds && (
                <a
                  href="#drop-rates"
                  onClick={() => setActivePanelTab('odds')}
                  className={`transition-colors whitespace-nowrap shrink-0 ${
                    isDarkVoid ? 'hover:text-white' : 'hover:text-black'
                  }`}
                >
                  Odds
                </a>
              )}
            </nav>
          )}

          {(derived.uiResetButton ||
            derived.hasAnyAudio ||
            (save.ascensions ?? 0) > 0 ||
            save.beaten) && (
            <div className="flex items-center gap-2 shrink-0">
              {save.beaten && (
                <span
                  className={`border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${btnRadiusClass} ${monoClass} ${
                    isDarkVoid
                      ? 'border-emerald-500/60 text-emerald-300'
                      : 'border-emerald-600 text-emerald-700'
                  }`}
                >
                  Cleared
                </span>
              )}
              {(save.ascensions ?? 0) > 0 && (
                <span
                  className={`border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${btnRadiusClass} ${monoClass} ${
                    isDarkVoid
                      ? 'border-zinc-700 text-amber-300'
                      : 'border-zinc-400 text-amber-700'
                  }`}
                >
                  Asc {save.ascensions}
                </span>
              )}

              {derived.hasAnyAudio && (
                <button
                  type="button"
                  onClick={() =>
                    setSave((prev) => ({
                      ...prev,
                      soundMuted: !prev.soundMuted,
                    }))
                  }
                  aria-label={save.soundMuted ? 'Unmute sound' : 'Mute sound'}
                  className={`flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${btnRadiusClass} ${
                    derived.hasTealHeaders
                      ? isDarkVoid
                        ? 'border-teal-500/55 text-teal-200 hover:border-teal-400 hover:text-white'
                        : 'border-teal-600/70 text-teal-800 hover:border-teal-700'
                      : isDarkVoid
                      ? 'border-zinc-800 text-zinc-200 hover:border-zinc-500 hover:text-white'
                      : 'border-zinc-300 text-zinc-800 hover:border-black hover:text-black'
                  }`}
                >
                  {save.soundMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>{save.soundMuted ? 'Muted' : 'Sound'}</span>
                </button>
              )}

              {derived.uiResetButton && (
                <button
                  type="button"
                  onClick={() => setShowResetModal(true)}
                  className={`border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${btnRadiusClass} ${
                    derived.hasTealHeaders
                      ? isDarkVoid
                        ? 'border-teal-500/55 text-teal-200 hover:border-teal-400 hover:text-white'
                        : 'border-teal-600/70 text-teal-800 hover:border-teal-700'
                      : isDarkVoid
                      ? 'border-zinc-800 text-zinc-200 hover:border-zinc-500 hover:text-white'
                      : 'border-zinc-300 text-zinc-800 hover:border-black hover:text-black'
                  }`}
                >
                  Reset
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <main
        id="top"
        className={`relative z-10 mx-auto ${
          derived.uiAligned
            ? 'max-w-[1200px] px-6 py-8'
            : 'max-w-xl px-3 py-4'
        }`}
      >
        <div
          className={
            derived.uiStructured && derived.unlockedGames.length > 0
              ? 'grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start'
              : 'flex flex-col gap-4'
          }
        >
          {/* Main Clicker Area: Empty white screen except the button at start */}
          <div
            id="clicker"
            className={
              derived.uiStructured && derived.unlockedGames.length > 0
                ? 'lg:col-span-7 flex flex-col gap-5'
                : 'flex flex-col gap-4'
            }
          >
            <section
              className={`${primarySurfaceClass} ${radiusClass} ${
                hasAnySectionBelow || derived.uiAligned ? 'p-5' : 'py-16'
              } flex flex-col ${derived.uiAligned ? 'gap-6' : 'gap-3'} ${
                isShaking ? 'animate-micro-shake' : ''
              }`}
            >
              {derived.uiRollMeter && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={mutedTextClass}>Next Upgrade</span>
                    <span className={`${monoClass} ${hudAccentText}`}>
                      {save.rollProgress.toLocaleString()}/{clicksNeeded.toLocaleString()}
                      {derived.uiRollPercent ? ` · ${Math.round(progressPct)}%` : ''}
                    </span>
                  </div>
                  <div
                    className={`h-2.5 w-full overflow-hidden border ${subtleBorderClass} ${
                      isDarkVoid ? 'bg-black' : 'bg-zinc-200'
                    } ${derived.uiSmooth ? 'rounded-sm' : 'rounded-none'}`}
                  >
                    <div
                      className={`h-full transition-all duration-150 ${progressFillClass}`}
                      style={{
                        width: `${progressPct}%`,
                        ...(activeAccentColor
                          ? { backgroundColor: activeAccentColor }
                          : {}),
                      }}
                    />
                  </div>
                </div>
              )}

              {/* The Button */}
              <div
                className={`relative flex flex-col ${
                  derived.uiAligned || !hasAnySectionBelow
                    ? 'items-center py-6'
                    : 'items-start py-2'
                }`}
              >
                {derived.uiTotalBadge && (
                  <div className={`mb-2 text-xs font-semibold ${monoClass} ${hudAccentText}`}>
                    {save.totalClicks.toLocaleString()}
                  </div>
                )}

                <div
                  className={`relative ${
                    derived.uiWideButton
                      ? derived.uiAligned
                        ? 'w-full max-w-md'
                        : 'w-56'
                      : derived.uiAligned
                      ? 'w-full max-w-sm'
                      : 'w-40'
                  }`}
                >
                  {ripples.map((r) => (
                    <span
                      key={r.id}
                      style={
                        activeAccentColor
                          ? { borderColor: activeAccentColor }
                          : undefined
                      }
                      className={`pointer-events-none absolute ${
                        r.large ? '-inset-2 border-2' : 'inset-0 border'
                      } animate-ripple ${
                        derived.uiSmooth ? 'rounded-md' : 'rounded-none'
                      } ${
                        activeAccentColor
                          ? ''
                          : r.large && derived.hasOrangeCrits
                          ? 'border-orange-400'
                          : derived.hasCyanSparks
                          ? 'border-cyan-400'
                          : derived.hasCrimsonButton
                          ? 'border-red-400'
                          : isDarkVoid
                          ? 'border-white'
                          : 'border-black'
                      }`}
                    />
                  ))}
                  <button
                    ref={clickButtonRef}
                    type="button"
                    style={mainButtonStyle}
                    onClick={(e) => handleMainClick(e.clientX, e.clientY)}
                    className={`relative w-full select-none ${
                      derived.uiTallButton
                        ? derived.uiAligned
                          ? 'h-40 text-xl'
                          : 'h-20 text-base'
                        : derived.uiAligned
                        ? 'h-32 text-xl'
                        : 'h-14 text-sm'
                    } font-bold transition-transform ${
                      derived.uiButtonSpring ? 'duration-75 active:translate-y-[1px]' : 'duration-0'
                    } ${mainButtonClasses}`}
                  >
                    {derived.uiReadableFonts ? 'Click' : 'click'}
                    {sparks.map((sp) => (
                      <span
                        key={sp.id}
                        style={
                          {
                            left: `${sp.x}px`,
                            top: `${sp.y}px`,
                            '--tx': `${sp.tx}px`,
                            '--ty': `${sp.ty}px`,
                            ...(sp.color
                              ? { backgroundColor: sp.color }
                              : activeAccentColor
                              ? { backgroundColor: activeAccentColor }
                              : {}),
                          } as CSSProperties
                        }
                        className={`pointer-events-none absolute z-10 h-1.5 w-1.5 animate-spark-fly ${
                          sp.color || activeAccentColor
                            ? ''
                            : derived.hasCyanSparks
                            ? 'bg-cyan-400'
                            : derived.hasCrimsonButton
                            ? 'bg-amber-300'
                            : isDarkVoid
                            ? 'bg-white'
                            : 'bg-black'
                        }`}
                      />
                    ))}
                    {popups.map((pop) => (
                      <span
                        key={pop.id}
                        style={{ left: `${pop.x}px`, top: `${pop.y}px` }}
                        className={`pointer-events-none absolute z-10 text-xs font-bold whitespace-nowrap animate-float-up ${monoClass} ${
                          pop.isCrit && derived.hasOrangeCrits
                            ? 'text-orange-400'
                            : derived.hasGoldPopups
                            ? 'text-amber-300'
                            : derived.hasCrimsonButton
                            ? pop.isCrit
                              ? 'text-amber-300'
                              : 'text-red-200'
                            : isDarkVoid
                            ? 'text-white'
                            : 'text-black'
                        }`}
                      >
                        {pop.label}
                      </span>
                    ))}
                  </button>
                </div>

                {(derived.uiSpacebarClick ||
                  derived.uiEnterClick ||
                  derived.uiCClick ||
                  derived.uiCpsBadge ||
                  derived.uiPowerBadge ||
                  derived.uiCritBadge ||
                  (derived.uiClickComboHud && clickStreak > 1)) && (
                  <div className={`mt-2.5 flex flex-wrap items-center justify-center gap-3 text-xs ${mutedTextClass}`}>
                    {(derived.uiSpacebarClick || derived.uiEnterClick || derived.uiCClick) && (
                      <span className={monoClass}>
                        [
                        {[
                          derived.uiSpacebarClick ? 'Space' : null,
                          derived.uiEnterClick ? 'Enter' : null,
                          derived.uiCClick ? 'C' : null,
                        ]
                          .filter(Boolean)
                          .join(' / ')}
                        ]
                      </span>
                    )}
                    {derived.uiPowerBadge && (
                      <span className={`${monoClass} ${statValueColorClass}`}>
                        +{derived.clickPower}
                      </span>
                    )}
                    {derived.uiCpsBadge && (
                      <span className={`${monoClass} ${statValueColorClass}`}>
                        {derived.autoClicksPerSec}/s
                      </span>
                    )}
                    {derived.uiCritBadge && (
                      <span className={`${monoClass} ${statValueColorClass}`}>
                        {derived.critMultiplier}x
                      </span>
                    )}
                    {derived.uiClickComboHud && clickStreak > 1 && (
                      <span className={`${monoClass} font-semibold ${hudAccentText}`}>
                        {clickStreak}x
                      </span>
                    )}
                  </div>
                )}
              </div>

              <UpgradeRevealBanner
                latestRoll={latestRoll}
                pendingRollCount={batchRollCount}
                hasVaultColor={derived.hasVaultColor}
                isDarkVoid={isDarkVoid}
                uiAligned={derived.uiAligned}
                uiSmooth={derived.uiSmooth}
                onDismiss={() => setLatestRoll(null)}
              />

              {derived.uiBeatGame && (
                <div
                  className={`border px-4 py-2.5 text-center ${radiusClass} ${
                    isDarkVoid
                      ? 'border-emerald-400/70 bg-emerald-950/30 text-emerald-300'
                      : 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  <span
                    className={`text-xs font-bold uppercase tracking-wider ${headingFontClass}`}
                  >
                    You beat void-clicker
                  </span>
                </div>
              )}

              {derived.uiAscend && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAscendModal(true)}
                    className={`border px-6 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${btnRadiusClass} ${
                      isDarkVoid
                        ? 'border-amber-400 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                        : 'border-amber-600 bg-amber-100 text-amber-900 hover:bg-amber-200'
                    }`}
                  >
                    Ascend
                  </button>
                </div>
              )}

              {derived.uiClickStats && (
                <div
                  className={`grid grid-cols-2 gap-3 border-t ${subtleBorderClass} pt-3.5 ${
                    derived.uiManualStat ? 'sm:grid-cols-6' : 'sm:grid-cols-5'
                  }`}
                >
                  <div>
                    <div className={`text-[11px] uppercase tracking-wider ${mutedTextClass}`}>Clicks</div>
                    <div className={`mt-0.5 text-base font-bold ${hudAccentText} ${monoClass}`}>
                      {save.totalClicks.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className={`text-[11px] uppercase tracking-wider ${mutedTextClass}`}>Power</div>
                    <div className={`mt-0.5 text-base font-bold ${statValueColorClass} ${monoClass}`}>
                      +{derived.clickPower}
                    </div>
                  </div>
                  <div>
                    <div className={`text-[11px] uppercase tracking-wider ${mutedTextClass}`}>Auto</div>
                    <div className={`mt-0.5 text-base font-bold ${statValueColorClass} ${monoClass}`}>
                      {derived.autoClicksPerSec}/s
                    </div>
                  </div>
                  <div>
                    <div className={`text-[11px] uppercase tracking-wider ${mutedTextClass}`}>Crit</div>
                    <div className={`mt-0.5 text-base font-bold ${statValueColorClass} ${monoClass}`}>
                      {Math.round(derived.critChance * 100)}%
                    </div>
                  </div>
                  <div>
                    <div className={`text-[11px] uppercase tracking-wider ${mutedTextClass}`}>Rolls</div>
                    <div className={`mt-0.5 text-base font-bold ${statValueColorClass} ${monoClass}`}>
                      {save.totalRolls}
                    </div>
                  </div>
                  {derived.uiManualStat && (
                    <div>
                      <div className={`text-[11px] uppercase tracking-wider ${mutedTextClass}`}>Manual</div>
                      <div className={`mt-0.5 text-base font-bold ${statValueColorClass} ${monoClass}`}>
                        {save.manualClicksCount.toLocaleString()}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Theme & Cat Studio (unlocked via Rare upgrade) */}
            {derived.uiThemeStudio && (
              <div>
                <ThemeStudioPanel
                  theme={currentTheme}
                  onChangeTheme={handleChangeCustomTheme}
                  onResetTheme={handleResetCustomTheme}
                  isDarkSurface={isDarkVoid}
                  uiAligned={derived.uiAligned}
                  uiSmooth={derived.uiSmooth}
                  headingFontClass={headingFontClass}
                  monoClass={monoClass}
                  hasTealHeaders={derived.hasTealHeaders}
                />
              </div>
            )}

            {/* Upgrades Inventory, Roll Log & Drop Rates */}
            {hasLedgerTabs && (
              <div className={`${shadowClass} ${radiusClass}`}>
                <OddsAndLogPanel
                  ownedCounts={save.ownedCounts}
                  recentRolls={save.recentRolls}
                  unlockedColors={derived.unlockedColors}
                  hasVaultColor={derived.hasVaultColor}
                  hasIndigoCards={derived.hasIndigoCards}
                  hasTealHeaders={derived.hasTealHeaders}
                  isDarkVoid={isDarkVoid}
                  uiAligned={derived.uiAligned}
                  uiSmooth={derived.uiSmooth}
                  showInventoryTab={derived.uiUpgradeList}
                  showHistoryTab={derived.uiRollHistory}
                  showOddsTab={derived.uiDropOdds}
                  activeTab={activePanelTab}
                  onChangeTab={setActivePanelTab}
                />
              </div>
            )}
          </div>

          {/* Classic Arcade Mini-Games Dock */}
          {derived.unlockedGames.length > 0 && (
            <div
              id="arcade"
              className={`${
                derived.uiStructured ? 'lg:col-span-5' : 'w-full'
              } ${
                derived.hasLimeArcadeBorders
                  ? `ring-[3px] ring-lime-400/80 ${radiusClass}`
                  : ''
              } ${shadowClass} ${radiusClass}`}
            >
              <ArcadeDock
                unlockedGames={derived.unlockedGames}
                hasArcadeColor={derived.hasArcadeColor}
                hasTealHeaders={derived.hasTealHeaders}
                hasLimeTrim={derived.hasLimeArcadeBorders}
                isDarkVoid={isDarkVoid}
                soundEnabled={gameSoundEnabled}
                highScores={save.highScores}
                onUpdateHighScore={handleUpdateHighScore}
                onEarnBonusClicks={handleEarnBonusClicks}
                uiAligned={derived.uiAligned}
                uiSmooth={derived.uiSmooth}
                uiStructured={derived.uiStructured}
              />
            </div>
          )}
        </div>
      </main>

      {showAscendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div
            className={`w-full max-w-xs border p-5 ${radiusClass} ${
              isDarkVoid
                ? 'border-zinc-700 bg-zinc-950 text-white'
                : 'border-zinc-300 bg-white text-black'
            }`}
          >
            <h2 className={`text-sm font-bold ${headingFontClass}`}>
              Ascend?
            </h2>
            <p className={`mt-1.5 text-xs ${mutedTextClass}`}>
              Resets clicks and upgrades. +5% crit chance, +0.5x crit.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAscendModal(false)}
                className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${btnRadiusClass} ${
                  isDarkVoid
                    ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-900'
                    : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAscend}
                className={`border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${btnRadiusClass} ${
                  isDarkVoid
                    ? 'border-amber-400 bg-amber-400 text-black hover:bg-amber-300'
                    : 'border-amber-600 bg-amber-600 text-white hover:bg-amber-500'
                }`}
              >
                Ascend
              </button>
            </div>
          </div>
        </div>
      )}

      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div
            className={`w-full max-w-xs border p-5 ${radiusClass} ${
              isDarkVoid
                ? 'border-zinc-700 bg-zinc-950 text-white'
                : 'border-zinc-300 bg-white text-black'
            }`}
          >
            <h2 className={`text-sm font-bold ${headingFontClass}`}>
              Reset progress?
            </h2>
            <p className={`mt-1.5 text-xs ${mutedTextClass}`}>
              Clears clicks, upgrades, and scores.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${btnRadiusClass} ${
                  isDarkVoid
                    ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-900'
                    : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${btnRadiusClass} ${
                  isDarkVoid
                    ? 'bg-white text-black hover:bg-zinc-200'
                    : 'bg-black text-white hover:bg-zinc-800'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
