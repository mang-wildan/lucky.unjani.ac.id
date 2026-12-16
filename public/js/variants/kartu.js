import {
  el,
  animate,
  cancelAnimations,
  setMaskedWords,
  rosetteBadge,
  ensureChoreographyStyles
} from './_shared.js';

const BACK_ANGLES = [-31, -23, -15, -8, 8, 15, 23, 31];
const SPARK_COUNT = 14;

const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  soft: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
};

function backBase(angle) {
  const y = Math.abs(angle) * 0.38;
  const scale = 1 - Math.abs(angle) * 0.0017;
  return `translate(-50%, -50%) translateY(${y}%) rotate(${angle}deg) scale(${scale})`;
}

function backArt() {
  const img = document.createElement('img');
  img.src = '/img/motifs/kartu-back.svg';
  img.alt = '';
  img.width = 320;
  img.height = 470;
  img.className = 'kartu-back-art';
  img.setAttribute('aria-hidden', 'true');
  return img;
}

export function createStage(root) {
  if (!ensureChoreographyStyles()) {
    return { setState() {}, anticipate: async () => {}, reveal: async () => {}, reset() {}, refresh() {} };
  }
  const wrapper = el('div', 'vm vm-kartu');
  const fan = el('div', 'kartu-fan');
  const aura = el('div', 'kartu-aura');

  const backs = BACK_ANGLES.map((angle, index) => {
    const back = el('div', `kartu-back kartu-back--${index}`);
    back.style.transform = backBase(angle);
    back.append(backArt());
    return { node: back, angle, index };
  });

  const main = el('div', 'kartu-main');
  const flipper = el('div', 'kartu-flipper');

  const backFace = el('div', 'kartu-face kartu-face--back');
  const backSheen = el('span', 'kartu-sheen');
  backFace.append(backArt(), backSheen);

  const frontFace = el('div', 'kartu-face kartu-face--front');
  const crest = rosetteBadge('kartu-crest');
  const kicker = el('p', 'kartu-kicker', 'Hasil Undian');
  const unit = el('h3', 'kartu-unit');
  const rule = el('span', 'kartu-rule');
  const prize = el('p', 'kartu-prize');
  const foot = el('div', 'kartu-foot');
  foot.append(el('span', 'kartu-foot-line'), el('span', 'kartu-foot-text', 'UNDIAN FAKULTAS UNJANI'));
  const frontSheen = el('span', 'kartu-sheen kartu-sheen--front');
  frontFace.append(crest, kicker, unit, rule, prize, foot, frontSheen);

  flipper.append(backFace, frontFace);
  main.append(flipper);

  const ringOne = el('span', 'kartu-ring');
  const ringTwo = el('span', 'kartu-ring kartu-ring--late');

  const sparkField = el('div', 'kartu-sparks');
  const sparks = Array.from({ length: SPARK_COUNT }, (_, index) => {
    const spark = el(
      'span',
      `kartu-spark${index % 3 === 0 ? ' kartu-spark--diamond' : ''}`
    );
    spark.style.left = `${50 + ((index % 5) - 2) * 3.4}%`;
    spark.style.top = `${42 + (index % 3) * 2.8}%`;
    sparkField.append(spark);
    const angle = (-168 + (index / (SPARK_COUNT - 1)) * 156) * (Math.PI / 180);
    const distance = 0.18 + (index % 4) * 0.045;
    return {
      node: spark,
      nx: Math.cos(angle) * distance,
      ny: Math.sin(angle) * distance
    };
  });

  fan.append(aura, ...backs.map((back) => back.node), main, ringOne, ringTwo, sparkField);
  wrapper.append(fan);
  root.replaceChildren(wrapper);

  function clearFace() {
    unit.replaceChildren();
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-revealed', 'is-chosen');
    main.classList.remove('is-flipped');
    clearFace();
  }

  async function anticipate({ durationMs = 2700 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-revealed', 'is-chosen');
    main.classList.remove('is-flipped');
    clearFace();

    const total = Math.max(1400, Number(durationMs) || 2700);
    const runs = [];

    for (const back of backs) {
      const base = backBase(back.angle);
      const y = Math.abs(back.angle) * 0.38;
      const scale = 1 - Math.abs(back.angle) * 0.0017;
      const direction = back.index < 4 ? -1 : 1;
      const packetOrder = back.index % 4;
      const delay = (back.index < 4 ? 0 : 0.018) * total + packetOrder * 0.015 * total;
      const duration = Math.max(700, total - delay);
      runs.push(
        animate(
          back.node,
          [
            { transform: base, offset: 0, easing: EASE.inOut },
            {
              transform: `translate(-50%, -50%) translateY(${(back.index - 3.5) * 0.85}%) rotate(${(back.index - 3.5) * 0.4}deg) scale(1.025)`,
              offset: 0.16,
              easing: EASE.inOut
            },
            {
              transform: `translate(${-50 + direction * 34}%, ${-43 + (packetOrder - 1.5) * 2}%) rotate(${direction * 10 + packetOrder * 1.2}deg) rotateY(${direction * 14}deg) scale(0.985)`,
              offset: 0.36,
              easing: EASE.soft
            },
            {
              transform: `translate(${-50 - direction * 12}%, ${-46 + (back.index % 2 ? 2.6 : -2.6)}%) rotate(${-direction * 5 + packetOrder * 1.4}deg) rotateY(${-direction * 8}deg) scale(1.008)`,
              offset: 0.6,
              easing: EASE.inOut
            },
            {
              transform: `translate(-50%, -50%) translateY(${y * 1.06}%) rotate(${back.angle * 1.1}deg) rotateY(${direction * 4}deg) scale(${scale * 1.02})`,
              offset: 0.82,
              easing: EASE.soft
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
            transform: 'translate(-50%, -50%) translateY(-3%) rotate(-2.2deg) scale(1.035)',
            offset: 0.16,
            easing: EASE.out
          },
          {
            transform: 'translate(-50%, -50%) translateY(-8%) rotate(-5deg) rotateY(10deg) scale(0.86)',
            offset: 0.36,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-7%) rotate(5deg) rotateY(-6deg) scale(0.88)',
            offset: 0.6,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-2.4%) rotate(-1.4deg) rotateY(0deg) scale(1.012)',
            offset: 0.82,
            easing: EASE.out
          },
          { transform: 'translate(-50%, -50%)', offset: 0.94, easing: EASE.inOut },
          { transform: 'translate(-50%, -50%)', offset: 1 }
        ],
        { duration: total }
      )
    );

    runs.push(
      animate(
        backSheen,
        [
          { opacity: 0, transform: 'translateX(-150%) skewX(-18deg)' },
          { opacity: 0.75, transform: 'translateX(10%) skewX(-18deg)', offset: 0.42 },
          { opacity: 0, transform: 'translateX(210%) skewX(-18deg)' }
        ],
        { duration: total * 0.4, delay: total * 0.24, easing: EASE.inOut }
      )
    );

    await Promise.all(runs);
    wrapper.classList.add('is-chosen');
  }

  async function reveal(winner, { durationMs = 1500 } = {}) {
    cancelAnimations(wrapper);
    main.classList.remove('is-flipped');
    const words = setMaskedWords(unit, winner.unit);
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      main.classList.add('is-flipped');
      wrapper.classList.add('is-revealed');
      wrapper.classList.remove('is-chosen');
      cancelAnimations(wrapper);
      return;
    }

    const total = Math.max(1000, Number(durationMs) || 1500);
    const size = Math.max(300, wrapper.clientWidth || 760);
    const runs = [];

    runs.push(
      animate(
        flipper,
        [
          {
            transform: 'translateY(0) rotateY(0deg) rotateZ(0deg) rotateX(0deg) scale(1)',
            offset: 0,
            easing: EASE.inOut
          },
          {
            transform: 'translateY(-8.5%) rotateY(102deg) rotateZ(-8deg) rotateX(9deg) scale(1.055)',
            offset: 0.34,
            easing: EASE.out
          },
          {
            transform: 'translateY(-7.6%) rotateY(198deg) rotateZ(4.5deg) rotateX(-4.5deg) scale(1.045)',
            offset: 0.66,
            easing: EASE.inOut
          },
          {
            transform: 'translateY(-5.3%) rotateY(177deg) rotateZ(-0.6deg) rotateX(0deg) scale(1.012)',
            offset: 0.88,
            easing: EASE.spring
          },
          {
            transform: 'translateY(-6%) rotateY(180deg) rotateZ(0deg) rotateX(0deg) scale(1)',
            offset: 1
          }
        ],
        { duration: total * 0.88 }
      )
    );

    runs.push(
      animate(
        main,
        [
          { transform: 'translate(-50%, -50%)', offset: 0, easing: EASE.out },
          {
            transform: 'translate(-50%, -50%) translateY(-2.4%) rotate(-1.6deg)',
            offset: 0.32,
            easing: EASE.inOut
          },
          { transform: 'translate(-50%, -50%)', offset: 0.82 }
        ],
        { duration: total * 0.84 }
      )
    );

    for (const back of backs) {
      runs.push(
        animate(
          back.node,
          [
            { opacity: 0.68, offset: 0, easing: EASE.inOut },
            { opacity: 0.36, offset: 1 }
          ],
          {
            duration: total * 0.55,
            delay: total * (0.08 + (back.index % 4) * 0.02)
          }
        )
      );
    }

    runs.push(
      animate(
        crest,
        [
          { opacity: 0, transform: 'translateY(10px) scale(0.45) rotate(-35deg)' },
          { opacity: 1, transform: 'translateY(0) scale(1.1) rotate(4deg)', offset: 0.72 },
          { opacity: 1, transform: 'translateY(0) scale(1) rotate(0deg)' }
        ],
        { duration: total * 0.32, delay: total * 0.45, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        kicker,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: total * 0.28, delay: total * 0.45, easing: EASE.out }
      )
    );

    const wordStep =
      words.length > 1 ? Math.min(total * 0.04, (total * 0.2) / (words.length - 1)) : 0;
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
            duration: total * 0.34,
            delay: total * 0.47 + index * wordStep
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
        { duration: total * 0.34, delay: total * 0.6, easing: EASE.out }
      )
    );

    runs.push(
      animate(
        prize,
        [
          { opacity: 0, transform: 'translateY(10px) scale(0.86)' },
          { opacity: 1, transform: 'translateY(-2px) scale(1.06)', offset: 0.72 },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ],
        { duration: total * 0.3, delay: total * 0.76, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        foot,
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: total * 0.32, delay: total * 0.8, easing: EASE.out }
      )
    );

    runs.push(
      animate(
        frontSheen,
        [
          { opacity: 0, transform: 'translateX(-150%) skewX(-18deg)' },
          { opacity: 0.9, transform: 'translateX(-10%) skewX(-18deg)', offset: 0.42 },
          { opacity: 0, transform: 'translateX(210%) skewX(-18deg)' }
        ],
        { duration: total * 0.46, delay: total * 0.5, easing: EASE.inOut }
      )
    );

    for (const [node, delay, spread] of [
      [ringOne, 0.34, 2.4],
      [ringTwo, 0.46, 1.9]
    ]) {
      runs.push(
        animate(
          node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
            { opacity: 0.82, transform: 'translate(-50%, -50%) scale(0.92)', offset: 0.25 },
            { opacity: 0, transform: `translate(-50%, -50%) scale(${spread})` }
          ],
          { duration: total * 0.52, delay: total * delay, easing: EASE.out }
        )
      );
    }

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
              transform: `translate(-50%, -50%) translate(${dx * 0.55}px, ${dy * 0.55}px) scale(1) rotate(${60 + index * 16}deg)`,
              offset: 0.38
            },
            {
              opacity: 0,
              transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.45) rotate(${140 + index * 16}deg)`
            }
          ],
          {
            duration: total * (0.56 + (index % 3) * 0.07),
            delay: total * (0.36 + (index % 5) * 0.024),
            easing: EASE.out
          }
        )
      );
    });

    await Promise.all(runs);
    main.classList.add('is-flipped');
    wrapper.classList.add('is-revealed');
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
