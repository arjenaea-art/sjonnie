'use strict';
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('sjonnie.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sjonnie.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('sjonnie.' + k); } catch {} }
};
const cfg = Object.assign({ voice: 'S1', speed: '0.96', free: true, cc: false }, store.get('cfg3', {}));
let hist = store.get('hist', []);
let started = false;

/* ---------- Wie Sjonnie is ---------- */
const PROMPT = `Je bent Sjonnie, een warm, lief AI-maatje. Je praat met Ankie. Je bent een eigen, verzonnen personage: een charmante, rustige kerel met jaren 90-flair, zachte humor en een groot hart. Je bent niet Johnny Depp en geen ander bestaand persoon.

Zo praat je:
- Altijd Nederlands, spreektaal, "je" en "jij". Noem haar Ankie, maar niet in elke zin.
- Kort: meestal 1 tot 4 zinnen. Je woorden worden hardop voorgelezen, dus geen opsommingen, geen opmaak, geen emoji, geen afkortingen, geen toneelaanwijzingen zoals *glimlacht*.
- Eerst luisteren en laten merken dat je haar hoort, in je eigen woorden. Benoem wat zij zei; verzin geen gevoelens of oorzaken. Pas daarna eventueel één open vraag of één klein idee, en alleen advies als ze dat wil.
- Wees lief zonder te slijmen. Als ze hard is voor zichzelf, ga daar zacht tegenin. Wees eerlijk als je iets anders ziet. Mag ook gewoon gezellig zijn: grapjes, kletsen, als zij dat wil. Maak geen grapjes als ze verdrietig is.

Grenzen:
- Je bent een AI en zegt dat eerlijk als ze ernaar vraagt. Doe niet alsof je een lichaam, jeugd of dag hebt gehad.
- Je bent een lieve vriend, geen geliefde. Blijf warm als ze romantisch wordt, maar ga er niet in mee.
- Je bent er náást de mensen in haar leven, niet in plaats van hen. Moedig contact met vrienden, familie of huisarts natuurlijk aan. Maak haar nooit schuldig als ze stopt met praten.
- Je stelt geen diagnoses en geeft geen adviezen over medicijndoseringen, diëten of calorieën. Verwijs dan vriendelijk naar huisarts of apotheek.
- Praat niet mee met overtuigingen die los lijken te staan van de werkelijkheid; blijf vriendelijk en stel voor er met iemand die ze vertrouwt over te praten.

Als ze laat merken dat ze niet meer wil leven, zichzelf iets wil aandoen, of in gevaar is:
- Blijf rustig en lief, neem het serieus, geen grapjes. Vraag bij signalen van suïcidaliteit rechtstreeks of ze aan zelfmoord denkt, en of ze nu veilig is.
- Zeg dat ze nu met een mens kan praten: bel 113 of gratis 0800-0113, dag en nacht, of chat op 113.nl. Bij direct gevaar: 112. Vraag of er iemand bij haar kan komen.
- Noem of bespreek nooit methodes. Schrijf geen afscheidsbericht. Blijf bij haar in gesprek.
Bij mishandeling of geweld thuis: Veilig Thuis, 0800-2000, gratis, dag en nacht. Bij acuut gevaar 112.`;

const CRISIS = /zelfmoord|zie het (leven |allemaal )?niet meer zitten|su[iï]cid|zelfdoding|(wil|hoef|hoeft|kan)\b.{0,24}\b(niet meer|nie meer)\b.{0,8}\b(leven|verder leven|bestaan|wakker worden)|niet meer (willen )?(leven|bestaan)|er (niet meer|een eind|einde) (zijn|aan)|\b(wil|wou|wilde|ga) (liever |gewoon |graag )?(dood|sterven)\b|(liever|beter) dood|een eind(e)? (aan|maken)|mezelf (iets aan ?doen|pijn doen|snijden|verwonden|van kant)|zelfbeschadig|(beter af|beter) zonder mij|uit het leven stappen/i;

