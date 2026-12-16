import { launchConfetti } from './confetti.js';
import { VARIANTS, resolveVariant } from './variants/index.js';

const byId = (id) => document.getElementById(id);

const stageSection = byId('stageSection');
const summarySection = byId('summarySection');
const summaryTitle = byId('summaryTitle');
const summaryStatus = byId('summaryStatus');
const summaryGrid = byId('summaryGrid');
const stageTitle = byId('stageTitle');
const stageMount = byId('stageMount');
const spinButton = byId('spinButton');
const spinLabel = byId('spinLabel');
const drawNumber = byId('drawNumber');
const totalRounds = byId('totalRounds');
const progressDots = byId('progressDots');
const remainingCount = byId('remainingCount');
const statusText = byId('statusText');
const resultDialog = byId('resultDialog');
const resultTurn = byId('resultTurn');
const resultFaculty = byId('resultFaculty');
const resultPrize = byId('resultPrize');
const resultContinue = byId('resultContinue');
const confettiCanvas = byId('confettiCanvas');
const toast = byId('toast');
const variantSelect = byId('variantSelect');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const PLACEHOLDER_TOTAL = 9;
const POLL_INTERVAL_MS = 3000;

const params = new URLSearchParams(window.location.search);
const variant = resolveVariant(params.get('varian'));
document.body.dataset.variant = variant.id;
document.title = `Undian Fakultas UNJANI - ${variant.name}`;
stageTitle.textContent = variant.stageTitle;
spinLabel.textContent = variant.cta;

for (const item of VARIANTS) {
  const option = document.createElement('option');
  option.value = item.id;
  option.textContent = `${item.id.padStart(2, '0')} - ${item.name}`;
  variantSelect.append(option);
}
variantSelect.value = variant.id;

let state = {
  status: 'loading',
  drawn: 0,
  total: PLACEHOLDER_TOTAL,
  runId: 0
};
let busy = false;
let stage = null;
let stageFailed = false;
let summaryKey = '';
let summaryLoadingKey = '';
let stopConfetti = null;
let toastTimer = 0;

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function setStatus(message) {
  statusText.textContent = message;
}

function showToast(message) {
  if (!message) return;
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 5000);
}

function updateControls() {
  const canSpin =
    !busy &&
    !stageFailed &&
    state.status === 'running' &&
    state.drawn < state.total;
  spinButton.disabled = !canSpin;
  spinButton.setAttribute('aria-busy', busy ? 'true' : 'false');
  variantSelect.disabled = busy;
}

function renderProgress(total, drawn, status) {
  const safeTotal = Math.max(1, Number(total) || 1);
  const safeDrawn = Math.min(safeTotal, Math.max(0, Number(drawn) || 0));

  totalRounds.textContent = String(safeTotal);
  drawNumber.textContent = String(Math.min(safeTotal, safeDrawn + 1));
  remainingCount.textContent = String(Math.max(0, safeTotal - safeDrawn));

  while (progressDots.children.length < safeTotal) {
    const dot = document.createElement('li');
    dot.className = 'dot';
    progressDots.append(dot);
  }
  while (progressDots.children.length > safeTotal) {
    progressDots.lastElementChild.remove();
  }

  Array.from(progressDots.children).forEach((dot, index) => {
    let className = 'dot';
    if (index < safeDrawn) className += ' is-done';
    else if (index === safeDrawn && status !== 'finished') className += ' is-current';
    dot.className = className;
  });
}

function showStage() {
  summarySection.hidden = true;
  stageSection.hidden = false;
}

function renderState() {
  const { status, drawn, total } = state;
  document.body.dataset.view = status;

  if (status === 'finished') {
    renderProgress(total, total, 'finished');
    stageSection.hidden = true;
    summarySection.hidden = false;
    updateControls();
    ensureSummary();
    return;
  }

  showStage();
  renderProgress(total, drawn, status);
  stage?.setState?.(state);

  if (status === 'running') {
    setStatus(variant.readyText);
  } else if (status === 'draft') {
    setStatus('Menunggu panitia memulai undian.');
  } else {
    setStatus('Memuat status acara…');
  }
  if (stageFailed) {
    setStatus('Tampilan undian tidak dapat dimuat. Muat ulang halaman.');
  }
  updateControls();
}

function summaryToken() {
  return `${state.runId}:${state.drawn}:${state.total}`;
}

function renderSummary(winners) {
  const fragment = document.createDocumentFragment();
  for (const winner of winners) {
    const card = document.createElement('article');
    card.className = 'winner-card';

    const order = document.createElement('span');
    order.className = 'winner-order';
    order.textContent = String(winner.turnNo).padStart(2, '0');
    order.setAttribute('aria-hidden', 'true');

    const info = document.createElement('div');
    info.className = 'winner-info';

    const round = document.createElement('p');
    round.className = 'winner-round';
    round.textContent = `Undian ke-${winner.turnNo}`;

    const faculty = document.createElement('h3');
    faculty.className = 'winner-faculty';
    faculty.textContent = winner.unit || '';

    const prize = document.createElement('p');
    prize.className = 'winner-prize';
    prize.textContent = winner.label || (winner.year ? `Mobil ${winner.year}` : 'Hadiah');

    info.append(round, faculty, prize);
    card.append(order, info);
    fragment.append(card);
  }
  summaryGrid.replaceChildren(fragment);
}

