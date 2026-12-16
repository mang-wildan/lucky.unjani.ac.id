import {
  el,
  animate,
  cancelAnimations,
  setMaskedWords,
  rosetteBadge,
  ensureChoreographyStyles
} from './_shared.js';

const BASE_ANGLES = [-31, -23, -15, -8, 8, 15, 23, 31];
const SPARK_COUNT = 22;

const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  soft: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  in: 'cubic-bezier(0.55, 0, 0.7, 0.2)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
};

const CARD_SLOTS = [
  { dir: -1, u: 1, v: -0.16, rot: -54, yaw: -18, scale: 0.74 },
  { dir: -1, u: 0.84, v: 0.86, rot: -43, yaw: -13, scale: 0.8 },
  { dir: -1, u: 0.68, v: -0.9, rot: -33, yaw: -8, scale: 0.85 },
  { dir: -1, u: 0.5, v: 0.38, rot: -23, yaw: -4, scale: 0.89 },
  { dir: 1, u: 0.5, v: 0.38, rot: 23, yaw: 4, scale: 0.89 },
  { dir: 1, u: 0.68, v: -0.9, rot: 33, yaw: 8, scale: 0.85 },
  { dir: 1, u: 0.84, v: 0.86, rot: 43, yaw: 13, scale: 0.8 },
  { dir: 1, u: 1, v: -0.16, rot: 54, yaw: 18, scale: 0.74 }
];

const SAFE_MARGIN = 14;

function baseTransform(back) {
  const angle = back.angle;
  const scale = 1 - Math.abs(angle) * 0.0017;
  return `translate(-50%, -50%) translateY(${Math.abs(angle) * 0.38}%) rotateZ(${angle}deg) rotateY(0deg) scale(${scale})`;
}

