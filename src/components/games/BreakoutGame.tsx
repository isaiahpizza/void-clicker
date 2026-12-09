import { useCallback, useEffect, useRef, useState } from 'react';
import { ArcadeGameState } from '../../types/game';
import { soundEngine } from '../../utils/sound';

interface BreakoutGameProps {
  hasColor: boolean;
  isDarkVoid: boolean;
  soundEnabled: boolean;
  highScore: number;
  onUpdateHighScore: (score: number) => void;
  onEarnBonusClicks: (clicks: number) => void;
  uiSmooth: boolean;
}

const WIDTH = 324;
const HEIGHT = 280;
const PADDLE_W = 64;
const PADDLE_H = 10;
const BALL_R = 5;
const ROWS = 5;
const COLS = 8;
const BRICK_W = 35;
const BRICK_H = 14;
const BRICK_GAP = 4;
const OFFSET_X = 8;
const OFFSET_Y = 26;

const ROW_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#38bdf8', '#a78bfa'];

interface Brick {
  x: number;
  y: number;
  alive: boolean;
  row: number;
}

function buildBricks(): Brick[] {
  const list: Brick[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      list.push({
        x: OFFSET_X + c * (BRICK_W + BRICK_GAP),
        y: OFFSET_Y + r * (BRICK_H + BRICK_GAP),
        alive: true,
        row: r,
      });
    }
  }
  return list;
}

