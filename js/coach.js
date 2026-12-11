/*
 * StatUp · entrenadores y planes personalizados (Supabase).
 * Tablas: plan12_roles (admin / coach) y plan12_coach_plans (un plan por cliente).
 * El entrenador arma el plan de un amigo (pasa a ser su cliente): días, ejercicios,
 * series, repeticiones, peso y descanso. La app del cliente lo usa como su plan y lo
 * ajusta sola tras cada sesión (cargas, repeticiones, series y descansos aprendidos).
 * Cada 3 semanas el entrenador recibe un aviso para revisar el progreso.
 */
"use strict";
const COACH = (() => {
  let roles = {}, mine = null, clients = [], loaded = false, err = null;
  const ok = () => !!(SB && USER);
  const uid = () => USER && USER.id;
  async function load() {
    if (!ok()) return null;
    const [r1, r2] = await Promise.all([
      SB.from('plan12_roles').select('user_id, role'),
      SB.from('plan12_coach_plans').select('*'),
    ]);
    if (r1.error || r2.error) { err = r1.error || r2.error; throw err; }
    roles = Object.fromEntries((r1.data || []).map(r => [r.user_id, r.role]));
    const rows = (r2.data || []).map(r => Object.assign({}, r, { status: r.status || 'active' }));
    mine = rows.find(r => r.client_id === uid()) || null;
    clients = rows.filter(r => r.coach_id === uid());
    loaded = true; err = null;
    return { roles, mine, clients };
  }
  async function savePlan(clientId, plan, isNew) {
    const now = new Date().toISOString();
    const row = { client_id: clientId, coach_id: uid(), plan, updated_at: now };
    if (isNew) row.review_at = addDays(todayStr(), 21);
    const q = isNew ? SB.from('plan12_coach_plans').insert(row) : SB.from('plan12_coach_plans').update(row).eq('client_id', clientId).eq('coach_id', uid());
    const { error } = await q; if (error) throw error;
  }
  async function reviewed(clientId) { const { error } = await SB.from('plan12_coach_plans').update({ review_at: addDays(todayStr(), 21) }).eq('client_id', clientId); if (error) throw error; }
  async function end(clientId) { const { error } = await SB.from('plan12_coach_plans').delete().eq('client_id', clientId); if (error) throw error; }
  async function accept() { const { error } = await SB.rpc('plan12_coach_accept'); if (error) throw error; }
  async function setCoach(userId, on) { const { error } = await SB.rpc('plan12_set_coach', { p_user: userId, p_on: !!on }); if (error) throw error; }
  async function clientData(clientId) {
    const { data, error } = await SB.from('plan12_user_data').select('data, updated_at').eq('user_id', clientId).maybeSingle();
    if (!error && data && data.data && data.data.profile) return data;
    /* Aún no es tu cliente: lectura limitada (perfil, programa y equipo) para armar su primer plan */
    const r = await SB.rpc('plan12_coach_peek', { p_client: clientId });
    if (r.error) { if (/function|schema cache|does not exist/i.test(r.error.message || '')) throw new Error('falta activar la lectura de perfil en Supabase (coach.sql)'); throw r.error; }
    const row = Array.isArray(r.data) ? r.data[0] : r.data;
    if (!row || !row.data || !row.data.profile) throw new Error('todavía no hay datos suyos en la nube; que abra la app con su cuenta');
    return row;
  }
  return {
    ok, load, savePlan, reviewed, end, setCoach, clientData, accept,
    get loaded() { return loaded; }, get error() { return err; }, get mine() { return mine; }, get clients() { return clients; },
    role: id => roles[id] || null,
    get isAdmin() { return roles[uid()] === 'admin'; },
    get isCoach() { return !!roles[uid()]; },
    clientOf: id => clients.find(c => c.client_id === id) || null,
    due: () => clients.filter(c => c.status === 'active' && c.review_at && c.review_at <= todayStr()),
    get pending() { return !!(mine && mine.status === 'pending'); },
  };
})();

/* ---------- Cliente: aplicar el plan del entrenador ---------- */
const kHasPlan = P => !!(P && (P.days || []).some(d => (d.t === 'str' && (d.items || []).length) || d.t === 'z2' || d.t === 'cond'));
const K_DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const kName = id => { const c = SOCIAL.cache; const f = c && c.friends.find(x => x.user_id === id); return f ? f.profile.display_name : ''; };
function coachAlts(id) {
  const out = new Set();
  for (const s of Object.keys(SLOTS)) { const c = slotCands(s); if (c.includes(id)) c.forEach(x => out.add(x)); }
  ((EX[id] && EX[id].alts) || []).forEach(x => { if (EX[x] && canDo(x)) out.add(x); });
  out.delete(id); return [...out].slice(0, 8);
}
/* Lo llama buildPlan0 cuando hay plan de entrenador: sustituye plantillas y semana */
function coachBuild() {
  const P = S.coach.plan || {}; const days = P.days || [];
  PLAN = {}; const dow = [], keys = []; let n = 0;
  for (let i = 0; i < 7; i++) {
    const d = days[i] || { t: 'rest' };
    const items = (d.items || []).filter(x => EX[x.ex]);
    if (d.t === 'z2') { dow.push('Z2'); continue; }
    if (d.t === 'cond') { dow.push('COND'); continue; }
    if (d.t !== 'str' || !items.length) { dow.push('REST'); continue; }
    const key = 'K' + i; n++; keys.push(key); dow.push(key);
    PLAN[key] = { n: d.n || `Sesión ${n}`, sub: `Plan de ${P.by || 'tu entrenador'}`, ab: 'E' + n, coach: true,
      items: items.map((x, j) => {
        const e = EX[x.ex]; const sets = Math.max(1, Math.min(10, +x.sets || 3)); const mn = Math.max(1, +x.min || (e.kind === 'time' ? 20 : 8)); const mx = Math.max(mn, +x.max || mn);
        const r = j === 0 && e.kind !== 'time' ? 'M' : 'A';
        return { ex: x.ex, slot: 'k' + j, alts: coachAlts(x.ex), focus: false, ph: [0, 1, 2].map(() => [sets, mn, mx]), tempo: ['2-0-1'], rest: Math.max(15, Math.min(300, +x.rest || 90)), main: r === 'M', role: r, ss: null, note: [0, 1, 2].map(() => x.note || '') };
      }) };
  }
  Object.assign(PLAN, SPECIAL);
  if (S.extraDef) PLAN.EXTRA = extraPlanFrom(S.extraDef);
  DOW = dow; STRENGTH = keys;
}
/* Trae el plan del entrenador a S.coach. Si el entrenador cambió el peso de un ejercicio, se empieza desde ese peso;
   si no, se respeta lo que la app ya ajustó. */
