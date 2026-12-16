import {
  el,
  animate,
  cancelAnimations,
  setMaskedWords,
  rosetteBadge,
  ensureChoreographyStyles
} from './_shared.js';

const BACK_ANGLES = [-33, -25, -17, -8, 8, 17, 25, 33];
const SPARK_COUNT = 14;

const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  soft: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
};

function backBase(angle) {
  const y = Math.abs(angle) * 0.42;
  const scale = 1 - Math.abs(angle) * 0.0015;
  return `translate(-50%, -50%) translateY(${y}%) rotate(${angle}deg) scale(${scale})`;
}

function sealGlyph() {
  const img = document.createElement('img');
  img.src = '/img/motifs/seal-rosette.svg';
  img.alt = '';
  img.width = 96;
  img.height = 96;
  img.className = 'env-seal-glyph';
  return img;
}

export function createStage(root) {
  if (!ensureChoreographyStyles()) {
    return { setState() {}, anticipate: async () => {}, reveal: async () => {}, reset() {}, refresh() {} };
  }
  const wrapper = el('div', 'vm vm-amplop');
  const stack = el('div', 'env-stack');
  const backs = BACK_ANGLES.map((angle, index) => {
    const back = el('div', `env-back env-back--${index}`);
    back.style.transform = backBase(angle);
    return { node: back, angle, index };
  });

  const main = el('div', 'env-main');
  const inner = el('div', 'env-inner');

  const letter = el('div', 'env-letter');
  const crest = rosetteBadge('env-letter-crest');
  const kicker = el('p', 'env-letter-kicker', 'Hasil Undian');
  const unit = el('h3', 'env-letter-unit');
  const prize = el('p', 'env-letter-prize');
  const sheen = el('span', 'env-letter-sheen');
  letter.append(crest, kicker, unit, prize, sheen);

  const front = el('div', 'env-front');
  const flap = el('div', 'env-flap');

  const seal = el('div', 'env-seal');
  const sealLeft = el('span', 'env-seal-half env-seal-half--left');
  const sealRight = el('span', 'env-seal-half env-seal-half--right');
  const glyph = sealGlyph();
  seal.append(sealLeft, sealRight, glyph);

  const sealAura = el('span', 'env-seal-aura');
  const burstRing = el('span', 'env-burst-ring');
  const burstRingLate = el('span', 'env-burst-ring env-burst-ring--late');
  const scan = el('span', 'env-scan');

  main.append(inner, letter, front, flap, sealAura, seal, burstRing, burstRingLate);

  const sparkField = el('div', 'env-sparks');
  const sparks = Array.from({ length: SPARK_COUNT }, (_, index) => {
    const spark = el(
      'span',
      `env-spark${index % 3 === 0 ? ' env-spark--diamond' : ''}`
    );
    spark.style.left = `${50 + ((index % 5) - 2) * 3.2}%`;
    spark.style.top = `${33 + (index % 3) * 2.4}%`;
    sparkField.append(spark);
    const spread = (index / (SPARK_COUNT - 1)) * 2 - 1;
    const lift = 0.2 + (index % 4) * 0.055;
    return {
      node: spark,
      nx: spread * (0.3 + (index % 3) * 0.045),
      ny: -(lift + Math.abs(spread) * 0.08)
    };
  });

  stack.append(...backs.map((back) => back.node), main, scan, sparkField);
  wrapper.append(stack);
  root.replaceChildren(wrapper);

  function clearLetter() {
    unit.replaceChildren();
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-open', 'is-chosen', 'is-anticipating');
    main.classList.remove('is-open', 'is-rising');
    clearLetter();
  }

  async function anticipate({ durationMs = 2900 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-open', 'is-chosen');
    main.classList.remove('is-open', 'is-rising');
    wrapper.classList.add('is-anticipating');
    clearLetter();

    const total = Math.max(1200, Number(durationMs) || 2900);
    const runs = [];

    for (const back of backs) {
      const base = backBase(back.angle);
      const y = Math.abs(back.angle) * 0.42;
      const scale = 1 - Math.abs(back.angle) * 0.0015;
      const direction = back.angle < 0 ? -1 : 1;
      const delay = Math.abs(back.index - 3.5) * 0.011 * total;
      const duration = Math.max(620, total - delay);
      runs.push(
        animate(
          back.node,
          [
            { transform: base, offset: 0, easing: EASE.inOut },
            {
              transform: `translate(-50%, -50%) translateY(${3 + (back.index % 2) * 1.4}%) rotate(${back.angle * 0.2}deg) scale(0.975)`,
              offset: 0.17,
              easing: EASE.inOut
            },
            {
              transform: `translate(-50%, -50%) translateY(${y * 0.82 - 5}%) rotate(${back.angle * 1.19}deg) rotateY(${direction * 13}deg) scale(${scale * 1.025})`,
              offset: 0.49,
              easing: EASE.soft
            },
            {
              transform: `translate(-50%, -50%) translateY(${y * 0.34 - 1.5}%) rotate(${back.angle * 0.55 - direction * 5}deg) rotateY(${direction * -9}deg) scale(${scale})`,
              offset: 0.72,
              easing: EASE.inOut
            },
            { transform: base, offset: 1 }
          ],
          { duration, delay }
        )
      );
    }

    runs.push(
      animate(
        main,
        [
          { transform: 'translate(-50%, -50%)', offset: 0, easing: EASE.inOut },
          {
            transform: 'translate(-50%, -50%) translateY(4.5%) rotate(-1.2deg) scale(0.972)',
            offset: 0.17,
            easing: EASE.out
          },
          {
            transform: 'translate(-50%, -50%) translateY(-6.5%) rotate(1.6deg) rotateY(-7deg) scale(1.045)',
            offset: 0.47,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-2.5%) rotate(-0.9deg) rotateY(5deg) scale(1.015)',
            offset: 0.69,
            easing: EASE.out
          },
          { transform: 'translate(-50%, -50%)', offset: 0.86, easing: EASE.inOut },
          { transform: 'translate(-50%, -50%)', offset: 1 }
        ],
        { duration: total }
      )
    );

    runs.push(
      animate(
        seal,
        [
          { transform: 'translate(-50%, -50%) rotate(0deg) scale(1)', offset: 0, easing: EASE.inOut },
          {
            transform: 'translate(-50%, -50%) rotate(-9deg) scale(1.12)',
            offset: 0.52,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) rotate(7deg) scale(1.07)',
            offset: 0.72,
            easing: EASE.inOut
          },
          { transform: 'translate(-50%, -50%) rotate(0deg) scale(1)', offset: 0.9 }
        ],
        { duration: total * 0.86, delay: total * 0.12 }
      )
    );

    runs.push(
      animate(
        sealAura,
        [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.65)' },
          { opacity: 0.8, transform: 'translate(-50%, -50%) scale(1.12)', offset: 0.62 },
          { opacity: 0.5, transform: 'translate(-50%, -50%) scale(1.04)' }
        ],
        { duration: total * 0.42, delay: total * 0.42, easing: EASE.out }
      )
    );

    runs.push(
      animate(
        scan,
        [
          { opacity: 0, transform: 'translateX(-88%) skewX(-14deg)' },
          { opacity: 0.72, transform: 'translateX(32%) skewX(-14deg)', offset: 0.42 },
          { opacity: 0, transform: 'translateX(168%) skewX(-14deg)' }
        ],
        { duration: total * 0.42, delay: total * 0.2, easing: EASE.inOut }
      )
    );

    await Promise.all(runs);
    wrapper.classList.remove('is-anticipating');
    wrapper.classList.add('is-chosen');
  }

  async function reveal(winner, { durationMs = 1600 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-anticipating');
    const words = setMaskedWords(unit, winner.unit);
    prize.textContent = winner.label;
    main.classList.add('is-rising');

    if (durationMs <= 0) {
      main.classList.add('is-open');
      main.classList.remove('is-rising');
      wrapper.classList.add('is-open');
      wrapper.classList.remove('is-chosen');
      cancelAnimations(wrapper);
      return;
    }

    const total = Math.max(900, Number(durationMs) || 1600);
    const size = Math.max(320, wrapper.clientWidth || 760);
    const runs = [];

    runs.push(
      animate(
        main,
        [
          { transform: 'translate(-50%, -50%)', offset: 0, easing: EASE.out },
          {
            transform: 'translate(-50%, -50%) translateY(-6.5%) rotate(-2.6deg) scale(1.065)',
            offset: 0.34,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) rotate(-1.2deg) scale(1.02)',
            offset: 1
          }
        ],
        { duration: total * 0.62 }
      )
    );

    runs.push(
      animate(
        flap,
        [
          { transform: 'rotateX(0deg)', offset: 0, easing: EASE.soft },
          { transform: 'rotateX(-177deg)', offset: 0.74, easing: EASE.inOut },
          { transform: 'rotateX(-165deg)', offset: 1 }
        ],
        { duration: total * 0.56, delay: total * 0.06 }
      )
    );

    runs.push(
      animate(
        glyph,
        [
          { opacity: 1, transform: 'scale(1) rotate(0deg)' },
          { opacity: 0, transform: 'scale(1.7) rotate(38deg)' }
        ],
        { duration: total * 0.26, delay: total * 0.02, easing: EASE.out }
      )
    );

    for (const [node, direction] of [
      [sealLeft, -1],
      [sealRight, 1]
    ]) {
      runs.push(
        animate(
          node,
          [
            { opacity: 1, transform: 'translate(0, 0) rotate(0deg) scale(1)', offset: 0 },
            {
              opacity: 1,
              transform: `translate(${direction * 34}%, ${-30}%) rotate(${direction * 22}deg) scale(1.03)`,
              offset: 0.32,
              easing: EASE.out
            },
            {
              opacity: 0,
              transform: `translate(${direction * 160}%, 62%) rotate(${direction * 74}deg) scale(0.82)`,
              offset: 1
            }
          ],
          { duration: total * 0.58, delay: total * 0.02, easing: EASE.inOut }
        )
      );
    }

    runs.push(
      animate(
        sealAura,
        [
          { opacity: 0.5, transform: 'translate(-50%, -50%) scale(1.04)' },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.35)', offset: 0.34 },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(1.9)' }
        ],
        { duration: total * 0.52, delay: total * 0.02, easing: EASE.out }
      )
    );

    for (const [node, delay, spread] of [
      [burstRing, 0.02, 2.7],
      [burstRingLate, 0.16, 2.1]
    ]) {
      runs.push(
        animate(
          node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
            { opacity: 0.85, transform: 'translate(-50%, -50%) scale(0.95)', offset: 0.26 },
            { opacity: 0, transform: `translate(-50%, -50%) scale(${spread})` }
          ],
          { duration: total * 0.52, delay: total * delay, easing: EASE.out }
        )
      );
    }

    runs.push(
      animate(
        letter,
        [
          {
            opacity: 0,
            transform: 'translateY(13%) rotateX(64deg) scaleY(0.78)',
            offset: 0,
            easing: EASE.out
          },
          {
            opacity: 1,
            transform: 'translateY(-47%) rotateX(-9deg) scaleY(1.035)',
            offset: 0.66,
            easing: EASE.spring
          },
          { opacity: 1, transform: 'translateY(-42%) rotateX(0deg) scaleY(1)', offset: 1 }
        ],
        { duration: total * 0.72, delay: total * 0.13 }
      )
    );

    runs.push(
      animate(
        crest,
        [
          { opacity: 0, transform: 'translateY(10px) scale(0.45) rotate(-35deg)' },
          { opacity: 1, transform: 'translateY(0) scale(1.1) rotate(4deg)', offset: 0.72 },
          { opacity: 1, transform: 'translateY(0) scale(1) rotate(0deg)' }
        ],
        { duration: total * 0.34, delay: total * 0.43, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        kicker,
        [
          { opacity: 0, transform: 'translateY(9px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: total * 0.3, delay: total * 0.46, easing: EASE.out }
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
            delay: total * 0.48 + index * wordStep
          }
        )
      );
    });

    runs.push(
      animate(
        prize,
        [
          { opacity: 0, transform: 'translateY(10px) scale(0.86)' },
          { opacity: 1, transform: 'translateY(-2px) scale(1.06)', offset: 0.72 },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ],
        { duration: total * 0.3, delay: total * 0.8, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        sheen,
        [
          { opacity: 0, transform: 'translateX(-150%) skewX(-18deg)' },
          { opacity: 0.9, transform: 'translateX(-10%) skewX(-18deg)', offset: 0.42 },
          { opacity: 0, transform: 'translateX(210%) skewX(-18deg)' }
        ],
        { duration: total * 0.52, delay: total * 0.44, easing: EASE.inOut }
      )
    );

    sparks.forEach((spark, index) => {
      const dx = spark.nx * size;
      const dy = spark.ny * size;
      runs.push(
        animate(
          spark.node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) translate(0px, 0px) scale(0.35) rotate(0deg)' },
            {
              opacity: 1,
              transform: `translate(-50%, -50%) translate(${dx * 0.55}px, ${dy * 0.55}px) scale(1) rotate(${70 + index * 18}deg)`,
              offset: 0.38
            },
            {
              opacity: 0,
              transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.45) rotate(${150 + index * 18}deg)`
            }
          ],
          {
            duration: total * (0.56 + (index % 3) * 0.08),
            delay: total * (0.14 + (index % 5) * 0.025),
            easing: EASE.out
          }
        )
      );
    });

    await Promise.all(runs);
    main.classList.add('is-open');
    main.classList.remove('is-rising');
    wrapper.classList.add('is-open');
    wrapper.classList.remove('is-chosen');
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