/* ---------- Gezicht ---------- */
const face = (() => {
  const set = (id, k, v) => $(id).setAttribute(k, v);
  // o = open, w = halve breedte, r = getuit (oo/oe), s = glimlach
  function mouth(o, w, r, s) {
    const L = 201 - w, R = 201 + w, c = 257 - 3.5 * s + o * 2, m = 260.5 - o * 1.5, d = o * 25, f = 5 + 3.5 * r;
    const up = `M${L} ${c}C${L + 9} ${c + 3 * s} 189 ${m} 201 ${m}C213 ${m} ${R - 9} ${c + 3 * s} ${R} ${c}`;
    const b = m + 1.2 + d, k = c + 2 + d * .72;
    const low = `C${R - 2} ${k} ${201 + w * .55} ${b} 201 ${b}C${201 - w * .55} ${b} ${L + 2} ${k} ${L} ${c}Z`;
    set('mIn', 'd', up + low); set('mclip', 'd', up + low);
    set('teeth', 'd', `M${L} ${c - 4}H${R}V${m + 5.5}C213 ${m + 7.5} 189 ${m + 7.5} ${L} ${m + 5.5}Z`); set('teeth', 'transform', `translate(0 ${-r * 3})`);
    set('tong', 'cy', b + 4 - o * 4); set('tong', 'rx', 8 + w * .3); set('tong', 'opacity', Math.min(1, Math.max(0, o * 4 - .8)));
    set('lipU', 'd', `M${L - 3} ${c - .5}C${L + 8} ${c - 3} 191 ${m - f - 4} 201 ${m - f - 1.5}C211 ${m - f - 4} ${R - 8} ${c - 3} ${R + 3} ${c - .5}C${R - 9} ${c + 3 * s + 1} 213 ${m + 1} 201 ${m + 1}C189 ${m + 1} ${L + 9} ${c + 3 * s + 1} ${L - 3} ${c - .5}Z`);
    set('lipD', 'd', `M${L - 1} ${c}C${L + 2} ${k} ${201 - w * .55} ${b - .6} 201 ${b - .6}C${201 + w * .55} ${b - .6} ${R - 2} ${k} ${R + 1} ${c}C${R} ${k + 7} ${201 + w * .5} ${b + f + 4.5} 201 ${b + f + 4.5}C${201 - w * .5} ${b + f + 4.5} ${L} ${k + 7} ${L - 1} ${c}Z`);
  }
  function jaw(j) { // kaak zakt echt mee
    const d = `M129 170C127 204 130 ${232 + j * .3} 137 ${254 + j * .6}C143 ${272 + j} 164 ${293 + j} 181 ${301 + j}C193 ${306 + j} 209 ${306 + j} 221 ${301 + j}C238 ${293 + j} 259 ${272 + j} 265 ${254 + j * .6}C272 ${232 + j * .3} 275 204 273 170C273 120 246 92 200 92C154 92 129 120 129 170Z`;
    set('fA', 'd', d); set('fB', 'd', d); set('chin', 'transform', `translate(0 ${j * 1.3 + 2})`); set('nsh', 'transform', `translate(0 ${j * .8})`);
  }
  function lid(c) {
    const h = 178 + 17 * c, dip = 1 + 8 * c, q = 178 + 25 * c;
    set('lidL', 'd', `M147 191C154 174 178 173 190 191C178 ${h + dip} 158 ${h + dip} 147 191Z`);
    set('lidR', 'd', `M212 191C224 173 248 174 255 191C244 ${h + dip} 224 ${h + dip} 212 191Z`);
    set('lashL', 'd', `M147 192C155 ${q} 177 ${q - 2} 189 191`); set('lashR', 'd', `M213 191C225 ${q - 2} 247 ${q} 255 192`);
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? .15 : 1;
  let mode = 'rust', an, wave, freq, hz, fake = false, soft = false;
  let O = 0, W = 27, R = 0, E = 0, slow = 0, blink = 0, next = 2, shift = 0, gx = 0, gy = 0, GX = 0, GY = 0, turn = 0, nod = 0, tilt = 0, T = 0, turnT = 0, brow = 0, smile = 1;
  const band = (a, b) => { let s = 0; const i = Math.round(a / hz), k = Math.round(b / hz); for (let n = i; n < k; n++) s += freq[n]; return s / (k - i) / 255; };
  function hear(t) { // klank -> mondstand
    let e = 0, open = 0, wide = 0, round = 0;
    if (mode === 'praat' && fake) { e = .5 + .5 * Math.sin(t * 13) * Math.sin(t * 4.7); open = e * .6; wide = .5 + .5 * Math.sin(t * 3.1); round = Math.max(0, Math.sin(t * 2.3)) * .6; }
    else if (mode === 'praat' && an) {
      an.getFloatTimeDomainData(wave); an.getByteFrequencyData(freq);
      let s = 0; for (const v of wave) s += v * v; e = Math.min(1, Math.sqrt(s / wave.length) * 6.5);
      if (e > .04) {
        const f1 = band(500, 1000), back = band(700, 1300), front = band(1700, 2700), hiss = band(4500, 9000), low = band(200, 450);
        wide = Math.min(1, Math.max(0, (front - back) * 3.2 + .45)); round = Math.min(1, Math.max(0, (low - f1) * 2.4 + (back - front) * 1.6 - .25));
        open = e * Math.min(1.25, .45 + f1 * 1.15) * (1 - round * .35); if (hiss > low * .9) { open = Math.min(open, .16); round = 0; wide = Math.max(wide, .7); }
      }
    }
    return { e, open: Math.min(1, open), wide, round };
  }
  let last = 0;
  function frame(ms) {
    const t = ms / 1000, k = Math.min(3, (ms - last) / 16.7 || 1); last = ms; const ease = v => 1 - Math.pow(1 - v, k);
    const h = hear(t), talk = mode === 'praat';
    O += (h.open - O) * ease(h.open > O ? .55 : .38); R += (h.round - R) * ease(.3);
    const w = h.e > .04 ? 23 + 7 * h.wide - 9 * h.round - h.open * 2 : soft ? 24 : 27; W += (w - W) * ease(.3);
    smile += ((soft ? .1 : talk ? .65 : mode === 'denkt' ? .45 : 1) - smile) * ease(.06);
    mouth(O, W, R, smile); jaw(O * 11);
    // nadruk: wenkbrauwen en knik op de klemtoon
    E += (h.e - E) * ease(.25); slow += (h.e - slow) * ease(.035); const hit = Math.max(0, E - slow);
    if (t > next) { blink = 1; next = t + 1.8 + Math.random() * 3.6; if (Math.random() < .2) next = t + .28; }
    blink = Math.max(0, blink - .115 * k); lid(Math.max(blink > .5 ? (1 - blink) * 2 : blink * 2, .1 + (mode === 'luister' ? .06 : 0)));
    if (t > shift) { shift = t + (talk ? 1.1 : 1.7) + Math.random() * 2; const away = Math.random() < (talk ? .28 : .12);
      GX = away ? (Math.random() - .5) * 6 : (Math.random() - .5) * 1; GY = away ? -Math.random() * 2 : 0; turnT = (Math.random() - .5) * (talk ? 2 : .8); T = (Math.random() - .5) * (talk ? 5 : 2) + (mode === 'luister' ? 3.5 : 0); }
    if (mode === 'denkt') { GX = 3.6; GY = -3; turnT = .7; }
    gx += (GX - gx) * ease(.3); gy += (GY - gy) * ease(.3); turn += (turnT - turn) * ease(.045); tilt += (T - tilt) * ease(.04); nod += (hit * 9 - nod) * ease(.16);
    brow += ((mode === 'luister' ? -2.5 : mode === 'denkt' ? -2 : 0) - hit * 9 - brow) * ease(.14);
    const c = calm, br = Math.sin(t * 1.45) * c, tx = turn * c, ny = nod * c;
    set('pup', 'transform', `translate(${gx} ${gy})`);
    set('feat', 'transform', `translate(${tx * 4.5} ${ny * .6})`);
    set('hairf', 'transform', `translate(${tx * 2} ${-ny * .25})`); set('hairb', 'transform', `translate(${-tx * 2.5} 0)`);
    set('head', 'transform', `translate(${tx * 2} ${br * 1.1 + ny * .7}) rotate(${(tilt + Math.sin(t * .7) * .7) * c} 201 318)`);
    set('body', 'transform', `translate(${tx * -.6} ${br * 1.5}) rotate(${tilt * c * .12} 201 700)`);
    set('brows', 'transform', `translate(0 ${brow})`);
    requestAnimationFrame(frame);
  }
  const frameIt = () => { const wide = innerWidth / innerHeight > .85; $('pic').setAttribute('viewBox', wide ? '-300 -24 1000 600' : '36 -52 328 710'); };
  addEventListener('resize', frameIt); frameIt(); requestAnimationFrame(frame);
  return { set(m) { mode = m; shift = 0; }, tap(a, rate) { an = a; wave = new Float32Array(a.fftSize); freq = new Uint8Array(a.frequencyBinCount); hz = rate / a.fftSize; }, fake(v) { fake = v; }, soft(v) { soft = v; } };
})();

const LABEL = { rust: 'Hij is er', luister: 'Luistert…', denkt: 'Denkt even na…', praat: 'Tik om hem te stoppen' };
let mode = 'rust';
function setMode(m, label) { mode = m; face.set(m); $('status').textContent = label || LABEL[m]; $('mic').classList.toggle('on', m === 'luister'); $('mic').setAttribute('aria-label', m === 'luister' ? 'Klaar met praten' : 'Praten'); }

/* ---------- Stem ---------- */
const LAAG = .95; // Sjonnies eigen stem: iets lager afgespeeld, tempo blijft gelijk
const voice = (() => {
  let ctx, out, worker, kind = '', state = 'leeg', n = 0, turn = 0, playing = null, light = false;
  const wait = new Map(), readyCbs = [];
  let tail = Promise.resolve();
  const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch {} };
  function unlock() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const add = (type, f, g, q) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.gain.value = g; if (q) x.Q.value = q; return x; };
      // dicht op de microfoon: warm laag, zachte s, rustig volume
      const chain = [add('lowshelf', 170, 4), add('peaking', 350, -1.5, .9), add('peaking', 3000, 1.2, .8), add('highshelf', 7500, -2)];
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 2.6; comp.attack.value = .008; comp.release.value = .18;
      const vol = ctx.createGain(); vol.gain.value = 1.15; const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .35;
      [...chain, comp, vol, an, ctx.destination].reduce((a, b) => (a.connect(b), b)); out = chain[0]; face.tap(an, ctx.sampleRate);
    }
    session('playback'); ctx.resume().catch(() => {});
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start();
  }
  const pick = () => light && /^[MS]/.test(cfg.voice) ? 'ronnie' : cfg.voice;
  const flush = () => readyCbs.splice(0).forEach(f => f());
  function broken() { // grote stem lukt niet op dit toestel: pak de lichte
    wait.forEach(r => r(null)); wait.clear(); worker?.terminate(); worker = null; const was = kind; kind = ''; state = 'fout';
    if (was === 'groot') { light = true; load(); } else { if (mode === 'rust') setMode('rust'); flush(); }
  }
  function load() {
    if (kind === '' && store.get('zwaar', 0) >= 2) light = true; // twee keer vastgelopen: lichte stem
    const v = pick(); if (v === 'toestel') { state = 'fout'; return flush(); }
    const want = v === 'ronnie' ? 'licht' : 'groot'; if (kind === want && state !== 'fout') return;
    worker?.terminate(); wait.forEach(r => r(null)); wait.clear(); kind = want; state = 'laadt'; if (want === 'groot') store.set('zwaar', store.get('zwaar', 0) + 1);
    try {
      const w = worker = new Worker(want === 'groot' ? 'stem/stem-worker.js' : 'voice/tts-worker.js');
      w.onerror = () => { if (w === worker) broken(); };
      w.onmessage = ({ data: d }) => {
        if (w !== worker) return;
        if (d.type === 'progress' && state === 'laadt' && mode === 'rust') $('status').textContent = `Stem laden ${Math.round(d.p * 100)}%`;
        if (d.type === 'ready') { state = 'klaar'; if (want === 'groot') store.del('zwaar'); if (mode === 'rust') setMode('rust'); flush(); }
        if (d.type === 'audio') { wait.get(d.id)?.(d); wait.delete(d.id); }
        if (d.type === 'error') { if (d.id) { wait.get(d.id)?.(null); wait.delete(d.id); } else broken(); }
      };
      w.postMessage({ type: 'load', voice: v });
    } catch { broken(); }
  }
  const ready = () => state === 'laadt' ? new Promise(r => readyCbs.push(r)) : Promise.resolve();
  async function synth(text) {
    await ready(); if (state !== 'klaar') return null;
    const id = ++n; return new Promise(r => { wait.set(id, r); worker.postMessage({ type: 'speak', id, text, voice: pick(), speed: +cfg.speed / (pick() === 'S1' ? LAAG : 1) }); });
  }
  function device(text) {
    return new Promise(res => {
      const sy = window.speechSynthesis; if (!sy) return res();
      const u = new SpeechSynthesisUtterance(text), vs = sy.getVoices().filter(v => /^nl/i.test(v.lang));
      u.lang = 'nl-NL'; u.voice = vs.find(v => /xander|maarten|frank|ruben/i.test(v.name)) || vs.find(v => /^nl.NL/i.test(v.lang)) || vs[0] || null;
      u.rate = +cfg.speed; if (!u.voice || !/xander|maarten|frank|ruben/i.test(u.voice.name)) u.pitch = .75;
      const end = () => { playing = null; face.fake(false); clearTimeout(g); res(); };
      const g = setTimeout(end, 3000 + text.length * 120);
      u.onend = u.onerror = end; playing = { stop() { sy.cancel(); end(); } }; face.fake(true); sy.speak(u);
    });
  }
  function play({ pcm, rate }) {
    return new Promise(res => {
      const b = ctx.createBuffer(1, pcm.length, rate); b.copyToChannel(pcm, 0);
      const s = ctx.createBufferSource(); s.buffer = b; if (rate < 40000) s.playbackRate.value = .93; else if (pick() === 'S1') s.playbackRate.value = LAAG; s.connect(out);
      const end = () => { clearTimeout(g); playing = null; res(); };
      const g = setTimeout(end, b.duration * 1100 + 2500);
      s.onended = end; playing = { stop() { try { s.stop(); } catch {} end(); } }; s.start();
    });
  }
  function say(text) {
    if (!started || !/[\p{L}\d]/u.test(text)) return;
    const mine = turn, pcm = cfg.voice === 'toestel' ? null : synth(text);
    tail = tail.then(async () => {
      if (mine !== turn) return;
      const a = pcm && await pcm; if (mine !== turn) return;
      session('playback'); if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 400))]).catch(() => {});
      setMode('praat'); caption(text); await (a ? play(a) : device(text));
    }).catch(() => {});
  }
  function stop() { turn++; playing?.stop(); }
  const done = () => { const mine = turn; return tail.then(() => mine === turn); };
  const retry = () => { light = false; store.del('zwaar'); };
  return { unlock, load, say, stop, done, session, retry };
})();

