const TAU = Math.PI * 2;

const COLORS = {
  green: '#0B6F36',
  gold: '#F5C518',
  labelOnGreen: '#F0F4F1',
  labelOnGold: '#062E1B',
  rimLight: '#FDE68A',
  rim: '#F5C518',
  rimDark: '#9B7309',
  shadow: '#041F12'
};

function normalizeAngle(angle) {
  return ((angle % TAU) + TAU) % TAU;
}

/**
 * Membuat roda undian di atas canvas. Semua label selalu "MOBIL";
 * gerakan dan pendaratan hanya visual dan tidak menentukan pemenang.
 */
export function createWheel(canvas) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Browser tidak mendukung canvas 2D.');

  let segmentCount = 9;
  let rotation = -Math.PI / segmentCount;
  let cssSize = 0;
  let dpr = 1;
  let frameRequest = 0;
  let spinning = false;

  function render() {
    if (!cssSize) return;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, cssSize, cssSize);

    const center = cssSize / 2;
    const outerRadius = cssSize * 0.5 - Math.max(4, cssSize * 0.012);
    const rimWidth = Math.max(6, outerRadius * 0.078);
    const radius = outerRadius - rimWidth * 0.58;
    const step = TAU / segmentCount;

    context.save();

    context.beginPath();
    context.arc(center, center, radius, 0, TAU);
    context.fillStyle = COLORS.shadow;
    context.fill();

    for (let index = 0; index < segmentCount; index += 1) {
      const start = rotation - Math.PI / 2 + index * step;
      const end = start + step;
      context.beginPath();
      context.moveTo(center, center);
      context.arc(center, center, radius, start, end);
      context.closePath();
      context.fillStyle = index % 2 === 0 ? COLORS.green : COLORS.gold;
      context.fill();
      context.lineWidth = Math.max(1, cssSize * 0.003);
      context.strokeStyle = 'rgba(4, 31, 18, 0.42)';
      context.stroke();
    }

    const shade = context.createRadialGradient(
      center,
      center,
      radius * 0.38,
      center,
      center,
      radius
    );
    shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(0.7, 'rgba(0, 0, 0, 0.05)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
    context.beginPath();
    context.arc(center, center, radius, 0, TAU);
    context.fillStyle = shade;
    context.fill();

    const rimGradient = context.createLinearGradient(0, 0, cssSize, cssSize);
    rimGradient.addColorStop(0, COLORS.rimLight);
    rimGradient.addColorStop(0.34, COLORS.rim);
    rimGradient.addColorStop(0.64, COLORS.rimDark);
    rimGradient.addColorStop(0.82, COLORS.rim);
    rimGradient.addColorStop(1, COLORS.rimLight);

    context.beginPath();
    context.arc(center, center, outerRadius - rimWidth * 0.5, 0, TAU);
    context.lineWidth = rimWidth;
    context.strokeStyle = rimGradient;
    context.stroke();

    context.beginPath();
    context.arc(center, center, outerRadius, 0, TAU);
    context.lineWidth = Math.max(2, cssSize * 0.006);
    context.strokeStyle = COLORS.shadow;
    context.stroke();

    context.beginPath();
    context.arc(center, center, radius, 0, TAU);
    context.lineWidth = Math.max(1.5, cssSize * 0.004);
    context.strokeStyle = 'rgba(245, 197, 24, 0.62)';
    context.stroke();

    for (let index = 0; index < segmentCount; index += 1) {
      const angle = rotation - Math.PI / 2 + index * step;
      const studX = center + Math.cos(angle) * (outerRadius - rimWidth * 0.5);
      const studY = center + Math.sin(angle) * (outerRadius - rimWidth * 0.5);
      context.beginPath();
      context.arc(studX, studY, Math.max(1.4, cssSize * 0.004), 0, TAU);
      context.fillStyle = 'rgba(6, 46, 27, 0.83)';
      context.fill();
    }

    const fontScale = segmentCount <= 2 ? 0.105 : segmentCount <= 4 ? 0.09 : 0.075;
    const fontSize = Math.max(11, Math.min(31, outerRadius * fontScale));
    context.font = `700 ${fontSize}px Inter, "Segoe UI", sans-serif`;
    context.textAlign = 'right';
    context.textBaseline = 'middle';

    for (let index = 0; index < segmentCount; index += 1) {
      const middle = rotation - Math.PI / 2 + index * step + step / 2;
      context.save();
      context.translate(center, center);
      context.rotate(middle);
      context.fillStyle = index % 2 === 0 ? COLORS.labelOnGreen : COLORS.labelOnGold;
      context.fillText('MOBIL', radius * 0.93, 0);
      context.restore();
    }

    context.beginPath();
    context.arc(center, center, radius * 0.24, 0, TAU);
    context.fillStyle = COLORS.shadow;
    context.fill();

    context.restore();
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const measured = Math.min(bounds.width, bounds.height);
    if (measured <= 0) return;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (Math.abs(measured - cssSize) < 0.5 && nextDpr === dpr) return;
    cssSize = measured;
    dpr = nextDpr;
    canvas.width = Math.max(1, Math.round(measured * dpr));
    canvas.height = Math.max(1, Math.round(measured * dpr));
    render();
  }

  function setSegments(count) {
    const next = Math.max(1, Math.min(24, Number.parseInt(count, 10) || 1));
    if (next === segmentCount) return;
    segmentCount = next;
    rotation = -Math.PI / segmentCount;
    render();
  }

  function spin({ durationMs = 4500 } = {}) {
    if (spinning) return Promise.reject(new Error('Roda sedang berputar.'));
    spinning = true;
    if (frameRequest) cancelAnimationFrame(frameRequest);

    return new Promise((resolve) => {
      const step = TAU / segmentCount;
      const chosen = Math.floor(Math.random() * segmentCount);
      const startRotation = rotation;
      const landingRotation = normalizeAngle(-(chosen + 0.5) * step);
      const currentNormalized = normalizeAngle(startRotation);
      const landingDelta = normalizeAngle(landingRotation - currentNormalized);
      const extraTurns = 5 + Math.floor(Math.random() * 3);
      const targetRotation = startRotation + extraTurns * TAU + landingDelta;
      const startTime = performance.now();
      const easeOutQuart = (progress) => 1 - (1 - progress) ** 4;

      function frame(now) {
        const progress = Math.min(1, (now - startTime) / durationMs);
        rotation = startRotation + (targetRotation - startRotation) * easeOutQuart(progress);
        render();
        if (progress < 1) {
          frameRequest = requestAnimationFrame(frame);
          return;
        }
        rotation = landingRotation;
        render();
        spinning = false;
        frameRequest = 0;
        resolve();
      }

      frameRequest = requestAnimationFrame(frame);
    });
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  return {
    setSegments,
    spin,
    redraw: render
  };
}
