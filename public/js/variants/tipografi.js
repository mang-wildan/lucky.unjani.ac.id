import { el, animate, cancelAnimations } from './_shared.js';

export function createStage(root) {
  const wrapper = el('div', 'vm vm-type');
  const stack = el('div', 'type-stack');
  const lines = ['MOBIL', 'MOBIL', 'MOBIL'].map((text, index) => {
    const variantClass =
      index === 0 ? 'type-line--outline' : index === 1 ? 'type-line--fill' : 'type-line--gold';
    return el('div', `type-line ${variantClass}`, text);
  });
  stack.append(...lines);

  const result = el('div', 'type-result');
  const kicker = el('p', 'type-kicker', 'Hasil Undian');
  const faculty = el('h3', 'type-faculty');
  const prize = el('p', 'type-prize');
  result.append(kicker, faculty, prize);
  wrapper.append(stack, result);
  root.replaceChildren(wrapper);

  function reset() {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-revealed');
    faculty.textContent = '';
    prize.textContent = '';
  }

  async function anticipate({ durationMs = 2200 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-revealed');
    faculty.textContent = '';
    prize.textContent = '';

    const runs = lines.map((line, index) => {
      const direction = index === 1 ? 1 : -1;
      const amplitude = 48 + index * 9;
      return animate(
        line,
        [
          { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
          {
            transform: `translate3d(${direction * amplitude}px, ${index === 2 ? 9 : -6}px, 0) rotate(${direction * 0.7}deg)`,
            offset: 0.42
          },
          {
            transform: `translate3d(${direction * -amplitude * 0.38}px, 0, 0) rotate(0deg)`,
            offset: 0.76
          },
          { transform: 'translate3d(0, 0, 0) rotate(0deg)' }
        ],
        {
          duration: durationMs,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      );
    });
    await Promise.all(runs);
  }

  async function reveal(winner, { durationMs = 900 } = {}) {
    faculty.textContent = winner.unit;
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      wrapper.classList.add('is-revealed');
      return;
    }

    const runs = [
      animate(
        stack,
        [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-22px)' }
        ],
        {
          duration: Math.max(240, durationMs * 0.45),
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)'
        }
      ),
      animate(
        result,
        [
          { opacity: 0, transform: 'translateY(26px)' },
          { opacity: 1, transform: 'translateY(-4px) scale(1.01)', offset: 0.74 },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ],
        {
          duration: Math.max(320, durationMs * 0.82),
          delay: Math.max(80, durationMs * 0.16),
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      )
    ];
    await Promise.all(runs);
    wrapper.classList.add('is-revealed');
  }

  return {
    setState() {},
    anticipate,
    reveal,
    reset,
    refresh() {}
  };
}
