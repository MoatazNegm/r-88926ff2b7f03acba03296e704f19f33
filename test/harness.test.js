import test from 'node:test'; import assert from 'node:assert';
import { loadServer, refusal } from '../harness/load.js';
test('harness: routes load and answer', async () => {
  const s = await loadServer({ orders: [{ id: 'o1', items: [] }] });
  assert.equal(s.save('nope', {}).status, 404);
  assert.equal(s.add('nope', {}).status, 404);
});
test('harness: refusal block runs', async () => {
  const r = await refusal({ code: 'STALE_COPY', message: 'm' });
  assert.equal(r.message.type, 'error');
});
