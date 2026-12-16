import {
  el,
  animate,
  cancelAnimations,
  setMaskedWords,
  rosetteBadge,
  ensureChoreographyStyles
} from './_shared.js';

const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  soft: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
};

const WORDS = [
  { text: 'UNDIAN', className: 'type-word--undian' },
  { text: 'FAKULTAS', className: 'type-word--fakultas' },
  { text: 'MOBIL', className: 'type-word--mobil' }
];

const WORD_PLANS = [
  { dir: -1, amp: 0.105, lift: -0.05, rot: -13, scale: 1.06, delay: 0 },
  { dir: 1, amp: 0.14, lift: 0.045, rot: 10, scale: 0.94, delay: 0.03 },
  { dir: 1, amp: 0.085, lift: 0.072, rot: -9, scale: 1.13, delay: 0.055 }
];

function buildRing() {
  const ring = el('div', 'type-ring');
  ring.innerHTML = `
    <svg viewBox="0 0 400 400" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <path id="typeRingPath" d="M200,200 m-148,0 a148,148 0 1,1 296,0 a148,148 0 1,1 -296,0"/>
      </defs>
      <circle cx="200" cy="200" r="187" stroke="rgba(138,101,0,0.2)" stroke-width="1"/>
      <circle cx="200" cy="200" r="119" stroke="rgba(18,115,66,0.1)" stroke-width="1" stroke-dasharray="2 8"/>
      <text class="type-ring-text">
        <textPath href="#typeRingPath" startOffset="0%">UNDIAN FAKULTAS UNJANI • MOBIL • UNDIAN FAKULTAS UNJANI • MOBIL • UNDIAN FAKULTAS UNJANI • MOBIL •</textPath>
      </text>
    </svg>`;
  return ring;
}

