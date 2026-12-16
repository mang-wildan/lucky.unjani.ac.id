import { el, animate, cancelAnimations, wait, wrapText, randomInt } from './_shared.js';

const UNIT_COLUMNS = 14;
const UNIT_ROWS = 3;
const PRIZE_COLUMNS = 10;
const UNIT_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ      ';
const PRIZE_CHARS = 'MOBIL     ';

function centerLine(value, width) {
  const text = String(value || '').slice(0, width);
  const left = Math.floor((width - text.length) / 2);
  return `${' '.repeat(left)}${text}${' '.repeat(width - text.length - left)}`;
}

function randomChar(chars) {
  return chars[randomInt(chars.length)];
}

export function createStage(root) {
  const wrapper = el('div', 'vm vm-papan');
  const cabinet = el('div', 'papan-cabinet');
  const board = el('div', 'papan-grid');
  const prizeBoard = el('div', 'papan-prize-grid');
  const unitTiles = [];
  const prizeTiles = [];

  for (let row = 0; row < UNIT_ROWS; row += 1) {
    for (let column = 0; column < UNIT_COLUMNS; column += 1) {
      const tile = el('span', 'papan-tile');
      unitTiles.push({ node: tile, row, column });
      board.append(tile);
    }
  }

  for (let column = 0; column < PRIZE_COLUMNS; column += 1) {
    const tile = el('span', 'papan-tile papan-tile--prize');
    prizeTiles.push({ node: tile, row: 0, column });
    prizeBoard.append(tile);
  }

  cabinet.append(board, prizeBoard);
  wrapper.append(cabinet);
  root.replaceChildren(wrapper);

  let cycleTimer = 0;
  const pendingTimers = new Set();

  function clearCycle() {
    if (cycleTimer) {
      window.clearInterval(cycleTimer);
      cycleTimer = 0;
    }
  }

  function clearPendingTimers() {
    for (const timer of pendingTimers) window.clearTimeout(timer);
    pendingTimers.clear();
  }

  function fillBoard(lines) {
    let cursor = 0;
    for (const line of lines) {
      const centered = centerLine(line, UNIT_COLUMNS);
      for (const character of centered) {
        const tile = unitTiles[cursor];
        if (tile) tile.node.textContent = character === ' ' ? '' : character;
        cursor += 1;
      }
    }
  }

  function fillPrize(text) {
    const centered = centerLine(text, PRIZE_COLUMNS);
    prizeTiles.forEach((tile, index) => {
      const character = centered[index] || ' ';
      tile.node.textContent = character === ' ' ? '' : character;
    });
  }

  function showIdle() {
    cancelAnimations(wrapper);
    fillBoard(['UNDIAN', 'FAKULTAS', 'UNJANI']);
    fillPrize('MOBIL');
  }

  function reset() {
    clearCycle();
    clearPendingTimers();
    wrapper.classList.remove('is-spinning');
    showIdle();
  }

  async function anticipate({ durationMs = 2300 } = {}) {
    clearCycle();
    clearPendingTimers();
    cancelAnimations(wrapper);
    showIdle();
    wrapper.classList.add('is-spinning');

    cycleTimer = window.setInterval(() => {
      for (const tile of unitTiles) {
        if (Math.random() > 0.28) {
          tile.node.textContent = randomChar(UNIT_CHARS).trim();
        }
      }
      for (const tile of prizeTiles) {
        if (Math.random() > 0.4) {
          tile.node.textContent = randomChar(PRIZE_CHARS).trim();
        }
      }
    }, 74);

    await wait(durationMs);
    clearCycle();
    wrapper.classList.remove('is-spinning');
  }

  function flipTile(tile, character, delay, duration) {
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        pendingTimers.delete(timer);
        tile.node.textContent = character === ' ' ? '' : character;
        animate(
          tile.node,
          [
            { transform: 'rotateX(76deg)' },
            { transform: 'rotateX(-5deg)', offset: 0.82 },
            { transform: 'rotateX(0deg)' }
          ],
          {
            duration,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
          }
        ).then(resolve);
      }, delay);
      pendingTimers.add(timer);
    });
  }

  async function reveal(winner, { durationMs = 1200 } = {}) {
    clearCycle();
    clearPendingTimers();
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-spinning');

    const unit = String(winner.unit || '').toUpperCase();
    const prize = String(winner.label || '').toUpperCase();
    const lines = wrapText(unit, UNIT_COLUMNS, UNIT_ROWS);
    const targetBoard = lines.flatMap((line) => [...centerLine(line, UNIT_COLUMNS)]);
    const targetPrize = [...centerLine(prize, PRIZE_COLUMNS)];

    if (durationMs <= 0) {
      unitTiles.forEach((tile, index) => {
        const character = targetBoard[index] || ' ';
        tile.node.textContent = character === ' ' ? '' : character;
      });
      fillPrize(prize);
      return;
    }

    const start = durationMs * 0.1;
    const rowStep = durationMs * 0.15;
    const colStep = durationMs * 0.013;
    const flipDuration = durationMs * 0.18;
    const runs = unitTiles.map((tile, index) => {
      const character = targetBoard[index] || ' ';
      const delay = start + tile.row * rowStep + tile.column * colStep;
      return flipTile(tile, character, delay, flipDuration);
    });

    const prizeStart = durationMs * 0.63;
    const prizeStep = durationMs * 0.012;
    const prizeDuration = durationMs * 0.18;
    for (const tile of prizeTiles) {
      runs.push(
        flipTile(
          tile,
          targetPrize[tile.column] || ' ',
          prizeStart + tile.column * prizeStep,
          prizeDuration
        )
      );
    }

    await Promise.all(runs);
  }

  showIdle();

  return {
    setState() {},
    anticipate,
    reveal,
    reset,
    refresh() {}
  };
}
