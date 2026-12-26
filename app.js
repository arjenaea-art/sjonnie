'use strict';
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('sjonnie.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sjonnie.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('sjonnie.' + k); } catch {} }
};
const cfg = Object.assign({ voice: 'ronnie', speed: '1', free: true }, store.get('cfg', {}));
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
  const mouthAt = (o, w) => {
    const L = 201 - w, R = 201 + w, c = 254, m = 261, d = o * 21; // mondhoeken c, midden m
    const up = `M${L} ${c}C${L + 10} ${c + 4} 188 ${m} 201 ${m}C214 ${m} ${R - 10} ${c + 4} ${R} ${c}`;
    const low = `C${R - 7} ${c + 9 + d * .7} 215 ${m + 8 + d} 201 ${m + 8 + d}C187 ${m + 8 + d} ${L + 7} ${c + 9 + d * .7} ${L} ${c}Z`;
    $('mIn').setAttribute('d', up + low); $('mclip').setAttribute('d', up + low);
    $('teeth').setAttribute('d', `M${L} ${c - 3}H${R}V${c + 6}C215 ${m + 8} 187 ${m + 8} ${L} ${c + 6}Z`);
    $('tong').setAttribute('cy', m + 13 + d);
    $('lipU').setAttribute('d', `M${L - 3} ${c - 1}C${L + 10} ${c - 1} 190 ${m - 9} 201 ${m - 6}C212 ${m - 9} ${R - 10} ${c - 1} ${R + 3} ${c - 1}C${R - 10} ${c + 5} 214 ${m + 1} 201 ${m + 1}C188 ${m + 1} ${L + 10} ${c + 5} ${L - 3} ${c - 1}Z`);
    $('lipD').setAttribute('d', `M${L + 3} ${c + 5}C${L + 10} ${c + 9 + d * .7} 187 ${m + 7 + d} 201 ${m + 7 + d}C215 ${m + 7 + d} ${R - 10} ${c + 9 + d * .7} ${R - 3} ${c + 5}C${R - 11} ${m + 9 + d} 214 ${m + 15 + d} 201 ${m + 15 + d}C188 ${m + 15 + d} ${L + 11} ${m + 9 + d} ${L + 3} ${c + 5}Z`);
  };
  const lid = c => {
    const h = 178 + 17 * c, dip = 1 + 8 * c;
    $('lidL').setAttribute('d', `M147 191C154 174 178 173 190 191C178 ${h + dip} 158 ${h + dip} 147 191Z`);
    $('lidR').setAttribute('d', `M212 191C224 173 248 174 255 191C244 ${h + dip} 224 ${h + dip} 212 191Z`);
    const q = 178 + 25 * c;
    $('lashL').setAttribute('d', `M147 192C155 ${q} 177 ${q - 2} 189 191`); $('lashR').setAttribute('d', `M213 191C225 ${q - 2} 247 ${q} 255 192`);
  };
  let mode = 'rust', open = 0, blink = 0, next = 2, analyser, buf, fake = false, look = 0, tilt = 0, br = 0;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const frame = ms => {
    const t = ms / 1000; let target = 0;
    if (mode === 'praat') {
      if (analyser) { analyser.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; target = Math.min(1, Math.sqrt(s / buf.length) * 7); }
      if (fake) target = .25 + .35 * Math.abs(Math.sin(t * 9) * Math.sin(t * 5.3));
    }
    open += (target - open) * .45;
    mouthAt(open, 30 - open * 6);
    if (t > next) { blink = 1; next = t + 2.2 + Math.random() * 3.5; }
    blink = Math.max(0, blink - .11); lid(blink > .5 ? (1 - blink) * 2 : blink * 2);
    const k = .06, L = mode === 'denkt' ? 3.2 : 0, T = mode === 'luister' ? 3 : 0, B = mode === 'luister' ? -2.5 : mode === 'denkt' ? -1.5 : 0;
    look += (L - look) * k; tilt += (T - tilt) * k; br += (B - br) * k;
    const s = calm ? 0 : 1;
    $('pup').setAttribute('transform', `translate(${look + s * Math.sin(t * .5) * .8} ${-look * .7})`);
    $('head').setAttribute('transform', `translate(0 ${s * Math.sin(t * 1.5) * 1.1}) rotate(${tilt + s * Math.sin(t * .6) * .9 + open * s} 201 320)`);
    $('body').setAttribute('transform', `translate(0 ${s * Math.sin(t * 1.5 - .4) * 1.3})`);
    $('brows').setAttribute('transform', `translate(0 ${br - open * 1.5})`);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { set(m) { mode = m; }, tap(a) { analyser = a; buf = new Float32Array(a.fftSize); }, fake(v) { fake = v; } };
})();

