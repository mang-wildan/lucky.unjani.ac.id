import { el, animate, cancelAnimations } from './_shared.js';

const BACK_ANGLES = [-26, -18, -10, -4, 4, 10, 18, 26];

function transform(angle, lift = 0) {
  return `translate(-50%, -50%) translateY(${lift}px) rotate(${angle}deg)`;
}

export function createStage(root) {
  const wrapper = el('div', 'vm vm-amplop');
  const stack = el('div', 'env-stack');
  const backs = BACK_ANGLES.map((angle, index) => {
    const back = el('div', `env-back env-back--${index}`);
    back.style.setProperty('--angle', `${angle}deg`);
    return { node: back, angle, index };
  });

  const main = el('div', 'env-main');
  const letter = el('div', 'env-letter');
  const kicker = el('p', 'env-letter-kicker', 'Hasil Undian');
  const unit = el('h3', 'env-letter-unit');
  const prize = el('p', 'env-letter-prize');
  letter.append(kicker, unit, prize);

  const front = el('div', 'env-front');
  const flap = el('div', 'env-flap');
  const seal = el('div', 'env-seal');
  main.append(letter, front, flap, seal);

  stack.append(...backs.map((back) => back.node), main);
  wrapper.append(stack);
  root.replaceChildren(wrapper);

  function clearLetter() {
    unit.textContent = '';
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    main.classList.remove('is-open', 'is-rising');
    clearLetter();
  }

  async function anticipate({ durationMs = 2500 } = {}) {
    cancelAnimations(wrapper);
    main.classList.remove('is-open', 'is-rising');
    clearLetter();

    const runs = backs.map((back) => {
      const delay = back.index * 55;
      const duration = Math.max(400, durationMs - delay);
      const spread = back.angle >= 0 ? 1 : -1;
      const midAngle = back.angle + spread * 5;
      return animate(
        back.node,
        [
          { transform: transform(back.angle) },
          { transform: transform(midAngle, -11) },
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
          { transform: 'translate(-50%, -55%) rotate(1.2deg)' },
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

  async function reveal(winner, { durationMs = 1300 } = {}) {
    cancelAnimations(wrapper);
    unit.textContent = winner.unit;
    prize.textContent = winner.label;
    main.classList.add('is-rising');

    if (durationMs <= 0) {
      main.classList.add('is-open');
      main.classList.remove('is-rising');
      return;
    }

    const runs = [
      animate(
        flap,
        [
          { transform: 'rotateX(0deg)' },
          { transform: 'rotateX(-172deg)', offset: 0.8 },
          { transform: 'rotateX(-165deg)' }
        ],
        {
          duration: durationMs * 0.5,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      ),
      animate(
        seal,
        [
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.45)' }
        ],
        {
          duration: durationMs * 0.3,
          easing: 'ease-in'
        }
      ),
      animate(
        letter,
        [
          { opacity: 0, transform: 'translateY(8%)' },
          { opacity: 1, transform: 'translateY(-43%)', offset: 0.82 },
          { opacity: 1, transform: 'translateY(-38%)' }
        ],
        {
          duration: durationMs * 0.76,
          delay: durationMs * 0.12,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      )
    ];

    await Promise.all(runs);
    main.classList.add('is-open');
    main.classList.remove('is-rising');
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