function poseTransform(pose, turnsZ = 0, turnsY = 0) {
  return `translate(-50%, -50%) translate(${pose.dx}px, ${pose.dy}px) rotateZ(${pose.rot + 360 * turnsZ}deg) rotateY(${pose.yaw + 360 * turnsY}deg) scale(${pose.scale})`;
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
  const screenRays = el('div', 'kartu-screen-rays');
  screenRays.setAttribute('aria-hidden', 'true');

  const backs = BASE_ANGLES.map((angle, index) => {
    const back = el('div', `kartu-back kartu-back--${index}`);
    back.style.transform = baseTransform({ angle });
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
  const ringThree = el('span', 'kartu-ring kartu-ring--late');

  const sparkField = el('div', 'kartu-sparks');
  const sparks = Array.from({ length: SPARK_COUNT }, (_, index) => {
    const spark = el(
      'span',
      `kartu-spark${index % 3 === 0 ? ' kartu-spark--diamond' : ''}`
    );
    spark.style.left = `${50 + ((index % 5) - 2) * 3.6}%`;
    spark.style.top = `${42 + (index % 3) * 2.8}%`;
    sparkField.append(spark);
    const scatterAngle = (index / SPARK_COUNT) * Math.PI * 2 + 0.35;
    const scatterDistance = 0.18 + (index % 5) * 0.05;
    const burstAngle = ((-170 + (index / (SPARK_COUNT - 1)) * 160) * Math.PI) / 180;
    const burstDistance = 0.16 + (index % 4) * 0.05;
    return {
      node: spark,
      scatter: {
        nx: Math.cos(scatterAngle) * scatterDistance,
        ny: Math.sin(scatterAngle) * scatterDistance
      },
      burst: {
        nx: Math.cos(burstAngle) * burstDistance,
        ny: Math.sin(burstAngle) * burstDistance
      }
    };
  });

  fan.append(aura, ...backs.map((back) => back.node), main, ringOne, ringTwo, ringThree, sparkField);
  wrapper.append(fan);
  root.replaceChildren(wrapper);

  const frontPage = document.querySelector('.front-page') || document.body;
  document.querySelectorAll('.kartu-screen-rays').forEach((node) => node.remove());
  frontPage.append(screenRays);
  frontPage.classList.add('is-kartu-stage');

  let scattered = false;
  let scatterPoses = [];
  let restPoses = [];
  let overshootPoses = [];
  let arrivePoses = [];

  function clearFace() {
    unit.replaceChildren();
    prize.textContent = '';
  }

  function measureBoard() {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const rect = wrapper.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const cardW = main.offsetWidth || 320;
    const cardH = main.offsetHeight || 470;
    const header = document.querySelector('.front-header');
    const panel = document.querySelector('.control-panel');
    const footer = document.querySelector('.front-footer');
    let left = 12;
    let right = vw - 12;
    let top = 12;
    let bottom = vh - 12;
    if (header) top = Math.max(top, header.getBoundingClientRect().bottom + 4);
    const panelRect = panel?.getBoundingClientRect();
    if (panelRect) {
      if (panelRect.left > cx + 80) right = Math.min(right, panelRect.left - SAFE_MARGIN);
      else if (panelRect.top > cy + 40) bottom = Math.min(bottom, panelRect.top - 12);
    }
    const footerRect = footer?.getBoundingClientRect();
    if (footerRect && footerRect.top > cy + 40) bottom = Math.min(bottom, footerRect.top - 8);
    left = Math.min(left, cx - 60);
    right = Math.max(right, cx + 60);
    top = Math.min(top, cy - 60);
    bottom = Math.max(bottom, cy + 60);
    return {
      cardW,
      cardH,
      leftRoom: Math.max(60, cx - left),
      rightRoom: Math.max(60, right - cx),
      upRoom: Math.max(60, cy - top),
      downRoom: Math.max(60, bottom - cy)
    };
  }

  function placeCard(slot, layout) {
    const rad = (Math.abs(slot.rot) * Math.PI) / 180;
    const halfW1 = (layout.cardW * Math.cos(rad) + layout.cardH * Math.sin(rad)) / 2;
    const halfH1 = (layout.cardW * Math.sin(rad) + layout.cardH * Math.cos(rad)) / 2;
    const sideRoom = slot.dir < 0 ? layout.leftRoom : layout.rightRoom;
    const verticalRoom = slot.v < 0 ? layout.upRoom : layout.downRoom;
    const fitH = (sideRoom - SAFE_MARGIN) / Math.max(1, halfW1);
    const fitV = (verticalRoom - SAFE_MARGIN) / Math.max(1, halfH1);
    const scale = Math.max(0.22, Math.min(slot.scale, fitH, fitV));
    const halfW = halfW1 * scale;
    const halfH = halfH1 * scale;
    const maxOutX = Math.max(0, sideRoom - halfW - SAFE_MARGIN);
    const maxOutY = Math.max(0, verticalRoom - halfH - SAFE_MARGIN);
    return {
      dx: slot.dir * slot.u * maxOutX,
      dy: slot.v * maxOutY,
      rot: slot.rot,
      yaw: slot.yaw,
      scale
    };
  }

  function buildPoses() {
    const layout = measureBoard();
    scatterPoses = [];
    restPoses = [];
    overshootPoses = [];
    arrivePoses = [];
    CARD_SLOTS.forEach((slot, index) => {
      const direction = slot.dir;
      scatterPoses[index] = placeCard(slot, layout);
      arrivePoses[index] = placeCard(
        {
          ...slot,
          u: Math.min(1, slot.u * 1.01),
          v: Math.max(-1, Math.min(1, slot.v * 1.02)),
          rot: slot.rot + direction * 5,
          yaw: slot.yaw + direction * 4,
          scale: slot.scale * 1.02
        },
        layout
      );
      const restSlot = {
        ...slot,
        u: Math.min(1, slot.u * 1.02),
        v: Math.max(-1, Math.min(1, slot.v * 1.02)),
        rot: slot.rot + direction * 4,
        yaw: slot.yaw + direction * 4,
        scale: slot.scale * 0.97
      };
      restPoses[index] = placeCard(restSlot, layout);
      overshootPoses[index] = placeCard(
        {
          ...restSlot,
          u: Math.min(1, restSlot.u * 0.99),
          v: restSlot.v * 0.99,
          rot: restSlot.rot + direction * 4,
          yaw: restSlot.yaw + direction * 3,
          scale: restSlot.scale * 1.035
        },
        layout
      );
    });
  }

  function setBasePoses() {
    for (const back of backs) {
      back.node.style.transform = baseTransform(back);
    }
  }

  function setRestPoses() {
    if (!restPoses.length) buildPoses();
    for (const back of backs) {
      back.node.style.transform = poseTransform(restPoses[back.index], 1, 1);
    }
  }

  function handleResize() {
    if (!wrapper.isConnected || !wrapper.classList.contains('is-revealed')) return;
    buildPoses();
    setRestPoses();
  }

  function reset() {
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
    screenRays.classList.remove('is-revealed');
    wrapper.classList.remove('is-revealed', 'is-shuffled', 'is-chosen');
    main.classList.remove('is-flipped');
    scattered = false;
    setBasePoses();
    clearFace();
  }

  async function anticipate({ durationMs = 3300 } = {}) {
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
    screenRays.classList.remove('is-revealed');
    wrapper.classList.remove('is-revealed', 'is-shuffled', 'is-chosen');
    main.classList.remove('is-flipped');
    clearFace();
    setBasePoses();
    scattered = false;
    buildPoses();

    const total = Math.max(1700, Number(durationMs) || 3300);
    const size = Math.max(300, wrapper.clientWidth || 760);
    const runs = [];

    for (const back of backs) {
      const pose = scatterPoses[back.index];
      const direction = back.index < 4 ? -1 : 1;
      const order = back.index % 4;
      const wave = 3 - order;
      const delay = (back.index < 4 ? 0 : 0.018) * total + wave * 0.02 * total;
      const duration = Math.max(900, total - delay);
      const closed = `translate(-50%, -50%) translateY(${(back.index - 3.5) * 0.85}%) rotateZ(${(back.index - 3.5) * 0.4}deg) rotateY(0deg) scale(1.025)`;
      const split = `translate(${-50 + direction * 35}%, ${-43 + (order - 1.5) * 2}%) rotateZ(${direction * 10 + order * 1.5}deg) rotateY(${direction * 16}deg) scale(0.98)`;
      const riffle = `translate(${-50 - direction * 13}%, ${-46 + (back.index % 2 ? 2.6 : -2.6)}%) rotateZ(${-direction * 5 + order * 1.4}deg) rotateY(${-direction * 8}deg) scale(1.008)`;
      const launch = `translate(-50%, -50%) translate(${pose.dx * 0.68}px, ${pose.dy * 0.68 - 12}px) rotateZ(${180 + pose.rot * 0.4}deg) rotateY(${180 + pose.yaw * 0.3}deg) scale(${pose.scale * 1.08})`;
      const arrive = poseTransform(arrivePoses[back.index], 1, 1);
      runs.push(
        animate(
          back.node,
          [
            { transform: baseTransform(back), offset: 0, easing: EASE.inOut },
            { transform: closed, offset: 0.13, easing: EASE.out },
            { transform: split, offset: 0.3, easing: EASE.inOut },
            { transform: riffle, offset: 0.46, easing: EASE.in },
            { transform: launch, offset: 0.64, easing: EASE.out },
            { transform: arrive, offset: 0.83, easing: EASE.spring },
            { transform: poseTransform(pose, 1, 1), offset: 1 }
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
            transform: 'translate(-50%, -50%) translateY(-8%) rotate(-4deg) scale(1.04)',
            offset: 0.13,
            easing: EASE.out
          },
          {
            transform: 'translate(-50%, -50%) translateY(-20%) rotate(7deg) rotateY(18deg) scale(0.9)',
            offset: 0.3,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-9%) rotate(-10deg) rotateY(-14deg) scale(1.06)',
            offset: 0.5,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-12%) rotate(4deg) rotateY(8deg) scale(1.07)',
            offset: 0.72,
            easing: EASE.out
          },
          {
            transform: 'translate(-50%, -50%) translateY(-9%) rotate(-1.5deg) rotateY(0deg) scale(1.045)',
            offset: 0.9,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-9%) rotate(0deg) rotateY(0deg) scale(1.045)',
            offset: 1
          }
        ],
        { duration: total }
      )
    );

    runs.push(
      animate(
        screenRays,
        [
          { opacity: 0, transform: 'rotate(-12deg) scale(0.72)', offset: 0, easing: EASE.inOut },
          { opacity: 0, transform: 'rotate(-8deg) scale(0.78)', offset: 0.42, easing: EASE.out },
          { opacity: 0.72, transform: 'rotate(8deg) scale(1.06)', offset: 0.68, easing: EASE.inOut },
          { opacity: 0.48, transform: 'rotate(28deg) scale(1.02)', offset: 1 }
        ],
        { duration: total }
      )
    );

    runs.push(
      animate(
        aura,
        [
          { opacity: 0.55, transform: 'translate(-50%, -50%) scale(0.92)', offset: 0, easing: EASE.inOut },
          { opacity: 0.95, transform: 'translate(-50%, -50%) scale(1.12)', offset: 0.55, easing: EASE.out },
          { opacity: 0.85, transform: 'translate(-50%, -50%) scale(1.04)', offset: 0.84, easing: EASE.inOut },
          { opacity: 0.85, transform: 'translate(-50%, -50%) scale(1.03)', offset: 1 }
        ],
        { duration: total }
      )
    );

    for (const [node, delay, spread] of [
      [ringOne, 0.54, 2.6],
      [ringTwo, 0.64, 2.1]
    ]) {
      runs.push(
        animate(
          node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
            { opacity: 0.8, transform: 'translate(-50%, -50%) scale(0.95)', offset: 0.24 },
            { opacity: 0, transform: `translate(-50%, -50%) scale(${spread})` }
          ],
          { duration: total * 0.4, delay: total * delay, easing: EASE.out }
        )
      );
    }

    runs.push(
      animate(
        backSheen,
        [
          { opacity: 0, transform: 'translateX(-150%) skewX(-18deg)' },
          { opacity: 0.85, transform: 'translateX(10%) skewX(-18deg)', offset: 0.42 },
          { opacity: 0, transform: 'translateX(210%) skewX(-18deg)' }
        ],
        { duration: total * 0.34, delay: total * 0.24, easing: EASE.inOut }
      )
    );

    sparks.forEach((spark, index) => {
      const dx = spark.scatter.nx * size;
      const dy = spark.scatter.ny * size;
      runs.push(
        animate(
          spark.node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) translate(0px, 0px) scale(0.3) rotate(0deg)' },
            {
              opacity: 0.95,
              transform: `translate(-50%, -50%) translate(${dx * 0.55}px, ${dy * 0.55}px) scale(1) rotate(${60 + index * 14}deg)`,
              offset: 0.36
            },
            {
              opacity: 0,
              transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.42) rotate(${140 + index * 14}deg)`
            }
          ],
          {
            duration: total * (0.3 + (index % 3) * 0.04),
            delay: total * (0.52 + (index % 6) * 0.018),
            easing: EASE.out
          }
        )
      );
    });

    await Promise.all(runs);
    scattered = true;
    wrapper.classList.add('is-shuffled');
  }

  async function reveal(winner, { durationMs = 1900 } = {}) {
    const words = setMaskedWords(unit, winner.unit);
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      if (!restPoses.length || !scatterPoses.length || !overshootPoses.length) buildPoses();
      cancelAnimations(wrapper);
      cancelAnimations(screenRays);
      setRestPoses();
      wrapper.classList.remove('is-shuffled', 'is-chosen');
      wrapper.classList.add('is-revealed');
      main.classList.add('is-flipped');
      screenRays.classList.add('is-revealed');
      scattered = false;
      return;
    }

    if (!restPoses.length || !scatterPoses.length || !overshootPoses.length) buildPoses();
    const total = Math.max(1200, Number(durationMs) || 1900);
    const size = Math.max(300, wrapper.clientWidth || 760);
    const runs = [];
    const wasScattered = scattered;
    const hoverPose = 'translate(-50%, -50%) translateY(-9%) rotate(0deg) rotateY(0deg) scale(1.045)';

    for (const back of backs) {
      const start = wasScattered ? poseTransform(scatterPoses[back.index], 1, 1) : baseTransform(back);
      const target = poseTransform(restPoses[back.index], 1, 1);
      const overshoot = poseTransform(overshootPoses[back.index], 1, 1);
      runs.push(
        animate(
          back.node,
          [
            { transform: start, offset: 0, easing: EASE.out },
            { transform: overshoot, offset: 0.72, easing: EASE.spring },
            { transform: target, offset: 1 }
          ],
          {
            duration: total * 0.78,
            delay: total * ((back.index % 4) * 0.015 + (back.index < 4 ? 0 : 0.02))
          }
        )
      );
    }

    runs.push(
      animate(
        main,
        [
          { transform: wasScattered ? hoverPose : 'translate(-50%, -50%)', offset: 0, easing: EASE.out },
          {
            transform: 'translate(-50%, -50%) translateY(-10%) rotate(-4deg) rotateY(-8deg) scale(0.98)',
            offset: 0.18,
            easing: EASE.out
          },
          {
            transform: 'translate(-50%, -50%) translateY(-6%) rotate(3deg) rotateY(6deg) scale(1.05)',
            offset: 0.42,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-2%) rotate(-1deg) rotateY(0deg) scale(1.02)',
            offset: 0.68,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(1%) rotate(0deg) scale(0.994)',
            offset: 0.86,
            easing: EASE.out
          },
          { transform: 'translate(-50%, -50%)', offset: 1 }
        ],
        { duration: total * 0.88 }
      )
    );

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
            transform: 'translateY(-9%) rotateY(120deg) rotateZ(-12deg) rotateX(12deg) scale(1.08)',
            offset: 0.2,
            easing: EASE.out
          },
          {
            transform: 'translateY(-8.5%) rotateY(300deg) rotateZ(7deg) rotateX(-7deg) scale(1.1)',
            offset: 0.42,
            easing: EASE.inOut
          },
          {
            transform: 'translateY(-7.5%) rotateY(430deg) rotateZ(-5deg) rotateX(5deg) scale(1.07)',
            offset: 0.63,
            easing: EASE.out
          },
          {
            transform: 'translateY(-6.5%) rotateY(520deg) rotateZ(-1deg) rotateX(0deg) scale(1.03)',
            offset: 0.8,
            easing: EASE.inOut
          },
          {
            transform: 'translateY(-5.3%) rotateY(548deg) rotateZ(0deg) rotateX(0deg) scale(1.018)',
            offset: 0.91,
            easing: EASE.spring
          },
          {
            transform: 'translateY(-6%) rotateY(540deg) rotateZ(0deg) rotateX(0deg) scale(1)',
            offset: 1
          }
        ],
        { duration: total * 0.88 }
      )
    );

    runs.push(
      animate(
        screenRays,
        [
          {
            opacity: wasScattered ? 0.48 : 0,
            transform: wasScattered
              ? 'rotate(28deg) scale(1.02)'
              : 'rotate(-8deg) scale(0.78)',
            offset: 0,
            easing: EASE.out
          },
          { opacity: 1, transform: 'rotate(12deg) scale(1.1)', offset: 0.32, easing: EASE.inOut },
          { opacity: 0.78, transform: 'rotate(25deg) scale(1.06)', offset: 0.64, easing: EASE.inOut },
          { opacity: 0.62, transform: 'rotate(34deg) scale(1.04)', offset: 1 }
        ],
        { duration: total * 0.86 }
      )
    );

    runs.push(
      animate(
        aura,
        [
          {
            opacity: 0.8,
            transform: `translate(-50%, -50%) scale(${wasScattered ? 1.03 : 0.95})`,
            offset: 0,
            easing: EASE.out
          },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.2)', offset: 0.32, easing: EASE.inOut },
          { opacity: 0.94, transform: 'translate(-50%, -50%) scale(1.02)', offset: 0.7, easing: EASE.inOut },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 1 }
        ],
        { duration: total * 0.8 }
      )
    );

    for (const [node, delay, spread] of [
      [ringOne, 0.24, 3.2],
      [ringTwo, 0.36, 2.6],
      [ringThree, 0.48, 2.1]
    ]) {
      runs.push(
        animate(
          node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
            { opacity: 0.9, transform: 'translate(-50%, -50%) scale(0.95)', offset: 0.24 },
            { opacity: 0, transform: `translate(-50%, -50%) scale(${spread})` }
          ],
          { duration: total * 0.44, delay: total * delay, easing: EASE.out }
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
        { duration: total * 0.32, delay: total * 0.42, easing: EASE.spring }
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
      words.length > 1 ? Math.min(total * 0.04, (total * 0.18) / (words.length - 1)) : 0;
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
        { duration: total * 0.32, delay: total * 0.6, easing: EASE.out }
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
        { duration: total * 0.3, delay: total * 0.74, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        foot,
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: total * 0.3, delay: total * 0.78, easing: EASE.out }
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
        { duration: total * 0.44, delay: total * 0.48, easing: EASE.inOut }
      )
    );

    sparks.forEach((spark, index) => {
      const dx = spark.burst.nx * size;
      const dy = spark.burst.ny * size;
      runs.push(
        animate(
          spark.node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) translate(0px, 0px) scale(0.35) rotate(0deg)' },
            {
              opacity: 1,
              transform: `translate(-50%, -50%) translate(${dx * 0.55}px, ${dy * 0.55}px) scale(1.06) rotate(${60 + index * 16}deg)`,
              offset: 0.38
            },
            {
              opacity: 0,
              transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.42) rotate(${140 + index * 16}deg)`
            }
          ],
          {
            duration: total * (0.5 + (index % 3) * 0.06),
            delay: total * (0.28 + (index % 6) * 0.022),
            easing: EASE.out
          }
        )
      );
    });

    await Promise.all(runs);
    setRestPoses();
    wrapper.classList.remove('is-shuffled', 'is-chosen');
    wrapper.classList.add('is-revealed');
    main.classList.add('is-flipped');
    screenRays.classList.add('is-revealed');
    scattered = false;
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
  }

  reset();
  window.addEventListener('resize', handleResize);

  return {
    setState() {},
    anticipate,
    reveal,
    reset,
    refresh() {},
    destroy() {
      reset();
      window.removeEventListener('resize', handleResize);
      screenRays.remove();
      frontPage.classList.remove('is-kartu-stage');
    }
  };
}