async function ensureSummary() {
  if (state.status !== 'finished') return;
  const token = summaryToken();
  if (summaryKey === token || summaryLoadingKey === token) return;

  summaryStatus.hidden = false;
  summaryStatus.textContent = 'Memuat daftar pemenang…';
  summaryLoadingKey = token;

  try {
    const response = await fetch('/api/summary', {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
    const payload = await response.json().catch(() => ({}));

    if (state.status !== 'finished' || summaryToken() !== token) return;
    if (!response.ok) {
      if (response.status === 409) {
        await syncState();
        return;
      }
      throw new Error(payload.error || 'Ringkasan belum dapat dimuat.');
    }

    renderSummary(Array.isArray(payload.winners) ? payload.winners : []);
    summaryKey = token;
    summaryStatus.hidden = true;
  } catch {
    if (state.status === 'finished' && summaryToken() === token) {
      summaryStatus.hidden = false;
      summaryStatus.textContent = 'Ringkasan belum dapat dimuat. Mencoba lagi…';
    }
  } finally {
    if (summaryLoadingKey === token) summaryLoadingKey = '';
  }
}

async function syncState() {
  if (busy || resultDialog.open) return;
  try {
    const response = await fetch('/api/state', {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
    if (!response.ok) throw new Error('Status acara tidak dapat dimuat.');
    const payload = await response.json();
    if (busy || resultDialog.open) return;

    state = {
      status: payload.status,
      drawn: Number(payload.drawn) || 0,
      total: Number(payload.total) || PLACEHOLDER_TOTAL,
      runId: Number(payload.runId) || 0
    };
    renderState();
  } catch {
    if (!busy && !resultDialog.open) {
      setStatus('Tidak dapat memuat status acara. Mencoba lagi…');
    }
  }
}

function showResult(payload) {
  resultTurn.textContent = String(payload.drawn);
  resultFaculty.textContent = payload.winner.unit;
  resultPrize.textContent = payload.winner.label;
  resultContinue.textContent = payload.finished ? 'Lihat Ringkasan' : 'Lanjut';
  setStatus(`Undian ke-${payload.drawn}: ${payload.winner.unit} mendapat ${payload.winner.label}.`);

  document.body.classList.add('dialog-open');
  resultDialog.showModal();
  resultContinue.focus({ preventScroll: true });

  if (stopConfetti) stopConfetti();
  stopConfetti = launchConfetti(confettiCanvas, { durationMs: 3000 });
}

function isCompleteWinner(payload) {
  return Boolean(
    payload?.winner &&
      typeof payload.winner.unit === 'string' &&
      typeof payload.winner.label === 'string'
  );
}

async function handleSpin() {
  if (busy || stageFailed || state.status !== 'running' || state.drawn >= state.total) {
    return;
  }

  const snapshot = { runId: state.runId, expectedDrawn: state.drawn };
  const reduced = reducedMotion.matches;
  busy = true;
  updateControls();
  setStatus(variant.busyText);

  try {
    if (reduced) {
      await sleep(120);
    } else if (stage) {
      await stage.anticipate({ durationMs: variant.anticipateMs });
    }

    setStatus('Menunggu hasil undian…');

    const response = await fetch('/api/spin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(snapshot)
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 409) {
        await stage?.reset?.();
        busy = false;
        updateControls();
        showToast('Status undian sudah berubah. Layar ini sudah disinkronkan.');
        await syncState();
        return;
      }
      throw new Error(payload.error || 'Undian gagal diproses. Silakan coba lagi.');
    }

    if (!isCompleteWinner(payload)) {
      throw new Error('Respons undian tidak lengkap. Silakan coba lagi.');
    }

    state = {
      ...state,
      status: payload.finished ? 'finished' : 'running',
      drawn: Number(payload.drawn) || state.drawn + 1,
      total: Number(payload.total) || state.total
    };

    setStatus(variant.revealText);
    if (stage) {
      await stage.reveal(payload.winner, {
        durationMs: reduced ? 0 : variant.revealMs,
        reducedMotion: reduced
      });
    }

    showResult(payload);
  } catch (error) {
    await stage?.reset?.();
    busy = false;
    updateControls();
    await syncState();
    showToast(error.message || 'Tidak dapat menghubungi server. Silakan coba lagi.');
  }
}

resultContinue.addEventListener('click', () => {
  resultDialog.close();
});

resultDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
});

resultDialog.addEventListener('close', () => {
  document.body.classList.remove('dialog-open');
  if (stopConfetti) {
    stopConfetti();
    stopConfetti = null;
  }
  const finished = state.status === 'finished';
  busy = false;
  stage?.reset?.();
  renderState();
  syncState();
  if (finished) {
    summaryTitle.focus({ preventScroll: true });
  } else {
    spinButton.focus({ preventScroll: true });
  }
});

spinButton.addEventListener('click', handleSpin);

variantSelect.addEventListener('change', () => {
  if (busy || resultDialog.open) {
    variantSelect.value = variant.id;
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set('varian', variantSelect.value);
  window.location.assign(url);
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) syncState();
});

async function loadStage() {
  try {
    const module = await import(`/js/variants/${variant.key}.js`);
    return module.createStage(stageMount, { variant });
  } catch (error) {
    console.error(error);
    const message = document.createElement('p');
    message.className = 'stage-error';
    message.textContent = 'Tampilan undian tidak dapat dimuat. Muat ulang halaman.';
    stageMount.replaceChildren(message);
    return null;
  }
}

stage = await loadStage();
if (!stage) {
  stageFailed = true;
  setStatus('Tampilan undian tidak dapat dimuat. Muat ulang halaman.');
}

renderState();
await syncState();

if (document.fonts?.ready) {
  document.fonts.ready.then(() => {
    stage?.refresh?.();
  }).catch(() => {});
}

// ponytail: polling ringan 3 detik; satu acara tidak membutuhkan WebSocket.
window.setInterval(() => {
  if (!document.hidden) syncState();
}, POLL_INTERVAL_MS);
