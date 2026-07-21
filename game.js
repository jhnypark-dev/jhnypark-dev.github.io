(() => {
  const canvas = document.querySelector('#game-board');
  const startButton = document.querySelector('#start-game');
  const pauseButton = document.querySelector('#pause-game');
  const restartButton = document.querySelector('#restart-game');
  const scoreElement = document.querySelector('#score');
  const highScoreElement = document.querySelector('#high-score');
  const statusElement = document.querySelector('#game-status');
  const enemyStatusElement = document.querySelector('#enemy-status');

  if (!canvas || !startButton || !pauseButton || !restartButton) return;

  const context = canvas.getContext('2d');
  const gridSize = 20;
  const cellSize = canvas.width / gridSize;
  const tickRate = 150;
  const enemyActiveDuration = 4000;
  const enemyExplosionDuration = 2000;
  const enemyRespawnDelay = 3000;
  const enemyMoveChance = 0.35;
  const maxEnemies = 10;
  const enemyIncreaseInterval = 30000;
  const colors = { background: '#0c1012', snake: '#69d2c7', head: '#eef3f4', food: '#f2b880' };
  const directions = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  let snake;
  let food;
  let direction;
  let queuedDirection;
  let score;
  let highScore = Number.parseInt(localStorage.getItem('snake-high-score') || '0', 10) || 0;
  let gameTimer = null;
  let gameState = 'ready';
  let enemies = [];
  let enemyGrowthElapsed = 0;

  function setStatus(text) {
    statusElement.textContent = text;
  }

  function updateScore() {
    scoreElement.textContent = String(score);
    highScoreElement.textContent = String(highScore);
  }

  function updateEnemyStatus() {
    const labels = { active: '적 이동 중', exploding: '적 폭발 중', respawning: '적 재생성 대기' };
    const phase = enemies.find((item) => item.phase === 'exploding')?.phase
      || enemies.find((item) => item.phase === 'active')?.phase
      || enemies[0]?.phase;
    enemyStatusElement.textContent = `적 ${enemies.length}/${maxEnemies} · ${labels[phase] || '적 대기'}`;
  }

  function samePosition(first, second) {
    return first.x === second.x && first.y === second.y;
  }

  function randomCell() {
    return { x: Math.floor(Math.random() * gridSize), y: Math.floor(Math.random() * gridSize) };
  }

  function placeFood() {
    let candidate = randomCell();
    while (snake.some((segment) => samePosition(segment, candidate)) || enemies.some((enemy) => enemy.phase !== 'respawning' && samePosition(enemy, candidate))) candidate = randomCell();
    food = candidate;
  }

  function placeEnemy(excludedEnemy = null) {
    let candidate = randomCell();
    while (snake.some((segment) => samePosition(segment, candidate)) || samePosition(food, candidate) || enemies.some((enemy) => enemy !== excludedEnemy && enemy.phase !== 'respawning' && samePosition(enemy, candidate))) candidate = randomCell();
    const keys = Object.keys(directions);
    return { x: candidate.x, y: candidate.y, phase: 'active', elapsed: 0, direction: directions[keys[Math.floor(Math.random() * keys.length)]] };
  }

  function resetGame() {
    snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    direction = directions.right;
    queuedDirection = direction;
    score = 0;
    enemies = [];
    enemyGrowthElapsed = 0;
    placeFood();
    enemies.push(placeEnemy());
    gameState = 'ready';
    setStatus('준비');
    pauseButton.disabled = true;
    pauseButton.textContent = '일시정지';
    updateScore();
    draw();
  }

  function drawCell(cell, color, inset = 1) {
    context.fillStyle = color;
    context.fillRect(cell.x * cellSize + inset, cell.y * cellSize + inset, cellSize - inset * 2, cellSize - inset * 2);
  }

  function draw() {
    context.fillStyle = colors.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (food) drawCell(food, colors.food, 3);
    snake.forEach((segment, index) => drawCell(segment, index === 0 ? colors.head : colors.snake, 1));
    enemies.forEach((enemy) => {
      if (enemy.phase !== 'respawning') drawCell(enemy, enemy.phase === 'exploding' ? '#ff7b54' : '#e66b5b', enemy.phase === 'exploding' ? 3 : 2);
    });
  }

  function isOpposite(first, second) {
    return first.x + second.x === 0 && first.y + second.y === 0;
  }

  function setDirection(nextDirection) {
    const next = directions[nextDirection];
    if (!next || isOpposite(direction, next)) return;
    queuedDirection = next;
  }

  function endGame() {
    stopTimer();
    gameState = 'over';
    setStatus('게임 오버');
    pauseButton.disabled = true;
  }

  function moveEnemy(enemy) {
    if (Math.random() > enemyMoveChance) return;
    const next = { x: enemy.x + enemy.direction.x, y: enemy.y + enemy.direction.y };
    if (next.x < 0 || next.x >= gridSize || next.y < 0 || next.y >= gridSize || snake.some((segment) => samePosition(segment, next))) {
      const keys = Object.keys(directions);
      enemy.direction = directions[keys[Math.floor(Math.random() * keys.length)]];
      return;
    }
    enemy.x = next.x;
    enemy.y = next.y;
  }

  function advanceEnemy(enemy) {
    enemy.elapsed += tickRate;
    if (enemy.phase === 'active') {
      moveEnemy();
      if (enemy.elapsed >= enemyActiveDuration) {
        enemy.phase = 'exploding';
        enemy.elapsed = 0;
        updateEnemyStatus();
      }
    } else if (enemy.phase === 'exploding' && enemy.elapsed >= enemyExplosionDuration) {
      enemy.phase = 'respawning';
      enemy.elapsed = 0;
      updateEnemyStatus();
    } else if (enemy.phase === 'respawning' && enemy.elapsed >= enemyRespawnDelay) {
      Object.assign(enemy, placeEnemy(enemy));
    }
  }

  function tick() {
    enemyGrowthElapsed += tickRate;
    if (enemyGrowthElapsed >= enemyIncreaseInterval && enemies.length < maxEnemies) {
      enemyGrowthElapsed -= enemyIncreaseInterval;
      enemies.push(placeEnemy());
    }
    enemies.forEach(advanceEnemy);
    updateEnemyStatus();
    direction = queuedDirection;
    const head = snake[0];
    const nextHead = { x: head.x + direction.x, y: head.y + direction.y };
    const hitWall = nextHead.x < 0 || nextHead.x >= gridSize || nextHead.y < 0 || nextHead.y >= gridSize;
    const hitSelf = snake.some((segment) => samePosition(segment, nextHead));
    const hitEnemy = enemies.some((enemy) => enemy.phase !== 'respawning' && samePosition(nextHead, enemy));
    if (hitWall || hitSelf || hitEnemy) {
      endGame();
      return;
    }

    snake.unshift(nextHead);
    if (samePosition(nextHead, food)) {
      score += 10;
      if (score > highScore) {
        highScore = score;
        localStorage.setItem('snake-high-score', String(highScore));
      }
      placeFood();
      updateScore();
    } else {
      snake.pop();
    }
    draw();
  }

  function startTimer() {
    if (gameTimer !== null) return;
    gameTimer = window.setInterval(tick, tickRate);
  }

  function stopTimer() {
    if (gameTimer === null) return;
    window.clearInterval(gameTimer);
    gameTimer = null;
  }

  function startGame() {
    if (gameState === 'over') resetGame();
    gameState = 'running';
    setStatus('진행 중');
    pauseButton.disabled = false;
    startTimer();
  }

  function togglePause() {
    if (gameState === 'running') {
      stopTimer();
      gameState = 'paused';
      setStatus('일시정지');
      pauseButton.textContent = '계속하기';
    } else if (gameState === 'paused') {
      gameState = 'running';
      setStatus('진행 중');
      pauseButton.textContent = '일시정지';
      startTimer();
    }
  }

  document.addEventListener('keydown', (event) => {
    const keyMap = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
    const nextDirection = keyMap[event.key];
    if (!nextDirection) return;
    event.preventDefault();
    setDirection(nextDirection);
    if (gameState === 'ready') startGame();
  });

  document.querySelectorAll('[data-direction]').forEach((button) => {
    button.addEventListener('click', () => {
      setDirection(button.dataset.direction);
      if (gameState === 'ready') startGame();
    });
  });

  startButton.addEventListener('click', startGame);
  pauseButton.addEventListener('click', togglePause);
  restartButton.addEventListener('click', () => {
    stopTimer();
    resetGame();
    startGame();
  });

  resetGame();
})();
