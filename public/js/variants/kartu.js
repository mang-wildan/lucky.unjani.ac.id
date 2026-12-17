import {
  el,
  animate,
  cancelAnimations,
  setMaskedWords,
  rosetteBadge,
  ensureChoreographyStyles
} from './_shared.js';
import { playCue, stopCues } from '../sound.js';

const BACK_COUNT = 8;
const CARD_COUNT = BACK_COUNT + 1;
const SPARK_COUNT = 22;
const SAFE_MARGIN = 14;

const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  soft: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  in: 'cubic-bezier(0.55, 0, 0.7, 0.2)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
};

function stackTransform(index, isMain = false) {
  if (isMain) {
    return 'translate(-50%, -50%) translate(0px, 0px) rotateZ(0deg) rotateY(0deg) scale(1)';
  }
  const offset = (index - (BACK_COUNT - 1) / 2) * 4.8;
  return `translate(-50%, -50%) translate(${offset}px, ${index % 2 ? 2.6 : -2.6}px) rotateZ(${offset * 0.58}deg) rotateY(${offset * 0.2}deg) scale(${1 - Math.abs(index - 3.5) * 0.006})`;
}

function windupTransform(index, isMain = false) {
  if (isMain) {
    return 'translate(-50%, -50%) translateY(-1.5%) rotateZ(-1.2deg) scale(1.03)';
  }
  const offset = (index - (BACK_COUNT - 1) / 2) * 3.4;
  return `translate(-50%, -50%) translate(${offset}px, ${index % 2 ? 2 : -2}px) rotateZ(${offset * 0.5}deg) rotateY(${offset * 0.16}deg) scale(1.012)`;
}