export function createStage(root) {
  if (!ensureChoreographyStyles()) {
    return { setState() {}, anticipate: async () => {}, reveal: async () => {}, reset() {}, refresh() {} };
  }
  const wrapper = el('div', 'vm vm-type');
  const ring = buildRing();

  const stack = el('div', 'type-stack');
  const wordNodes = WORDS.map((word, wordIndex) => {
    const node = el('div', `type-word ${word.className}`);
    const letters = [...word.text].map((character, letterIndex) => {
      const letter = el('span', 'type-letter', character);
      letter.style.setProperty('--letter-index', String(letterIndex));
      node.append(letter);
      return letter;
    });
    stack.append(node);
    return { node, letters, plan: WORD_PLANS[wordIndex], wordIndex };
  });

  const result = el('div', 'type-result');
  const head = el('div', 'type-result-head');
  const crest = rosetteBadge('type-crest');
  const kicker = el('p', 'type-kicker', 'Hasil Undian');
  head.append(crest, kicker);
  const faculty = el('h3', 'type-faculty');
  const rule = el('span', 'type-result-rule');
  const prize = el('p', 'type-prize');
  result.append(head, faculty, rule, prize);

  const ticker = el(
    'div',
    'type-ticker',
    'UNDIAN  •  FAKULTAS  •  MOBIL  •  UNDIAN  •  FAKULTAS  •  MOBIL  •  UNDIAN  •  FAKULTAS  •  MOBIL'
  );
  ticker.setAttribute('aria-hidden', 'true');

  wrapper.append(ring, stack, result, ticker);
  root.replaceChildren(wrapper);

  function clearResult() {
    faculty.replaceChildren();
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-revealed', 'is-anticipating');
    clearResult();
  }

  async function anticipate({ durationMs = 2600 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-revealed');
    clearResult();

    const total = Math.max(1400, Number(durationMs) || 2600);
    const size = Math.max(320, wrapper.clientWidth || 760);
    const runs = [];

    for (const word of wordNodes) {
      const { plan, wordIndex } = word;
      const letterStep = Math.min(0.016, 0.1 / Math.max(1, word.letters.length - 1));
      word.letters.forEach((letter, letterIndex) => {
        const delay = plan.delay * total + letterIndex * letterStep * total;
        const duration = Math.max(650, total - delay);
        const wave = letterIndex - (word.letters.length - 1) / 2;
        const x = plan.dir * (plan.amp * size + letterIndex * 9 * (size / 760));
        const y = plan.lift * size + wave * 7 * (size / 760);
        const rot = plan.rot + letterIndex * 2.2 + wordIndex * 1.5;
        runs.push(
          animate(
            letter,
            [
              { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)', offset: 0, easing: EASE.inOut },
              {
                transform: `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg) scale(${plan.scale})`,
                offset: 0.3,
                easing: EASE.soft
              },
              {
                transform: `translate3d(${-plan.dir * (0.055 * size + letterIndex * 4 * (size / 760))}px, ${-plan.lift * size * 0.55}px, 0) rotate(${-plan.rot * 0.72}deg) scale(${1 + (plan.scale - 1) * 0.32})`,
                offset: 0.6,
                easing: EASE.inOut
              },
              {
                transform: `translate3d(${plan.dir * 11 * (size / 760)}px, ${plan.lift * size * 0.12}px, 0) rotate(${plan.rot * 0.12}deg) scale(1.015)`,
                offset: 0.84,
                easing: EASE.inOut
              },
              { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)', offset: 1 }
            ],
            { duration, delay }
          )
        );
      });
    }

    runs.push(
      animate(
        ring,
        [
          { transform: 'rotate(0deg) scale(0.96)', offset: 0, easing: EASE.inOut },
          { transform: 'rotate(-42deg) scale(1.04)', offset: 0.32, easing: EASE.inOut },
          { transform: 'rotate(118deg) scale(1.07)', offset: 0.68, easing: EASE.inOut },
          { transform: 'rotate(360deg) scale(1)', offset: 1 }
        ],
        { duration: total }
      )
    );

    runs.push(
      animate(
        ticker,
        [
          { opacity: 0, transform: 'translateX(-115%) rotate(-2deg)' },
          { opacity: 0.95, transform: 'translateX(-10%) rotate(-2deg)', offset: 0.28 },
          { opacity: 0.95, transform: 'translateX(58%) rotate(-2deg)', offset: 0.66 },
          { opacity: 0, transform: 'translateX(132%) rotate(-2deg)' }
        ],
        { duration: total * 0.64, delay: total * 0.2, easing: EASE.inOut }
      )
    );

    await Promise.all(runs);
  }

  async function reveal(winner, { durationMs = 1500 } = {}) {
    cancelAnimations(wrapper);
    const words = setMaskedWords(faculty, winner.unit);
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      wrapper.classList.add('is-revealed');
      cancelAnimations(wrapper);
      return;
    }

    const total = Math.max(1000, Number(durationMs) || 1500);
    const runs = [];

    for (const [index, word] of wordNodes.entries()) {
      const exit =
        index === 0
          ? 'translate3d(-26%, -42%, 0) rotate(-10deg) scale(0.9)'
          : index === 1
            ? 'translate3d(30%, 34%, 0) rotate(8deg) scale(0.93)'
            : 'translate3d(8%, -48%, 0) rotate(4deg) scale(1.14)';
      runs.push(
        animate(
          word.node,
          [
            { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)', offset: 0, easing: EASE.inOut },
            { opacity: 0, transform: exit, offset: 1 }
          ],
          {
            duration: total * (0.34 + index * 0.025),
            delay: total * (index * 0.018),
            easing: EASE.inOut
          }
        )
      );
    }

    runs.push(
      animate(
        ring,
        [
          { transform: 'rotate(0deg) scale(1)', offset: 0, easing: EASE.inOut },
          { transform: 'rotate(-70deg) scale(1.08)', offset: 0.42, easing: EASE.out },
          { transform: 'rotate(-360deg) scale(1)', offset: 1 }
        ],
        { duration: total * 0.9 }
      )
    );

    runs.push(
      animate(
        ticker,
        [
          { opacity: 0, transform: 'translateX(118%) rotate(-2deg)' },
          { opacity: 0.72, transform: 'translateX(-6%) rotate(-2deg)', offset: 0.38 },
          { opacity: 0, transform: 'translateX(-125%) rotate(-2deg)' }
        ],
        { duration: total * 0.52, easing: EASE.inOut }
      )
    );

    runs.push(
      animate(
        result,
        [
          { opacity: 0, transform: 'translateY(18px) scale(0.985)' },
          { opacity: 1, transform: 'translateY(0) scale(1)', offset: 0.72 },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ],
        { duration: total * 0.34, delay: total * 0.18, easing: EASE.out }
      )
    );

    runs.push(
      animate(
        crest,
        [
          { opacity: 0, transform: 'translateY(8px) scale(0.45) rotate(-35deg)' },
          { opacity: 1, transform: 'translateY(0) scale(1.1) rotate(4deg)', offset: 0.72 },
          { opacity: 1, transform: 'translateY(0) scale(1) rotate(0deg)' }
        ],
        { duration: total * 0.32, delay: total * 0.28, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        kicker,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: total * 0.3, delay: total * 0.34, easing: EASE.out }
      )
    );

    const wordStep =
      words.length > 1 ? Math.min(total * 0.045, (total * 0.24) / (words.length - 1)) : 0;
    words.forEach((word, index) => {
      runs.push(
        animate(
          word,
          [
            { transform: 'translateY(118%) rotate(2deg)', offset: 0, easing: EASE.soft },
            { transform: 'translateY(-8%) rotate(-1deg)', offset: 0.78, easing: EASE.inOut },
            { transform: 'translateY(0) rotate(0deg)', offset: 1 }
          ],
          {
            duration: total * 0.36,
            delay: total * 0.34 + index * wordStep
          }
        )
      );
    });

    runs.push(
      animate(
        rule,
        [
          { opacity: 0, transform: 'scaleX(0.1)' },
          { opacity: 1, transform: 'scaleX(1.04)', offset: 0.76 },
          { opacity: 1, transform: 'scaleX(1)' }
        ],
        { duration: total * 0.34, delay: total * 0.66, easing: EASE.out }
      )
    );

    runs.push(
      animate(
        prize,
        [
          { opacity: 0, transform: 'translateY(12px) scale(0.86)' },
          { opacity: 1, transform: 'translateY(-2px) scale(1.06)', offset: 0.72 },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ],
        { duration: total * 0.32, delay: total * 0.78, easing: EASE.spring }
      )
    );

    await Promise.all(runs);
    wrapper.classList.add('is-revealed');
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