function coachSync() {
  if (!COACH.loaded) return false;
  const m = COACH.mine && COACH.mine.status !== 'pending' && kHasPlan(COACH.mine.plan) ? COACH.mine : null;
  if (COACH.pending && UI.kInvSeen !== COACH.mine.coach_id) { UI.kInvSeen = COACH.mine.coach_id; FX.system('Solicitud de entrenador', `${(COACH.mine.plan || {}).by || kName(COACH.mine.coach_id) || 'Un amigo'} quiere ser tu entrenador. Acepta o rechaza en Hoy.`, 'gold'); }
  if (!m) {
    if (!S.coach) return false;
    S.coach = null; buildPlan(); persist();
    FX.system('Plan del entrenador terminado', 'Vuelves a tu plan automático.'); return true;
  }
  const P = m.plan || {}; const v = P.v || m.updated_at;
  if (S.coach && S.coach.v === v && S.coach.review_at === m.review_at) return false;
  const prevMsg = S.coach && S.coach.plan && S.coach.plan.msg;
  const first = !S.coach || S.coach.by !== m.coach_id; const changed = !S.coach || S.coach.v !== v;
  const prev = (S.coach && S.coach.by === m.coach_id && S.coach.kg) || {}; const kg = {};
  const keepWhere = WHERE_OVR; WHERE_OVR = null;
  for (const d of P.days || []) for (const x of d.items || []) {
    if (!EX[x.ex]) continue; const e = EX[x.ex]; const k = x.kg == null || x.kg === '' ? null : +x.kg; kg[x.ex] = k;
    if (x.ex in prev && prev[x.ex] === k) continue;
    const st = exState(x.ex); st.target = null; st.misses = 0; st.ph = null;
    if (k != null && isLoaded(e)) st.load = e.kind === 'bw' && !e.lastre ? 0 : nearestLoad(x.ex, k);
    const pr = S.progress.pref && S.progress.pref[x.ex]; if (pr) { delete pr.sets; if (x.rest) delete pr.rest; }
  }
  WHERE_OVR = keepWhere;
  S.coach = { v, by: m.coach_id, name: P.by || kName(m.coach_id) || 'tu entrenador', plan: P, kg, since: (!first && S.coach.since) || todayStr(), review_at: m.review_at };
  buildPlan(); reconcileAll(); persist();
  const newMsg = P.msg && (!prevMsg || prevMsg.at !== P.msg.at || prevMsg.t !== P.msg.t);
  if (changed && newMsg && !first) FX.system('Mensaje de tu entrenador', `${S.coach.name}: «${String(P.msg.t).slice(0, 120)}»`, 'gold');
  else if (changed) FX.system(first ? 'Tienes entrenador' : 'Plan actualizado', `${S.coach.name} ${first ? 'te armó un plan personalizado' : 'ajustó tu plan'}. Lo tienes en Plan.`, 'gold');
  return true;
}
function coachRefresh(force) {
  if (!COACH.ok() || UI.kLoading) return;
  if (!force && UI.kAt && Date.now() - UI.kAt < 60e3) return;
  UI.kLoading = true;
  COACH.load().then(() => {
    UI.kLoading = false; UI.kAt = Date.now();
    const ch = coachSync();
    const due = COACH.due();
    if (due.length && UI.kNotified !== todayStr()) { UI.kNotified = todayStr(); FX.system('Revisión de clientes', `Toca revisar a ${due.map(c => kName(c.client_id) || 'tu cliente').join(', ')}: ya pasaron 3 semanas.`, 'gold'); }
    if (!UI.inSession && !UI.modal && (ch || ['hoy', 'amigos', 'plan'].includes(UI.view))) render();
  }).catch(e => { UI.kLoading = false; UI.kAt = Date.now(); console.warn('entrenador', e); });
}

/* ---------- Avisos y etiquetas ---------- */
function coachHoyCard() {
  if (!COACH.isCoach) return '';
  const due = COACH.due(); if (!due.length) return '';
  return `<section class="card stack kdue"><div class="row between"><span class="lbl">Revisión de clientes</span><span class="chip warn">${due.length}</span></div>
    <p class="small muted" style="margin:0">Pasaron 3 semanas desde el último ajuste. Mira sus entrenos y ajusta lo que haga falta.</p>
    ${due.map(c => `<div class="fr"><span>${FX.icon ? FX.icon('up') : ''}</span><span><b>${esc(kName(c.client_id) || 'Cliente')}</b><br><small>Revisión desde el ${fmtDate(c.review_at)}</small></span><button class="btn sm primary" data-act="k-review" data-id="${c.client_id}">Revisar</button></div>`).join('')}</section>`;
}
/* Cliente: solicitud pendiente de un entrenador */
function coachInviteCard() {
  if (!COACH.loaded || !COACH.pending) return '';
  const m = COACH.mine, P = m.plan || {}; const nm = P.by || kName(m.coach_id) || 'Un amigo';
  return `<section class="card stack kinv"><div class="row between"><span class="lbl">Solicitud de entrenador</span><span class="chip acc">${esc(nm)}</span></div>
    <p style="margin:0"><b>${esc(nm)}</b> quiere ser tu entrenador.</p>
    <p class="small muted" style="margin:0">Si aceptas, podrá armarte un plan personalizado (o ajustar el que ya tienes) y ver tus entrenos para revisarte. Mientras tanto sigues con tu plan. Puedes dejarlo cuando quieras desde Plan.</p>
    <div class="row"><button class="btn primary" data-act="k-accept">Aceptar</button><button class="btn" data-act="k-reject">Rechazar</button></div></section>`;
}
function coachTag(id) {
  { const c = COACH.clientOf(id); if (c) return c.status === 'pending' ? ' <span class="chip ktag">Pendiente</span>' : ' <span class="chip acc ktag">Cliente</span>'; }
  const r = COACH.role(id); if (r) return ` <span class="chip ktag">${r === 'admin' ? 'Admin' : 'Entrenador'}</span>`;
  return '';
}
function coachFriendButtons(id) {
  if (!COACH.loaded) return '';
  let h = '';
  if (COACH.isCoach) {
    const c = COACH.clientOf(id);
    h += c && c.status === 'pending' ? `<div class="stack" style="gap:6px"><span class="lbl">Esperando que te acepte</span><small class="muted">Le llegó tu solicitud. Cuando acepte, podrás armar su plan.</small><div class="row"><button class="btn" data-act="k-cancel" data-id="${id}">Cancelar solicitud</button></div></div>`
      : c ? `<div class="stack" style="gap:6px"><span class="lbl">Es tu cliente</span><div class="row"><button class="btn primary" data-act="k-review" data-id="${id}">Ver progreso</button><button class="btn" data-act="k-edit" data-id="${id}">${kHasPlan(c.plan) ? 'Editar plan' : 'Armar su plan'}</button></div><small class="muted">Próxima revisión: ${fmtDate(c.review_at)}</small></div>`
      : `<button class="btn primary" data-act="k-ask" data-id="${id}">Pedir ser su entrenador</button><small class="muted">Tendrá que aceptarte antes de que puedas armar su plan.</small>`;
  }
  if (COACH.isAdmin && COACH.role(id) !== 'admin') h += COACH.role(id) === 'coach' ? `<button class="btn" data-act="k-role" data-id="${id}" data-v="0">Quitar rol de entrenador</button>` : `<button class="btn" data-act="k-role" data-id="${id}" data-v="1">Nombrar entrenador</button>`;
  return h ? `<section class="stack" style="gap:8px">${h}</section>` : '';
}
/* Pestaña Clientes (Amigos) */
function renderClients() {
  if (!COACH.loaded) return `<section class="card"><p class="muted">Cargando…</p></section>`;
  const L = COACH.clients; const fr = (SOCIAL.cache && SOCIAL.cache.friends) || [];
  const cand = fr.filter(f => !COACH.clientOf(f.user_id));
  let h = coachHoyCard();
  { const miss = L.filter(c => !KCD[c.client_id]); if (miss.length) Promise.all(miss.map(c => kLoadClient(c.client_id))).then(() => { if (UI.view === 'amigos' && !UI.modal) render(); }); }
  h += `<section class="card stack"><span class="lbl">Tus clientes</span>${L.length ? L.map(c => { const P = c.plan || {}; const n = (P.days || []).filter(d => d.t === 'str' && (d.items || []).length).length; const due = c.status !== 'pending' && c.review_at <= todayStr();
    return `<div class="fr"><span>${faceSm(((fr.find(f => f.user_id === c.client_id) || {}).profile || { card: {} }).card.avatar, ((fr.find(f => f.user_id === c.client_id) || {}).profile || { card: {} }).card.look)}</span><span style="min-width:0"><b>${esc(kName(c.client_id) || 'Cliente')}</b><br><small>${c.status === 'pending' ? '<b>Esperando que te acepte</b>' : `${n} días de fuerza · revisión ${due ? '<b style="color:var(--warn)">pendiente</b>' : 'el ' + fmtDate(c.review_at)}`}</small>${c.status === 'pending' ? '' : kClientStatus(c.client_id)}</span><span class="row">${c.status === 'pending' ? '' : `<button class="btn sm" data-act="k-review" data-id="${c.client_id}">Progreso</button>`}${c.status === 'pending' ? `<button class="btn sm" data-act="k-cancel" data-id="${c.client_id}">Cancelar</button>` : `<button class="btn sm primary" data-act="k-edit" data-id="${c.client_id}">Plan</button>`}</span></div>`; }).join('') : '<p class="small muted" style="margin:0">Aún no tienes clientes. Pide ser entrenador de un amigo: cuando acepte, podrás armar su plan.</p>'}</section>`;
  if (cand.length) h += `<section class="card stack"><span class="lbl">Ser entrenador de un amigo</span>${cand.map(f => `<div class="fr"><span>${faceSm((f.profile.card || {}).avatar, (f.profile.card || {}).look)}</span><span><b>${esc(f.profile.display_name)}</b>${coachTag(f.user_id)}</span><button class="btn sm" data-act="k-ask" data-id="${f.user_id}">Pedir</button></div>`).join('')}</section>`;
  return h;
}
/* Cliente: aviso en Plan */
function coachPlanBanner() {
  const c = S.coach; if (!c) return '';
  const P = c.plan || {};
  return `<section class="card stack kban"><div class="row between"><span class="lbl">Plan de tu entrenador</span><span class="chip acc">${esc(c.name)}</span></div>
    <p style="margin:0">${esc(c.name)} armó este plan para ti. Después de cada sesión la app ajusta sola el peso, las repeticiones, las series y los descansos según cómo te fue; tu entrenador lo revisa cada 3 semanas.</p>
    ${P.note ? `<p class="small" style="margin:0;white-space:pre-line"><b>Nota:</b> ${esc(P.note)}</p>` : ''}
    ${P.msg ? `<div class="rec acc"><span class="dot"></span><span><b>Comentario de ${esc(c.name)} (${fmtDate(P.msg.at)}):</b> ${esc(P.msg.t)}</span></div>` : ''}
    ${(() => { const pm = kPerm(P, kMon(0)); return kIsId(pm) ? '' : `<p class="small" style="margin:0"><b>Esta semana</b> ${esc(c.name)} cambió el orden de algunos días.</p>`; })()}
    <div class="kweek">${K_DAYS.map((d, i) => { const x = (P.days || [])[kPerm(P, kMon(0))[i]] || { t: 'rest' }; const str = x.t === 'str' && (x.items || []).length; return `<span class="${str ? 'on' : x.t === 'z2' ? 'z2' : ''}"><b>${d.slice(0, 3)}</b>${str ? esc(x.n || 'Fuerza') : x.t === 'z2' ? 'Cardio' : x.t === 'cond' ? 'Circuito' : 'Descanso'}</span>`; }).join('')}</div>
    <button class="btn sm" data-act="k-leave">Dejar el plan del entrenador</button></section>`;
}

