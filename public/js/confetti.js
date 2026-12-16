const TAU = Math.PI * 2;
const DEFAULT_COLORS = ['#F5C518', '#E6AE0D', '#FBBF24', '#2FBF71', '#127342'];

/**
 * Konfeti dekoratif. Tidak berjalan bila pengguna memilih gerakan minimal.
 * Mengembalikan fungsi stop untuk dipanggil saat dialog ditutup.
 */
export function launchConfetti(canvas, {
  durationMs = 3000,
  colors = DEFAULT_COLORS
} = {}) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return () => {};
  }
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  const width = window.innerWidth;
  const height = window.innerHeight;
  if (width <= 0 || height <= 0) return () => {};

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);

  let stopped = false;
  let frameRequest = 0;
  let previousTime = performance.now();
  const startedAt = previousTime;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function makeParticle() {
    const fromSide = Math.random() < 0.42;
    const side = Math.random() < 0.5 ? -1 : 1;
    const life = durationMs * randomBetween(0.62, 1);
    if (fromSide) {
      return {
        x: side < 0 ? -10 : width + 10,
        y: height * randomBetween(0.62, 0.86),
        vx: side * randomBetween(7, 14),
        vy: -randomBetween(8, 15),
        gravity: randomBetween(0.22, 0.34),
        drag: 0.992,
        size: randomBetween(5, 11),
        aspect: randomBetween(0.38, 0.8),
        rotation: Math.random() * TAU,
        spin: randomBetween(-0.34, 0.34),
        color: colors[Math.floor(Math.random() * colors.length)],
        round: Math.random() < 0.22,
        life
      };
    }
    return {
      x: Math.random() * width,
      y: -randomBetween(8, height * 0.22),
      vx: randomBetween(-2.2, 2.2),
      vy: randomBetween(1.6, 4.2),
      gravity: randomBetween(0.08, 0.17),
      drag: 0.997,
      size: randomBetween(5, 12),
      aspect: randomBetween(0.38, 0.8),
      rotation: Math.random() * TAU,
      spin: randomBetween(-0.22, 0.22),
      color: colors[Math.floor(Math.random() * colors.length)],
      round: Math.random() < 0.18,
      life
    };
  }

  const particleCount = Math.max(80, Math.min(170, Math.round(width / 11)));
  const particles = Array.from({ length: particleCount }, makeParticle);

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frameRequest);
    context.clearRect(0, 0, width, height);
  }

  function frame(now) {
    if (stopped) return;
    const elapsed = now - startedAt;
    const frameFactor = Math.min(2, Math.max(0.2, (now - previousTime) / 16.667));
    previousTime = now;
    context.clearRect(0, 0, width, height);

    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      if (elapsed > particle.life) {
        particles.splice(index, 1);
        continue;
      }
      particle.vy += particle.gravity * frameFactor;
      particle.vx *= particle.drag ** frameFactor;
      particle.x += particle.vx * frameFactor;
      particle.y += particle.vy * frameFactor;
      particle.rotation += particle.spin * frameFactor;

      const progress = elapsed / particle.life;
      const alpha = progress < 0.62 ? 1 : Math.max(0, 1 - (progress - 0.62) / 0.38);
      context.save();
      context.globalAlpha = alpha;
      context.translate(particle.x, particle.y);
      context.rotate(particle.rotation);
      context.fillStyle = particle.color;
      if (particle.round) {
        context.beginPath();
        context.arc(0, 0, particle.size / 2, 0, TAU);
        context.fill();
      } else {
        context.fillRect(
          -particle.size / 2,
          -(particle.size * particle.aspect) / 2,
          particle.size,
          particle.size * particle.aspect
        );
      }
      context.restore();
    }

    if (particles.length === 0 || elapsed > durationMs) {
      stop();
      return;
    }
    frameRequest = requestAnimationFrame(frame);
  }

  frameRequest = requestAnimationFrame(frame);
  return stop;
}
