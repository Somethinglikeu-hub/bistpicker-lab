import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

const source = readFileSync('v2-app.js', 'utf8');
const nodes = {};
const rows = [];
const app = {
  location: { pathname: '/lab/' }, navigator: {},
  document: {
    createElement: () => ({}),
    getElementById: id => nodes[id] ??= {
      replaceChildren() { rows.length = 0; },
      insertRow() {
        const cells = [];
        rows.push(cells);
        return { cells, insertCell() { const c = { append() {} }; cells.push(c); return c; } };
      }
    }
  },
  fetch: async () => { throw new Error('offline'); },
  localStorage: { getItem: () => null }
};
runInNewContext(source, app);
await app.load();
assert.equal(rows.length, 0);
assert.match(nodes.source.textContent, /alınamadı/);
const state = { exposure_pct: 50, regime: 'CLOSED', data_date: '2026-01-01',
  positions: [{ ticker: 'A', score: 32 }, { ticker: 'B', score: 50, price: 3 }] };
app.render(state);
assert.equal(rows[0][2].textContent, '—');
assert.equal(rows[1][2].textContent, '3.00');
assert.equal(rows[0][4].textContent, '25.0%');
assert.throws(() => app.render({ ...state, data_status: 'db_missing' }));
app.localStorage.getItem = () => JSON.stringify(state);
await app.load();
assert.match(nodes.source.textContent, /Önbellek/);

const { portfolio } = await import('../tools/sync-state.mjs');
const live = JSON.parse(readFileSync('engine_v2_state.json', 'utf8'));
assert.equal(portfolio(live, live).positions.length, live.positions.length);
assert.throws(() => portfolio({ ...live, data_date: '2000-01-01' }, live));
assert.throws(() => portfolio({ ...live, data_status: 'motor_fallback' }, live));
assert.equal(portfolio({ ...live, unrelated: true }, live).unrelated, undefined);
const roots = ['', 'v2/'];
const ids = new Set();
const caches = new Set();
for (const root of roots) {
  const src = readFileSync(root + 'app.js', 'utf8');
  const sw = readFileSync(root + 'sw.js', 'utf8');
  ids.add(src.match(/const IDB_NAME = '([^']+)'/)[1]);
  caches.add(sw.match(/const CACHE_NAME = '([^']+)'/)[1]);
  assert.ok(!src.includes("'BistPickerCache'"));
  assert.ok(sw.includes('key.startsWith('));
}
assert.equal(ids.size, 2);
assert.equal(caches.size, 2);
