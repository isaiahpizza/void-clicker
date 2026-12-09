import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { ArcadeGameState } from '../../types/game';
import { soundEngine } from '../../utils/sound';

interface SnakeGameProps {
  hasColor: boolean;
  isDarkVoid: boolean;
  soundEnabled: boolean;
  highScore: number;
  onUpdateHighScore: (score: number) => void;
  onEarnBonusClicks: (clicks: number) => void;
  uiSmooth: boolean;
}

interface Point {
  x: number;
  y: number;
}

const GRID_SIZE = 18;
const CANVAS_PX = 324;
const CELL_PX = CANVAS_PX / GRID_SIZE;

function randomFood(occupied: Point[]): Point {
  const occupiedSet = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (!occupiedSet.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

export default function SnakeGame({
  hasColor,
  isDarkVoid,
  soundEnabled,
  highScore,
  onUpdateHighScore,
  onEarnBonusClicks,
  uiSmooth,
}: SnakeGameProps) {
  const [gameState, setGameState] = useState<ArcadeGameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [runBonusClicks, setRunBonusClicks] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snakeRef = useRef<Point[]>([
    { x: 9, y: 9 },
    { x: 8, y: 9 },
    { x: 7, y: 9 },
  ]);
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const foodRef = useRef<Point>({ x: 13, y: 9 });
  const scoreRef = useRef(0);

  const resetBoard = useCallback(() => {
    const startSnake = [
      { x: 9, y: 9 },
      { x: 8, y: 9 },
      { x: 7, y: 9 },
    ];
    snakeRef.current = startSnake;
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    foodRef.current = randomFood(startSnake);
    scoreRef.current = 0;
    setScore(0);
    setRunBonusClicks(0);
  }, []);

  const startGame = () => {
    resetBoard();
    setGameState('PLAYING');
  };

  const changeDirection = useCallback((dx: number, dy: number) => {
    const curr = dirRef.current;
    if (curr.x + dx === 0 && curr.y + dy === 0) return;
    nextDirRef.current = { x: dx, y: dy };
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = hasColor ? '#070b14' : isDarkVoid ? '#000000' : '#ffffff';
    ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

    ctx.strokeStyle = hasColor
      ? 'rgba(59, 130, 246, 0.14)'
      : isDarkVoid
      ? 'rgba(255, 255, 255, 0.08)'
      : 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i++) {
      const pos = i * CELL_PX;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, CANVAS_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(CANVAS_PX, pos);
      ctx.stroke();
    }

    const food = foodRef.current;
    ctx.fillStyle = hasColor ? '#ef4444' : isDarkVoid ? '#ffffff' : '#000000';
    ctx.fillRect(
      food.x * CELL_PX + 3,
      food.y * CELL_PX + 3,
      CELL_PX - 6,
      CELL_PX - 6
    );

    snakeRef.current.forEach((seg, idx) => {
      const isHead = idx === 0;
      if (hasColor) {
        ctx.fillStyle = isHead ? '#38bdf8' : '#10b981';
      } else if (isDarkVoid) {
        ctx.fillStyle = isHead ? '#ffffff' : '#a1a1aa';
      } else {
        ctx.fillStyle = isHead ? '#000000' : '#52525b';
      }
      ctx.fillRect(
        seg.x * CELL_PX + 1.5,
        seg.y * CELL_PX + 1.5,
        CELL_PX - 3,
        CELL_PX - 3
      );
    });
  }, [hasColor, isDarkVoid]);

  const drawRef = useRef(draw);
  drawRef.current = draw;
  const callbacksRef = useRef({
    soundEnabled,
    onEarnBonusClicks,
    onUpdateHighScore,
  });
  callbacksRef.current = { soundEnabled, onEarnBonusClicks, onUpdateHighScore };

  useEffect(() => {
    draw();
  }, [draw, gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        changeDirection(0, -1);
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        changeDirection(0, 1);
      } else if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        changeDirection(-1, 0);
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        changeDirection(1, 0);
      } else if (key === 'p') {
        setGameState('PAUSED');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, changeDirection]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const speedMs = Math.max(70, 135 - Math.floor(score / 3) * 6);
    const timer = window.setInterval(() => {
      const snake = snakeRef.current;
      const dir = nextDirRef.current;
      dirRef.current = dir;

      const head = snake[0];
      const nextHead = { x: head.x + dir.x, y: head.y + dir.y };

      const hitWall =
        nextHead.x < 0 ||
        nextHead.x >= GRID_SIZE ||
        nextHead.y < 0 ||
        nextHead.y >= GRID_SIZE;

      const ateFood =
        nextHead.x === foodRef.current.x && nextHead.y === foodRef.current.y;

      const bodyToCheck = ateFood ? snake : snake.slice(0, -1);
      const hitSelf = bodyToCheck.some(
        (seg) => seg.x === nextHead.x && seg.y === nextHead.y
      );

      const cb = callbacksRef.current;

      if (hitWall || hitSelf) {
        soundEngine.playGameOver(cb.soundEnabled);
        cb.onUpdateHighScore(scoreRef.current);
        setGameState('GAME_OVER');
        return;
      }

      const nextSnake = [nextHead, ...snake];
      if (!ateFood) {
        nextSnake.pop();
      } else {
        scoreRef.current += 1;
        setScore(scoreRef.current);
        setRunBonusClicks((prev) => prev + 5);
        cb.onEarnBonusClicks(5);
        cb.onUpdateHighScore(scoreRef.current);
        soundEngine.playGameScore(cb.soundEnabled);
        foodRef.current = randomFood(nextSnake);
      }

      snakeRef.current = nextSnake;
      drawRef.current();
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [gameState, score]);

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
          Score: <strong className={hudStrongClass}>{score}</strong>
        </span>
        <span className="tabular-nums">Best: {highScore}</span>
        <span className="tabular-nums">Bonus: +{runBonusClicks}</span>
      </div>

      <div
        className={`relative border ${
          hasColor ? 'border-sky-500/40' : 'border-zinc-700'
        } ${radiusClass} overflow-hidden`}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_PX}
          height={CANVAS_PX}
          className="block bg-black"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-5 text-center">
            <h4 className="text-lg font-bold text-white">Snake</h4>
            <p className="mt-1.5 text-xs text-zinc-400">
              Use Arrow keys, WASD, or the directional pad. Each apple earns +5 bonus clicks.
            </p>
            <button
              type="button"
              onClick={startGame}
              className={`mt-4 px-5 py-2 text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap shrink-0 ${radiusClass} ${accentBtnClass}`}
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
              Final Score: {score} · Bonus Clicks: +{runBonusClicks}
            </p>
            <button
              type="button"
              onClick={startGame}
              className={`mt-4 px-5 py-2 text-xs font-semibold transition-transform active:scale-95 whitespace-nowrap shrink-0 ${radiusClass} ${accentBtnClass}`}
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="flex w-full max-w-[324px] items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Move Left"
            onClick={() => changeDirection(-1, 0)}
            className={`flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-900 ${radiusClass}`}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move Up"
            onClick={() => changeDirection(0, -1)}
            className={`flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-900 ${radiusClass}`}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move Down"
            onClick={() => changeDirection(0, 1)}
            className={`flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-900 ${radiusClass}`}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onClick={() => changeDirection(1, 0)}
            className={`flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-900 ${radiusClass}`}
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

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
