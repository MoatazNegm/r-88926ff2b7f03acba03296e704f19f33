import test from 'node:test'; import assert from 'node:assert';
import vm from 'vm';
import { loadServer, loadLib, refusal, region } from '../harness/load.js';

const data = () => ({ orders: [{ id: 'o1', internalOrderNumber: 'T-1', items: [{ id: 'i1' }] }], inventory: [{ id: 'p1' }] });

test('general save without a body: missing record answers 404', async () => {
  const s = await loadServer(data());
  for (const col of ['orders', 'inventory']) {
    const r = s.save('nope', undefined, col);
    assert.equal(r.status, 404);
    assert.equal(r.body.error, 'Item not found');
  }
});

test('general save without a body: existing order does not throw', async () => {
  const s = await loadServer(data());
  assert.equal(s.save('o1', undefined).status, 200);
});

test('add line without a body: missing order 404, existing order goes on', async () => {
  const s = await loadServer(data());
  const missing = s.add('nope', undefined);
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, 'Order not found');
  assert.equal(s.add('o1', undefined).status, 200);
});

test('add line without a body: the refusal after the marker still answers', () => {
  let handler; const out = { status: 200 };
  const res = { status(n) { out.status = n; return res; }, json(b) { out.body = b; return res; } };
  const none = () => undefined;
  vm.runInNewContext(`${region('server.js', 'r02-line-add-head')}\n});`, {
    app: { post: (p, h) => { handler = h; } }, getDb: data, staleRefusal: () => null,
    ORDER_LINE_WRITE_DENIED: none, ORDER_EDIT_LOCKED_REASON: none,
    closedRootOfCallOff: () => ({ internalOrderNumber: 'T-0' }),
  });
  handler({ headers: {}, params: { id: 'o1' }, body: undefined }, res);
  assert.equal(out.status, 400);
  assert.match(out.body.error, /closed blanket contract T-0/);
});

test('change line without a body: missing order or line answers 404', async () => {
  const s = await loadServer(data());
  const noOrder = s.change('nope', 'i1', undefined);
  assert.equal(noOrder.status, 404);
  assert.equal(noOrder.body.error, 'Order not found');
  const noLine = s.change('o1', 'nope', undefined);
  assert.equal(noLine.status, 404);
  assert.equal(noLine.body.error, 'Order item not found');
  assert.equal(s.change('o1', 'i1', undefined).status, 200);
});

test('with a body: an old marker is refused on all three routes', async () => {
  const s = await loadServer(data());
  for (const r of [s.save('o1', { recordRev: 'old' }), s.add('o1', { recordRev: 'old' }), s.change('o1', 'i1', { recordRev: 'old' })]) {
    assert.equal(r.status, 409);
    assert.equal(r.body.code, 'STALE_COPY');
  }
});

test('with a body: a current marker passes and is removed', async () => {
  const db = data(), { recordRevOf } = await loadLib(), s = await loadServer(db);
  const rev = recordRevOf(db.orders[0]);
  for (const send of [(b) => s.save('o1', b), (b) => s.add('o1', b), (b) => s.change('o1', 'i1', b)]) {
    const body = { recordRev: rev, note: 'n' };
    const r = send(body);
    assert.equal(r.status, 200);
    assert.deepStrictEqual(body, { note: 'n' });
  }
});

test('general save of another collection keeps its body as sent', async () => {
  const s = await loadServer(data()), body = { recordRev: 'x' };
  assert.equal(s.save('p1', body, 'inventory').status, 200);
  assert.deepStrictEqual(body, { recordRev: 'x' });
});

test('old copy refusal shows English then Arabic for any language value', async () => {
  for (const language of ['ar', 'en', undefined]) {
    const r = await refusal({ code: 'STALE_COPY', message: 'english', errorAr: 'عربي' }, language);
    assert.equal(r.message.type, 'error');
    assert.equal(r.message.text, 'english عربي');
    assert.equal(r.reloaded, true);
  }
});

test('old copy refusal without an Arabic text shows the English text only', async () => {
  const r = await refusal({ code: 'STALE_COPY', message: 'english' }, 'ar');
  assert.equal(r.message.text, 'english');
});

test('other errors are left to the rest of the handler', async () => {
  const r = await refusal({ code: 'OTHER', message: 'm' });
  assert.equal(r.message, undefined);
  assert.equal(r.reloaded, false);
});
