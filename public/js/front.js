import { launchConfetti } from './confetti.js';
import {
  isSoundEnabled,
  playCue,
  primeSound,
  setSoundEnabled,
  soundSupported,
  stopCues
} from './sound.js';
import {
  DEFAULT_VARIANT_KEY,
  findVariant,
  resolveVariant
} from './variants/index.js';

const byId = (id) => document.getElementById(id);

const bootScreen = byId('bootScreen');
const bootTitle = byId('bootTitle');
const bootNote = byId('bootNote');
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
const roundFaculty = byId('roundFaculty');
const progressDots = byId('progressDots');
const remainingCount = byId('remainingCount');
const statusText = byId('statusText');
const soundToggle = byId('soundToggle');
const soundToggleLabel = byId('soundToggleLabel');
const pauseButton = byId('pauseButton');
const pauseLabel = byId('pauseLabel');
const resultDialog = byId('resultDialog');
const resultEyebrow = byId('resultEyebrow');
const resultFaculty = byId('resultFaculty');
const resultHadiah = byId('resultHadiah');
const resultPrize = byId('resultPrize');
const resultContinue = byId('resultContinue');
const confettiCanvas = byId('confettiCanvas');
const toast = byId('toast');

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const PLACEHOLDER_TOTAL = 9;
const POLL_INTERVAL_MS = 2500;
const MOCK_WINNER = { unit: 'Fakultas Contoh', label: 'Mobil Contoh' };

const params = new URLSearchParams(window.location.search);
const previewVariant = findVariant(params.get('preview'));
const previewMode = Boolean(previewVariant);

let state = {
  status: 'loading',
  drawn: 0,
  total: PLACEHOLDER_TOTAL,
  runId: 0,
  variant: DEFAULT_VARIANT_KEY,
  nextUnit: null
};
let activeVariant = null;
let stage = null;
let stageFailed = false;
let busy = false;
let booted = false;
let switchingVariant = false;
let syncing = false;
let pollingTimer = 0;
let summaryKey = '';
let summaryLoadingKey = '';
let stopConfetti = null;
let toastTimer = 0;
let lastStatusMessage = '';
let canPause = false;
let wheelPaused = false;

