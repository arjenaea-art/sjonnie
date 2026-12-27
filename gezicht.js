'use strict';
/* Sjonnies gezicht: 3D gerenderd (Blender), hier live gemengd en bewogen met WebGL2.
   gezicht/  basis.webp = hele man, mond-*.webp = 45 mondstanden, ogen.webp, brauw.webp, beweging.wasm = hoe de huid schuift. */
const lipTrack = (() => {
  // [breed(-1 rond..1 breed), kaak 0..1, klank 0..1, duur ms, soort]
  const V = { aa: [.1, .92, 1, 150], a: [0, .72, .95, 85], e: [.35, .42, .85, 80], ee: [.85, .34, .9, 130], i: [.55, .28, .8, 70], ie: [1, .2, .8, 95], o: [-.55, .52, .9, 85], oo: [-.85, .44, .95, 140], oe: [-1, .24, .8, 95], u: [-.4, .3, .8, 75], uu: [-1, .2, .75, 110], eu: [-.75, .38, .9, 135], '@': [.05, .28, .6, 55] };
  const C = { m: ['P', .45, 70], b: ['P', .15, 65], p: ['P', .05, 75], f: ['F', .25, 85], v: ['F', .3, 65], w: ['F', .4, 60], l: [.15, .24, .5, 60], n: [.2, .16, .45, 60], d: [.2, .16, .2, 55], t: [.25, .12, .1, 60], s: [.5, .07, .3, 85], z: [.45, .08, .35, 70], r: [.05, .24, .4, 60], k: [.1, .22, .05, 65], x: [.1, .3, .25, 80], h: [0, .3, .3, 45], j: [.7, .18, .5, 55], N: [.1, .26, .4, 65], S: [-.6, .14, .3, 85] };
  const RULES = [['sch', 's x'], ['tj', 't j'], ['sj', 'S'], ['ch', 'x'], ['ng', 'N'], ['aa', 'aa'], ['ee', 'ee'], ['oo', 'oo'], ['uu', 'uu'], ['ie', 'ie'], ['oe', 'oe'], ['eu', 'eu'], ['ui', 'a eu'], ['ij', 'e ie'], ['ei', 'e ie'], ['ou', 'a oe'], ['au', 'a oe'], ['qu', 'k w'], ['ck', 'k'], ['x', 'k s'], ['g', 'x'], ['c', 'k'], ['q', 'k'], ['y', 'i']];
  function phones(text) {
    const out = []; const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\d+/g, ' een ');
    for (const word of t.match(/[a-z']+|[.,;:!?…-]+/g) || []) {
      if (!/[a-z]/.test(word)) { out.push([0, .06, 0, /[.!?…]/.test(word) ? 260 : 150, '_']); continue; }
      let i = 0; const w = word.replace(/'/g, ''), first = out.length;
      while (i < w.length) {
        const r = RULES.find(q => w.startsWith(q[0], i)); let ps;
        if (r) { ps = r[1].split(' '); i += r[0].length; } else { ps = [w[i]]; i++; if (w[i] === w[i - 1]) i++; }
        for (let p of ps) {
          if (p === 'e' && !r && (i >= w.length || (/^(n|r|l|t|d|s|n?s?)$/.test(w.slice(i)) && out.length - first > 1))) p = '@';
          const v = V[p], c = C[p]; if (v) out.push([...v, 'v']); else if (c) out.push(typeof c[0] === 'string' ? [0, c[0] === 'P' ? 0 : .1, c[1], c[2], c[0]] : [...c, 'c']);
        }
      }
    }
    return out;
  }
  const blur = (a, s) => { const r = Math.ceil(s * 2.5), k = []; let z = 0; for (let i = -r; i <= r; i++) { const g = Math.exp(-i * i / (2 * s * s)); k.push(g); z += g; } return a.map((_, n) => { let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * a[Math.min(a.length - 1, Math.max(0, n + i))]; return v / z; }); };
  return function (text, pcm, rate, seconds) {
    const dt = .02, dur = pcm ? pcm.length / rate : seconds, N = Math.max(8, Math.ceil(dur / dt)), ph = phones(text); let E = new Array(N).fill(.6);
    if (pcm) { const h = Math.floor(rate * dt); let mx = 1e-4; E = E.map((_, i) => { let s = 0; for (let k = i * h; k < Math.min(pcm.length, (i + 1) * h + h / 2); k += 3) s += pcm[k] * pcm[k]; const v = Math.sqrt(s * 3 / (h * 1.5)); mx = Math.max(mx, v); return v; }); E = E.map(v => Math.min(1, Math.pow(v / (mx * .75), .75))); }
    let a = E.findIndex(v => v > .09), b = N - 1; while (b > a && E[b] < .09) b--; if (a < 0) { a = 0; b = N - 1; }
    const out = { dt, dur, E: blur(E, 1), J: new Array(N).fill(0), S: new Array(N).fill(0), P: new Array(N).fill(0), F: new Array(N).fill(0), hits: [] };
    while (ph.length && ph[ph.length - 1][4] === '_') ph.pop(); const M = ph.length; if (!M || b - a < 4) return out;
    // klanken op de tijd leggen: Viterbi op luidheid + verwachte plek
    const n = b - a + 1; if (M > n) ph.length = n; const m = ph.length; let tot = 0; const mid = ph.map(p => { const c = tot + p[3] / 2; tot += p[3]; return c; }).map(c => c / tot * n), len = ph.map(p => p[3] / tot * n);
    const cost = new Float32Array(m).fill(1e9), from = Array.from({ length: n }, () => new Uint8Array(m)); let prev = cost.slice(); const c0 = (i, k) => { const q = ph[k], d = Math.max(0, Math.abs(i - mid[k]) - len[k] * .5) / 9, e = E[a + i] - q[2] * .8; const stil = E[a + i] < .07; return q[4] === '_' ? (stil ? 0 : e * e * 3 + d * d * .5) : e * e * 1.3 + d * d * .5 + (stil ? .3 : 0); };
    prev[0] = c0(0, 0);
    for (let i = 1; i < n; i++) { const cur = new Float32Array(m).fill(1e9); for (let k = Math.max(0, m - (n - i)); k < Math.min(m, i + 1); k++) { const st = prev[k], ad = k ? prev[k - 1] : 1e9; from[i][k] = ad < st ? 1 : 0; cur[k] = Math.min(st, ad) + c0(i, k); } prev = cur; }
    let k = m - 1; const at = new Array(n); for (let i = n - 1; i >= 0; i--) { at[i] = k; if (from[i][k]) k--; }
    const eind = []; at.forEach((k, i) => { eind[k] = i; });
    for (let i = 0; i < n; i++) { const q0 = ph[at[i]], q = (q0[4] === 'P' || q0[4] === 'F') && eind[at[i]] - i > 5 ? [0, .08, 0, 0, '_'] : q0, x = a + i; out.J[x] = q[1]; out.S[x] = q[0]; if (q[4] === 'P') { out.P[x] = 1; if (x) out.P[x - 1] = 1; if (x + 1 < N) out.P[x + 1] = 1; } if (q[4] === 'F') out.F[x] = 1; }
    const e2 = blur(E, 3); out.J = blur(out.J, 2.1).map((v, i) => v * (.42 + .68 * e2[i])); out.S = blur(out.S, 2.4); out.P = blur(out.P, 1.3).map(v => Math.min(1, v * 1.5)); out.F = blur(out.F, 1.3).map(v => Math.min(1, v * 1.4));
    const slow = blur(E, 14); let lastHit = -40; for (let i = 3; i < N - 3; i++) if (i - lastHit > 26 && e2[i] > slow[i] + .13 && e2[i] >= e2[i - 1] && e2[i] >= e2[i + 1]) { out.hits.push(i * dt); lastHit = i; }
    return out;
  };
})();

const face = (() => {
  const cv = document.getElementById('pic'), still = matchMedia('(prefers-reduced-motion:reduce)').matches ? .25 : 1;
  let mode = 'rust', soft = false, track = null, clock = null, ready = false, scene = 'water';
  const api = { set(m) { mode = m; plan = 0; }, soft(v) { soft = v; }, speak(t, c) { track = t; clock = c; hit = 0; }, hush() { track = null; }, scene(s) { scene = s; loadBg(); }, get ready() { return ready; }, debug: null };
  let plan = 0, hit = 0, loadBg = () => {};
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) { cv.remove(); document.querySelector('.scene').classList.add('plat'); return api; }
  const D = 'gezicht/', img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = no; i.src = D + src; });

  /* ---- shaders ---- */
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return { p, u }; };
  const back = prog(`out vec2 v;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;v=p;gl_Position=vec4(p*2.-1.,0,1);}`, `
    in vec2 v;out vec4 o;uniform sampler2D A,B;uniform vec4 fit;uniform float t,mixB,asp;uniform vec2 kind;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec3 bg(sampler2D s,vec2 u,float w){
      if(w>.5){float y=smoothstep(.655,.72,u.y);u.x+=y*(sin(u.y*190.-t*1.5)*.0022+sin(u.y*83.+t*.9)*.0030)*(.4+u.y);u.y+=y*sin(u.x*60.+t*1.1)*.0012;}
      vec3 c=texture(s,u).rgb;float L=dot(c,vec3(.3,.6,.1)),r=u.x*21.+sin(u.y*15.)*2.5;
      return c*(1.+smoothstep(.45,.95,L)*.20*(sin(t*.8+r*1.9)*.55+sin(t*2.3+r*3.1+u.y*30.)*.3));}
    void main(){vec2 u=fit.xy+vec2(v.x,1.-v.y)*fit.zw;vec3 c=bg(A,u,kind.x);if(mixB>.001)c=mix(c,bg(B,u,kind.y),mixB);
      for(int i=0;i<11;i++){float f=float(i);vec2 r=vec2(h(vec2(f,1.)),h(vec2(f,2.)));float s=.35+.65*h(vec2(f,3.));
        vec2 q=vec2(fract(r.x+t*.0045*(r.y-.45)+.03*sin(t*.13+f)),fract(r.y+t*.006*s));float R=.012+.030*s*s;float d=length((v-q)*vec2(asp,1.));
        float a=smoothstep(R,R*.86,d)*(.55+.45*smoothstep(R*.4,R,d));c+=vec3(1.,.72,.42)*a*.06*s*(.55+.45*sin(t*.4*(1.+r.x)+f*2.))*smoothstep(0.,.15,q.y)*smoothstep(1.,.85,q.y);}
      vec2 k=v-.5;c*=1.-.55*dot(k,k);o=vec4(c+(h(v*991.+t)-.5)*.012,1.);}`);
  const man = prog(`in vec2 rp;in vec2 zw;out vec2 v;uniform vec3 ang;uniform vec3 mv;uniform vec4 view;uniform vec4 K;uniform vec2 K2;
    void main(){v=rp;float DI=K.x,FP=K.y,W2=K.z,CY=K.w,TOP=K2.x;float z=zw.x,w=zw.y,d=DI-z;vec3 p=vec3((rp.x-W2)*d/FP,CY+(TOP-rp.y)*d/FP,z);
      float low=1.-w;p.y+=mv.z*(.35+.65*low)*smoothstep(-46.,-12.,p.y);p.x*=1.+mv.z*.006*low;
      vec3 q=p-vec3(0.,-9.5,-2.);vec3 a=ang*(w+.10*low);float c=cos(a.z),s=sin(a.z);q.xy=vec2(q.x*c-q.y*s,q.x*s+q.y*c);c=cos(a.x);s=sin(a.x);q.yz=vec2(q.y*c-q.z*s,q.y*s+q.z*c);c=cos(a.y);s=sin(a.y);q.xz=vec2(q.x*c+q.z*s,-q.x*s+q.z*c);
      p=q+vec3(0.,-9.5,-2.);p.xy+=mv.xy*w;d=DI-p.z;vec2 r=vec2(W2+p.x*FP/d,TOP-(p.y-CY)*FP/d);vec2 n=(r-view.xy)*view.zw;gl_Position=vec4(n.x*2.-1.,1.-n.y*2.,0.,1.);}`, `
    in vec2 v;out vec4 o;uniform sampler2D base,lk;uniform vec4 bl;uniform vec2 sway;uniform sampler2DArray mT,mD,eT,bT,bD;uniform sampler2D mX,bX;uniform vec4 bm,be,bb;uniform vec2 WH;uniform int mi[8],ei[4],bi[3];uniform float mw[8],ew[4],bw[3];uniform float on,glow;
    float feather(vec2 u,vec4 f){return smoothstep(0.,f.x,u.x)*smoothstep(0.,f.x,1.-u.x)*smoothstep(f.w,f.w+f.y,u.y)*smoothstep(0.,f.z,1.-u.y);}
    void main(){vec4 c=texture(base,v/WH);
      if(on>.5){
        vec2 u=(v-bb.xy)/bb.zw;if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){vec4 X=texture(bX,u);vec2 q=u+X.xy;vec2 dm=vec2(0);vec4 s=vec4(0);vec2 dk[3];for(int i=0;i<3;i++){dk[i]=texture(bD,vec3(q,float(bi[i]))).xy;dm+=bw[i]*dk[i];}
          for(int i=0;i<3;i++)if(bw[i]>.002)s+=bw[i]*texture(bT,vec3(u+dk[i]-dm,float(bi[i])));c=mix(c,s,feather(u,vec4(.10,.12,.08,0.)));}
        u=(v-be.xy)/be.zw;if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){vec4 s=vec4(0);for(int i=0;i<4;i++)if(ew[i]>.002)s+=ew[i]*texture(eT,vec3(u,float(ei[i])));c=mix(c,s,feather(u,vec4(.06,.13,.16,.17)));}
        u=(v-bm.xy)/bm.zw;if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){vec2 q=u+texture(mX,u).xy;vec2 dm=vec2(0),dk[8];for(int i=0;i<8;i++){dk[i]=mw[i]>.002?texture(mD,vec3(q,float(mi[i]))).xy:vec2(0);dm+=mw[i]*dk[i];}
          vec4 s=vec4(0);for(int i=0;i<8;i++)if(mw[i]>.002)s+=mw[i]*texture(mT,vec3(u+dk[i]-dm,float(mi[i])));c=mix(c,s,feather(u,vec4(.05,.08,.07,0.)));}
      }
      {vec2 u=(v-bl.xy)/bl.zw;if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){float tip=smoothstep(.30,1.,u.y);vec4 L=texture(lk,u+sway*tip*tip);c=L+c*(1.-L.a);}}
      if(c.a>.004){vec3 k=c.rgb/c.a;k=k*vec3(1.07,1.13,1.165);k=mix(k,k*k*(3.-2.*k),.22);float L=dot(k,vec3(.3,.59,.11));k=L+(k-L)*1.04;c.rgb=clamp(k,0.,1.)*c.a;}c.rgb*=1.+glow*smoothstep(1250.,700.,v.x)*smoothstep(1500.,600.,v.y);o=c;}`);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const tex = (target, unit, f = gl.LINEAR) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(target, a, b); return t; };
  const T2 = gl.TEXTURE_2D, TA = gl.TEXTURE_2D_ARRAY;
  function flat(i, unit, mip) { tex(T2, unit, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(T2, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, i); if (mip) gl.generateMipmap(T2); }
  function layers(imgs, unit, w, h, n) { // vellen met plaatjes -> stapel
    tex(TA, unit); gl.texStorage3D(TA, 1, gl.RGBA8, w, h, n); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); let k = 0; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const i of imgs) for (let y = 0; y + h <= i.naturalHeight && k < n; y += h) for (let x = 0; x + w <= i.naturalWidth && k < n; x += w) { g.clearRect(0, 0, w, h); g.drawImage(i, x, y, w, h, 0, 0, w, h); gl.activeTexture(gl.TEXTURE0 + unit); gl.texSubImage3D(TA, 0, 0, 0, k++, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); }
  }

  /* ---- laden ---- */
  let m, G = {}, bgs = {}, cur = '', bgMix = 0, bgSize = [2000, 1300], old = '', nIdx = 0;
  loadBg = async () => { const s = scene; if (!m || cur === s) return; if (!bgs[s]) { const i = await img(s + '.webp').catch(() => null); if (!i) return; bgs[s] = i; } if (scene !== s) return; old = cur || s; flat(bgs[old], 6); flat(bgs[s], 7); bgMix = cur ? 0 : 1; cur = s; };
  async function start() {
    m = await (await fetch(D + 'gezicht.json')).json(); const [bin, basis, lok] = await Promise.all([fetch(D + 'beweging.wasm').then(r => r.arrayBuffer()).then(b => { const u = new Uint8Array(b); let i = 9; while (u[i++] & 128); return u.slice(i + 8).buffer; }), img('basis.webp'), img('lok.webp')]);
    let o = 0; const take = (n, s) => { const a = new Int16Array(bin, o, n), f = new Float32Array(n); o += n * 2; for (let i = 0; i < n; i++) f[i] = a[i] * s; return f; };
    const [gw, gh] = m.grid, [mw, mh] = m.mF, [bw, bh] = m.bF; const grid = take(gw * gh * 2, m.sG); G.mD = take(45 * mw * mh * 2, m.sF); G.mB = take(45 * mw * mh * 2, m.sF); G.bD = take(4 * bw * bh * 2, m.sF); G.bB = take(4 * bw * bh * 2, m.sF);
    const vb = new Float32Array(gw * gh * 4), ix = []; for (let y = 0, k = 0; y < gh; y++) for (let x = 0; x < gw; x++, k++) { vb.set([x / (gw - 1) * m.W, y / (gh - 1) * m.H, grid[k * 2], grid[k * 2 + 1]], k * 4); if (x < gw - 1 && y < gh - 1) ix.push(k, k + 1, k + gw, k + 1, k + gw + 1, k + gw); } nIdx = ix.length;
    G.vao = gl.createVertexArray(); gl.bindVertexArray(G.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(man.p, 'rp'), b = gl.getAttribLocation(man.p, 'zw'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(b); gl.vertexAttribPointer(b, 2, gl.FLOAT, false, 16, 8); gl.bindVertexArray(null); G.e = gl.createVertexArray();
    flat(basis, 0, true); flat(lok, 10, true); await loadBg(); G.base = true; cv.classList.add('klaar');
    const [e, w, ...mo] = await Promise.all(['ogen.webp', 'brauw.webp', 'mond-0.webp', 'mond-1.webp', 'mond-2.webp'].map(img));
    const wh = q => [q[2] - q[0], q[3] - q[1]]; layers([e], 2, ...wh(m.BE), 27); layers([w], 3, ...wh(m.BB), 4); for (const [un, d, W, H, n] of [[4, G.mD, mw, mh, 45], [5, G.bD, bw, bh, 4]]) { tex(TA, un); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage3D(TA, 0, gl.RG16F, W, H, n, 0, gl.RG, gl.FLOAT, d); }
    await new Promise(r => setTimeout(r)); layers(mo, 1, ...wh(m.BM), 45);
    G.xm = tex(T2, 8); G.xb = tex(T2, 9); ready = true;
  }
  const mixed = (f, n, W, H, idx, w) => { const o = new Float32Array(W * H * 2), s = W * H * 2; idx.forEach((k, i) => { if (w[i] > .002) { const b = k * s, q = w[i]; for (let j = 0; j < s; j++) o[j] += f[b + j] * q; } }); return o; };

  /* ---- spel ---- */
  const S = { J: 0, S: 0, P: 0, F: 0, m: .35, yaw: 0, pitch: 0, roll: 0, up: 0, sad: 0, down: 0, nod: 0, blink: 0, sx: 0, sy: 0, hx: 0, hy: 0 }, goal = { yaw: 0, pitch: 0, roll: 0 };
  let lach = .5, lachT = 0, nextLach = 2, tipX = 0, tipV = 0, tipY = 0, tipW = 0, last = 0, gz = 7, gzOld = 7, gzT = 1, nextLook = 0, nextBlink = 1.5, blinkT = -1, back2 = 0, force = null;
  const rnd = (a, b) => a + Math.random() * (b - a), look = k => { if (k !== gz) { gzOld = gz; gz = k; gzT = 0; if (Math.random() < .35) blinkT = 0; } };
  api.debug = f => { force = f; };
  function act(t, dt) {
    const ease = r => 1 - Math.exp(-r * dt), talk = mode === 'praat' && track; let J = 0, Sx = 0, P = 0, F = 0, e = 0;
    if (talk) {
      const x = (clock() + .045) / track.dt, i = Math.floor(x), f = x - i, g = a => i < 0 || i + 1 >= a.length ? 0 : a[i] * (1 - f) + a[i + 1] * f; J = g(track.J); Sx = g(track.S); P = g(track.P); F = g(track.F); e = g(track.E);
      while (hit < track.hits.length && track.hits[hit] < clock() + .03) { hit++; S.nod += rnd(.5, 1.25); if (Math.random() < .55) S.up = Math.max(S.up, rnd(.4, .95)); if (Math.random() < .5) { goal.yaw = rnd(-3.4, 3.4); goal.roll = rnd(-1.8, 1.8); } }
    }
    // lach: rustig glimlachje, en af en toe breekt hij even open
    if (t > nextLach) { lachT = t + rnd(1.6, 3); nextLach = lachT + rnd(3, 7); if (!soft && Math.random() < .6) S.up = Math.max(S.up, rnd(.25, .5)); }
    const breed = t < lachT && mode !== 'denkt', wil = soft ? 0 : mode === 'denkt' ? .25 : breed ? 1 : .5; lach += (wil - lach) * ease(3.2);
    if (!talk) { Sx = lach * .92; J = Math.max(0, lach - .35) * .20; } else if (!P && !F) Sx = Math.min(1, Sx + .22 * lach);
    const k = ease(talk ? 38 : 9); S.J += (J * 1.12 - S.J) * k; S.S += (Sx - S.S) * k; S.P += (P - S.P) * k; S.F += (F - S.F) * k;
    const sm = soft ? .34 : mode === 'praat' ? .82 : mode === 'luister' ? .88 : mode === 'denkt' ? .60 : .95; S.m += (sm - S.m) * ease(2.2);
    // blik: vooral naar haar, af en toe weg
    if (t > nextLook) { nextLook = t + (mode === 'praat' ? rnd(1.4, 3.2) : rnd(1.7, 4.2)); if (gz !== 7) look(7); else if (Math.random() < (mode === 'praat' ? .36 : mode === 'luister' ? .12 : .4)) { look([6, 8, 6, 8, 5, 9, 2, 11, 13][Math.floor(rnd(0, 9))]); nextLook = t + rnd(.35, 1.1); } }
    if (mode === 'denkt' && !soft) { if (plan === 0) { look(Math.random() < .5 ? 14 : 10); } nextLook = t + .9; }
    if (t > plan) { const w = mode === 'praat' ? 3 : mode === 'luister' ? 1.8 : 2.2; goal.yaw = rnd(-w, w) + (mode === 'denkt' ? 1.6 * Math.sign(gz - 12) : 0); goal.pitch = rnd(-1, 1) + (mode === 'denkt' ? -1.6 : mode === 'luister' ? .8 : 0); goal.roll = rnd(-1.2, 1.2) + (mode === 'luister' ? 2.8 : 0); plan = t + rnd(1.3, 3.4); if (mode === 'luister' && Math.random() < .5) S.nod += .9; }
    gzT = Math.min(1, gzT + dt / .055);
    if (t > nextBlink) { blinkT = 0; nextBlink = t + (Math.random() < .16 ? .32 : rnd(1.9, 5.2)); }
    if (blinkT >= 0) { blinkT += dt; const q = blinkT; S.blink = q < .07 ? q / .07 : q < .10 ? 1 : Math.max(0, 1 - (q - .10) / .13); if (q > .24) { blinkT = -1; S.blink = 0; } }
    const r = ease(2.6); S.yaw += (goal.yaw - S.yaw) * r; S.pitch += (goal.pitch - S.pitch) * r; S.roll += (goal.roll - S.roll) * ease(1.9); S.nod *= Math.exp(-dt * 5.5); back2 += (S.nod - back2) * ease(16); S.up *= Math.exp(-dt * 2.6);
    if (soft && mode === 'denkt') { if (gz !== 7) look(7); goal.yaw *= .9; }
    const sad = soft ? .75 : mode === 'luister' ? .22 : 0, dn = mode === 'denkt' && !soft ? .22 : 0; S.sad += (sad - S.sad) * ease(2.4); S.down += (dn - S.down) * ease(3);
    // losse lokken veren na op hoofdbeweging en een zuchtje wind
    { const px = S.yaw * .26 - S.roll * .20 + S.sx, py = -back2 * .30 - S.pitch * .15, wind = 7 * (Math.sin(t * .7) * Math.sin(t * .31 + 1) + .4 * Math.sin(t * 1.9)); tipV += (-75 * (tipX - px) - 6.5 * tipV + wind) * dt; tipX += tipV * dt; tipW += (-95 * (tipY - py) - 8 * tipW) * dt; tipY += tipW * dt; S.hx = near(px - tipX + .7, 1.4) - .7; S.hy = near(tipY - py + .4, .8) - .4; }
    S.sx = Math.sin(t * .43) * .16 + Math.sin(t * .91 + 2) * .07; S.sy = Math.sin(t * .37 + 1) * .10; return e;
  }
  const near = (a, b) => Math.min(b, Math.max(0, a));
  function mouthW() {
    const j = near(S.J, 1) * (1 - S.P * .95) * (1 - S.F * .7) * 6, j0 = Math.min(5, Math.floor(j)), jf = j - j0, s = S.S, sh = s < 0 ? 0 : 1, sf = s < 0 ? 1 + Math.max(-1, s) : Math.min(1, s), a = [], w = [], p = near(S.P, 1), f = near(S.F, 1) * (1 - p), rest = 1 - Math.max(p, f) * .92, sm = near(S.m, 1);
    for (const [mm, q] of [[0, 1 - sm], [1, sm]]) { for (const [jj, u] of [[j0, 1 - jf], [j0 + 1, jf]]) { a.push(mm * 21 + sh * 7 + jj, mm * 21 + (sh + 1) * 7 + jj); w.push(q * u * (1 - sf), q * u * sf); } }
    const o = a.map((x, i) => [x, w[i] * rest]).sort((x, y) => y[1] - x[1]); const ex = p > f ? [[42, p * .92 * (1 - sm)], [43, p * .92 * sm]] : f > .01 ? [[44, f * .92]] : []; const l = [...o.slice(0, 8 - ex.length), ...ex], z = l.reduce((n, x) => n + x[1], 0) || 1; while (l.length < 8) l.push([0, 0]);
    return [l.map(x => x[0]), l.map(x => x[1] / z)];
  }
  function eyeW() { const col = k => { const x = k % 5; return x < 2 ? 0 : x > 2 ? 2 : 1; }, b = S.blink, L = [0, .3, .58, .82, 1]; let i = 0; while (i < 3 && b > L[i + 1]) i++; const f = near((b - L[i]) / (L[i + 1] - L[i]), 1), c = 15 + col(gz) * 4; const open = i === 0 ? 1 - f : 0; return [[gzOld, gz, c + Math.max(0, i - 1), c + i], [open * (1 - gzT), open * gzT, i ? 1 - f : 0, f]]; }

  let W = 0, H = 0;
  function frame(ms) {
    requestAnimationFrame(frame); if (!G.base || document.hidden) return; const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t; if (plan === 0 && mode !== 'denkt') plan = t + .01; const e = act(t, dt); if (plan === 0) plan = t + 1.5; if (force) Object.assign(S, force);
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr); if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; } if (!W || !H) return; gl.viewport(0, 0, W, H);
    // kader: staand dicht op het gezicht, liggend ruimer
    const asp = W / H, uw = m.FP / (m.DIST - 9), vis = asp < .85 ? Math.max(26, 47 * asp) : 47 * asp, ph = vis / asp, top = asp < .85 ? 15.6 + Math.min(6.4, ph * .112) : 19.2, y0 = (m.TOP - m.CAMY) * m.FP / m.DIST - (top - m.CAMY) * uw, view = [m.W / 2 - vis / 2 * uw, y0, 1 / (vis * uw), 1 / (ph * uw)];
    const par = (S.yaw * .0016 + S.sx * .003) * still; bgMix = Math.min(1, bgMix + dt / .8); const bA = bgSize[0] / bgSize[1], fw = Math.min(1, asp / bA) * .94, fh = fw * bA / asp, fx = (1 - fw) * (scene === 'water' ? .44 : .5) + par, fy = (1 - fh) * .5 + .02;
    gl.useProgram(back.p); gl.bindVertexArray(G.e); gl.uniform1i(back.u.A, 6); gl.uniform1i(back.u.B, 7); gl.uniform4f(back.u.fit, fx, Math.max(0, Math.min(1 - fh, fy)), fw, fh); gl.uniform1f(back.u.t, t * still); gl.uniform1f(back.u.mixB, bgMix); gl.uniform1f(back.u.asp, asp); gl.uniform2f(back.u.kind, old === 'water' ? 1 : 0, cur === 'water' ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const u = man.u, R = Math.PI / 180 * still; gl.useProgram(man.p); gl.bindVertexArray(G.vao);
    gl.uniform3f(u.ang, (S.pitch + back2 * 2.1 + Math.sin(t * .6) * .35) * R, (S.yaw + Math.sin(t * .47 + 1) * .5) * R, (S.roll + Math.sin(t * .39) * .4) * -R); gl.uniform3f(u.mv, S.sx * still, S.sy * still - back2 * .10, Math.sin(t * 1.35) * .17 * still); gl.uniform4f(u.view, ...view); gl.uniform4f(u.K, m.DIST, m.FP, m.W / 2, m.CAMY); gl.uniform2f(u.K2, (m.TOP - m.CAMY) * m.FP / m.DIST, 0);
    gl.uniform1i(u.base, 0); gl.uniform2f(u.WH, m.W, m.H); gl.uniform1f(u.on, ready ? 1 : 0); gl.uniform1f(u.glow, (Math.sin(t * 1.9) * .5 + Math.sin(t * 5.3) * .3) * .018 * still);
    gl.uniform4f(u.bl, m.BL[0], m.BL[1], m.BL[2] - m.BL[0], m.BL[3] - m.BL[1]); gl.uniform2f(u.sway, S.hx * still / 23, S.hy * still / 17);
    [['lk', 10], ['mT', 1], ['eT', 2], ['bT', 3], ['mD', 4], ['bD', 5], ['mX', 8], ['bX', 9]].forEach(([n, i]) => gl.uniform1i(u[n], i));
    if (ready) {
      for (const [n, b] of [['bm', m.BM], ['be', m.BE], ['bb', m.BB]]) gl.uniform4f(u[n], b[0], b[1], b[2] - b[0], b[3] - b[1]);
      const [mi, mw] = mouthW(), [ei, ew] = eyeW(), up = near(S.up, 1), sd = near(S.sad, 1) * (1 - up), dn = near(S.down, 1) * (1 - up) * (1 - sd), bl = [[0, 1 - up - sd - dn], [1, up], [2, sd], [3, dn]].sort((a, b) => b[1] - a[1]).slice(0, 3), bz = bl.reduce((n, x) => n + x[1], 0), bi = bl.map(x => x[0]), bw = bl.map(x => x[1] / bz);
      gl.uniform1iv(u.mi, mi); gl.uniform1fv(u.mw, mw); gl.uniform1iv(u.ei, ei); gl.uniform1fv(u.ew, ew); gl.uniform1iv(u.bi, bi); gl.uniform1fv(u.bw, bw); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.activeTexture(gl.TEXTURE8); gl.texImage2D(T2, 0, gl.RG16F, m.mF[0], m.mF[1], 0, gl.RG, gl.FLOAT, mixed(G.mB, 45, m.mF[0], m.mF[1], mi, mw)); gl.activeTexture(gl.TEXTURE9); gl.texImage2D(T2, 0, gl.RG16F, m.bF[0], m.bF[1], 0, gl.RG, gl.FLOAT, mixed(G.bB, 4, m.bF[0], m.bF[1], bi, bw));
    }
    gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = G.base = false; }); cv.addEventListener('webglcontextrestored', () => location.reload());
  start().then(null, e => { console.error(e); cv.remove(); document.querySelector('.scene').classList.add('plat'); }); requestAnimationFrame(frame); return api;
})();