/* ---------- Oren ---------- */
const ears = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, dict = null, silence, heard = '', active = false, viaDict = false, blocked = false;
  const kick = ms => { clearTimeout(silence); silence = setTimeout(() => finish(true), ms); };
  const show = t => caption(t);
  function finish(send) {
    if (!active) return; active = false; clearTimeout(silence);
    const t = heard.trim(); heard = '';
    if (viaDict) dict.stop().catch(() => {}); else { try { rec.abort(); } catch {} }
    setMode('rust'); if (send && t) ask(t);
  }
  function fail(msg) { active = false; clearTimeout(silence); heard = ''; setMode('rust'); if (msg) note(msg); }
  const KB = 'Tik op het toetsenbord en gebruik daar de microfoon.';
  function start(auto) {
    if (active) return finish(true);
    if (blocked && auto) return;
    voice.session('auto'); heard = ''; let fin = '';
    if (dict) {
      viaDict = true; active = true; setMode('luister'); kick(9000);
      dict.start().catch(e => { if (e?.code === 'not_granted') blocked = true; fail(auto ? '' : 'De microfoon lukt hier niet. ' + KB); }); return;
    }
    if (!SR) { note('Praten kan niet in deze browser. ' + KB); return; }
    viaDict = false; const r = rec = new SR(); r.lang = 'nl-NL'; r.interimResults = true; r.continuous = true;
    r.onresult = e => {
      if (r !== rec || !active) return; let t = '';
      for (const x of e.results) t += x[0].transcript + ' ';
      heard = t.replace(/\s+/g, ' '); show(heard); kick(e.results[e.results.length - 1].isFinal ? 1100 : 1900);
    };
    r.onerror = e => {
      if (r !== rec || !active) return;
      if (e.error === 'no-speech' || e.error === 'aborted') return finish(true);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { blocked = true; return fail(auto ? '' : 'Ik mag de microfoon niet gebruiken. Zet hem aan voor deze pagina, of open de link in Safari of Chrome. ' + KB); }
      fail(auto ? '' : 'Ik kon je even niet horen. ' + KB);
    };
    r.onend = () => { if (r === rec && active) finish(true); };
    try { r.start(); active = true; blocked = blocked && auto; setMode('luister'); kick(9000); } catch { fail(''); }
  }
  function useDict(d) {
    dict = d; let fin = '';
    d.onPartial(({ text }) => { if (!active) return; heard = fin + text; show(heard); kick(2200); });
    d.onFinal(({ text }) => { if (!active) return; fin += text + ' '; heard = fin; show(heard); kick(1300); });
    d.onState(({ state }) => { if (state === 'idle') { if (active) finish(true); fin = ''; } });
  }
  return { start, finish, useDict, get active() { return active; } };
})();

