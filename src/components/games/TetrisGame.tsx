import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, RotateCw } from 'lucide-react';
import { ArcadeGameState } from '../../types/game';
import { soundEngine } from '../../utils/sound';

interface TetrisGameProps {
  hasColor: boolean;
  isDarkVoid: boolean;
  soundEnabled: boolean;
  highScore: number;
  onUpdateHighScore: (score: number) => void;
  onEarnBonusClicks: (clicks: number) => void;
  uiSmooth: boolean;
}

const COLS = 10;
const ROWS = 18;
const CELL = 17;
const WIDTH = COLS * CELL;
const HEIGHT = ROWS * CELL;

const SHAPES: number[][][] = [
  [[1, 1, 1, 1]], // I
  [
    [1, 1],
    [1, 1],
  ], // O
  [
    [0, 1, 0],
    [1, 1, 1],
  ], // T
  [
    [0, 1, 1],
    [1, 1, 0],
  ], // S
  [
    [1, 1, 0],
    [0, 1, 1],
  ], // Z
  [
    [1, 0, 0],
    [1, 1, 1],
  ], // J
  [
    [0, 0, 1],
    [1, 1, 1],
  ], // L
];

const PIECE_COLORS = [
  '#38bdf8',
  '#fbbf24',
  '#a78bfa',
  '#10b981',
  '#ef4444',
  '#3b82f6',
  '#f97316',
];

