/* Sjonnies stem: Supertonic 3, draait helemaal op het toestel zelf. */
importScripts('../voice/ort.wasm.min.js');
const here = new URL('.', self.location.href).href, rt = new URL('../voice/', here).href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 1;
ort.env.wasm.wasmPaths = { wasm: rt + 'ort-wasm-simd-threaded.wasm', mjs: rt + 'ort-wasm-simd-threaded.mjs' };
const RATE = 44100, CHUNK = 512 * 6, DIM = 144, TOTAL = 159.5e6;
let S = null, chars, styles = {}, got = 0, steps = 5;

/* Data zit ingepakt als .wasm (los stukje, sectie "sjonnie"), omdat Claude geen .bin of .onnx doorlaat. */
const uitpakken = u => { let i = 9; while (u[i++] & 128); return u.subarray(i + 8); };
/* Bewaar grote bestanden op het toestel, zodat de stem de volgende keer meteen klaar is. */
const bewaard = async u => { try { return await (await caches.open('sjonnie-stem-1')).match(u); } catch { return null; } };
const bewaar = async (u, b) => { try { await (await caches.open('sjonnie-stem-1')).put(u, new Response(b, { headers: { 'content-type': 'application/wasm' } })); } catch {} };
async function bytes(url) {
  const oud = await bewaard(url), r = oud || await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); got += b.length; if (!oud) await bewaar(url, b); return b; }
  const parts = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; postMessage({ type: 'progress', p: Math.min(.99, got / TOTAL) }); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } if (!oud) await bewaar(url, out); return out;
}
async function load() {
  if (S) return;
  const m = await (await fetch(here + 'model.json')).json(); chars = m.chars;
  ort.env.wasm.wasmBinary = (await bytes(rt + 'ort-wasm-simd-threaded.wasm')).buffer;
  const s = {};
  for (const [n, k] of Object.entries(m.parts)) { // één voor één, scheelt geheugen op een telefoon
    const ps = await Promise.all(Array.from({ length: k }, (_, i) => bytes(`${here}${n}.${i}.wasm`).then(uitpakken)));
    let all = ps[0]; if (k > 1) { all = new Uint8Array(ps.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of ps) { all.set(p, o); o += p.length; } }
    s[n] = await ort.InferenceSession.create(all, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  }
  S = s;
}
async function style(v) {
  if (!styles[v]) { const f = new Float32Array(uitpakken(new Uint8Array(await (await fetch(here + v + '.wasm')).arrayBuffer())).slice().buffer); styles[v] = { ttl: new ort.Tensor('float32', f.slice(0, 12800), [1, 50, 256]), dp: new ort.Tensor('float32', f.slice(12800), [1, 8, 16]) }; }
  return styles[v];
}
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.28318530718 * Math.random());
function tidy(t) {
  t = t.normalize('NFKD').replace(/[–—‑]/g, '-').replace(/[“”„]/g, '"').replace(/[‘’´`]/g, "'").replace(/…/g, '...').replace(/[_\[\]|\/#]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/[.!?;:,'")]$/.test(t)) t += '.';
  return `<nl>${t}</nl>`;
}
async function speak(text, v, speed) {
  const t0 = performance.now(), st = await style(v), ids = [...tidy(text)].map(c => chars[c.codePointAt(0)]).filter(x => x !== undefined);
  const T = ids.length, text_ids = new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, T]), text_mask = new ort.Tensor('float32', new Float32Array(T).fill(1), [1, 1, T]);
  const dur = Object.values(await S.duration_predictor.run({ text_ids, style_dp: st.dp, text_mask }))[0].data[0] / speed;
  const text_emb = Object.values(await S.text_encoder.run({ text_ids, style_ttl: st.ttl, text_mask }))[0];
  const n = Math.floor(dur * RATE), L = Math.ceil(n / CHUNK), latent_mask = new ort.Tensor('float32', new Float32Array(L).fill(1), [1, 1, L]);
  let x = new ort.Tensor('float32', Float32Array.from({ length: DIM * L }, gauss), [1, DIM, L]);
  const total_step = new ort.Tensor('float32', new Float32Array([steps]), [1]);
  for (let i = 0; i < steps; i++) x = Object.values(await S.vector_estimator.run({ noisy_latent: x, text_emb, style_ttl: st.ttl, text_mask, latent_mask, current_step: new ort.Tensor('float32', new Float32Array([i]), [1]), total_step }))[0];
  const pcm = Object.values(await S.vocoder.run({ latent: x }))[0].data.slice(0, n);
  const load = (performance.now() - t0) / 1000 / dur; if (load > .8 && steps > 4) steps--; // trager toestel: iets minder verfijnen
  return pcm;
}
let chain = Promise.resolve();
onmessage = ({ data }) => { chain = chain.then(async () => {
  try {
    if (data.type === 'load') { await load(); await style(data.voice); postMessage({ type: 'ready' }); }
    if (data.type === 'speak') { const pcm = await speak(data.text, data.voice, data.speed); postMessage({ type: 'audio', id: data.id, pcm, rate: RATE }, [pcm.buffer]); }
  } catch (e) { postMessage({ type: 'error', id: data.id, message: String(e && e.message || e) }); }
}); };
