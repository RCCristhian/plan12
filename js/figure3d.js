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
  const ST = { hair: 'spiky', female: false, beard: false, sw: 15.5, k: 1, fat: .3, mus: .3, render: 'pic' };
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
      // Apertura del codo: gira el codo alrededor del eje hombro-muñeca hacia fuera (remos, jalones, presses)
      const fl = rad(p['fl' + i] ?? p.fl ?? 0);
      if (fl) { const W = B['W' + i], E = B['E' + i], ax = [W[0] - sh[0], W[1] - sh[1], W[2] - sh[2]], n = Math.hypot(...ax) || 1, u = ax.map(v => v / n);
        const rot = ang => { const v = [E[0] - sh[0], E[1] - sh[1], E[2] - sh[2]], c = Math.cos(ang), sn = Math.sin(ang), d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
          const cx = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          return [0, 1, 2].map(k => sh[k] + v[k] * c + cx[k] * sn + u[k] * d * (1 - c)); };
        const a1 = rot(fl), a2 = rot(-fl); B['E' + i] = s * a1[2] >= s * a2[2] ? a1 : a2; }
    }
    const ft = rad(J.t + (p.hd || 0)); B.f = [Math.cos(ft), Math.sin(ft), 0];
    // Giro del tronco alrededor de la columna (giros rusos): hombros, brazos y cara
    if (p.tw) { const ax = [B.S[0] - B.H[0], B.S[1] - B.H[1], 0], n = Math.hypot(...ax) || 1, u = ax.map(v => v / n), ang = rad(p.tw);
      const rot = P => { const v = [P[0] - B.H[0], P[1] - B.H[1], P[2] - B.H[2]], c = Math.cos(ang), sn = Math.sin(ang), d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
        const cx = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return [0, 1, 2].map(k => B.H[k] + v[k] * c + cx[k] * sn + u[k] * d * (1 - c)); };
      for (const k of ['R1', 'R2', 'E1', 'E2', 'W1', 'W2']) B[k] = rot(B[k]); const f2 = rot([B.H[0] + B.f[0], B.H[1] + B.f[1], B.H[2] + B.f[2]]); B.f = [f2[0] - B.H[0], f2[1] - B.H[1], f2[2] - B.H[2]]; }
    // Encogimiento de hombros: los hombros (y con ellos los brazos) suben
    if (p.sg) for (const k of ['R1', 'R2', 'E1', 'E2', 'W1', 'W2']) B[k] = [B[k][0], B[k][1] - p.sg, B[k][2]];
    B.ra = p.ra;
    return finish(B);
  }
  function finish(B) {
    B.Wm = mix(B.W1, B.W2, .5); B.Am = mix(B.A1, B.A2, .5); B.Km = mix(B.K1, B.K2, .5);
    return B;
  }
  /* Remo al mentón: la barra sube recta pegada al cuerpo y los codos salen hacia fuera y arriba, por encima de las manos */
  function uprightRow(p) {
    const B = lift(p), u = p.u || 0;
    for (const i of [1, 2]) {
      const s = i === 1 ? 1 : -1, S = B['R' + i];
      /* brazo: de colgar recto a codo afuera y algo por encima del hombro (largo constante) */
      const d = [mix([.15, .99, 0], [.45, -.48, 0], u)[0], mix([.15, .99, 0], [.45, -.48, 0], u)[1], s * (-.06 + .87 * u)], n = Math.hypot(...d);
      B['E' + i] = [0, 1, 2].map(k => S[k] + d[k] / n * L.ua);
      /* manos: en las curvas de la barra, que sube recta pegada al cuerpo hasta debajo de la barbilla */
      B['W' + i] = [S[0] + 7 + 3 * u, S[1] + 45 - 39 * u, s * 10];
    }
    return finish(B);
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
    const b = sp.to ? mix(B[sp.j], B[sp.to], sp.k ?? .5) : B[sp.j]; const d = sp.d || [0, 0, 0];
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
      case 'zbar': { /* barra Z con las curvas donde se agarra, y los puños cerrados sobre ellas */
        const c = P({ j: 'Wm' }); c[2] = 0; const len = part.len || 30, r = part.r ?? 7;
        const zig = [[-len, 0], [-17, 0], [-13.5, 5], [-6.5, -4], [-3, 0], [3, 0], [6.5, -4], [13.5, 5], [17, 0], [len, 0]];
        for (let i = 1; i < zig.length; i++) out.push({ t: 'cap', a: [c[0], c[1] + zig[i - 1][1], zig[i - 1][0]], b: [c[0], c[1] + zig[i][1], zig[i][0]], ra: 1.4, rb: 1.4, c: 'm-metal' });
        for (const s of [-1, 1]) {
          out.push({ t: 'disc', p: [c[0], c[1], s * (len - 6)], r, c: 'm-plate', w: 3.6 });
          const W = B[s > 0 ? 'W1' : 'W2'], x = W[0] + 1.2, y = W[1] + .5, z = W[2];
          out.push({ t: 'cap', a: [x, y - .6, z - 2.4], b: [x, y + .6, z + 2.4], ra: 2.9, rb: 2.9, c: 'm-grip', bias: 2 });
          for (const dz of [-1.5, 0, 1.5]) out.push({ t: 'cap', a: [x + .5, y - 2 + dz * .25, z + dz], b: [x + .5, y + 2 + dz * .25, z + dz], ra: .28, rb: .28, c: 'm-grip-line', bias: 2.6 });
        }
        break;
      }
      case 'db': for (const j of [].concat(part.at || ['W1', 'W2'])) {
        const c = P({ j }); const r = part.r || 6.2;
        out.push({ t: 'cap', a: [c[0], c[1], c[2] - 6.5], b: [c[0], c[1], c[2] + 6.5], ra: 1.8, rb: 1.8, c: 'm-metal' });
        out.push({ t: 'disc', p: [c[0], c[1], c[2] - 6.8], r, c: 'm-plate', w: 4.2 });
        out.push({ t: 'disc', p: [c[0], c[1], c[2] + 6.8], r, c: 'm-plate', w: 4.2 });
      } break;
      case 'dbn': for (const j of [].concat(part.at || ['W1', 'W2'])) { /* agarre neutro (martillo): mango perpendicular al antebrazo, en el plano del movimiento; palmas enfrentadas, pulgar arriba */
        const W = B[j], E = B['E' + j.slice(1)], fx = W[0] - E[0], fy = W[1] - E[1], fn = Math.hypot(fx, fy) || 1, fu = [fx / fn, fy / fn, 0];
        const u = [fu[1], -fu[0], 0]; if (u[0] < 0) { u[0] = -u[0]; u[1] = -u[1]; }
        const v1 = [0, 0, 1], v2 = [u[1] * v1[2] - u[2] * v1[1], u[2] * v1[0] - u[0] * v1[2], u[0] * v1[1] - u[1] * v1[0]];
        const c = p3(W, fu.map(v => v * 1.2)), r = part.r || 6.2, plate = q => { const pts = []; for (const sg of [-2.1, 2.1]) for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI; pts.push([0, 1, 2].map(k => q[k] + u[k] * sg + r * (Math.cos(a) * v1[k] + Math.sin(a) * v2[k]))); } return pts; };
        const a = p3(c, u.map(v => v * -6.8)), b = p3(c, u.map(v => v * 6.8));
        out.push({ t: 'cap', a: p3(c, u.map(v => v * -6.5)), b: p3(c, u.map(v => v * 6.5)), ra: 1.8, rb: 1.8, c: 'm-metal' }); out.push({ t: 'hull', p: plate(a), c: 'm-plate', bias: .3 }); out.push({ t: 'hull', p: plate(b), c: 'm-plate', bias: .3 });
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
      case 'band': out.push({ t: 'cap', a: P(part.a), b: P(part.b), ra: part.r || 1, rb: part.r || 1, c: part.c || 'm-band', bias: part.bias ?? -2 }); break;
      case 'ball': case 'mball': { const c = part.c ? P(part.c) : P({ j: part.at || 'Wm', d: part.off || [0, 0, 0] }); out.push({ t: 'circ', p: c, r: part.r || (part.k === 'ball' ? 17 : 7), c: part.k === 'ball' ? 'm-ball' : 'm-mball', bias: part.bias ?? (part.k === 'ball' ? -6 : .5) }); break; }
      case 'db1': { const W = B.Wm, E = mix(B.E1, B.E2, .5), d0 = [W[0] - E[0], W[1] - E[1], W[2] - E[2]], n = Math.hypot(...d0) || 1, u = d0.map(v => v / n);
        let v1 = [u[1], -u[0], 0]; const l1 = Math.hypot(...v1) || 1; v1 = v1.map(v => v / l1); const v2 = [u[1] * v1[2] - u[2] * v1[1], u[2] * v1[0] - u[0] * v1[2], u[0] * v1[1] - u[1] * v1[0]];
        const c = p3(W, u.map(v => v * -4.5)), r = part.r || 7.2, plate = q => { const pts = []; for (const sg of [-1.7, 1.7]) for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI; pts.push([0, 1, 2].map(k => q[k] + u[k] * sg + r * (Math.cos(a) * v1[k] + Math.sin(a) * v2[k]))); } return pts; };
        const a = p3(c, u.map(v => v * -7.5)), b = p3(c, u.map(v => v * 7.5));
        out.push({ t: 'cap', a, b, ra: 1.8, rb: 1.8, c: 'm-metal' }); out.push({ t: 'hull', p: plate(a), c: 'm-plate', bias: .3 }); out.push({ t: 'hull', p: plate(b), c: 'm-plate', bias: .3 }); break; }
      case 'rope': { const W1 = B.W1, W2 = B.W2, C = mix(W1, W2, .5), th = rad(B.ra || 0), sn = Math.sin(th), cy = Math.cos(th);
        const ry = cy > 0 ? G + 1 - C[1] : C[1] + 52, pts = [];
        for (let i = 0; i <= 12; i++) { const t = i / 12, f = Math.sin(t * Math.PI), z = W1[2] + (W2[2] - W1[2]) * t;
          pts.push([C[0] + 32 * sn * f, C[1] + ry * cy * f - (1 - f) * 0, z * (1 - .35 * f)]); }
        for (let i = 0; i < 12; i++) out.push({ t: 'cap', a: pts[i], b: pts[i + 1], ra: 1, rb: 1, c: 'm-rope' }); break; }
      case 'slider': { const c = P({ j: part.at || 'A1' }); out.push({ t: 'box', a: [c[0] - 6, G - 1.6, c[2] - 5], b: [c[0] + 6, G, c[2] + 5], c: 'm-slider', bias: -1 }); break; }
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
  /* Vista aérea ('a'): cámara girada y además inclinada hacia abajo, para ejercicios tumbados (Y-T) */
  const PITCH = { a: 74 };
  function cam(view) { const a = rad(view === 'a' ? 0 : (VIEWS[view] ?? 38)), C = { c: Math.cos(a), s: Math.sin(a), k: K }; if (PITCH[view]) { const e = rad(PITCH[view]); C.pc = Math.cos(e); C.ps = Math.sin(e); C.k = C.ps; } return C; }
  const proj = (v, C) => { const d = v[0] * C.s + v[2] * C.c, x = v[0] * C.c - v[2] * C.s; return C.pc ? [x, v[1] * C.pc + d * C.ps, d * C.pc - v[1] * C.ps] : [x, v[1] + d * K, d]; };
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
      else if (q.t === 'hull') { const p = hull(q.p.map(v => proj(v, C))); out.push({ t: 'poly', p, cls, d: p.reduce((s, v) => s + v[2], 0) / p.length + bias, g: q.g }); }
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
    // Esterilla bajo los ejercicios de suelo: cubre lo que toca el suelo durante toda la animación
    if (def.mat) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < 16; i++) { const p = poseAt(A, A.total * i / 16); const B = A.custom ? A.custom(p) : lift(p);
        for (const k of ['A1', 'A2', 'T1', 'T2', 'K1', 'K2', 'W1', 'W2', 'H', 'S', 'Hd']) { const v = B[k]; if (!v || v[1] < G - 16) continue; x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); z0 = Math.min(z0, v[2]); z1 = Math.max(z1, v[2]); } }
      if (x1 > x0) A.parts = [{ k: 'box', a: [x0 - 9, G - 1.4, Math.min(z0 - 9, -16)], b: [x1 + 9, G, Math.max(z1 + 9, 16)], c: 'm-mat' }, ...A.parts];
    }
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
  function frame(A, time, view, bs) { if (bs) return withBody(bs, () => frame3d(A, time, view)); if (ST.render !== '3d') return picFrame(A, time, view); return frame3d(A, time, view); }
  function frame3d(A, time, view) {
    const p = poseAt(A, time); const C = cam(view); const { B, prims } = prims3(A, p);
    let s = '';
    if (A.ground) { const m = proj([B.Am[0], G + 1, B.Am[2]], C); s += `<ellipse cx="${f1(m[0])}" cy="${f1(m[1])}" rx="34" ry="${f1(34 * ((typeof C !== 'undefined' && C.k) || K) + 1.5)}" class="floor"/>`; }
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
  // Torre de placas (como en las máquinas de gimnasio): base, dos guías, placas apiladas, tope y polea
  const stack = (x, z, opt = {}) => {
    const w = opt.w ?? 16, d = opt.d ?? 9, top = opt.top ?? G - 52, n = opt.n ?? 9, h = 3.2, alongZ = !!opt.alongZ;
    const bx = (x0, y0, x1, y1, z0, z1, c) => alongZ ? { k: 'box', a: [x + z0, y0, z + x0], b: [x + z1, y1, z + x1], c } : { k: 'box', a: [x + x0, y0, z + z0], b: [x + x1, y1, z + z1], c };
    const out = [bx(-w / 2 - 4, G - 2.5, w / 2 + 4, G, -d / 2 - 3, d / 2 + 3, 'm-frame'), bx(-w / 2 - 3, top, -w / 2, G - 2.5, -2, 2, 'm-frame'), bx(w / 2, top, w / 2 + 3, G - 2.5, -2, 2, 'm-frame'), bx(-w / 2 - 4, top - 3, w / 2 + 4, top, -3, 3, 'm-frame')];
    for (let i = 0; i < n; i++) { const y1 = G - 3 - i * (h + .5); out.push(bx(-w / 2 + .6, y1 - h, w / 2 - .6, y1, -d / 2, d / 2, 'm-stack')); }
    const yt = G - 3 - n * (h + .5);
    out.push(alongZ ? { k: 'seg', a: [x, yt, z], b: [x, top, z], r: .9, c: 'm-metal' } : { k: 'seg', a: [x, yt, z], b: [x, top, z], r: .9, c: 'm-metal' });
    return out;
  };
  // Columna de polea: poste alto con la torre de placas al lado
  const column = (x, y0, z = 0, w = 6) => [{ k: 'box', a: [x - w / 2, y0, z - w / 2], b: [x + w / 2, G, z + w / 2] }, { k: 'box', a: [x - w / 2 - 2, y0 - 3, z - w / 2 - 2], b: [x + w / 2 + 2, y0, z + w / 2 + 2] }, ...stack(x + w / 2 + 10, z, { top: Math.max(y0, G - 58), w: 14, d: 8 })];
  // Armazón trasero de máquina de placas (dos postes y travesaño) con la torre detrás
  const frameBack = (x, z = 0, y0 = 4, wz = 24) => [{ k: 'box', a: [x - 3, y0, z - wz - 3], b: [x + 3, G, z - wz + 3] }, { k: 'box', a: [x - 3, y0, z + wz - 3], b: [x + 3, G, z + wz + 3] }, { k: 'box', a: [x - 3, y0 - 4, z - wz - 3], b: [x + 3, y0, z + wz + 3] }, ...stack(x - 16, z, { top: y0 + 6, alongZ: true, w: 18 })];

  /* ---------- Poses de ejercicios ---------- */
  const STAND = { h: [99, 32], t: 0, f1: [100, 97], b1: 'r' };
  const BENCH_BASE = { h: [93, 71], t: -90, f1: [124, 97], b1: 'u', e1: 'd', fw: 16 };
  const SEATED = { h: [80, 65], t: -3, l1: [90, 0], fw: 11 };
  const dbBoth = [{ k: 'db', at: ['W1', 'W2'] }];
  const grips = [{ k: 'seg', a: { j: 'W1', d: [0, -5, 0] }, b: { j: 'W1', d: [0, 5, 0] }, r: 1.6, c: 'm-metal' }, { k: 'seg', a: { j: 'W2', d: [0, -5, 0] }, b: { j: 'W2', d: [0, 5, 0] }, r: 1.6, c: 'm-metal' }];
  const MINI = (r = 5.6) => { const q = (i, d) => ({ j: 'K' + i, to: 'P' + i, k: .18, d }); const L = [];
    for (const i of [1, 2]) { const z = i === 1 ? r : -r; L.push({ k: 'band', a: q(i, [r, 0, 0]), b: q(i, [0, 0, z]), r: 1.5, bias: 4, top: i === 1 }, { k: 'band', a: q(i, [0, 0, z]), b: q(i, [-r, 0, 0]), r: 1.5, bias: 4, top: i === 1 }); }
    L.push({ k: 'band', a: q(1, [r, 0, 0]), b: q(2, [r, 0, 0]), r: 1.5, bias: 4, top: true }, { k: 'band', a: q(1, [-r, 0, 0]), b: q(2, [-r, 0, 0]), r: 1.5, bias: -4 }); return L; };
  const CHAIRF = x => [{ k: 'box', a: [x, 30, -16], b: [x + 4, 66, 16], c: 'm-pad' }, { k: 'box', a: [x, 63, -16], b: [x + 34, 68, 16], c: 'm-pad' },
    { k: 'box', a: [x, 68, -15], b: [x + 3, G, -12] }, { k: 'box', a: [x, 68, 12], b: [x + 3, G, 15] }, { k: 'box', a: [x + 31, 68, -15], b: [x + 34, G, -12] }, { k: 'box', a: [x + 31, 68, 12], b: [x + 34, G, 15] }];
  const WALL = x => [{ k: 'box', a: [x, -22, -34], b: [x + 4, G, 34], c: 'm-frame', bias: -80 }];
  const DOORK = (x, y) => [{ k: 'box', a: [x + 1, -24, -26], b: [x + 4, G, 26], c: 'm-frame', bias: -80 }, { k: 'box', a: [x - 3, y - 2, -2], b: [x + 1, y + 2, 2], c: 'm-metal' }];
  const DOOR = (x, y) => [{ k: 'box', a: [x - 2, y - 7, -6], b: [x + 2, y + 7, 6], c: 'm-frame', bias: -8 }];
  const STANDBAND = [{ k: 'band', a: { j: 'W1' }, b: { j: 'A1', d: [2, 2, 0] } }, { k: 'band', a: { j: 'W2' }, b: { j: 'A2', d: [2, 2, 0] } }];
  const TRX = (x, y) => [{ k: 'box', a: [x - 3, y - 3, -3], b: [x + 3, y + 3, 3], c: 'm-frame' }, { k: 'band', a: { j: 'W1' }, b: [x, y, 0], r: 1.1, c: 'm-strap' }, { k: 'band', a: { j: 'W2' }, b: [x, y, 0], r: 1.1, c: 'm-strap' }];
  const AD = {
    squat: { base: { f1: [100, 97], b1: 'r', a1: [40, 176], ay: 85, fw: 14, gw: 25 }, k: [{ h: [98, 33], t: 6 }, { h: [77, 68], t: 40 }], d: [1.6, 1.3], parts: [{ k: 'bar', at: 'S', off: [-6, -6] }] },
    smith: { base: { f1: [102, 97], b1: 'r', a1: [40, 176], ay: 85, fw: 14, gw: 25 }, k: [{ h: [98, 33], t: 4 }, { h: [80, 67], t: 32 }], d: [1.6, 1.3], parts: [{ k: 'bar', at: 'S', off: [-3, -5], r: 0, len: 52 }, { k: 'seg', a: [94, -30, -52], b: [94, G, -52], r: 2.4 }, { k: 'seg', a: [94, -30, 52], b: [94, G, 52], r: 2.4 }, { k: 'seg', a: [94, -30, -52], b: [94, -30, 52], r: 2.4 }] },
    goblet: { base: { f1: [100, 97], b1: 'r', w1: { r: 'S', d: [10, 13] }, e1: 'd', fw: 13, gw: 5 }, k: [{ h: [98, 33], t: 3 }, { h: [80, 70], t: 22 }], d: [1.6, 1.3], parts: [{ k: 'kb', at: 'Wm', off: [2, -1, 0], dy: 2 }] },
    deadlift: { base: { f1: [100, 97], b1: 'r', a1: [0, 0], fw: 9, gw: 19 }, k: [{ h: [99, 32], t: 0 }, { h: [82, 60], t: 62 }], d: [1.5, 1.3], parts: [{ k: 'bar' }] },
    rdl: { base: { f1: [100, 97], b1: 'r', a1: [0, 0], fw: 9, gw: 19 }, k: [{ h: [99, 32], t: 0 }, { h: [88, 40], t: 78 }], d: [1.8, 1.3], parts: [{ k: 'bar' }] },
    swing: { base: { f1: [100, 97], b1: 'r', fw: 15, gw: 4 }, k: [{ h: [84, 52], t: 55, a1: [-25, -25] }, { h: [99, 32], t: -3, a1: [88, 88] }], d: [.6, .7], h: [.05, .15], parts: [{ k: 'kb', at: 'Wm' }] },
    hipthrust: { base: { f1: [114, 97], b1: 'u', w1: { r: 'H', d: [3, -9] }, e1: 'd', fw: 13, gw: 24 }, k: [{ h: [82, 92], t: -52 }, { h: [90, 68], t: -92 }], d: [1.2, 1.5], h: [.2, .6], parts: [...bench(10, 72, 46), { k: 'bar', at: 'H', off: [2, -12] }] },
    bulgarian: { base: { f1: [112, 97], b1: 'r', f2: [60, 72], b2: 'd', toe2: [50, 74], a1: [0, 0], fw: 8 }, k: [{ h: [86, 40], t: 6 }, { h: [84, 66], t: 14 }], d: [1.6, 1.3], parts: [...bench(36, 76, 36), ...dbBoth] },
    calf: { base: { a1: [0, 0], b1: 'r', fw: 9 }, k: [{ h: [100, 32], t: 0, f1: [100, 97], toe1: [109, 98] }, { h: [100, 24], t: 0, f1: [100, 89], toe1: [107, 98] }], d: [.9, 1.2], h: [.3, .6], parts: dbBoth },
    wheel: { mat: 1, base: { gw: 8, fw: 7 }, k: [{ h: [75, 66], t: 50, l1: [-5, -90], a1: [0, 0], toe1: { r: 'A1', d: [-5, 4] } }, { h: [100, 80], t: 80, l1: [-62, -90], a1: [68, 68], toe1: { r: 'A1', d: [-5, 4] } }], d: [2, 1.6], parts: [{ k: 'wheel', at: 'Wm', off: [0, 2, 0] }] },
    bench: { base: Object.assign({ fl: 50, gw: 27 }, BENCH_BASE), k: [{ w1: { r: 'S', d: [4, -45] } }, { w1: { r: 'S', d: [10, -10] } }], d: [1.7, 1.1], parts: [...bench(38, 76, 84), { k: 'bar' }] },
    bench_db: { base: Object.assign({ fl: 45, gw: 21 }, BENCH_BASE), k: [{ w1: { r: 'S', d: [4, -45] } }, { w1: { r: 'S', d: [12, -8] } }], d: [1.7, 1.1], parts: [...bench(38, 76, 84), ...dbBoth] },
    incline_db: { base: { fl: 45, h: [96, 72], t: -58, f1: [132, 97], b1: 'u', e1: 'd', gw: 21, fw: 15 }, k: [{ w1: { r: 'S', d: [8, -45] } }, { w1: { r: 'S', d: [13, -9] } }], d: [1.7, 1.1], parts: [...incline(98, 79, 58, 52, 34), ...dbBoth] },
    incline_bb: { base: { fl: 45, h: [96, 72], t: -58, f1: [132, 97], b1: 'u', e1: 'd', gw: 26, fw: 15 }, k: [{ w1: { r: 'S', d: [8, -45] } }, { w1: { r: 'S', d: [13, -9] } }], d: [1.7, 1.1], parts: [...incline(98, 79, 58, 52, 34), { k: 'bar' }] },
    row_bb: { base: { fl: 35, h: [88, 40], t: 68, f1: [100, 97], b1: 'r', e1: 'u', gw: 19, fw: 10 }, k: [{ w1: { r: 'S', d: [0, 45] } }, { w1: { r: 'S', d: [-21, 18] } }], d: [1, 1.5], h: [.2, .5], parts: [{ k: 'bar' }] },
    row_db: { base: { h: [85, 36], t: 86, f1: [76, 97], b1: 'r', l2: [-3, -90], w2: [124, 74], e2: 'l', e1: 'l', fw: 10 }, k: [{ w1: { r: 'S', d: [2, 44] } }, { w1: { r: 'S', d: [-22, 14] } }], d: [1, 1.5], h: [.2, .5], parts: [...bench(44, 74, 96), { k: 'db', at: 'W1' }] },
    invrow: { base: { w1: [80, 45], e1: 'd', f1: [170, 95], b1: 'u', toe1: [167, 86], gw: 26, fw: 8 }, k: [{ line: { a: [170, 95], s: [66.4, 88] }, fl: 0 }, { line: { a: [170, 95], s: [73, 58] }, fl: 62 }], d: [1, 1.5], h: [.2, .5], parts: rackbar(80, 45) },
    pullup: { ground: false, base: { fl: 65, w1: [100, 0], e1: 'r', l1: [12, -45], t: -5, gw: 29, fw: 7 }, k: [{ h: [101, 86] }, { h: [99, 52] }], d: [1.3, 1.6], h: [.3, .4], parts: pbar(100, 0) },
    chinup: { ground: false, base: { fl: 20, w1: [100, 0], e1: 'r', l1: [12, -45], t: -5, gw: 15, fw: 7 }, k: [{ h: [101, 86] }, { h: [99, 52] }], d: [1.3, 1.6], h: [.3, .4], parts: pbar(100, 0) },
    negative: { ground: false, base: { fl: 60, w1: [100, 0], e1: 'r', l1: [12, -45], t: -5, gw: 26, fw: 7 }, k: [{ h: [101, 86] }, { h: [99, 52] }], d: [.7, 5], h: [.4, .3], parts: pbar(100, 0) },
    legraise: { ground: false, base: { h: [101, 86], t: -5, w1: [100, 0], e1: 'r', gw: 27, fw: 8 }, k: [{ l1: [2, 0] }, { l1: [100, 5] }], d: [1.3, 1.6], parts: pbar(100, 0) },
    pushup: { mat: 1, base: { fl: 40, w1: [124, 97], e1: 'l', f1: [26, 91], toe1: [29, 100], gw: 25, fw: 7 }, k: [{ line: { a: [26, 91], s: [122, 51] } }, { line: { a: [26, 91], s: [129, 79] } }], d: [1.5, 1.1] },
    pushup_dec: { base: { fl: 40, w1: [125, 96], e1: 'l', b1: 'd', f1: [20, 67], toe1: [24, 72], gw: 25, fw: 7 }, k: [{ line: { a: [20, 67], s: [122.6, 50] } }, { line: { a: [20, 67], s: [123.2, 80] } }], d: [1.5, 1.1], parts: bench(0, 72, 36) },
    plank: { mat: 1, base: { w1: [150, 96], e1: 'd', f1: [26, 91], toe1: [29, 100], gw: 13, fw: 7 }, k: [{ line: { a: [26, 91], s: [127.9, 72] } }, { line: { a: [26, 91], s: [127.4, 70] } }], d: [1.6, 1.6] },
    sideplank: { mat: 1, custom: sidePlank, k: [{ dip: 0 }, { dip: 5 }], d: [1.4, 1.4] },
    climber: { mat: 1, base: { h: [89, 66], t: 66, w1: [124, 97], e1: 'l', b1: 'r', b2: 'r', toe1: { r: 'A1', d: [3, 9] }, toe2: { r: 'A2', d: [3, 9] }, gw: 22, fw: 8 }, k: [{ f1: [92, 86], f2: [28, 93] }, { f1: [28, 93], f2: [92, 86] }], d: [.35, .35], h: [.4, .4] },
    shouldertap: { mat: 1, base: { h: [89, 66], t: 66, f1: [28, 93], e1: 'l', e2: 'l', toe1: [31, 100], gw: 20, fw: 13 }, k: [{ w1: [124, 97], w2: [124, 97] }, { w1: [117, 58], w2: [124, 97], gw: 2 }, { w1: [124, 97], w2: [124, 97] }, { w1: [124, 97], w2: [117, 58], gw: 2 }], d: [.5, .5, .5, .5], h: [.2, .2, .2, .2] },
    burpee: { mat: 1,
      base: { b1: 'r', e1: 'l', gw: 18, fw: 9 }, k: [
        { h: [99, 32], t: 0, f1: [100, 97], f2: [100, 97], w1: [101, 39], w2: [101, 39], toe1: [109, 98], toe2: [109, 98] },
        { h: [80, 66], t: 55, f1: [100, 97], f2: [100, 97], w1: [122, 97], w2: [122, 97], toe1: [109, 98], toe2: [109, 98] },
        { h: [89.2, 66.2], t: 66.4, f1: [28, 93], f2: [28, 93], w1: [124, 97], w2: [124, 97], toe1: [31, 100], toe2: [31, 100] },
        { h: [93.5, 84.8], t: 82.8, f1: [28, 93], f2: [28, 93], w1: [124, 97], w2: [124, 97], toe1: [31, 100], toe2: [31, 100] },
        { h: [89.2, 66.2], t: 66.4, f1: [28, 93], f2: [28, 93], w1: [124, 97], w2: [124, 97], toe1: [31, 100], toe2: [31, 100] },
        { h: [80, 66], t: 55, f1: [100, 97], f2: [100, 97], w1: [122, 97], w2: [122, 97], toe1: [109, 98], toe2: [109, 98] }],
      d: [.7, .7, .7, .7, .7, .7], h: [.3, .1, .1, .1, .1, .1]
    },
    lunge: { base: { a1: [0, 0], b1: 'r', b2: 'r', fw: 8 }, k: [{ h: [99, 32], t: 0, f1: [100, 97], f2: [100, 97], toe2: [109, 98] }, { h: [96, 62], t: 4, f1: [126, 97], f2: [72, 93], toe2: [80, 100] }], d: [1.3, 1.3], parts: dbBoth },
    stepup: { base: { a1: [0, 0], b1: 'r', b2: 'r', fw: 8 }, k: [{ h: [88, 40], t: 10, f1: [124, 69], f2: [88, 97], toe1: [133, 70], toe2: [97, 98] }, { h: [122, 6], t: 0, f1: [124, 69], f2: [114, 62], toe1: [133, 70], toe2: [122, 64] }], d: [1.3, 1.4], h: [.3, .4], parts: [...bench(106, 70, 46), ...dbBoth] },
    sldl: { base: { f1: [100, 97], b1: 'r', a1: [0, 0], fw: 6 }, k: [{ h: [99, 32], t: 0, l2: [-8, -10] }, { h: [94, 38], t: 82, l2: [-82, -80] }], d: [1.7, 1.4], parts: [{ k: 'db', at: 'W2' }] },
    bridge: { mat: 1, base: { f1: [116, 97], b1: 'u', w1: { r: 'H', d: [2, -7] }, e1: 'u', gw: 16, fw: 9 }, k: [{ h: [88, 92], t: -90, l2: [125, 125] }, { h: [90, 72], t: -118, l2: [105, 105] }], d: [1.1, 1.5], h: [.2, .6], parts: [{ k: 'db', at: 'Wm' }] },
    deadbug: { mat: 1, base: { h: [88, 93], t: -90 }, k: [{ l1: [180, 90], l2: [180, 90], a1: [180, 180], a2: [180, 180] }, { l1: [95, 95], l2: [180, 90], a1: [180, 180], a2: [-95, -95] }], d: [1.6, 1.4], h: [.3, .5] },
    ohp: { base: Object.assign({ fl: 70, e1: 'd', gw: 21, fw: 9 }, STAND), k: [{ w1: { r: 'S', d: [6, -3] } }, { w1: { r: 'S', d: [2, -45] } }], d: [1.2, 1.6], parts: dbBoth },
    curl_bb: { base: Object.assign({ gw: 17, fw: 9 }, STAND), k: [{ a1: [4, 6] }, { a1: [6, 150] }], d: [1.1, 1.6], parts: [{ k: 'bar', len: 34, r: 8 }] },
    hammer: { base: Object.assign({ gw: 19, fw: 9 }, STAND), k: [{ a1: [4, 6] }, { a1: [6, 150] }], d: [1.1, 1.6], parts: [{ k: 'dbn', at: ['W1', 'W2'] }] },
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
    leg_ext: { base: Object.assign({ a1: [8, 8], gw: 21 }, SEATED), k: [{ l1: [90, 2] }, { l1: [90, 84] }], d: [1.2, 1.7], h: [.3, .5], parts: [...seat(80), { k: 'seg', a: { j: 'A1', d: [3, -2], z: -14 }, b: { j: 'A1', d: [3, -2], z: 14 }, r: 4.2, c: 'm-pad' }, { k: 'seg', a: [114, 65, 19], b: { j: 'A1', d: [3, -2], z: 19 }, r: 2.2 }, { k: 'disc', c: [114, 65, 19], r: 5, cl: 'm-frame', w: 3 }, { k: 'box', a: [104, 60, 16], b: [112, G, 24] }, ...stack(70, 34, { top: 40 })] },
    leg_curl: { base: Object.assign({ a1: [8, 8], gw: 21 }, SEATED), k: [{ l1: [90, 82] }, { l1: [90, -12] }], d: [1.2, 1.7], h: [.3, .5], parts: [...seat(80), { k: 'seg', a: { j: 'A1', d: [0, 5], z: -14 }, b: { j: 'A1', d: [0, 5], z: 14 }, r: 4.2, c: 'm-pad' }, { k: 'seg', a: [106, 54, -14], b: [106, 54, 14], r: 4, c: 'm-pad' }, { k: 'seg', a: [114, 65, 19], b: { j: 'A1', d: [0, 5], z: 19 }, r: 2.2 }, { k: 'disc', c: [114, 65, 19], r: 5, cl: 'm-frame', w: 3 }, { k: 'box', a: [104, 60, 16], b: [112, G, 24] }, ...stack(70, 34, { top: 40 })] },
    leg_press: {
      base: { h: [78, 74], t: -62, b1: 'u', w1: { r: 'H', d: [8, 3] }, e1: 'd', fw: 13, gw: 24, toe1: { r: 'A1', d: [-7, -7] } }, k: [{ f1: [127, 31] }, { f1: [106, 54] }], d: [1.4, 1.6], h: [.3, .4],
      parts: [{ k: 'slab', a: [74, 85], b: [38, 64], w: 14, th: 3.5, c: 'm-pad' }, { k: 'box', a: [62, 82, -16], b: [92, 90, 16], c: 'm-pad' }, { k: 'box', a: [40, 90, -20], b: [160, 100, 20] }, { k: 'seg', a: [96, 86, -24], b: [156, 26, -24], r: 2.6 }, { k: 'seg', a: [96, 86, 24], b: [156, 26, 24], r: 2.6 }, { k: 'slab', a: { j: 'Am', d: [-13, -13], z: 0 }, b: { j: 'Am', d: [12, 12], z: 0 }, w: 22, th: 2.5, c: 'm-frame' }, { k: 'seg', a: { j: 'Am', d: [6, -2], z: -24 }, b: { j: 'Am', d: [6, -2], z: -34 }, r: 1.6, c: 'm-metal' }, { k: 'seg', a: { j: 'Am', d: [6, -2], z: 24 }, b: { j: 'Am', d: [6, -2], z: 34 }, r: 1.6, c: 'm-metal' }, { k: 'disc', at: { j: 'Am', d: [6, -2], z: -29 }, r: 9, w: 4 }, { k: 'disc', at: { j: 'Am', d: [6, -2], z: 29 }, r: 9, w: 4 }, { k: 'seg', a: [154, 28, -24], b: [154, 92, -24], r: 2.4 }, { k: 'seg', a: [154, 28, 24], b: [154, 92, 24], r: 2.4 }, { k: 'seg', a: [124, 58, -24], b: [124, 92, -24], r: 2 }, { k: 'seg', a: [124, 58, 24], b: [124, 92, 24], r: 2 }, { k: 'seg', a: [96, 86, -24], b: [96, 86, 24], r: 2.2 }, { k: 'seg', a: [154, 28, -24], b: [154, 28, 24], r: 2.2 }]
    },
    chest_press: { base: Object.assign({ fl: 45, e1: 'd', gw: 22 }, SEATED), k: [{ w1: { r: 'S', d: [9, 11] } }, { w1: { r: 'S', d: [44, 10] } }], d: [1.2, 1.6], parts: [...seat(80), ...frameBack(58, 0, 6, 30), ...grips, { k: 'seg', a: { j: 'W1', d: [0, 0, 6] }, b: [58, 8, 30], r: 2.2 }, { k: 'seg', a: { j: 'W2', d: [0, 0, -6] }, b: [58, 8, -30], r: 2.2 }] },
    pec_deck: { base: Object.assign({ a1: [90, 180], gw: 15 }, SEATED), k: [{ ay: 78 }, { ay: 14 }], d: [1.4, 1.6], h: [.3, .5], parts: [...seat(80), { k: 'seg', a: { j: 'E1', d: [0, 2, 0] }, b: { j: 'W1', d: [0, -2, 0] }, r: 3.2, c: 'm-pad' }, { k: 'seg', a: { j: 'E2', d: [0, 2, 0] }, b: { j: 'W2', d: [0, -2, 0] }, r: 3.2, c: 'm-pad' }, ...frameBack(56, 0, -8, 22), { k: 'seg', a: [56, -6, 0], b: { j: 'E1', d: [0, -2, 0] }, r: 2 }, { k: 'seg', a: [56, -6, 0], b: { j: 'E2', d: [0, -2, 0] }, r: 2 }] },
    shoulder_press: { base: Object.assign({ fl: 75, e1: 'd', gw: 22, t: -4 }, SEATED), k: [{ w1: { r: 'S', d: [6, -4] } }, { w1: { r: 'S', d: [3, -45] } }], d: [1.2, 1.6], parts: [...seat(80, { backTop: 8 }), ...frameBack(56, 0, -30, 26), ...grips, { k: 'seg', a: { j: 'W1', d: [0, 0, 6] }, b: [56, -26, 26], r: 2.2 }, { k: 'seg', a: { j: 'W2', d: [0, 0, -6] }, b: [56, -26, -26], r: 2.2 }] },
    lat_pulldown: {
      base: Object.assign({ fl: 70, e1: 'd', gw: 31, t: -9 }, SEATED), k: [{ w1: { r: 'S', d: [6, -44] } }, { w1: { r: 'S', d: [9, -3] } }], d: [1.4, 1.7], h: [.3, .4],
      parts: [...seat(80, { back: false }), { k: 'bar', len: 36, r: 0 }, { k: 'cable', a: { j: 'Wm' }, b: [88, -74, 0] }, { k: 'disc', c: [88, -74, 0], r: 4, cl: 'm-frame', w: 3 }, { k: 'seg', a: [88, -78, 0], b: [48, -78, 0], r: 2.6 }, ...column(48, -80), { k: 'seg', a: [110, 56, -14], b: [110, 56, 14], r: 4.4, c: 'm-pad' }]
    },
    cable_row: {
      base: { h: [70, 86], f1: [126, 83], b1: 'u', toe1: { r: 'A1', d: [2, -9] }, fw: 9, gw: 9 },
      k: [{ t: 14, w1: { r: 'S', d: [45, 6] }, e1: 'd' }, { t: -6, w1: { r: 'S', d: [8, 21] }, e1: 'l' }], d: [1.2, 1.6], h: [.3, .5],
      parts: [{ k: 'box', a: [50, 90, -13], b: [92, 96, 13], c: 'm-pad' }, { k: 'box', a: [52, 96, -6], b: [90, G, 6] }, { k: 'slab', a: [132, 70], b: [132, 96], w: 14, th: 2.5, c: 'm-frame' }, { k: 'seg', a: { j: 'Wm', d: [0, 0, -7] }, b: { j: 'Wm', d: [0, 0, 7] }, r: 1.8, c: 'm-metal' }, { k: 'cable', a: { j: 'Wm' }, b: [150, 82, 0] }, ...column(152, 20, 0, 8)]
    },
    triceps_cable: { base: Object.assign({ gw: 7, fw: 10, t: 7 }, STAND), k: [{ a1: [-8, 100] }, { a1: [-8, 3] }], d: [1.1, 1.5], h: [.3, .4], parts: [{ k: 'seg', a: { j: 'Wm', d: [0, 0, -6] }, b: { j: 'Wm', d: [0, 0, 6] }, r: 1.8, c: 'm-metal' }, { k: 'cable', a: { j: 'Wm' }, b: [122, -48, 0] }, { k: 'disc', c: [122, -48, 0], r: 4, cl: 'm-frame', w: 3 }, ...column(132, -54, 0, 8)] },
    cable_curl: { base: Object.assign({ gw: 16, fw: 10 }, STAND), k: [{ a1: [4, 8] }, { a1: [6, 150] }], d: [1.1, 1.6], parts: [{ k: 'seg', a: { j: 'Wm', d: [0, 0, -16] }, b: { j: 'Wm', d: [0, 0, 16] }, r: 1.8, c: 'm-metal' }, { k: 'cable', a: { j: 'Wm' }, b: [128, 94, 0] }, { k: 'disc', c: [128, 94, 0], r: 4, cl: 'm-frame', w: 3 }, ...column(138, -30, 0, 8)] },
    face_pull: { base: Object.assign({ t: -5, fw: 10, gw: 9 }, STAND), k: [{ a1: [90, 96], ay: 0 }, { a1: [88, 172], ay: 78 }], d: [1.2, 1.5], h: [.3, .5], parts: [{ k: 'cable', a: { j: 'Wm' }, b: [150, -12, 0] }, { k: 'disc', c: [150, -12, 0], r: 4, cl: 'm-frame', w: 3 }, ...column(158, -40, 0, 8)] },
    cable_fly: { base: Object.assign({ t: 14, fw: 13, a1: [70, 82] }, STAND), k: [{ ay: 76 }, { ay: 6 }], d: [1.4, 1.6], h: [.3, .5], parts: [{ k: 'cable', a: { j: 'W1' }, b: [96, -46, 62] }, { k: 'cable', a: { j: 'W2' }, b: [96, -46, -62] }, ...column(96, -52, 64, 8), ...column(96, -52, -64, 8)] },
    seated_calf: { base: Object.assign({ a1: [30, 40], gw: 15, b1: 'u' }, { h: [78, 62], t: -2, fw: 10 }), k: [{ f1: [114, 95], toe1: [123, 90] }, { f1: [114, 86], toe1: [123, 90] }], d: [.9, 1.2], h: [.3, .6], parts: [...seat(78, { top: 66, back: false }), { k: 'box', a: [116, 90, -15], b: [130, G, 15] }, { k: 'seg', a: { j: 'Km', d: [-4, -7], z: -15 }, b: { j: 'Km', d: [-4, -7], z: 15 }, r: 4, c: 'm-pad' }] },
    abductor: { base: Object.assign({ a1: [8, 8], gw: 21, t: -12 }, SEATED), k: [{ ly: 4 }, { ly: 38 }], d: [1.2, 1.6], h: [.3, .5], parts: [...seat(80), ...frameBack(52, 0, 10, 20), { k: 'seg', a: { j: 'K1', d: [-6, -2, 6] }, b: { j: 'K1', d: [6, -2, 6] }, r: 4, c: 'm-pad' }, { k: 'seg', a: { j: 'K2', d: [-6, -2, -6] }, b: { j: 'K2', d: [6, -2, -6] }, r: 4, c: 'm-pad' }] },
    adductor: { base: Object.assign({ a1: [8, 8], gw: 21, t: -12 }, SEATED), k: [{ ly: 40 }, { ly: 4 }], d: [1.2, 1.6], h: [.3, .5], parts: [...seat(80), ...frameBack(52, 0, 10, 20), { k: 'seg', a: { j: 'K1', d: [-6, -2, -6] }, b: { j: 'K1', d: [6, -2, -6] }, r: 4, c: 'm-pad' }, { k: 'seg', a: { j: 'K2', d: [-6, -2, 6] }, b: { j: 'K2', d: [6, -2, 6] }, r: 4, c: 'm-pad' }] },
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

    /* ---- Ejercicios añadidos (dic 2026) ---- */
    front_raise: { base: Object.assign({ fw: 9, gw: 16 }, STAND), k: [{ a1: [4, 8] }, { a1: [86, 90] }], d: [1.2, 1.6], h: [.3, .4], parts: dbBoth },
    arnold: { base: Object.assign({ fw: 9, gw: 18 }, STAND), k: [{ a1: [22, 168], ab: 0 }, { a1: [176, 178], ab: 18 }], d: [1.3, 1.6], h: [.3, .4], parts: dbBoth },
    upright_row: { custom: uprightRow, base: Object.assign({ fw: 9, a1: [0, 0] }, STAND), k: [{ u: 0 }, { u: 1 }], d: [1.1, 1.5], h: [.3, .4], parts: [{ k: 'zbar', len: 30, r: 7 }] },
    rev_deck: { base: Object.assign({ a1: [88, 88], gw: 15 }, SEATED), k: [{ ay: 4 }, { ay: 80 }], d: [1.3, 1.6], h: [.3, .5], parts: [...seat(80, { back: false }), { k: 'box', a: [88, 30, -9], b: [93, 58, 9], c: 'm-pad' }, { k: 'seg', a: [93, 50, 0], b: [116, 62, 0], r: 2 }, ...column(134, -10, 0, 7), { k: 'seg', a: [134, -4, 0], b: { j: 'W1' }, r: 1.5 }, { k: 'seg', a: [134, -4, 0], b: { j: 'W2' }, r: 1.5 }, { k: 'seg', a: { j: 'W1', d: [0, -5, 0] }, b: { j: 'W1', d: [0, 5, 0] }, r: 1.6, c: 'm-metal' }, { k: 'seg', a: { j: 'W2', d: [0, -5, 0] }, b: { j: 'W2', d: [0, 5, 0] }, r: 1.6, c: 'm-metal' }] },
    ohp_bb: { base: Object.assign({ fl: 65, e1: 'd', gw: 22, fw: 9 }, STAND), k: [{ w1: { r: 'S', d: [7, -2] } }, { w1: { r: 'S', d: [2, -45] } }], d: [1.2, 1.6], parts: [{ k: 'bar', len: 40, r: 10 }] },
    ohp_seated: { base: Object.assign({ fl: 75, e1: 'd', gw: 21 }, SEATED, { t: -6 }), k: [{ w1: { r: 'S', d: [6, -3] } }, { w1: { r: 'S', d: [2, -45] } }], d: [1.2, 1.6], parts: [...seat(80, { backTop: 0 }), ...dbBoth] },
    curl_alt: { base: Object.assign({ gw: 19, fw: 9 }, STAND), k: [{ a1: [4, 6], a2: [4, 6] }, { a1: [6, 150], a2: [4, 6] }, { a1: [4, 6], a2: [4, 6] }, { a1: [4, 6], a2: [6, 150] }], d: [1, 1.3, 1, 1.3], h: [.2, .3, .2, .3], parts: dbBoth },
    curl_conc: { base: { h: [80, 65], t: 38, l1: [90, 0], fw: 15, gw: 8, a2: [30, 70] }, k: [{ a1: [8, 14] }, { a1: [8, 150] }], d: [1.1, 1.6], h: [.3, .4], parts: [...bench(48, 69, 52), { k: 'db', at: 'W1' }] },
    preacher: { base: Object.assign({ gw: 14 }, SEATED, { t: 12 }), k: [{ a1: [48, 60] }, { a1: [48, 172] }], d: [1.2, 1.6], h: [.3, .4], parts: [...seat(80, { back: false }), { k: 'slab', a: { j: 'E1', d: [-1, 5], z: 0 }, b: { j: 'S', d: [3, 13], z: 0 }, w: 30, th: 4, c: 'm-pad' }, { k: 'seg', a: { j: 'E1', d: [-5, 10, 0], z: 0 }, b: [100, G - 3, 0], r: 2.2 }, { k: 'bar', len: 30, r: 8 }] },
    curl_incl: { base: { h: [96, 72], t: -48, f1: [132, 97], b1: 'u', gw: 22, fw: 15 }, k: [{ a1: [-4, -2] }, { a1: [-4, 140] }], d: [1.2, 1.6], h: [.3, .4], parts: [...incline(98, 79, 62, 48, 34), ...dbBoth] },
    kickback: { base: { h: [85, 36], t: 84, f1: [76, 97], b1: 'r', l2: [-3, -90], w2: [124, 74], e2: 'l', fw: 10 }, k: [{ a1: [-82, 2] }, { a1: [-86, -84] }], d: [1, 1.5], h: [.2, .5], parts: [...bench(44, 74, 96), { k: 'db', at: 'W1' }] },
    bench_dip: { base: { w1: [80, 70], e1: 'l', f1: [142, 97], b1: 'u', gw: 15, fw: 9 }, k: [{ h: [88, 64], t: -3 }, { h: [91, 82], t: -4 }], d: [1.2, 1.4], h: [.3, .4], parts: bench(46, 70, 40) },
    chair_dip: { base: { w1: [80, 70], e1: 'l', f1: [142, 97], b1: 'u', gw: 15, fw: 9 }, k: [{ h: [88, 64], t: -3 }, { h: [91, 82], t: -4 }], d: [1.2, 1.4], h: [.3, .4], parts: [{ k: 'box', a: [50, 70, -14], b: [84, 74, 14], c: 'm-pad' }, { k: 'box', a: [51, 74, -13], b: [54, G, -10] }, { k: 'box', a: [51, 74, 10], b: [54, G, 13] }, { k: 'box', a: [80, 74, -13], b: [83, G, -10] }, { k: 'box', a: [80, 74, 10], b: [83, G, 13] }, { k: 'box', a: [48, 34, -14], b: [52, 70, 14], c: 'm-pad' }] },
    dips: { base: { w1: [104, 20], e1: 'l', l1: [12, -45], gw: 20, fw: 7 }, k: [{ h: [96, 14], t: 6 }, { h: [98, 33], t: 18 }], d: [1.3, 1.2], h: [.3, .4], parts: [{ k: 'seg', a: [82, 20, -20], b: [128, 20, -20], r: 1.8, c: 'm-metal' }, { k: 'seg', a: [82, 20, 20], b: [128, 20, 20], r: 1.8, c: 'm-metal' }, { k: 'seg', a: [86, 20, -20], b: [86, G, -20], r: 2.4 }, { k: 'seg', a: [86, 20, 20], b: [86, G, 20], r: 2.4 }, { k: 'seg', a: [124, 20, -20], b: [124, G, -20], r: 2.4 }, { k: 'seg', a: [124, 20, 20], b: [124, G, 20], r: 2.4 }] },
    bench_close: { base: Object.assign({ gw: 12 }, BENCH_BASE), k: [{ w1: { r: 'S', d: [4, -45] } }, { w1: { r: 'S', d: [12, -9] } }], d: [1.7, 1.1], parts: [...bench(38, 76, 84), { k: 'bar' }] },
    db_fly: { base: Object.assign({ gw: 16 }, BENCH_BASE), k: [{ a1: [180, 186], ab: -4 }, { a1: [180, 194], ab: -84 }], d: [1.2, 1.6], h: [.3, .4], parts: [...bench(38, 76, 84), ...dbBoth] },
    db_fly_incl: { base: { h: [96, 72], t: -58, f1: [132, 97], b1: 'u', gw: 16, fw: 15 }, k: [{ a1: [150, 156], ab: -4 }, { a1: [150, 162], ab: -82 }], d: [1.2, 1.6], h: [.3, .4], parts: [...incline(98, 79, 58, 52, 34), ...dbBoth] },
    pullover: { base: Object.assign({ gw: 4 }, BENCH_BASE), k: [{ a1: [176, 172] }, { a1: [260, 252] }], d: [1.7, 1.5], h: [.3, .4], parts: [...bench(38, 76, 84), { k: 'db1' }] },
    pushup_inc: { base: { fl: 40, w1: [126, 72], e1: 'l', f1: [26, 93], toe1: [29, 100], gw: 24, fw: 7 }, k: [{ line: { a: [26, 93], s: [121, 28] } }, { line: { a: [26, 93], s: [127, 56] } }], d: [1.5, 1.1], parts: bench(108, 72, 34) },
    pushup_knee: { mat: 1, base: { fl: 40, w1: [124, 97], e1: 'l', f1: [42, 74], b1: 'd', gw: 25, fw: 7 }, k: [{ line: { a: [64, 96], s: [121, 52] } }, { line: { a: [64, 96], s: [128, 79] } }], d: [1.5, 1.1] },
    row_db2: { base: { h: [88, 40], t: 68, f1: [100, 97], b1: 'r', e1: 'l', gw: 19, fw: 10 }, k: [{ w1: { r: 'S', d: [1, 45] } }, { w1: { r: 'S', d: [-21, 18] } }], d: [1, 1.5], h: [.2, .5], parts: dbBoth },
    straight_pull: { base: Object.assign({ gw: 12, fw: 10 }, STAND, { t: 18, h: [97, 33] }), k: [{ a1: [150, 152] }, { a1: [-6, -4] }], d: [1.3, 1.5], h: [.3, .4], parts: [{ k: 'seg', a: { j: 'Wm', d: [0, 0, -12] }, b: { j: 'Wm', d: [0, 0, 12] }, r: 1.8, c: 'm-metal' }, { k: 'cable', a: { j: 'Wm' }, b: [160, -44, 0] }, { k: 'disc', c: [160, -44, 0], r: 4, cl: 'm-frame', w: 3 }, ...column(168, -52, 0, 8)] },
    hyperext: { base: { h: [98, 44], l1: [-45, -45], fw: 8, gw: 10 }, k: [{ t: 128, a1: [-108, 32] }, { t: 45, a1: [-25, 115] }], d: [1.4, 1.4], h: [.3, .5], parts: [{ k: 'box', a: [93, 49, -12], b: [105, 56, 12], c: 'm-pad' }, { k: 'seg', a: [99, 56, 0], b: [80, G, 0], r: 2.6 }, { k: 'box', a: [40, 95, -10], b: [56, 98, 10] }, { k: 'seg', a: [54, 97, 0], b: [80, 97, 0], r: 2.2 }, { k: 'seg', a: [49, 86, -8], b: [49, 86, 8], r: 2.8, c: 'm-pad' }] },
    superman: { mat: 1, base: { h: [86, 92], fw: 7, gw: 12 }, k: [{ t: 90, a1: [90, 90], l1: [-90, -90] }, { t: 80, a1: [102, 102], l1: [-98, -98] }], d: [1.2, 1.4], h: [.3, .6] },
    goodmorning: { base: { f1: [100, 97], b1: 'r', w1: { r: 'S', d: [-5, -6] }, e1: 'd', fl: 75, fw: 10, gw: 25 }, k: [{ h: [99, 32], t: 0 }, { h: [92, 37], t: 78 }], d: [1.6, 1.3], parts: [{ k: 'bar', at: 'S', off: [-6, -6] }] },
    front_squat: { base: { f1: [100, 97], b1: 'r', w1: { r: 'S', d: [6, 0] }, e1: 'r', fw: 14, gw: 18 }, k: [{ h: [98, 33], t: 3 }, { h: [80, 68], t: 20 }], d: [1.6, 1.3], parts: [{ k: 'bar', at: 'S', off: [6, -2] }] },
    sumo: { base: { f1: [100, 97], b1: 'r', a1: [2, 2], gw: 4, fw: 20, ly: 28 }, k: [{ h: [99, 33], t: 3 }, { h: [90, 62], t: 18 }], d: [1.5, 1.3], parts: [{ k: 'kb', at: 'Wm', dy: 2 }] },
    leg_curl_lying: { base: { h: [92, 70], t: 90, w1: [130, 82], e1: 'd', fw: 9, gw: 16 }, k: [{ l1: [-90, -92] }, { l1: [-90, -168] }], d: [1.2, 1.6], h: [.3, .5], parts: [{ k: 'box', a: [50, 75, -12], b: [130, 81, 12], c: 'm-pad' }, { k: 'box', a: [62, 81, -4], b: [68, G, 4] }, { k: 'box', a: [116, 81, -4], b: [122, G, 4] }, { k: 'seg', a: { j: 'A1', d: [0, -4], z: -14 }, b: { j: 'A1', d: [0, -4], z: 14 }, r: 4, c: 'm-pad' }] },
    donkey: { mat: 1, base: { h: [72, 63], t: 90, w1: [108, 97], e1: 'l', l2: [0, -90], fw: 9, gw: 14 }, k: [{ l1: [0, -90] }, { l1: [-104, -186] }], d: [1.1, 1.4], h: [.3, .5] },
    crunch: { mat: 1, base: { h: [88, 92], f1: [116, 97], b1: 'u', w1: { r: 'Hd', d: [3, 2] }, e1: 'u', fw: 9, gw: 12 }, k: [{ t: -90 }, { t: -58 }], d: [1, 1.3], h: [.3, .5] },
    cable_crunch: { base: { h: [100, 63], l1: [0, -90], w1: { r: 'Hd', d: [4, 4] }, e1: 'd', fw: 8, gw: 6 }, k: [{ t: 18 }, { t: 98 }], d: [1.2, 1.4], h: [.3, .5], parts: [{ k: 'cable', a: { j: 'Wm' }, b: [166, -40, 0] }, { k: 'disc', c: [166, -40, 0], r: 4, cl: 'm-frame', w: 3 }, ...column(174, -50, 0, 8)] },
    russian: { base: { h: [100, 90], t: -40, l1: [118, 40], b1: 'u', a1: [62, 70], gw: 4, fw: 7 }, k: [{ tw: 38 }, { tw: -38 }], d: [.9, .9], h: [.2, .2], parts: [{ k: 'kb', at: 'Wm' }] },
    lying_legraise: { mat: 1, base: { h: [96, 93], t: -90, a1: [92, 92], fw: 7 }, k: [{ l1: [92, 92] }, { l1: [176, 176] }], d: [1.2, 1.5], h: [.3, .4] },
    hollow: { mat: 1, base: { h: [96, 92], fw: 7, gw: 10 }, k: [{ t: -74, l1: [104, 104], a1: [-74, -74] }, { t: -76, l1: [106, 106], a1: [-76, -76] }], d: [1.4, 1.4], h: [.3, .3] },
    pallof: { base: Object.assign({ fw: 12, gw: 4, e1: 'd' }, STAND), k: [{ w1: { r: 'S', d: [9, 14] } }, { w1: { r: 'S', d: [40, 14] } }], d: [1, 1.2], h: [.4, 1.2], parts: [{ k: 'cable', a: { j: 'Wm' }, b: [98, 14, 66] }, { k: 'disc', c: [98, 14, 66], r: 4, cl: 'm-frame', w: 3 }, ...column(98, -20, 72, 8)] },
    bicycle: { mat: 1, base: { h: [90, 92], t: -68, w1: { r: 'Hd', d: [3, 2] }, e1: 'u', fw: 8, gw: 12 }, k: [{ l1: [176, 96], l2: [104, 104] }, { l1: [104, 104], l2: [176, 96] }], d: [.8, .8], h: [.2, .2] },
    farmer: { base: { a1: [1, 1], gw: 18, fw: 8, b1: 'r' }, k: [{ h: [99, 33], t: 2, f1: [112, 97], f2: [88, 97] }, { h: [99, 32], t: 2, f1: [100, 95], f2: [100, 97] }, { h: [99, 33], t: 2, f1: [88, 97], f2: [112, 97] }, { h: [99, 32], t: 2, f1: [100, 97], f2: [100, 95] }], d: [.45, .45, .45, .45], h: [0, 0, 0, 0], ease: 'linear', parts: dbBoth },
    /* ---- Trapecio y antebrazo (rutina clásica) ---- */
    shrug: { base: Object.assign({ a1: [2, 2], gw: 13, fw: 9 }, STAND), k: [{ sg: 0 }, { sg: 7 }], d: [.9, 1.1], h: [.2, .8], parts: dbBoth },
    shrug_bb: { base: Object.assign({ a1: [6, 6], gw: 16, fw: 9 }, STAND), k: [{ sg: 0 }, { sg: 7 }], d: [.9, 1.1], h: [.2, .8], parts: [{ k: 'bar', len: 34, r: 8 }] },
    wrist_curl: { base: { h: [80, 63], t: 24, l1: [90, 0], fw: 10, gw: 9, e1: 'd' }, k: [{ w1: { r: 'H', d: [37, 3] } }, { w1: { r: 'H', d: [37, -4] } }], d: [.9, 1.1], h: [.2, .4], parts: [...seat(80), { k: 'db', at: ['W1', 'W2'] }] },
    curl_rev: { base: Object.assign({ gw: 16, fw: 9 }, STAND), k: [{ a1: [4, 6] }, { a1: [6, 140] }], d: [1.1, 1.6], parts: [{ k: 'bar', len: 34, r: 7 }] },
    /* ---- Ejercicios sin material y de equilibrio, cada uno con su propio movimiento ---- */
    towel_row: { base: { f1: [126, 97], b1: 'r', toe1: [135, 98], w1: [118, 8], e1: 'l', gw: 14, fw: 9 }, k: [{ line: { a: [126, 97], s: [73, 7.5] } }, { line: { a: [126, 97], s: [107.5, -5.3] }, fl: 30 }], d: [1, 1.5], h: [.2, .5], parts: [...DOORK(150, 14), { k: 'band', a: { j: 'W1' }, b: [148, 14, 2], r: 1.6, c: 'm-towel' }, { k: 'band', a: { j: 'W2' }, b: [148, 14, -2], r: 1.6, c: 'm-towel' }] },
    pushup_diamond: { mat: 1, base: { fl: 12, w1: [120, 97], e1: 'l', f1: [26, 91], toe1: [29, 100], gw: 3, fw: 7 }, k: [{ line: { a: [26, 91], s: [120, 51] } }, { line: { a: [26, 91], s: [124, 79] } }], d: [1.5, 1.1] },
    yt_raise: { mat: 1, base: { h: [86, 92], t: 87, l1: [-90, -90], hd: -6, fw: 7 }, k: [{ a1: [98, 98], ay: 40 }, { a1: [110, 110], ay: 40 }, { a1: [98, 98], ay: 88 }, { a1: [108, 108], ay: 88 }], d: [.9, .9, .9, .9], h: [.5, .2, .5, .2] },
    towel_curl: { base: { h: [99, 32], t: 0, f1: [112, 97], f2: [90, 97], b1: 'r', b2: 'r', gw: 7, fw: 9 }, k: [{ a1: [6, 22] }, { a1: [10, 132] }], d: [2, 1.6], h: [.4, .6], parts: [{ k: 'band', a: { j: 'W1' }, b: { j: 'A1', d: [6, 4, 0] }, r: 2, c: 'm-towel' }, { k: 'band', a: { j: 'W2' }, b: { j: 'A1', d: [6, 4, 0] }, r: 2, c: 'm-towel' }, { k: 'box', a: { j: 'A1', d: [-2, 2.6, -7] }, b: { j: 'A1', d: [14, 4, 7] }, c: 'm-towel' }] },
    chair_sit: { base: { b1: 'r', fw: 10, gw: 16 }, k: [{ h: [82, 63], t: 22, f1: [104, 97], a1: [62, 70] }, { h: [101, 32], t: 0, f1: [104, 97], a1: [70, 76] }], d: [1.4, 1.8], h: [.5, .5], parts: seat(80) },
    wall_pushup: { base: { w1: [149, 2], e1: 'd', f1: [80, 97], b1: 'r', toe1: [89, 98], fl: 40, gw: 22, fw: 9 }, k: [{ line: { a: [80, 97], s: [104.9, -3.9] } }, { line: { a: [80, 97], s: [131, 7] } }], d: [1.4, 1.2], h: [.3, .4], parts: WALL(150) },
    side_leg: { portrait: true, base: { h: [99, 32], t: 0, f2: [100, 97], b2: 'r', l1: [0, 0], w1: [123, 31], w2: [123, 31], e1: 'd', fw: 9, gw: 14 }, k: [{ la1: 2 }, { la1: 34 }], d: [1.2, 1.5], h: [.4, .6], parts: CHAIRF(122) },
    seated_knee_ext: { base: { h: [80, 63], t: -2, l2: [90, 0], a1: [4, 4], ab: 14, fw: 10, gw: 18 }, k: [{ l1: [90, 0] }, { l1: [90, 86] }], d: [1.3, 1.5], h: [.4, 1.2], parts: seat(80) },
    standing_curl: { base: { h: [99, 32], t: 2, f2: [100, 97], b2: 'r', w1: [123, 31], w2: [123, 31], e1: 'd', fw: 9, gw: 14 }, k: [{ l1: [0, 0] }, { l1: [4, -128] }], d: [1.2, 1.5], h: [.4, .6], parts: CHAIRF(122) },
    bridge_bw: { mat: 1, base: { f1: [116, 97], b1: 'u', a1: [92, 92], fw: 9 }, k: [{ h: [88, 92], t: -90 }, { h: [90, 72], t: -118 }], d: [1.1, 1.5], h: [.2, .6] },
    tandem: { portrait: true, base: { b1: 'r', b2: 'r', fw: 1.5, a1: [8, 10] }, k: [{ h: [100, 32], t: -1, f1: [106, 97], f2: [95, 97], ab: 18 }, { h: [101, 32.4], t: 1, f1: [106, 97], f2: [95, 97], ab: 24 }], d: [1.6, 1.6], h: [.3, .3] },
    single_leg: { portrait: true, base: { f2: [100, 97], b2: 'r', l1: [46, 2], w1: [123, 31], e1: 'd', a2: [6, 8], fw: 9, gw: 12 }, k: [{ h: [99, 32], t: -1 }, { h: [99.6, 32.3], t: 1, l1: [49, 6] }], d: [1.6, 1.6], h: [.3, .3], parts: CHAIRF(122) },
    heel_toe: { base: { h: [100, 32], t: 0, b1: 'r', b2: 'r', fw: 1.5, a1: [8, 12], ab: 20 }, k: [{ f1: [106, 97], f2: [95, 97] }, { f1: [100, 97], f2: [100.5, 90] }, { f1: [95, 97], f2: [106, 97] }, { f1: [100.5, 90], f2: [100, 97] }], d: [.7, .7, .7, .7], h: [.3, 0, .3, 0] },
    jumprope2: { ease: 'linear', base: { t: 0, b1: 'r', a1: [12, 46], ab: 20, fw: 7, gw: 18 }, k: [{ ra: 0, h: [99, 27], f1: [100, 92] }, { ra: 90, h: [99, 32], f1: [100, 97] }, { ra: 180, h: [99, 32], f1: [100, 97] }, { ra: 270, h: [99, 32], f1: [100, 97] }, { ra: 360, h: [99, 27], f1: [100, 92] }], d: [.14, .14, .14, .14, .001], h: [0, 0, 0, 0, 0], parts: [{ k: 'rope' }] },
    /* ---- Implementos de casa: ligas, fitball, balón medicinal, TRX, deslizadores, comba ---- */
    band_row: { mat: 1, base: { h: [78, 90], l1: [86, 86], fw: 9, gw: 16, e1: 'l', fl: 20 }, k: [{ t: 12, w1: { r: 'S', d: [42, 24] } }, { t: -4, w1: { r: 'S', d: [10, 22] } }], d: [1, 1.5], h: [.2, .5], parts: [{ k: 'band', a: { j: 'W1' }, b: { j: 'T1' } }, { k: 'band', a: { j: 'W2' }, b: { j: 'T2' } }] },
    band_press: { base: { h: [99, 33], t: 4, f1: [112, 97], f2: [86, 97], b1: 'r', fl: 45, e1: 'd', gw: 22, fw: 10 }, k: [{ w1: { r: 'S', d: [9, 11] } }, { w1: { r: 'S', d: [44, 9] } }], d: [1.2, 1.6], parts: [...DOOR(34, 6), { k: 'band', a: { j: 'W1' }, b: [36, 6, 20] }, { k: 'band', a: { j: 'W2' }, b: [36, 6, -20] }] },
    band_pulldown: { mat: 1, base: { h: [96, 66], t: 2, l1: [-5, -90], toe1: { r: 'A1', d: [-5, 4] }, fw: 9, gw: 24, fl: 20, e1: 'd' }, k: [{ a1: [174, 176] }, { w1: { r: 'S', d: [6, 4] } }], d: [1.3, 1.6], h: [.3, .4], parts: [...DOOR(124, -46), { k: 'band', a: { j: 'W1' }, b: [121, -46, 4] }, { k: 'band', a: { j: 'W2' }, b: [121, -46, -4] }] },
    band_facepull: { base: { h: [99, 32], t: -5, f1: [100, 97], b1: 'r', fw: 10, gw: 9 }, k: [{ a1: [90, 96], ay: 0 }, { a1: [88, 172], ay: 78 }], d: [1.2, 1.5], h: [.3, .5], parts: [...DOOR(154, -12), { k: 'band', a: { j: 'Wm' }, b: [151, -12, 0] }] },
    band_pullapart: { base: { h: [99, 32], t: 0, f1: [100, 97], b1: 'r', fw: 10, gw: 11 }, k: [{ a1: [88, 88], ay: 4 }, { a1: [88, 88], ay: 80 }], d: [1, 1.4], h: [.3, .4], parts: [{ k: 'band', a: { j: 'W1' }, b: { j: 'W2' }, r: 1.3 }] },
    band_curl: { base: { h: [99, 32], t: 0, f1: [100, 97], b1: 'r', gw: 17, fw: 9 }, k: [{ a1: [4, 6] }, { a1: [6, 150] }], d: [1.1, 1.6], parts: STANDBAND },
    band_pushdown: { base: { h: [99, 32], t: 7, f1: [100, 97], b1: 'r', gw: 7, fw: 10 }, k: [{ a1: [-8, 100] }, { a1: [-8, 3] }], d: [1.1, 1.5], h: [.3, .4], parts: [...DOOR(126, -48), { k: 'band', a: { j: 'Wm' }, b: [123, -48, 0] }, { k: 'seg', a: { j: 'Wm', d: [0, 0, -5] }, b: { j: 'Wm', d: [0, 0, 5] }, r: 1.6, c: 'm-band' }] },
    band_ohp: { base: { h: [99, 32], t: 0, f1: [100, 97], b1: 'r', fl: 70, e1: 'd', gw: 21, fw: 9 }, k: [{ w1: { r: 'S', d: [6, -3] } }, { w1: { r: 'S', d: [2, -45] } }], d: [1.2, 1.6], parts: STANDBAND },
    band_lateral: { base: { h: [99, 32], t: 6, f1: [100, 97], b1: 'r', fw: 9 }, k: [{ a1: [0, 6], ab: 8 }, { a1: [0, 6], ab: 80 }], d: [1.2, 1.6], h: [.3, .4], parts: STANDBAND },
    band_pallof: { base: { h: [99, 32], t: 0, f1: [100, 97], b1: 'r', fw: 12, gw: 4, e1: 'd' }, k: [{ w1: { r: 'S', d: [9, 14] } }, { w1: { r: 'S', d: [40, 14] } }], d: [1, 1.2], h: [.4, 1.2], parts: [{ k: 'box', a: [94, 7, 66], b: [102, 21, 70], c: 'm-frame' }, { k: 'band', a: { j: 'Wm' }, b: [98, 14, 66] }] },
    band_rdl: { base: { f1: [100, 97], b1: 'r', a1: [0, 0], fw: 9, gw: 13 }, k: [{ h: [99, 32], t: 0 }, { h: [88, 40], t: 78 }], d: [1.8, 1.3], parts: STANDBAND },
    band_walk: { base: { h: [97, 44], t: 18, f1: [100, 97], b1: 'r', w1: { r: 'S', d: [14, 24] }, e1: 'd', gw: 4, fw: 8 }, k: [{ la1: 5, la2: 5 }, { la1: 18, la2: 11 }], d: [.8, .8], h: [.2, .2], parts: MINI() },
    band_bridge: { mat: 1, base: { f1: [116, 97], b1: 'u', a1: [92, 92], fw: 9, la: 9 }, k: [{ h: [88, 92], t: -90 }, { h: [90, 72], t: -118 }], d: [1.1, 1.5], h: [.2, .6], parts: MINI() },
    ball_curl: { mat: 1, base: { b1: 'u', a1: [92, 92], fw: 8, gw: 12 }, k: [{ h: [92, 77], t: -108, hd: 18, f1: [154, 63] }, { h: [88, 69], t: -122, hd: 32, f1: [130, 63] }], d: [1.3, 1.5], h: [.3, .5], parts: [{ k: 'ball', at: 'Am', off: [4, 19, 0], r: 18 }] },
    ball_crunch: { base: { h: [100, 60], f1: [134, 97], b1: 'u', w1: { r: 'Hd', d: [3, 2] }, e1: 'u', fw: 9, gw: 12 }, k: [{ t: -95 }, { t: -60 }], d: [1, 1.3], h: [.3, .5], parts: [{ k: 'ball', c: [92, 83, 0], r: 17 }] },
    ball_plank: { mat: 1, base: { e1: 'd', f1: [26, 92], toe1: [29, 100], gw: 12, fw: 7 }, k: [{ line: { a: [26, 92], s: [124, 42] }, w1: [146, 66] }, { line: { a: [26, 92], s: [126, 42] }, w1: [149, 66] }], d: [1.6, 1.6], parts: [{ k: 'ball', c: [136, 83, 0], r: 17 }] },
    ball_slam: { base: { f1: [100, 97], b1: 'r', fw: 12, gw: 8 }, k: [{ h: [99, 30], t: -4, a1: [178, 180] }, { h: [84, 60], t: 70, a1: [10, 10] }], d: [.5, 1.1], h: [.3, .3], parts: [{ k: 'mball', at: 'Wm', r: 7 }] },
    ball_russian: { base: { h: [100, 90], t: -40, l1: [118, 40], b1: 'u', a1: [62, 70], gw: 6, fw: 7 }, k: [{ tw: 38 }, { tw: -38 }], d: [.9, .9], h: [.2, .2], parts: [{ k: 'mball', at: 'Wm', r: 6.5 }] },
    ball_goblet: { base: { f1: [100, 97], b1: 'r', w1: { r: 'S', d: [10, 13] }, e1: 'd', fw: 13, gw: 7 }, k: [{ h: [98, 33], t: 3 }, { h: [80, 70], t: 22 }], d: [1.6, 1.3], parts: [{ k: 'mball', at: 'Wm', off: [3, -1, 0], r: 7 }] },
    trx_row: { base: { w1: [80, 45], e1: 'd', f1: [170, 95], b1: 'u', toe1: [167, 86], gw: 26, fw: 8 }, k: [{ line: { a: [170, 95], s: [66.4, 88] }, fl: 0 }, { line: { a: [170, 95], s: [73, 58] }, fl: 62 }], d: [1, 1.5], h: [.2, .5], parts: TRX(100, -28) },
    trx_squat: { base: { f1: [100, 97], b1: 'r', fw: 14, gw: 16 }, k: [{ h: [98, 33], t: 4, a1: [96, 98] }, { h: [77, 68], t: 36, a1: [112, 114] }], d: [1.6, 1.3], parts: TRX(200, -50) },
    slide_curl: { mat: 1, base: { b1: 'u', a1: [92, 92], fw: 9 }, k: [{ h: [90, 73], t: -116.6, hd: 26.6, f1: [120, 97] }, { h: [94, 85], t: -97.6, hd: 7.6, f1: [158, 97] }], d: [1.4, 1.5], h: [.3, .4], parts: [{ k: 'slider', at: 'A1' }, { k: 'slider', at: 'A2' }] },
    slide_lunge: { base: { a1: [0, 0], b1: 'r', b2: 'r', fw: 8 }, k: [{ h: [99, 32], t: 0, f1: [100, 97], f2: [100, 97], toe2: [109, 98] }, { h: [72, 62], t: 4, f1: [100, 97], f2: [46, 93], toe2: [54, 100] }], d: [1.3, 1.3], parts: [{ k: 'slider', at: 'T2' }] },
    jumprope: { base: { t: 0, f1: [100, 97], b1: 'r', a1: [14, 40], ab: 22, fw: 7, gw: 18 }, k: [{ h: [99, 32], toe1: [109, 98] }, { h: [99, 26], f1: [100, 91], toe1: [108, 95] }], d: [.22, .22], h: [0, 0], parts: [{ k: 'band', a: { j: 'W1' }, b: [96, 100.5, 22], r: .7, c: 'm-rope' }, { k: 'band', a: [96, 100.5, 22], b: [96, 100.5, -22], r: .7, c: 'm-rope' }, { k: 'band', a: [96, 100.5, -22], b: { j: 'W2' }, r: .7, c: 'm-rope' }] },
    air_squat: { base: { f1: [100, 97], b1: 'r', a1: [82, 86], fw: 14, gw: 18 }, k: [{ h: [98, 33], t: 6 }, { h: [77, 68], t: 40 }], d: [1.6, 1.3] },
    thruster: { base: { fl: 60, f1: [100, 97], b1: 'r', e1: 'd', fw: 13, gw: 21 }, k: [{ h: [80, 68], t: 22, w1: { r: 'S', d: [6, -2] } }, { h: [99, 32], t: 0, w1: { r: 'S', d: [2, -45] } }], d: [1.2, 1.2], h: [.2, .4], parts: dbBoth },
    /* ---- Básicos con peso corporal ---- */
    knee_plank: { mat: 1, base: { w1: [154, 96], e1: 'd', f1: [42, 77], b1: 'd', gw: 13, fw: 7 }, k: [{ line: { a: [64, 96], s: [131.9, 72] } }, { line: { a: [64, 96], s: [131.5, 70.6] } }], d: [1.6, 1.6] },
    wall_sit: { base: { h: [80, 65], f1: [114, 97], b1: 'r', a1: [3, 3], fw: 10, gw: 16 }, k: [{ t: 0 }, { t: 1, h: [80, 65.4] }], d: [1.6, 1.6], parts: [{ k: 'box', a: [66, -22, -34], b: [70, G, 34], c: 'm-frame', bias: -80 }] },
    bird_dog: { mat: 1, base: { h: [72, 63], t: 72, w2: [108, 97], e1: 'l', e2: 'l', l1: [0, -90], fw: 9, gw: 14 }, k: [{ w1: [108, 97], l2: [0, -90] }, { w1: [155, 49], l2: [-91, -91] }], d: [1.4, 1.4], h: [.3, .8] },
    high_knees: { base: { h: [99, 32], t: 0, fw: 9, gw: 16 }, k: [{ l1: [86, 4], l2: [0, 0], a1: [-30, 40], a2: [30, 110] }, { l1: [0, 0], l2: [86, 4], a1: [30, 110], a2: [-30, 40] }], d: [.7, .7], h: [.15, .15] },
    jacks: { base: { t: 0, l1: [0, 0], a1: [0, 0], fw: 8, gw: 15 }, k: [{ h: [100, 32], la: 2, ab: 6 }, { h: [100, 36], la: 20, ab: 166 }], d: [.45, .45], h: [.08, .08] },
    step_jacks: { base: { t: 0, l1: [0, 0], a1: [0, 0], fw: 8, gw: 15 }, k: [{ h: [100, 32], la1: 0, la2: 0, ab: 6 }, { h: [100, 33.5], la1: 22, la2: 0, ab: 164 }, { h: [100, 32], la1: 0, la2: 0, ab: 6 }, { h: [100, 33.5], la1: 0, la2: 22, ab: 164 }], d: [.6, .6, .6, .6], h: [.1, .2, .1, .2] },
  };
  // pose "de pie" que faltaba en treadmill frames (toe por defecto)
  // Versiones sin material (peso corporal): mismo movimiento, sin mancuernas ni máquina
  const noParts = (id, extra) => Object.assign({}, AD[id], { parts: [] }, extra || {});
  AD.lunge_bw = noParts('lunge'); AD.calf_bw = noParts('calf'); AD.walk = noParts('treadmill');
  AD.sldl_bw = noParts('sldl', { base: Object.assign({}, AD.sldl.base, { a1: [6, 6] }) });
  AD.bulgarian_bw = Object.assign({}, AD.bulgarian, { parts: AD.bulgarian.parts.filter(q => q.k !== 'db') });
  AD.pike = { mat: 1, base: { w1: [132, 97], e1: 'l', f1: [76, 96], b1: 'r', toe1: [80, 99], fl: 30, gw: 22, fw: 9, hd: 10 }, k: [{ h: [64, 31], t: 125 }, { h: [86.5, 36.7], t: 145 }], d: [1.5, 1.2], h: [.2, .3] };
  AD.climber_slide = Object.assign({}, AD.climber, { d: [.5, .5], h: [.5, .5], parts: [{ k: 'slider', at: 'T1' }, { k: 'slider', at: 'T2' }] });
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
  /* Esqueleto proyectado + equipo dibujado, para otros estilos de monigote */
  function rig(A, time, view) {
    const p = poseAt(A, time); const C = cam(view); const B = A.custom ? A.custom(p) : lift(p);
    const J = {}; for (const k of Object.keys(B)) if (Array.isArray(B[k]) && B[k].length === 3 && k !== 'f') J[k] = proj(B[k], C);
    // Pesos en la mano (mancuernas, pesas rusas y barras sujetas con las manos) aparte, para dibujarlos encima de cada mano
    const parts = [], over = [], hand = { 1: [], 2: [], m: [] };
    for (const part of A.parts) {
      if (part.c === 'm-mat' && (view === 'f' || view === 'b')) continue;
      if (part.k === 'db' || part.k === 'dbn') { for (const j of [].concat(part.at || ['W1', 'W2'])) partPrims(Object.assign({}, part, { at: j }), B, j === 'W1' ? hand[1] : j === 'W2' ? hand[2] : hand.m); continue; }
      if ((part.k === 'kb' || part.k === 'bar' || part.k === 'zbar' || part.k === 'mball' || part.k === 'db1') && (!part.at || part.at === 'Wm')) { partPrims(part, B, hand.m); continue; }
      partPrims(part, B, part.top ? over : parts);
    }
    const fa = proj(p3(B.Hd, [B.f[0] * 10, B.f[1] * 10, B.f[2] * 10]), C);
    const ground = A.ground ? proj([B.Am[0], G + 1, B.Am[2]], C) : null;
    const hs = k => hand[k].length ? draw(project(hand[k], C, B)) : '';
    return { J, face: [(fa[0] - J.Hd[0]) / 10, (fa[1] - J.Hd[1]) / 10, (fa[2] - J.Hd[2]) / 10], parts: draw(project(parts, C, B)), over: over.length ? draw(project(over, C, B)) : '', hand: { 1: hs(1), 2: hs(2), m: hs('m') }, ground, K };
  }

  /* ---------- Pictograma (estilo por defecto de los ejercicios) ----------
     Cuerpo macizo de un color con forma: torso en V (hombre) o cintura marcada y cadera (mujer),
     muslos, gemelos y hombros; el lado lejano más apagado. Usa el mismo esqueleto que la figura 3D. */
  const PIC = (() => {
    const P = p => `${f1(p[0])} ${f1(p[1])}`;
    const mid = (a, b, k = .5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (a[2] + b[2]) / 2];
    const disc = (c, r) => `M${f1(c[0] - r)} ${f1(c[1])}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`;
    function cap(a, b, ra, rb) {
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || .001;
      if (d <= Math.abs(ra - rb) + .01) return disc(ra > rb ? a : b, Math.max(ra, rb));
      const ux = dx / d, uy = dy / d, k = (ra - rb) / d, s = Math.sqrt(Math.max(0, 1 - k * k));
      const nx = k * ux - s * uy, ny = k * uy + s * ux, mx = k * ux + s * uy, my = k * uy - s * ux;
      const q = [[a[0] + nx * ra, a[1] + ny * ra], [b[0] + nx * rb, b[1] + ny * rb], [b[0] + mx * rb, b[1] + my * rb], [a[0] + mx * ra, a[1] + my * ra]];
      return `M${q.map(P).join('L')}Z` + disc(a, ra) + disc(b, rb);
    }
    // Cada subtrazado en su propio <path> para que las piezas se sumen sin huecos
    const paths = (cls, d) => d.split(/(?=M)/).map(x => `<path class="${cls}" d="${x}"/>`).join('');
    // Contorno por pieza (brazo, pierna, tronco, cabeza): primero el borde y encima el relleno,
    // así se marca la silueta de cada extremidad sin rayas por dentro.
    const lay = (cls, d) => `<path class="po" d="${d}"/>` + paths(cls, d);
    function body(R, W) {
      const J = R.J; const d1 = J.P1[2] + J.R1[2], d2 = J.P2[2] + J.R2[2]; const [far, near] = d1 < d2 ? [1, 2] : [2, 1];
      // De frente o de espaldas los dos lados están a la misma distancia: ambos claros y los brazos por delante del tronco
      const flat = Math.abs(d1 - d2) < 8, fc = flat ? 'pb' : 'pf';
      const k = W ? .9 : 1;
      const seg = (a, b, ra, rb, t0 = .04, t1 = .96) => cap(mid(a, b, t0), mid(a, b, t1), ra, rb);
      const leg = i => { const P0 = J['P' + i], K = J['K' + i], A = J['A' + i], T = J['T' + i];
        return seg(P0, K, (W ? 7 : 6.6) * k, 4.3 * k, 0, .95) + seg(mid(P0, K, .1), mid(P0, K, .55), (W ? 7.4 : 7) * k, 6 * k, 0, 1) +
          seg(K, A, 4.1 * k, 2.6 * k, .06, 1) + seg(mid(K, A, .14), mid(K, A, .5), 4.8 * k, 3.9 * k, 0, 1) + seg(A, T, 2.6 * k, 2 * k, 0, 1); };
      const arm = i => { const R0 = J['R' + i], E = J['E' + i], Wr = J['W' + i];
        return seg(R0, E, (W ? 4.4 : 5.2) * k, 3.1 * k, 0, .94) + seg(R0, mid(R0, E, .4), (W ? 4.8 : 5.8) * k, 4.2 * k, 0, 1) +
          seg(E, Wr, 3.3 * k, 2.2 * k, .07, 1) + seg(mid(E, Wr, .1), mid(E, Wr, .45), 3.6 * k, 3 * k, 0, 1) + disc(Wr, 2.3 * k); };
      const Hn = R.hand || { 1: '', 2: '', m: '' }, inHand = k => Hn[k] ? `</g>${Hn[k]}<g class="pc ${W ? 'w' : 'm'}">` : '';
      let s = lay(fc, leg(far)) + (flat ? lay(fc, leg(near)) : lay(fc, arm(far)) + inHand(far));
      const Hm = mid(J.P1, J.P2), Sm = mid(J.R1, J.R2);
      const out = (p, c, d) => { const v = [p[0] - c[0], p[1] - c[1]], n = Math.hypot(...v) || 1; return [p[0] + v[0] / n * d, p[1] + v[1] / n * d]; };
      const sh1 = out(J.R1, Sm, (W ? 3 : 5) * k), sh2 = out(J.R2, Sm, (W ? 3 : 5) * k), hp1 = out(J.P1, Hm, (W ? 6.4 : 4.4) * k), hp2 = out(J.P2, Hm, (W ? 6.4 : 4.4) * k);
      const wa = (a, b) => { const m = mid(a, b, W ? .6 : .55), c = mid(Hm, Sm, W ? .4 : .45), f = W ? .34 : .2; return [m[0] + (c[0] - m[0]) * f, m[1] + (c[1] - m[1]) * f]; };
      const w1 = wa(hp1, sh1), w2 = wa(hp2, sh2); const q = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const torso = `M${P(sh1)}Q${P(q(w1, sh1, .5))} ${P(w1)}Q${P(q(w1, hp1, .6))} ${P(hp1)}L${P(hp2)}Q${P(q(w2, hp2, .6))} ${P(w2)}Q${P(q(w2, sh2, .5))} ${P(sh2)}Z`;
      const ch = W ? 2.2 : 3.2;
      s += lay('pb', torso + cap(mid(Hm, Sm, .12), mid(Hm, Sm, .9), (W ? 6.2 : 6.6) * k, (W ? 7.6 : 9.4) * k) + cap(mid(Hm, Sm, .62), mid(Hm, Sm, .86), ch * k + 5, ch * k + 4) +
        cap(J.R1, J.R2, (W ? 4.6 : 5.6) * k, (W ? 4.6 : 5.6) * k) + cap(J.P1, J.P2, (W ? 7.2 : 6) * k, (W ? 7.2 : 6) * k) + cap(mid(J.S, J.Hd, .05), mid(J.S, J.Hd, .42), 3.1 * k, 2.8 * k));
      // Cabeza (un poco separada del cuello) y coleta en la mujer
      const Hc = mid(J.S, J.Hd, 1.06), r = 7.2 * (W ? .95 : 1);
      if (W) { const H = J.Hd, up = [H[0] - J.S[0], H[1] - J.S[1]], ul = Math.hypot(...up) || 1, u = [up[0] / ul, up[1] / ul], b = [-R.face[0], -R.face[1]];
        const base = [Hc[0] + b[0] * r * .9 + u[0] * r * .35, Hc[1] + b[1] * r * .9 + u[1] * r * .35], tip = [base[0] + b[0] * r * .7 - u[0] * r * 1.5, base[1] + b[1] * r * .7 - u[1] * r * 1.5];
        const pd = `M${P(base)}Q${P([base[0] + b[0] * r * 1.1, base[1] + b[1] * r * 1.1])} ${P(tip)}`;
        s += `<path class="ph po" d="${pd}" stroke-width="${f1(r * .62 + 3)}"/><path class="ph" d="${pd}" stroke-width="${f1(r * .62)}"/>` + lay('pb', disc(base, r * .34)); }
      s += lay('pb', disc(Hc, r));
      s += flat ? lay('pb', arm(far)) + lay('pb', arm(near)) + inHand(far) + inHand(near) + inHand('m') : lay('pb', leg(near)) + lay('pb', arm(near)) + inHand(near) + inHand('m');
      return s;
    }
    return { body };
  })();
  function picFrame(A, time, view) {
    const R = rig(A, time, view);
    const g = R.ground && !(A.parts.some(q => q.c === 'm-mat') && view !== 'f' && view !== 'b') ? `<ellipse cx="${f1(R.ground[0])}" cy="${f1(R.ground[1])}" rx="34" ry="${f1(34 * ((typeof C !== 'undefined' && C.k) || K) + 1.5)}" class="floor"/>` : '';
    return g + R.parts + `<g class="pc ${ST.female ? 'w' : 'm'}">${PIC.body(R, ST.female)}</g>` + R.over;
  }
  return { _solve: solve, _lift: lift, _poseAt: poseAt, setStyle, ST, mount, start, svg, setView, rig, has: id => !!AD[id], ids: () => Object.keys(AD), get, frame, viewBox, VIEWS };
})();
