/*
 * StatUp · amigos, rival y licencias de cazador (Supabase).
 * Tablas: plan12_profiles (ficha pública: solo la ven tú y tus amigos)
 *         plan12_friendships (solicitudes y amistades).
 * Se añade a alguien por su código de cazador (p. ej. SU-4F9K2B) o por correo.
 */
"use strict";
const SOCIAL = (() => {
  const db = () => SB;
  const me = () => USER;
  let last = '', cache = null, err = null;
  const ok = () => !!(SB && USER);
  const codeOf = id => 'SU-' + String(id || '').replace(/-/g, '').slice(0, 6).toUpperCase();

  async function publish(card) {
    if (!ok()) return;
    const row = { user_id: me().id, email: (me().email || '').toLowerCase(), code: codeOf(me().id), display_name: (card.name || 'Cazador').slice(0, 30), card };
    const key = JSON.stringify(Object.assign({}, row, { card: Object.assign({}, card, { updated: '' }) }));
    if (key === last) return;
    const { error } = await db().from('plan12_profiles').upsert(Object.assign(row, { updated_at: new Date().toISOString() }));
    if (error) { err = error; console.warn('ficha', error); return; }
    last = key; err = null;
  }
  async function load() {
    if (!ok()) return null;
    const uid = me().id;
    const { data: links, error } = await db().from('plan12_friendships').select('id, requester, addressee, status, created_at');
    if (error) { err = error; throw error; }
    const others = [...new Set(links.map(l => (l.requester === uid ? l.addressee : l.requester)))];
    const { data: prof, error: e2 } = await db().from('plan12_profiles').select('user_id, code, display_name, card, updated_at').in('user_id', [uid, ...others]);
    if (e2) { err = e2; throw e2; }
    const byId = Object.fromEntries((prof || []).map(p => [p.user_id, p]));
    const item = l => { const o = l.requester === uid ? l.addressee : l.requester; return { id: l.id, since: l.created_at, user_id: o, profile: byId[o] || { user_id: o, display_name: 'Cazador desconocido', card: {} } }; };
    cache = {
      me: byId[uid] || null,
      friends: links.filter(l => l.status === 'accepted').map(item),
      incoming: links.filter(l => l.status === 'pending' && l.addressee === uid).map(item),
      outgoing: links.filter(l => l.status === 'pending' && l.requester === uid).map(item),
      at: Date.now(),
    };
    err = null; return cache;
  }
  async function find(q) {
    const { data, error } = await db().rpc('plan12_find_user', { p_q: String(q || '').trim() });
    if (error) throw error;
    return data && data[0] ? data[0] : null;
  }
  async function request(userId) { const { error } = await db().from('plan12_friendships').insert({ requester: me().id, addressee: userId }); if (error) throw error; }
  async function accept(id) { const { error } = await db().from('plan12_friendships').update({ status: 'accepted' }).eq('id', id); if (error) throw error; }
  async function remove(id) { const { error } = await db().from('plan12_friendships').delete().eq('id', id); if (error) throw error; }
  return { ok, codeOf, publish, load, find, request, accept, remove, get cache() { return cache; }, get error() { return err; } };
})();
