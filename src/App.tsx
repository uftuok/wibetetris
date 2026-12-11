import { useState, useEffect, useRef, useCallback } from 'react';

// Типы
interface Piece {
  shape: number[][];
  color: string;
  x: number;
  y: number;
}

// Фигуры тетриса
const PIECES = [
  { shape: [[1,1,1,1]], color: '#00f5ff' },
  { shape: [[1,1],[1,1]], color: '#ffeb3b' },
  { shape: [[0,1,0],[1,1,1]], color: '#9c27b0' },
  { shape: [[1,0,0],[1,1,1]], color: '#2196f3' },
  { shape: [[0,0,1],[1,1,1]], color: '#ff9800' },
  { shape: [[0,1,1],[1,1,0]], color: '#4caf50' },
  { shape: [[1,1,0],[0,1,1]], color: '#f44336' }
];

const ROWS = 20;
const BLOCK_SIZE = 28;

function createPiece(type: number): Piece {
  const piece = PIECES[type];
  return {
    shape: piece.shape.map(row => [...row]),
    color: piece.color,
    x: 0,
    y: 0
  };
}

function randomPiece(cols: number): Piece {
  const piece = createPiece(Math.floor(Math.random() * PIECES.length));
  piece.x = Math.floor(cols / 2) - Math.floor(piece.shape[0].length / 2);
  piece.y = 0;
  return piece;
}

