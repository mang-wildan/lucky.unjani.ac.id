import { el, animate, cancelAnimations } from './_shared.js';

const TILE_ARCS = [10, 4, 0, 2, 8, 8, 5, 9, 16];
const TILE_TILTS = [-8, -5, -2, 0, 2, 3, 4, 6, 8];
const FALL_ANGLE = 72;

export function createStage(root) {
  const wrapper = el('div', 'vm vm-domino');
  const scene = el('div', 'domino-scene');

  const plaque = el('div', 'domino-plaque');
  const result = el('div', 'domino-plaque-result');
  const kicker = el('p', 'domino-result-kicker', 'Hasil Undian');
  const unit = el('h3', 'domino-result-unit');
  const prize = el('p', 'domino-result-prize');
  result.append(kicker, unit, prize);

  const cover = el('div', 'domino-plaque-cover');
  const mark = el('span', 'domino-plaque-mark');
  const coverTitle = el('p', 'domino-plaque-title', 'Undian Kendaraan Dinas UNJANI');
  const coverSub = el('p', 'domino-plaque-sub', 'Hasil undian');
  cover.append(mark, coverTitle, coverSub);
  plaque.append(result, cover);

  const row = el('div', 'domino-row');
  const tiles = TILE_ARCS.map((arc, index) => {
    const slot = el('div', 'domino-slot');
    slot.style.setProperty('--arc', `${arc}px`);
    slot.style.setProperty('--tilt', `${TILE_TILTS[index]}deg`);
    const tile = el('div', 'domino-tile');
    slot.append(tile);
    row.append(slot);
    return tile;
  });

  scene.append(plaque, row);
  wrapper.append(scene);
  root.replaceChildren(wrapper);

  function clearResult() {
    unit.textContent = '';
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-plaque-open');
    for (const tile of tiles) tile.classList.remove('is-fallen');
    clearResult();
  }

  async function anticipate({ durationMs = 2500 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-plaque-open');
    for (const tile of tiles) tile.classList.remove('is-fallen');
    clearResult();

    const startDelay = durationMs * 0.08;
    const step = durationMs * 0.078;
    const fallDuration = Math.max(260, durationMs * 0.22);
    const runs = tiles.map((tile, index) => {
      const keyframes =
        index === 0
          ? [
              { transform: 'rotate(-6deg)' },
              { transform: 'rotate(38deg)', offset: 0.3 },
              { transform: 'rotate(80deg)', offset: 0.72 },
              { transform: `rotate(${FALL_ANGLE}deg)` }
            ]
          : [
              { transform: 'rotate(0deg)' },
              { transform: 'rotate(38deg)', offset: 0.3 },
              { transform: 'rotate(80deg)', offset: 0.72 },
              { transform: `rotate(${FALL_ANGLE}deg)` }
            ];
      return animate(tile, keyframes, {
        duration: fallDuration,
        delay: startDelay + index * step,
        easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)'
      });
    });

    await Promise.all(runs);
    for (const tile of tiles) tile.classList.add('is-fallen');
  }

  async function reveal(winner, { durationMs = 1000 } = {}) {
    cancelAnimations(wrapper);
    unit.textContent = winner.unit;
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      wrapper.classList.add('is-plaque-open');
      return;
    }

    const runs = [
      animate(
        cover,
        [
          { transform: 'rotateX(0deg)' },
          { transform: 'rotateX(-116deg)', offset: 0.72 },
          { transform: 'rotateX(-108deg)' }
        ],
        {
          duration: durationMs * 0.82,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      ),
      animate(
        result,
        [
          { opacity: 0, transform: 'scale(0.96)' },
          { opacity: 1, transform: 'scale(1.016)', offset: 0.78 },
          { opacity: 1, transform: 'scale(1)' }
        ],
        {
          duration: durationMs * 0.6,
          delay: durationMs * 0.38,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      )
    ];
    await Promise.all(runs);
    wrapper.classList.add('is-plaque-open');
    cancelAnimations(wrapper);
  }

  reset();

  return {
    setState() {},
    anticipate,
    reveal,
    reset,
    refresh() {}
  };
}