if (previewMode) {
  document.body.classList.add('is-preview');
  bootTitle.textContent = 'Menyiapkan pratinjau';
  bootNote.textContent = 'Menyiapkan panggung dan memuat animasi pilihan…';
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function reduced() {
  return prefersReducedMotion.matches;
}

function popText(element, text, distance = 6) {
  if (!element) return;
  const next = String(text ?? '');
  if (element.textContent === next) return;
  element.textContent = next;
  if (reduced() || typeof element.animate !== 'function') return;
  element.animate(
    [
      { opacity: 0.35, transform: `translateY(${distance}px) scale(0.96)` },
      { opacity: 1, transform: 'translateY(0) scale(1)' }
    ],
    {
      duration: 320,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    }
  );
}

function setStatus(message, { animate = true } = {}) {
  const next = String(message ?? '');
  if (statusText.textContent === next && lastStatusMessage === next) return;
  statusText.textContent = next;
  lastStatusMessage = next;
  if (!animate || reduced() || typeof statusText.animate !== 'function') return;
  statusText.animate(
    [
      { opacity: 0.25, transform: 'translateY(5px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ],
    {
      duration: 300,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    }
  );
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

function updateVariantChrome(variant) {
  document.body.dataset.variant = variant.id;
  document.title = `Undian Kendaraan Dinas UNJANI - ${variant.name}`;
  stageTitle.textContent = variant.stageTitle;
  spinLabel.textContent = variant.cta;
  updateSoundToggle();
}

function updateSoundToggle() {
  if (!soundToggle) return;
  const available = soundSupported;
  soundToggle.hidden = !available;
  if (!available) return;
  const on = isSoundEnabled();
  soundToggle.setAttribute('aria-pressed', on ? 'true' : 'false');
  soundToggle.setAttribute('aria-label', on ? 'Matikan efek suara' : 'Nyalakan efek suara');
  if (soundToggleLabel) soundToggleLabel.textContent = on ? 'Suara aktif' : 'Suara mati';
}

function updatePauseButton() {
  if (!pauseButton) return;
  const show = Boolean(canPause && activeVariant?.pauseControl && stage?.pause && !reduced());
  if (!show && document.activeElement === pauseButton) {
    soundToggle?.focus({ preventScroll: true });
  }
  pauseButton.hidden = !show;
  if (!show) {
    wheelPaused = false;
    return;
  }
  pauseButton.setAttribute('aria-pressed', wheelPaused ? 'true' : 'false');
  pauseButton.setAttribute('aria-label', wheelPaused ? 'Lanjutkan animasi' : 'Jeda animasi');
  if (pauseLabel) pauseLabel.textContent = wheelPaused ? 'Lanjutkan animasi' : 'Jeda animasi';
}

function updateControls() {
  const hasStage = Boolean(activeVariant && stage && !stageFailed);
  const canSpin = previewMode
    ? hasStage && !busy
    : hasStage &&
      !busy &&
      state.status === 'running' &&
      state.drawn < state.total;
  spinButton.disabled = !canSpin;
  spinButton.setAttribute('aria-busy', busy ? 'true' : 'false');
  spinButton.classList.toggle('is-busy', busy);
  if (previewMode) {
    const cta = activeVariant?.cta || 'Mulai';
    spinButton.setAttribute('aria-label', `Coba animasi ${activeVariant?.name || ''}: ${cta}`);
  } else {
    spinButton.removeAttribute('aria-label');
  }
  updatePauseButton();
}

function setRoundLine(round, unit) {
  drawNumber.textContent = String(round);
  if (!roundFaculty) return;
  roundFaculty.textContent = unit || '';
  roundFaculty.hidden = !unit;
}

function renderProgress(total, drawn, status) {
  const safeTotal = Math.max(1, Number(total) || 1);
  const safeDrawn = Math.min(safeTotal, Math.max(0, Number(drawn) || 0));
  const nextRound = Math.min(safeTotal, safeDrawn + 1);
  const nextUnit = status === 'running' && state.nextUnit ? state.nextUnit : '';

  popText(totalRounds, String(safeTotal), 2);
  setRoundLine(nextRound, nextUnit);
  popText(remainingCount, String(Math.max(0, safeTotal - safeDrawn)), 4);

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
    if (dot.className !== className) dot.className = className;
  });
}

function showStage() {
  summarySection.hidden = true;
  stageSection.hidden = false;
}

function renderState() {
  if (previewMode) {
    document.body.dataset.view = 'preview';
    showStage();
    renderProgress(state.total, state.drawn, 'running');
    stage?.setState?.(state);
    setStatus(
      stageFailed
        ? 'Tampilan undian tidak dapat dimuat. Muat ulang halaman.'
        : 'Mode pratinjau: coba animasi tanpa mengubah acara.'
    );
    updateControls();
    return;
  }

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

  let message;
  if (status === 'running') message = activeVariant?.readyText || 'Siap mengundi.';
  else if (status === 'draft') message = 'Menunggu panitia memulai undian.';
  else message = 'Memuat status acara…';
  if (stageFailed) message = 'Tampilan undian tidak dapat dimuat. Muat ulang halaman.';
  setStatus(message);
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
    prize.textContent = winner.label || 'Hadiah';

    info.append(round, faculty, prize);
    card.append(order, info);
    fragment.append(card);
  }
  summaryGrid.replaceChildren(fragment);
}

async function ensureSummary() {
  if (previewMode || state.status !== 'finished') return;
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

function parseState(payload) {
  const status = ['draft', 'running', 'finished'].includes(payload?.status)
    ? payload.status
    : 'draft';
  const variant = findVariant(payload?.variant)?.key || DEFAULT_VARIANT_KEY;
  return {
    status,
    drawn: Number(payload?.drawn) || 0,
    total: Number(payload?.total) || PLACEHOLDER_TOTAL,
    runId: Number(payload?.runId) || 0,
    variant,
    nextUnit:
      typeof payload?.nextUnit === 'string' && payload.nextUnit.trim()
        ? payload.nextUnit.trim()
        : null
  };
}

async function fetchState() {
  const response = await fetch('/api/state', {
    cache: 'no-store',
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) throw new Error('Status acara tidak dapat dimuat.');
  return parseState(await response.json());
}

async function loadStage(variant) {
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

async function switchVariant(nextVariant) {
  if (switchingVariant) return;
  if (activeVariant?.key === nextVariant.key && stage && !stageFailed) return;
  switchingVariant = true;
  canPause = false;
  wheelPaused = false;
  updatePauseButton();
  try {
    if (stage && !reduced()) {
      stageMount.classList.add('is-switching-out');
      await sleep(190);
    }
    stage?.destroy?.();
    stopCues();
    stage = null;
    stageFailed = false;
    activeVariant = nextVariant;
    updateVariantChrome(nextVariant);
    stageMount.classList.remove('is-switching-out');
    stage = await loadStage(nextVariant);
    if (!stage) stageFailed = true;
    stage?.setState?.(state);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => stage?.refresh?.()).catch(() => {});
    }
  } finally {
    switchingVariant = false;
  }
}

async function syncState() {
  if (previewMode || busy || resultDialog.open || switchingVariant || !activeVariant) return;
  if (syncing) return;
  syncing = true;
  try {
    const next = await fetchState();
    if (busy || resultDialog.open) return;

    const variantChanged = next.variant !== activeVariant.key;
    state = next;
    if (variantChanged) {
      await switchVariant(resolveVariant(next.variant));
    }
    renderState();
  } catch {
    if (!busy && !resultDialog.open) {
      setStatus('Tidak dapat memuat status acara. Mencoba lagi…');
    }
  } finally {
    syncing = false;
  }
}

function setResultPrize(label) {
  const text = String(label ?? '').trim();
  const parts = text.match(/^(.*\S)\s+(\S+)$/);
  const model = parts ? parts[1] : text;
  const detail = parts ? parts[2] : '';
  const children = [];
  const modelEl = document.createElement('span');
  modelEl.className = 'result-prize-model';
  modelEl.textContent = model;
  children.push(modelEl);
  if (detail) {
    children.push(document.createTextNode(' '));
    const detailEl = document.createElement('span');
    detailEl.className = 'result-prize-year';
    detailEl.textContent = detail;
    children.push(detailEl);
  }
  resultPrize.replaceChildren(...children);
}

function showResult(payload) {
  const isPreview = Boolean(payload.preview);
  resultEyebrow.textContent = isPreview
    ? 'Pratinjau tampilan'
    : `Undian ke-${payload.drawn} selesai`;
  resultHadiah.textContent =
    stage?.resultLabel?.() || `HADIAH ${String(payload.drawn || 1).padStart(2, '0')}`;
  resultFaculty.textContent = payload.winner.unit;
  setResultPrize(payload.winner.label);
  resultContinue.textContent = isPreview
    ? 'Tutup pratinjau'
    : payload.finished
      ? 'Lihat Ringkasan'
      : 'Lanjut';
  if (isPreview) {
    setStatus('Mode pratinjau: animasi selesai.');
  } else {
    setStatus(`Undian ke-${payload.drawn}: ${payload.winner.unit} mendapat ${payload.winner.label}.`);
  }

  document.body.classList.add('dialog-open');
  resultDialog.showModal();
  playCue('fanfare');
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

async function runPreviewDemo() {
  const variant = activeVariant;
  const isReduced = reduced();
  primeSound();
  canPause = Boolean(variant?.pauseControl && !isReduced && stage?.pause);
  wheelPaused = false;
  updatePauseButton();
  busy = true;
  updateControls();
  setStatus(variant.busyText);
  document.body.classList.add('is-spinning');

  try {
    if (isReduced) await sleep(120);
    else await stage.anticipate({ durationMs: variant.anticipateMs });
    canPause = false;
    updatePauseButton();

    setStatus(variant.revealText);
    await stage.reveal(MOCK_WINNER, {
      durationMs: isReduced ? 0 : variant.revealMs,
      reducedMotion: isReduced
    });
    document.body.classList.remove('is-spinning');
    showResult({
      preview: true,
      drawn: 1,
      finished: false,
      winner: MOCK_WINNER
    });
  } catch (error) {
    canPause = false;
    wheelPaused = false;
    updatePauseButton();
    document.body.classList.remove('is-spinning');
    await stage?.reset?.();
    busy = false;
    updateControls();
    renderState();
    showToast(error.message || 'Animasi pratinjau gagal dijalankan.');
  }
}

async function handleSpin() {
  if (busy || stageFailed || !activeVariant || !stage) return;
  if (previewMode) {
    await runPreviewDemo();
    return;
  }
  if (state.status !== 'running' || state.drawn >= state.total) return;

  const variant = activeVariant;
  const snapshot = { runId: state.runId, expectedDrawn: state.drawn };
  const isReduced = reduced();
  primeSound();
  canPause = Boolean(variant.pauseControl && !isReduced && stage?.pause);
  wheelPaused = false;
  updatePauseButton();
  busy = true;
  updateControls();
  setStatus(variant.busyText);
  document.body.classList.add('is-spinning');

  try {
    if (isReduced) {
      await sleep(120);
    } else {
      await stage.anticipate({ durationMs: variant.anticipateMs });
    }
    canPause = false;
    updatePauseButton();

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
        canPause = false;
        wheelPaused = false;
        updatePauseButton();
        document.body.classList.remove('is-spinning');
        await stage?.reset?.();
        busy = false;
        updateControls();
        showToast('Status undian sudah berubah. Layar ini sudah disinkronkan.');
        await syncState();
        if (state.status === 'finished') {
          summaryTitle.focus({ preventScroll: true });
        } else {
          spinButton.focus({ preventScroll: true });
        }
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
      total: Number(payload.total) || state.total,
      nextUnit:
        typeof payload.nextUnit === 'string' && payload.nextUnit.trim()
          ? payload.nextUnit.trim()
          : null
    };

    setStatus(variant.revealText);
    await stage.reveal(payload.winner, {
      durationMs: isReduced ? 0 : variant.revealMs,
      reducedMotion: isReduced
    });
    document.body.classList.remove('is-spinning');
    showResult(payload);
  } catch (error) {
    canPause = false;
    wheelPaused = false;
    updatePauseButton();
    document.body.classList.remove('is-spinning');
    await stage?.reset?.();
    busy = false;
    updateControls();
    await syncState();
    showToast(error.message || 'Tidak dapat menghubungi server. Silakan coba lagi.');
    if (state.status === 'finished' && !previewMode) {
      summaryTitle.focus({ preventScroll: true });
    } else {
      spinButton.focus({ preventScroll: true });
    }
  }
}

resultContinue.addEventListener('click', () => {
  resultDialog.close();
});

resultDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  resultDialog.close();
});

