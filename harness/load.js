// Runs the extracted regions against stand-ins and made-up data.
// Any name the code uses that is not given here is a stand-in that returns undefined ("nothing to refuse").
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const root = process.env.TREE || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
export const region = (f, name) => {
  const l = read(f).split('\n');
  const a = l.indexOf(`//==== region ${name} ====`), b = l.indexOf(`//==== end ${name} ====`);
  if (a < 0 || b < 0) throw new Error('region not found: ' + name);
  return l.slice(a + 1, b).join('\n');
};
export const loadLib = () => import(pathToFileURL(path.join(root, 'shared/orderRev.js')).href);
const standIn = () => () => undefined;
const stubScope = (known) => new Proxy(known, {
  has: (t, k) => typeof k === 'string' && (k in t || !(k in globalThis)),
  get: (t, k) => (k in t ? t[k] : typeof k === 'symbol' ? undefined : standIn()),
});
const reply = () => { const out = { status: 200, body: undefined };
  const r = { status(s) { out.status = s; return r; }, json(b) { out.body = b; return r; } }; return { out, r }; };

// loadServer(db) -> { save(id, body, col), add(id, body), change(id, itemId, body) }, each returns { status, body }.
// body may be left out (a request without a body has req.body === undefined).
export async function loadServer(db) {
  const lib = await loadLib(), routes = {}, out = {};
  const app = {}; ['get', 'post', 'put', 'delete'].forEach(m => app[m] = (p, ...h) => { routes[m] = h[h.length - 1]; });
  const scope = { ...lib, app, __out: out, console, Date, JSON, Math, Object, Array, String, Number, Boolean,
    getDb: () => db, getDbPath: () => 'mem' };
  const code = read('server.js').replace('const updateInCollection = ', '__out.update = ');
  vm.runInNewContext(`with (__scope) { ${code} }`, { __scope: stubScope(scope), console });
  const call = (h, params, body) => { const { out: o, r } = reply(); h({ headers: {}, body, query: {}, params }, r, () => {}); return o; };
  return {
    save: (id, body, col = 'orders') => call(out.update(col), { id }, body),
    add: (id, body) => call(routes.post, { id }, body),
    change: (id, itemId, body) => call(routes.put, { id, itemId }, body),
  };
}

// refusal(err, language) -> the message the screen shows for a refused save, after running region s03-refusal.
export async function refusal(err, language = 'en') {
  let message, reloaded = false;
  const scope = { err, language, setMessage: (m) => { message = m; }, fetchData: async () => { reloaded = true; }, String, Array, Boolean, JSON, Object };
  const fn = vm.runInNewContext(`with (__scope) { (async () => { ${region('components/OrderManagement.tsx', 's03-refusal')}\n }) }`, { __scope: stubScope(scope) });
  await fn();
  return { message, reloaded };
}
