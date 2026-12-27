'use strict';
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('sjonnie.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sjonnie.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('sjonnie.' + k); } catch {} }
};
const cfg = Object.assign({ voice: 'S1', speed: '0.96', free: true, cc: false, plek: 'water' }, store.get('cfg3', {}));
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
      const vol = ctx.createGain(); vol.gain.value = 1.15;
      [...chain, comp, vol, ctx.destination].reduce((a, b) => (a.connect(b), b)); out = chain[0];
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
      const end = () => { playing = null; face.hush(); clearTimeout(g); res(); };
      const g = setTimeout(end, 3000 + text.length * 120);
      u.onend = u.onerror = end; playing = { stop() { sy.cancel(); end(); } }; const t0 = performance.now(); face.speak(lipTrack(text, null, 0, Math.max(.8, text.length * .068 / +cfg.speed)), () => (performance.now() - t0) / 1000); sy.speak(u);
    });
  }
  function play({ pcm, rate }, text) {
    return new Promise(res => {
      const b = ctx.createBuffer(1, pcm.length, rate); b.copyToChannel(pcm, 0);
      const s = ctx.createBufferSource(); s.buffer = b; if (rate < 40000) s.playbackRate.value = .93; else if (pick() === 'S1') s.playbackRate.value = LAAG; s.connect(out);
      const end = () => { clearTimeout(g); playing = null; face.hush(); res(); };
      const g = setTimeout(end, b.duration * 1100 + 2500);
      s.onended = end; playing = { stop() { try { s.stop(); } catch {} end(); } }; const v = s.playbackRate.value, lips = lipTrack(text, pcm, rate), t0 = ctx.currentTime + (ctx.outputLatency || ctx.baseLatency || .02); s.start(); face.speak(lips, () => (ctx.currentTime - t0) * v);
    });
  }
  function say(text) {
    if (!started || !/[\p{L}\d]/u.test(text)) return;
    const mine = turn, pcm = cfg.voice === 'toestel' ? null : synth(text);
    tail = tail.then(async () => {
      if (mine !== turn) return;
      const a = pcm && await pcm; if (mine !== turn) return;
      session('playback'); if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 400))]).catch(() => {});
      setMode('praat'); caption(text); await (a ? play(a, text) : device(text));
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

/* Twee breinen: een sleutel die met sk-ant begint is Claude, elke andere is Gemini. */
const isClaude = k => k.startsWith('sk-ant');
const GEMINI = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'], GAPI = 'https://generativelanguage.googleapis.com/v1beta/models';
const claudeReq = (key, messages) => ['https://api.anthropic.com/v1/messages', { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
  { model: MODEL, max_tokens: 2000, stream: true, output_config: { effort: 'low' }, system: PROMPT, messages }];
const geminiReq = (key, messages, model, think) => [`${GAPI}/${model}:streamGenerateContent?alt=sse`, { 'content-type': 'application/json', 'x-goog-api-key': key },
  { systemInstruction: { parts: [{ text: PROMPT }] }, contents: messages.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })), generationConfig: { maxOutputTokens: 2000, ...(think ? { thinkingConfig: { thinkingLevel: 'low' } } : {}) } }];

