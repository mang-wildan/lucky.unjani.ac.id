import { el, randomInt, resizeObserver } from './_shared.js';

const TAU = Math.PI * 2;
const INK = '#062E1B';
const GREEN_DEEP = '#082F1B';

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

export function createStage(root) {
  const wrapper = el('div', 'vm vm-roda');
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
        <linearGradient id="rodaPointerLeaf" x1="27" y1="15" x2="55" y2="56" gradientUnits="userSpaceOnUse">
          <stop stop-color="#FDF3C8"/>
          <stop offset="0.55" stop-color="#E2B22B"/>
          <stop offset="1" stop-color="#9F7606"/>
        </linearGradient>
      </defs>
      <path d="M40 102 14 42C9.7 33.8 12 24 19 17.2 25.3 11 32.2 8 40 8s14.7 3 21 9.2c7 6.8 9.3 16.6 5 24.8L40 102Z" fill="url(#rodaPointerGold)" stroke="#6D4F06" stroke-width="2"/>
      <circle cx="40" cy="35" r="17" fill="#0B3A23" stroke="#FDE68A" stroke-width="2"/>
      <path d="M40 23.5 44.8 32.8 55 34.4 47.5 41.5 49.4 51.5 40 46.6 30.6 51.5 32.5 41.5 25 34.4 35.2 32.8 40 23.5Z" fill="url(#rodaPointerLeaf)"/>
      <path d="M24 14C30 9.8 35.2 8.4 40 8.4V18C35 18 30.2 20.6 26.2 25.2 22.6 29.4 20.4 35 20.2 41.2 22.6 31.4 28.8 23.2 38.6 19.2Z" fill="rgba(255,255,255,.35)"/>
    </svg>`;

  const hub = el('div', 'roda-hub');
  hub.innerHTML = `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="27" stroke="rgba(253,230,138,.5)" stroke-width="1.2"/>
      <path d="M32 11 37.3 23.4 51 24.8 40.8 34.4 43.6 48 32 40.8 20.4 48 23.2 34.4 13 24.8 26.7 23.4 32 11Z" fill="#F5C518" stroke="#FDE68A" stroke-width="1"/>
      <circle cx="32" cy="32" r="6.5" fill="#0B3A23" stroke="#FDE68A" stroke-width="1.2"/>
      <circle cx="32" cy="32" r="2.1" fill="#FDE68A"/>
    </svg>`;

  const plaque = el('div', 'roda-plaque');
  const kicker = el('p', 'roda-plaque-kicker', 'Hasil Undian');
  const unit = el('h3', 'roda-plaque-unit');
  const prize = el('p', 'roda-plaque-prize');
  plaque.append(kicker, unit, prize);

  stage.append(canvas, pointer, hub, plaque);
  wrapper.append(stage);
  root.replaceChildren(wrapper);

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
  let raf = 0;
  let lastFrame = 0;
  let lastRotation = rotation;
  let visible = true;
  let spinState = null;
  let revealState = null;
  let speedBoost = 0;
  let destroyed = false;
  let resizeDisconnect = () => {};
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

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const measured = Math.min(bounds.width, bounds.height);
    if (measured <= 0) return;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (Math.abs(measured - cssSize) < 0.5 && nextDpr === dpr) return;
    cssSize = measured;
    dpr = nextDpr;
    canvas.width = Math.max(1, Math.round(measured * dpr));
    canvas.height = Math.max(1, Math.round(measured * dpr));
    radius = cssSize * 0.35;
    centerX = cssSize / 2;
    centerY = cssSize * 0.39;
    draw(performance.now());
  }

  function drawGround() {
    const shadowY = centerY + radius * 1.12;
    const shadow = ctx.createRadialGradient(
      centerX,
      shadowY,
      0,
      centerX,
      shadowY,
      radius * 1.15
    );
    shadow.addColorStop(0, 'rgba(6, 46, 27, 0.2)');
    shadow.addColorStop(0.6, 'rgba(6, 46, 27, 0.08)');
    shadow.addColorStop(1, 'rgba(6, 46, 27, 0)');
    ctx.save();
    ctx.translate(centerX, shadowY);
    ctx.scale(1, 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, TAU);
    ctx.fillStyle = shadow;
    ctx.fill();
    ctx.restore();
  }

  function drawHalo(now) {
    const idlePulse = 0.5 + 0.5 * Math.sin(now / 1500);
    const intensity = 0.12 + speedBoost * 0.26 + idlePulse * 0.035;
    const halo = ctx.createRadialGradient(
      centerX,
      centerY,
      radius * 0.94,
      centerX,
      centerY,
      radius * 1.34
    );
    halo.addColorStop(0, `rgba(245, 197, 24, ${intensity})`);
    halo.addColorStop(0.45, `rgba(245, 197, 24, ${intensity * 0.42})`);
    halo.addColorStop(1, 'rgba(245, 197, 24, 0)');
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.34, 0, TAU);
    ctx.fillStyle = halo;
    ctx.fill();
  }

  function drawSegmentLabel(index, step, segRadius, fontSize) {
    const middle = rotation - Math.PI / 2 + index * step + step / 2;
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(middle);
    ctx.font = `700 ${fontSize}px Sora, "DM Sans", sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = index % 2 === 0 ? '#F8F0D8' : INK;
    ctx.fillText('MOBIL', segRadius * 0.9, 0);
    ctx.restore();
  }

  function drawWheel(now) {
    const step = TAU / segmentCount;
    const segRadius = radius * 0.84;
    const outerGlow = 0.9 + 0.1 * Math.sin(now / 1100);

    ctx.save();
    ctx.shadowColor = 'rgba(6, 46, 27, 0.28)';
    ctx.shadowBlur = radius * 0.16;
    ctx.shadowOffsetY = radius * 0.09;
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
        gradient.addColorStop(1, PALETTE.gold2);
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

    const fontSize = Math.max(9, Math.min(30, radius * 0.15));
    for (let index = 0; index < segmentCount; index += 1) {
      drawSegmentLabel(index, step, segRadius, fontSize);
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

    const studs = Math.max(segmentCount, 1);
    for (let index = 0; index < studs; index += 1) {
      const angle = rotation - Math.PI / 2 + index * step;
      const studX = centerX + Math.cos(angle) * radius * 0.93;
      const studY = centerY + Math.sin(angle) * radius * 0.93;
      ctx.beginPath();
      ctx.arc(studX, studY, Math.max(1.8, radius * 0.02), 0, TAU);
      ctx.fillStyle = 'rgba(6, 46, 27, 0.82)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(studX - radius * 0.004, studY - radius * 0.004, Math.max(1, radius * 0.008), 0, TAU);
      ctx.fillStyle = 'rgba(255, 246, 206, 0.9)';
      ctx.fill();
    }

    const centerDisc = radius * 0.26;
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, centerDisc, 0, TAU);
    ctx.fillStyle = GREEN_DEEP;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, radius * 0.014);
    ctx.strokeStyle = 'rgba(245, 197, 24, 0.75)';
    ctx.stroke();
    ctx.restore();

    if (speedBoost > 0.06) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 1.045, -2.1, -0.6);
      ctx.lineWidth = Math.max(1.5, radius * 0.012);
      ctx.strokeStyle = `rgba(253, 230, 138, ${0.12 + speedBoost * 0.42})`;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 1.075, 0.35, 1.25);
      ctx.lineWidth = Math.max(1, radius * 0.008);
      ctx.strokeStyle = `rgba(245, 197, 24, ${0.08 + speedBoost * 0.28})`;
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

  function drawRevealPulse(now) {
    if (!revealState || revealState.duration <= 0) return;
    const progress = (now - revealState.start) / revealState.duration;
    if (progress < 0 || progress > 1) return;
    const eased = easeOutCubic(progress);
    const alpha = (1 - progress) * 0.58;
    for (const delay of [0, 0.18]) {
      const local = (progress - delay) / (1 - delay);
      if (local < 0 || local > 1) continue;
      const localEased = easeOutCubic(local);
      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * (0.98 + localEased * 0.42), 0, TAU);
      ctx.lineWidth = Math.max(2, radius * 0.018 * (1 - local * 0.5));
      ctx.strokeStyle = `rgba(253, 230, 138, ${alpha * (1 - delay)})`;
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    const glow = ctx.createRadialGradient(centerX, centerY, radius * 0.4, centerX, centerY, radius * 1.35);
    glow.addColorStop(0, `rgba(245, 197, 24, ${0.16 * (1 - eased)})`);
    glow.addColorStop(1, 'rgba(245, 197, 24, 0)');
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.35, 0, TAU);
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.restore();
  }

  function draw(now) {
    if (!ctx || cssSize <= 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);
    drawGround();
    drawHalo(now);
    drawWheel(now);
    drawRevealPulse(now);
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
      const progress = Math.min(1, (now - spinState.start) / spinState.duration);
      rotation =
        spinState.startRotation +
        (spinState.targetRotation - spinState.startRotation) * spinEase(progress);
      const instantSpeed = Math.abs(rotation - lastRotation) / dt;
      speedBoost += (Math.min(1, instantSpeed / 18) - speedBoost) * Math.min(1, dt * 8);
      if (progress >= 1 && !spinState.resolved) {
        spinState.resolved = true;
        rotation = spinState.targetRotation;
        wrapper.classList.remove('is-spinning');
        const resolve = spinState.resolve;
        spinState = null;
        speedBoost = 0;
        if (typeof resolve === 'function') resolve();
      }
    } else if (!revealState && !prefersReducedMotion()) {
      rotation += dt * 0.035;
      speedBoost += (0 - speedBoost) * Math.min(1, dt * 5);
    } else {
      speedBoost += (0 - speedBoost) * Math.min(1, dt * 5);
    }

    lastRotation = rotation;
    draw(now);
    if (shouldRun()) raf = window.requestAnimationFrame(frame);
  }

  function clearPlaque() {
    unit.textContent = '';
    prize.textContent = '';
  }

  function reset() {
    if (spinState) {
      const resolve = spinState.resolve;
      spinState = null;
      if (typeof resolve === 'function') resolve();
    }
    revealState = null;
    wrapper.classList.remove('is-spinning', 'is-revealed');
    clearPlaque();
    speedBoost = 0;
    draw(performance.now());
    startLoop();
  }

  function setState(state) {
    const total = Math.max(1, Number(state?.total) || 9);
    const drawn = Math.max(0, Number(state?.drawn) || 0);
    const remaining = Math.max(1, total - drawn);
    if (remaining !== segmentCount && !spinState) {
      segmentCount = remaining;
      draw(performance.now());
    }
  }

  function anticipate({ durationMs = 4300 } = {}) {
    if (spinState) return Promise.resolve();
    wrapper.classList.remove('is-revealed');
    clearPlaque();
    revealState = null;
    startLoop();

    const step = TAU / segmentCount;
    const chosen = randomInt(segmentCount);
    const landing = normalizeAngle(-(chosen + 0.5) * step);
    const current = normalizeAngle(rotation);
    const landingDelta = normalizeAngle(landing - current);
    const turns = 7 + randomInt(2);
    const targetRotation = rotation + turns * TAU + landingDelta;
    const safeDuration = Math.max(1, Number(durationMs) || 1);

    wrapper.classList.add('is-spinning');
    return new Promise((resolve) => {
      spinState = {
        start: performance.now(),
        duration: safeDuration,
        startRotation: rotation,
        targetRotation,
        resolve,
        resolved: false
      };
    });
  }

  function reveal(winner, { durationMs = 1100 } = {}) {
    if (spinState) {
      const resolve = spinState.resolve;
      spinState = null;
      wrapper.classList.remove('is-spinning');
      if (typeof resolve === 'function') resolve();
    }
    unit.textContent = winner.unit;
    prize.textContent = winner.label;
    const safeDuration = Math.max(0, Number(durationMs) || 0);
    revealState = {
      start: performance.now(),
      duration: safeDuration
    };
    wrapper.classList.add('is-revealed');
    startLoop();
    draw(performance.now());

    if (safeDuration <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      window.setTimeout(resolve, safeDuration);
    });
  }

  function destroy() {
    destroyed = true;
    stopLoop();
    resizeDisconnect();
    document.removeEventListener('visibilitychange', visibilityHandler);
    if (intersectionObserver) intersectionObserver.disconnect();
    if (spinState) {
      const resolve = spinState.resolve;
      spinState = null;
      if (typeof resolve === 'function') resolve();
    }
  }

  resizeCanvas();
  resizeDisconnect = resizeObserver(canvas, resizeCanvas);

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

  startLoop();
  draw(performance.now());

  return {
    setState,
    anticipate,
    reveal,
    reset,
    refresh() {
      resizeCanvas();
      draw(performance.now());
    },
    destroy
  };
}
