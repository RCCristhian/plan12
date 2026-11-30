/*
 * Figura humana 3D para las animaciones de ejercicios.
 *
 * Cada ejercicio se define con poses en el plano lateral (como antes: cadera,
 * torso, objetivos de manos y pies con cinemática inversa). Aquí esas poses se
 * "levantan" a 3D (ancho de hombros, caderas, agarre y postura de pies, más
 * rotaciones de abducción) y se dibujan con volumen: piel, camiseta, pantalón
 * corto, zapatillas y pelo, ordenados por profundidad.
 *
 * Vistas: 'q' (3/4), 's' (lado), 'f' (frente), 'b' (espalda).
 */
"use strict";
const FIG = (() => {
  const L = { t: 38, th: 34, sh: 32, ua: 24, fa: 22, head: 8, neck: 5, foot: 10 };
  const G = 100;
  /* Estilo del personaje (según el avatar elegido) */
  const ST = { hair: 'spiky', female: false, beard: false, sw: 15.5, k: 1, fat: .3, mus: .3 };
  function setStyle(o) { Object.assign(ST, o || {}); ST.sw = ST.female ? 13.6 : 15.5; ST.k = ST.female ? .88 : 1; for (const k in CACHE) delete CACHE[k]; }
  /* Ancho de hombros según músculo y grasa */
  const SWx = () => ST.sw + 2.4 * ST.mus + 1.2 * ST.fat;
  const rad = d => d * Math.PI / 180;
  const dDown = a => [Math.sin(rad(a)), Math.cos(rad(a))];
  const dT = t => [Math.sin(rad(t)), -Math.cos(rad(t))];
  const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];

  /* ---------- 2D (plano lateral) ---------- */
  function ik(B, T, l1, l2, bend) {
    const dx = T[0] - B[0], dy = T[1] - B[1]; let d = Math.hypot(dx, dy) || .001; const ang = Math.atan2(dy, dx);
    if (d >= l1 + l2 - .01) { const u = [dx / d, dy / d]; return [add(B, u, l1), add(B, u, l1 + l2)]; }
    d = Math.max(d, Math.abs(l1 - l2) + .01);
    const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const c1 = [B[0] + l1 * Math.cos(ang + a), B[1] + l1 * Math.sin(ang + a)], c2 = [B[0] + l1 * Math.cos(ang - a), B[1] + l1 * Math.sin(ang - a)];
    const pick = { r: (p, q) => p[0] >= q[0], l: (p, q) => p[0] <= q[0], u: (p, q) => p[1] <= q[1], d: (p, q) => p[1] >= q[1] }[bend || 'r'];
    const J = pick(c1, c2) ? c1 : c2; const vx = T[0] - J[0], vy = T[1] - J[1], vd = Math.hypot(vx, vy) || 1;
    return [J, [J[0] + vx / vd * l2, J[1] + vy / vd * l2]];
  }
  function solve(p) {
    let H = p.h ? [...p.h] : [100, 32], t = p.t ?? 0;
    if (p.line) {
      const a = p.line.a, s = p.line.s, dx = s[0] - a[0], dy = s[1] - a[1], d = Math.hypot(dx, dy), u = [dx / d, dy / d];
      t = Math.atan2(u[0], -u[1]) * 180 / Math.PI; H = [s[0] - u[0] * L.t, s[1] - u[1] * L.t];
    }
    const S = add(H, dT(t), L.t); const Hd = add(S, dT(t + (p.hd || 0)), L.neck + L.head);
    const J = { H, S, Hd, t };
    const tg = v => v == null ? null : (Array.isArray(v) ? v : add(J[v.r], v.d));
    for (const i of [1, 2]) {
      let f = p['f' + i], l = p['l' + i], b = p['b' + i];
      if (i === 2 && f == null && l == null) { f = p.f1; l = p.l1; }
      if (i === 2 && b == null) b = p.b1;
      let K, A;
      if (f != null) [K, A] = ik(H, tg(f), L.th, L.sh, b || 'r');
      else { const a = l || [0, 0]; K = add(H, dDown(a[0]), L.th); A = add(K, dDown(a[1]), L.sh); }
      J['K' + i] = K; J['A' + i] = A;
      let toe = p['toe' + i] != null ? tg(p['toe' + i]) : (i === 2 && p.toe1 != null && p.f2 == null && p.l2 == null ? tg(p.toe1) : null);
      if (!toe) {
        if (A[1] >= G - 5) toe = [A[0] + L.foot, A[1] + 1];
        else { const sx = A[0] - K[0], sy = A[1] - K[1], d = Math.hypot(sx, sy) || 1; toe = [A[0] + sy / d * L.foot, A[1] - sx / d * L.foot]; }
      }
      J['T' + i] = toe;
    }
    for (const i of [1, 2]) {
      let w = p['w' + i], a = p['a' + i], e = p['e' + i];
      if (i === 2 && w == null && a == null) { w = p.w1; a = p.a1; }
      if (i === 2 && e == null) e = p.e1;
      let E, W;
      if (w != null) [E, W] = ik(S, tg(w), L.ua, L.fa, e || 'd');
      else { const g = a || [0, 0]; E = add(S, dDown(g[0]), L.ua); W = add(E, dDown(g[1]), L.fa); }
      J['E' + i] = E; J['W' + i] = W;
    }
    return J;
  }
  function lerp(a, b, k) {
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k;
    if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => lerp(v, b[i], k));
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      const o = {}; for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) o[key] = (key in a && key in b) ? lerp(a[key], b[key], k) : (key in a ? a[key] : b[key]); return o;
    }
    return k < .5 ? a : b;
  }

  /* ---------- 3D ---------- */
  const rotX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };
  const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; };
  const p3 = (a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]];
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function lift(p) {
    const J = solve(p); const SW_ = SWx(); const hw = (p.hw ?? 8.5) + (ST.female ? .8 : 0) + 3 * ST.fat, fw = p.fw ?? hw + 1, gw = p.gw ?? SW_;
    const B = { t: J.t };
    B.H = [J.H[0], J.H[1], 0]; B.S = [J.S[0], J.S[1], 0]; B.Hd = [J.Hd[0], J.Hd[1], 0];
    for (const i of [1, 2]) {
      const s = i === 1 ? 1 : -1;
      const hip = [J.H[0], J.H[1], s * hw];
      const ly = rad(p['ly' + i] ?? p.ly ?? 0), la = rad(p['la' + i] ?? p.la ?? 0);
      const tr = (pt, zf) => { let v = [pt[0] - J.H[0], pt[1] - J.H[1], s * (fw - hw) * zf]; v = rotX(v, s * la); v = rotY(v, s * ly); return p3(hip, v); };
      B['P' + i] = hip; B['K' + i] = tr(J['K' + i], .5); B['A' + i] = tr(J['A' + i], 1); B['T' + i] = tr(J['T' + i], 1);
      const sh = [J.S[0], J.S[1], s * SW_];
      const ab = rad(p['ab' + i] ?? p.ab ?? 0), ay = rad(p['ay' + i] ?? p.ay ?? 0);
      const ta = (pt, zf) => { let v = [pt[0] - J.S[0], pt[1] - J.S[1], s * (gw - SW_) * zf]; v = rotX(v, s * ab); v = rotY(v, s * ay); return p3(sh, v); };
      B['R' + i] = sh; B['E' + i] = ta(J['E' + i], .5); B['W' + i] = ta(J['W' + i], 1);
    }
    const ft = rad(J.t + (p.hd || 0)); B.f = [Math.cos(ft), Math.sin(ft), 0];
    return finish(B);
  }
  function finish(B) {
    B.Wm = mix(B.W1, B.W2, .5); B.Am = mix(B.A1, B.A2, .5); B.Km = mix(B.K1, B.K2, .5);
    return B;
  }
  /* Plancha lateral: pose construida directamente en 3D (plano frontal) */
  function sidePlank(p) {
    const dip = p.dip || 0, x = 100;
    const feet = [x, 95, -52], sh = [x, 70, 40];
    const H = [x, mix(feet, sh, .52)[1] + dip, -8];
    const S = [x, sh[1], sh[2] - 4];
    const u = (() => { const d = [0, S[1] - H[1], S[2] - H[2]], n = Math.hypot(d[1], d[2]); return [0, d[1] / n, d[2] / n]; })();
    const down = [0, u[2], -u[1]]; // perpendicular al cuerpo, hacia el suelo
    const B = { t: 0 };
    B.H = H; B.S = S; B.Hd = p3(S, [0, u[1] * 13, u[2] * 13]);
    B.P1 = p3(H, [0, down[1] * 8, down[2] * 8]); B.P2 = p3(H, [0, -down[1] * 8, -down[2] * 8]);
    B.R1 = p3(S, [0, down[1] * ST.sw, down[2] * ST.sw]); B.R2 = p3(S, [0, -down[1] * ST.sw, -down[2] * ST.sw]);
    B.K1 = mix(B.P1, [x + 2, 96, -50], .5); B.A1 = [x + 2, 96, -50]; B.T1 = [x + 9, 99, -52];
    B.K2 = mix(B.P2, [x - 2, 90, -54], .5); B.A2 = [x - 2, 90, -54]; B.T2 = [x + 5, 93, -56];
    B.E1 = [x, 97, B.R1[2] + 2]; B.W1 = [x + 22, 97, B.R1[2] + 2];
    B.E2 = p3(B.R2, [0, -22, 2]); B.W2 = p3(B.E2, [0, -20, 2]);
    B.f = [1, 0, 0];
    return finish(B);
  }

  /* ---------- Piezas (equipo y máquinas) ---------- */
  const pt = (sp, B) => {
    if (Array.isArray(sp)) return [sp[0], sp[1], sp[2] || 0];
    const b = B[sp.j]; const d = sp.d || [0, 0, 0];
    const r = [b[0] + (d[0] || 0), b[1] + (d[1] || 0), b[2] + (d[2] || 0)]; if (sp.z != null) r[2] = sp.z; return r;
  };
  function partPrims(part, B, out) {
    const P = sp => pt(sp, B);
    switch (part.k) {
      case 'bar': {
        const c = P({ j: part.at || 'Wm', d: part.off || [0, 0, 0] }); c[2] = 0; const len = part.len || 46, r = part.r ?? 11;
        out.push({ t: 'cap', a: [c[0], c[1], -len], b: [c[0], c[1], len], ra: 1.6, rb: 1.6, c: 'm-metal' });
        if (r > 0) for (const s of [-1, 1]) {
          out.push({ t: 'disc', p: [c[0], c[1], s * (len - 7)], r, c: 'm-plate', w: 4 });
          out.push({ t: 'disc', p: [c[0], c[1], s * (len - 11.5)], r: 3, c: 'm-metal', w: 2 });
        }
        break;
      }
      case 'db': for (const j of [].concat(part.at || ['W1', 'W2'])) {
        const c = P({ j }); const r = part.r || 5.6;
        out.push({ t: 'cap', a: [c[0], c[1], c[2] - 6], b: [c[0], c[1], c[2] + 6], ra: 1.7, rb: 1.7, c: 'm-metal' });
        out.push({ t: 'disc', p: [c[0], c[1], c[2] - 6.5], r, c: 'm-plate', w: 3.5 });
        out.push({ t: 'disc', p: [c[0], c[1], c[2] + 6.5], r, c: 'm-plate', w: 3.5 });
      } break;
      case 'kb': {
        const c = P({ j: part.at || 'Wm', d: part.off || [0, 0, 0] }); const dy = part.dy ?? 8;
        out.push({ t: 'cap', a: [c[0], c[1] + 1, c[2] - 4], b: [c[0], c[1] + 1, c[2] + 4], ra: 1.9, rb: 1.9, c: 'm-metal' });
        out.push({ t: 'circ', p: [c[0], c[1] + dy, c[2]], r: part.r || 7, c: 'm-plate', bias: .5 });
        break;
      }
      case 'wheel': {
        const c = P({ j: part.at || 'Wm', d: part.off || [0, 0, 0] });
        out.push({ t: 'cap', a: [c[0], c[1], c[2] - 9], b: [c[0], c[1], c[2] + 9], ra: 1.5, rb: 1.5, c: 'm-metal' });
        out.push({ t: 'disc', p: c, r: 8, c: 'm-plate', w: 7 });
        break;
      }
      case 'seg': out.push({ t: 'cap', a: P(part.a), b: P(part.b), ra: part.r || 2, rb: part.r2 || part.r || 2, c: part.c || 'm-frame' }); break;
      case 'cable': out.push({ t: 'cap', a: P(part.a), b: P(part.b), ra: .7, rb: .7, c: 'm-cable', bias: -2 }); break;
      case 'disc': out.push({ t: 'disc', p: P(part.at || part.c), r: part.r, c: part.cl || 'm-plate', w: part.w || 3 }); break;
      case 'box': out.push({ t: 'box', a: P(part.a), b: P(part.b), c: part.c || 'm-frame', bias: part.bias || 0 }); break;
      case 'slab': {
        const a = P(part.a), b = P(part.b), w = part.w || 12;
        out.push({ t: 'poly', p: [[a[0], a[1], a[2] - w], [b[0], b[1], b[2] - w], [b[0], b[1], b[2] + w], [a[0], a[1], a[2] + w]], c: part.c || 'm-pad', bias: part.bias || 0 });
        out.push({ t: 'cap', a: [a[0], a[1], a[2] + w], b: [b[0], b[1], b[2] + w], ra: part.th || 3, rb: part.th || 3, c: part.c || 'm-pad', bias: part.bias || 0 });
        out.push({ t: 'cap', a: [a[0], a[1], a[2] - w], b: [b[0], b[1], b[2] - w], ra: part.th || 3, rb: part.th || 3, c: part.c || 'm-pad', bias: part.bias || 0 });
        break;
      }
    }
  }

  /* ---------- Cuerpo ---------- */
  function bodyPrims(B, out) {
    const k = ST.k, F = ST.fat, M = ST.mus;
    const leg = 1 + .62 * F + .14 * M, shin = 1 + .16 * F + .06 * M, arm = 1 + .35 * F + .45 * M, fore = 1 + .2 * F + .22 * M;
    const unit = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...d) || 1; return d.map(v => v / n); };
    // Piernas: cada pierna es una sola silueta (muslo, pantalón, gemelo, espinilla y zapatilla)
    for (const i of [1, 2]) {
      const P = B['P' + i], K = B['K' + i], A = B['A' + i], T = B['T' + i], g = 'leg' + i;
      out.push({ t: 'cap', a: P, b: K, ra: 6.9 * k * leg, rb: 4.6 * k * leg, c: 'tights', side: i, g });
      out.push({ t: 'cap', a: mix(P, K, .15), b: mix(P, K, .62), ra: 7.2 * k * leg, rb: 5.9 * k * leg, c: 'tights', side: i, g });
      out.push({ t: 'cap', a: P, b: mix(P, K, .4), ra: 7.4 * k * leg, rb: 6.6 * k * leg, c: 'short', side: i, g });
      out.push({ t: 'cap', a: K, b: A, ra: 4.5 * k * shin, rb: 2.8 * k * shin, c: 'tights', side: i, g });
      out.push({ t: 'cap', a: mix(K, A, .1), b: mix(K, A, .5), ra: 5.2 * k * shin, rb: 4.1 * k * shin, c: 'tights', side: i, g });
      const td = unit(A, T);
      out.push({ t: 'cap', a: p3(A, [0, -.6, 0]), b: p3(T, td.map(v => v * .6)), ra: 3.7 * k, rb: 2.6 * k, c: 'shoe', side: i, g });
    }
    // Torso: forma en V (hombros, pecho, cintura) en una sola silueta
    const tg = 'torso', chest = 1 + .3 * F + .18 * M;
    out.push({ t: 'poly', p: [B.R1, B.R2, B.P2, B.P1], c: 'shirt', g: tg });
    out.push({ t: 'cap', a: mix(B.H, B.S, .34), b: mix(B.H, B.S, .72), ra: 8.2 * k * (1 + .7 * F), rb: 10.2 * k * chest, c: 'shirt', g: tg });
    out.push({ t: 'cap', a: mix(B.H, B.S, .7), b: B.S, ra: 10.2 * k * chest, rb: 8.4 * k * chest, c: 'shirt', g: tg });
    out.push({ t: 'cap', a: B.R1, b: B.R2, ra: 6 * k * (1 + .28 * M + .12 * F), rb: 6 * k * (1 + .28 * M + .12 * F), c: 'shirt', g: tg });
    if (F > .35) { const fwd = [B.f[0] * 3 * F, B.f[1] * 3 * F, 0]; out.push({ t: 'cap', a: p3(mix(B.H, B.S, .3), fwd), b: p3(mix(B.H, B.S, .5), fwd), ra: 8 * k * (1 + .8 * F), rb: 7.6 * k * (1 + .6 * F), c: 'shirt', g: tg }); }
    { const dn = unit(B.S, B.H), lat = unit(B.P2, B.P1), wF = 1 + .5 * F; const lo = (P, sg) => p3(P, [dn[0] * 4 + lat[0] * sg * 2.6 * wF, dn[1] * 4 + lat[1] * sg * 2.6 * wF, dn[2] * 4 + lat[2] * sg * 2.6 * wF]);
      out.push({ t: 'poly', p: [mix(B.P1, B.R1, .16), mix(B.P2, B.R2, .16), lo(B.P2, -1), lo(B.P1, 1)], c: 'short', g: tg }); }
    out.push({ t: 'cap', a: B.S, b: mix(B.S, B.Hd, .55), ra: 3.8 * k * (1 + .3 * F + .25 * M), rb: 3.4 * k * (1 + .3 * F), c: 'skin', bias: .15 });
    out.push({ t: 'head', p: B.Hd, f: B.f, s: B.S, bias: .2 });
    // Brazos: deltoide, bíceps, antebrazo y mano en una sola silueta
    for (const i of [1, 2]) {
      const R = B['R' + i], E = B['E' + i], W = B['W' + i], g = 'arm' + i;
      out.push({ t: 'cap', a: R, b: mix(R, E, .38), ra: 5.1 * k * arm, rb: 4.3 * k * arm, c: 'shirt', side: i, g });
      out.push({ t: 'cap', a: R, b: E, ra: 4.2 * k * arm, rb: 3.1 * k * arm, c: 'shirt', side: i, g });
      out.push({ t: 'cap', a: mix(R, E, .3), b: mix(R, E, .8), ra: 4 * k * arm, rb: 3.5 * k * arm, c: 'shirt', side: i, g });
      out.push({ t: 'cap', a: E, b: W, ra: 3.6 * k * fore, rb: 2.3 * k * fore, c: 'shirt', side: i, g });
      out.push({ t: 'cap', a: mix(E, W, .08), b: mix(E, W, .5), ra: 3.9 * k * fore, rb: 3.2 * k * fore, c: 'shirt', side: i, g });
      const hd = unit(E, W);
      out.push({ t: 'cap', a: p3(W, hd.map(v => -.4)), b: p3(W, hd.map(v => v * 3.2)), ra: 2.5 * k, rb: 2.1 * k, c: 'skin', side: i, g, hand: 1 });
    }
  }

  /* ---------- Proyección y dibujo ---------- */
  const VIEWS = { q: 38, s: 0, f: 90, b: -90, t: 62 };
  const K = .17;
  function cam(view) { const a = rad(VIEWS[view] ?? 38); return { c: Math.cos(a), s: Math.sin(a) }; }
  const proj = (v, C) => { const d = v[0] * C.s + v[2] * C.c; return [v[0] * C.c - v[2] * C.s, v[1] + d * K, d]; };
  const f1 = n => Math.round(n * 10) / 10;
  function capPath(a, b, ra, rb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    if (d < .6) { const r = Math.max(ra, rb); return `M${f1(a[0] - r)},${f1(a[1])}a${f1(r)},${f1(r)} 0 1,0 ${f1(2 * r)},0a${f1(r)},${f1(r)} 0 1,0 ${f1(-2 * r)},0Z`; }
    const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
    return `M${f1(a[0] + nx * ra)},${f1(a[1] + ny * ra)}L${f1(b[0] + nx * rb)},${f1(b[1] + ny * rb)}A${f1(rb)},${f1(rb)} 0 0 0 ${f1(b[0] - nx * rb)},${f1(b[1] - ny * rb)}L${f1(a[0] - nx * ra)},${f1(a[1] - ny * ra)}A${f1(ra)},${f1(ra)} 0 0 0 ${f1(a[0] + nx * ra)},${f1(a[1] + ny * ra)}Z`;
  }
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    const hi = []; for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }
  // Convierte primitivas 3D en primitivas 2D proyectadas con profundidad
  function project(prims, C, B) {
    const out = [];
    const farSide = {};
    if (B) {
      const d1 = proj(B.P1, C)[2] + proj(B.R1, C)[2], d2 = proj(B.P2, C)[2] + proj(B.R2, C)[2];
      farSide[1] = d1 < d2 - .5; farSide[2] = d2 < d1 - .5;
    }
    for (const q of prims) {
      let cls = q.c; if (q.side && farSide[q.side] && ['skin', 'shirt', 'short', 'tights'].includes(cls)) cls += 'F';
      const bias = q.bias || 0;
      if (q.t === 'cap') { const a = proj(q.a, C), b = proj(q.b, C); out.push({ t: 'cap', a, b, ra: q.ra, rb: q.rb, c: cls, d: (a[2] + b[2]) / 2 + bias, g: q.g }); }
      else if (q.t === 'circ') { const c = proj(q.p, C); out.push({ t: 'circ', c, r: q.r, cls, d: c[2] + bias }); }
      else if (q.t === 'head') {
        const c = proj(q.p, C), fa = proj(p3(q.p, [q.f[0] * 10, q.f[1] * 10, q.f[2] * 10]), C);
        const n3 = [q.p[0] - q.s[0], q.p[1] - q.s[1], q.p[2] - q.s[2]], nl = Math.hypot(...n3) || 1;
        const ua = proj(p3(q.p, n3.map(v => v / nl * 10)), C);
        let fx = (fa[0] - c[0]) / 10, fy = (fa[1] - c[1]) / 10; const fz = (fa[2] - c[2]) / 10;
        let ux = (ua[0] - c[0]), uy = (ua[1] - c[1]); const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        out.push({ t: 'head', c, fx, fy, fz, ux, uy, d: c[2] + bias });
      }
      else if (q.t === 'disc') { const c = proj(q.p, C); const rx = Math.max(q.w ? q.w / 2 : 1.6, q.r * Math.abs(C.c)); out.push({ t: 'ell', c, rx, ry: q.r, cls, d: c[2] + bias }); }
      else if (q.t === 'poly') { const p = q.p.map(v => proj(v, C)); out.push({ t: 'poly', p, cls, d: p.reduce((s, v) => s + v[2], 0) / p.length + bias - .3, g: q.g }); }
      else if (q.t === 'box') {
        const [a, b] = [q.a, q.b]; const cs = [];
        for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) cs.push(proj([x, y, z], C));
        const top = [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], b[2]], [a[0], a[1], b[2]]].map(v => proj(v, C));
        const dmax = Math.max(...cs.map(v => v[2])), dmin = Math.min(...cs.map(v => v[2]));
        out.push({ t: 'box', p: hull(cs), top, cls, d: (dmax + dmin) / 2 + bias - 1 });
      }
    }
    // Agrupa las piezas de cada brazo, pierna y torso en una sola silueta (sin líneas internas)
    const groups = {}, res = [];
    for (const q of out) { if (q.g) (groups[q.g] = groups[q.g] || []).push(q); else res.push(q); }
    for (const g in groups) { const it = groups[g]; const av = it.reduce((s, q) => s + q.d, 0) / it.length; const d = g === 'torso' ? av : g.startsWith("leg") ? Math.max(it[0].a[2] - 1.2, it[0].b[2] - 9) : Math.max(av + .6, Math.max(...it.map(q => q.d)) - .6); res.push({ t: 'grp', items: it, d }); }
    return res;
  }
  /* Cabeza estilo anime: pelo en punta orientado según la vista y ojos grandes */
  function headSVG(q) {
    const r = L.head, cx = q.c[0], cy = q.c[1];
    const m = Math.hypot(q.fx, q.fy), fnx = m > .05 ? q.fx / m : 0, fny = m > .05 ? q.fy / m : 0;
    const front = Math.max(0, q.fz), back = Math.max(0, -q.fz), side = 1 - Math.min(1, Math.abs(q.fz));
    // dirección central del pelo: arriba y hacia atrás de la cara
    let hx = q.ux - fnx * .85 * side, hy = q.uy - fny * .85 * side; const hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl;
    const half = rad(100 + 25 * side * 0 + 70 * back - 15 * front);
    const a0 = Math.atan2(hy, hx), N = 11; let pts = [];
    for (let i = 0; i <= N; i++) {
      const a = a0 - half + (2 * half) * i / N; const spike = i > 0 && i < N && i % 2 === 1;
      const sp = ST.hair === 'spiky' ? 4.6 : ST.hair === 'swept' ? 3.6 : ST.hair === 'wavy' ? 2.4 : ST.hair === 'curlylong' ? 2.6 : ST.hair === 'ponytail' ? 1.8 : 1.4;
      const rr = spike ? r + sp - Math.abs(i - N / 2) * .25 : r + 1.1;
      // las puntas se inclinan hacia atrás
      const lean = spike ? (ST.hair === 'swept' ? 1.4 : .5) : 0;
      pts.push([cx + Math.cos(a) * rr - fnx * lean * side * 2, cy + Math.sin(a) * rr - fny * lean * side * 2]);
    }
    let s = '';
    // pelo largo / media melena / coleta: mechones detrás de la cabeza
    const bx = -q.ux, by = -q.uy; // hacia el cuerpo
    const rx0 = -q.uy, ry0 = q.ux;
    const backx = -fnx * side * 3, backy = -fny * side * 3;
    if (ST.hair === 'long' || ST.hair === 'bob' || ST.hair === 'curlylong') {
      const curly = ST.hair === 'curlylong';
      const len = ST.hair === 'bob' ? 10 : curly ? 18 : 21, wd = r * (curly ? 1.18 : 1.12);
      const P = (a, b) => `${f1(cx + rx0 * a + bx * b + backx)},${f1(cy + ry0 * a + by * b + backy)}`;
      s += `<path d="M${P(-wd, -2)}L${P(-wd - 1, len * .6)}L${P(-wd * .7, len)}L${P(0, len - 2)}L${P(wd * .7, len)}L${P(wd + 1, len * .6)}L${P(wd, -2)}Z" class="hair"/>`;
      if (curly) {
        const C = (a, b, rr) => `<circle cx="${f1(cx + rx0 * a + bx * b + backx)}" cy="${f1(cy + ry0 * a + by * b + backy)}" r="${rr}" class="hair"/>`;
        for (const sg of [-1, 1]) { for (let k = 0; k < 5; k++) s += C(sg * (wd + .9 - k * .35), -1 + k * len / 4.6, 2.5); s += C(sg * wd * .55, len - 1.5, 2.4); }
      }
    }
    if (ST.hair === 'ponytail') {
      const tx = cx - fnx * r * 1.1 * Math.max(side, .3) - q.ux * r * .9, ty = cy - fny * r * 1.1 * Math.max(side, .3) - q.uy * r * .9;
      s += `<path d="M${f1(tx - 3)},${f1(ty)}Q${f1(tx - fnx * 9 + bx * 4)},${f1(ty - fny * 9 + by * 4)} ${f1(tx - fnx * 6 + bx * 16)},${f1(ty - fny * 6 + by * 16)}Q${f1(tx - fnx * 2 + bx * 8)},${f1(ty - fny * 2 + by * 8)} ${f1(tx + 3)},${f1(ty)}Z" class="hair"/>`;
    }
    s += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${r}" class="skin"/>`;
    if (ST.beard && q.fz > -.35) {
      if (front > .45) s += `<path d="M${f1(cx - rx0 * 5.5)},${f1(cy - ry0 * 5.5)}Q${f1(cx + bx * 9)},${f1(cy + by * 9)} ${f1(cx + rx0 * 5.5)},${f1(cy + ry0 * 5.5)}Q${f1(cx + bx * 4.5)},${f1(cy + by * 4.5)} ${f1(cx - rx0 * 5.5)},${f1(cy - ry0 * 5.5)}Z" class="beard"/>`;
      else s += `<ellipse cx="${f1(cx + fnx * r * .45 + bx * 4.2)}" cy="${f1(cy + fny * r * .45 + by * 4.2)}" rx="3.6" ry="2.6" class="beard"/>`;
    }
    // ojos (si se ve la cara)
    if (q.fz > -.35) {
      const rx = -q.uy, ry = q.ux; // derecha de la cabeza en pantalla
      const eye = (ex, ey) => `<ellipse cx="${f1(ex)}" cy="${f1(ey)}" rx="1.25" ry="1.9" class="eye" transform="rotate(${f1(Math.atan2(q.uy, q.ux) * 180 / Math.PI + 90)} ${f1(ex)} ${f1(ey)})"/><circle cx="${f1(ex + .4)}" cy="${f1(ey - .6)}" r=".45" class="eyehl"/>`;
      if (front > .45) { for (const sg of [-1, 1]) s += eye(cx + rx * 2.9 * sg - q.ux * .6, cy + ry * 2.9 * sg - q.uy * .6); }
      else { const ex = cx + fnx * r * .55 - q.ux * .8 + (q.fz > 0 ? rx * 0 : 0), ey = cy + fny * r * .55 - q.uy * .8; s += eye(ex, ey); }
    }
    s += `<path d="M${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join('L')}Z" class="hair"/>`;
    return s;
  }
  function el(q) {
    if (q.t === 'cap') return `<path d="${capPath(q.a, q.b, q.ra, q.rb)}" class="${q.c || q.cls}"/>`;
    if (q.t === 'poly') return `<polygon points="${q.p.map(v => f1(v[0]) + ',' + f1(v[1])).join(' ')}" class="${q.cls || q.c}"/>`;
    return '';
  }
  function draw(list) {
    list.sort((a, b) => a.d - b.d);
    let s = '';
    for (const q of list) {
      if (q.t === 'grp') { const parts = q.items.map(el).join(''); s += `<g class="sil"><g class="ol">${parts}</g><g class="fl">${parts}</g></g>`; continue; }
      if (q.t === 'cap') s += `<path d="${capPath(q.a, q.b, q.ra, q.rb)}" class="${q.c || q.cls}"/>`;
      else if (q.t === 'circ') s += `<circle cx="${f1(q.c[0])}" cy="${f1(q.c[1])}" r="${q.r}" class="${q.cls}"/>`;
      else if (q.t === 'head') s += headSVG(q);
      else if (q.t === 'ell') s += `<ellipse cx="${f1(q.c[0])}" cy="${f1(q.c[1])}" rx="${f1(q.rx)}" ry="${f1(q.ry)}" class="${q.cls}"/>${q.ry > 4 ? `<ellipse cx="${f1(q.c[0])}" cy="${f1(q.c[1])}" rx="${f1(Math.max(.6, q.rx * .25))}" ry="${f1(q.ry * .25)}" class="m-hub"/>` : ''}`;
      else if (q.t === 'poly') s += `<polygon points="${q.p.map(v => f1(v[0]) + ',' + f1(v[1])).join(' ')}" class="${q.cls}"/>`;
      else if (q.t === 'box') s += `<polygon points="${q.p.map(v => f1(v[0]) + ',' + f1(v[1])).join(' ')}" class="${q.cls}"/><polygon points="${q.top.map(v => f1(v[0]) + ',' + f1(v[1])).join(' ')}" class="${q.cls}-top"/>`;
    }
    return s;
  }

  /* ---------- Animación ---------- */
  const ease = x => (1 - Math.cos(Math.PI * x)) / 2;
  function build(def) {
    const A = { parts: def.parts || [], ground: def.ground !== false, ease: def.ease || 'sine', custom: def.custom || null, portrait: !!def.portrait };
    A.k = def.k.map(f => Object.assign({}, def.base || {}, f));
    const n = A.k.length; A.d = def.d || Array(n).fill(1.2); A.h = def.h || Array(n).fill(.3);
    A.total = A.d.reduce((a, b) => a + b, 0) + A.h.reduce((a, b) => a + b, 0);
    A.vb = {};
    return A;
  }
  function poseAt(A, time) {
    let tt = ((time % A.total) + A.total) % A.total; const n = A.k.length;
    for (let i = 0; i < n; i++) {
      if (tt < A.h[i]) return A.k[i]; tt -= A.h[i];
      if (tt < A.d[i]) { const x = tt / A.d[i]; return lerp(A.k[i], A.k[(i + 1) % n], A.ease === 'linear' ? x : ease(x)); }
      tt -= A.d[i];
    }
    return A.k[0];
  }
  function prims3(A, p) {
    const B = A.custom ? A.custom(p) : lift(p); const prims = [];
    bodyPrims(B, prims); for (const part of A.parts) partPrims(part, B, prims);
    return { B, prims };
  }
  function withBody(bs, fn) { if (!bs) return fn(); const sv = [ST.fat, ST.mus]; ST.fat = bs.fat; ST.mus = bs.mus; try { return fn(); } finally { ST.fat = sv[0]; ST.mus = sv[1]; } }
  function viewBox(A, view) {
    if (A.vb[view]) return A.vb[view];
    const C = cam(view); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const ptb = (x, y, r = 0) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
    const n = A.k.length;
    for (let i = 0; i < n; i++) for (const k of [0, .5]) {
      const p = k ? lerp(A.k[i], A.k[(i + 1) % n], .5) : A.k[i];
      const { B, prims } = prims3(A, p);
      for (const q0 of project(prims, C, B)) for (const q of (q0.t === 'grp' ? q0.items : [q0])) {
        if (q.t === 'cap') { ptb(q.a[0], q.a[1], q.ra); ptb(q.b[0], q.b[1], q.rb); }
        else if (q.t === 'circ') ptb(q.c[0], q.c[1], q.r);
        else if (q.t === 'ell') { ptb(q.c[0] - q.rx, q.c[1] - q.ry); ptb(q.c[0] + q.rx, q.c[1] + q.ry); }
        else if (q.t === 'head') ptb(q.c[0], q.c[1], L.head + 6);
        else for (const v of q.p) ptb(v[0], v[1]);
      }
      if (A.ground) { const m = proj(B.Am, C); ptb(m[0] - 30, G + 2); ptb(m[0] + 30, G + 6); }
    }
    x0 -= 6; x1 += 6; y0 -= 5; y1 += 5; let w = x1 - x0, h = y1 - y0;
    const minR = A.portrait ? .7 : 1.2, maxR = A.portrait ? .8 : 1.8;
    if (w / h < minR) { const nw = h * minR; x0 -= (nw - w) / 2; w = nw; } else if (w / h > maxR) { const nh = w / maxR; y0 -= (nh - h) / 2; h = nh; }
    return (A.vb[view] = `${f1(x0)} ${f1(y0)} ${f1(w)} ${f1(h)}`);
  }
  function frame(A, time, view, bs) { if (bs) return withBody(bs, () => frame(A, time, view)); 
    const p = poseAt(A, time); const C = cam(view); const { B, prims } = prims3(A, p);
    let s = '';
    if (A.ground) { const m = proj([B.Am[0], G + 1, B.Am[2]], C); s += `<ellipse cx="${f1(m[0])}" cy="${f1(m[1])}" rx="34" ry="${f1(34 * K + 1.5)}" class="floor"/>`; }
    return s + draw(project(prims, C, B));
  }

  /* ---------- Escenarios reutilizables ---------- */
  const bench = (x, y, w) => [{ k: 'box', a: [x, y, -12], b: [x + w, y + 6, 12], c: 'm-pad' }, { k: 'box', a: [x + 5, y + 6, -4], b: [x + 10, G, 4] }, { k: 'box', a: [x + w - 10, y + 6, -4], b: [x + w - 5, G, 4] }];
  const incline = (x1, y1, x2, y2, seat) => [{ k: 'slab', a: [x1, y1 - 3], b: [x2, y2], w: 12, th: 3.4, c: 'm-pad' }, { k: 'box', a: [x1, y1 - 2, -12], b: [x1 + seat, y1 + 4, 12], c: 'm-pad' }, { k: 'box', a: [x1 + 2, y1 + 4, -4], b: [x1 + 7, G, 4] }, { k: 'box', a: [x1 + seat - 6, y1 + 4, -4], b: [x1 + seat - 1, G, 4] }];
  const pbar = (x, y) => [{ k: 'seg', a: [x, y, -48], b: [x, y, 48], r: 1.8, c: 'm-metal' }, { k: 'seg', a: [x, y - 8, -48], b: [x, y + 26, -48], r: 2.6 }, { k: 'seg', a: [x, y - 8, 48], b: [x, y + 26, 48], r: 2.6 }];
  const rackbar = (x, y) => [{ k: 'seg', a: [x, y, -42], b: [x, y, 42], r: 1.8, c: 'm-metal' }, { k: 'seg', a: [x, y - 30, -44], b: [x, G, -44], r: 2.6 }, { k: 'seg', a: [x, y - 30, 44], b: [x, G, 44], r: 2.6 }];
  const seat = (hx, opt = {}) => {
    const top = opt.top ?? 69, back = opt.back !== false;
    const s = [{ k: 'box', a: [hx - 20, top, -14], b: [hx + 16, top + 6, 14], c: 'm-pad' }, { k: 'box', a: [hx - 8, top + 6, -4], b: [hx + 2, G, 4] }, { k: 'box', a: [hx - 24, G - 3, -18], b: [hx + 30, G, 18] }];
    if (back) s.push({ k: 'box', a: [hx - 21, opt.backTop ?? 18, -13], b: [hx - 14, top, 13], c: 'm-pad' });
    return s;
  };
  const column = (x, y0, z = 0, w = 6) => ({ k: 'box', a: [x - w / 2, y0, z - w / 2], b: [x + w / 2, G, z + w / 2] });

  /* ---------- Poses de ejercicios ---------- */
  const STAND = { h: [99, 32], t: 0, f1: [100, 97], b1: 'r' };
  const BENCH_BASE = { h: [93, 71], t: -90, f1: [124, 97], b1: 'u', e1: 'd', fw: 16 };
  const SEATED = { h: [80, 65], t: -3, l1: [90, 0], fw: 11 };
  const dbBoth = [{ k: 'db', at: ['W1', 'W2'] }];
  const grips = [{ k: 'seg', a: { j: 'W1', d: [0, -5, 0] }, b: { j: 'W1', d: [0, 5, 0] }, r: 1.6, c: 'm-metal' }, { k: 'seg', a: { j: 'W2', d: [0, -5, 0] }, b: { j: 'W2', d: [0, 5, 0] }, r: 1.6, c: 'm-metal' }];
  const AD = {
    squat: { base: { f1: [100, 97], b1: 'r', w1: { r: 'S', d: [-6, 7] }, e1: 'd', fw: 14, gw: 25 }, k: [{ h: [98, 33], t: 6 }, { h: [77, 68], t: 40 }], d: [1.6, 1.3], parts: [{ k: 'bar', at: 'S', off: [-4, -5] }] },
    smith: { base: { f1: [102, 97], b1: 'r', w1: { r: 'S', d: [-4, 7] }, e1: 'd', fw: 14, gw: 25 }, k: [{ h: [98, 33], t: 4 }, { h: [80, 67], t: 32 }], d: [1.6, 1.3], parts: [{ k: 'bar', at: 'S', off: [-3, -5], r: 0, len: 52 }, { k: 'seg', a: [94, -30, -52], b: [94, G, -52], r: 2.4 }, { k: 'seg', a: [94, -30, 52], b: [94, G, 52], r: 2.4 }, { k: 'seg', a: [94, -30, -52], b: [94, -30, 52], r: 2.4 }] },
    goblet: { base: { f1: [100, 97], b1: 'r', w1: { r: 'S', d: [10, 13] }, e1: 'd', fw: 13, gw: 5 }, k: [{ h: [98, 33], t: 3 }, { h: [80, 70], t: 22 }], d: [1.6, 1.3], parts: [{ k: 'kb', at: 'Wm', off: [2, -1, 0], dy: 2 }] },
    deadlift: { base: { f1: [100, 97], b1: 'r', a1: [0, 0], fw: 9, gw: 19 }, k: [{ h: [99, 32], t: 0 }, { h: [82, 60], t: 62 }], d: [1.5, 1.3], parts: [{ k: 'bar' }] },
    rdl: { base: { f1: [100, 97], b1: 'r', a1: [0, 0], fw: 9, gw: 19 }, k: [{ h: [99, 32], t: 0 }, { h: [88, 40], t: 78 }], d: [1.8, 1.3], parts: [{ k: 'bar' }] },
    swing: { base: { f1: [100, 97], b1: 'r', fw: 15, gw: 4 }, k: [{ h: [84, 52], t: 55, a1: [-25, -25] }, { h: [99, 32], t: -3, a1: [88, 88] }], d: [.6, .7], h: [.05, .15], parts: [{ k: 'kb', at: 'Wm' }] },
    hipthrust: { base: { f1: [114, 97], b1: 'u', w1: { r: 'H', d: [3, -9] }, e1: 'u', fw: 13, gw: 24 }, k: [{ h: [82, 92], t: -52 }, { h: [90, 68], t: -92 }], d: [1.2, 1.5], h: [.2, .6], parts: [...bench(10, 72, 46), { k: 'bar', at: 'H', off: [2, -12] }] },
    bulgarian: { base: { f1: [112, 97], b1: 'r', f2: [60, 72], b2: 'd', toe2: [50, 74], a1: [0, 0], fw: 8 }, k: [{ h: [86, 40], t: 6 }, { h: [84, 66], t: 14 }], d: [1.6, 1.3], parts: [...bench(36, 76, 36), ...dbBoth] },
    calf: { base: { a1: [0, 0], b1: 'r', fw: 9 }, k: [{ h: [100, 32], t: 0, f1: [100, 97], toe1: [109, 98] }, { h: [100, 24], t: 0, f1: [100, 89], toe1: [107, 98] }], d: [.9, 1.2], h: [.3, .6], parts: dbBoth },
    wheel: { base: { gw: 8, fw: 7 }, k: [{ h: [75, 66], t: 50, l1: [-5, -90], a1: [0, 0], toe1: { r: 'A1', d: [-5, 4] } }, { h: [100, 80], t: 80, l1: [-62, -90], a1: [68, 68], toe1: { r: 'A1', d: [-5, 4] } }], d: [2, 1.6], parts: [{ k: 'wheel', at: 'Wm', off: [0, 2, 0] }] },
    bench: { base: Object.assign({ gw: 27 }, BENCH_BASE), k: [{ w1: { r: 'S', d: [4, -45] } }, { w1: { r: 'S', d: [10, -10] } }], d: [1.7, 1.1], parts: [...bench(38, 76, 84), { k: 'bar' }] },
    bench_db: { base: Object.assign({ gw: 21 }, BENCH_BASE), k: [{ w1: { r: 'S', d: [4, -45] } }, { w1: { r: 'S', d: [12, -8] } }], d: [1.7, 1.1], parts: [...bench(38, 76, 84), ...dbBoth] },
    incline_db: { base: { h: [96, 72], t: -58, f1: [132, 97], b1: 'u', e1: 'd', gw: 21, fw: 15 }, k: [{ w1: { r: 'S', d: [8, -45] } }, { w1: { r: 'S', d: [13, -9] } }], d: [1.7, 1.1], parts: [...incline(98, 79, 58, 52, 34), ...dbBoth] },
    incline_bb: { base: { h: [96, 72], t: -58, f1: [132, 97], b1: 'u', e1: 'd', gw: 26, fw: 15 }, k: [{ w1: { r: 'S', d: [8, -45] } }, { w1: { r: 'S', d: [13, -9] } }], d: [1.7, 1.1], parts: [...incline(98, 79, 58, 52, 34), { k: 'bar' }] },
    row_bb: { base: { h: [88, 40], t: 68, f1: [100, 97], b1: 'r', e1: 'u', gw: 19, fw: 10 }, k: [{ w1: { r: 'S', d: [0, 45] } }, { w1: { r: 'S', d: [-21, 18] } }], d: [1, 1.5], h: [.2, .5], parts: [{ k: 'bar' }] },
    row_db: { base: { h: [85, 36], t: 86, f1: [76, 97], b1: 'r', l2: [-3, -90], w2: [124, 74], e2: 'r', e1: 'u', fw: 10 }, k: [{ w1: { r: 'S', d: [1, 40] } }, { w1: { r: 'S', d: [-22, 14] } }], d: [1, 1.5], h: [.2, .5], parts: [...bench(44, 74, 96), { k: 'db', at: 'W1' }] },
    invrow: { base: { w1: [120, 45], e1: 'd', f1: [15, 95], b1: 'u', toe1: [18, 86], gw: 24, fw: 8 }, k: [{ line: { a: [15, 95], s: [118.8, 88] } }, { line: { a: [15, 95], s: [112, 58] } }], d: [1, 1.5], h: [.2, .5], parts: rackbar(120, 45) },
    pullup: { ground: false, base: { w1: [100, 0], e1: 'r', l1: [12, -45], t: -5, gw: 29, fw: 7 }, k: [{ h: [101, 86] }, { h: [99, 52] }], d: [1.3, 1.6], h: [.3, .4], parts: pbar(100, 0) },
    chinup: { ground: false, base: { w1: [100, 0], e1: 'r', l1: [12, -45], t: -5, gw: 15, fw: 7 }, k: [{ h: [101, 86] }, { h: [99, 52] }], d: [1.3, 1.6], h: [.3, .4], parts: pbar(100, 0) },
    negative: { ground: false, base: { w1: [100, 0], e1: 'r', l1: [12, -45], t: -5, gw: 26, fw: 7 }, k: [{ h: [101, 86] }, { h: [99, 52] }], d: [.7, 5], h: [.4, .3], parts: pbar(100, 0) },
    legraise: { ground: false, base: { h: [101, 86], t: -5, w1: [100, 0], e1: 'r', gw: 27, fw: 8 }, k: [{ l1: [2, 0] }, { l1: [100, 5] }], d: [1.3, 1.6], parts: pbar(100, 0) },
    pushup: { base: { w1: [124, 97], e1: 'u', f1: [26, 91], toe1: [29, 100], gw: 25, fw: 7 }, k: [{ line: { a: [26, 91], s: [122, 51] } }, { line: { a: [26, 91], s: [129, 79] } }], d: [1.5, 1.1] },
    pushup_dec: { base: { w1: [125, 96], e1: 'u', f1: [20, 67], toe1: [24, 72], gw: 25, fw: 7 }, k: [{ line: { a: [20, 67], s: [122.6, 50] } }, { line: { a: [20, 67], s: [123.2, 80] } }], d: [1.5, 1.1], parts: bench(0, 72, 36) },
    plank: { base: { w1: [150, 96], e1: 'd', f1: [26, 91], toe1: [29, 100], gw: 13, fw: 7 }, k: [{ line: { a: [26, 91], s: [127.9, 72] } }, { line: { a: [26, 91], s: [127.4, 70] } }], d: [1.6, 1.6] },
    sideplank: { custom: sidePlank, k: [{ dip: 0 }, { dip: 5 }], d: [1.4, 1.4] },
    climber: { base: { h: [89, 66], t: 66, w1: [124, 97], e1: 'u', b1: 'd', b2: 'd', toe1: [31, 100], toe2: [31, 100], gw: 22, fw: 8 }, k: [{ f1: [92, 86], f2: [28, 93] }, { f1: [28, 93], f2: [92, 86] }], d: [.9, .9], h: [.2, .2] },
    shouldertap: { base: { h: [89, 66], t: 66, f1: [28, 93], e1: 'u', e2: 'u', toe1: [31, 100], gw: 20, fw: 13 }, k: [{ w1: [124, 97], w2: [124, 97] }, { w1: [117, 58], w2: [124, 97], gw: 2 }, { w1: [124, 97], w2: [124, 97] }, { w1: [124, 97], w2: [117, 58], gw: 2 }], d: [.5, .5, .5, .5], h: [.2, .2, .2, .2] },
    burpee: {
      base: { b1: 'r', gw: 18, fw: 9 }, k: [
        { h: [99, 32], t: 0, f1: [100, 97], f2: [100, 97], w1: [101, 39], w2: [101, 39], toe1: [109, 98], toe2: [109, 98] },
        { h: [80, 66], t: 55, f1: [100, 97], f2: [100, 97], w1: [122, 97], w2: [122, 97], toe1: [109, 98], toe2: [109, 98] },
        { h: [89.2, 66.2], t: 66.4, f1: [28, 93], f2: [28, 93], w1: [124, 97], w2: [124, 97], toe1: [31, 100], toe2: [31, 100] },
        { h: [93.5, 84.8], t: 82.8, f1: [28, 93], f2: [28, 93], w1: [124, 97], w2: [124, 97], toe1: [31, 100], toe2: [31, 100] },
        { h: [89.2, 66.2], t: 66.4, f1: [28, 93], f2: [28, 93], w1: [124, 97], w2: [124, 97], toe1: [31, 100], toe2: [31, 100] },
        { h: [80, 66], t: 55, f1: [100, 97], f2: [100, 97], w1: [122, 97], w2: [122, 97], toe1: [109, 98], toe2: [109, 98] }],
      d: [.7, .7, .7, .7, .7, .7], h: [.3, .1, .1, .1, .1, .1]
    },
    lunge: { base: { a1: [0, 0], b1: 'r', b2: 'd', fw: 8 }, k: [{ h: [99, 32], t: 0, f1: [100, 97], f2: [100, 97], toe2: [109, 98] }, { h: [96, 62], t: 4, f1: [126, 97], f2: [72, 93], toe2: [80, 100] }], d: [1.3, 1.3], parts: dbBoth },
    stepup: { base: { a1: [0, 0], b1: 'r', b2: 'r', fw: 8 }, k: [{ h: [88, 40], t: 10, f1: [124, 69], f2: [88, 97], toe1: [133, 70], toe2: [97, 98] }, { h: [122, 6], t: 0, f1: [124, 69], f2: [114, 62], toe1: [133, 70], toe2: [122, 64] }], d: [1.3, 1.4], h: [.3, .4], parts: [...bench(106, 70, 46), ...dbBoth] },
    sldl: { base: { f1: [100, 97], b1: 'r', a1: [0, 0], fw: 6 }, k: [{ h: [99, 32], t: 0, l2: [-8, -10] }, { h: [94, 38], t: 82, l2: [-82, -80] }], d: [1.7, 1.4], parts: [{ k: 'db', at: 'W2' }] },
    bridge: { base: { f1: [116, 97], b1: 'u', a1: [92, 92], fw: 9 }, k: [{ h: [88, 92], t: -90, l2: [125, 125] }, { h: [90, 72], t: -118, l2: [105, 105] }], d: [1.1, 1.5], h: [.2, .6], parts: [{ k: 'db', at: 'H', }] },
    deadbug: { base: { h: [88, 93], t: -90 }, k: [{ l1: [180, 90], l2: [180, 90], a1: [180, 180], a2: [180, 180] }, { l1: [95, 95], l2: [180, 90], a1: [180, 180], a2: [-95, -95] }], d: [1.6, 1.4], h: [.3, .5] },
    ohp: { base: Object.assign({ e1: 'd', gw: 21, fw: 9 }, STAND), k: [{ w1: { r: 'S', d: [6, -3] } }, { w1: { r: 'S', d: [2, -45] } }], d: [1.2, 1.6], parts: dbBoth },
    curl_bb: { base: Object.assign({ gw: 17, fw: 9 }, STAND), k: [{ a1: [4, 6] }, { a1: [6, 150] }], d: [1.1, 1.6], parts: [{ k: 'bar', len: 34, r: 8 }] },
    hammer: { base: Object.assign({ gw: 19, fw: 9 }, STAND), k: [{ a1: [4, 6] }, { a1: [6, 150] }], d: [1.1, 1.6], parts: dbBoth },
    skull: { base: Object.assign({ gw: 11 }, BENCH_BASE), k: [{ a1: [-172, -172] }, { a1: [-172, -30] }], d: [1.7, 1.2], parts: [...bench(38, 76, 84), { k: 'bar', len: 30, r: 8 }] },
    overhead_ext: { base: Object.assign({ gw: 4, fw: 9 }, STAND), k: [{ a1: [-175, -175] }, { a1: [-175, -20] }], d: [1.7, 1.2], parts: [{ k: 'kb', at: 'Wm', dy: -6 }] },
    lateral: { base: Object.assign({ fw: 9, t: 6 }, STAND), k: [{ a1: [0, 6], ab: 8 }, { a1: [0, 6], ab: 84 }], d: [1.2, 1.6], h: [.3, .4], parts: dbBoth },
    revfly: { base: { h: [90, 40], t: 72, f1: [100, 97], b1: 'r', fw: 9 }, k: [{ a1: [0, 6], ab: 6 }, { a1: [0, 6], ab: 80 }], d: [1.2, 1.6], h: [.3, .4], parts: dbBoth },
    bike: {
      ease: 'linear', base: { h: [78, 44], t: 28, w1: [126, 40], e1: 'd', b1: 'r', b2: 'r', fw: 8, gw: 18 },
      k: Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return { f1: [104 + 14 * Math.cos(a), 84 + 14 * Math.sin(a) - 3], f2: [104 - 14 * Math.cos(a), 84 - 14 * Math.sin(a) - 3] }; }),
      d: Array(12).fill(.12), h: Array(12).fill(0),
      parts: [{ k: 'seg', a: [78, 50], b: [96, 86], r: 2.6 }, { k: 'seg', a: [96, 86], b: [126, 40], r: 2.6 }, { k: 'seg', a: [126, 40], b: [126, 98], r: 2.6 }, { k: 'seg', a: [68, 49, 0], b: [86, 49, 0], r: 3.2, c: 'm-pad' }, { k: 'seg', a: [126, 40, -12], b: [126, 40, 12], r: 2, c: 'm-metal' }, { k: 'seg', a: [80, 99, -14], b: [140, 99, -14], r: 2.5 }, { k: 'seg', a: [80, 99, 14], b: [140, 99, 14], r: 2.5 }, { k: 'disc', c: [128, 78, 0], r: 16, cl: 'm-frame', w: 5 }, { k: 'disc', c: [104, 81, 0], r: 6, cl: 'm-metal', w: 3 }]
    },
    stand: { portrait: true, base: Object.assign({ fw: 11 }, STAND), k: [{ h: [99, 32], t: 0, a1: [3, 4], ab: 13, hd: -1 }, { h: [99, 33], t: 1, a1: [4, 6], ab: 15, hd: 1 }], d: [1.6, 1.6], h: [.2, .2] },
    idle: { base: Object.assign({ fw: 13, gw: 18 }, STAND), k: [{ h: [99, 32], t: 1, a1: [14, 120], a2: [10, 110], hd: -2 }, { h: [99, 33.6], t: 3, a1: [16, 126], a2: [12, 116], hd: 1 }], d: [1.5, 1.5], h: [.2, .2] },
    /* ----- Máquinas de gimnasio ----- */
    leg_ext: { base: Object.assign({ a1: [8, 8], gw: 21 }, SEATED), k: [{ l1: [90, 2] }, { l1: [90, 84] }], d: [1.2, 1.7], h: [.3, .5], parts: [...seat(80), { k: 'seg', a: { j: 'A1', d: [3, -2], z: -14 }, b: { j: 'A1', d: [3, -2], z: 14 }, r: 4.2, c: 'm-pad' }, { k: 'seg', a: [114, 65, 19], b: { j: 'A1', d: [3, -2], z: 19 }, r: 2.2 }, { k: 'disc', c: [114, 65, 19], r: 5, cl: 'm-frame', w: 3 }] },
    leg_curl: { base: Object.assign({ a1: [8, 8], gw: 21 }, SEATED), k: [{ l1: [90, 82] }, { l1: [90, -12] }], d: [1.2, 1.7], h: [.3, .5], parts: [...seat(80), { k: 'seg', a: { j: 'A1', d: [0, 5], z: -14 }, b: { j: 'A1', d: [0, 5], z: 14 }, r: 4.2, c: 'm-pad' }, { k: 'seg', a: [106, 54, -14], b: [106, 54, 14], r: 4, c: 'm-pad' }, { k: 'seg', a: [114, 65, 19], b: { j: 'A1', d: [0, 5], z: 19 }, r: 2.2 }] },
    leg_press: {
      base: { h: [78, 74], t: -62, b1: 'u', w1: { r: 'H', d: [8, 3] }, e1: 'd', fw: 13, gw: 24, toe1: { r: 'A1', d: [-7, -7] } }, k: [{ f1: [127, 31] }, { f1: [106, 54] }], d: [1.4, 1.6], h: [.3, .4],
      parts: [{ k: 'slab', a: [74, 85], b: [38, 64], w: 14, th: 3.5, c: 'm-pad' }, { k: 'box', a: [62, 82, -16], b: [92, 90, 16], c: 'm-pad' }, { k: 'box', a: [40, 90, -20], b: [160, 100, 20] }, { k: 'seg', a: [96, 86, -24], b: [156, 26, -24], r: 2.6 }, { k: 'seg', a: [96, 86, 24], b: [156, 26, 24], r: 2.6 }, { k: 'slab', a: { j: 'Am', d: [-13, -13], z: 0 }, b: { j: 'Am', d: [12, 12], z: 0 }, w: 22, th: 2.5, c: 'm-frame' }]
    },
    chest_press: { base: Object.assign({ e1: 'd', gw: 22 }, SEATED), k: [{ w1: { r: 'S', d: [9, 11] } }, { w1: { r: 'S', d: [44, 10] } }], d: [1.2, 1.6], parts: [...seat(80), ...grips, { k: 'seg', a: { j: 'W1', d: [0, 0, 6] }, b: [70, 10, 30], r: 2 }, { k: 'seg', a: { j: 'W2', d: [0, 0, -6] }, b: [70, 10, -30], r: 2 }] },
    pec_deck: { base: Object.assign({ a1: [90, 180], gw: 15 }, SEATED), k: [{ ay: 78 }, { ay: 14 }], d: [1.4, 1.6], h: [.3, .5], parts: [...seat(80), { k: 'seg', a: { j: 'E1', d: [0, 2, 0] }, b: { j: 'W1', d: [0, -2, 0] }, r: 3.2, c: 'm-pad' }, { k: 'seg', a: { j: 'E2', d: [0, 2, 0] }, b: { j: 'W2', d: [0, -2, 0] }, r: 3.2, c: 'm-pad' }, { k: 'seg', a: [62, -4, 0], b: [62, 20, 0], r: 3 }] },
    shoulder_press: { base: Object.assign({ e1: 'd', gw: 22, t: -4 }, SEATED), k: [{ w1: { r: 'S', d: [6, -4] } }, { w1: { r: 'S', d: [3, -45] } }], d: [1.2, 1.6], parts: [...seat(80, { backTop: 8 }), ...grips] },
    lat_pulldown: {
      base: Object.assign({ e1: 'd', gw: 31, t: -9 }, SEATED), k: [{ w1: { r: 'S', d: [6, -44] } }, { w1: { r: 'S', d: [9, -3] } }], d: [1.4, 1.7], h: [.3, .4],
      parts: [...seat(80, { back: false }), { k: 'bar', len: 36, r: 0 }, { k: 'cable', a: { j: 'Wm' }, b: [88, -74, 0] }, { k: 'disc', c: [88, -74, 0], r: 4, cl: 'm-frame', w: 3 }, { k: 'seg', a: [88, -78, 0], b: [48, -78, 0], r: 2.6 }, column(48, -80), { k: 'seg', a: [110, 56, -14], b: [110, 56, 14], r: 4.4, c: 'm-pad' }]
    },
    cable_row: {
      base: { h: [70, 86], f1: [126, 83], b1: 'u', toe1: { r: 'A1', d: [2, -9] }, fw: 9, gw: 9 },
      k: [{ t: 14, w1: { r: 'S', d: [45, 6] }, e1: 'd' }, { t: -6, w1: { r: 'S', d: [8, 21] }, e1: 'l' }], d: [1.2, 1.6], h: [.3, .5],
      parts: [{ k: 'box', a: [50, 90, -13], b: [92, 96, 13], c: 'm-pad' }, { k: 'box', a: [52, 96, -6], b: [90, G, 6] }, { k: 'slab', a: [132, 70], b: [132, 96], w: 14, th: 2.5, c: 'm-frame' }, { k: 'seg', a: { j: 'Wm', d: [0, 0, -7] }, b: { j: 'Wm', d: [0, 0, 7] }, r: 1.8, c: 'm-metal' }, { k: 'cable', a: { j: 'Wm' }, b: [150, 82, 0] }, column(152, 20, 0, 8)]
    },
    triceps_cable: { base: Object.assign({ gw: 7, fw: 10, t: 7 }, STAND), k: [{ a1: [-8, 100] }, { a1: [-8, 3] }], d: [1.1, 1.5], h: [.3, .4], parts: [{ k: 'seg', a: { j: 'Wm', d: [0, 0, -6] }, b: { j: 'Wm', d: [0, 0, 6] }, r: 1.8, c: 'm-metal' }, { k: 'cable', a: { j: 'Wm' }, b: [122, -48, 0] }, { k: 'disc', c: [122, -48, 0], r: 4, cl: 'm-frame', w: 3 }, column(132, -54, 0, 8)] },
    cable_curl: { base: Object.assign({ gw: 16, fw: 10 }, STAND), k: [{ a1: [4, 8] }, { a1: [6, 150] }], d: [1.1, 1.6], parts: [{ k: 'seg', a: { j: 'Wm', d: [0, 0, -16] }, b: { j: 'Wm', d: [0, 0, 16] }, r: 1.8, c: 'm-metal' }, { k: 'cable', a: { j: 'Wm' }, b: [128, 94, 0] }, { k: 'disc', c: [128, 94, 0], r: 4, cl: 'm-frame', w: 3 }, column(138, -30, 0, 8)] },
    face_pull: { base: Object.assign({ t: -5, fw: 10, gw: 9 }, STAND), k: [{ w1: { r: 'S', d: [44, -8] }, e1: 'd', ay: 0 }, { w1: { r: 'S', d: [10, -12] }, e1: 'u', ay: 42 }], d: [1.2, 1.5], h: [.3, .5], parts: [{ k: 'cable', a: { j: 'Wm' }, b: [150, -12, 0] }, { k: 'disc', c: [150, -12, 0], r: 4, cl: 'm-frame', w: 3 }, column(158, -40, 0, 8)] },
    cable_fly: { base: Object.assign({ t: 14, fw: 13, a1: [72, 64] }, STAND), k: [{ ay: 76 }, { ay: 6 }], d: [1.4, 1.6], h: [.3, .5], parts: [{ k: 'cable', a: { j: 'W1' }, b: [96, -46, 62] }, { k: 'cable', a: { j: 'W2' }, b: [96, -46, -62] }, column(96, -52, 64, 8), column(96, -52, -64, 8)] },
    seated_calf: { base: Object.assign({ a1: [30, 40], gw: 15, b1: 'u' }, { h: [78, 62], t: -2, fw: 10 }), k: [{ f1: [114, 95], toe1: [123, 90] }, { f1: [114, 86], toe1: [123, 90] }], d: [.9, 1.2], h: [.3, .6], parts: [...seat(78, { top: 66, back: false }), { k: 'box', a: [116, 90, -15], b: [130, G, 15] }, { k: 'seg', a: { j: 'Km', d: [-4, -7], z: -15 }, b: { j: 'Km', d: [-4, -7], z: 15 }, r: 4, c: 'm-pad' }] },
    abductor: { base: Object.assign({ a1: [8, 8], gw: 21, t: -12 }, SEATED), k: [{ ly: 4 }, { ly: 38 }], d: [1.2, 1.6], h: [.3, .5], parts: [...seat(80), { k: 'seg', a: { j: 'K1', d: [-6, -2, 6] }, b: { j: 'K1', d: [6, -2, 6] }, r: 4, c: 'm-pad' }, { k: 'seg', a: { j: 'K2', d: [-6, -2, -6] }, b: { j: 'K2', d: [6, -2, -6] }, r: 4, c: 'm-pad' }] },
    adductor: { base: Object.assign({ a1: [8, 8], gw: 21, t: -12 }, SEATED), k: [{ ly: 40 }, { ly: 4 }], d: [1.2, 1.6], h: [.3, .5], parts: [...seat(80), { k: 'seg', a: { j: 'K1', d: [-6, -2, -6] }, b: { j: 'K1', d: [6, -2, -6] }, r: 4, c: 'm-pad' }, { k: 'seg', a: { j: 'K2', d: [-6, -2, 6] }, b: { j: 'K2', d: [6, -2, 6] }, r: 4, c: 'm-pad' }] },
    treadmill: {
      ease: 'linear', base: { t: 3, b1: 'r', b2: 'r', fw: 7 },
      k: [
        { h: [100, 34], f1: [117, 97], f2: [84, 94], toe2: [91, 99], a1: [-24, -12], a2: [24, 50] },
        { h: [100, 31], f1: [100, 97], f2: [101, 86], toe2: [111, 89], a1: [0, 30], a2: [0, 30] },
        { h: [100, 34], f1: [84, 94], f2: [117, 97], toe1: [91, 99], a1: [24, 50], a2: [-24, -12] },
        { h: [100, 31], f1: [101, 86], f2: [100, 97], toe1: [111, 89], a1: [0, 30], a2: [0, 30] }],
      d: [.42, .42, .42, .42], h: [0, 0, 0, 0],
      parts: [{ k: 'box', a: [58, 97, -18], b: [152, 101, 18] }, { k: 'seg', a: [146, 97, -16], b: [146, 34, -16], r: 2.4 }, { k: 'seg', a: [146, 97, 16], b: [146, 34, 16], r: 2.4 }, { k: 'box', a: [140, 26, -16], b: [152, 36, 16], c: 'm-pad' }, { k: 'seg', a: [126, 44, -16], b: [146, 44, -16], r: 1.8, c: 'm-metal' }, { k: 'seg', a: [126, 44, 16], b: [146, 44, 16], r: 1.8, c: 'm-metal' }]
    },
  };
  // pose "de pie" que faltaba en treadmill frames (toe por defecto)
  const CACHE = {};
  const get = id => { if (!AD[id]) return null; if (!CACHE[id]) CACHE[id] = build(AD[id]); return CACHE[id]; };

  /* ---------- Montaje en la página ---------- */
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = new Map();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { const a = live.get(e.target); if (a) a.vis = e.isIntersecting; })) : null;
  function mount(root = document) {
    root.querySelectorAll('svg[data-anim]').forEach(el => {
      const view = el.dataset.view || 'q';
      if (el.dataset.m === view) return;
      const A = get(el.dataset.anim); if (!A) return;
      el.dataset.m = view;
      const bs = el.dataset.fat != null ? { fat: +el.dataset.fat, mus: +el.dataset.mus } : null;
      el.setAttribute('viewBox', withBody(bs ? { fat: Math.max(bs.fat, .6), mus: Math.max(bs.mus, .6) } : { fat: Math.max(ST.fat, .6), mus: Math.max(ST.mus, .6) }, () => viewBox(A, view))); el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      let rec = live.get(el); if (!rec) { rec = { A, vis: true, off: Math.random() * 2 }; live.set(el, rec); if (io) io.observe(el); }
      rec.A = A; rec.view = view; rec.bs = bs;
      el.innerHTML = frame(A, RM ? A.h[0] + A.d[0] : rec.off, view, bs);
    });
  }
  let last = 0, running = false;
  function loop(ts) {
    if (ts - last > 40) {
      last = ts;
      for (const [el, a] of live) {
        if (!el.isConnected) { live.delete(el); if (io) io.unobserve(el); continue; }
        if (a.vis && !RM) el.innerHTML = frame(a.A, ts / 1000 + a.off, a.view, a.bs);
      }
    }
    requestAnimationFrame(loop);
  }
  function start() { if (!running) { running = true; requestAnimationFrame(loop); } }
  const svg = (id, view = 'q', cls = '', bs = null) => `<svg data-anim="${id}" data-view="${view}" ${bs ? `data-fat="${bs.fat.toFixed(2)}" data-mus="${bs.mus.toFixed(2)}"` : ''} class="fig ${cls}" role="img" aria-label="Animación del ejercicio"></svg>`;
  function setView(el, view) { el.dataset.view = view; mount(el.parentNode || document); }
  return { setStyle, ST, mount, start, svg, setView, has: id => !!AD[id], ids: () => Object.keys(AD), get, frame, viewBox, VIEWS };
})();