function rotateShape(shape: number[][]): number[][] {
  const rows = shape.length;
  const cols = shape[0].length;
  const rotated: number[][] = [];
  for (let c = 0; c < cols; c++) {
    rotated[c] = [];
    for (let r = rows - 1; r >= 0; r--) {
      rotated[c].push(shape[r][c]);
    }
  }
  return rotated;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nextCanvasRef = useRef<HTMLCanvasElement>(null);
  const gameLoopRef = useRef<number>(0);
  const lastDropRef = useRef<number>(0);

  // Игровое состояние
  const [cols, setCols] = useState(10);
  const [board, setBoard] = useState<string[][]>(() => createEmptyBoard(10));
  const [currentPiece, setCurrentPiece] = useState<Piece | null>(null);
  const [nextPiece, setNextPiece] = useState<Piece | null>(null);
  const [score, setScore] = useState(0);
  const [linesCleared, setLinesCleared] = useState(0);
  const [level, setLevel] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showShop, setShowShop] = useState(false);

  // Улучшения
  const [multiplier, setMultiplier] = useState(1);
  const [speedLevel, setSpeedLevel] = useState(0);
  const [fieldWidthLevel, setFieldWidthLevel] = useState(0);
  const [multLevel, setMultLevel] = useState(0);

  // Стоимость
  const [fieldCost, setFieldCost] = useState(10);
  const [multCost, setMultCost] = useState(15);
  const [speedCost, setSpeedCost] = useState(8);

  // Refs для актуальных значений в game loop
  const boardRef = useRef(board);
  const currentPieceRef = useRef(currentPiece);
  const isPausedRef = useRef(isPaused);
  const gameOverRef = useRef(gameOver);
  const colsRef = useRef(cols);
  const speedLevelRef = useRef(speedLevel);
  const levelRef = useRef(level);

  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { currentPieceRef.current = currentPiece; }, [currentPiece]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { gameOverRef.current = gameOver; }, [gameOver]);
  useEffect(() => { colsRef.current = cols; }, [cols]);
  useEffect(() => { speedLevelRef.current = speedLevel; }, [speedLevel]);
  useEffect(() => { levelRef.current = level; }, [level]);

  function createEmptyBoard(c: number): string[][] {
    const b: string[][] = [];
    for (let r = 0; r < ROWS; r++) {
      b[r] = new Array(c).fill('');
    }
    return b;
  }

  const getDropInterval = useCallback(() => {
    const baseSpeed = 1000 - (levelRef.current - 1) * 50;
    const speedBonus = speedLevelRef.current * 100;
    return Math.max(100, baseSpeed + speedBonus);
  }, []);

  const isValidMove = useCallback((piece: Piece, offsetX: number, offsetY: number, b?: string[][]): boolean => {
    const currentBoard = b || boardRef.current;
    const currentCols = colsRef.current;
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[r].length; c++) {
        if (piece.shape[r][c]) {
          const newX = piece.x + c + offsetX;
          const newY = piece.y + r + offsetY;
          if (newX < 0 || newX >= currentCols || newY >= ROWS) return false;
          if (newY >= 0 && currentBoard[newY][newX]) return false;
        }
      }
    }
    return true;
  }, []);

  const getGhostY = useCallback((piece: Piece): number => {
    let ghostY = piece.y;
    while (isValidMove(piece, 0, ghostY - piece.y + 1)) {
      ghostY++;
    }
    return ghostY;
  }, [isValidMove]);

  // Отрисовка
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currentCols = colsRef.current;

    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Сетка
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < currentCols; c++) {
        ctx.strokeRect(c * BLOCK_SIZE, r * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
      }
    }

    // Доска
    const currentBoard = boardRef.current;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < currentCols; c++) {
        if (currentBoard[r][c]) {
          drawBlock(ctx, c, r, currentBoard[r][c]);
        }
      }
    }

    // Ghost piece
    const piece = currentPieceRef.current;
    if (piece && !isPausedRef.current) {
      const ghostY = getGhostY(piece);
      for (let r = 0; r < piece.shape.length; r++) {
        for (let c = 0; c < piece.shape[r].length; c++) {
          if (piece.shape[r][c]) {
            const x = piece.x + c;
            const y = ghostY + r;
            if (y >= 0) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
              ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
              ctx.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
            }
          }
        }
      }
    }

    // Текущая фигура
    if (piece) {
      for (let r = 0; r < piece.shape.length; r++) {
        for (let c = 0; c < piece.shape[r].length; c++) {
          if (piece.shape[r][c]) {
            const x = piece.x + c;
            const y = piece.y + r;
            if (y >= 0) {
              drawBlock(ctx, x, y, piece.color);
            }
          }
        }
      }
    }

    // Следующая фигура
    const nextCanvas = nextCanvasRef.current;
    if (nextCanvas) {
      const nctx = nextCanvas.getContext('2d');
      if (nctx) {
        nctx.fillStyle = '#0a0a1a';
        nctx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
        const np = nextPiece;
        if (np) {
          const size = 20;
          const offsetX = (nextCanvas.width - np.shape[0].length * size) / 2;
          const offsetY = (nextCanvas.height - np.shape.length * size) / 2;
          for (let r = 0; r < np.shape.length; r++) {
            for (let c = 0; c < np.shape[r].length; c++) {
              if (np.shape[r][c]) {
                const x = offsetX + c * size;
                const y = offsetY + r * size;
                nctx.fillStyle = np.color;
                nctx.fillRect(x, y, size, size);
                nctx.strokeStyle = 'rgba(0,0,0,0.3)';
                nctx.strokeRect(x, y, size, size);
                nctx.fillStyle = 'rgba(255,255,255,0.2)';
                nctx.fillRect(x, y, size, size / 4);
              }
            }
          }
        }
      }
    }
  }, [nextPiece, getGhostY]);

  function drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE / 6);
    ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE / 6, BLOCK_SIZE);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(x * BLOCK_SIZE + BLOCK_SIZE - BLOCK_SIZE / 6, y * BLOCK_SIZE, BLOCK_SIZE / 6, BLOCK_SIZE);
    ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE + BLOCK_SIZE - BLOCK_SIZE / 6, BLOCK_SIZE, BLOCK_SIZE / 6);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
  }

  // Игровой цикл
  useEffect(() => {
    const loop = (timestamp: number) => {
      if (!gameOverRef.current) {
        gameLoopRef.current = requestAnimationFrame(loop);

        if (!isPausedRef.current && currentPieceRef.current) {
          if (timestamp - lastDropRef.current > getDropInterval()) {
            if (isValidMove(currentPieceRef.current, 0, 1)) {
              setCurrentPiece(prev => prev ? { ...prev, y: prev.y + 1 } : null);
            } else {
              lockPiece();
            }
            lastDropRef.current = timestamp;
          }
        }
        draw();
      }
    };
    gameLoopRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(gameLoopRef.current);
  }, [draw, getDropInterval, isValidMove]);

  const lockPiece = useCallback(() => {
    const piece = currentPieceRef.current;
    if (!piece) return;

    const currentBoard = boardRef.current.map(row => [...row]);
    const currentCols = colsRef.current;

    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[r].length; c++) {
        if (piece.shape[r][c]) {
          const y = piece.y + r;
          const x = piece.x + c;
          if (y < 0) {
            setGameOver(true);
            return;
          }
          if (y >= 0 && y < ROWS && x >= 0 && x < currentCols) {
            currentBoard[y][x] = piece.color;
          }
        }
      }
    }

    // Очистка линий
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (currentBoard[r].every(cell => cell !== '')) {
        currentBoard.splice(r, 1);
        currentBoard.unshift(new Array(currentCols).fill(''));
        cleared++;
        r++;
      }
    }

    setBoard(currentBoard);

    if (cleared > 0) {
      setScore(prev => prev + cleared * multiplier);
      setLinesCleared(prev => {
        const newLines = prev + cleared;
        setLevel(Math.floor(newLines / 10) + 1);
        return newLines;
      });
    }

    // Новая фигура
    const newPiece = nextPiece || randomPiece(currentCols);
    setCurrentPiece(newPiece);
    setNextPiece(randomPiece(currentCols));

    if (!isValidMove(newPiece, 0, 0, currentBoard)) {
      setGameOver(true);
    }
  }, [nextPiece, multiplier, isValidMove]);

  // Управление клавиатурой
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameOverRef.current) return;

      if (e.key === 'p' || e.key === 'P' || e.key === 'з' || e.key === 'З') {
        setIsPaused(prev => {
          const newPaused = !prev;
          if (!newPaused) lastDropRef.current = performance.now();
          return newPaused;
        });
        return;
      }

      if (isPausedRef.current) return;
      const piece = currentPieceRef.current;
      if (!piece) return;

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          if (isValidMove(piece, -1, 0)) {
            setCurrentPiece(prev => prev ? { ...prev, x: prev.x - 1 } : null);
          }
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (isValidMove(piece, 1, 0)) {
            setCurrentPiece(prev => prev ? { ...prev, x: prev.x + 1 } : null);
          }
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (isValidMove(piece, 0, 1)) {
            setCurrentPiece(prev => prev ? { ...prev, y: prev.y + 1 } : null);
            setScore(prev => prev + 1);
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          {
            const rotated = rotateShape(piece.shape);
            const oldShape = piece.shape;
            const testPiece = { ...piece, shape: rotated };
            
            if (isValidMove(testPiece, 0, 0)) {
              setCurrentPiece(prev => prev ? { ...prev, shape: rotated } : null);
            } else if (isValidMove(testPiece, 1, 0)) {
              setCurrentPiece(prev => prev ? { ...prev, shape: rotated, x: prev.x + 1 } : null);
            } else if (isValidMove(testPiece, -1, 0)) {
              setCurrentPiece(prev => prev ? { ...prev, shape: rotated, x: prev.x - 1 } : null);
            } else if (isValidMove(testPiece, 2, 0)) {
              setCurrentPiece(prev => prev ? { ...prev, shape: rotated, x: prev.x + 2 } : null);
            } else if (isValidMove(testPiece, -2, 0)) {
              setCurrentPiece(prev => prev ? { ...prev, shape: rotated, x: prev.x - 2 } : null);
            }
            // Иначе не вращаем
          }
          break;
        case ' ':
          e.preventDefault();
          {
            let dropPiece = { ...piece };
            while (isValidMove(dropPiece, 0, 1)) {
              dropPiece = { ...dropPiece, y: dropPiece.y + 1 };
            }
            setCurrentPiece(dropPiece);
            // Нужно сразу зафиксировать
            setTimeout(() => lockPiece(), 0);
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isValidMove, lockPiece]);

  // Инициализация игры
  useEffect(() => {
    const c = colsRef.current;
    setBoard(createEmptyBoard(c));
    setCurrentPiece(randomPiece(c));
    setNextPiece(randomPiece(c));
    lastDropRef.current = performance.now();
  }, []);

  // Магазин
  const openShop = () => {
    setIsPaused(true);
    setShowShop(true);
  };

  const closeShop = () => {
    setShowShop(false);
    setIsPaused(false);
    lastDropRef.current = performance.now();
  };

  const buyFieldUpgrade = () => {
    if (score >= fieldCost && cols < 16) {
      const newCols = cols + 1;
      setScore(prev => prev - fieldCost);
      setFieldWidthLevel(prev => prev + 1);
      setFieldCost(prev => Math.floor(prev * 1.8));
      setCols(newCols);
      
      // Расширить доску
      setBoard(prev => prev.map(row => [...row, '']));
      
      // Обновить позицию текущей фигуры если нужно
      if (currentPiece) {
        setCurrentPiece(prev => prev ? { ...prev } : null);
      }
    }
  };

  const buyMultiplierUpgrade = () => {
    if (score >= multCost && multiplier < 10) {
      setScore(prev => prev - multCost);
      setMultLevel(prev => prev + 1);
      setMultiplier(prev => prev + 1);
      setMultCost(prev => Math.floor(prev * 2));
    }
  };

  const buySpeedUpgrade = () => {
    if (score >= speedCost && speedLevel < 5) {
      setScore(prev => prev - speedCost);
      setSpeedLevel(prev => prev + 1);
      setSpeedCost(prev => Math.floor(prev * 1.5));
    }
  };

  const restartGame = () => {
    const newCols = 10 + fieldWidthLevel;
    setCols(newCols);
    setBoard(createEmptyBoard(newCols));
    setCurrentPiece(randomPiece(newCols));
    setNextPiece(randomPiece(newCols));
    setGameOver(false);
    setIsPaused(false);
    setLinesCleared(0);
    setLevel(1);
    lastDropRef.current = performance.now();
  };

  const togglePause = () => {
    if (gameOver) return;
    setIsPaused(prev => {
      const newPaused = !prev;
      if (!newPaused) lastDropRef.current = performance.now();
      return newPaused;
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1a1a2e] via-[#16213e] to-[#0f3460] flex items-center justify-center p-4">
      <div className="flex gap-6 items-start flex-wrap justify-center">
        {/* Левая панель - игровое поле */}
        <div className="flex flex-col gap-4">
          <div className="relative">
            <canvas
              ref={canvasRef}
              width={cols * BLOCK_SIZE}
              height={ROWS * BLOCK_SIZE}
              className="border-[3px] border-[#00d4ff] rounded-lg"
              style={{ boxShadow: '0 0 20px rgba(0, 212, 255, 0.3)' }}
            />
            {isPaused && (
              <div className="absolute inset-0 bg-black/70 flex items-center justify-center rounded-lg">
                <span className="text-2xl font-bold text-[#f39c12]">⏸ ПАУЗА</span>
              </div>
            )}
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 text-sm text-gray-400 leading-relaxed">
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-xs">←</kbd>{' '}
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-xs">→</kbd> — движение &nbsp;
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-xs">↑</kbd> — поворот<br/>
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-xs">↓</kbd> — ускорить &nbsp;
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-xs">Space</kbd> — сбросить<br/>
            <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-xs">P</kbd> — пауза
          </div>
        </div>

        {/* Правая панель - информация */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-5 min-w-[200px] backdrop-blur-sm">
          <div className="space-y-0">
            <StatRow label="Очки" value={score.toString()} />
            <StatRow label="Линии" value={linesCleared.toString()} />
            <StatRow label="Множитель" value={`x${multiplier}`} />
            <StatRow label="Ширина поля" value={cols.toString()} />
            <StatRow label="Уровень" value={level.toString()} />
          </div>

          <div className="mt-4 text-center">
            <h3 className="text-[#00d4ff] text-xs uppercase tracking-wider mb-2">Следующая:</h3>
            <canvas
              ref={nextCanvasRef}
              width={100}
              height={100}
              className="border-2 border-white/10 rounded-lg mx-auto"
              style={{ background: '#0a0a1a' }}
            />
          </div>

          <div className="flex flex-col gap-2.5 mt-4">
            <button
              onClick={togglePause}
              className="px-5 py-3 border-none rounded-lg text-sm font-bold cursor-pointer uppercase tracking-wider text-white transition-all hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #f39c12, #e67e22)', boxShadow: '0 5px 15px rgba(243, 156, 18, 0.3)' }}
            >
              ⏸ Пауза
            </button>
            <button
              onClick={openShop}
              className="px-5 py-3 border-none rounded-lg text-sm font-bold cursor-pointer uppercase tracking-wider text-white transition-all hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #2ecc71, #27ae60)', boxShadow: '0 5px 15px rgba(46, 204, 113, 0.3)' }}
            >
              🛒 Магазин
            </button>
            <button
              onClick={restartGame}
              className="px-5 py-3 border-none rounded-lg text-sm font-bold cursor-pointer uppercase tracking-wider text-white transition-all hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #e74c3c, #c0392b)', boxShadow: '0 5px 15px rgba(231, 76, 60, 0.3)' }}
            >
              🔄 Заново
            </button>
          </div>
        </div>
      </div>

      {/* Магазин */}
      {showShop && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center backdrop-blur-sm">
          <div className="bg-gradient-to-br from-[#1a1a2e] to-[#16213e] border-2 border-[#2ecc71] rounded-2xl p-7 max-w-[500px] w-[90%]" style={{ boxShadow: '0 0 40px rgba(46, 204, 113, 0.2)' }}>
            <h2 className="text-center text-[#2ecc71] text-2xl font-bold mb-2">🛒 Магазин улучшений</h2>
            <div className="text-center text-[#f39c12] text-lg mb-5 p-2.5 bg-[rgba(243,156,18,0.1)] rounded-lg">
              💰 Ваши очки: <span className="font-bold">{score}</span>
            </div>
            
            <div className="flex flex-col gap-3">
              <ShopItem
                icon="📐"
                title="Расширение поля"
                description="Увеличивает ширину поля на 1 клетку"
                level={`Текущая ширина: ${cols}`}
                cost={fieldCost}
                canBuy={score >= fieldCost && cols < 16}
                onBuy={buyFieldUpgrade}
              />
              <ShopItem
                icon="⭐"
                title="Множитель очков"
                description="Увеличивает очки за каждую линию"
                level={`Текущий множитель: x${multiplier}`}
                cost={multCost}
                canBuy={score >= multCost && multiplier < 10}
                onBuy={buyMultiplierUpgrade}
              />
              <ShopItem
                icon="🐢"
                title="Замедление"
                description="Снижает скорость падения"
                level={`Скорость: ${speedLevel === 0 ? 'нормальная' : `медленнее на ${speedLevel}`}`}
                cost={speedCost}
                canBuy={score >= speedCost && speedLevel < 5}
                onBuy={buySpeedUpgrade}
              />
            </div>

            <button
              onClick={closeShop}
              className="mt-5 w-full py-3 border-none rounded-lg text-white text-sm font-bold cursor-pointer transition-all hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #3498db, #2980b9)', boxShadow: '0 5px 15px rgba(52, 152, 219, 0.3)' }}
            >
              Закрыть магазин (продолжить игру)
            </button>
          </div>
        </div>
      )}

      {/* Game Over */}
      {gameOver && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center flex-col gap-5">
          <h2 className="text-[#e74c3c] text-4xl font-bold">💀 Игра окончена!</h2>
          <p className="text-gray-400 text-lg">Очки сохранены для магазина</p>
          <button
            onClick={restartGame}
            className="px-6 py-3 border-none rounded-lg text-sm font-bold cursor-pointer uppercase tracking-wider text-white transition-all hover:-translate-y-0.5"
            style={{ background: 'linear-gradient(135deg, #e74c3c, #c0392b)', boxShadow: '0 5px 15px rgba(231, 76, 60, 0.3)' }}
          >
            Играть снова
          </button>
        </div>
      )}
    </div>
  );
}

// Компоненты
function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-2 border-b border-white/5">
      <span className="text-gray-400 text-sm">{label}</span>
      <span className="text-white font-bold text-sm">{value}</span>
    </div>
  );
}

function ShopItem({ icon, title, description, level, cost, canBuy, onBuy }: {
  icon: string;
  title: string;
  description: string;
  level: string;
  cost: number;
  canBuy: boolean;
  onBuy: () => void;
}) {
  return (
    <div className="flex justify-between items-center p-4 bg-white/5 border border-white/10 rounded-xl transition-all hover:bg-white/[0.08] hover:border-[rgba(46,204,113,0.3)]">
      <div>
        <h4 className="text-white font-medium">{icon} {title}</h4>
        <p className="text-gray-400 text-xs mt-1">{description}</p>
        <div className="text-[#00d4ff] text-[11px] mt-1">{level}</div>
      </div>
      <button
        onClick={onBuy}
        disabled={!canBuy}
        className="px-4 py-2 bg-gradient-to-br from-[#2ecc71] to-[#27ae60] border-none rounded-md text-white font-bold text-sm cursor-pointer transition-all hover:scale-105 whitespace-nowrap disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed disabled:hover:scale-100"
      >
        {cost} 💰
      </button>
    </div>
  );
}