function emptyBoard(): number[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function rotateMatrix(mat: number[][]): number[][] {
  return mat[0].map((_, cIdx) => mat.map((row) => row[cIdx]).reverse());
}

export default function TetrisGame({
  hasColor,
  isDarkVoid,
  soundEnabled,
  highScore,
  onUpdateHighScore,
  onEarnBonusClicks,
  uiSmooth,
}: TetrisGameProps) {
  const [gameState, setGameState] = useState<ArcadeGameState>('TITLE_MENU');
  const [lines, setLines] = useState(0);
  const [runBonusClicks, setRunBonusClicks] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardRef = useRef<number[][]>(emptyBoard());
  const pieceRef = useRef({
    shape: SHAPES[0].map((r) => [...r]),
    typeIdx: 1,
    x: 3,
    y: 0,
  });
  const linesRef = useRef(0);
  const gameStateRef = useRef<ArcadeGameState>(gameState);
  gameStateRef.current = gameState;

  const callbacksRef = useRef({
    onUpdateHighScore,
    onEarnBonusClicks,
    soundEnabled,
  });
  callbacksRef.current = { onUpdateHighScore, onEarnBonusClicks, soundEnabled };

  const spawnPiece = useCallback(() => {
    const idx = Math.floor(Math.random() * SHAPES.length);
    const shape = SHAPES[idx].map((r) => [...r]);
    return {
      shape,
      typeIdx: idx + 1,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: 0,
    };
  }, []);

  const collides = useCallback(
    (board: number[][], shape: number[][], px: number, py: number) => {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const nx = px + c;
          const ny = py + r;
          if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
          if (ny >= 0 && board[ny][nx] !== 0) return true;
        }
      }
      return false;
    },
    []
  );

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = hasColor ? '#070b14' : isDarkVoid ? '#000000' : '#ffffff';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = hasColor
      ? 'rgba(59, 130, 246, 0.12)'
      : isDarkVoid
      ? 'rgba(255,255,255,0.06)'
      : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL, 0);
      ctx.lineTo(x * CELL, HEIGHT);
      ctx.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL);
      ctx.lineTo(WIDTH, y * CELL);
      ctx.stroke();
    }

    const drawCell = (cx: number, cy: number, typeIdx: number) => {
      if (hasColor) {
        ctx.fillStyle = PIECE_COLORS[(typeIdx - 1) % PIECE_COLORS.length];
      } else if (isDarkVoid) {
        const monoShades = [
          '#ffffff',
          '#e4e4e7',
          '#d4d4d8',
          '#a1a1aa',
          '#d4d4d8',
          '#e4e4e7',
          '#ffffff',
        ];
        ctx.fillStyle = monoShades[(typeIdx - 1) % monoShades.length];
      } else {
        const lightShades = [
          '#000000',
          '#18181b',
          '#27272a',
          '#3f3f46',
          '#27272a',
          '#18181b',
          '#000000',
        ];
        ctx.fillStyle = lightShades[(typeIdx - 1) % lightShades.length];
      }
      ctx.fillRect(cx * CELL + 1, cy * CELL + 1, CELL - 2, CELL - 2);
    };

    const board = boardRef.current;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c] !== 0) {
          drawCell(c, r, board[r][c]);
        }
      }
    }

    // Draw subtle landing ghost guide + active falling piece
    const p = pieceRef.current;
    let ghostY = p.y;
    while (!collides(board, p.shape, p.x, ghostY + 1)) {
      ghostY += 1;
    }
    if (ghostY > p.y) {
      ctx.strokeStyle = hasColor
        ? 'rgba(148, 163, 184, 0.35)'
        : isDarkVoid
        ? 'rgba(255,255,255,0.22)'
        : 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      for (let r = 0; r < p.shape.length; r++) {
        for (let c = 0; c < p.shape[r].length; c++) {
          if (p.shape[r][c] && ghostY + r >= 0) {
            ctx.strokeRect(
              (p.x + c) * CELL + 2,
              (ghostY + r) * CELL + 2,
              CELL - 4,
              CELL - 4
            );
          }
        }
      }
    }

    for (let r = 0; r < p.shape.length; r++) {
      for (let c = 0; c < p.shape[r].length; c++) {
        if (p.shape[r][c] && p.y + r >= 0) {
          drawCell(p.x + c, p.y + r, p.typeIdx);
        }
      }
    }
  }, [collides, hasColor, isDarkVoid]);

  const drawRef = useRef(draw);
  drawRef.current = draw;

  const lockAndAdvance = useCallback(() => {
    const board = boardRef.current;
    const p = pieceRef.current;
    const cb = callbacksRef.current;

    for (let r = 0; r < p.shape.length; r++) {
      for (let c = 0; c < p.shape[r].length; c++) {
        if (p.shape[r][c] && p.y + r >= 0) {
          board[p.y + r][p.x + c] = p.typeIdx;
        }
      }
    }

    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((cell) => cell !== 0)) {
        board.splice(r, 1);
        board.unshift(Array(COLS).fill(0));
        cleared++;
        r++;
      }
    }

    if (cleared > 0) {
      linesRef.current += cleared;
      setLines(linesRef.current);
      const bonus = cleared * 15;
      setRunBonusClicks((prev) => prev + bonus);
      cb.onEarnBonusClicks(bonus);
      cb.onUpdateHighScore(linesRef.current);
      soundEngine.playGameScore(cb.soundEnabled);
    }

    const next = spawnPiece();
    pieceRef.current = next;
    if (collides(board, next.shape, next.x, next.y)) {
      soundEngine.playGameOver(cb.soundEnabled);
      cb.onUpdateHighScore(linesRef.current);
      setGameState('GAME_OVER');
    }
  }, [collides, spawnPiece]);

  const moveHorizontal = useCallback(
    (dx: number) => {
      if (gameStateRef.current !== 'PLAYING') return;
      const p = pieceRef.current;
      if (!collides(boardRef.current, p.shape, p.x + dx, p.y)) {
        p.x += dx;
        drawRef.current();
      }
    },
    [collides]
  );

  const rotateCurrent = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    const p = pieceRef.current;
    const rotated = rotateMatrix(p.shape);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(boardRef.current, rotated, p.x + kick, p.y)) {
        p.shape = rotated;
        p.x += kick;
        drawRef.current();
        return;
      }
    }
  }, [collides]);

  const stepDown = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    const p = pieceRef.current;
    if (!collides(boardRef.current, p.shape, p.x, p.y + 1)) {
      p.y += 1;
    } else {
      lockAndAdvance();
    }
    drawRef.current();
  }, [collides, lockAndAdvance]);

  const stepDownRef = useRef(stepDown);
  stepDownRef.current = stepDown;

  const startGame = () => {
    boardRef.current = emptyBoard();
    pieceRef.current = spawnPiece();
    linesRef.current = 0;
    setLines(0);
    setRunBonusClicks(0);
    setGameState('PLAYING');
  };

  useEffect(() => {
    draw();
  }, [draw, gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        moveHorizontal(-1);
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        moveHorizontal(1);
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        stepDownRef.current();
      } else if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        rotateCurrent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, moveHorizontal, rotateCurrent]);

  // Isolated gravity timer — immune to parent auto-clicker re-renders
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const intervalMs = Math.max(150, 520 - lines * 25);
    const id = window.setInterval(() => {
      stepDownRef.current();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [gameState, lines]);

  const radiusClass = uiSmooth ? 'rounded-lg' : 'rounded-none';
  const accentBtnClass = hasColor
    ? 'bg-sky-500 text-black hover:bg-sky-400'
    : 'bg-white text-black hover:bg-zinc-200';
  const hudTextClass = isDarkVoid ? 'text-zinc-400' : 'text-zinc-600';
  const hudStrongClass = isDarkVoid ? 'text-white' : 'text-black';

  return (
    <div className="flex flex-col items-center gap-3">
      <div className={`flex w-full max-w-[260px] items-center justify-between text-xs ${hudTextClass}`}>
        <span className="tabular-nums">
          Lines: <strong className={hudStrongClass}>{lines}</strong>
        </span>
        <span className="tabular-nums">Best: {highScore}</span>
        <span className="tabular-nums">Bonus: +{runBonusClicks}</span>
      </div>

      <div
        className={`relative border ${
          hasColor ? 'border-sky-500/40' : 'border-zinc-700'
        } ${radiusClass} overflow-hidden`}
      >
        <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="block bg-black" />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-4 text-center">
            <h4 className="text-lg font-bold text-white">Tetris</h4>
            <p className="mt-1.5 text-xs text-zinc-400">
              Arrow keys / WASD or controls below. Each line cleared grants +15 bonus clicks.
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
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-4 text-center">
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
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-4 text-center">
            <h4 className="text-lg font-bold text-white">Game Over</h4>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              Lines: {lines} · Bonus Clicks: +{runBonusClicks}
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

      <div className="flex w-full max-w-[260px] items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Move Left"
            onClick={() => moveHorizontal(-1)}
            className={`flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-900 ${radiusClass}`}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Rotate"
            onClick={rotateCurrent}
            className={`flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-900 ${radiusClass}`}
          >
            <RotateCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Drop Down"
            onClick={stepDown}
            className={`flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-900 ${radiusClass}`}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onClick={() => moveHorizontal(1)}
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