export default function BreakoutGame({
  hasColor,
  isDarkVoid,
  soundEnabled,
  highScore,
  onUpdateHighScore,
  onEarnBonusClicks,
  uiSmooth,
}: BreakoutGameProps) {
  const [gameState, setGameState] = useState<ArcadeGameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [runBonusClicks, setRunBonusClicks] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    paddleX: WIDTH / 2 - PADDLE_W / 2,
    ballX: WIDTH / 2,
    ballY: HEIGHT - 36,
    vx: 2.7,
    vy: -3.1,
    bricks: buildBricks(),
    score: 0,
    lives: 3,
    keys: { left: false, right: false },
  });

  const resetBoard = useCallback(() => {
    stateRef.current = {
      paddleX: WIDTH / 2 - PADDLE_W / 2,
      ballX: WIDTH / 2,
      ballY: HEIGHT - 36,
      vx: Math.random() > 0.5 ? 2.7 : -2.7,
      vy: -3.1,
      bricks: buildBricks(),
      score: 0,
      lives: 3,
      keys: { left: false, right: false },
    };
    setScore(0);
    setLives(3);
    setRunBonusClicks(0);
  }, []);

  const startGame = () => {
    resetBoard();
    setGameState('PLAYING');
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = hasColor ? '#070b14' : isDarkVoid ? '#000000' : '#ffffff';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    for (const b of s.bricks) {
      if (!b.alive) continue;
      if (hasColor) {
        ctx.fillStyle = ROW_COLORS[b.row % ROW_COLORS.length];
      } else if (isDarkVoid) {
        const shades = ['#ffffff', '#d4d4d8', '#a1a1aa', '#71717a', '#52525b'];
        ctx.fillStyle = shades[b.row % shades.length];
      } else {
        const shades = ['#000000', '#27272a', '#52525b', '#71717a', '#a1a1aa'];
        ctx.fillStyle = shades[b.row % shades.length];
      }
      ctx.fillRect(b.x, b.y, BRICK_W, BRICK_H);
    }

    ctx.fillStyle = hasColor ? '#38bdf8' : isDarkVoid ? '#ffffff' : '#000000';
    ctx.fillRect(s.paddleX, HEIGHT - 20, PADDLE_W, PADDLE_H);

    ctx.fillStyle = hasColor ? '#fbbf24' : isDarkVoid ? '#ffffff' : '#000000';
    ctx.beginPath();
    ctx.arc(s.ballX, s.ballY, BALL_R, 0, Math.PI * 2);
    ctx.fill();
  }, [hasColor, isDarkVoid]);

  useEffect(() => {
    draw();
  }, [draw, gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        stateRef.current.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        stateRef.current.keys.right = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        stateRef.current.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        stateRef.current.keys.right = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    let rafId = 0;

    const tick = () => {
      const s = stateRef.current;
      if (s.keys.left) s.paddleX -= 5.2;
      if (s.keys.right) s.paddleX += 5.2;
      s.paddleX = Math.max(4, Math.min(WIDTH - PADDLE_W - 4, s.paddleX));

      s.ballX += s.vx;
      s.ballY += s.vy;

      if (s.ballX - BALL_R <= 0 || s.ballX + BALL_R >= WIDTH) {
        s.vx *= -1;
        s.ballX = Math.max(BALL_R, Math.min(WIDTH - BALL_R, s.ballX));
      }
      if (s.ballY - BALL_R <= 0) {
        s.vy = Math.abs(s.vy);
      }

      // Paddle bounce
      if (
        s.vy > 0 &&
        s.ballY + BALL_R >= HEIGHT - 20 &&
        s.ballY + BALL_R <= HEIGHT - 8 &&
        s.ballX >= s.paddleX - 4 &&
        s.ballX <= s.paddleX + PADDLE_W + 4
      ) {
        const hitPos = (s.ballX - (s.paddleX + PADDLE_W / 2)) / (PADDLE_W / 2);
        s.vx = hitPos * 4.2;
        s.vy = -Math.abs(s.vy);
        soundEngine.playPaddleBounce(soundEnabled);
      }

      // Brick collision
      for (const b of s.bricks) {
        if (!b.alive) continue;
        if (
          s.ballX + BALL_R > b.x &&
          s.ballX - BALL_R < b.x + BRICK_W &&
          s.ballY + BALL_R > b.y &&
          s.ballY - BALL_R < b.y + BRICK_H
        ) {
          b.alive = false;
          s.vy *= -1;
          s.score += 1;
          setScore(s.score);
          setRunBonusClicks((prev) => prev + 4);
          onEarnBonusClicks(4);
          onUpdateHighScore(s.score);
          soundEngine.playGameScore(soundEnabled);
          break;
        }
      }

      if (s.bricks.every((b) => !b.alive)) {
        s.bricks = buildBricks();
        s.vy = -Math.min(4.6, Math.abs(s.vy) + 0.35);
      }

      if (s.ballY > HEIGHT + 10) {
        s.lives -= 1;
        setLives(s.lives);
        if (s.lives <= 0) {
          soundEngine.playGameOver(soundEnabled);
          onUpdateHighScore(s.score);
          setGameState('GAME_OVER');
          draw();
          return;
        }
        s.ballX = WIDTH / 2;
        s.ballY = HEIGHT - 36;
        s.vx = Math.random() > 0.5 ? 2.7 : -2.7;
        s.vy = -3.1;
      }

      draw();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameState, draw, soundEnabled, onEarnBonusClicks, onUpdateHighScore]);

  const handlePointerMove = (clientX: number) => {
    if (gameState !== 'PLAYING' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * WIDTH;
    stateRef.current.paddleX = Math.max(
      4,
      Math.min(WIDTH - PADDLE_W - 4, relX - PADDLE_W / 2)
    );
  };

  const radiusClass = uiSmooth ? 'rounded-lg' : 'rounded-none';
  const accentBtnClass = hasColor
    ? 'bg-sky-500 text-black hover:bg-sky-400'
    : 'bg-white text-black hover:bg-zinc-200';
  const hudTextClass = isDarkVoid ? 'text-zinc-400' : 'text-zinc-600';
  const hudStrongClass = isDarkVoid ? 'text-white' : 'text-black';

  return (
    <div className="flex flex-col items-center gap-3">
      <div className={`flex w-full max-w-[324px] items-center justify-between text-xs ${hudTextClass}`}>
        <span className="tabular-nums">
          Bricks: <strong className={hudStrongClass}>{score}</strong>
        </span>
        <span className="tabular-nums">Lives: {lives}</span>
        <span className="tabular-nums">Best: {highScore} · +{runBonusClicks}</span>
      </div>

      <div
        className={`relative border ${
          hasColor ? 'border-sky-500/40' : 'border-zinc-700'
        } ${radiusClass} overflow-hidden`}
      >
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          onMouseMove={(e) => handlePointerMove(e.clientX)}
          onTouchMove={(e) => {
            if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
          }}
          className="block cursor-ew-resize bg-black"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-5 text-center">
            <h4 className="text-lg font-bold text-white">Breakout</h4>
            <p className="mt-1.5 text-xs text-zinc-400">
              Steer with mouse, touch, or A/D/Arrows. Every brick broken awards +4 bonus clicks.
            </p>
            <button
              type="button"
              onClick={startGame}
              className={`mt-4 px-5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${radiusClass} ${accentBtnClass}`}
            >
              Start Game
            </button>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-5 text-center">
            <h4 className="text-base font-bold text-white">Paused</h4>
            <button
              type="button"
              onClick={() => setGameState('PLAYING')}
              className={`mt-3 px-5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${radiusClass} ${accentBtnClass}`}
            >
              Resume
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-5 text-center">
            <h4 className="text-lg font-bold text-white">Game Over</h4>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              Bricks Broken: {score} · Bonus Clicks: +{runBonusClicks}
            </p>
            <button
              type="button"
              onClick={startGame}
              className={`mt-4 px-5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${radiusClass} ${accentBtnClass}`}
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="flex w-full max-w-[324px] items-center justify-end">
        {gameState === 'PLAYING' ? (
          <button
            type="button"
            onClick={() => setGameState('PAUSED')}
            className={`border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-900 whitespace-nowrap shrink-0 ${radiusClass}`}
          >
            Pause
          </button>
        ) : gameState === 'PAUSED' ? (
          <button
            type="button"
            onClick={() => setGameState('PLAYING')}
            className={`border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-900 whitespace-nowrap shrink-0 ${radiusClass}`}
          >
            Resume
          </button>
        ) : null}
      </div>
    </div>
  );
}
