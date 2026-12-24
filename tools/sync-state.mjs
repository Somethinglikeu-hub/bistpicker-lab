import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function portfolio(next, current) {
  if (next.engine !== 'bistpicker-v2' || ['motor_fallback', 'db_missing'].includes(next.data_status) ||
      !Array.isArray(next.positions) || !next.positions.length || next.positions.length > 8 ||
      !Number.isFinite(next.exposure_pct) || next.exposure_pct < 0 || next.exposure_pct > 100 ||
      !['OPEN', 'CLOSED'].includes(next.regime)) throw Error('Invalid v2 portfolio');
  for (const key of ['data_date', 'price_date']) {
    if (!/^\d{4}-\d\d-\d\d$/.test(next[key]) || !Number.isFinite(Date.parse(next[key])) ||
        next[key] < (current[key] || '')) throw Error('Invalid or older ' + key);
  }
  const positions = next.positions.map(({ rank, ticker, name, score, price }) => {
    if (!Number.isInteger(rank) || typeof ticker !== 'string' || !ticker ||
        typeof name !== 'string' || !Number.isFinite(score) ||
        (price != null && (!Number.isFinite(price) || price <= 0))) throw Error('Invalid position');
    return { rank, ticker, name, score, price };
  });
  if (!positions.some(row => row.price)) throw Error('Missing prices');
  return {
    engine: next.engine, data_date: next.data_date, price_date: next.price_date,
    exposure_pct: next.exposure_pct, regime: next.regime,
    rebalance_date: /^\d{4}-\d\d-\d\d$/.test(next.rebalance_date) ? next.rebalance_date : null,
    positions
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const target = 'engine_v2_state.json';
  const read = path => JSON.parse(readFileSync(path, 'utf8'));
  const current = read(target);
  const update = portfolio(read(process.argv[2]), current);
  if (JSON.stringify(update) !== JSON.stringify(portfolio(current, current))) {
    writeFileSync(target, JSON.stringify(update, null, 2) + '\n');
  }
}
