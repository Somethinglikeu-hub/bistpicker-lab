// Read only this deployment's state. Never substitute a fixed portfolio on failure.
const byId = id => document.getElementById(id);
const number = (value, digits) => Number.isFinite(value) ? value.toFixed(digits) : '—';

function render(state, fromCache = false) {
  if (!state || !Array.isArray(state.positions) || !state.data_date ||
      !Number.isFinite(state.exposure_pct) || state.exposure_pct < 0 || state.exposure_pct > 100 ||
      ['db_missing', 'motor_fallback'].includes(state.data_status) ||
      state.positions.some(p => !p?.ticker || !Number.isFinite(p.score))) {
    throw new Error('Invalid portfolio data');
  }
  const exposure = state.exposure_pct;
  const reg = byId('regime');
  reg.textContent = state.regime === 'OPEN' ? 'AÇIK' : state.regime === 'CLOSED' ? 'KAPALI' : '—';
  reg.className = 'regime ' + (state.regime === 'OPEN' ? 'on' : 'off');
  byId('exposure').textContent = exposure + '% hisse / ' + (100 - exposure) + '% nakit';
  byId('rebal').textContent = state.rebalance_date || '—';
  byId('dataDate').textContent = state.price_date || state.data_date;
  byId('source').textContent = (fromCache ? 'Önbellek' : 'Kayıtlı veri') +
    ' · Skor tarihi ' + state.data_date + ' · Canlı fiyat değildir.';
  const rows = byId('rows');
  rows.replaceChildren();
  for (const p of state.positions) {
    const row = rows.insertRow();
    row.insertCell().textContent = p.rank ?? '—';
    const company = row.insertCell();
    const symbol = document.createElement('span');
    symbol.className = 'tk';
    symbol.textContent = p.ticker;
    const name = document.createElement('small');
    name.textContent = p.name || '';
    company.append(symbol, document.createElement('br'), name);
    row.insertCell().textContent = number(p.price, 2);
    row.insertCell().textContent = number(p.score, 1);
    row.cells[3].className = 'score';
    row.insertCell().textContent = number(exposure / state.positions.length, 1) + '%';
  }
}

async function load() {
  const key = 'bist-lab-state:' + location.pathname.replace(/index\.html$/, '');
  try {
    const response = await fetch('./engine_v2_state.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    render(data);
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* private mode */ }
  } catch {
    try {
      render(JSON.parse(localStorage.getItem(key)), true);
    } catch {
      byId('source').textContent = 'Portföy verisi alınamadı. Daha sonra yeniden deneyin.';
    }
  }
}

load();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
