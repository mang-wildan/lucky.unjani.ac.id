import { el, animate, cancelAnimations } from './_shared.js';

export function createStage(root) {
  const wrapper = el('div', 'vm vm-tirai');
  const theater = el('div', 'tirai-stage');
  const backdrop = el('div', 'tirai-backdrop');
  const floor = el('div', 'tirai-floor');

  const result = el('div', 'tirai-result');
  const kicker = el('p', 'tirai-kicker', 'Hasil Undian');
  const unit = el('h3', 'tirai-unit');
  const prize = el('p', 'tirai-prize');
  result.append(kicker, unit, prize);

  const left = el('div', 'tirai-curtain tirai-curtain--left');
  const leftTassel = el('span', 'tirai-tassel');
  left.append(leftTassel);
  const right = el('div', 'tirai-curtain tirai-curtain--right');
  const rightTassel = el('span', 'tirai-tassel');
  right.append(rightTassel);

  const valance = el('div', 'tirai-valance');
  const seam = el('div', 'tirai-seam');
  theater.append(backdrop, floor, result, left, right, seam, valance);
  wrapper.append(theater);
  root.replaceChildren(wrapper);

  function clearResult() {
    unit.textContent = '';
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-open');
    clearResult();
  }

  async function anticipate({ durationMs = 2400 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-open');
    clearResult();

    const sway = [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-3%)' },
      { transform: 'translateX(0)' },
      { transform: 'translateX(-1.2%)' },
      { transform: 'translateX(0)' }
    ];
    const runs = [
      animate(left, sway, {
        duration: durationMs,
        easing: 'cubic-bezier(0.45, 0, 0.55, 1)'
      }),
      animate(
        right,
        sway.map((frame) => ({
          transform: frame.transform.replace('-', '')
        })),
        {
          duration: durationMs,
          easing: 'cubic-bezier(0.45, 0, 0.55, 1)'
        }
      ),
      animate(
        seam,
        [
          { opacity: 0 },
          { opacity: 0.7 },
          { opacity: 0.1 },
          { opacity: 0.5 },
          { opacity: 0 }
        ],
        {
          duration: durationMs,
          easing: 'ease-in-out'
        }
      )
    ];
    await Promise.all(runs);
  }

  async function reveal(winner, { durationMs = 1400 } = {}) {
    cancelAnimations(wrapper);
    unit.textContent = winner.unit;
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      wrapper.classList.add('is-open');
      return;
    }

    const runs = [
      animate(
        left,
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-103%)', offset: 0.88 },
          { transform: 'translateX(-101%)' }
        ],
        {
          duration: durationMs * 0.86,
          easing: 'cubic-bezier(0.65, 0, 0.2, 1)'
        }
      ),
      animate(
        right,
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(103%)', offset: 0.88 },
          { transform: 'translateX(101%)' }
        ],
        {
          duration: durationMs * 0.86,
          easing: 'cubic-bezier(0.65, 0, 0.2, 1)'
        }
      ),
      animate(seam, [{ opacity: 0.6 }, { opacity: 0 }], {
        duration: durationMs * 0.3,
        easing: 'ease-out'
      }),
      animate(
        result,
        [
          { opacity: 0, transform: 'scale(0.94)' },
          { opacity: 1, transform: 'scale(1.022)', offset: 0.76 },
          { opacity: 1, transform: 'scale(1)' }
        ],
        {
          duration: durationMs * 0.62,
          delay: durationMs * 0.34,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      )
    ];
    await Promise.all(runs);
    wrapper.classList.add('is-open');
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
