import { Rarity } from '../types/game';

export interface AudioConfig {
  enabled: boolean;
  hasBasicBeep: boolean;
  hasArcadeClicks: boolean;
  hasRollChime: boolean;
  hasGameSfx: boolean;
  hasPitchCombo: boolean;
  hasBassThump: boolean;
  hasAmbientDrone: boolean;
  hasCritFanfare: boolean;
  hasWhisperEcho: boolean;
  hasRetroChord: boolean;
  hasAutoTick: boolean;
  hasWoodblockPop: boolean;
  hasCritShimmer: boolean;
  hasRollChord: boolean;
  hasQuarterFanfare: boolean;
}

const PENTATONIC_SCALE = [
  261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0,
];

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private droneNodes: {
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    lfo: OscillatorNode;
    masterGain: GainNode;
  } | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.08,
    delaySec = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + durationSec
      );
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playAutoTick(config: AudioConfig) {
    if (!config.enabled || !config.hasAutoTick) return;
    this.playTone(920, 0.018, 'triangle', 0.016, 0, 560);
  }

  playClick(config: AudioConfig, isCrit = false, comboCount = 0, manualTotal = 0) {
    if (!config.enabled) return;

    const anyClickAudio =
      config.hasBasicBeep ||
      config.hasArcadeClicks ||
      config.hasPitchCombo ||
      config.hasBassThump ||
      config.hasWhisperEcho ||
      config.hasRetroChord ||
      config.hasWoodblockPop ||
      config.hasQuarterFanfare ||
      (isCrit && (config.hasCritFanfare || config.hasCritShimmer));

    if (!anyClickAudio) return;

    if (config.hasBassThump) {
      this.playTone(
        isCrit ? 155 : 120,
        isCrit ? 0.14 : 0.09,
        'sine',
        isCrit ? 0.14 : 0.1,
        0,
        42
      );
    }

    if (config.hasWoodblockPop) {
      this.playTone(690 + Math.random() * 40, 0.036, 'sine', 0.055, 0, 420);
    }

    if (config.hasWhisperEcho) {
      this.playTone(1750 + Math.random() * 220, 0.028, 'triangle', 0.032, 0.012, 920);
    }

    if (config.hasRetroChord && manualTotal > 0 && manualTotal % 10 === 0) {
      this.playTone(523.25, 0.16, 'triangle', 0.045, 0);
      this.playTone(659.25, 0.16, 'triangle', 0.04, 0.015);
      this.playTone(783.99, 0.18, 'sine', 0.045, 0.03);
    }

    if (config.hasQuarterFanfare && manualTotal > 0 && manualTotal % 25 === 0) {
      this.playTone(440, 0.09, 'triangle', 0.05, 0);
      this.playTone(554.37, 0.09, 'triangle', 0.05, 0.045);
      this.playTone(659.25, 0.11, 'triangle', 0.055, 0.09);
      this.playTone(880, 0.16, 'sine', 0.06, 0.135);
    }

    if (isCrit && config.hasCritFanfare) {
      this.playTone(1174.66, 0.14, 'sine', 0.065, 0);
      this.playTone(1567.98, 0.2, 'sine', 0.075, 0.04);
    }

    if (isCrit && config.hasCritShimmer) {
      this.playTone(1760, 0.11, 'sine', 0.045, 0.015);
      this.playTone(2093, 0.14, 'sine', 0.04, 0.045);
      this.playTone(2637, 0.18, 'sine', 0.035, 0.075);
    }

    if (config.hasPitchCombo) {
      const note = PENTATONIC_SCALE[comboCount % PENTATONIC_SCALE.length];
      this.playTone(note, 0.08, 'triangle', 0.065, 0);
      if (isCrit) {
        this.playTone(note * 1.5, 0.12, 'sine', 0.08, 0.03);
      }
      return;
    }

    if (config.hasArcadeClicks) {
      if (isCrit) {
        this.playTone(580, 0.07, 'square', 0.055, 0);
        this.playTone(860, 0.1, 'triangle', 0.075, 0.04);
      } else {
        this.playTone(340 + Math.random() * 45, 0.045, 'triangle', 0.055, 0);
      }
      return;
    }

    if (config.hasBasicBeep) {
      this.playTone(isCrit ? 620 : 440, 0.04, 'square', 0.035, 0);
    }
  }

  playUpgradeRoll(config: AudioConfig, rarity: Rarity) {
    if (!config.enabled || (!config.hasRollChime && !config.hasRollChord)) return;

    if (config.hasRollChord) {
      this.playTone(261.63, 0.32, 'sine', 0.055, 0);
      this.playTone(329.63, 0.34, 'triangle', 0.045, 0.03);
      this.playTone(392.0, 0.36, 'sine', 0.05, 0.06);
    }

    if (!config.hasRollChime) return;

    if (rarity === 'unique' || rarity === 'legendary') {
      this.playTone(523.25, 0.12, 'triangle', 0.09, 0);
      this.playTone(659.25, 0.12, 'triangle', 0.09, 0.08);
      this.playTone(783.99, 0.14, 'triangle', 0.1, 0.16);
      this.playTone(1046.5, 0.28, 'sine', 0.11, 0.24);
    } else if (rarity === 'epic' || rarity === 'rare') {
      this.playTone(440, 0.1, 'triangle', 0.08, 0);
      this.playTone(659.25, 0.16, 'triangle', 0.09, 0.08);
    } else {
      this.playTone(392, 0.09, 'sine', 0.07, 0);
      this.playTone(523.25, 0.12, 'sine', 0.07, 0.06);
    }
  }

  playGameScore(enabled: boolean) {
    if (!enabled) return;
    this.playTone(620, 0.06, 'square', 0.045, 0);
    this.playTone(880, 0.08, 'square', 0.045, 0.045);
  }

  playPaddleBounce(enabled: boolean) {
    if (!enabled) return;
    this.playTone(360, 0.04, 'triangle', 0.045, 0);
  }

  playGameOver(enabled: boolean) {
    if (!enabled) return;
    this.playTone(260, 0.12, 'sawtooth', 0.05, 0);
    this.playTone(190, 0.2, 'sawtooth', 0.05, 0.11);
  }

  syncAmbientDrone(shouldPlay: boolean) {
    if (!shouldPlay) {
      this.stopAmbientDrone();
      return;
    }
    if (this.droneNodes) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const masterGain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(55, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(82.41, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.22, now);
    lfoGain.gain.setValueAtTime(0.012, now);

    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.025, now + 1.2);

    lfo.connect(lfoGain);
    lfoGain.connect(masterGain.gain);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    this.droneNodes = { osc1, osc2, lfo, masterGain };
  }

  stopAmbientDrone() {
    if (!this.droneNodes || !this.ctx) return;
    const { osc1, osc2, lfo, masterGain } = this.droneNodes;
    const now = this.ctx.currentTime;
    try {
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc1.stop(now + 0.2);
      osc2.stop(now + 0.2);
      lfo.stop(now + 0.2);
    } catch {
      // Ignore already-stopped oscillators
    }
    this.droneNodes = null;
  }
}

export const soundEngine = new ArcadeSoundEngine();