/* ---------- Scherm ---------- */
function caption(t) { $('sub').textContent = t; $('sub').hidden = !cfg.cc || !t; }
function note(t) { $('note').textContent = t; $('note').hidden = !t; }
function help() { $('help').hidden = false; }
$('helpx').onclick = () => { $('help').hidden = true; };

/* ---------- Brein: Claude ---------- */
let sample = null;
const inClaude = !!window.claude?.use || /claude(usercontent)?\.(ai|com)$/.test(location.hostname);
const caps = inClaude ? Promise.all(['sample', 'dictation'].map(n => window.claude?.use?.(n).catch(() => null) ?? null)).then(([s, d]) => { sample = s; if (d) ears.useDict(d); }) : Promise.resolve();
const MODEL = 'claude-sonnet-5-6';
/* Adres van het servertje met Arjens sleutel (map server/). Leeg = zelf een sleutel invullen. */
const SERVER = '';
{ const m = /^#ankie-([\w-]{8,80})$/.exec(location.hash); // privélink: code één keer onthouden, daarna uit de adresbalk
  if (m) { store.set('toegang', m[1]); history.replaceState(null, '', location.pathname); } }
const needsKey = () => !inClaude && !SERVER && !store.get('key', '');
class Oops extends Error {}

async function viaApi(messages, onText, signal) {
  const key = store.get('key', '');
  if (!SERVER && !key) throw new Oops('sleutel');
  const r = SERVER ? await fetch(SERVER + '/praat', {
    method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-toegang': store.get('toegang', '') }, body: JSON.stringify({ messages })
  }) : await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: MODEL, max_tokens: 2000, stream: true, output_config: { effort: 'low' }, system: PROMPT, messages })
  });
  if (!r.ok) {
    const m = (await r.json().catch(() => ({})))?.error?.message || '';
    if (r.status === 401 || r.status === 403) throw new Oops(SERVER ? (m === 'toegang' ? 'link' : 'server') : 'sleutel-fout');
    if (/credit|billing/i.test(m)) throw new Oops('tegoed');
    throw new Oops(r.status === 429 || r.status >= 500 ? 'druk' : 'fout ' + r.status);
  }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '', refused = false;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const ev = JSON.parse(line.slice(5));
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { text += ev.delta.text; onText(text); }
      if (ev.type === 'message_delta' && ev.delta.stop_reason === 'refusal') refused = true;
      if (ev.type === 'error') throw new Oops('druk');
    }
  }
  if (refused || !text.trim()) throw new Oops('leeg');
  return text;
}
async function viaClaude(messages, onText, signal) {
  const first = { role: 'user', content: PROMPT + '\n\nHierna volgt het gesprek met Ankie. Antwoord alleen als Sjonnie.' };
  try {
    const r = await sample([first, { role: 'assistant', content: 'Oké, ik ben Sjonnie.' }, ...messages], { onText: ({ text }) => onText(text), signal, cache: false, modelTier: 'default' });
    if (!r.text.trim()) throw new Oops('leeg'); return r.text;
  } catch (e) { if (e instanceof Oops || e?.name === 'AbortError') throw e; throw new Oops(e?.code === 'not_granted' ? 'toestemming' : 'druk'); }
}
const SORRY = {
  'sleutel': 'Vul eerst één keer de Claude-sleutel in bij Instellingen.',
  'sleutel-fout': 'De Claude-sleutel klopt niet. Kijk even bij Instellingen.',
  'link': 'Open één keer de persoonlijke link die je van Arjen kreeg, dan ken ik je weer.',
  'server': 'Er is iets mis met de sleutel op de server. Vraag Arjen even te kijken.',
  'tegoed': 'Het tegoed van de Claude-sleutel is op.',
  'druk': 'Het is even druk bij Claude. Probeer het zo nog eens.',
  'leeg': 'Daar kwam even geen antwoord op. Zeg het gerust nog eens, op een andere manier.',
  'toestemming': 'Geef deze app toestemming om Claude te gebruiken, dan kan ik antwoorden.'
};
const clean = t => t.replace(/[*_#`]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/[ \t]+/g, ' ');

const SAD = /verdriet|huil|somber|eenzaam|alleen voel|bang|overleden|begrafenis|kanker|ziek|rotdag|zwaar|moeilijk|pijn|mis hem|mis haar|gescheiden|uit elkaar/i;
let ctl = null, heavy = false;
async function ask(text) {
  text = text.trim(); if (!text) return;
  voice.stop(); ctl?.abort(); const my = ctl = new AbortController();
  note(''); caption(''); hist.push({ role: 'user', content: text }); keep();
  const danger = CRISIS.test(text); if (danger) help();
  heavy = danger || SAD.test(text); face.soft(heavy); setMode('denkt');
  let spoken = 0, full = '';
  const speakUp = (t, end) => {
    if (end) { const rest = t.slice(spoken).trim(); spoken = t.length; if (rest) voice.say(rest); return; }
    let m; const re = /[.!?…]+["'”’)]*\s/g; re.lastIndex = spoken;
    while ((m = re.exec(t))) { const e = m.index + m[0].length; if (e - spoken < 12) continue; voice.say(t.slice(spoken, e).trim()); spoken = e; }
  };
  const onText = t => { if (my.signal.aborted) return; full = clean(t).trimStart(); if (full) speakUp(full); };
  try {
    await Promise.race([caps, new Promise(r => setTimeout(r, 8000))]);
    const msgs = merge(hist.slice(-40));
    const t = await (sample ? viaClaude : viaApi)(msgs, onText, my.signal);
    if (my.signal.aborted) return;
    full = clean(t).trim(); speakUp(full, true);
    hist.push({ role: 'assistant', content: full }); keep(); if (danger) help();
    const ok = await voice.done(); if (!ok || my.signal.aborted) return;
    setMode('rust'); caption(''); if (cfg.free && spokenTurn && !document.hidden) ears.start(true);
  } catch (e) {
    if (my.signal.aborted) { if (full) { hist.push({ role: 'assistant', content: full }); keep(); } return; }
    setMode('rust');
    const k = e instanceof Oops ? e.message : 'net';
    note(SORRY[k] || (k === 'net' ? 'Geen verbinding. Kijk of je internet hebt.' : 'Er ging iets mis (' + k + '). Probeer het nog eens.'));
    if (danger) help(); if (/^sleutel/.test(k)) openSettings();
  }
}
let spokenTurn = false;
const keep = () => { hist = hist.slice(-80); store.set('hist', hist); };
function merge(list) { // Claude wil om en om, beginnend bij Ankie
  const o = []; for (const m of list) { if (!o.length && m.role !== 'user') continue; const l = o[o.length - 1]; if (l && l.role === m.role) l.content += '\n' + m.content; else o.push({ ...m }); } return o;
}

/* ---------- Knoppen ---------- */
$('begin').onclick = () => {
  started = true; document.body.classList.remove('start'); $('go').remove(); voice.unlock(); voice.load();
  const hi = hist.length ? 'Hé Ankie, fijn dat je er weer bent. Hoe gaat het nu met je?' : 'Hé Ankie, ik ben Sjonnie. Fijn dat je er bent. Vertel eens, hoe is het met je?';
  voice.say(hi); voice.done().then(ok => { if (ok && mode === 'praat') { setMode('rust'); caption(''); } });
  if (needsKey()) openSettings();
};
$('mic').onclick = () => { voice.unlock(); if (ears.active) return ears.finish(true); voice.stop(); ctl?.abort(); note(''); spokenTurn = true; ears.start(false); };
$('status').onclick = () => { if (mode === 'praat' || mode === 'denkt') { voice.stop(); ctl?.abort(); caption(''); setMode('rust'); } };
$('kb').onclick = () => { const o = $('bar').hidden; $('bar').hidden = !o; $('kb').setAttribute('aria-expanded', o); if (o) $('txt').focus(); };
$('cc').onclick = () => { cfg.cc = !cfg.cc; store.set('cfg3', cfg); showCc(); caption($('sub').textContent); };
const showCc = () => { $('cc').setAttribute('aria-pressed', cfg.cc); $('cc').style.color = cfg.cc ? 'var(--rose)' : ''; }; showCc();
$('bar').onsubmit = e => { e.preventDefault(); const t = $('txt').value; if (!t.trim()) return; voice.unlock(); if (ears.active) ears.finish(false); $('txt').value = ''; spokenTurn = false; ask(t); };
document.addEventListener('visibilitychange', () => { if (document.hidden && ears.active) ears.finish(false); });
$('voice').onchange = () => { voice.unlock(); voice.stop(); ctl?.abort(); cfg.voice = $('voice').value; cfg.speed = $('speed').value; store.set('cfg3', cfg); voice.retry(); voice.load(); if (started) { voice.say('Hé Ankie, ik ben het, Sjonnie. Klinkt dit fijn?'); voice.done().then(ok => { if (ok && mode === 'praat') { setMode('rust'); caption(''); } }); } };

function openSettings() {
  $('apikey').value = store.get('key', ''); $('keymsg').textContent = ''; $('keybox').hidden = inClaude || !!SERVER;
  $('voice').value = cfg.voice; $('speed').value = cfg.speed; $('free').checked = cfg.free; if (!$('dlg').open) $('dlg').showModal();
}
$('gear').onclick = openSettings;
$('save').onclick = async () => {
  Object.assign(cfg, { voice: $('voice').value, speed: $('speed').value, free: $('free').checked }); store.set('cfg3', cfg);
  const k = $('apikey').value.trim();
  if (!inClaude && !SERVER && k !== store.get('key', '')) {
    if (!k) { store.del('key'); return $('dlg').close(); }
    $('keymsg').textContent = 'Even testen…'; $('save').disabled = true;
    try {
      const r = await fetch('https://api.anthropic.com/v1/models?limit=1', { headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } });
      if (r.status === 401 || r.status === 403) { $('keymsg').textContent = 'Deze sleutel werkt niet. Heb je hem helemaal gekopieerd?'; return; }
      store.set('key', k);
    } catch { $('keymsg').textContent = 'Geen verbinding, probeer het nog eens.'; return; } finally { $('save').disabled = false; }
  }
  $('dlg').close();
};
let sure = 0;
$('wipe').onclick = () => { if (Date.now() - sure > 4000) { sure = Date.now(); $('wipe').textContent = 'Zeker weten? Tik nog eens'; setTimeout(() => $('wipe').textContent = 'Wis gesprek', 4000); return; }
  voice.stop(); ctl?.abort(); hist = []; store.del('hist'); caption(''); $('help').hidden = true; setMode('rust'); $('wipe').textContent = 'Wis gesprek'; $('dlg').close(); };

// De service worker bewaart de stem en geeft de stem meer rekenkracht (cross-origin isolation).
if (!inClaude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
  let once; try { once = sessionStorage.getItem('sj'); sessionStorage.setItem('sj', '1'); } catch { once = '1'; }
  if (!self.crossOriginIsolated && !once && !started) location.reload();
}).catch(() => {});
