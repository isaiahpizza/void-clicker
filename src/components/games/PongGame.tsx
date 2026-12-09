import { useCallback, useEffect, useRef, useState } from 'react';
import { ArcadeGameState } from '../../types/game';
import { soundEngine } from '../../utils/sound';

interface PongGameProps {
  hasColor: boolean;
  isDarkVoid: boolean;
  soundEnabled: boolean;
  highScore: number;
  onUpdateHighScore: (score: number) => void;
  onEarnBonusClicks: (clicks: number) => void;
  uiSmooth: boolean;
}

const WIDTH = 324;
const HEIGHT = 260;
const PADDLE_W = 10;
const PADDLE_H = 54;
const BALL_R = 6;

export default function PongGame({
  hasColor,
  isDarkVoid,
  soundEnabled,
  highScore,
  onUpdateHighScore,
  onEarnBonusClicks,
  uiSmooth,
}: PongGameProps) {
  const [gameState, setGameState] = useState<ArcadeGameState>('TITLE_MENU');
  const [playerScore, setPlayerScore] = useState(0);
  const [cpuScore, setCpuScore] = useState(0);
  const [runBonusClicks, setRunBonusClicks] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    playerY: HEIGHT / 2 - PADDLE_H / 2,
    cpuY: HEIGHT / 2 - PADDLE_H / 2,
    ballX: WIDTH / 2,
    ballY: HEIGHT / 2,
    vx: 3.3,
    vy: 2.2,
    pScore: 0,
    cScore: 0,
    keys: { up: false, down: false },
  });

  const resetMatch = useCallback(() => {
    stateRef.current = {
      playerY: HEIGHT / 2 - PADDLE_H / 2,
      cpuY: HEIGHT / 2 - PADDLE_H / 2,
      ballX: WIDTH / 2,
      ballY: HEIGHT / 2,
      vx: Math.random() > 0.5 ? 3.3 : -3.3,
      vy: (Math.random() * 2 - 1) * 2.4,
      pScore: 0,
      cScore: 0,
      keys: { up: false, down: false },
    };
    setPlayerScore(0);
    setCpuScore(0);
    setRunBonusClicks(0);
  }, []);

  const startGame = () => {
    resetMatch();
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

    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = hasColor
      ? 'rgba(59, 130, 246, 0.35)'
      : isDarkVoid
      ? 'rgba(255,255,255,0.22)'
      : 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2, 0);
    ctx.lineTo(WIDTH / 2, HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    // Player paddle (left)
    ctx.fillStyle = hasColor ? '#38bdf8' : isDarkVoid ? '#ffffff' : '#000000';
    ctx.fillRect(12, s.playerY, PADDLE_W, PADDLE_H);

    // CPU paddle (right)
    ctx.fillStyle = hasColor ? '#f43f5e' : isDarkVoid ? '#a1a1aa' : '#52525b';
    ctx.fillRect(WIDTH - 12 - PADDLE_W, s.cpuY, PADDLE_W, PADDLE_H);

    // Ball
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
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        stateRef.current.keys.up = true;
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        stateRef.current.keys.down = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        stateRef.current.keys.up = false;
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        stateRef.current.keys.down = false;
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
    const serveBall = (direction: number) => {
      const s = stateRef.current;
      s.ballX = WIDTH / 2;
      s.ballY = HEIGHT / 2;
      s.vx = 3.3 * direction;
      s.vy = (Math.random() * 2 - 1) * 2.4;
    };

    const tick = () => {
      const s = stateRef.current;
      if (s.keys.up) s.playerY -= 4.8;
      if (s.keys.down) s.playerY += 4.8;
      s.playerY = Math.max(4, Math.min(HEIGHT - PADDLE_H - 4, s.playerY));

      // CPU tracks ball smoothly
      const cpuCenter = s.cpuY + PADDLE_H / 2;
      if (cpuCenter < s.ballY - 6) s.cpuY += 2.9;
      else if (cpuCenter > s.ballY + 6) s.cpuY -= 2.9;
      s.cpuY = Math.max(4, Math.min(HEIGHT - PADDLE_H - 4, s.cpuY));

      s.ballX += s.vx;
      s.ballY += s.vy;

      if (s.ballY - BALL_R <= 0 || s.ballY + BALL_R >= HEIGHT) {
        s.vy *= -1;
        s.ballY = Math.max(BALL_R, Math.min(HEIGHT - BALL_R, s.ballY));
      }

      // Player paddle collision
      if (
        s.vx < 0 &&
        s.ballX - BALL_R <= 12 + PADDLE_W &&
        s.ballX - BALL_R >= 10 &&
        s.ballY >= s.playerY - 4 &&
        s.ballY <= s.playerY + PADDLE_H + 4
      ) {
        const hitPos = (s.ballY - (s.playerY + PADDLE_H / 2)) / (PADDLE_H / 2);
        s.vx = Math.min(6.4, Math.abs(s.vx) * 1.05);
        s.vy = hitPos * 4.2;
        soundEngine.playPaddleBounce(soundEnabled);
      }

      // CPU paddle collision
      if (
        s.vx > 0 &&
        s.ballX + BALL_R >= WIDTH - 12 - PADDLE_W &&
        s.ballX + BALL_R <= WIDTH - 10 &&
        s.ballY >= s.cpuY - 4 &&
        s.ballY <= s.cpuY + PADDLE_H + 4
      ) {
        const hitPos = (s.ballY - (s.cpuY + PADDLE_H / 2)) / (PADDLE_H / 2);
        s.vx = -Math.min(6.4, Math.abs(s.vx) * 1.04);
        s.vy = hitPos * 3.9;
        soundEngine.playPaddleBounce(soundEnabled);
      }

      if (s.ballX < 0) {
        s.cScore += 1;
        setCpuScore(s.cScore);
        if (s.cScore >= 5) {
          soundEngine.playGameOver(soundEnabled);
          onUpdateHighScore(s.pScore);
          setGameState('GAME_OVER');
          draw();
          return;
        }
        serveBall(1);
      } else if (s.ballX > WIDTH) {
        s.pScore += 1;
        setPlayerScore(s.pScore);
        setRunBonusClicks((prev) => prev + 10);
        onEarnBonusClicks(10);
        onUpdateHighScore(s.pScore);
        soundEngine.playGameScore(soundEnabled);
        serveBall(-1);
      }

      draw();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameState, draw, soundEnabled, onEarnBonusClicks, onUpdateHighScore]);

  const handlePointerMove = (clientY: number) => {
    if (gameState !== 'PLAYING' || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const relY = ((clientY - rect.top) / rect.height) * HEIGHT;
    stateRef.current.playerY = Math.max(
      4,
      Math.min(HEIGHT - PADDLE_H - 4, relY - PADDLE_H / 2)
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
          You <strong className={hudStrongClass}>{playerScore}</strong> : {cpuScore} CPU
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
          width={WIDTH}
          height={HEIGHT}
          onMouseMove={(e) => handlePointerMove(e.clientY)}
          onTouchMove={(e) => {
            if (e.touches[0]) handlePointerMove(e.touches[0].clientY);
          }}
          className="block cursor-ns-resize bg-black"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-5 text-center">
            <h4 className="text-lg font-bold text-white">Pong</h4>
            <p className="mt-1.5 text-xs text-zinc-400">
              Move your paddle with mouse, touch, or W/S/Arrows. Score +10 bonus clicks per point before CPU reaches 5.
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
            <h4 className="text-lg font-bold text-white">Match Over</h4>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              Points Scored: {playerScore} · Bonus Clicks: +{runBonusClicks}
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
