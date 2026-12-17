import {
  el,
  randomInt,
  resizeObserver,
  animate,
  cancelAnimations,
  setMaskedWords,
  rosetteBadge,
  ensureChoreographyStyles
} from './_shared.js';
import { playCue, stopCues } from '../sound.js';

const TAU = Math.PI * 2;
const INK = '#062E1B';
const GREEN_DEEP = '#082F1B';
const SAFE_MARGIN = 14;
const RAIL_HEIGHT = 34;
const FRAME_GAP = 10;
const SPARK_COUNT = 26;

const PALETTE = {
  green0: '#1A7045',
  green1: '#0F5A32',
  green2: '#07301C',
  gold0: '#F9DC76',
  gold1: '#E2B22B',
  gold2: '#A8780B',
  rimLight: '#FFF0B0',
  rim: '#E7B82D',
  rimDark: '#8A6500'
};

const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  soft: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
};

const EASE_STEPS = 180;
const spinEaseTable = (() => {
  const table = [0];
  let accumulated = 0;
  for (let index = 1; index <= EASE_STEPS; index += 1) {
    const point = (index - 0.5) / EASE_STEPS;
    accumulated += Math.pow(point, 0.36) * Math.pow(1 - point, 2.35);
    table.push(accumulated);
  }
  return table.map((value) => value / accumulated);
})();

function spinEase(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const position = clamped * EASE_STEPS;
  const index = Math.floor(position);
  const local = position - index;
  const from = spinEaseTable[Math.min(EASE_STEPS, index)] ?? 1;
  const to = spinEaseTable[Math.min(EASE_STEPS, index + 1)] ?? 1;
  return from + (to - from) * local;
}

function normalizeAngle(angle) {
  return ((angle % TAU) + TAU) % TAU;
}

