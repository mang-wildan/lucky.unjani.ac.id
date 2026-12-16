import { el, animate, cancelAnimations } from './_shared.js';

export function createStage(root) {
  const wrapper = el('div', 'vm vm-nota');
  const machine = el('div', 'nota-machine');
  const head = el('div', 'nota-head');
  const headBrand = el('div', 'nota-head-brand');
  const headTitle = el('span', 'nota-head-title', 'UNJANI');
  const headSub = el('span', 'nota-head-sub', 'Pencetak nota undian');
  headBrand.append(headTitle, headSub);
  const lamp = el('span', 'nota-lamp');
  head.append(headBrand, lamp);

  const slot = el('div', 'nota-slot');
  const paperWrap = el('div', 'nota-paper-wrap');
  const rail = el('div', 'nota-rail');
  const carriage = el('div', 'nota-carriage');
  rail.append(carriage);

  const paper = el('div', 'nota-paper');
  const watermark = document.createElement('img');
  watermark.className = 'nota-watermark';
  watermark.src = '/img/logo-unjani.png';
  watermark.alt = '';
  watermark.setAttribute('aria-hidden', 'true');

  const paperHead = el('div', 'nota-paper-head');
  const paperBrand = el('p', 'nota-paper-brand', 'Undian Fakultas UNJANI');
  const turn = el('p', 'nota-turn', 'Undian ke-1');
  paperHead.append(paperBrand, turn);

  const result = el('div', 'nota-result');
  const unitLabel = el('p', 'nota-label', 'Unit Kerja Pemenang');
  const unit = el('h3', 'nota-unit');
  const prizeLabel = el('p', 'nota-label nota-label--prize', 'Hadiah');
  const prize = el('p', 'nota-prize');
  result.append(unitLabel, unit, prizeLabel, prize);

  const foot = el('div', 'nota-paper-foot');
  const footnote = el('p', 'nota-footnote', 'Seremoni Undian Hadiah');
  const seal = el('div', 'nota-seal');
  const sealTitle = el('span', '', 'UNJANI');
  const sealSub = el('small', '', 'Undian');
  seal.append(sealTitle, sealSub);
  foot.append(footnote, seal);

  paper.append(watermark, paperHead, result, foot);
  paperWrap.append(rail, paper);
  machine.append(head, slot, paperWrap);
  wrapper.append(machine);
  root.replaceChildren(wrapper);

  let round = 1;

  function setState(state) {
    const total = Math.max(1, Number(state?.total) || 9);
    const drawn = Math.max(0, Number(state?.drawn) || 0);
    round = Math.min(total, drawn + 1);
    turn.textContent = `Undian ke-${round}`;
  }

  function clearResult() {
    unit.textContent = '';
    prize.textContent = '';
  }

  function reset() {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-printed');
    clearResult();
  }

  async function anticipate({ durationMs = 2800 } = {}) {
    cancelAnimations(wrapper);
    wrapper.classList.remove('is-printed');
    clearResult();

    const travel = Math.max(
      40,
      rail.clientWidth - carriage.offsetWidth - 12
    );
    const runs = [
      animate(
        carriage,
        [
          { transform: 'translateX(0)' },
          { transform: `translateX(${travel}px)` },
          { transform: 'translateX(0)' },
          { transform: `translateX(${travel * 0.58}px)` },
          { transform: 'translateX(0)' }
        ],
        {
          duration: durationMs,
          easing: 'cubic-bezier(0.45, 0, 0.3, 1)'
        }
      ),
      animate(
        paperWrap,
        [
          { transform: 'translateY(-7px)' },
          { transform: 'translateY(2px)' },
          { transform: 'translateY(0)' }
        ],
        {
          duration: durationMs,
          easing: 'cubic-bezier(0.45, 0, 0.55, 1)'
        }
      ),
      animate(
        lamp,
        [
          { opacity: 0.35, transform: 'scale(0.9)' },
          { opacity: 1, transform: 'scale(1.15)' },
          { opacity: 0.35, transform: 'scale(0.9)' }
        ],
        {
          duration: durationMs,
          easing: 'ease-in-out'
        }
      )
    ];
    await Promise.all(runs);
  }

  async function reveal(winner, { durationMs = 1200 } = {}) {
    cancelAnimations(wrapper);
    unit.textContent = winner.unit;
    prize.textContent = winner.label;

    if (durationMs <= 0) {
      wrapper.classList.add('is-printed');
      return;
    }

    const runs = [
      animate(
        paperWrap,
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(5px)', offset: 0.48 },
          { transform: 'translateY(0)' }
        ],
        {
          duration: durationMs * 0.62,
          easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
        }
      ),
      animate(
        result,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        {
          duration: durationMs * 0.34,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      ),
      animate(
        unit,
        [
          { clipPath: 'inset(0 100% 0 0)' },
          { clipPath: 'inset(0 0 0 0)' }
        ],
        {
          duration: durationMs * 0.5,
          delay: durationMs * 0.14,
          easing: 'steps(14, end)'
        }
      ),
      animate(
        prize,
        [
          { opacity: 0, transform: 'translateX(-10px)' },
          { opacity: 1, transform: 'translateX(0)' }
        ],
        {
          duration: durationMs * 0.26,
          delay: durationMs * 0.56,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      ),
      animate(
        seal,
        [
          { opacity: 0, transform: 'rotate(-18deg) scale(1.65)' },
          { opacity: 1, transform: 'rotate(-8deg) scale(1.12)' },
          { opacity: 1, transform: 'rotate(-8deg) scale(1)' }
        ],
        {
          duration: durationMs * 0.36,
          delay: durationMs * 0.58,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      )
    ];
    await Promise.all(runs);
    wrapper.classList.add('is-printed');
    cancelAnimations(wrapper);
  }

  reset();

  return {
    setState,
    anticipate,
    reveal,
    reset,
    refresh() {}
  };
}
