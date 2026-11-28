// node run_bench.mjs <RUN> [conc]
// Sends every bench case through the SheetCheck preview's /api/review-sheet exactly like the UI does
// (full sheet as JPEG + bottom-right title-block crop). Images are pushed into the tab over CDP, so the page
// never needs to reach localhost. Results land in bench/resultados/<RUN>__<case>.json.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const [run = 'r1', conc = '3'] = process.argv.slice(2);
const out = path.join(here, 'resultados');
fs.mkdirSync(out, { recursive: true });
const g = JSON.parse(fs.readFileSync(path.join(here, 'cases', 'gabarito.json'), 'utf8'));
const files = [...g.bases.map((b) => b.arquivo), ...g.casos.map((c) => c.arquivo)];

const tabs = await (await fetch('http://127.0.0.1:9333/json')).json();
const t = tabs.find((t) => t.type === 'page' && t.url.includes('ais-dev-'));
if (!t) { console.log('aba de prévia do app não encontrada'); process.exit(1); }
const ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 0 });
let id = 0; const pend = {};
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (pend[m.id]) { pend[m.id](m); delete pend[m.id]; } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });

const pageFn = `async (dataUrl, label) => {
  const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = dataUrl; });
  const jpg = (sx, sy, sw, sh, max) => { const k = Math.min(1, max / Math.max(sw, sh)); const c = document.createElement('canvas');
    c.width = Math.round(sw * k); c.height = Math.round(sh * k); const x = c.getContext('2d'); x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height); x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.92); };
  const W = img.naturalWidth, H = img.naturalHeight, cw = Math.round(W * 0.42), ch = Math.round(H * 0.42);
  const body = JSON.stringify({ imageBase64: jpg(0, 0, W, H, 6000), mimeType: 'image/jpeg', titleCropBase64: jpg(W - cw, H - ch, cw, ch, 2400),
    sheetLabel: label, projectName: '', discipline: '', sheetSize: 'A3' });
  let res, j;
  for (let a = 0; a < 3; a++) {
    res = await fetch('/api/review-sheet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    j = await res.json().catch(() => ({ error: 'unreadable' }));
    if (res.status !== 429 && res.status < 500) break;
    await new Promise((r) => setTimeout(r, 15000 * (a + 1)));
  }
  return JSON.stringify({ http: res.status, resposta: j });
}`;

let idx = 0, done = 0;
const worker = async () => {
  while (idx < files.length) {
    const f = files[idx++];
    const dst = path.join(out, `${run}__${f.replace(/\.png$/, '')}.json`);
    if (fs.existsSync(dst)) { done++; continue; }
    const b64 = fs.readFileSync(path.join(here, 'cases', f)).toString('base64');
    const t0 = Date.now();
    const r = await send('Runtime.evaluate', {
      expression: `(${pageFn})('data:image/png;base64,${b64}', ${JSON.stringify(f)})`,
      awaitPromise: true, returnByValue: true,
    });
    const v = r.result?.result?.value;
    const rec = v ? { arquivo: f, ms: Date.now() - t0, ...JSON.parse(v) } : { arquivo: f, ms: Date.now() - t0, http: 0, erro: JSON.stringify(r.result?.exceptionDetails ?? r).slice(0, 400) };
    fs.writeFileSync(dst, JSON.stringify(rec, null, 1));
    done++;
    console.log(`${done}/${files.length} ${f} http=${rec.http} ${(rec.ms / 1000).toFixed(0)}s`);
  }
};
await Promise.all(Array.from({ length: Number(conc) }, worker));
ws.close();
console.log('fim');
