(() => {
  const canvas = document.querySelector('#tetris-board');
  const nextCanvas = document.querySelector('#tetris-next');
  const startButton = document.querySelector('#tetris-start');
  const pauseButton = document.querySelector('#tetris-pause');
  const restartButton = document.querySelector('#tetris-restart');
  const scoreElement = document.querySelector('#tetris-score');
  const highScoreElement = document.querySelector('#tetris-high-score');
  const statusElement = document.querySelector('#tetris-status');

  if (!canvas || !nextCanvas || !startButton || !pauseButton || !restartButton) return;

  const context = canvas.getContext('2d');
  const nextContext = nextCanvas.getContext('2d');
  const columns = 10;
  const rows = 20;
  const cellSize = 20;
  const fallRate = 500;
  const pieces = [
    { cells: [[0, 1], [1, 1], [2, 1], [3, 1]], color: '#55b8e8' },
    { cells: [[0, 0], [0, 1], [1, 1], [2, 1]], color: '#668cff' },
    { cells: [[2, 0], [0, 1], [1, 1], [2, 1]], color: '#f2b866' },
    { cells: [[1, 0], [2, 0], [1, 1], [2, 1]], color: '#f5db70' },
    { cells: [[1, 0], [2, 0], [0, 1], [1, 1]], color: '#7ad6b0' },
    { cells: [[1, 0], [0, 1], [1, 1], [2, 1]], color: '#c98cff' },
    { cells: [[0, 0], [1, 0], [1, 1], [2, 1]], color: '#ef7d6b' }
  ];

  let board;
  let activePiece;
  let nextPiece;
  let score;
  let highScore = Number.parseInt(localStorage.getItem('tetris-high-score') || '0', 10) || 0;
  let gameTimer = null;
  let gameState = 'ready';

  function setStatus(text) { statusElement.textContent = text; }
  function updateScore() {
    scoreElement.textContent = String(score);
    highScoreElement.textContent = String(highScore);
  }
  function rotateCells(cells) { return cells.map(([x, y]) => [1 - y, x]); }
  function rotatedCells(piece) {
    let cells = piece.cells;
    for (let index = 0; index < piece.rotation; index += 1) cells = rotateCells(cells);
    return cells;
  }
  function collides(piece, offsetX = 0, offsetY = 0, rotation = piece.rotation) {
    const candidate = { ...piece, rotation };
    return rotatedCells(candidate).some(([x, y]) => {
      const boardX = piece.x + x + offsetX;
      const boardY = piece.y + y + offsetY;
      return boardX < 0 || boardX >= columns || boardY >= rows || (boardY >= 0 && board[boardY][boardX]);
    });
  }
  function createPiece() {
    const template = pieces[Math.floor(Math.random() * pieces.length)];
    return { ...template, cells: template.cells.map((cell) => [...cell]), x: 3, y: -1, rotation: 0 };
  }
  function drawCell(x, y, color) {
    if (y < 0) return;
    context.fillStyle = color;
    context.fillRect(x * cellSize + 1, y * cellSize + 1, cellSize - 2, cellSize - 2);
  }
  function draw() {
    context.fillStyle = '#0c1012';
    context.fillRect(0, 0, canvas.width, canvas.height);
    board.forEach((line, y) => line.forEach((color, x) => color && drawCell(x, y, color)));
    if (activePiece) rotatedCells(activePiece).forEach(([x, y]) => drawCell(activePiece.x + x, activePiece.y + y, activePiece.color));
    nextContext.fillStyle = '#0c1012';
    nextContext.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (nextPiece) {
      rotatedCells(nextPiece).forEach(([x, y]) => {
        nextContext.fillStyle = nextPiece.color;
        nextContext.fillRect((x + 1) * 20 + 1, (y + 1) * 20 + 1, 18, 18);
      });
    }
  }
  function mergePiece() {
    rotatedCells(activePiece).forEach(([x, y]) => {
      const boardX = activePiece.x + x;
      const boardY = activePiece.y + y;
      if (boardY >= 0) board[boardY][boardX] = activePiece.color;
    });
  }
  function clearLines() {
    const remaining = board.filter((line) => line.some((cell) => !cell));
    const cleared = rows - remaining.length;
    while (remaining.length < rows) remaining.unshift(Array(columns).fill(null));
    board = remaining;
    if (cleared > 0) {
      score += cleared * cleared * 100;
      if (score > highScore) {
        highScore = score;
        localStorage.setItem('tetris-high-score', String(highScore));
      }
      updateScore();
    }
  }
  function spawnPiece() {
    activePiece = nextPiece || createPiece();
    nextPiece = createPiece();
    if (collides(activePiece)) endGame();
  }
  function lockPiece() { mergePiece(); clearLines(); spawnPiece(); }
  function movePiece(offsetX, offsetY) {
    if (!activePiece || collides(activePiece, offsetX, offsetY)) return false;
    activePiece.x += offsetX;
    activePiece.y += offsetY;
    draw();
    return true;
  }
  function rotatePiece() {
    const nextRotation = (activePiece.rotation + 1) % 4;
    if (!collides(activePiece, 0, 0, nextRotation)) activePiece.rotation = nextRotation;
    draw();
  }
  function dropPiece() { while (movePiece(0, 1)); lockPiece(); draw(); }
  function tick() {
    if (!movePiece(0, 1)) { lockPiece(); draw(); }
  }
  function startTimer() {
    if (gameTimer !== null) return;
    gameTimer = window.setInterval(tick, fallRate);
  }
  function stopTimer() {
    if (gameTimer === null) return;
    window.clearInterval(gameTimer);
    gameTimer = null;
  }
  function resetGame() {
    stopTimer();
    board = Array.from({ length: rows }, () => Array(columns).fill(null));
    score = 0;
    nextPiece = createPiece();
    gameState = 'ready';
    setStatus('Ready');
    pauseButton.disabled = true;
    pauseButton.textContent = 'Pause';
    spawnPiece();
    updateScore();
    draw();
  }
  function startGame() {
    if (gameState === 'over') resetGame();
    gameState = 'running';
    setStatus('Playing');
    pauseButton.disabled = false;
    startTimer();
  }
  function togglePause() {
    if (gameState === 'running') {
      stopTimer();
      gameState = 'paused';
      setStatus('Paused');
      pauseButton.textContent = 'Resume';
    } else if (gameState === 'paused') {
      gameState = 'running';
      setStatus('Playing');
      pauseButton.textContent = 'Pause';
      startTimer();
    }
  }
  function handleAction(action) {
    if (gameState === 'ready') startGame();
    if (gameState !== 'running') return;
    if (action === 'left') movePiece(-1, 0);
    if (action === 'right') movePiece(1, 0);
    if (action === 'down') movePiece(0, 1);
    if (action === 'rotate') rotatePiece();
    if (action === 'drop') dropPiece();
  }
  function endGame() {
    stopTimer();
    gameState = 'over';
    setStatus('Game over');
    pauseButton.disabled = true;
  }
  document.addEventListener('keydown', (event) => {
    const actions = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowDown: 'down', s: 'down', S: 'down', ArrowUp: 'rotate', w: 'rotate', W: 'rotate', ' ': 'drop' };
    if (event.key === 'p' || event.key === 'P') { event.preventDefault(); togglePause(); return; }
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    handleAction(action);
  });
  document.querySelectorAll('[data-tetris-action]').forEach((button) => {
    button.addEventListener('click', () => handleAction(button.dataset.tetrisAction));
  });
  startButton.addEventListener('click', startGame);
  pauseButton.addEventListener('click', togglePause);
  restartButton.addEventListener('click', () => { resetGame(); startGame(); });
  resetGame();
})();
