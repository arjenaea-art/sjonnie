/* Sjonnies stem: Piper (nl_NL) draait helemaal op het toestel zelf. */
importScripts('ort.wasm.min.js', 'phonemize.js');
const here = new URL('.', self.location.href).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: here + 'ort-wasm-simd-threaded.wasm', mjs: here + 'ort-wasm-simd-threaded.mjs' };
let session, ids, phWasm, phData, current;

async function bytes(url, onProgress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) return r.arrayBuffer();
  const parts = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress && onProgress(n); }
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}

async function load(voice) {
  if (current === voice && session) return;
  const got = [0, 0, 0], total = 47.8e6;
  const tell = i => n => { got[i] = n; postMessage({ type: 'progress', p: Math.min(.99, (got[0] + got[1] + got[2]) / total) }); };
  const [w, d, i, m, rt] = await Promise.all([
    phWasm || bytes(here + 'phonemize.wasm'), phData || bytes(here + 'phonemize.bin', tell(1)),
    ids || fetch(here + 'ids.json').then(r => r.json()), bytes(here + voice + '.onnx', tell(0)),
    session ? null : bytes(here + 'ort-wasm-simd-threaded.wasm', tell(2))]);
  phWasm = w; phData = d; ids = i;
  if (rt) ort.env.wasm.wasmBinary = rt;
  if (session) await session.release();
  session = await ort.InferenceSession.create(new Uint8Array(m), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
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