resultDialog.addEventListener('close', () => {
  document.body.classList.remove('dialog-open', 'is-spinning');
  canPause = false;
  wheelPaused = false;
  updatePauseButton();
  stopCues();
  if (stopConfetti) {
    stopConfetti();
    stopConfetti = null;
  }
  const finished = !previewMode && state.status === 'finished';
  busy = false;
  stage?.reset?.();
  renderState();
  if (!previewMode) syncState();
  if (finished) {
    summaryTitle.focus({ preventScroll: true });
  } else {
    spinButton.focus({ preventScroll: true });
  }
});

spinButton.addEventListener('click', handleSpin);

soundToggle?.addEventListener('click', () => {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  updateSoundToggle();
  if (next) playCue('toggle');
});

pauseButton?.addEventListener('click', () => {
  if (!canPause || !stage) return;
  if (wheelPaused) {
    const resumed = stage.resume?.();
    if (resumed === false) return;
    wheelPaused = false;
    setStatus(activeVariant?.busyText || 'Melanjutkan putaran…');
  } else {
    const paused = stage.pause?.();
    if (paused === false) return;
    wheelPaused = true;
    setStatus('Animasi dijeda. Tekan Lanjutkan untuk meneruskan.');
  }
  updatePauseButton();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && booted && !previewMode) syncState();
});

