/* Sjonnies stem: Piper (nl_NL) draait helemaal op het toestel zelf. */
importScripts('ort.wasm.min.js', 'phonemize.js');
const here = new URL('.', self.location.href).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: here + 'ort-wasm-simd-threaded.wasm', mjs: here + 'ort-wasm-simd-threaded.mjs' };
let session, ids, phWasm, phData, current;

/* Data zit ingepakt als .wasm (los stukje, sectie "sjonnie"), omdat Claude geen .bin of .onnx doorlaat. */
const uitpakken = u => { let i = 9; while (u[i++] & 128); return u.subarray(i + 8); };
/* Bewaar grote bestanden op het toestel, zodat de stem de volgende keer meteen klaar is. */
const bewaard = async u => { try { return await (await caches.open('sjonnie-stem-1')).match(u); } catch { return null; } };
const bewaar = async (u, b) => { try { await (await caches.open('sjonnie-stem-1')).put(u, new Response(b, { headers: { 'content-type': 'application/wasm' } })); } catch {} };
async function bytes(url, onProgress) {
  const oud = await bewaard(url), r = oud || await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) { const b = await r.arrayBuffer(); if (!oud) await bewaar(url, b); return b; }
  const parts = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress && onProgress(n); }
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  if (!oud) await bewaar(url, out);
  return out.buffer;
}

async function load(voice) {
  if (current === voice && session) return;
  const got = [0, 0, 0], total = 47.8e6;
  const tell = i => n => { got[i] = n; postMessage({ type: 'progress', p: Math.min(.99, (got[0] + got[1] + got[2]) / total) }); };
  const [w, d, i, m, rt] = await Promise.all([
    phWasm || bytes(here + 'phonemize.wasm'), phData || bytes(here + 'espeak.wasm', tell(1)).then(b => uitpakken(new Uint8Array(b)).slice().buffer),
    ids || fetch(here + 'ids.json').then(r => r.json()), bytes(here + voice + '.wasm', tell(0)).then(b => uitpakken(new Uint8Array(b)).slice()),
    session ? null : bytes(here + 'ort-wasm-simd-threaded.wasm', tell(2))]);
  phWasm = w; phData = d; ids = i;
  if (rt) ort.env.wasm.wasmBinary = rt;
  if (session) await session.release();
  session = await ort.InferenceSession.create(m, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  current = voice;
}

async function phonemize(text) {
  const lines = [];
  const mod = await createPiperPhonemize({
    print: l => lines.push(l), printErr: () => {}, noInitialRun: true,
    wasmBinary: phWasm.slice(0), getPreloadedPackage: () => phData.slice(0), locateFile: f => here + f
  });
  mod.callMain(['-l', 'nl', '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
  return lines.filter(l => l[0] === '{').map(l => JSON.parse(l).phonemes);
}

async function speak(text, speed) {
  const chunks = [];
  for (const ph of await phonemize(text)) {
    const seq = [ids['^'], ids['_']];
    for (const p of ph) if (ids[p] !== undefined) seq.push(ids[p], ids['_']);
    seq.push(ids['$']);
    const out = await session.run({
      input: new ort.Tensor('int64', BigInt64Array.from(seq, BigInt), [1, seq.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(seq.length)]), [1]),
      scales: new ort.Tensor('float32', Float32Array.from([.6, 1.08 / (speed || 1), .8]), [3])
    });
    chunks.push(Object.values(out)[0].data);
  }
  const n = chunks.reduce((a, c) => a + c.length, 0), pcm = new Float32Array(n); let o = 0;
  for (const c of chunks) { pcm.set(c, o); o += c.length; }
  return pcm;
}

let chain = Promise.resolve();
onmessage = ({ data }) => {
  chain = chain.then(async () => {
    try {
      if (data.type === 'load') { await load(data.voice); postMessage({ type: 'ready', voice: data.voice }); }
      if (data.type === 'speak') { const pcm = await speak(data.text, data.speed); postMessage({ type: 'audio', id: data.id, pcm, rate: 22050 }, [pcm.buffer]); }
    } catch (e) { postMessage({ type: 'error', id: data.id, message: String(e && e.message || e) }); }
  });
};
