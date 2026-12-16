import { el, animate, cancelAnimations } from './_shared.js';

const BACK_ANGLES = [-28, -21, -14, -7, 7, 14, 21, 28];

function transform(angle, lift = 0) {
  return `translate(-50%, -50%) translateY(${lift}px) rotate(${angle}deg)`;
}

export function createStage(root) {
  const wrapper = el('div', 'vm vm-kartu');
  const fan = el('div', 'kartu-fan');
  const backs = BACK_ANGLES.map((angle, index) => {
    const back = el('div', `kartu-back kartu-back--${index}`);
    back.style.setProperty('--angle', `${angle}deg`);
    return { node: back, angle, index };
  });

  const main = el('div', 'kartu-main');
  const flipper = el('div', 'kartu-flipper');
  const backFace = el('div', 'kartu-face kartu-face--back');
  const frontFace = el('div', 'kartu-face kartu-face--front');
  const kicker = el('p', 'kartu-kicker', 'Hasil Undian');
  const unit = el('h3', 'kartu-unit');
  const prize = el('p', 'kartu-prize');
  frontFace.append(kicker, unit, prize);
  flipper.append(backFace, frontFace);
  main.append(flipper);

  fan.append(...backs.map((back) => back.node), main);
  wrapper.append(fan);
  root.replaceChildren(wrapper);

  function clearFace() {
    unit.textContent = '';
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    main.classList.remove('is-flipped');
    clearFace();
  }

  async function anticipate({ durationMs = 2200 } = {}) {
    cancelAnimations(wrapper);
    main.classList.remove('is-flipped');
    clearFace();

    const runs = backs.map((back) => {
      const delay = back.index * 45;
      const duration = Math.max(380, durationMs - delay);
      const spread = back.angle >= 0 ? 1 : -1;
      return animate(
        back.node,
        [
          { transform: transform(back.angle) },
          { transform: transform(back.angle + spread * 7.5, -8) },
          { transform: transform(back.angle) }
        ],
        {
          duration,
          delay,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      );
    });

    runs.push(
      animate(
        main,
        [
          { transform: 'translate(-50%, -50%)' },
          { transform: 'translate(-50%, -55%) rotate(1.3deg)' },
          { transform: 'translate(-50%, -50%)' }
        ],
        {
          duration: durationMs,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      )
    );
    await Promise.all(runs);
  }

  async function reveal(winner, { durationMs = 1000 } = {}) {
    cancelAnimations(wrapper);
    unit.textContent = winner.unit;
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      main.classList.add('is-flipped');
      return;
    }

    await animate(
      flipper,
      [
        { transform: 'translateY(0) rotateY(0deg)' },
        {
          transform: 'translateY(-36px) rotateY(192deg) scale(1.025)',
          offset: 0.68
        },
        { transform: 'translateY(-28px) rotateY(180deg)' }
      ],
      {
        duration: durationMs,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
      }
    );
    main.classList.add('is-flipped');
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