function startPolling() {
  if (pollingTimer || previewMode) return;
  pollingTimer = window.setInterval(() => {
    if (!document.hidden) syncState();
  }, POLL_INTERVAL_MS);
}

function hideBootScreen() {
  bootScreen.classList.add('is-hiding');
  document.body.classList.add('is-ready');
  booted = true;
  window.setTimeout(() => {
    bootScreen.hidden = true;
  }, 760);
}

async function initialLoad() {
  if (previewMode) {
    state = {
      status: 'running',
      drawn: 0,
      total: PLACEHOLDER_TOTAL,
      runId: 0,
      variant: previewVariant.key,
      nextUnit: MOCK_WINNER.unit
    };
  } else {
    let attempt = 0;
    for (;;) {
      try {
        state = await fetchState();
        break;
      } catch {
        attempt += 1;
        bootTitle.textContent = attempt >= 3 ? 'Belum dapat terhubung' : 'Menyambungkan ulang';
        bootNote.textContent =
          attempt >= 3
            ? 'Periksa server undian, lalu muat ulang halaman.'
            : 'Menyambungkan ke acara dan menyiapkan tampilan…';
        await sleep(attempt >= 3 ? 2400 : 1400);
      }
    }
  }

  const target = previewMode ? previewVariant : resolveVariant(state.variant);
  activeVariant = target;
  updateVariantChrome(target);
  stage = await loadStage(target);
  if (!stage) stageFailed = true;
  stage?.setState?.(state);

  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, sleep(1200)]).catch(() => {});
  }
  stage?.refresh?.();

  if (previewMode) {
    bootTitle.textContent = 'Pratinjau siap';
    bootNote.textContent = `${target.name} siap dicoba tanpa mengubah acara.`;
  } else if (state.status === 'finished') {
    bootTitle.textContent = 'Ringkasan siap';
    bootNote.textContent = `${target.name} siap ditampilkan.`;
  } else {
    bootTitle.textContent = 'Panggung siap';
    bootNote.textContent = `${target.name} siap ditampilkan.`;
  }
  await sleep(180);
  renderState();
  hideBootScreen();

  if (!previewMode) {
    startPolling();
    if (state.status === 'finished') ensureSummary();
  }
}

await initialLoad();