const LABEL = { rust: 'Hij is er', luister: 'Luistert…', denkt: 'Denkt even na…', praat: 'Praat. Tik om te stoppen' };
let mode = 'rust';
function setMode(m, label) { mode = m; face.set(m); $('status').textContent = label || LABEL[m]; $('mic').classList.toggle('on', m === 'luister'); $('mic').setAttribute('aria-label', m === 'luister' ? 'Klaar met praten' : 'Praten'); }

/* ---------- Stem ---------- */
const voice = (() => {
  let ctx, out, worker, state = 'leeg', loaded = '', n = 0, turn = 0, playing = null;
  const wait = new Map(), readyCbs = [];
  let tail = Promise.resolve();
  const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch {} };
  function unlock() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const warm = ctx.createBiquadFilter(); warm.type = 'lowshelf'; warm.frequency.value = 190; warm.gain.value = 2.5;
      const an = ctx.createAnalyser(); an.fftSize = 1024; out = warm; warm.connect(an); an.connect(ctx.destination); face.tap(an);
    }
    session('playback'); ctx.resume().catch(() => {});
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start();
  }
  const local = () => cfg.voice === 'ronnie' || cfg.voice === 'pim';
  function flush() { readyCbs.splice(0).forEach(f => f()); }
  function load() {
    if (!local() || (loaded === cfg.voice && state !== 'fout')) return;
    loaded = cfg.voice; state = 'laadt';
    try {
      if (!worker) {
        worker = new Worker('voice/tts-worker.js');
        worker.onerror = () => { state = 'fout'; flush(); wait.forEach(r => r(null)); wait.clear(); };
        worker.onmessage = ({ data: d }) => {
          if (d.type === 'progress' && mode === 'rust' && state === 'laadt') $('status').textContent = `Stem laden ${Math.round(d.p * 100)}%`;
          if (d.type === 'ready') { state = 'klaar'; if (mode === 'rust') setMode('rust'); flush(); }
          if (d.type === 'audio') { wait.get(d.id)?.(d.pcm); wait.delete(d.id); }
          if (d.type === 'error') { if (d.id) { wait.get(d.id)?.(null); wait.delete(d.id); } else { state = 'fout'; if (mode === 'rust') setMode('rust'); flush(); } }
        };
      }
      worker.postMessage({ type: 'load', voice: cfg.voice });
    } catch { state = 'fout'; flush(); }
  }
  const ready = () => state === 'laadt' ? new Promise(r => readyCbs.push(r)) : Promise.resolve();
  async function synth(text) {
    await ready(); if (state !== 'klaar') return null;
    const id = ++n; return new Promise(r => { wait.set(id, r); worker.postMessage({ type: 'speak', id, text, speed: +cfg.speed }); });
  }
  function device(text) {
    return new Promise(res => {
      const sy = window.speechSynthesis; if (!sy) return res();
      const u = new SpeechSynthesisUtterance(text), vs = sy.getVoices().filter(v => /^nl/i.test(v.lang));
      u.lang = 'nl-NL'; u.voice = vs.find(v => /xander|maarten|frank|ruben|male\b/i.test(v.name) && !/female/i.test(v.name)) || vs.find(v => /^nl.NL/i.test(v.lang)) || vs[0] || null;
      u.rate = +cfg.speed; if (!u.voice || !/xander|maarten|frank|ruben/i.test(u.voice.name)) u.pitch = .75;
      const end = () => { playing = null; face.fake(false); clearTimeout(g); res(); };
      const g = setTimeout(end, 3000 + text.length * 120);
      u.onend = u.onerror = end; playing = { stop() { sy.cancel(); end(); } }; face.fake(true); sy.speak(u);
    });
  }
  function play(pcm) {
    return new Promise(res => {
      const b = ctx.createBuffer(1, pcm.length, 22050); b.copyToChannel(pcm, 0);
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(out);
      const end = () => { clearTimeout(g); playing = null; res(); };
      const g = setTimeout(end, b.duration * 1000 + 2500);
      s.onended = end; playing = { stop() { try { s.stop(); } catch {} end(); } }; s.start();
    });
  }
  function say(text) {
    if (cfg.voice === 'uit' || !started || !/[\p{L}\d]/u.test(text)) return;
    const mine = turn, pcm = local() ? synth(text) : null;
    tail = tail.then(async () => {
      if (mine !== turn) return;
      const a = pcm && await pcm; if (mine !== turn) return;
      session('playback'); if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 400))]).catch(() => {});
      setMode('praat'); await (a ? play(a) : device(text));
    }).catch(() => {});
  }
  function stop() { turn++; playing?.stop(); }
  const done = () => { const mine = turn; return tail.then(() => mine === turn); };
  return { unlock, load, say, stop, done, session };
})();