async function viaApi(messages, onText, signal) {
  const key = store.get('key', '');
  if (!SERVER && !key) throw new Oops('sleutel');
  const tries = SERVER ? [[SERVER + '/praat', { 'content-type': 'application/json', 'x-toegang': store.get('toegang', '') }, { messages }]]
    : isClaude(key) ? [claudeReq(key, messages)] : [geminiReq(key, messages, GEMINI[0], true), geminiReq(key, messages, GEMINI[1], true), geminiReq(key, messages, GEMINI[1], false)];
  let last;
  for (let i = 0; i < tries.length; i++) {
    // te lang stil? dan het snellere model
    const more = i < tries.length - 1, own = new AbortController(), stop = () => own.abort(); signal.addEventListener('abort', stop); let slow = false; const clock = more ? setTimeout(() => { slow = true; own.abort(); }, 9000) : 0;
    try { return await stream(tries[i], t => { clearTimeout(clock); onText(t); }, own.signal); }
    catch (e) { if (signal.aborted) throw e; last = slow ? new Oops('druk') : e; if (!more || !(slow || e.retry)) throw last; }
    finally { clearTimeout(clock); signal.removeEventListener('abort', stop); }
  }
  throw last;
}
async function stream([url, headers, body], onText, signal) {
  const r = await fetch(url, { method: 'POST', signal, headers, body: JSON.stringify(body) });
  const oops = (k, retry) => Object.assign(new Oops(k), { retry });
  if (!r.ok) {
    let err = await r.json().catch(() => ({})); if (Array.isArray(err)) err = err[0] || {}; const m = err?.error?.message || '';
    if (m === 'toegang') throw oops('link');
    if (r.status === 401 || r.status === 403 || /api key/i.test(m)) throw oops(SERVER ? 'server' : 'sleutel-fout');
    if (/credit|billing|prepay/i.test(m)) throw oops('tegoed');
    throw oops(r.status === 429 || r.status >= 500 ? 'druk' : 'fout ' + r.status, true);
  }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '', refused = false;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      let ev; try { ev = JSON.parse(line.slice(5)); } catch { continue; }
      const c = ev.candidates?.[0], add = ev.type === 'content_block_delta' && ev.delta.type === 'text_delta' ? ev.delta.text : (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
      if (add) { text += add; onText(text); }
      if (ev.delta?.stop_reason === 'refusal' || ev.promptFeedback?.blockReason || /SAFETY|PROHIBITED|BLOCKLIST/.test(c?.finishReason || '')) refused = true;
      if (ev.type === 'error' || ev.error) throw oops('druk', !text);
    }
  }
  if (!text.trim() || refused && text.length < 20) throw oops('leeg', !refused);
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
  'sleutel': 'Vul eerst één keer de sleutel in bij Instellingen.',
  'sleutel-fout': 'De sleutel klopt niet. Kijk even bij Instellingen.',
  'link': 'Open één keer de persoonlijke link die je van Arjen kreeg, dan ken ik je weer.',
  'server': 'Er is iets mis met de sleutel op de server. Vraag Arjen even te kijken.',
  'tegoed': 'Het tegoed van de sleutel is op.',
  'druk': 'Het is even druk. Probeer het zo nog eens.',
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
    if (inClaude && !sample) throw new Oops('toestemming');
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
face.scene(cfg.plek);
$('plek').onchange = () => { cfg.plek = $('plek').value; store.set('cfg3', cfg); face.scene(cfg.plek); };
$('voice').onchange = () => { voice.unlock(); voice.stop(); ctl?.abort(); cfg.voice = $('voice').value; cfg.speed = $('speed').value; store.set('cfg3', cfg); voice.retry(); voice.load(); if (started) { voice.say('Hé Ankie, ik ben het, Sjonnie. Klinkt dit fijn?'); voice.done().then(ok => { if (ok && mode === 'praat') { setMode('rust'); caption(''); } }); } };

function openSettings() {
  $('apikey').value = store.get('key', ''); $('keymsg').textContent = ''; $('keybox').hidden = inClaude || !!SERVER;
  $('voice').value = cfg.voice; $('plek').value = cfg.plek; $('speed').value = cfg.speed; $('free').checked = cfg.free; if (!$('dlg').open) $('dlg').showModal();
}
$('gear').onclick = openSettings;
$('save').onclick = async () => {
  Object.assign(cfg, { voice: $('voice').value, speed: $('speed').value, free: $('free').checked }); store.set('cfg3', cfg);
  const k = $('apikey').value.trim();
  if (!inClaude && !SERVER && k !== store.get('key', '')) {
    if (!k) { store.del('key'); return $('dlg').close(); }
    $('keymsg').textContent = 'Even testen…'; $('save').disabled = true;
    try {
      const r = await (isClaude(k) ? fetch('https://api.anthropic.com/v1/models?limit=1', { headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } }) : fetch(GAPI + '?pageSize=1', { headers: { 'x-goog-api-key': k } }));
      if ([400, 401, 403].includes(r.status)) { $('keymsg').textContent = 'Deze sleutel werkt niet. Heb je hem helemaal gekopieerd?'; return; }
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