function poseTransform(pose) {
  return `translate(-50%, -50%) translate(${pose.dx}px, ${pose.dy}px) rotateZ(${pose.rot}deg) rotateY(${pose.yaw}deg) scale(${pose.scale})`;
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
    return {
      setState() {},
      anticipate: async () => {},
      reveal: async () => {},
      reset() {},
      refresh() {},
      pause() {
        return false;
      },
      resume() {
        return false;
      }
    };
  }

  const wrapper = el('div', 'vm vm-kartu');
  const fan = el('div', 'kartu-fan');
  const aura = el('div', 'kartu-aura');
  const screenRays = el('div', 'kartu-screen-rays');
  screenRays.setAttribute('aria-hidden', 'true');

  const backs = Array.from({ length: BACK_COUNT }, (_, index) => {
    const back = el('div', `kartu-back kartu-back--${index}`);
    back.style.transform = stackTransform(index);
    back.append(backArt());
    return { node: back, index };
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
  foot.append(el('span', 'kartu-foot-line'), el('span', 'kartu-foot-text', 'UNDIAN KENDARAAN DINAS UNJANI'));
  const frontSheen = el('span', 'kartu-sheen kartu-sheen--front');
  frontFace.append(crest, kicker, unit, rule, prize, foot, frontSheen);

  flipper.append(backFace, frontFace);
  main.append(flipper);
  main.style.transform = 'translate(-50%, -50%)';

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

  let layoutCache = null;
  let spreadPoses = [];
  let scatterPoses = [];
  let scatterEndPoses = [];
  let scatterFinalPoses = [];
  let spreadScale = 0.4;
  let shuffleScale = 0.6;
  let anticipateState = null;
  let runToken = 0;

  function clearFace() {
    unit.replaceChildren();
    prize.textContent = '';
  }

  function clearFlipper() {
    flipper.style.transform = '';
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

  function rotatedHalf(width, height, scale, rotationDeg) {
    const rad = (Math.abs(rotationDeg) * Math.PI) / 180;
    return {
      w: (width * Math.cos(rad) + height * Math.sin(rad)) * scale * 0.5,
      h: (width * Math.sin(rad) + height * Math.cos(rad)) * scale * 0.5
    };
  }

  function buildSpreadPoses(layout) {
    const safeW = Math.max(200, layout.leftRoom + layout.rightRoom - SAFE_MARGIN * 2);
    const safeH = Math.max(200, layout.upRoom + layout.downRoom - SAFE_MARGIN * 2);
    const safeLeft = -layout.leftRoom + SAFE_MARGIN;
    const safeRight = layout.rightRoom - SAFE_MARGIN;
    const centerX = (safeLeft + safeRight) / 2;
    const wide = safeW >= 780;
    const poses = [];

    if (wide) {
      const rotMax = 14;
      const yawMax = 8;
      const rotRad = (rotMax * Math.PI) / 180;
      const rotW = layout.cardW * Math.cos(rotRad) + layout.cardH * Math.sin(rotRad);
      const rotH = layout.cardW * Math.sin(rotRad) + layout.cardH * Math.cos(rotRad);
      const targetW = Math.min(rotW * 0.56, (safeW / CARD_COUNT) * 1.72);
      const scale = Math.max(
        0.22,
        Math.min(0.56, targetW / rotW, (safeH * 0.62) / rotH)
      );
      const span = Math.max(1, safeW - rotW * scale);
      const lift = Math.min(layout.upRoom * 0.1, 42);
      spreadScale = scale;
      for (let index = 0; index < CARD_COUNT; index += 1) {
        const t = (index - (CARD_COUNT - 1) / 2) / ((CARD_COUNT - 1) / 2);
        poses.push({
          dx: centerX + t * span * 0.5,
          dy: -lift * t * t,
          rot: t * rotMax,
          yaw: t * yawMax,
          scale
        });
      }
    } else {
      const cols = 3;
      const rows = Math.ceil(CARD_COUNT / cols);
      const gapX = safeW / cols;
      const gapY = safeH / rows;
      const rotRad = (6 * Math.PI) / 180;
      const rotW = layout.cardW * Math.cos(rotRad) + layout.cardH * Math.sin(rotRad);
      const rotH = layout.cardW * Math.sin(rotRad) + layout.cardH * Math.cos(rotRad);
      const scale = Math.max(
        0.2,
        Math.min(0.56, (gapX * 0.9) / rotW, (gapY * 0.68) / rotH)
      );
      spreadScale = scale;
      for (let index = 0; index < CARD_COUNT; index += 1) {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const tx = col - (cols - 1) / 2;
        const ty = row - (rows - 1) / 2;
        poses.push({
          dx: centerX + tx * gapX * 0.94,
          dy: ty * gapY * 0.84,
          rot: tx * 6 + ty * 1.5,
          yaw: tx * 6,
          scale
        });
      }
    }
    return poses;
  }

  function buildScatterPoses(layout) {
    const poses = [];
    const endPoses = [];
    const finalPoses = [];
    const scaleBase = Math.max(0.25, Math.min(0.44, spreadScale * 0.92));
    for (let index = 0; index < CARD_COUNT; index += 1) {
      const angleDeg = -90 + index * (360 / CARD_COUNT);
      const rad = (angleDeg * Math.PI) / 180;
      const ux = Math.cos(rad);
      const uy = Math.sin(rad);
      const rot = (index - (CARD_COUNT - 1) / 2) * 7 + (index % 2 ? -12 : 12);
      const yaw = ux * 26 + (index % 2 ? 8 : -8);
      const scale = scaleBase * (0.9 + (index % 3) * 0.06);
      const half = rotatedHalf(layout.cardW, layout.cardH, scale, rot);
      const roomX = ux >= 0 ? layout.rightRoom : layout.leftRoom;
      const roomY = uy >= 0 ? layout.downRoom : layout.upRoom;
      const maxX = Math.max(0, roomX - SAFE_MARGIN - half.w - 6);
      const maxY = Math.max(0, roomY - SAFE_MARGIN - half.h - 6);
      let reach = Infinity;
      if (Math.abs(ux) > 0.01) reach = Math.min(reach, maxX / Math.abs(ux));
      if (Math.abs(uy) > 0.01) reach = Math.min(reach, maxY / Math.abs(uy));
      if (!Number.isFinite(reach)) reach = 0;
      reach *= 0.94;
      const pose = { dx: ux * reach, dy: uy * reach, rot, yaw, scale };
      poses.push(pose);
      endPoses.push({
        dx: pose.dx * 1.02,
        dy: pose.dy * 1.02,
        rot: pose.rot + (index % 2 ? -3 : 3),
        yaw: pose.yaw,
        scale: pose.scale * 0.98
      });
      finalPoses.push({
        dx: index === CARD_COUNT - 1 ? 0 : endPoses[index].dx * 1.045,
        dy: index === CARD_COUNT - 1 ? 0 : endPoses[index].dy * 1.045,
        rot: index === CARD_COUNT - 1 ? 0 : endPoses[index].rot + (index % 2 ? 4 : -4),
        yaw: index === CARD_COUNT - 1 ? 0 : endPoses[index].yaw * 1.08,
        scale: index === CARD_COUNT - 1 ? 1 : endPoses[index].scale * 0.93
      });
    }
    return { poses, endPoses, finalPoses };
  }

  function buildPoses() {
    const layout = measureBoard();
    layoutCache = layout;
    spreadPoses = buildSpreadPoses(layout);
    shuffleScale = Math.min(0.64, Math.max(0.44, spreadScale * 1.55));
    const scatter = buildScatterPoses(layout);
    scatterPoses = scatter.poses;
    scatterEndPoses = scatter.endPoses;
    scatterFinalPoses = scatter.finalPoses;
  }

  function gatherPose(index, scale) {
    return {
      dx: (index - (CARD_COUNT - 1) / 2) * 4.2,
      dy: ((index % 3) - 1) * 4.2,
      rot: (index - (CARD_COUNT - 1) / 2) * 2.2,
      yaw: (index - (CARD_COUNT - 1) / 2) * 0.8,
      scale
    };
  }

  function packetPose(index, side) {
    const layout = layoutCache;
    const group = index % 2;
    const count = group === 0 ? 5 : 4;
    const slot = Math.floor(index / 2);
    const mean = (count - 1) / 2;
    const half = rotatedHalf(layout.cardW, layout.cardH, shuffleScale, 8);
    const room = Math.min(layout.leftRoom, layout.rightRoom);
    const maxPacket = Math.max(24, room - SAFE_MARGIN - half.w - 6);
    const packetDx = Math.max(
      24,
      Math.min((layout.leftRoom + layout.rightRoom) * 0.22, maxPacket)
    );
    return {
      dx: side * packetDx,
      dy: (slot - mean) * 24 + side * 10,
      rot: side * 8 + (slot - mean) * 2.2,
      yaw: side * 12 + (slot - mean) * 2,
      scale: shuffleScale
    };
  }

  function setStackPoses() {
    for (const back of backs) {
      back.node.style.transform = stackTransform(back.index);
    }
    main.style.transform = 'translate(-50%, -50%)';
  }

  function focusStage() {
    const rect = wrapper.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (rect.top >= 8 && rect.bottom <= vh - 8) return;
    const top = Math.max(0, Math.round(window.scrollY + fan.getBoundingClientRect().top - 16));
    window.scrollTo({ top, behavior: 'auto' });
  }

  function setEndPoses() {
    for (const back of backs) {
      back.node.style.transform = poseTransform(scatterEndPoses[back.index]);
    }
    main.style.transform = 'translate(-50%, -50%)';
  }

  function setRevealPoses() {
    for (const back of backs) {
      back.node.style.transform = poseTransform(scatterFinalPoses[back.index]);
    }
    main.style.transform = 'translate(-50%, -50%)';
  }

  function handleResize() {
    if (!wrapper.isConnected) return;
    if (wrapper.classList.contains('is-revealed') || wrapper.classList.contains('is-chosen')) {
      buildPoses();
      if (wrapper.classList.contains('is-revealed')) setRevealPoses();
      else setEndPoses();
    }
  }

  function reset() {
    runToken += 1;
    anticipateState = null;
    stopCues();
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
    screenRays.classList.remove('is-revealed');
    wrapper.classList.remove('is-revealed', 'is-shuffled', 'is-chosen');
    main.classList.remove('is-flipped');
    clearFlipper();
    setStackPoses();
    clearFace();
  }

  function pauseStageAnimations() {
    for (const animation of document.getAnimations()) {
      const target = animation.effect?.target;
      if (!target) continue;
      if (target === screenRays || screenRays.contains(target) || wrapper.contains(target)) {
        if (animation.playState === 'running') animation.pause();
      }
    }
  }

  function resumeStageAnimations() {
    for (const animation of document.getAnimations()) {
      const target = animation.effect?.target;
      if (!target) continue;
      if (target === screenRays || screenRays.contains(target) || wrapper.contains(target)) {
        if (animation.playState === 'paused') animation.play();
      }
    }
  }

  function scheduleKartuCues(total, fromMs = 0) {
    const cues = [
      [0, 'stack', {}],
      [0.06, 'whoosh', { durationMs: 640, gain: 0.07 }],
      [0.37, 'whoosh', { durationMs: 420, gain: 0.045 }],
      ...[0.4, 0.44, 0.48, 0.52, 0.56, 0.6, 0.64, 0.68, 0.72, 0.76].map((offset, index) => [
        offset,
        'riffle',
        { variant: index % 6 }
      ]),
      [0.86, 'scatter', {}],
      [0.93, 'select', {}]
    ];
    for (const [offset, cue, options] of cues) {
      const at = total * offset;
      if (at < fromMs - 25) continue;
      playCue(cue, { ...options, delayMs: Math.max(0, at - fromMs) });
    }
    if (fromMs > 0) playCue('whoosh', { durationMs: 460, gain: 0.055 });
  }

  function pause() {
    if (!anticipateState || anticipateState.paused) return false;
    anticipateState.elapsed = performance.now() - anticipateState.start;
    anticipateState.paused = true;
    stopCues();
    pauseStageAnimations();
    return true;
  }

  function resume() {
    if (!anticipateState || !anticipateState.paused) return false;
    const elapsed = anticipateState.elapsed;
    anticipateState.paused = false;
    anticipateState.start = performance.now() - elapsed;
    scheduleKartuCues(anticipateState.total, elapsed);
    resumeStageAnimations();
    return true;
  }

  async function anticipate({ durationMs = 8700 } = {}) {
    runToken += 1;
    const token = runToken;
    anticipateState = null;
    focusStage();
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
    screenRays.classList.remove('is-revealed');
    wrapper.classList.remove('is-revealed', 'is-shuffled', 'is-chosen');
    main.classList.remove('is-flipped');
    clearFlipper();
    clearFace();
    setStackPoses();
    buildPoses();

    const total = Math.max(2200, Number(durationMs) || 8700);
    const size = Math.max(300, wrapper.clientWidth || 760);
    const gatherScale = shuffleScale * 1.03;
    const runs = [];
    const shuffleOffsets = [0.4, 0.44, 0.48, 0.52, 0.56, 0.6, 0.64, 0.68, 0.72, 0.76];

    anticipateState = { total, start: performance.now(), elapsed: 0, paused: false };
    scheduleKartuCues(total, 0);

    for (let index = 0; index < CARD_COUNT; index += 1) {
      const isMain = index === BACK_COUNT;
      const node = isMain ? main : backs[index].node;
      const group = index % 2;
      const packetSide = group === 0 ? -1 : 1;
      const crossSide = -packetSide;
      const spread = spreadPoses[index];
      const scatter = scatterPoses[index];
      const scatterEnd = scatterEndPoses[index];
      const keyframes = [
        { transform: stackTransform(index, isMain), offset: 0, easing: EASE.inOut },
        { transform: windupTransform(index, isMain), offset: 0.055, easing: EASE.inOut },
        { transform: poseTransform(spread), offset: 0.23, easing: EASE.out },
        {
          transform: poseTransform({
            ...spread,
            dy: spread.dy - 4,
            rot: spread.rot * 0.94,
            yaw: spread.yaw * 0.9,
            scale: spread.scale * 0.978
          }),
          offset: 0.275,
          easing: EASE.inOut
        },
        {
          transform: poseTransform({
            ...spread,
            dy: spread.dy - 3,
            rot: spread.rot * 0.96,
            scale: spread.scale * 0.985
          }),
          offset: 0.31,
          easing: EASE.inOut
        },
        { transform: poseTransform(gatherPose(index, gatherScale)), offset: 0.37, easing: EASE.inOut }
      ];

      let previous = gatherPose(index, gatherScale);
      shuffleOffsets.forEach((offset, step) => {
        const targetSide = step % 2 === 0 ? packetSide : crossSide;
        const target = packetPose(index, targetSide);
        const arcOffset = offset - (step === 0 ? 0.015 : 0.02);
        const arc = {
          dx: (previous.dx + target.dx) / 2,
          dy: (previous.dy + target.dy) / 2 - 11,
          rot: (previous.rot + target.rot) / 2 + (step % 2 === 0 ? 2.4 : -2.4),
          yaw: (previous.yaw + target.yaw) / 2 + (step % 2 === 0 ? -3 : 3),
          scale: Math.max(previous.scale, target.scale) * 1.035
        };
        keyframes.push({ transform: poseTransform(arc), offset: arcOffset, easing: EASE.out });
        keyframes.push({ transform: poseTransform(target), offset, easing: EASE.inOut });
        previous = target;
      });

      keyframes.push(
        {
          transform: poseTransform(gatherPose(index, gatherScale * 0.97)),
          offset: 0.82,
          easing: EASE.inOut
        },
        {
          transform: poseTransform({
            dx: scatter.dx * 0.55,
            dy: scatter.dy * 0.55,
            rot: scatter.rot * 0.55 + (index % 2 ? -8 : 8),
            yaw: scatter.yaw * 0.6,
            scale: scatter.scale * 1.08
          }),
          offset: 0.86,
          easing: EASE.out
        },
        { transform: poseTransform(scatter), offset: 0.92, easing: EASE.inOut }
      );

      if (isMain) {
        keyframes.push(
          {
            transform: 'translate(-50%, -50%) translateY(-1.4%) rotateZ(2deg) scale(1.05)',
            offset: 0.955,
            easing: EASE.inOut
          },
          { transform: 'translate(-50%, -50%)', offset: 1 }
        );
      } else {
        keyframes.push({ transform: poseTransform(scatterEnd), offset: 1 });
      }
      runs.push(animate(node, keyframes, { duration: total }));
    }

    runs.push(
      animate(
        screenRays,
        [
          { opacity: 0, transform: 'rotate(-10deg) scale(0.76)', offset: 0, easing: EASE.inOut },
          { opacity: 0.16, transform: 'rotate(-4deg) scale(0.84)', offset: 0.23, easing: EASE.inOut },
          { opacity: 0.1, transform: 'rotate(0deg) scale(0.9)', offset: 0.52, easing: EASE.inOut },
          { opacity: 0.55, transform: 'rotate(20deg) scale(1.04)', offset: 0.92, easing: EASE.out },
          { opacity: 0.48, transform: 'rotate(26deg) scale(1.02)', offset: 1 }
        ],
        { duration: total }
      )
    );

    runs.push(
      animate(
        aura,
        [
          { opacity: 0.55, transform: 'translate(-50%, -50%) scale(0.92)', offset: 0, easing: EASE.inOut },
          { opacity: 0.85, transform: 'translate(-50%, -50%) scale(1.06)', offset: 0.3, easing: EASE.out },
          { opacity: 0.7, transform: 'translate(-50%, -50%) scale(1)', offset: 0.52, easing: EASE.inOut },
          { opacity: 0.95, transform: 'translate(-50%, -50%) scale(1.12)', offset: 0.92, easing: EASE.out },
          { opacity: 0.9, transform: 'translate(-50%, -50%) scale(1.05)', offset: 1 }
        ],
        { duration: total }
      )
    );

    for (const [node, delay, spread, portion] of [
      [ringOne, 0.85, 2.2, 0.14],
      [ringTwo, 0.88, 1.8, 0.11]
    ]) {
      runs.push(
        animate(
          node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
            { opacity: 0.85, transform: 'translate(-50%, -50%) scale(0.95)', offset: 0.24 },
            { opacity: 0, transform: `translate(-50%, -50%) scale(${spread})` }
          ],
          { duration: total * portion, delay: total * delay, easing: EASE.out }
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
        { duration: total * 0.12, delay: total * 0.87, easing: EASE.inOut }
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
              offset: 0.4
            },
            {
              opacity: 0,
              transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.42) rotate(${140 + index * 14}deg)`
            }
          ],
          {
            duration: total * (0.13 + (index % 3) * 0.02),
            delay: total * (0.79 + (index % 6) * 0.006),
            easing: EASE.out
          }
        )
      );
    });

    await Promise.all(runs);
    if (token !== runToken) return;
    anticipateState = null;
    setEndPoses();
    wrapper.classList.add('is-chosen');
    cancelAnimations(wrapper);
  }

  async function reveal(winner, { durationMs = 1300 } = {}) {
    const words = setMaskedWords(unit, winner.unit);
    prize.textContent = winner.label;
    focusStage();

    if (!spreadPoses.length || !scatterPoses.length) buildPoses();

    if (durationMs <= 0) {
      playCue('chime');
      cancelAnimations(wrapper);
      cancelAnimations(screenRays);
      for (const back of backs) {
        back.node.style.transform = poseTransform(scatterFinalPoses[back.index]);
      }
      main.style.transform = 'translate(-50%, -50%)';
      wrapper.classList.remove('is-shuffled', 'is-chosen');
      wrapper.classList.add('is-revealed');
      main.classList.add('is-flipped');
      screenRays.classList.add('is-revealed');
      return;
    }

    const total = Math.max(900, Number(durationMs) || 1300);
    const size = Math.max(300, wrapper.clientWidth || 760);
    const runs = [];

    playCue('flip');
    playCue('chime', { delayMs: total * 0.24 });
    playCue('prize', { delayMs: total * 0.58 });

    for (const back of backs) {
      const start = scatterEndPoses[back.index];
      const end = scatterFinalPoses[back.index];
      runs.push(
        animate(
          back.node,
          [
            { transform: poseTransform(start), opacity: 0.9, offset: 0, easing: EASE.out },
            { transform: poseTransform(end), opacity: 0.22, offset: 1 }
          ],
          { duration: total * 0.72 }
        )
      );
    }

    runs.push(
      animate(
        main,
        [
          { transform: 'translate(-50%, -50%)', offset: 0, easing: EASE.out },
          {
            transform: 'translate(-50%, -50%) translateY(-2%) rotateZ(-1.8deg) rotateY(4deg) scale(1.03)',
            offset: 0.16,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-1.2%) rotateZ(1.2deg) rotateY(-2deg) scale(1.05)',
            offset: 0.5,
            easing: EASE.inOut
          },
          {
            transform: 'translate(-50%, -50%) translateY(-0.4%) rotateZ(0deg) rotateY(0deg) scale(1.018)',
            offset: 0.82,
            easing: EASE.inOut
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
            transform: 'translateY(-2%) rotateY(-10deg) rotateZ(2deg) rotateX(2deg) scale(0.985)',
            offset: 0.12,
            easing: EASE.inOut
          },
          {
            transform: 'translateY(-8%) rotateY(110deg) rotateZ(-7deg) rotateX(7deg) scale(1.08)',
            offset: 0.32,
            easing: EASE.inOut
          },
          {
            transform: 'translateY(-7%) rotateY(196deg) rotateZ(3deg) rotateX(-3deg) scale(1.075)',
            offset: 0.6,
            easing: EASE.out
          },
          {
            transform: 'translateY(-6.2%) rotateY(174deg) rotateZ(-1deg) rotateX(1deg) scale(1.03)',
            offset: 0.78,
            easing: EASE.inOut
          },
          {
            transform: 'translateY(-6%) rotateY(180deg) rotateZ(0deg) rotateX(0deg) scale(1)',
            offset: 0.9,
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
        screenRays,
        [
          { opacity: 0.48, transform: 'rotate(26deg) scale(1.02)', offset: 0, easing: EASE.out },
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
          { opacity: 0.9, transform: 'translate(-50%, -50%) scale(1.05)', offset: 0, easing: EASE.out },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.2)', offset: 0.32, easing: EASE.inOut },
          { opacity: 0.94, transform: 'translate(-50%, -50%) scale(1.02)', offset: 0.7, easing: EASE.inOut },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 1 }
        ],
        { duration: total * 0.8 }
      )
    );

    for (const [node, delay, spread] of [
      [ringOne, 0.22, 3.2],
      [ringTwo, 0.34, 2.6],
      [ringThree, 0.46, 2.1]
    ]) {
      runs.push(
        animate(
          node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
            { opacity: 0.9, transform: 'translate(-50%, -50%) scale(0.95)', offset: 0.24 },
            { opacity: 0, transform: `translate(-50%, -50%) scale(${spread})` }
          ],
          { duration: total * 0.42, delay: total * delay, easing: EASE.out }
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
        { duration: total * 0.28, delay: total * 0.24, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        kicker,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: total * 0.24, delay: total * 0.26, easing: EASE.out }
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
            delay: total * 0.27 + index * wordStep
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
        { duration: total * 0.28, delay: total * 0.4, easing: EASE.out }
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
        { duration: total * 0.28, delay: total * 0.52, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        foot,
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: total * 0.26, delay: total * 0.58, easing: EASE.out }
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
        { duration: total * 0.4, delay: total * 0.28, easing: EASE.inOut }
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
            duration: total * (0.44 + (index % 3) * 0.04),
            delay: total * (0.18 + (index % 6) * 0.015),
            easing: EASE.out
          }
        )
      );
    });

    await Promise.all(runs);
    for (const back of backs) {
      back.node.style.transform = poseTransform(scatterFinalPoses[back.index]);
    }
    main.style.transform = 'translate(-50%, -50%)';
    wrapper.classList.remove('is-shuffled', 'is-chosen');
    wrapper.classList.add('is-revealed');
    main.classList.add('is-flipped');
    screenRays.classList.add('is-revealed');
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
    pause,
    resume,
    refresh() {
      handleResize();
    },
    destroy() {
      reset();
      window.removeEventListener('resize', handleResize);
      screenRays.remove();
      frontPage.classList.remove('is-kartu-stage');
    }
  };
}
