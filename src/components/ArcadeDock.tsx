import { useCallback, useEffect, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { MINI_GAME_INFO } from '../data/upgrades';
import { MiniGameId } from '../types/game';
import BreakoutGame from './games/BreakoutGame';
import PongGame from './games/PongGame';
import SnakeGame from './games/SnakeGame';
import TetrisGame from './games/TetrisGame';

interface ArcadeDockProps {
  unlockedGames: MiniGameId[];
  hasArcadeColor: boolean;
  hasTealHeaders?: boolean;
  hasLimeTrim?: boolean;
  isDarkVoid: boolean;
  soundEnabled: boolean;
  highScores: Record<MiniGameId, number>;
  onUpdateHighScore: (gameId: MiniGameId, score: number) => void;
  onEarnBonusClicks: (clicks: number) => void;
  uiAligned: boolean;
  uiSmooth: boolean;
  uiStructured: boolean;
}

const ALL_GAME_IDS: MiniGameId[] = ['snake', 'pong', 'breakout', 'tetris'];

export default function ArcadeDock({
  unlockedGames,
  hasArcadeColor,
  hasTealHeaders = false,
  hasLimeTrim = false,
  isDarkVoid,
  soundEnabled,
  highScores,
  onUpdateHighScore,
  onEarnBonusClicks,
  uiAligned,
  uiSmooth,
  uiStructured,
}: ArcadeDockProps) {
  const [activeGame, setActiveGame] = useState<MiniGameId>('snake');

  useEffect(() => {
    if (unlockedGames.length > 0 && !unlockedGames.includes(activeGame)) {
      setActiveGame(unlockedGames[0]);
    }
  }, [unlockedGames, activeGame]);

  const handleSnakeScore = useCallback(
    (score: number) => onUpdateHighScore('snake', score),
    [onUpdateHighScore]
  );
  const handlePongScore = useCallback(
    (score: number) => onUpdateHighScore('pong', score),
    [onUpdateHighScore]
  );
  const handleBreakoutScore = useCallback(
    (score: number) => onUpdateHighScore('breakout', score),
    [onUpdateHighScore]
  );
  const handleTetrisScore = useCallback(
    (score: number) => onUpdateHighScore('tetris', score),
    [onUpdateHighScore]
  );

  if (unlockedGames.length === 0) {
    return null;
  }

  const radiusClass = uiSmooth ? 'rounded-md' : 'rounded-none';
  const btnRadius = uiSmooth ? 'rounded' : 'rounded-none';
  const panelPadding = uiAligned ? 'p-4' : 'p-2.5';

  const containerStyle = hasLimeTrim
    ? isDarkVoid
      ? 'border-lime-400/70 bg-zinc-950 text-white'
      : 'border-lime-500/75 bg-zinc-50 text-black'
    : uiStructured
    ? hasArcadeColor
      ? isDarkVoid
        ? 'border-sky-500/40 bg-zinc-950 text-white'
        : 'border-sky-500/50 bg-zinc-50 text-black'
      : isDarkVoid
      ? 'border-zinc-800 bg-zinc-950 text-white'
      : 'border-zinc-300 bg-zinc-50 text-black'
    : isDarkVoid
    ? 'border-zinc-800 bg-black text-white'
    : 'border-zinc-300 bg-white text-black';

  const borderMuted = hasLimeTrim
    ? 'border-lime-400/45'
    : hasTealHeaders
    ? 'border-teal-500/45'
    : isDarkVoid
    ? 'border-zinc-800'
    : 'border-zinc-200';
  const textMuted = isDarkVoid ? 'text-zinc-400' : 'text-zinc-600';

  return (
    <section
      className={`border ${containerStyle} ${radiusClass} ${panelPadding} flex flex-col gap-3`}
    >
      <div className={`flex flex-wrap items-center justify-between gap-2 border-b ${borderMuted} pb-2.5`}>
        <div
          className={`flex items-center gap-2 ${
            hasTealHeaders
              ? isDarkVoid
                ? 'text-teal-300'
                : 'text-teal-700'
              : ''
          }`}
        >
          <Gamepad2
            className={`h-3.5 w-3.5 ${
              hasArcadeColor
                ? 'text-sky-500'
                : hasTealHeaders
                ? isDarkVoid
                  ? 'text-teal-400'
                  : 'text-teal-700'
                : isDarkVoid
                ? 'text-zinc-400'
                : 'text-zinc-700'
            }`}
          />
          <h2 className="text-sm font-semibold">Arcade</h2>
        </div>
        <span className={`text-xs tabular-nums ${textMuted}`}>
          {unlockedGames.length}/{ALL_GAME_IDS.length}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {ALL_GAME_IDS.filter((id) => unlockedGames.includes(id)).map((gameId) => {
          const isActive = activeGame === gameId;
          const info = MINI_GAME_INFO[gameId];

          return (
            <button
              key={gameId}
              type="button"
              onClick={() => setActiveGame(gameId)}
              className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${btnRadius} ${
                isActive
                  ? hasArcadeColor
                    ? 'bg-sky-500 text-black'
                    : isDarkVoid
                    ? 'bg-white text-black'
                    : 'bg-black text-white'
                  : isDarkVoid
                  ? 'border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:text-white'
                  : 'border border-zinc-300 bg-white text-zinc-700 hover:border-black hover:text-black'
              }`}
            >
              {info.title}
            </button>
          );
        })}
      </div>

      <div className={`text-xs ${textMuted}`}>
        {MINI_GAME_INFO[activeGame].bonusRule}
      </div>

      <div className="flex justify-center pt-1">
        {activeGame === 'snake' && (
          <SnakeGame
            hasColor={hasArcadeColor}
            isDarkVoid={isDarkVoid}
            soundEnabled={soundEnabled}
            highScore={highScores.snake}
            onUpdateHighScore={handleSnakeScore}
            onEarnBonusClicks={onEarnBonusClicks}
            uiSmooth={uiSmooth}
          />
        )}
        {activeGame === 'pong' && (
          <PongGame
            hasColor={hasArcadeColor}
            isDarkVoid={isDarkVoid}
            soundEnabled={soundEnabled}
            highScore={highScores.pong}
            onUpdateHighScore={handlePongScore}
            onEarnBonusClicks={onEarnBonusClicks}
            uiSmooth={uiSmooth}
          />
        )}
        {activeGame === 'breakout' && (
          <BreakoutGame
            hasColor={hasArcadeColor}
            isDarkVoid={isDarkVoid}
            soundEnabled={soundEnabled}
            highScore={highScores.breakout}
            onUpdateHighScore={handleBreakoutScore}
            onEarnBonusClicks={onEarnBonusClicks}
            uiSmooth={uiSmooth}
          />
        )}
        {activeGame === 'tetris' && (
          <TetrisGame
            hasColor={hasArcadeColor}
            isDarkVoid={isDarkVoid}
            soundEnabled={soundEnabled}
            highScore={highScores.tetris}
            onUpdateHighScore={handleTetrisScore}
            onEarnBonusClicks={onEarnBonusClicks}
            uiSmooth={uiSmooth}
          />
        )}
      </div>
    </section>
  );
}