/* ---------- Oren ---------- */
const ears = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, dict = null, silence, heard = '', live = null, active = false, viaDict = false, blocked = false;
  const kick = ms => { clearTimeout(silence); silence = setTimeout(() => finish(true), ms); };
  const show = t => { if (!live) { live = bubble('a', ''); live.classList.add('live'); } live.textContent = t; down(); };
  function finish(send) {
    if (!active) return; active = false; clearTimeout(silence);
    const t = heard.trim(); live?.remove(); live = null; heard = '';
    if (viaDict) dict.stop().catch(() => {}); else { try { rec.abort(); } catch {} }
    setMode('rust'); if (send && t) ask(t);
  }
  function fail(msg) { active = false; clearTimeout(silence); live?.remove(); live = null; heard = ''; setMode('rust'); if (msg) note(msg); }
  const KB = 'Tip: tik in het tekstvak en gebruik de microfoon op je toetsenbord.';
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
const chat = $('chat');
const down = () => { chat.scrollTop = chat.scrollHeight; };
function bubble(who, text) { const e = document.createElement('div'); e.className = 'b ' + who; e.textContent = text; chat.append(e); down(); return e; }
function note(text) { chat.querySelectorAll('.note').forEach(n => n.remove()); const e = document.createElement('div'); e.className = 'note'; e.textContent = text; chat.append(e); down(); }
function help() {
  chat.querySelector('.help')?.remove();
  const e = document.createElement('div'); e.className = 'help';
  e.innerHTML = '<b>Je hoeft dit niet alleen te doen</b><p>Praat nu met een mens. Gratis, dag en nacht.</p><a href="tel:113">Bel 113</a><a href="https://www.113.nl" target="_blank" rel="noopener">Chat op 113.nl</a><a href="tel:112">Direct gevaar: 112</a>';
  chat.append(e); down();
}

/* ---------- Brein: Claude ---------- */
let sample = null;
const inClaude = !!window.claude?.use || /claude(usercontent)?\.(ai|com)$/.test(location.hostname);
const caps = inClaude ? Promise.all(['sample', 'dictation'].map(n => window.claude?.use?.(n).catch(() => null) ?? null)).then(([s, d]) => { sample = s; if (d) ears.useDict(d); }) : Promise.resolve();
const MODEL = 'claude-sonnet-5-6';
class Oops extends Error {}

