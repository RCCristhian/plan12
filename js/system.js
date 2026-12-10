/*
 * StatUp · El Sistema: experiencia, niveles, rangos, estadísticas, misiones
 * diarias, jefe semanal, títulos y rival "Sombra".
 * Todo se calcula a partir de los datos guardados (sesiones, hábitos, pesajes
 * y recompensas reclamadas), así nunca se desincroniza.
 */
"use strict";
const SYS = (() => {
  const RANKS = [
    { r: 'E', min: 1, n: 'Despertado', c: '#8EA0C2' },
    { r: 'D', min: 6, n: 'Aprendiz', c: '#3DF5A8' },
    { r: 'C', min: 11, n: 'Guerrero', c: '#3EC6FF' },
    { r: 'B', min: 18, n: 'Élite', c: '#A97BFF' },
    { r: 'A', min: 26, n: 'Campeón', c: '#FF8A3D' },
    { r: 'S', min: 36, n: 'Leyenda', c: '#FFC83D' },
  ];
  const need = l => 100 + 25 * (l - 1);
  function levelOf(xp) { let l = 1, r = Math.max(0, xp); while (r >= need(l)) { r -= need(l); l++; } return { level: l, into: Math.round(r), need: need(l), pct: r / need(l) }; }
  const rankOf = l => [...RANKS].reverse().find(x => l >= x.min);
  const nextRank = l => RANKS.find(x => x.min > l) || null;

  const BOSSES = [
    { n: 'Golem de Hierro', k: 'golem', t: 'Rompe-hierro' }, { n: 'Lobo de Sombra', k: 'wolf' }, { n: 'Serpiente de Escarcha', k: 'snake' },
    { n: 'Guardián del Umbral', k: 'guard', t: 'Cruza-umbrales' }, { n: 'Ogro de Piedra', k: 'golem' }, { n: 'Halcón Carmesí', k: 'bird' },
    { n: 'Caballero Hueco', k: 'guard' }, { n: 'Hidra del Pantano', k: 'snake', t: 'Domador de hidras' }, { n: 'Titán de Lava', k: 'golem' },
    { n: 'Rey Lobo', k: 'wolf' }, { n: 'Dragón Celeste', k: 'bird', t: 'Matadragones' }, { n: 'Monarca de las Sombras', k: 'guard', t: 'Monarca' },
  ];

  /* ---------- utilidades sobre S ---------- */
  /* Cardio registrado a mano (tipo CARDIO): no cuenta como sesión del plan; solo suma XP, resistencia y racha */
  /* Pesajes que cuentan: 1 por semana (el lunes en ayunas). Las medidas (cintura…) no suman nada */
  const WEIGH_PER_WEEK = 1;
  function weekKey(d) { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t.toISOString().slice(0, 10); }
  function weighCount(S) { const per = {}; for (const d of Object.keys(S.body || {})) if (S.body[d] && S.body[d].w) { const k = weekKey(d); per[k] = Math.min(WEIGH_PER_WEEK, (per[k] || 0) + 1); } return Object.values(per).reduce((a, b) => a + b, 0); }
  const allSess = S => Object.values(S.sessions || {});
  const sessions = S => allSess(S).filter(s => s.type !== 'CARDIO');
  const cardioLogs = S => allSess(S).filter(s => s.type === 'CARDIO' && s.cardio);
  const cardioMin = c => Math.max(0, +(c && c.min) || 0);
  function cardioRES(s) { const c = s.cardio || {}; return Math.max(1, Math.round(cardioMin(c) / 15 * ([1, 1.5, 2][(c.int || 2) - 1] || 1.5))); }
  function cardioXP(s) { const c = s.cardio || {}; return 20 + Math.min(40, Math.round(cardioMin(c) * ([.6, .8, 1][(c.int || 2) - 1] || .8))); }
  const water = h => (h ? (typeof h.agua === 'number' ? h.agua : (h.agua ? 8 : 0)) : 0);
  const protTarget = S => +(S.profile && S.profile.protein) || 150;
  const stepsGoal = S => +(S.profile && S.profile.stepsGoal) || 7000;
  const protG = (S, h) => h ? (h.protG != null ? +h.protG : (h.prot ? protTarget(S) : 0)) : 0;
  const sleepH = h => h ? (typeof h.sueno === 'number' ? h.sueno : (h.sueno ? 7.5 : 0)) : 0;
  const steps = (S, h) => h ? (h.steps != null ? +h.steps : (h.pasos ? stepsGoal(S) : 0)) : 0;
  const protOk = (S, h) => protG(S, h) >= protTarget(S);
  const sleepOk = h => sleepH(h) >= 7;
  const stepsOk = (S, h) => steps(S, h) >= stepsGoal(S);
  const habitsOk = (S, h) => [protOk(S, h), sleepOk(h), stepsOk(S, h)].filter(Boolean).length;
  function setsDone(s) { return (s.items || []).reduce((a, it) => a + (it.sets || []).filter(x => x.done).length, 0); }
  function loadUps(s) { return (s.items || []).filter(it => it.res && it.res.verdict === 'load_up').length; }
  /* superaste lo que marcaba el plan: más carga, o más reps con al menos la misma carga, en alguna serie efectiva */
  function beatPlan(s) {
    return (s.items || []).some(it => {
      if (it.res && it.res.verdict === 'load_up') return true;
      const p = it.presc || {}, pl = +p.load || 0, pt = +p.target || 0;
      return (it.sets || []).some(x => x.done && !x.warm && +x.reps > 0 &&
        ((+x.load || 0) > pl + 1e-9 || (pt > 0 && +x.reps > pt && (+x.load || 0) >= pl - 1e-9)));
    });
  }
  function sessionXP(s) {
    if (s.items && s.items.length) return 80 + 3 * setsDone(s) + ((s.summary && s.summary.comp >= 1) ? 20 : 0) + 10 * loadUps(s);
    if (s.type === 'CARDIO') return cardioXP(s);
    if (s.cond) return 70 + Math.min(30, (s.cond.rounds || 0) * 3);
    return 60;
  }
  function habitXP(S, h) { if (!h) return 0; const w = Math.min(8, water(h)); return w * 2 + (w >= 8 ? 10 : 0) + habitsOk(S, h) * 8; }

  /* ---------- misiones diarias ---------- */
  function dailyMissions(S, date, ctx) {
    const h = (S.habits || {})[date] || {};
    const type = ctx.typeOn(date);
    const doneToday = sessions(S).some(s => s.date === date);
    const list = [];
    const today = sessions(S).filter(s => s.date === date);
    const str = today.find(s => s.items && s.items.length);
    const full = str ? str.items.every(it => (it.sets || []).length && it.sets.every(x => x.done)) : today.length > 0;
    const prog = str ? (() => { let n = 0, t = 0; str.items.forEach(it => (it.sets || []).forEach(x => { t++; if (x.done) n++; })); return t ? n / t : 0; })() : null;
    if (type && type !== 'REST') {
      list.push({ id: 'train', icon: 'sword', n: 'Misión principal', d: `Completa ${ctx.name(type)}`, xp: 50, done: doneToday });
      list.push({ id: 'full', icon: 'flame', n: 'Sin rendirse', d: 'Termina la sesión sin saltarte ninguna serie', xp: 25, done: doneToday && full, prog: doneToday ? prog : null });
      list.push({ id: 'push', icon: 'up', n: 'Más allá del límite', d: 'Sube de carga o de repeticiones en un ejercicio', xp: 25, done: today.some(s => beatPlan(s)) });
    } else {
      list.push({ id: 'rest', icon: 'moon', n: 'Día de descanso', d: 'Hoy toca recuperar: el músculo crece descansando', xp: 20, done: true });
      if (doneToday) list.push({ id: 'extra', icon: 'sword', n: 'Entreno extra', d: 'Entrenaste en tu día libre', xp: 30, done: true });
    }
    if (h.steps != null) list.push({ id: 'steps', icon: 'shoe', n: 'Movimiento', d: `${steps(S, h).toLocaleString('es')} de ${stepsGoal(S).toLocaleString('es')} pasos (sincronizado)`, xp: 15, done: stepsOk(S, h), prog: Math.min(1, steps(S, h) / stepsGoal(S)) });
    const claimed = ((S.sys && S.sys.claims) || {})[date] || {};
    list.forEach(m => m.claimed = !!claimed[m.id]);
    const allDone = list.every(m => m.done);
    return { list, allDone, bonusClaimed: !!claimed._all, bonusXP: 50 };
  }

  /* ---------- jefe semanal ---------- */
  function boss(S, w, ctx) {
    const b = BOSSES[(Math.max(1, w) - 1) % BOSSES.length];
    const planned = ctx.planned();
    const done = new Set(sessions(S).filter(s => s.week === w).map(s => s.type)).size;
    const hp = planned * 100, dmg = Math.min(hp, done * 100);
    const defeated = planned > 0 && done >= planned;
    const claimed = !!(((S.sys || {}).bosses || {})[w]);
    return Object.assign({}, b, { w, hp, dmg, left: hp - dmg, pct: hp ? dmg / hp : 0, done, planned, defeated, claimed, xp: 200 });
  }

  /* ---------- racha ---------- */
  function streak(S, ctx) {
    const st = S.profile.start; if (!st) return { cur: 0, best: 0 };
    const today = ctx.today(); let d = st, run = 0, best = 0, cur = 0;
    const byDate = new Set(allSess(S).map(s => s.date));
    while (d <= today) {
      const h = (S.habits || {})[d] || {};
      const habits = habitsOk(S, h) + (water(h) >= 8 ? 1 : 0);
      const ok = byDate.has(d) || ctx.typeOn(d) === 'REST' || habits >= 3;
      if (ok) { run++; best = Math.max(best, run); } else if (d !== today) run = 0;
      d = ctx.addDays(d, 1);
    }
    cur = run; return { cur, best };
  }

  /* ---------- títulos (logros) ---------- */
  const ACH = [
    { id: 'first', n: 'Despertar', d: 'Completa tu primera sesión', icon: 'bolt', t: c => c.total >= 1 },
    { id: 's10', n: 'Constante', d: '10 sesiones completadas', icon: 'sword', t: c => c.total >= 10 },
    { id: 's25', n: 'Veterano', d: '25 sesiones completadas', icon: 'shield', t: c => c.total >= 25 },
    { id: 's50', n: 'Imparable', d: '50 sesiones completadas', icon: 'crown', t: c => c.total >= 50 },
    { id: 'week', n: 'Semana perfecta', d: 'Todas las sesiones de una semana', icon: 'star', t: c => c.perfectWeeks >= 1 },
    { id: 'boss1', n: 'Semana completa', d: 'Consigue tu primera recompensa semanal', icon: 'skull', t: c => c.bosses >= 1 },
    { id: 'boss4', n: 'Constancia de hierro', d: 'Consigue 4 recompensas semanales', icon: 'skull', t: c => c.bosses >= 4 },
    { id: 'pr1', n: 'Rompe-límites', d: 'Sube de carga por primera vez', icon: 'up', t: c => c.loadUps >= 1 },
    { id: 'pr10', n: 'Más allá', d: 'Sube de carga 10 veces', icon: 'up', t: c => c.loadUps >= 10 },
    { id: 'week4', n: 'Disciplina de hierro', d: '4 semanas perfectas', icon: 'star', t: c => c.perfectWeeks >= 4 },
    { id: 'streak7', n: 'Llama viva', d: 'Racha de 7 días', icon: 'flame', t: c => c.best >= 7 },
    { id: 'streak30', n: 'Fuego eterno', d: 'Racha de 30 días', icon: 'flame', t: c => c.best >= 30 },
    { id: 'scale', n: 'Ojo del Sistema', d: '12 pesajes registrados', icon: 'eye', t: c => c.weighs >= 12 },
    { id: 'tests', n: 'Evaluado', d: 'Haz las pruebas iniciales', icon: 'eye', t: c => c.tests0 },
    { id: 'rankD', n: 'Rango D', d: 'Alcanza el rango D', icon: 'rank', t: c => c.level >= 6 },
    { id: 'rankC', n: 'Rango C', d: 'Alcanza el rango C', icon: 'rank', t: c => c.level >= 11 },
    { id: 'rankB', n: 'Rango B', d: 'Alcanza el rango B', icon: 'rank', t: c => c.level >= 18 },
    { id: 'rankA', n: 'Rango A', d: 'Alcanza el rango A', icon: 'rank', t: c => c.level >= 26 },
    { id: 'rankS', n: 'Rango S', d: 'Alcanza el rango S', icon: 'crown', t: c => c.level >= 36 },
    { id: 'end', n: 'Superviviente', d: 'Termina las 12 semanas', icon: 'crown', t: c => c.week >= 13 },
  ];

  /* ---------- todo junto ---------- */
  function compute(S, ctx) {
    const ss = sessions(S);
    let xp = 0; const parts = { sesiones: 0, habitos: 0, pesajes: 0, misiones: 0, recompensas: 0, pruebas: 0 };
    for (const s of ss) parts.sesiones += sessionXP(s);
    const cl = cardioLogs(S); parts.cardio = 0; for (const s of cl) parts.cardio += cardioXP(s);
    for (const d of Object.keys(S.habits || {})) parts.habitos += habitXP(S, S.habits[d]);
    parts.pesajes = 5 * weighCount(S);
    const claims = (S.sys && S.sys.claims) || {};
    for (const d of Object.keys(claims)) for (const k of Object.keys(claims[d])) parts.misiones += +claims[d][k] || 0;
    const bosses = (S.sys && S.sys.bosses) || {};
    parts.recompensas = Object.keys(bosses).length * 200;
    for (const k of ['w0', 'w12']) if (S.tests && S.tests[k] && Object.keys(S.tests[k]).length >= 5) parts.pruebas += 50;
    xp = Object.values(parts).reduce((a, b) => a + b, 0);
    const lv = levelOf(xp), rank = rankOf(lv.level);
    const strength = ss.filter(s => s.items && s.items.length).length, cardio = ss.length - strength;
    const lu = ss.reduce((a, s) => a + loadUps(s), 0);
    const st = streak(S, ctx);
    let hab = 0, waterDays = 0; for (const d of Object.keys(S.habits || {})) { const h = S.habits[d]; hab += habitsOk(S, h); if (water(h) >= 8) waterDays++; }
    const claimedCount = Object.values(claims).reduce((a, c) => a + Object.keys(c).length, 0);
    const stats = {
      FUE: 10 + strength + 2 * lu,
      RES: 10 + 2 * cardio + Math.floor(strength / 2) + cl.reduce((a, s) => a + cardioRES(s), 0),
      VIT: 10 + Math.floor((hab + waterDays * 2) / 3) + weighCount(S) + 2 * Object.values(((S.sys || {}).claims) || {}).filter(c => c.rest).length,
      DIS: 10 + st.best + Math.floor(claimedCount / 3),
      AGI: 10 + 3 * ss.filter(s => s.cond).length + ss.filter(s => s.type === 'EXTRA').length + Math.floor(ss.reduce((a, s) => a + ((s.cardio && s.cardio.mob) || 0), 0) / 3),
      SAB: 10 + Math.floor(ss.filter(s => s.feel).length / 2) + ss.filter(s => s.notes || s.hardest || s.easiest).length + (S.tests ? Object.values(S.tests).filter(t => t && Object.keys(t).length >= 3).length * 5 : 0),
    };
    const weeks = {}; ss.forEach(s => { (weeks[s.week] = weeks[s.week] || new Set()).add(s.type); });
    const perfectWeeks = Object.values(weeks).filter(set => set.size >= ctx.planned()).length;
    const c = { total: ss.length, perfectWeeks, bosses: Object.keys(bosses).length, loadUps: lu, waterDays, best: st.best, weighs: weighCount(S), tests0: !!(S.tests && S.tests.w0 && Object.keys(S.tests.w0).length >= 5), level: lv.level, week: ctx.week() };
    const ach = ACH.map(a => Object.assign({}, a, { got: a.t(c), at: ((S.sys || {}).ach || {})[a.id] || null }));
    const title = (S.sys && S.sys.title && ach.find(a => a.id === S.sys.title && a.got)) || [...ach].reverse().find(a => a.got) || null;
    return { xp, parts, ...lv, rank, next: nextRank(lv.level), stats, streak: st, ach, title, totals: c };
  }

  /* ---------- rival Sombra (ritmo de referencia) ---------- */
  function shadow(S, ctx) {
    const st = S.profile.start; const days = st ? Math.max(0, ctx.daysBetween(st, ctx.today()) + 1) : 0;
    const xp = Math.round(days * 175); const lv = levelOf(xp);
    return { name: 'Sombra', shadow: true, xp, ...lv, rank: rankOf(lv.level), streak: { cur: days, best: days }, weekDone: Math.min(ctx.planned(), Math.ceil(((days - 1) % 7 + 1) * ctx.planned() / 7)), total: Math.round(days * ctx.planned() / 7), stats: { FUE: 10 + Math.round(days * .55), RES: 10 + Math.round(days * .3), VIT: 10 + Math.round(days * .4), DIS: 10 + Math.round(days * .6), AGI: 10 + Math.round(days * .2), SAB: 10 + Math.round(days * .35) }, title: { n: 'Eco del Monarca' } };
  }

  /* ---------- ficha pública ---------- */
  function card(S, ctx, me) {
    const w = ctx.week();
    return {
      name: (S.sys && S.sys.name) || 'Sin nombre', level: me.level, xp: me.xp, rank: me.rank.r, title: me.title ? me.title.n : '',
      stats: me.stats, streak: me.streak.cur, best: me.streak.best, total: me.totals.total,
      weekDone: new Set(sessions(S).filter(s => s.week === w).map(s => s.type)).size, weekPlanned: ctx.planned(), week: w,
      goal: S.program && S.program.goal, where: S.program && S.program.where, aura: (S.sys && S.sys.aura) || 'cyan',
      updated: new Date().toISOString(),
    };
  }
  return { protG, sleepH, steps, protOk, sleepOk, stepsOk, habitsOk, protTarget, stepsGoal, RANKS, BOSSES, ACH, need, levelOf, rankOf, nextRank, dailyMissions, boss, streak, compute, shadow, card, water, sessionXP, habitXP, cardioRES, cardioXP, WEIGH_PER_WEEK, weekKey };
})();
