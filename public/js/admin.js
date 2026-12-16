const eventStatus = document.body.dataset.eventStatus;

const flash = document.querySelector('[data-auto-dismiss]');
if (flash) {
  window.setTimeout(() => {
    flash.hidden = true;
  }, 6500);
}

for (const form of document.querySelectorAll('form[data-confirm]')) {
  form.addEventListener('submit', (event) => {
    if (!window.confirm(form.dataset.confirm)) {
      event.preventDefault();
    }
  });
}

function textElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

const variantOptions = Array.from(document.querySelectorAll('[data-variant-option]'));

function syncVariantSelection() {
  for (const option of variantOptions) {
    const input = option.querySelector('input[type="radio"]');
    option.classList.toggle('is-selected', Boolean(input?.checked));
  }
}

for (const option of variantOptions) {
  option.querySelector('input[type="radio"]')?.addEventListener('change', syncVariantSelection);
}
syncVariantSelection();

function renderMonitor(payload) {
  const tbody = document.getElementById('monitorRows');
  if (tbody) {
    const fragment = document.createDocumentFragment();
    for (const row of payload.monitor || []) {
      const tr = document.createElement('tr');

      const turn = textElement('td', 'cell-turn', String(row.turnNo).padStart(2, '0'));

      const nameCell = document.createElement('td');
      const nameWrap = document.createElement('div');
      nameWrap.className = 'name-with-badge';
      nameWrap.append(textElement('span', '', row.name));
      if (row.prewinner) {
        nameWrap.append(textElement('span', 'badge badge-secret', 'Mobil 2023'));
      }
      nameCell.append(nameWrap);

      const unitCell = textElement('td', '', row.unit);

      const statusCell = document.createElement('td');
      statusCell.append(
        textElement('span', `badge ${row.drawn ? 'badge-done' : 'badge-wait'}`, row.drawn ? 'Selesai' : 'Menunggu')
      );

      const prize = textElement('td', '', row.drawn ? row.label || '—' : '—');
      const time = textElement('td', 'cell-time', row.drawn ? row.drawnAt || '—' : '—');

      tr.append(turn, nameCell, unitCell, statusCell, prize, time);
      fragment.append(tr);
    }
    tbody.replaceChildren(fragment);
  }

  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = String(value ?? '');
  };
  setText('monitorDrawn', payload.drawn);
  setText('monitorRemaining', payload.remainingTotal);

  const prizeList = document.getElementById('monitorPrizeList');
  if (prizeList) {
    const fragment = document.createDocumentFragment();
    for (const prize of payload.prizesByYear || []) {
      const item = document.createElement('li');
      const textWrap = document.createElement('span');
      textWrap.append(
        textElement('strong', '', prize.label),
        textElement('small', '', `sisa ${prize.remaining} dari ${prize.total}`)
      );
      item.append(textWrap);
      fragment.append(item);
    }
    prizeList.replaceChildren(fragment);
  }

  const undoButton = document.getElementById('undoButton');
  if (undoButton) {
    undoButton.disabled = !(payload.drawn > 0);
  }
}

let polling = false;

async function pollMonitor() {
  if (polling) return;
  polling = true;
  try {
    const response = await fetch('/admin/monitor.json', {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
    if (response.status === 401) {
      window.location.assign('/admin/login');
      return;
    }
    if (!response.ok) return;
    const payload = await response.json();
    if (payload.status !== eventStatus) {
      window.location.reload();
      return;
    }
    renderMonitor(payload);
  } catch {
    // Polling bersifat best-effort; data terakhir yang valid tetap tampil.
  } finally {
    polling = false;
  }
}

if (eventStatus === 'running') {
  // ponytail: polling 4 detik cukup untuk satu layar admin; pakai SSE/WebSocket bila butuh latensi lebih rendah.
  window.setInterval(() => {
    if (!document.hidden) pollMonitor();
  }, 4000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) pollMonitor();
  });
}
