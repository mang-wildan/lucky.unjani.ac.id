import { el, resizeObserver } from './_shared.js';

const TAU = Math.PI * 2;
const SPACING = 0.068;
const ROW_START = 0.17;
const ROW_GAP = 0.064;
const ROW_COUNT = 8;
const BIN_TOP = 0.645;
const BIN_HEIGHT = 0.07;
const BALL_RADIUS = 0.019;
const ANTICIPATION_END = 0.88;

function easeInOutCubic(value) {
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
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

export function createStage(root) {
  const wrapper = el('div', 'vm vm-marmer');
  const canvas = el('canvas', 'marmer-canvas');
  const plaque = el('div', 'marmer-plaque');
  const kicker = el('p', 'marmer-plaque-kicker', 'Hasil Undian');
  const unit = el('h3', 'marmer-plaque-unit');
  const prize = el('p', 'marmer-plaque-prize');
  plaque.append(kicker, unit, prize);
  wrapper.append(canvas, plaque);
  root.replaceChildren(wrapper);

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung canvas 2D.');

  let width = 1;
  let height = 1;
  let dpr = 1;
  let S = 1;
  let offsetX = 0;
  let offsetY = 0;
  let raf = 0;
  let progress = 0;
  let path = null;
  let binIndex = -1;
  let litBin = -1;

  function makePath() {
    const decisions = Array.from({ length: ROW_COUNT }, () => (Math.random() < 0.5 ? -1 : 1));
    const points = [{ x: 0.5, y: 0.105 }];
    let x = 0.5;
    decisions.forEach((decision, row) => {
      x += (decision * SPACING) / 2;
      points.push({ x, y: ROW_START + row * ROW_GAP });
    });
    const finalY = BIN_TOP + BIN_HEIGHT * 0.56;
    points.push({ x, y: finalY });
    return {
      points,
      bin: Math.round((x - 0.5) / SPACING) + 4
    };
  }

  function pathPosition(pathData, at) {
    const points = pathData.points;
    const clamped = Math.max(0, Math.min(1, at));
    const segmentPosition = clamped * (points.length - 1);
    const index = Math.min(points.length - 2, Math.floor(segmentPosition));
    const local = segmentPosition - index;
    const from = points[index];
    const to = points[index + 1];
    return {
      x: from.x + (to.x - from.x) * local,
      y: from.y + (to.y - from.y) * local
    };
  }

  function point(x, y) {
    return { x: offsetX + x * S, y: offsetY + y * S };
  }

  function resizeCanvas() {
    const nextWidth = Math.max(1, canvas.clientWidth);
    const nextHeight = Math.max(1, canvas.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(nextWidth * dpr);
    canvas.height = Math.round(nextHeight * dpr);
    width = nextWidth;
    height = nextHeight;
    S = Math.min(width, height);
    offsetX = (width - S) / 2;
    offsetY = (height - S) / 2;
  }

  function drawPeg(x, y) {
    const [px, py] = [offsetX + x * S, offsetY + y * S];
    const radius = Math.max(2.4, S * 0.0092);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(px, py + radius * 0.7, radius * 1.05, radius * 0.4, 0, 0, TAU);
    ctx.fillStyle = 'rgba(6, 40, 23, 0.16)';
    ctx.fill();
    const gradient = ctx.createRadialGradient(px - radius * 0.3, py - radius * 0.35, 0, px, py, radius * 1.1);
    gradient.addColorStop(0, '#3A9A65');
    gradient.addColorStop(0.55, '#167345');
    gradient.addColorStop(1, '#0B4427');
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, TAU);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px - radius * 0.28, py - radius * 0.32, radius * 0.28, 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.fill();
    ctx.restore();
  }

  function drawBin(index) {
    const binX = 0.5 + (index - 4) * SPACING;
    const binWidth = SPACING * 0.8;
    const [px, py] = [offsetX + binX * S, offsetY + (BIN_TOP + BIN_HEIGHT / 2) * S];
    const boxWidth = binWidth * S;
    const boxHeight = BIN_HEIGHT * S;
    const radius = Math.max(3, S * 0.012);

    if (index === litBin) {
      const glow = ctx.createRadialGradient(px, py, 0, px, py, boxWidth * 1.7);
      glow.addColorStop(0, 'rgba(245, 197, 24, 0.55)');
      glow.addColorStop(1, 'rgba(245, 197, 24, 0)');
      ctx.beginPath();
      ctx.arc(px, py, boxWidth * 1.7, 0, TAU);
      ctx.fillStyle = glow;
      ctx.fill();
    }

    ctx.save();
    roundedRect(ctx, px - boxWidth / 2, py - boxHeight / 2, boxWidth, boxHeight, radius);
    const gradient = ctx.createLinearGradient(0, py - boxHeight / 2, 0, py + boxHeight / 2);
    if (index === litBin) {
      gradient.addColorStop(0, '#FFF4C7');
      gradient.addColorStop(0.42, '#F1C747');
      gradient.addColorStop(1, '#B8860B');
    } else {
      gradient.addColorStop(0, '#E7C56D');
      gradient.addColorStop(0.48, '#C99A20');
      gradient.addColorStop(1, '#8F6A09');
    }
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = index === litBin ? 'rgba(255, 248, 220, 0.9)' : 'rgba(113, 81, 6, 0.52)';
    ctx.lineWidth = Math.max(1, S * 0.0018);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(px, py - boxHeight * 0.32, boxWidth * 0.36, boxHeight * 0.17, 0, 0, TAU);
    ctx.fillStyle = index === litBin ? '#FFF7DB' : '#4A3502';
    ctx.fill();
    ctx.restore();
  }

  function drawBoard() {
    const frame = { x: 0.075, y: 0.018, width: 0.85, height: 0.964 };
    const panel = { x: 0.12, y: 0.058, width: 0.76, height: 0.884 };

    ctx.save();
    ctx.shadowColor = 'rgba(6, 46, 27, 0.22)';
    ctx.shadowBlur = S * 0.055;
    ctx.shadowOffsetY = S * 0.022;
    roundedRect(
      ctx,
      offsetX + frame.x * S,
      offsetY + frame.y * S,
      frame.width * S,
      frame.height * S,
      S * 0.045
    );
    const frameGradient = ctx.createLinearGradient(0, offsetY + frame.y * S, 0, offsetY + (frame.y + frame.height) * S);
    frameGradient.addColorStop(0, '#1A643E');
    frameGradient.addColorStop(0.45, '#0D4529');
    frameGradient.addColorStop(1, '#062617');
    ctx.fillStyle = frameGradient;
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRect(
      ctx,
      offsetX + frame.x * S,
      offsetY + frame.y * S,
      frame.width * S,
      frame.height * S,
      S * 0.045
    );
    ctx.strokeStyle = 'rgba(245, 197, 24, 0.62)';
    ctx.lineWidth = Math.max(1, S * 0.0028);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    roundedRect(
      ctx,
      offsetX + panel.x * S,
      offsetY + panel.y * S,
      panel.width * S,
      panel.height * S,
      S * 0.028
    );
    const panelGradient = ctx.createRadialGradient(
      offsetX + S * 0.46,
      offsetY + S * 0.28,
      S * 0.05,
      offsetX + S * 0.5,
      offsetY + S * 0.5,
      S * 0.72
    );
    panelGradient.addColorStop(0, '#FFFEFA');
    panelGradient.addColorStop(0.65, '#F8F4EA');
    panelGradient.addColorStop(1, '#EADFC8');
    ctx.fillStyle = panelGradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 101, 0, 0.25)';
    ctx.lineWidth = Math.max(1, S * 0.002);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(138, 101, 0, 0.78)';
    ctx.font = `600 ${Math.max(8, S * 0.019)}px "IBM Plex Mono", monospace`;
  ctx.fillText('UNDIAN KENDARAAN DINAS UNJANI', offsetX + S * 0.5, offsetY + S * 0.885);
    ctx.restore();

    for (let row = 0; row < ROW_COUNT; row += 1) {
      const rowY = ROW_START + row * ROW_GAP;
      for (let peg = 0; peg <= row; peg += 1) {
        const pegX = 0.5 + (peg - row / 2) * SPACING;
        drawPeg(pegX, rowY);
      }
    }

    for (let index = 0; index < 9; index += 1) {
      drawBin(index);
    }
  }

  function drawMarble() {
    const activePath = path;
    if (!activePath) return;
    const start = activePath.points[0];
    const current = pathPosition(activePath, progress);

    if (progress > 0.001) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const startPoint = point(start.x, start.y);
      ctx.moveTo(startPoint.x, startPoint.y);
      for (const waypoint of activePath.points.slice(1)) {
        if (waypoint.y > current.y) break;
        const p = point(waypoint.x, waypoint.y);
        ctx.lineTo(p.x, p.y);
      }
      const currentPoint = point(current.x, current.y);
      ctx.lineTo(currentPoint.x, currentPoint.y);
      ctx.strokeStyle = 'rgba(216, 161, 11, 0.18)';
      ctx.lineWidth = Math.max(3, S * 0.012);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(245, 197, 24, 0.68)';
      ctx.lineWidth = Math.max(1.2, S * 0.0032);
      ctx.stroke();
      ctx.restore();
    }

    const [px, py] = [offsetX + current.x * S, offsetY + current.y * S];
    const radius = BALL_RADIUS * S;
    ctx.save();
    const halo = ctx.createRadialGradient(px, py, radius * 0.5, px, py, radius * 3.2);
    halo.addColorStop(0, 'rgba(245, 197, 24, 0.38)');
    halo.addColorStop(1, 'rgba(245, 197, 24, 0)');
    ctx.beginPath();
    ctx.arc(px, py, radius * 3.2, 0, TAU);
    ctx.fillStyle = halo;
    ctx.fill();

    const gradient = ctx.createRadialGradient(px - radius * 0.35, py - radius * 0.4, radius * 0.08, px, py, radius * 1.15);
    gradient.addColorStop(0, '#FFFBE8');
    gradient.addColorStop(0.35, '#F8D969');
    gradient.addColorStop(0.8, '#D09A0B');
    gradient.addColorStop(1, '#8A6500');
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, TAU);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = Math.max(1, radius * 0.1);
    ctx.strokeStyle = 'rgba(255, 246, 212, 0.55)';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(px - radius * 0.34, py - radius * 0.38, radius * 0.27, radius * 0.17, -0.55, 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    drawBoard();
    if (path) {
      drawMarble();
    } else {
      const idle = { x: 0.5, y: 0.105 };
      const [px, py] = [offsetX + idle.x * S, offsetY + idle.y * S];
      const radius = BALL_RADIUS * S;
      const gradient = ctx.createRadialGradient(px - radius * 0.35, py - radius * 0.4, radius * 0.08, px, py, radius * 1.15);
      gradient.addColorStop(0, '#FFFBE8');
      gradient.addColorStop(0.35, '#F8D969');
      gradient.addColorStop(0.8, '#D09A0B');
      gradient.addColorStop(1, '#8A6500');
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, TAU);
      ctx.fillStyle = gradient;
      ctx.fill();
    }
  }

  function stopLoop() {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function animateProgress(from, to, durationMs) {
    stopLoop();
    return new Promise((resolve) => {
      if (durationMs <= 0) {
        progress = to;
        draw();
        resolve();
        return;
      }
      const startedAt = performance.now();
      const tick = (now) => {
        const local = Math.min(1, (now - startedAt) / durationMs);
        progress = from + (to - from) * easeInOutCubic(local);
        draw();
        if (local < 1) {
          raf = window.requestAnimationFrame(tick);
          return;
        }
        raf = 0;
        progress = to;
        draw();
        resolve();
      };
      raf = window.requestAnimationFrame(tick);
    });
  }

  function clearResult() {
    unit.textContent = '';
    prize.textContent = '';
  }

  function reset() {
    stopLoop();
    progress = 0;
    path = null;
    binIndex = -1;
    litBin = -1;
    wrapper.classList.remove('is-revealed');
    clearResult();
    draw();
  }

  async function anticipate({ durationMs = 2700 } = {}) {
    reset();
    const generated = makePath();
    path = generated;
    binIndex = generated.bin;
    progress = 0;
    litBin = -1;
    draw();
    await animateProgress(0, ANTICIPATION_END, durationMs);
  }

  async function reveal(winner, { durationMs = 700 } = {}) {
    stopLoop();
    if (!path) {
      path = makePath();
      binIndex = path.bin;
      progress = 0;
    }
    unit.textContent = winner.unit;
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      progress = 1;
      litBin = binIndex;
      wrapper.classList.add('is-revealed');
      draw();
      return;
    }

    await animateProgress(progress, 1, durationMs);
    litBin = binIndex;
    wrapper.classList.add('is-revealed');
    draw();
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