/* Las figuras del editor y de sus fichas usan el cuerpo del cliente (mujer u hombre), no el del entrenador */
function kFigSync(M) {
  const inK = M && UI.kp && (M.kind === 'kplan' || (M.kind === 'ex' && M.back && M.back.kind === 'kplan'));
  const f = inK && SOCIAL.cache && SOCIAL.cache.friends.find(x => x.user_id === UI.kp.cid);
  const a = f && AVATARS[((f.profile || {}).card || {}).avatar];
  if (!a) { applyAvatarStyle(); return; }
  if (FIG.ST.female !== (a.sex === 'm') || FIG.ST.hair !== a.style || FIG.ST.beard !== !!a.beard) {
    FIG.setStyle({ female: a.sex === 'm', hair: a.style, beard: !!a.beard });
    document.querySelectorAll('svg[data-anim]').forEach(el => { delete el.dataset.m; });
  }
}
/* ---------- Datos del cliente: perfil, objetivo y equipo (de su copia en la nube) ---------- */
const KCD = {};
function kLoadClient(id, force) {
  const c = KCD[id]; if (c && !force && (c.data || c.p)) return c.p || Promise.resolve(c);
  const p = COACH.clientData(id).then(d => { KCD[id] = { data: (d && d.data) || {}, at: d && d.updated_at, t: Date.now() }; return KCD[id]; })
    .catch(e => { KCD[id] = { err: (e && e.message) || 'error' }; return KCD[id]; });
  KCD[id] = { p }; return p;
}
/* Ejecuta fn como si la app fuera la del cliente (su perfil, objetivo y equipo). Síncrono y sin guardar nada. */
function kWithClient(D, fn) {
  const keep = { S, PLAN, DOW, STRENGTH, W: WHERE_OVR, PL: Object.assign({}, PLANS), persist, lsSave };
  persist = () => {}; lsSave = () => {};
  try { S = clone(D || {}); try { mergeDefaults(); } catch (e) { /* */ } S.coach = null; WHERE_OVR = (S.program && S.program.where) || 'casa'; return fn(); }
  finally { S = keep.S; PLAN = keep.PLAN; DOW = keep.DOW; STRENGTH = keep.STRENGTH; WHERE_OVR = keep.W; for (const k of Object.keys(PLANS)) delete PLANS[k]; Object.assign(PLANS, keep.PL); persist = keep.persist; lsSave = keep.lsSave; }
}
/* Propuesta automática: el mismo motor que arma el plan de cada usuario, con su objetivo, días y equipo */
/* Opciones de la propuesta: forma de entrenar y días marcados (por defecto, los del cliente) */
function kPoInit(D) {
  return kWithClient(D, () => { buildPlan0(); return { senior: isSenior(), goal: S.program.goal, split: srPlan() ? 'suave' : (S.program.split || 'base'), dows: curDows() }; });
}
function kPropose(D, po) {
  return kWithClient(D, () => {
    if (po) { if (po.split === 'suave') S.program.srOff = false; else { S.program.split = po.split; S.program.srOff = true; } S.program.days = po.dows.length; S.program.dow = null; }
    buildPlan0();
    if (po) DOW = dowsSched(DOW, po.dows);
    return DOW.map(k => {
      if (k === 'Z2') return { t: 'z2', n: '', items: [] };
      if (k === 'COND') return { t: 'cond', n: '', items: [] };
      const P = PLAN[k]; if (!P || !P.items || !P.items.length) return { t: 'rest', n: '', items: [] };
      return { t: 'str', n: P.n, items: slotsFor(k).map(it => { const e = EX[it.exId]; const p = prescribe(it, 1);
        return { ex: it.exId, sets: p.sets, min: p.min, max: p.max, kg: kLoaded(e) ? p.load : null, rest: p.rest, note: '' }; }) };
    });
  });
}
const kCanSet = D => kWithClient(D, () => new Set(Object.keys(EX).filter(id => { try { return canDo(id); } catch (e) { return true; } })));
const K_WHERE = { casa: 'Casa', gym: 'Gimnasio', fuera: 'Al aire libre' };
const K_LVL = { principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado' };
function kClientCard(id) {
  const c = KCD[id];
  if (!c || c.p && !c.data && !c.err) return `<div class="kcli"><small class="muted">Cargando su perfil…</small></div>`;
  if (c.err) return `<div class="kcli"><small class="muted">No pude leer su perfil (${esc(c.err)}).</small></div>`;
  const D = c.data, p = D.profile || {}, g = D.program || {};
  const bw = Object.entries(D.body || {}).filter(([, v]) => v && v.w).sort((a, b) => a[0] < b[0] ? -1 : 1).pop();
  const it = (p.equip && p.equip.items) || {};
  const eq = g.where === 'gym' ? ['Gimnasio completo'] : EQUIP_HOME.flatMap(x => x.items).filter(([k]) => it[k]).map(([, n]) => n);
  const dbs = g.where === 'gym' ? '' : ((p.equip || {}).dbT || []).filter(r => +r[1] > 0).map(r => fmtNum(+r[0])).join(', ');
  const chip = (l, v) => v ? `<span class="kc"><small>${l}</small><b>${esc(String(v))}</b></span>` : '';
  return `<details class="kcli"${UI.kp && UI.kp.isNew ? ' open' : ''}><summary><span class="lbl">${esc((GOALS[g.goal] || {}).n || 'Sus datos')} · ${g.days || '?'} días${p.age ? ' · ' + p.age + ' años' : ''}</span><small class="muted">${c.at ? 'datos del ' + fmtDate(String(c.at).slice(0, 10)) : ''}</small></summary>
    <div class="kcs">${chip('Edad', p.age ? p.age + ' años' : '')}${chip('Objetivo', (GOALS[g.goal] || {}).n)}${chip('Días', g.days ? g.days + ' por semana' : '')}${chip('Dónde', K_WHERE[g.where || 'casa'])}${chip('Nivel', K_LVL[g.level])}${chip('Sexo', p.sex === 'm' ? 'Mujer' : 'Hombre')}${chip('Peso', bw ? fmtNum(+bw[1].w) + ' kg' : (p.weight0 ? fmtNum(+p.weight0) + ' kg' : ''))}${chip('Altura', p.height ? p.height + ' cm' : '')}${chip('Prioridad', focusList(g.focus).length ? focusNames(g.focus) : '')}</div>
    <small class="muted"><b>Equipo:</b> ${eq.length ? esc(eq.join(' · ')) : 'sin marcar'}${dbs ? ` · mancuernas de ${dbs} kg` : ''}</small></details>`;
}
/* Estado rápido de un cliente para la lista */
function kClientStatus(id) {
  const c = KCD[id]; if (!c || !c.data) return '';
  const ss = Object.values(c.data.sessions || {}).filter(x => x && x.date).sort((a, b) => a.date < b.date ? 1 : -1);
  const mon = mondayOf(todayStr()); const wk = new Set(ss.filter(x => x.date >= mon && x.type !== 'EXTRA').map(x => x.type)).size;
  const last = ss[0]; const idle = last ? daysBetween(last.date, todayStr()) : null;
  return `<small class="kst">Esta semana: <b>${wk}</b> · ${last ? 'último entreno ' + fmtDate(last.date) : 'sin entrenos'}${idle != null && idle >= 7 ? ` · <b class="kwarn">${idle} días sin entrenar</b>` : ''}</small>`;
}
/* ---------- Editor del plan ---------- */
const K_GROUPS = [['todos', 'Todos'], ['pecho', 'Pecho'], ['espalda', 'Espalda'], ['pierna', 'Pierna'], ['hombro', 'Hombro'], ['biceps', 'Bíceps'], ['triceps', 'Tríceps'], ['otro', 'Core y otros']];
const K_KIND = { bb: 'Barra', db: 'Mancuernas', kb: 'Pesa rusa', maq: 'Máquina', bw: 'Peso corporal', time: 'Tiempo' };
const kLoaded = e => ['bb', 'db', 'kb', 'maq'].includes(e.kind) || (e.kind === 'bw' && e.lastre);
function kGroup(e) { const g = muscleGroup(e); return K_GROUPS.some(([k]) => k === g) ? g : 'otro'; }
/* Cambios temporales de días: plan.wk[lunes] = [7 índices]; la posición i muestra el entreno del día original wk[i] */
const kMon = off => addDays(mondayOf(todayStr()), 7 * (off || 0));
const kPerm = (P, mon) => { const p = P.wk && P.wk[mon]; return Array.isArray(p) && p.length === 7 ? p.slice() : [0, 1, 2, 3, 4, 5, 6]; };
const kIsId = p => p.every((v, i) => v === i);
function kSwapLines(P) {
  const out = []; for (const [mon, p] of Object.entries(P.wk || {})) { if (mon < kMon(0) || !Array.isArray(p)) continue; const seen = new Set();
    p.forEach((v, i) => { if (v !== i && !seen.has(i)) { seen.add(i); seen.add(v); out.push({ mon, txt: p[v] === i ? `${K_DAYS[i]} ↔ ${K_DAYS[v]}` : `${K_DAYS[i]}: entreno del ${K_DAYS[v].toLowerCase()}` }); } }); }
  return out;
}
/* Vista del editor: plan normal o una semana concreta con sus cambios aplicados */
const kView = K => K.view === 'w0' || K.view === 'w1' ? kPerm(K.plan, kMon(K.view === 'w1' ? 1 : 0)) : [0, 1, 2, 3, 4, 5, 6];
const kD = K => K.plan.days[kView(K)[K.day]];
function kEmpty() { return { v: 0, by: '', note: '', days: K_DAYS.map(() => ({ t: 'rest', n: '', items: [] })) }; }
function kOpen(id) {
  const c = COACH.clientOf(id);
  if (!c || c.status === 'pending') { toast(c ? 'Aún no te ha aceptado como entrenador' : 'Primero pide ser su entrenador'); return; }
  const plan = kHasPlan(c.plan) ? clone(c.plan) : kEmpty();
  while ((plan.days || (plan.days = [])).length < 7) plan.days.push({ t: 'rest', n: '', items: [] });
  const first = plan.days.findIndex(d => d.t === 'str');
  UI.kp = { cid: id, isNew: !kHasPlan(c.plan), plan, day: first >= 0 ? first : 0, pick: false, q: '', g: 'todos', dirty: false };
  UI.modal = { kind: 'kplan' }; renderModal(); const sh = document.querySelector('.modal .sheet'); if (sh) sh.scrollTop = 0;
  kLoadClient(id, true).then(c => { const K = UI.kp; if (!K || K.cid !== id) return; if (c && c.data) { try { K.can = kCanSet(c.data); } catch (e) { K.can = null; } if (K.isNew && !K.plan.days.some(d => d.t === 'str' && (d.items || []).length)) { try { K.plan.days = kPropose(c.data, null); K.cur = true; const f = K.plan.days.findIndex(d => d.t === 'str'); K.day = f >= 0 ? f : 0; } catch (e) { console.warn(e); } } } if (UI.modal && UI.modal.kind === 'kplan') renderModal(); });
}
function kItemHTML(x, j, n) {
  const e = EX[x.ex]; if (!e) return '';
  const t = e.kind === 'time', ld = kLoaded(e);
  const f = (k, l, v, step) => `<label class="kf"><span>${l}</span><input type="number" inputmode="decimal" min="0" step="${step || 1}" value="${v == null ? '' : v}" data-kp="${j}:${k}"></label>`;
  return `<div class="kit"><div class="kit-h"><button class="tthumb" data-act="ex-detail" data-id="${x.ex}" aria-label="Ver técnica">${animLite(e.anim)}</button><span class="tn"><b>${esc(e.n)}</b><small class="muted">${esc(K_KIND[e.kind] || '')}${e.uni ? ' · por lado' : ''}</small></span>
    <span class="row kit-b"><button class="btn sm" data-act="k-mv" data-j="${j}" data-v="-1" ${j === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button class="btn sm" data-act="k-mv" data-j="${j}" data-v="1" ${j === n - 1 ? 'disabled' : ''} aria-label="Bajar">↓</button><button class="btn sm danger" data-act="k-del" data-j="${j}" aria-label="Quitar">✕</button></span></div>
    <div class="kfs">${f('sets', 'Series', x.sets)}${f('min', t ? 'Seg mín' : 'Reps mín', x.min)}${f('max', t ? 'Seg máx' : 'Reps máx', x.max)}${ld ? f('kg', e.kind === 'bw' ? 'Lastre kg' : e.kind === 'db' && !e.uni ? 'Kg c/u' : 'Kg', x.kg, 0.5) : ''}${f('rest', 'Descanso s', x.rest, 5)}</div>
    <input type="text" class="knote" placeholder="Indicación (opcional)" value="${esc(x.note || '')}" data-kp="${j}:note" maxlength="120"></div>`;
}
function kPickGrid() {
  const K = UI.kp; const q = (K.q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const ids = Object.keys(EX).filter(id => { const e = EX[id]; if (e.kind === 'cardio') return false; if (K.can && !K.all && !K.can.has(id)) return false; if (K.g !== 'todos' && kGroup(e) !== K.g) return false; if (!q) return true; return (e.n + ' ' + (e.m || '')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q); });
  const inDay = new Set((kD(K).items || []).map(x => x.ex));
  return ids.length ? ids.map(id => { const e = EX[id]; return `<button class="excard" data-act="k-add" data-id="${id}" aria-pressed="${inDay.has(id)}"><span class="v">${animLite(e.anim)}</span><b>${esc(e.n)}</b><small>${esc(K_KIND[e.kind] || '')}${inDay.has(id) ? ' · <b class="kin">✓ Elegido · toca para quitar</b>' : ''}</small></button>`; }).join('') : '<p class="muted">No hay ejercicios con ese nombre.</p>';
}
function coachPlanModal() {
  const K = UI.kp; if (!K) return '';
  const name = kName(K.cid) || 'tu cliente'; const D = kD(K);
  const head = `<div class="row between"><div><span class="lbl">${K.isNew ? 'Nuevo plan' : 'Plan'} de ${esc(name)}</span><h2>${K.pick ? 'Añadir ejercicio' : 'Plan semanal'}</h2></div><button class="btn sm" data-act="${K.pick ? 'k-pickoff' : 'k-close'}">${K.pick ? 'Volver' : 'Cerrar'}</button></div>`;
  if (K.pick) return head + `<p class="small muted" style="margin:0">Para el ${K_DAYS[K.day].toLowerCase()}${D.n ? ' · ' + esc(D.n) : ''}. Toca para añadir; puedes añadir varios.</p>
    <input type="search" id="kq" placeholder="Buscar ejercicio o músculo" value="${esc(K.q)}" aria-label="Buscar ejercicio">
    <div class="kchips">${K.can ? `<button class="btn sm" data-act="k-all" aria-pressed="${!K.all}">${K.all ? 'Todos los ejercicios' : '✓ Solo con su equipo'}</button>` : ''}${K_GROUPS.map(([k, l]) => `<button class="btn sm" data-act="k-g" data-v="${k}" aria-pressed="${K.g === k}">${l}</button>`).join('')}</div>
    <div class="exgrid" id="kgrid">${kPickGrid()}</div><button class="btn primary block" data-act="k-pickoff">Listo (${(D.items || []).length} ejercicios)</button>`;
  const pv = kView(K); const vsel = `<div class="seg" role="group" aria-label="Qué semana ver">${[['base', 'Plan normal'], ['w0', 'Esta semana'], ['w1', 'La próxima']].map(([k, l]) => `<button data-act="k-view" data-v="${k}" aria-pressed="${(K.view || 'base') === k}">${l}</button>`).join('')}</div>${K.view === 'w0' || K.view === 'w1' ? `<small class="muted">Semana del ${fmtDate(kMon(K.view === 'w1' ? 1 : 0))}, con sus cambios. Si editas ejercicios aquí, cambian en todas las semanas.</small>` : ''}`;
  const days = vsel + `<div class="kdays">${K_DAYS.map((d, i) => { const x = K.plan.days[pv[i]]; const n = (x.items || []).length; return `<button data-act="k-day" data-v="${i}" aria-pressed="${K.day === i}" class="${x.t === 'str' && n ? 'str' : x.t === 'z2' || x.t === 'cond' ? 'z2' : ''}"><b>${d.slice(0, 3)}</b><small>${x.t === 'str' ? n + ' ej.' : x.t === 'z2' ? 'Cardio' : x.t === 'cond' ? 'Circuito' : '—'}</small></button>`; }).join('')}</div>`;
  const kind = `<div class="seg" role="group" aria-label="Tipo de día">${[['rest', 'Descanso'], ['str', 'Fuerza'], ['z2', 'Cardio'], ['cond', 'Circuito']].map(([k, l]) => `<button data-act="k-type" data-v="${k}" aria-pressed="${D.t === k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (D.t === 'str') {
    const n = (D.items || []).length;
    body = `<label class="field"><span>Nombre de la sesión</span><input type="text" value="${esc(D.n || '')}" data-kp="n" maxlength="40" placeholder="Ej.: Pecho y tríceps"></label>
      <div class="stack" style="gap:10px">${(D.items || []).map((x, j) => kItemHTML(x, j, n)).join('') || '<p class="small muted" style="margin:0">Sin ejercicios todavía.</p>'}</div>
      <div class="row"><button class="btn primary" data-act="k-pick">+ Añadir ejercicio</button>${K.plan.days.some((x, i) => i !== K.day && x.t === 'str' && (x.items || []).length) ? `<select id="kcopy" aria-label="Copiar de otro día"><option value="">Copiar de otro día…</option>${K.plan.days.map((x, i) => i !== K.day && x.t === 'str' && (x.items || []).length ? `<option value="${i}">${K_DAYS[i]}${x.n ? ' · ' + esc(x.n) : ''}</option>` : '').join('')}</select>` : ''}</div>`;
  } else if (D.t === 'cond') body = `<p class="small muted" style="margin:0">Intervalos y circuito sin impacto. La app ajusta la dureza según la fase y cómo le va.</p>`;
  else if (D.t === 'z2') body = `<p class="small muted" style="margin:0">Caminata, bici o elíptica a ritmo cómodo (puede hablar mientras lo hace). La app calcula sus pulsaciones de Zona 2 y la duración.</p>`;
  else body = `<p class="small muted" style="margin:0">Día libre. La app le sugiere un paseo opcional.</p>`;
  const nStr = K.plan.days.filter(x => x.t === 'str' && (x.items || []).length).length;
  const cd = KCD[K.cid] && KCD[K.cid].data;
  const tpls = (S.coachTpl || []);
  if (cd && !K.po) { try { K.po = kPoInit(cd); } catch (e) { console.warn(e); } }
  const po = K.po;
  const step = (n, t, h) => `<div class="pstep"><span class="pnum">${n}</span><span><b>${t}</b>${h ? `<small>${h}</small>` : ''}</span></div>`;
  const formas = po ? [...(po.senior ? [['suave', 'Fuerza suave y equilibrio', 'Recomendada desde los 60 años: funcionales, equilibrio y caminatas.']] : []), ['base', splitBaseL(po.goal, po.dows.length), 'Cada músculo 2 veces por semana. Lo más eficiente.'], ['clasica', 'Clásica por grupos musculares', 'Un día por grupo: pecho, hombro y tríceps · espalda y bíceps · pierna.']] : [];
  const poHTML = po ? `<span class="lbl">Forma de entrenar</span><div class="goals">${formas.map(([k, l, d]) => `<button class="goal" data-act="k-po-split" data-v="${k}" aria-pressed="${po.split === k}"><b>${esc(l)}</b><small>${esc(d)}</small></button>`).join('')}</div>
    <div class="row between"><span class="lbl">Qué días entrena</span><small class="muted">${po.dows.length} días por semana</small></div><div class="dwpick">${DW3.map((d, i) => `<button data-act="k-po-dow" data-v="${i}" aria-pressed="${po.dows.includes(i)}">${d}</button>`).join('')}</div>` : '';
  const tools = `<section class="card stack">${step(1, 'Su perfil', '')}${kClientCard(K.cid)}</section>
    <section class="card stack">${step(2, 'Punto de partida', cd ? (K.cur ? 'Cargué el plan que ya tiene armado: muévelo en el paso 3. También puedes empezar de cero o crear una propuesta nueva.' : 'Elige cómo y qué días entrena, y crea la propuesta con su objetivo y su equipo. Después la ajustas en el paso 3.') : 'Cargando sus datos…')}${cd ? `<div class="row" style="gap:8px"><button class="btn" style="flex:1" data-act="k-cur">${K.cur ? '↺ Su plan actual' : 'Usar el plan que ya tiene'}</button><button class="btn" style="flex:1" data-act="k-zero">Empezar de cero</button></div>` : ''}${poHTML}
    <button class="btn primary block" data-act="k-propose" ${cd ? '' : 'disabled'}>${nStr ? 'Rehacer la propuesta automática' : 'Crear propuesta automática'}</button>
    ${tpls.length || nStr ? `<div class="row" style="gap:8px;flex-wrap:wrap">${tpls.length ? `<select id="ktpl" aria-label="Usar una plantilla"><option value="">O usa una plantilla…</option>${tpls.map((t, i) => `<option value="${i}">${esc(t.n)}</option>`).join('')}</select>` : ''}${nStr ? '<button class="btn sm" data-act="k-tpl-save">Guardar como plantilla</button>' : ''}</div>` : ''}</section>`;
  const sw = K.sw ? `<div class="kswap"><b>Intercambiar el ${K_DAYS[K.day].toLowerCase()} con…</b>
      <div class="kd7">${K_DAYS.map((d, i) => i === K.day ? '' : `<button class="btn sm" data-act="k-sw-to" data-v="${i}" aria-pressed="${K.swTo === i}">${d.slice(0, 3)}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Cuándo">${[['w0', 'Esta semana'], ['w1', 'La próxima'], ['all', 'Siempre']].map(([k, l]) => `<button data-act="k-sw-when" data-v="${k}" aria-pressed="${K.swWhen === k}">${l}</button>`).join('')}</div>
      <small class="muted">${K.swWhen === 'all' ? 'Cambia el plan de forma permanente.' : `Solo la semana del ${fmtDate(kMon(K.swWhen === 'w1' ? 1 : 0))}; después vuelve al orden normal.`}</small>
      <div class="row"><button class="btn primary" data-act="k-sw-do" ${K.swTo == null ? 'disabled' : ''}>Intercambiar</button><button class="btn" data-act="k-sw">Cancelar</button></div></div>` : '';
  const wl = kSwapLines(K.plan);
  const wks = wl.length ? `<div class="stack" style="gap:6px"><span class="lbl">Cambios temporales</span>${wl.map(x => `<div class="kwk"><span>Semana del ${fmtDate(x.mon)} · ${esc(x.txt)}</span><button class="btn sm" data-act="k-wk-del" data-v="${x.mon}">Quitar</button></div>`).join('')}</div>` : '';
  return head + tools + `<section class="card stack">${step(3, 'Ajusta cada día', 'Toca un día para cambiar su tipo y ejercicios, o muévelo a otro día.')}${days}${wks}
    <div class="kdayed stack"><div class="row between"><b>${K_DAYS[K.day]}</b><button class="btn sm" data-act="k-sw" aria-pressed="${!!K.sw}">⇄ Mover a otro día</button></div>${sw}${kind}${body}</div></section>
    <section class="card stack">${step(4, 'Nota y guardar', '')}<label class="field"><span>Nota para ${esc(name)} (opcional)</span><textarea rows="2" data-kp="note" maxlength="400" placeholder="Objetivo, cuidados, cómo calentar…">${esc(K.plan.note || '')}</textarea></label>
    <p class="small muted" style="margin:0">Tras cada sesión la app sube o baja peso y repeticiones según lo que haga. Cada 3 semanas te aviso para revisar y ajustar.</p></section>
    <button class="btn primary block" data-act="k-save" ${nStr ? '' : 'disabled'}>${K.isNew ? `Guardar plan · ${esc(name)} pasa a ser tu cliente` : 'Guardar cambios'}</button>
    ${K.isNew ? '' : `<button class="btn block danger" data-act="k-end">Terminar plan (vuelve a ser solo amigo)</button>`}`;
}

/* ---------- Revisión del progreso ---------- */
function kOpenReview(id) { UI.kr = { cid: id, data: null, err: null }; UI.modal = { kind: 'kreview' }; renderModal();
  COACH.clientData(id).then(d => { if (!UI.kr || UI.kr.cid !== id) return; UI.kr.data = d ? d.data : {}; UI.kr.at = d && d.updated_at; if (UI.modal && UI.modal.kind === 'kreview') renderModal(); })
    .catch(e => { if (!UI.kr) return; UI.kr.err = e.message || 'error'; if (UI.modal && UI.modal.kind === 'kreview') renderModal(); }); }
function coachReviewModal() {
  const R = UI.kr; if (!R) return ''; const c = COACH.clientOf(R.cid); const name = kName(R.cid) || 'Cliente';
  const head = `<div class="row between"><div><span class="lbl">Progreso de ${esc(name)}</span><h2>Revisión</h2></div><button class="btn sm" data-act="modal-close">Cerrar</button></div>`;
  if (R.err) return head + `<p>No pude leer sus entrenos: ${esc(R.err)}</p>`;
  if (!R.data) return head + '<p class="muted">Cargando sus entrenos…</p>';
  if (!c) return head + '<p>Ya no es tu cliente.</p>';
  const D = R.data, P = c.plan || {}; const t = todayStr(); const from = addDays(t, -21);
  const sess = Object.values(D.sessions || {}).filter(s => s && s.date >= from && s.date <= t).sort((a, b) => a.date < b.date ? 1 : -1);
  const strS = sess.filter(s => s.items && s.items.length && s.summary);
  const perWeek = (P.days || []).filter(d => d.t === 'str' && (d.items || []).length).length;
  const since = (D.coach && D.coach.since) || (c.created_at || '').slice(0, 10) || from;
  const weeks = Math.max(1, Math.min(3, Math.ceil((daysBetween(since > from ? since : from, t) + 1) / 7)));
  const planned = perWeek * weeks; const feel = strS.length ? avg(strS.map(s => s.feel || 3)) : null;
  const comp = strS.length ? avg(strS.map(s => s.summary.comp || 0)) : null;
  const dname = ty => { const i = /^K(\d)$/.exec(ty || ''); return i ? ((P.days[+i[1]] || {}).n || 'Fuerza') : ty === 'Z2' ? 'Cardio Zona 2' : ty === 'EXTRA' ? 'Extra' : ty || ''; };
  const feelTxt = f => f == null ? '—' : f <= 2 ? 'Fácil' : f < 3.5 ? 'Normal' : f < 4.5 ? 'Duro' : 'Muy duro';
  const bw = Object.entries(D.body || {}).filter(([, v]) => v && v.w).sort((a, b) => a[0] < b[0] ? -1 : 1);
  const bwNow = bw.length ? bw[bw.length - 1] : null, bwOld = bw.filter(([d]) => d <= from).pop() || bw[0];
  // Por ejercicio: lo que pusiste, dónde está ahora y las últimas series
  const prog = (D.progress && D.progress.ex) || {}, pref = (D.progress && D.progress.pref) || {};
  const exs = []; (P.days || []).forEach(d => (d.items || []).forEach(x => { if (EX[x.ex] && !exs.some(y => y.ex === x.ex)) exs.push(x); }));
  const lastOf = id => { for (const s of strS) { const it = s.items.find(i => i.exId === id); if (it) return { s, it }; } return null; };
  const VTX = { up: 'Sube reps', load_up: 'Sube peso', keep: 'Mantiene', down: 'Baja', capped: 'En el tope', skip: 'No lo hizo' };
  const rows = exs.map(x => { const e = EX[x.ex]; const st = prog[x.ex] || {}; const L = lastOf(x.ex); const ld = kLoaded(e);
    const sets = L ? L.it.sets.filter(z => z.done && !z.warm).map(z => (ld && +z.load ? fmtNum(+z.load) + '×' : '') + z.reps).join(' · ') : '';
    const v = L && L.it.res ? VTX[L.it.res.verdict] || '' : '';
    const pr = pref[x.ex] || {};
    return `<tr><td><b>${esc(e.n)}</b>${pr.rest ? `<br><small class="muted">descansa ${fmtSec(pr.rest)}</small>` : ''}${pr.sets ? `<br><small class="muted">${pr.sets > 0 ? '+' : ''}${pr.sets} serie</small>` : ''}</td><td>${ld && x.kg != null && x.kg !== '' ? fmtNum(+x.kg) + ' kg' : '—'}<br><small class="muted">${x.sets}×${x.min}${x.max > x.min ? '–' + x.max : ''}</small></td><td>${ld && st.load != null ? `<b>${fmtNum(st.load)} kg</b>` : '—'}${st.target ? `<br><small class="muted">obj. ${st.target}${e.kind === 'time' ? ' s' : ''}</small>` : ''}</td><td>${sets ? `<small>${sets}</small>` : '<small class="muted">sin datos</small>'}${v ? `<br><small class="chip ${/Baja|No lo/.test(v) ? 'warn' : 'ok'}">${v}</small>` : ''}</td></tr>`; }).join('');
  return head + `<p class="small muted" style="margin:0">Últimas 3 semanas · revisión ${c.review_at <= t ? '<b style="color:var(--warn)">pendiente</b>' : 'el ' + fmtDate(c.review_at)}${R.at ? ' · datos del ' + fmtDate(String(R.at).slice(0, 10)) : ''}</p>
    <div class="kstats"><span><b>${strS.length}/${planned}</b><small>sesiones de fuerza</small></span><span><b>${comp == null ? '—' : Math.round(comp * 100) + ' %'}</b><small>cumplimiento</small></span><span><b>${feelTxt(feel)}</b><small>cómo lo sintió</small></span><span><b>${bwNow ? fmtNum(bwNow[1].w) + ' kg' : '—'}</b><small>${bwNow && bwOld && bwOld !== bwNow ? (bwNow[1].w - bwOld[1].w >= 0 ? '+' : '') + fmtNum(+(bwNow[1].w - bwOld[1].w).toFixed(1)) + ' kg' : 'peso'}</small></span></div>
    <section class="stack"><span class="lbl">Ejercicios: lo que pusiste → cómo va</span><div class="plan-scroll"><table class="ktab"><thead><tr><th>Ejercicio</th><th>Tu plan</th><th>Ahora</th><th>Última vez</th></tr></thead><tbody>${rows || '<tr><td colspan="4">Sin ejercicios.</td></tr>'}</tbody></table></div></section>
    <section class="stack"><span class="lbl">Sesiones</span>${sess.length ? sess.map(s => `<div class="fr"><span class="chip">${fmtDate(s.date)}</span><span><b>${esc(dname(s.type))}</b><br><small class="muted">${s.summary ? Math.round((s.summary.comp || 0) * 100) + ' % · ' + feelTxt(s.feel) : s.cardio ? 'Cardio' : ''}${s.notes ? ' · «' + esc(String(s.notes).slice(0, 80)) + '»' : ''}</small></span><span></span></div>`).join('') : '<p class="small muted" style="margin:0">No entrenó en estas 3 semanas.</p>'}</section>
    ${(() => { const prs = sess.reduce((a, s) => a + ((s.summary && s.summary.prs) || []).length, 0); return prs ? `<p class="small" style="margin:0">🏆 <b>${prs}</b> récord${prs === 1 ? '' : 's'} personal${prs === 1 ? '' : 'es'} en estas 3 semanas.</p>` : ''; })()}
    <section class="stack" style="gap:6px"><span class="lbl">Comentario para ${esc(name)}</span>${P.msg ? `<small class="muted">Último (${fmtDate(P.msg.at)}): «${esc(P.msg.t)}»</small>` : ''}<textarea id="kmsg" rows="2" maxlength="500" placeholder="Qué va bien, qué cambiar, cómo te ha visto…"></textarea><button class="btn" data-act="k-msg">Enviar comentario</button><small class="muted">Lo verá en su pestaña Plan.</small></section>
    <div class="stack"><button class="btn primary block" data-act="k-edit" data-id="${R.cid}">Ajustar plan</button><button class="btn block" data-act="k-done" data-id="${R.cid}">Marcar revisado · próxima en 3 semanas</button></div>`;
}

/* ---------- Acciones ---------- */
// Marca o desmarca una tarjeta del selector sin volver a pintar la lista (las imágenes no se recargan)
function kMark(b, on) { const e = EX[b.dataset.id]; b.setAttribute('aria-pressed', String(on)); const sm = b.querySelector('small'); if (sm) sm.innerHTML = esc(K_KIND[e.kind] || '') + (on ? ' · <b class="kin">✓ Elegido · toca para quitar</b>' : ''); }
function kErr(e, what) { const m = (e && e.message) || 'error'; toast(/row-level|policy|permission/i.test(m) ? `No se pudo ${what}: ${/plan/.test(what) ? 'ya tiene otro entrenador o no sois amigos' : 'no tienes permiso'}` : /relation|does not exist|schema cache/i.test(m) ? 'Falta activar los entrenadores en la nube' : `No se pudo ${what}: ${m}`); }
function kAfter(msg) { return COACH.load().then(() => { coachSync(); if (msg) toast(msg); renderModal(); render(); }); }
function coachAct(a, b) {
  const K = UI.kp;
  switch (a) {
    case 'k-edit': kOpen(b.dataset.id); break;
    case 'k-review': kOpenReview(b.dataset.id); break;
    case 'k-close': if (K && K.dirty && !confirm('¿Salir sin guardar los cambios del plan?')) break; UI.kp = null; UI.modal = null; renderModal(); break;
    case 'k-day': K.day = +b.dataset.v; K.sw = false; renderModal(); break;
    case 'k-sw': K.sw = !K.sw; K.swTo = null; K.swWhen = K.swWhen || 'w0'; renderModal(); break;
    case 'k-sw-to': K.swTo = +b.dataset.v; renderModal(); break;
    case 'k-view': K.view = b.dataset.v; K.sw = false; renderModal(); break;
    case 'k-sw-when': K.swWhen = b.dataset.v; renderModal(); break;
    case 'k-sw-do': { const i = K.day, j = K.swTo; if (j == null || i === j) break; const P = K.plan; const pv = kView(K);
      if (K.swWhen === 'all') { [P.days[pv[i]], P.days[pv[j]]] = [P.days[pv[j]], P.days[pv[i]]];
        toast(`${K_DAYS[i]} y ${K_DAYS[j].toLowerCase()} intercambiados para siempre. Guarda los cambios.`); }
      else { const mon = kMon(K.swWhen === 'w1' ? 1 : 0); const pm = kPerm(P, mon); [pm[i], pm[j]] = [pm[j], pm[i]]; P.wk = P.wk || {};
        if (kIsId(pm)) delete P.wk[mon]; else P.wk[mon] = pm; K.view = K.swWhen;
        toast(`Semana del ${fmtDate(mon)}: ${K_DAYS[i].toLowerCase()} ↔ ${K_DAYS[j].toLowerCase()}. Guarda los cambios.`); }
      K.sw = false; K.swTo = null; K.dirty = true; renderModal(); break; }
    case 'k-wk-del': { const P = K.plan; if (P.wk) delete P.wk[b.dataset.v]; K.dirty = true; renderModal(); break; }
    case 'k-type': { const D = kD(K); D.t = b.dataset.v; K.dirty = true; renderModal(); if (D.t === 'str' && !(D.items || []).length) { K.pick = true; renderModal(); } break; }
    case 'k-pick': K.pick = true; K.q = ''; renderModal(); { const sh = document.querySelector('.modal .sheet'); if (sh) sh.scrollTop = 0; } break;
    case 'k-pickoff': K.pick = false; renderModal(); break;
    case 'k-g': K.g = b.dataset.v; renderModal(); break;
    case 'k-all': K.all = !K.all; renderModal(); break;
    case 'k-po-split': if (K.po) { K.po.split = b.dataset.v; renderModal(); } break;
    case 'k-po-dow': { const po = K.po; if (!po) break; const i = +b.dataset.v, on = po.dows.includes(i);
      if (on && po.dows.length <= 3) { toast('Mínimo 3 días por semana'); break; } if (!on && po.dows.length >= 6) { toast('Máximo 6 días: deja al menos uno de descanso'); break; }
      po.dows = on ? po.dows.filter(x => x !== i) : [...po.dows, i].sort((x, y) => x - y); renderModal(); break; }
    case 'k-zero': { const has = K.plan.days.some(d => d.t === 'str' && (d.items || []).length);
      if (has && !confirm('Se vacían todos los días para armarlo desde cero. ¿Continuar?')) break;
      K.plan.days = kEmpty().days; while (K.plan.days.length < 7) K.plan.days.push({ t: 'rest', n: '', items: [] }); K.plan.wk = {}; K.cur = false; K.dirty = true; K.view = 'base'; K.day = 0; toast('Plan vacío: elige el tipo de cada día y añade ejercicios'); renderModal(); break; }
    case 'k-ask': { const id = b.dataset.id; const nm = kName(id) || 'tu amigo'; b.disabled = true;
      const by = (S.sys && S.sys.name) || (typeof myCardData === 'function' ? myCardData().name : '') || 'Tu entrenador';
      COACH.savePlan(id, { by, v: Date.now(), days: [] }, true).then(() => kAfter(`Solicitud enviada a ${nm}`)).catch(e => { b.disabled = false; kErr(e, 'enviar la solicitud'); }); break; }
    case 'k-cur': { const c = KCD[K.cid]; if (!c || !c.data) break; const has = K.plan.days.some(d => d.t === 'str' && (d.items || []).length);
      if (has && !confirm('Se reemplazan los días del plan por el que tiene ahora. ¿Continuar?')) break;
      try { K.plan.days = kPropose(c.data, null); K.plan.wk = {}; K.cur = true; K.dirty = true; K.view = 'base'; const f = K.plan.days.findIndex(d => d.t === 'str'); K.day = f >= 0 ? f : 0; toast('Su plan actual, listo para editar'); } catch (e) { console.warn(e); toast('No se pudo cargar su plan'); }
      renderModal(); break; }
    case 'k-accept': b.disabled = true; COACH.accept().then(() => kAfter('Aceptado: ya tienes entrenador')).catch(e => { b.disabled = false; kErr(e, 'aceptar'); }); break;
    case 'k-reject': if (!confirm('¿Rechazar la solicitud? Sigues con tu plan automático.')) break; b.disabled = true; COACH.end(USER.id).then(() => kAfter('Solicitud rechazada')).catch(e => { b.disabled = false; kErr(e, 'rechazar'); }); break;
    case 'k-cancel': if (!confirm('¿Cancelar la solicitud de entrenador?')) break; COACH.end(b.dataset.id).then(() => kAfter('Solicitud cancelada')).catch(e => kErr(e, 'cancelar')); break;
    case 'k-propose': { const c = KCD[K.cid]; if (!c || !c.data) break; const has = K.plan.days.some(d => d.t === 'str' && (d.items || []).length);
      if (has && !confirm('La propuesta reemplaza los días del plan actual. ¿Continuar?')) break;
      try { K.plan.days = kPropose(c.data, K.po); K.plan.wk = {}; K.dirty = true; K.view = 'base'; const f = K.plan.days.findIndex(d => d.t === 'str'); K.day = f >= 0 ? f : 0;
        toast('Propuesta creada: revísala y guarda'); } catch (e) { console.warn(e); toast('No se pudo crear la propuesta'); }
      renderModal(); break; }
    case 'k-tpl-save': { const n = prompt('Nombre de la plantilla', (kName(K.cid) ? 'Plan de ' + kName(K.cid) : 'Mi plantilla')); if (!n) break;
      S.coachTpl = (S.coachTpl || []).filter(t => t.n !== n); S.coachTpl.unshift({ n: n.slice(0, 40), at: todayStr(), days: clone(K.plan.days), note: K.plan.note || '' }); S.coachTpl = S.coachTpl.slice(0, 20);
      persist(); toast('Plantilla guardada'); renderModal(); break; }
    case 'k-msg': { const R = UI.kr; const c = R && COACH.clientOf(R.cid); const el = document.getElementById('kmsg'); const t = el && el.value.trim(); if (!c || !t) break;
      const P = clone(c.plan || {}); P.msg = { t: t.slice(0, 500), at: todayStr() }; P.v = Date.now(); b.disabled = true;
      COACH.savePlan(R.cid, P, false).then(() => kAfter('Comentario enviado')).catch(e => { b.disabled = false; kErr(e, 'enviar el comentario'); }); break; }
    case 'k-add': { const id = b.dataset.id, e = EX[id]; const D = kD(K); D.items = D.items || [];
      const t = e.kind === 'time'; const at = D.items.findIndex(x => x.ex === id);
      if (at >= 0) { D.items.splice(at, 1); K.dirty = true; toast(`${e.n} quitado`); kMark(b, false); const ok0 = document.querySelector('[data-act="k-pickoff"].primary'); if (ok0) ok0.textContent = `Listo (${D.items.length} ejercicios)`; break; }
      const hist = KCD[K.cid] && KCD[K.cid].data && KCD[K.cid].data.progress && KCD[K.cid].data.progress.ex && KCD[K.cid].data.progress.ex[id];
      D.items.push({ ex: id, sets: 3, min: t ? 20 : 8, max: t ? 40 : 12, kg: kLoaded(e) ? (hist && hist.load != null ? +hist.load : e.kind === 'bw' ? 0 : e.start || 0) : null, rest: t ? 45 : (e.kind === 'bb' ? 120 : 90), note: '' });
      K.dirty = true; toast(`${e.n} añadido`); kMark(b, true); const okb = document.querySelector('[data-act="k-pickoff"].primary'); if (okb) okb.textContent = `Listo (${D.items.length} ejercicios)`; break; }
    case 'k-del': { const D = kD(K); D.items.splice(+b.dataset.j, 1); K.dirty = true; renderModal(); break; }
    case 'k-mv': { const D = kD(K); const j = +b.dataset.j, k = j + +b.dataset.v; if (k < 0 || k >= D.items.length) break; [D.items[j], D.items[k]] = [D.items[k], D.items[j]]; K.dirty = true; renderModal(); break; }
    case 'k-save': {
      const P = K.plan; P.v = Date.now(); if (P.wk) { for (const m of Object.keys(P.wk)) if (m < kMon(0) || !Array.isArray(P.wk[m]) || kIsId(P.wk[m])) delete P.wk[m]; if (!Object.keys(P.wk).length) delete P.wk; } P.by = (S.sys && S.sys.name) || (typeof myCardData === 'function' ? myCardData().name : '') || 'Tu entrenador';
      P.days.forEach(d => { if (d.t !== 'str') d.items = []; (d.items || []).forEach(x => { x.sets = Math.max(1, Math.min(10, Math.round(+x.sets || 3))); x.min = Math.max(1, Math.round(+x.min || 8)); x.max = Math.max(x.min, Math.round(+x.max || x.min)); x.rest = Math.max(15, Math.min(300, Math.round(+x.rest || 90))); if (x.kg != null && x.kg !== '') x.kg = Math.max(0, +x.kg); }); });
      b.disabled = true; const nm = kName(K.cid) || 'tu cliente'; const isNew = K.isNew;
      COACH.savePlan(K.cid, P, false).then(() => COACH.load()).then(() => { if (!COACH.clientOf(K.cid)) throw new Error('row-level'); UI.kp = null; UI.modal = null; renderModal(); render();
        FX.system(isNew ? 'Plan enviado' : 'Plan guardado', isNew ? `${nm} verá su nuevo plan al abrir la app.` : `${nm} verá los cambios al abrir la app.`, 'gold'); })
        .catch(e => { b.disabled = false; kErr(e, 'guardar el plan'); });
      break; }
    case 'k-end': { const nm = kName(K.cid) || 'tu cliente'; if (!confirm(`¿Terminar el plan de ${nm}? Volverá a su plan automático y quedará solo como amigo.`)) break;
      COACH.end(K.cid).then(() => { UI.kp = null; UI.modal = null; return kAfter(`${nm} vuelve a ser tu amigo`); }).catch(e => kErr(e, 'terminar el plan')); break; }
    case 'k-done': COACH.reviewed(b.dataset.id).then(() => { UI.modal = null; return kAfter('Revisado: te aviso otra vez en 3 semanas'); }).catch(e => kErr(e, 'marcar revisado')); break;
    case 'k-role': { const on = b.dataset.v === '1'; const nm = kName(b.dataset.id) || 'tu amigo'; if (!on && !confirm(`¿Quitar a ${nm} el rol de entrenador?`)) break; b.disabled = true;
      COACH.setCoach(b.dataset.id, on).then(() => kAfter(on ? `${nm} ya es entrenador` : `${nm} ya no es entrenador`)).catch(e => { b.disabled = false; kErr(e, 'cambiar el rol'); }); break; }
    case 'k-leave': if (!confirm(`¿Dejar el plan de ${S.coach ? S.coach.name : 'tu entrenador'}? Volverás a tu plan automático.`)) break;
      COACH.end(USER.id).then(() => kAfter()).catch(e => kErr(e, 'dejar el plan')); break;
  }
}
document.addEventListener('input', e => {
  const el = e.target; const K = UI.kp; if (!K) return;
  if (el.id === 'kq') { K.q = el.value; const g = $('#kgrid'); if (g) { g.innerHTML = kPickGrid(); mountAnims(g); } return; }
  const k = el.dataset && el.dataset.kp; if (!k) return; K.dirty = true;
  const D = kD(K);
  if (k === 'n') { D.n = el.value; return; }
  if (k === 'note') { K.plan.note = el.value; return; }
  const [j, f] = k.split(':'); const x = D.items[+j]; if (!x) return;
  x[f] = f === 'note' ? el.value : (el.value === '' ? (f === 'kg' ? null : '') : +String(el.value).replace(',', '.'));
});
document.addEventListener('change', e => {
  const el = e.target; const K = UI.kp; if (!K || el.value === '') return;
  if (el.id === 'ktpl') { const t = (S.coachTpl || [])[+el.value]; if (!t) return; if (K.plan.days.some(d => d.t === 'str' && (d.items || []).length) && !confirm(`¿Usar la plantilla «${t.n}»? Reemplaza los días actuales.`)) { el.value = ''; return; }
    K.plan.days = clone(t.days); while (K.plan.days.length < 7) K.plan.days.push({ t: 'rest', n: '', items: [] }); if (t.note && !K.plan.note) K.plan.note = t.note; K.plan.wk = {}; K.dirty = true;
    const hist = (KCD[K.cid] && KCD[K.cid].data && KCD[K.cid].data.progress && KCD[K.cid].data.progress.ex) || {}; K.plan.days.forEach(d => (d.items || []).forEach(x => { if (hist[x.ex] && hist[x.ex].load != null && EX[x.ex] && kLoaded(EX[x.ex])) x.kg = +hist[x.ex].load; }));
    toast(`Plantilla «${t.n}» aplicada`); renderModal(); return; }
  if (el.id !== 'kcopy') return;
  const src = K.plan.days[+el.value]; const D = kD(K);
  D.items = clone(src.items || []); if (src.n) D.n = src.n; if (src.sub) D.sub = src.sub; D.t = 'str'; K.dirty = true; renderModal();
});