function easeOutCubic(value) {
  return 1 - Math.pow(1 - value, 3);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createStage(root, options = {}) {
  const slow = Boolean(options?.slow);
  if (!ensureChoreographyStyles()) {
    return {
  setState() {},
  anticipate: async () => {},
  reveal: async () => {},
  reset() {},
  refresh() {},
  resultLabel: () => '',
  destroy() {},
      pause() {
        return false;
      },
      resume() {
        return false;
      }
    };
  }

  const wrapper = el('div', 'vm vm-roda');
  const frameEl = el('div', 'roda-frame');
  const rail = el('div', 'roda-rail');
  const railTitle = el('p', 'roda-rail-title', slow ? 'Roda Undian Lambat' : 'Roda Undian');
  const railMeta = el('p', 'roda-rail-meta');
  const railCount = el('strong', 'roda-rail-count', '9');
  railMeta.append('Sisa ', railCount, ' hadiah');
  rail.append(railTitle, railMeta);

  const stage = el('div', 'roda-stage');
  const canvas = el('canvas', 'roda-canvas');
  const pointer = el('div', 'roda-pointer');
  pointer.innerHTML = `
    <svg viewBox="0 0 80 104" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="rodaPointerGold" x1="18" y1="8" x2="62" y2="100" gradientUnits="userSpaceOnUse">
          <stop stop-color="#FFF0B0"/>
          <stop offset="0.38" stop-color="#F1C64C"/>
          <stop offset="0.72" stop-color="#C8960F"/>
          <stop offset="1" stop-color="#8A6500"/>
        </linearGradient>
  <clipPath id="rodaPointerLogoClip">
  <circle cx="40" cy="35" r="15.5"/>
  </clipPath>
  </defs>
  <path d="M40 102 14 42C9.7 33.8 12 24 19 17.2 25.3 11 32.2 8 40 8s14.7 3 21 9.2c7 6.8 9.3 16.6 5 24.8L40 102Z" fill="url(#rodaPointerGold)" stroke="#6D4F06" stroke-width="2"/>
  <circle cx="40" cy="35" r="17" fill="#FFFDF8" stroke="#FDE68A" stroke-width="2.4"/>
  <image href="/img/logo-unjani.png" x="24" y="19" width="32" height="32" preserveAspectRatio="xMidYMid meet" clip-path="url(#rodaPointerLogoClip)"/>
  <path d="M24 14C30 9.8 35.2 8.4 40 8.4V18C35 18 30.2 20.6 26.2 25.2 22.6 29.4 20.4 35 20.2 41.2 22.6 31.4 28.8 23.2 38.6 19.2Z" fill="rgba(255,255,255,.35)"/>
    </svg>`;

  const hub = el('div', 'roda-hub');
  const hubLogo = el('img', 'roda-hub-logo');
  hubLogo.src = '/img/logo-unjani.png';
  hubLogo.alt = '';
  hubLogo.width = 512;
  hubLogo.height = 512;
  hubLogo.setAttribute('aria-hidden', 'true');
  hubLogo.draggable = false;
  hub.append(hubLogo);

  const ringOne = el('span', 'roda-ring');
  const ringTwo = el('span', 'roda-ring roda-ring--late');
  const ringThree = el('span', 'roda-ring roda-ring--late');

  const sparkField = el('div', 'roda-sparks');
  const sparks = Array.from({ length: SPARK_COUNT }, (_, index) => {
    const spark = el('span', `roda-spark${index % 3 === 1 ? ' roda-spark--dot' : ''}`);
    sparkField.append(spark);
    return { node: spark, index };
  });

  const plaque = el('div', 'roda-plaque');
  const crest = rosetteBadge('roda-plaque-crest');
  const kicker = el('p', 'roda-plaque-kicker', 'Hasil Undian');
  const unit = el('h3', 'roda-plaque-unit');
  const rule = el('span', 'roda-plaque-rule');
  const prize = el('p', 'roda-plaque-prize');
  plaque.append(crest, kicker, unit, rule, prize);

  stage.append(canvas, ringOne, ringTwo, ringThree, sparkField, pointer, hub, plaque);
  frameEl.append(rail, stage);
  wrapper.append(frameEl);
  root.replaceChildren(wrapper);

  const frontPage = document.querySelector('.front-page') || document.body;
  const screenRays = el('div', 'roda-screen-rays');
  screenRays.setAttribute('aria-hidden', 'true');
  document.querySelectorAll('.roda-screen-rays').forEach((node) => node.remove());
  frontPage.append(screenRays);
  frontPage.classList.add('is-roda-stage');

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung canvas 2D.');

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let cssSize = 1;
  let dpr = 1;
  let radius = 1;
  let centerX = 0;
  let centerY = 0;
  let rotation = -Math.PI / 2;
  let segmentCount = 9;
  let total = 9;
  let drawn = 0;
  let pendingSegments = null;
  let raf = 0;
  let lastFrame = 0;
  let lastRotation = rotation;
  let visible = true;
  let spinState = null;
  let revealState = null;
  let speedBoost = 0;
  let destroyed = false;
  let wasAnticipated = false;
  let resultHadiahLabel = '';
  const resizeDisconnects = [];
  let settleTimer = 0;
  let intersectionObserver = null;

  const visibilityHandler = () => {
    if (document.hidden) {
      stopLoop();
    } else if (visible) {
      startLoop();
    }
  };

  function prefersReducedMotion() {
    return motionQuery.matches;
  }

  function layoutStage() {
    if (destroyed || !wrapper.isConnected) return;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const wrapRect = wrapper.getBoundingClientRect();
    if (wrapRect.width <= 0 || wrapRect.height <= 0) return;
    const header = document.querySelector('.front-header');
    const panel = document.querySelector('.control-panel');
    const footer = document.querySelector('.front-footer');
    const cx = wrapRect.left + wrapRect.width / 2;
    const cy = wrapRect.top + wrapRect.height / 2;
    const pagePad = clamp(vw * 0.04, 20, 56);
    let left = pagePad;
    let right = vw - pagePad;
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
    left = Math.min(left, cx - 80);
    right = Math.max(right, cx + 80);
    top = Math.min(top, cy - 80);
    bottom = Math.max(bottom, cy + 80);
    const safeW = Math.max(200, right - left);
    const safeH = Math.max(220, bottom - top);
    const size = Math.max(220, Math.min(safeW, safeH - RAIL_HEIGHT - FRAME_GAP));
    frameEl.style.left = `${Math.round(left - wrapRect.left)}px`;
    frameEl.style.top = `${Math.round(top - wrapRect.top)}px`;
    frameEl.style.width = `${Math.round(safeW)}px`;
    frameEl.style.height = `${Math.round(safeH)}px`;
    stage.style.width = `${Math.round(size)}px`;
    stage.style.height = `${Math.round(size)}px`;
    resizeCanvas();
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const measured = Math.min(bounds.width, bounds.height);
    if (measured <= 0) return;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (Math.abs(measured - cssSize) < 0.5 && nextDpr === dpr) {
      draw(performance.now());
      return;
    }
    cssSize = measured;
    dpr = nextDpr;
    canvas.width = Math.max(1, Math.round(measured * dpr));
    canvas.height = Math.max(1, Math.round(measured * dpr));
    centerX = cssSize / 2;
    centerY = cssSize / 2;
    radius = cssSize * 0.46;
    draw(performance.now());
  }

  function revealProgress(now) {
    if (!revealState || revealState.duration <= 0) return 1;
    return clamp((now - revealState.start) / revealState.duration, 0, 1);
  }

  function drawGround() {
    const shadowY = centerY + radius * 0.98;
    const shadow = ctx.createRadialGradient(centerX, shadowY, 0, centerX, shadowY, radius * 0.98);
    shadow.addColorStop(0, 'rgba(6, 46, 27, 0.2)');
    shadow.addColorStop(0.62, 'rgba(6, 46, 27, 0.08)');
    shadow.addColorStop(1, 'rgba(6, 46, 27, 0)');
    ctx.save();
    ctx.translate(centerX, shadowY);
    ctx.scale(1, 0.2);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.98, 0, TAU);
    ctx.fillStyle = shadow;
    ctx.fill();
    ctx.restore();
  }

  function drawHalo(energy) {
    const intensity = 0.08 + energy * 0.34;
    const halo = ctx.createRadialGradient(
      centerX,
      centerY,
      radius * 0.94,
      centerX,
      centerY,
      radius * 1.085
    );
    halo.addColorStop(0, `rgba(245, 197, 24, ${intensity})`);
    halo.addColorStop(0.52, `rgba(245, 197, 24, ${intensity * 0.4})`);
    halo.addColorStop(1, 'rgba(245, 197, 24, 0)');
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.085, 0, TAU);
    ctx.fillStyle = halo;
    ctx.fill();
  }

  function drawSegmentLabel(index, step, segRadius, mainSize, subSize) {
    const middle = rotation - Math.PI / 2 + index * step + step / 2;
    const isGreen = index % 2 === 0;
    const ink = isGreen ? '#F8F0D8' : INK;
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(middle);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.font = `700 ${mainSize}px Sora, "DM Sans", sans-serif`;
    ctx.fillText('MOBIL', segRadius * 0.9, -mainSize * 0.26);
    ctx.font = `600 ${subSize}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillText(`HADIAH ${String(index + 1).padStart(2, '0')}`, segRadius * 0.9, mainSize * 0.7);
    ctx.restore();
  }

  function drawWheel(now, energy) {
    const step = TAU / segmentCount;
    const segRadius = radius * 0.84;
    const outerGlow = 0.9 + energy * 0.1;

    ctx.save();
    ctx.shadowColor = 'rgba(6, 46, 27, 0.28)';
    ctx.shadowBlur = radius * 0.14;
    ctx.shadowOffsetY = radius * 0.075;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, TAU);
    const outerRim = ctx.createLinearGradient(
      centerX - radius,
      centerY - radius,
      centerX + radius,
      centerY + radius
    );
    outerRim.addColorStop(0, PALETTE.rimLight);
    outerRim.addColorStop(0.26, PALETTE.rim);
    outerRim.addColorStop(0.56, PALETTE.rimDark);
    outerRim.addColorStop(0.78, PALETTE.rim);
    outerRim.addColorStop(1, PALETTE.gold2);
    ctx.fillStyle = outerRim;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, segRadius, 0, TAU);
    ctx.clip();

    for (let index = 0; index < segmentCount; index += 1) {
      const start = rotation - Math.PI / 2 + index * step;
      const end = start + step;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, segRadius + 1, start, end);
      ctx.closePath();
      const gradient = ctx.createLinearGradient(
        centerX - segRadius * 0.72,
        centerY - segRadius * 0.72,
        centerX + segRadius * 0.72,
        centerY + segRadius * 0.72
      );
      if (index % 2 === 0) {
        gradient.addColorStop(0, PALETTE.green0);
        gradient.addColorStop(0.5, PALETTE.green1);
        gradient.addColorStop(1, PALETTE.green2);
      } else {
        gradient.addColorStop(0, PALETTE.gold0);
        gradient.addColorStop(0.5, PALETTE.gold1);
        gradient.addColorStop(1, '#C49010');
      }
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.lineWidth = Math.max(1, radius * 0.006);
      ctx.strokeStyle = 'rgba(4, 31, 18, 0.34)';
      ctx.stroke();
    }

    const shade = ctx.createRadialGradient(
      centerX,
      centerY,
      segRadius * 0.24,
      centerX,
      centerY,
      segRadius
    );
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    shade.addColorStop(0.66, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    ctx.beginPath();
    ctx.arc(centerX, centerY, segRadius, 0, TAU);
    ctx.fillStyle = shade;
    ctx.fill();

    const mainSize = clamp(radius * 0.12, 13, 48);
    const subSize = clamp(radius * 0.044, 8, 17);
    for (let index = 0; index < segmentCount; index += 1) {
      drawSegmentLabel(index, step, segRadius, mainSize, subSize);
    }

    const gloss = ctx.createLinearGradient(
      centerX - segRadius,
      centerY - segRadius,
      centerX + segRadius * 0.25,
      centerY + segRadius * 0.35
    );
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.21)');
    gloss.addColorStop(0.42, 'rgba(255, 255, 255, 0.03)');
    gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.beginPath();
    ctx.arc(centerX, centerY, segRadius, 0, TAU);
    ctx.fillStyle = gloss;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.93, 0, TAU);
    ctx.lineWidth = radius * 0.14;
    const rimGradient = ctx.createLinearGradient(
      centerX - radius,
      centerY - radius,
      centerX + radius,
      centerY + radius
    );
    rimGradient.addColorStop(0, PALETTE.rimLight);
    rimGradient.addColorStop(0.28, PALETTE.rim);
    rimGradient.addColorStop(0.6, PALETTE.rimDark);
    rimGradient.addColorStop(0.8, PALETTE.rim);
    rimGradient.addColorStop(1, PALETTE.gold2);
    ctx.strokeStyle = rimGradient;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.997, 0, TAU);
    ctx.lineWidth = Math.max(1.5, radius * 0.016);
    ctx.strokeStyle = 'rgba(6, 46, 27, 0.72)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(centerX, centerY, segRadius, 0, TAU);
    ctx.lineWidth = Math.max(1, radius * 0.012);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
    ctx.stroke();
    ctx.restore();

    const bulbCount = Math.max(18, segmentCount * 3);
    const bulbRadius = radius * 0.935;
    const bulbSize = Math.max(1.7, radius * 0.015);
    for (let index = 0; index < bulbCount; index += 1) {
      const angle = rotation - Math.PI / 2 + (index * TAU) / bulbCount;
      const bulbX = centerX + Math.cos(angle) * bulbRadius;
      const bulbY = centerY + Math.sin(angle) * bulbRadius;
      const chase = energy > 0.02 ? 0.5 + 0.5 * Math.sin(now / 88 - index * 0.82) : 0.5;
      const lit = clamp(0.58 + chase * 0.42 * Math.min(1, energy * 1.35), 0, 1);
      const dot = bulbSize * (0.92 + chase * 0.18 * energy);
      ctx.beginPath();
      ctx.arc(bulbX, bulbY, dot * 1.65, 0, TAU);
      ctx.fillStyle = 'rgba(6, 46, 27, 0.82)';
      ctx.fill();
      if (energy > 0.05) {
        ctx.beginPath();
        ctx.arc(bulbX, bulbY, dot * (2.2 + chase * 1.1), 0, TAU);
        ctx.fillStyle = `rgba(253, 230, 138, ${0.1 + chase * 0.22 * energy})`;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(bulbX, bulbY, dot, 0, TAU);
      ctx.fillStyle = `rgb(255, ${Math.round(226 + lit * 22)}, ${Math.round(138 + lit * 72)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bulbX - dot * 0.28, bulbY - dot * 0.3, dot * 0.36, 0, TAU);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.45 + lit * 0.35})`;
      ctx.fill();
    }

    const centerDisc = radius * 0.22;
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, centerDisc, 0, TAU);
    ctx.fillStyle = GREEN_DEEP;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, radius * 0.014);
    ctx.strokeStyle = 'rgba(245, 197, 24, 0.75)';
    ctx.stroke();
    ctx.restore();

    if (energy > 0.06) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 1.045, -2.1, -0.6);
      ctx.lineWidth = Math.max(1.5, radius * 0.012);
      ctx.strokeStyle = `rgba(253, 230, 138, ${0.12 + energy * 0.42})`;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 1.075, 0.35, 1.25);
      ctx.lineWidth = Math.max(1, radius * 0.008);
      ctx.strokeStyle = `rgba(245, 197, 24, ${0.08 + energy * 0.28})`;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, segRadius * 0.8, -2.5, -1.7);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, radius * 0.034);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.3 * outerGlow})`;
    ctx.stroke();
    ctx.restore();
  }

  function drawRevealGlow(now) {
    if (!revealState || revealState.duration <= 0) return;
    const progress = revealProgress(now);
    if (progress <= 0 || progress >= 1) return;
    const eased = easeOutCubic(progress);
    const glow = ctx.createRadialGradient(centerX, centerY, radius * 0.72, centerX, centerY, radius * 1.085);
    glow.addColorStop(0, `rgba(245, 197, 24, ${0.22 * (1 - eased)})`);
    glow.addColorStop(1, 'rgba(245, 197, 24, 0)');
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.085, 0, TAU);
    ctx.fillStyle = glow;
    ctx.fill();
  }

  function draw(now) {
    if (!ctx || cssSize <= 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);
    const rev = revealState ? revealProgress(now) : 1;
    const revealEnergy = revealState && rev < 1 ? 1 - rev : 0;
    const energy = clamp(Math.max(speedBoost, revealEnergy), 0, 1);
    drawGround();
    drawHalo(energy);
    drawWheel(now, energy);
    drawRevealGlow(now);
  }

  function shouldRun() {
    return !destroyed && visible && wrapper.isConnected && !document.hidden;
  }

  function startLoop() {
    if (raf || destroyed) return;
    lastFrame = performance.now();
    raf = window.requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    if (spinState) {
      if (spinState.paused) {
        lastFrame = now;
        lastRotation = rotation;
        draw(now);
        return;
      }
      const elapsed = now - spinState.start;
      const progress = clamp(elapsed / Math.max(1, spinState.duration), 0, 1);
      if (elapsed < spinState.charge) {
        const chargeProgress = easeOutCubic(elapsed / Math.max(1, spinState.charge));
        rotation = spinState.startRotation - spinState.chargeAngle * chargeProgress;
      } else {
        const spinProgress = clamp(
          (elapsed - spinState.charge) / Math.max(1, spinState.duration - spinState.charge),
          0,
          1
        );
        rotation =
          spinState.afterChargeRotation +
          (spinState.targetRotation - spinState.afterChargeRotation) * spinEase(spinProgress);
      }
      const instantSpeed = Math.abs(rotation - lastRotation) / dt;
      const direction = Math.sign(rotation - lastRotation) || 1;
      drivePointer(now, instantSpeed, direction);
      speedBoost += (Math.min(1, instantSpeed / 18) - speedBoost) * Math.min(1, dt * 8);
      if (progress >= 1 && !spinState.resolved) {
        spinState.resolved = true;
        rotation = spinState.targetRotation;
        wrapper.classList.remove('is-spinning');
        pointer.style.transform = '';
        playCue('lock');
        const resolve = spinState.resolve;
        spinState = null;
        speedBoost = 0;
        if (typeof resolve === 'function') resolve();
      }
    } else {
      speedBoost += (0 - speedBoost) * Math.min(1, dt * 6);
      if (speedBoost < 0.01) speedBoost = 0;
    }

    lastRotation = rotation;
    draw(now);

    const revealActive =
      Boolean(revealState) && now - revealState.start < revealState.duration + 420;
    if (revealState && !revealActive) revealState = null;
    if (shouldRun() && (spinState || revealActive || speedBoost > 0.01)) {
      raf = window.requestAnimationFrame(frame);
    }
  }

  function drivePointer(now, instantSpeed, direction) {
    if (!pointer) return;
    const seconds = now / 1000;
    const speed = clamp(instantSpeed / 9, 0, 1);
    const phase = seconds * 19 + rotation * 1.6;
    const tilt =
      direction * (1.1 + 2.6 * speed) +
      Math.sin(phase) * (2.2 + 3.6 * speed) +
      Math.sin(seconds * 7.4 - rotation * 0.9) * (1.1 + 1.2 * speed);
    const lift = (0.5 + 0.5 * Math.sin(phase + 0.8)) * (0.5 + 1.6 * speed);
    const sway = Math.sin(seconds * 4.3 + rotation * 0.35) * (0.35 + 0.5 * speed);
    pointer.style.transform = `translateX(calc(-50% + ${sway.toFixed(2)}%)) translateY(${(-lift).toFixed(2)}%) rotate(${tilt.toFixed(2)}deg)`;
  }

  function clearPlaque() {
    unit.replaceChildren();
    prize.textContent = '';
    kicker.textContent = 'Hasil Undian';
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

  function pause() {
    if (!spinState || spinState.paused || spinState.resolved) return false;
    spinState.paused = true;
    spinState.pausedAt = performance.now();
    stopCues();
    stopLoop();
    pauseStageAnimations();
    return true;
  }

  function resume() {
    if (!spinState || !spinState.paused || spinState.resolved) return false;
    const now = performance.now();
    spinState.start += now - spinState.pausedAt;
    spinState.paused = false;
    spinState.pausedAt = 0;
    const elapsed = now - spinState.start;
    const progress = clamp(elapsed / Math.max(1, spinState.duration), 0, 1);
    const remaining = Math.max(120, spinState.duration - elapsed);
    playCue('rodaSpin', {
      durationMs: remaining,
      chargeMs: 0,
      slow: spinState.slow,
      resume: true,
      startProgress: progress
    });
    lastFrame = now;
    lastRotation = rotation;
    resumeStageAnimations();
    startLoop();
    return true;
  }

  function updateRail() {
    railCount.textContent = String(Math.max(1, total - drawn));
  }

  function reset() {
    stopCues();
    pointer.style.transform = '';
    resultHadiahLabel = '';
    if (spinState) {
      const resolve = spinState.resolve;
      spinState = null;
      if (typeof resolve === 'function') resolve();
    }
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
    screenRays.classList.remove('is-revealed');
    revealState = null;
    wasAnticipated = false;
    wrapper.classList.remove('is-spinning', 'is-revealed');
    clearPlaque();
    speedBoost = 0;
    stopLoop();
    if (pendingSegments !== null) {
      segmentCount = pendingSegments;
      pendingSegments = null;
    }
    updateRail();
    layoutStage();
    draw(performance.now());
  }

  function setState(state) {
    total = Math.max(1, Number(state?.total) || 9);
    drawn = clamp(Number(state?.drawn) || 0, 0, total);
    const remaining = Math.max(1, total - drawn);
    updateRail();
    if (remaining !== segmentCount) {
      if (!spinState && !revealState && !wrapper.classList.contains('is-revealed')) {
        segmentCount = remaining;
        pendingSegments = null;
        layoutStage();
        draw(performance.now());
      } else {
        pendingSegments = remaining;
      }
    }
  }

  function anticipate({ durationMs = 3600 } = {}) {
    if (spinState) return Promise.resolve();
    if (pendingSegments !== null) {
      segmentCount = pendingSegments;
      pendingSegments = null;
    }
    layoutStage();
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
    screenRays.classList.remove('is-revealed');
    wrapper.classList.remove('is-revealed');
    clearPlaque();
    revealState = null;
    wasAnticipated = false;
    startLoop();

    const safeDuration = Math.max(1, Number(durationMs) || 4300);
    const step = TAU / segmentCount;
    const chosen = randomInt(segmentCount);
    resultHadiahLabel = `HADIAH ${String(chosen + 1).padStart(2, '0')}`;
    const landing = normalizeAngle(-(chosen + 0.5) * step);
    const current = normalizeAngle(rotation);
    const landingDelta = normalizeAngle(landing - current);
    const turns = slow ? 14 + randomInt(3) : 7 + randomInt(2);
    const targetRotation = rotation + turns * TAU + landingDelta;
    const charge = slow ? 620 : Math.min(520, safeDuration * 0.14);

    wrapper.classList.add('is-spinning');
    playCue('rodaSpin', { durationMs: safeDuration, chargeMs: charge, slow });
    pointer.style.transform = '';
    animate(
      hub,
      [
        { transform: 'translate(-50%, -50%) scale(1)', offset: 0, easing: EASE.inOut },
        { transform: 'translate(-50%, -50%) scale(1.07)', offset: 0.32, easing: EASE.out },
        { transform: 'translate(-50%, -50%) scale(0.985)', offset: 0.68, easing: EASE.inOut },
        { transform: 'translate(-50%, -50%) scale(1)', offset: 1 }
      ],
      { duration: Math.min(800, safeDuration) }
    );
    animate(
      screenRays,
      [
        { opacity: 0, transform: 'rotate(-10deg) scale(0.82)', offset: 0, easing: EASE.inOut },
        { opacity: 0.52, transform: 'rotate(2deg) scale(1)', offset: 0.12, easing: EASE.out },
        { opacity: 0.84, transform: 'rotate(24deg) scale(1.12)', offset: 0.56, easing: EASE.inOut },
        { opacity: 0.7, transform: 'rotate(44deg) scale(1.1)', offset: 1 }
      ],
      { duration: safeDuration }
    );

    return new Promise((resolve) => {
      spinState = {
        start: performance.now(),
        duration: safeDuration,
        charge,
        chargeAngle: 0.16,
        startRotation: rotation,
        afterChargeRotation: rotation - 0.16,
        targetRotation,
        paused: false,
        pausedAt: 0,
        slow,
        resolve: () => {
          wasAnticipated = true;
          resolve();
        },
        resolved: false
      };
    });
  }

  async function reveal(winner, { durationMs = 1400 } = {}) {
    if (spinState) {
      const resolve = spinState.resolve;
      spinState = null;
      wrapper.classList.remove('is-spinning');
      if (typeof resolve === 'function') resolve();
    }
    const words = setMaskedWords(unit, winner.unit);
    prize.textContent = winner.label;
    kicker.textContent = resultHadiahLabel
      ? `Hasil Undian \u00b7 ${resultHadiahLabel}`
      : 'Hasil Undian';
    const safeDuration = Math.max(0, Number(durationMs) || 0);
    layoutStage();

    if (safeDuration <= 0) {
      playCue('chime');
      cancelAnimations(wrapper);
      cancelAnimations(screenRays);
      revealState = null;
      wasAnticipated = false;
      wrapper.classList.remove('is-spinning');
      wrapper.classList.add('is-revealed');
      screenRays.classList.add('is-revealed');
      speedBoost = 0;
      stopLoop();
      draw(performance.now());
      return;
    }

    const total = Math.max(900, safeDuration);
    const was = wasAnticipated;
    revealState = { start: performance.now(), duration: total };
    playCue('reveal');
    startLoop();
    const runs = [];
    const size = cssSize || 600;

    runs.push(
      animate(
        screenRays,
        [
          {
            opacity: was ? 0.7 : 0,
            transform: was ? 'rotate(44deg) scale(1.1)' : 'rotate(-10deg) scale(0.82)',
            offset: 0,
            easing: EASE.out
          },
          { opacity: 1, transform: 'rotate(58deg) scale(1.16)', offset: 0.28, easing: EASE.inOut },
          { opacity: 0.82, transform: 'rotate(74deg) scale(1.12)', offset: 0.64, easing: EASE.inOut },
          { opacity: 0.58, transform: 'rotate(86deg) scale(1.08)', offset: 1 }
        ],
        { duration: total * 0.86 }
      )
    );

    runs.push(
      animate(
        pointer,
        [
          { transform: 'translateX(-50%) translateY(0) rotate(0deg)', offset: 0, easing: EASE.out },
          { transform: 'translateX(-50%) translateY(-8%) rotate(-7deg)', offset: 0.18, easing: EASE.spring },
          { transform: 'translateX(-50%) translateY(2%) rotate(2deg)', offset: 0.58, easing: EASE.inOut },
          { transform: 'translateX(-50%) translateY(0) rotate(0deg)', offset: 1 }
        ],
        { duration: total * 0.52 }
      )
    );

    runs.push(
      animate(
        hub,
        [
          { transform: 'translate(-50%, -50%) scale(1)', offset: 0, easing: EASE.out },
          { transform: 'translate(-50%, -50%) scale(1.16)', offset: 0.32, easing: EASE.out },
          { transform: 'translate(-50%, -50%) scale(0.98)', offset: 0.66, easing: EASE.inOut },
          { transform: 'translate(-50%, -50%) scale(1.035)', offset: 0.82, easing: EASE.spring },
          { transform: 'translate(-50%, -50%) scale(1)', offset: 1 }
        ],
        { duration: total * 0.6 }
      )
    );

    runs.push(
      animate(
        plaque,
        [
          { opacity: 0, transform: 'translate(-50%, 32px) scale(0.95)', offset: 0, easing: EASE.soft },
          { opacity: 1, transform: 'translate(-50%, -5px) scale(1.015)', offset: 0.62, easing: EASE.inOut },
          { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 1 }
        ],
        { duration: total * 0.56, delay: total * 0.12 }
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
        { duration: total * 0.28, delay: total * 0.3, easing: EASE.spring }
      )
    );

    runs.push(
      animate(
        kicker,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: total * 0.24, delay: total * 0.34, easing: EASE.out }
      )
    );

    const wordStep = words.length > 1 ? Math.min(total * 0.04, (total * 0.2) / (words.length - 1)) : 0;
    words.forEach((word, index) => {
      runs.push(
        animate(
          word,
          [
            { transform: 'translateY(120%) rotate(2deg)', offset: 0, easing: EASE.soft },
            { transform: 'translateY(-8%) rotate(-1deg)', offset: 0.78, easing: EASE.inOut },
            { transform: 'translateY(0) rotate(0deg)', offset: 1 }
          ],
          { duration: total * 0.34, delay: total * 0.36 + index * wordStep }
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
        { duration: total * 0.28, delay: total * 0.52, easing: EASE.out }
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
        { duration: total * 0.28, delay: total * 0.64, easing: EASE.spring }
      )
    );

    for (const [node, delay, spread] of [
      [ringOne, 0.08, 2.1],
      [ringTwo, 0.24, 2.6],
      [ringThree, 0.4, 3.1]
    ]) {
      runs.push(
        animate(
          node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) scale(0.72)' },
            { opacity: 0.92, transform: 'translate(-50%, -50%) scale(0.96)', offset: 0.2 },
            { opacity: 0, transform: `translate(-50%, -50%) scale(${spread})` }
          ],
          { duration: total * 0.55, delay: total * delay, easing: EASE.out }
        )
      );
    }

    sparks.forEach((spark) => {
      const angle = (spark.index / SPARK_COUNT) * TAU + 0.28;
      const reach = size * (0.34 + (spark.index % 5) * 0.055);
      const dx = Math.cos(angle) * reach;
      const dy = Math.sin(angle) * reach;
      runs.push(
        animate(
          spark.node,
          [
            { opacity: 0, transform: 'translate(-50%, -50%) translate(0px, 0px) scale(0.35) rotate(0deg)' },
            {
              opacity: 1,
              transform: `translate(-50%, -50%) translate(${dx * 0.6}px, ${dy * 0.6}px) scale(1.05) rotate(${80 + spark.index * 15}deg)`,
              offset: 0.36
            },
            {
              opacity: 0,
              transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.4) rotate(${180 + spark.index * 15}deg)`
            }
          ],
          {
            duration: total * (0.52 + (spark.index % 3) * 0.07),
            delay: total * (0.06 + (spark.index % 6) * 0.024),
            easing: EASE.out
          }
        )
      );
    });

    await Promise.all(runs);
    revealState = null;
    wasAnticipated = false;
    speedBoost = 0;
    wrapper.classList.remove('is-spinning');
    wrapper.classList.add('is-revealed');
    screenRays.classList.add('is-revealed');
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
    stopLoop();
    draw(performance.now());
  }

  function destroy() {
    stopCues();
    destroyed = true;
    stopLoop();
    window.clearTimeout(settleTimer);
    wrapper.removeEventListener('animationend', layoutStage);
    for (const disconnect of resizeDisconnects) disconnect();
    window.removeEventListener('resize', layoutStage);
    document.removeEventListener('visibilitychange', visibilityHandler);
    if (intersectionObserver) intersectionObserver.disconnect();
    if (spinState) {
      const resolve = spinState.resolve;
      spinState = null;
      if (typeof resolve === 'function') resolve();
    }
    cancelAnimations(wrapper);
    cancelAnimations(screenRays);
    screenRays.remove();
    frontPage.classList.remove('is-roda-stage');
  }

  layoutStage();
  wrapper.addEventListener('animationend', layoutStage);
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => layoutStage()).catch(() => {});
  }
  window.requestAnimationFrame(() => layoutStage());
  settleTimer = window.setTimeout(layoutStage, 1150);
  for (const node of [
    wrapper,
    document.querySelector('.control-panel'),
    document.querySelector('.front-header'),
    document.querySelector('.front-footer')
  ]) {
    if (node) resizeDisconnects.push(resizeObserver(node, layoutStage));
  }
  window.addEventListener('resize', layoutStage);

  if (typeof IntersectionObserver === 'function') {
    intersectionObserver = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) {
        startLoop();
      } else {
        stopLoop();
      }
    });
    intersectionObserver.observe(wrapper);
  }

  document.addEventListener('visibilitychange', visibilityHandler);
  updateRail();
  startLoop();
  draw(performance.now());

  return {
    setState,
    anticipate,
    reveal,
    reset,
    pause,
    resume,
    resultLabel: () => resultHadiahLabel,
    refresh() {
      layoutStage();
    },
    destroy
  };
}