async function viaApi(messages, onText, signal) {
  const key = store.get('key', '');
  if (!key) throw new Oops('sleutel');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: MODEL, max_tokens: 2000, stream: true, output_config: { effort: 'low' }, system: PROMPT, messages })
  });
  if (!r.ok) {
    const m = (await r.json().catch(() => ({})))?.error?.message || '';
    if (r.status === 401 || r.status === 403) throw new Oops('sleutel-fout');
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
  'tegoed': 'Het tegoed van de Claude-sleutel is op.',
  'druk': 'Het is even druk bij Claude. Probeer het zo nog eens.',
  'leeg': 'Daar kwam even geen antwoord op. Zeg het gerust nog eens, op een andere manier.',
  'toestemming': 'Geef deze app toestemming om Claude te gebruiken, dan kan ik antwoorden.'
};
const clean = t => t.replace(/[*_#`]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/[ \t]+/g, ' ');

let ctl = null;
async function ask(text) {
  text = text.trim(); if (!text) return;
  voice.stop(); ctl?.abort(); const my = ctl = new AbortController();
  chat.querySelectorAll('.note').forEach(n => n.remove());
  bubble('a', text); hist.push({ role: 'user', content: text }); keep();
  const danger = CRISIS.test(text); if (danger) help();
  setMode('denkt');
  const el = bubble('s', ''); el.classList.add('dots'); el.innerHTML = '<i></i><i></i><i></i>';
  let spoken = 0, full = '';
  const speakUp = (t, end) => {
    if (end) { const rest = t.slice(spoken).trim(); spoken = t.length; if (rest) voice.say(rest); return; }
    let m; const re = /[.!?…]+["'”’)]*\s/g; re.lastIndex = spoken;
    while ((m = re.exec(t))) { const e = m.index + m[0].length; if (e - spoken < 12) continue; voice.say(t.slice(spoken, e).trim()); spoken = e; }
  };
  const onText = t => { if (my.signal.aborted) return; full = clean(t).trimStart(); if (!full) return; el.classList.remove('dots'); el.textContent = full; down(); speakUp(full); };
  try {
    await Promise.race([caps, new Promise(r => setTimeout(r, 8000))]);
    const msgs = merge(hist.slice(-40));
    const t = await (sample ? viaClaude : viaApi)(msgs, onText, my.signal);
    if (my.signal.aborted) return;
    full = clean(t).trim(); el.classList.remove('dots'); el.textContent = full; speakUp(full, true);
    hist.push({ role: 'assistant', content: full }); keep(); if (danger) help();
    const ok = await voice.done(); if (!ok || my.signal.aborted) return;
    setMode('rust'); if (cfg.free && cfg.voice !== 'uit' && spokenTurn && !document.hidden) ears.start(true);
  } catch (e) {
    if (my.signal.aborted) { if (full) { hist.push({ role: 'assistant', content: full }); keep(); } else el.remove(); return; }
    el.remove(); setMode('rust');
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
  started = true; document.body.classList.remove('start'); $('go').remove();
  voice.unlock(); voice.load(); hist.forEach(m => bubble(m.role === 'user' ? 'a' : 's', m.content));
  const hi = hist.length ? 'Hé Ankie, fijn dat je er weer bent. Hoe gaat het nu met je?' : 'Hé Ankie, ik ben Sjonnie. Fijn dat je er bent. Vertel eens, hoe is het met je?';
  bubble('s', hi); voice.say(hi); voice.done().then(ok => { if (ok && mode === 'praat') setMode('rust'); });
  if (!inClaude && !store.get('key', '')) openSettings();
};
$('mic').onclick = () => { voice.unlock(); if (ears.active) return ears.finish(true); voice.stop(); ctl?.abort(); spokenTurn = true; ears.start(false); };
$('status').onclick = () => { if (mode === 'praat') { voice.stop(); ctl?.abort(); setMode('rust'); } };
$('bar').onsubmit = e => { e.preventDefault(); const t = $('txt').value; if (!t.trim()) return; voice.unlock(); if (ears.active) ears.finish(false); $('txt').value = ''; size(); spokenTurn = false; ask(t); };
$('txt').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('bar').requestSubmit(); } };
const size = () => { const t = $('txt'); t.style.height = '52px'; t.style.height = Math.min(130, t.scrollHeight + 3) + 'px'; }; $('txt').oninput = size;
document.addEventListener('visibilitychange', () => { if (document.hidden && ears.active) ears.finish(false); });

function openSettings() {
  $('apikey').value = store.get('key', ''); $('keymsg').textContent = ''; $('keybox').hidden = inClaude;
  $('voice').value = cfg.voice; $('speed').value = cfg.speed; $('free').checked = cfg.free; if (!$('dlg').open) $('dlg').showModal();
}
$('gear').onclick = openSettings;
$('save').onclick = async () => {
  const old = cfg.voice; Object.assign(cfg, { voice: $('voice').value, speed: $('speed').value, free: $('free').checked }); store.set('cfg', cfg);
  if (started && old !== cfg.voice) voice.load();
  const k = $('apikey').value.trim();
  if (!inClaude && k !== store.get('key', '')) {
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
  voice.stop(); ctl?.abort(); hist = []; store.del('hist'); chat.replaceChildren(); setMode('rust'); $('wipe').textContent = 'Wis gesprek'; $('dlg').close(); };

if (!inClaude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
