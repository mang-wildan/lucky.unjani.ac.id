import { el, wait, randomInt, resizeObserver } from './_shared.js';

const TAU = Math.PI * 2;
const BALL_COUNT = 9;
const INNER_RADIUS = 0.84;
const BALL_RADIUS = 0.115;
const GRAVITY = 2.7;
const RESTITUTION = 0.8;
const IDLE = [
  { x: -0.46, y: 0.559 },
  { x: -0.23, y: 0.687 },
  { x: 0.0, y: 0.725 },
  { x: 0.23, y: 0.687 },
  { x: 0.46, y: 0.559 },
  { x: -0.345, y: 0.36 },
  { x: -0.115, y: 0.36 },
  { x: 0.115, y: 0.36 },
  { x: 0.345, y: 0.36 }
];
const MOUTH = { x: 0.55, y: 0.64 };
const CHUTE_CONTROL = { x: 0.93, y: 0.92 };
const TRAY = { x: 0.62, y: 1.13 };
const REST = { x: 0.62, y: TRAY.y - BALL_RADIUS };

function easeInOutCubic(value) {
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function easeOutCubic(value) {
  return 1 - Math.pow(1 - value, 3);
}

function lerp(from, to, progress) {
  return from + (to - from) * progress;
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function quadraticPoint(from, control, to, progress) {
  const inverse = 1 - progress;
  return {
    x: inverse * inverse * from.x + 2 * inverse * progress * control.x + progress * progress * to.x,
    y: inverse * inverse * from.y + 2 * inverse * progress * control.y + progress * progress * to.y
  };
}

export function createStage(root) {
  const wrapper = el('div', 'vm vm-bola');
  const canvas = el('canvas', 'bola-canvas');
  wrapper.append(canvas);
  root.replaceChildren(wrapper);

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung canvas 2D.');

  let width = 1;
  let height = 1;
  let dpr = 1;
  let R = 1;
  let cx = 0;
  let cy = 0;
  let mode = 'idle';
  let raf = 0;
  let lastTime = 0;
  let kickClock = 0;
  let spinAngle = 0;
  let winnerIndex = -1;
  let balls = IDLE.map((position) => ({
    x: position.x,
    y: position.y,
    vx: 0,
    vy: 0
  }));

  function point(relativeX, relativeY) {
    return { x: cx + relativeX * R, y: cy + relativeY * R };
  }

  function resizeCanvas() {
    const nextWidth = Math.max(1, canvas.clientWidth);
    const nextHeight = Math.max(1, canvas.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(nextWidth * dpr);
    canvas.height = Math.round(nextHeight * dpr);
    width = nextWidth;
    height = nextHeight;
    const size = Math.min(width, height);
    R = size * 0.31;
    cx = width / 2;
    cy = height * 0.4;
  }

  function drawBall(x, y, radius, glow) {
    if (glow) {
      const halo = ctx.createRadialGradient(x, y, radius * 0.7, x, y, radius * 2.9);
      halo.addColorStop(0, 'rgba(245, 197, 24, 0.34)');
      halo.addColorStop(1, 'rgba(245, 197, 24, 0)');
      ctx.beginPath();
      ctx.arc(x, y, radius * 2.9, 0, TAU);
      ctx.fillStyle = halo;
      ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y + radius * 0.78, radius * 0.9, radius * 0.34, 0, 0, TAU);
    ctx.fillStyle = 'rgba(4, 31, 18, 0.14)';
    ctx.fill();
    ctx.restore();

    const gradient = ctx.createRadialGradient(
      x - radius * 0.35,
      y - radius * 0.42,
      radius * 0.08,
      x,
      y,
      radius * 1.12
    );
    gradient.addColorStop(0, '#FFFFFF');
    gradient.addColorStop(0.4, '#FFF9EA');
    gradient.addColorStop(0.78, '#F1E3C2');
    gradient.addColorStop(1, '#D6C296');

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = Math.max(1, radius * 0.07);
    ctx.strokeStyle = 'rgba(138, 101, 0, 0.34)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, radius * 0.72, 0, TAU);
    ctx.strokeStyle = 'rgba(216, 161, 11, 0.42)';
    ctx.lineWidth = Math.max(1, radius * 0.06);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(
      x - radius * 0.34,
      y - radius * 0.38,
      radius * 0.28,
      radius * 0.18,
      -0.55,
      0,
      TAU
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();
  }

  function drawBase() {
    const baseTop = cy + R * 1.22;
    const baseWidth = R * 2.12;
    const baseHeight = R * 0.21;
    const baseX = cx - baseWidth / 2;

    const shadow = ctx.createRadialGradient(cx, baseTop + baseHeight + R * 0.12, 0, cx, baseTop + baseHeight + R * 0.12, R * 1.15);
    shadow.addColorStop(0, 'rgba(6, 46, 27, 0.2)');
    shadow.addColorStop(1, 'rgba(6, 46, 27, 0)');
    ctx.save();
    ctx.translate(cx, baseTop + baseHeight + R * 0.1);
    ctx.scale(1, 0.26);
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.45, 0, TAU);
    ctx.fillStyle = shadow;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0B3B23';
    ctx.lineWidth = R * 0.11;
    for (const direction of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + direction * R * 0.84, cy + R * 0.34);
      ctx.lineTo(cx + direction * R * 1.02, baseTop + R * 0.04);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(6, 46, 27, 0.22)';
    ctx.shadowBlur = R * 0.16;
    ctx.shadowOffsetY = R * 0.09;
    roundedRect(ctx, baseX, baseTop, baseWidth, baseHeight, baseHeight * 0.36);
    const baseGradient = ctx.createLinearGradient(0, baseTop, 0, baseTop + baseHeight);
    baseGradient.addColorStop(0, '#1B6A42');
    baseGradient.addColorStop(0.42, '#0D4529');
    baseGradient.addColorStop(1, '#062617');
    ctx.fillStyle = baseGradient;
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRect(ctx, baseX, baseTop, baseWidth, baseHeight, baseHeight * 0.36);
    ctx.strokeStyle = 'rgba(245, 197, 24, 0.62)';
    ctx.lineWidth = Math.max(1, R * 0.014);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(baseX + R * 0.36, baseTop + R * 0.022);
    ctx.lineTo(baseX + baseWidth - R * 0.36, baseTop + R * 0.022);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = Math.max(1, R * 0.01);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.max(9, R * 0.082)}px Sora, sans-serif`;
    ctx.fillStyle = 'rgba(245, 197, 24, 0.84)';
    ctx.fillText('UNDIAN', cx, baseTop + baseHeight * 0.56);
    ctx.restore();
  }

  function drawDrumBack() {
    const glassRadius = R * 0.86;

    ctx.save();
    ctx.shadowColor = 'rgba(6, 46, 27, 0.24)';
    ctx.shadowBlur = R * 0.14;
    ctx.shadowOffsetY = R * 0.08;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    const rimGradient = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rimGradient.addColorStop(0, '#2C8253');
    rimGradient.addColorStop(0.45, '#11542F');
    rimGradient.addColorStop(1, '#062817');
    ctx.fillStyle = rimGradient;
    ctx.fill();
    ctx.restore();

    const glassGradient = ctx.createRadialGradient(
      cx - R * 0.28,
      cy - R * 0.34,
      R * 0.06,
      cx,
      cy,
      glassRadius
    );
    glassGradient.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    glassGradient.addColorStop(0.55, 'rgba(242, 250, 246, 0.94)');
    glassGradient.addColorStop(1, 'rgba(198, 226, 211, 0.92)');
    ctx.beginPath();
    ctx.arc(cx, cy, glassRadius, 0, TAU);
    ctx.fillStyle = glassGradient;
    ctx.fill();

    const lowerShade = ctx.createRadialGradient(cx, cy + glassRadius * 0.6, R * 0.1, cx, cy, glassRadius);
    lowerShade.addColorStop(0, 'rgba(10, 61, 37, 0)');
    lowerShade.addColorStop(1, 'rgba(10, 61, 37, 0.14)');
    ctx.beginPath();
    ctx.arc(cx, cy, glassRadius, 0, TAU);
    ctx.fillStyle = lowerShade;
    ctx.fill();
  }

  function drawDrumFront() {
    const glassRadius = R * 0.86;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.93, 0, TAU);
    ctx.lineWidth = R * 0.14;
    const ringGradient = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    ringGradient.addColorStop(0, '#2C8253');
    ringGradient.addColorStop(0.42, '#10502D');
    ringGradient.addColorStop(1, '#062817');
    ctx.strokeStyle = ringGradient;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, glassRadius, 0, TAU);
    ctx.strokeStyle = 'rgba(245, 197, 24, 0.72)';
    ctx.lineWidth = Math.max(1, R * 0.016);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.996, 0, TAU);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.62)';
    ctx.lineWidth = Math.max(1, R * 0.012);
    ctx.stroke();

    for (let index = 0; index < 11; index += 1) {
      const angle = (TAU * index) / 11 + spinAngle;
      const rivetX = cx + Math.cos(angle) * R * 0.93;
      const rivetY = cy + Math.sin(angle) * R * 0.93;
      ctx.beginPath();
      ctx.arc(rivetX, rivetY, Math.max(2, R * 0.022), 0, TAU);
      const rivetGradient = ctx.createRadialGradient(
        rivetX - R * 0.008,
        rivetY - R * 0.008,
        0,
        rivetX,
        rivetY,
        R * 0.03
      );
      rivetGradient.addColorStop(0, '#FFF5CE');
      rivetGradient.addColorStop(0.55, '#E1AD16');
      rivetGradient.addColorStop(1, '#8A6500');
      ctx.fillStyle = rivetGradient;
      ctx.fill();
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = R * 0.034;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.68, -2.56, -1.74);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = R * 0.018;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.58, -2.42, -2.05);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawChute() {
    const mouth = point(MOUTH.x, MOUTH.y);
    const control = point(CHUTE_CONTROL.x, CHUTE_CONTROL.y);
    const tray = point(TRAY.x, TRAY.y);

    function tracePath() {
      ctx.beginPath();
      ctx.moveTo(mouth.x, mouth.y);
      ctx.quadraticCurveTo(control.x, control.y, tray.x, tray.y - R * 0.02);
    }

    ctx.save();
    ctx.lineCap = 'round';
    tracePath();
    ctx.lineWidth = R * 0.16;
    ctx.strokeStyle = '#0B3A23';
    ctx.stroke();
    tracePath();
    ctx.lineWidth = R * 0.1;
    const tubeGradient = ctx.createLinearGradient(mouth.x, mouth.y, tray.x, tray.y);
    tubeGradient.addColorStop(0, '#F5D87A');
    tubeGradient.addColorStop(0.5, '#D8A10B');
    tubeGradient.addColorStop(1, '#9B7309');
    ctx.strokeStyle = tubeGradient;
    ctx.stroke();
    tracePath();
    ctx.lineWidth = R * 0.03;
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.55)';
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(mouth.x, mouth.y, R * 0.115, 0, TAU);
    ctx.fillStyle = '#0B3A23';
    ctx.fill();
    ctx.lineWidth = R * 0.03;
    ctx.strokeStyle = 'rgba(245, 197, 24, 0.8)';
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(tray.x, tray.y + R * 0.06, R * 0.32, R * 0.13, 0, 0, TAU);
    ctx.fillStyle = 'rgba(4, 31, 18, 0.2)';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(tray.x, tray.y, R * 0.32, R * 0.105, 0, 0, TAU);
    const bowlGradient = ctx.createLinearGradient(0, tray.y - R * 0.1, 0, tray.y + R * 0.16);
    bowlGradient.addColorStop(0, '#FFF0B8');
    bowlGradient.addColorStop(0.45, '#E4B52C');
    bowlGradient.addColorStop(1, '#8A6500');
    ctx.fillStyle = bowlGradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 244, 204, 0.68)';
    ctx.lineWidth = Math.max(1, R * 0.012);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(tray.x, tray.y + R * 0.015, R * 0.23, R * 0.068, 0, 0, TAU);
    ctx.fillStyle = 'rgba(91, 61, 0, 0.3)';
    ctx.fill();
    ctx.restore();
  }

  function drawScene() {
    ctx.clearRect(0, 0, width, height);
    drawBase();
    drawDrumBack();

    for (let index = 0; index < balls.length; index += 1) {
      if (index === winnerIndex) continue;
      const ball = balls[index];
      const position = point(ball.x, ball.y);
      drawBall(position.x, position.y, BALL_RADIUS * R, false);
    }

    drawDrumFront();
    drawChute();

    if (winnerIndex >= 0) {
      const ball = balls[winnerIndex];
      const position = point(ball.x, ball.y);
      drawBall(position.x, position.y, BALL_RADIUS * R, true);
    }
  }

  function draw() {
    if (!ctx || R <= 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawScene();
  }

  function stopLoop() {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function applyKicks() {
    for (let count = 0; count < 2; count += 1) {
      const index = randomInt(balls.length);
      const ball = balls[index];
      const angle = Math.random() * TAU;
      const speed = 0.7 + Math.random() * 0.9;
      ball.vx += Math.cos(angle) * speed;
      ball.vy += Math.sin(angle) * speed - 0.35;
    }
  }

  function stepPhysics(dt) {
    const limit = INNER_RADIUS - BALL_RADIUS;

    for (const ball of balls) {
      ball.vx += -ball.y * 1.15 * dt;
      ball.vy += ball.x * 1.15 * dt + GRAVITY * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      const distance = Math.hypot(ball.x, ball.y);
      if (distance > limit && distance > 0) {
        const nx = ball.x / distance;
        const ny = ball.y / distance;
        ball.x = nx * limit;
        ball.y = ny * limit;
        const normalVelocity = ball.vx * nx + ball.vy * ny;
        if (normalVelocity > 0) {
          ball.vx -= (1 + RESTITUTION) * normalVelocity * nx;
          ball.vy -= (1 + RESTITUTION) * normalVelocity * ny;
        }
      }
    }

    for (let first = 0; first < balls.length; first += 1) {
      for (let second = first + 1; second < balls.length; second += 1) {
        const a = balls[first];
        const b = balls[second];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distance = Math.hypot(dx, dy);
        const minimum = BALL_RADIUS * 2;
        if (distance === 0) {
          dx = 0.001;
          dy = 0;
          distance = 0.001;
        }
        if (distance >= minimum) continue;

        const nx = dx / distance;
        const ny = dy / distance;
        const overlap = (minimum - distance) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (relative < 0) {
          const impulse = (-(1 + RESTITUTION) * relative) / 2;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;
        }
      }
    }
  }

  function startSpin() {
    stopLoop();
    mode = 'spin';
    winnerIndex = -1;
    spinAngle = 0;
    kickClock = 0;
    for (const ball of balls) {
      ball.vx = (Math.random() * 2 - 1) * 1.25;
      ball.vy = -0.4 - Math.random() * 1.35;
    }
    lastTime = performance.now();

    const tick = (now) => {
      if (mode !== 'spin') return;
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      spinAngle += dt * 2.35;
      kickClock += dt;
      if (kickClock >= 0.15) {
        kickClock = 0;
        applyKicks();
      }
      stepPhysics(dt);
      draw();
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
  }

  function restAll() {
    for (let index = 0; index < balls.length; index += 1) {
      balls[index].x = IDLE[index].x;
      balls[index].y = IDLE[index].y;
      balls[index].vx = 0;
      balls[index].vy = 0;
    }
  }

  function reset() {
    stopLoop();
    mode = 'idle';
    winnerIndex = -1;
    spinAngle = 0;
    restAll();
    draw();
  }

  async function anticipate({ durationMs = 3000 } = {}) {
    stopLoop();
    winnerIndex = -1;
    restAll();
    draw();
    startSpin();
    await wait(durationMs);
  }

  function reveal(winner, { durationMs = 1000 } = {}) {
    stopLoop();
    const chosen = randomInt(balls.length);
    winnerIndex = chosen;
    mode = 'drop';

    if (durationMs <= 0) {
      for (let index = 0; index < balls.length; index += 1) {
        const target = index === chosen ? REST : IDLE[index];
        balls[index].x = target.x;
        balls[index].y = target.y;
        balls[index].vx = 0;
        balls[index].vy = 0;
      }
      mode = 'idle';
      draw();
      return Promise.resolve();
    }

    const starts = balls.map((ball) => ({ x: ball.x, y: ball.y }));
    return new Promise((resolve) => {
      const startedAt = performance.now();
      const tick = (now) => {
        const progress = Math.min(1, (now - startedAt) / durationMs);
        for (let index = 0; index < balls.length; index += 1) {
          if (index === chosen) continue;
          const settle = easeInOutCubic(Math.min(1, progress / 0.82));
          balls[index].x = lerp(starts[index].x, IDLE[index].x, settle);
          balls[index].y = lerp(starts[index].y, IDLE[index].y, settle);
        }

        const landingAt = 0.86;
        if (progress < 0.3) {
          const move = easeInOutCubic(progress / 0.3);
          balls[chosen].x = lerp(starts[chosen].x, MOUTH.x, move);
          balls[chosen].y = lerp(starts[chosen].y, MOUTH.y, move);
        } else {
          const move = easeInOutCubic(
            Math.min(1, (progress - 0.3) / (landingAt - 0.3))
          );
          const path = quadraticPoint(MOUTH, CHUTE_CONTROL, REST, move);
          balls[chosen].x = path.x;
          balls[chosen].y = path.y;
          if (progress > landingAt) {
            const bounce = Math.sin(
              ((progress - landingAt) / (1 - landingAt)) * Math.PI
            );
            balls[chosen].y -= bounce * 0.042;
          }
        }
        balls[chosen].vx = 0;
        balls[chosen].vy = 0;
        draw();

        if (progress < 1) {
          raf = window.requestAnimationFrame(tick);
          return;
        }
        balls[chosen].x = REST.x;
        balls[chosen].y = REST.y;
        mode = 'idle';
        raf = 0;
        draw();
        resolve();
      };
      raf = window.requestAnimationFrame(tick);
    });
  }

  resizeCanvas();
  draw();
  requestAnimationFrame(() => {
    resizeCanvas();
    draw();
  });

  resizeObserver(canvas, () => {
    resizeCanvas();
    draw();
  });

  return {
    setState() {},
    anticipate,
    reveal,
    reset,
    refresh() {
      resizeCanvas();
      draw();
    }
  };
}
