import { el, animate, cancelAnimations } from './_shared.js';

const BOLT_COUNT = 12;
const DIAL_SPINS = [735, -720, 705];

export function createStage(root) {
  const wrapper = el('div', 'vm vm-brankas');
  const scene = el('div', 'brankas-scene');
  const body = el('div', 'brankas-body');
  const cavity = el('div', 'brankas-cavity');

  const result = el('div', 'brankas-result');
  const kicker = el('p', 'brankas-result-kicker', 'Hasil Undian');
  const unit = el('h3', 'brankas-result-unit');
  const prize = el('p', 'brankas-result-prize');
  result.append(kicker, unit, prize);
  cavity.append(result);

  const bolts = el('div', 'brankas-bolts');
  for (let index = 0; index < BOLT_COUNT; index += 1) {
    const angle = (Math.PI * 2 * index) / BOLT_COUNT - Math.PI / 2;
    const bolt = el('span', 'brankas-bolt');
    bolt.style.left = `${50 + Math.cos(angle) * 46.4}%`;
    bolt.style.top = `${50 + Math.sin(angle) * 46.4}%`;
    bolt.style.setProperty('--glint-delay', `${(index * 0.37).toFixed(2)}s`);
    bolts.append(bolt);
  }

  const door = el('div', 'brankas-door');
  const doorFace = el('div', 'brankas-door-face');
  const dials = el('div', 'brankas-dials');
  const dialNodes = [
    { className: 'brankas-dial--left' },
    { className: 'brankas-dial--main' },
    { className: 'brankas-dial--right' }
  ].map(({ className }) => {
    const dial = el('div', `brankas-dial ${className}`);
    const ring = el('span', 'brankas-dial-ring');
    const hub = el('span', 'brankas-dial-hub');
    dial.append(ring, hub);
    return { dial, ring };
  });
  dials.append(...dialNodes.map((node) => node.dial));

  const handle = el('div', 'brankas-handle');
  doorFace.append(dials, handle);
  door.append(doorFace);
  body.append(cavity, door, bolts);
  scene.append(body);
  wrapper.append(scene);
  root.replaceChildren(wrapper);

  function clearResult() {
    unit.textContent = '';
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-open');
    clearResult();
  }

  async function anticipate({ durationMs = 2600 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-open');
    clearResult();

    const runs = dialNodes.map((node, index) =>
      animate(
        node.ring,
        [
          { transform: 'rotate(0deg)' },
          { transform: 'rotate(-14deg)', offset: 0.08 },
          { transform: `rotate(${DIAL_SPINS[index]}deg)` }
        ],
        {
          duration: durationMs,
          easing: 'cubic-bezier(0.26, 0.86, 0.2, 1)'
        }
      )
    );

    runs.push(
      animate(
        door,
        [
          { transform: 'rotateY(0deg)' },
          { transform: 'rotateY(1.2deg)' },
          { transform: 'rotateY(-0.9deg)' },
          { transform: 'rotateY(0deg)' }
        ],
        {
          duration: durationMs,
          easing: 'ease-in-out'
        }
      )
    );
    await Promise.all(runs);
  }

  async function reveal(winner, { durationMs = 1200 } = {}) {
    cancelAnimations(wrapper);
    unit.textContent = winner.unit;
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      wrapper.classList.add('is-open');
      return;
    }

    const runs = [
      animate(
        door,
        [
          { transform: 'rotateY(0deg)' },
          { transform: 'rotateY(-88deg)', offset: 0.6 },
          { transform: 'rotateY(-80deg)', offset: 0.84 },
          { transform: 'rotateY(-82deg)' }
        ],
        {
          duration: durationMs * 0.82,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      ),
      animate(
        result,
        [
          { opacity: 0, transform: 'scale(0.92)' },
          { opacity: 1, transform: 'scale(1.024)', offset: 0.74 },
          { opacity: 1, transform: 'scale(1)' }
        ],
        {
          duration: durationMs * 0.58,
          delay: durationMs * 0.38,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      )
    ];
    await Promise.all(runs);
    wrapper.classList.add('is-open');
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
