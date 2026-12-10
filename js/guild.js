/*
 * StatUp · Gremios.
 * El líder es siempre el miembro con más XP: "el más fuerte manda".
 * Solo el líder cambia nombre, lema y emblema (también lo comprueba Supabase).
 */
"use strict";

/* ---------- Emblemas ---------- */
const G_SHAPES = {
  escudo: 'M50 3 L92 15 V48 C92 73 73 89 50 97 C27 89 8 73 8 48 V15 Z',
  circulo: 'M50 3 A47 47 0 1 1 49.9 3 Z',
  hexagono: 'M50 3 L92 27 V73 L50 97 L8 73 V27 Z',
  diamante: 'M50 2 L96 50 L50 98 L4 50 Z',
  puntiagudo: 'M8 6 H92 V40 C92 66 74 84 50 98 C26 84 8 66 8 40 Z',
  octogono: 'M31 3 H69 L97 31 V69 L69 97 H31 L3 69 V31 Z',
  estrella: 'M50 2 L61 22 L84 16 L78 39 L98 50 L78 61 L84 84 L61 78 L50 98 L39 78 L16 84 L22 61 L2 50 L22 39 L16 16 L39 22 Z',
  sello: 'M50 2 L58 9 L68 5 L73 14 L84 14 L85 25 L94 31 L90 41 L97 50 L90 59 L94 69 L85 75 L84 86 L73 86 L68 95 L58 91 L50 98 L42 91 L32 95 L27 86 L16 86 L15 75 L6 69 L10 59 L3 50 L10 41 L6 31 L15 25 L16 14 L27 14 L32 5 L42 9 Z',
  pentagono: 'M50 3 L96 37 L78 95 H22 L4 37 Z',
  estandarte: 'M10 4 H90 V92 L50 76 L10 92 Z',
};
// fg = color principal del icono, ac = acento, bg = fondo (para huecos)
const G_ICONS = {
  toro: { n: 'Toro', d: (fg, ac, bg) => `
    <path d="M33 33 C20 33 9 25 8 8 C15 19 24 23 37 25 Z" fill="${fg}"/>
    <path d="M67 33 C80 33 91 25 92 8 C85 19 76 23 63 25 Z" fill="${fg}"/>
    <path d="M31 38 L14 41 Q20 50 32 50 Z M69 38 L86 41 Q80 50 68 50 Z" fill="${fg}"/>
    <path d="M33 26 Q50 19 67 26 L71 42 Q70 56 63 64 L62 78 Q50 90 38 78 L37 64 Q30 56 29 42 Z" fill="${fg}"/>
    <path d="M36 44 L47 50 L37 52 Z M64 44 L53 50 L63 52 Z" fill="${ac}"/>
    <path d="M50 30 L54 40 L50 44 L46 40 Z" fill="${bg}" opacity=".55"/>
    <circle cx="44.5" cy="76" r="2.6" fill="${bg}"/><circle cx="55.5" cy="76" r="2.6" fill="${bg}"/>
    <circle cx="50" cy="84" r="6" fill="none" stroke="${ac}" stroke-width="2.6"/>` },
  lobo: { n: 'Lobo', d: (fg, ac, bg) => `
    <path d="M18 8 L37 32 L50 28 L63 32 L82 8 L80 45 Q73 66 50 92 Q27 66 20 45 Z" fill="${fg}"/>
    <path d="M24 18 L33 31 L26 34 Z M76 18 L67 31 L74 34 Z" fill="${bg}" opacity=".5"/>
    <path d="M32 47 L45 52 L34 55 Z M68 47 L55 52 L66 55 Z" fill="${ac}"/>
    <path d="M44 74 L56 74 L50 82 Z" fill="${bg}"/>
    <path d="M50 36 L50 66" stroke="${bg}" stroke-width="2" opacity=".35"/>` },
  llama: { n: 'Llama', d: (fg, ac) => `
    <path d="M50 6 C63 27 80 36 76 62 C73 81 61 92 50 92 C39 92 24 81 24 62 C24 47 35 41 37 28 C44 39 46 46 50 48 C53 35 48 21 50 6 Z" fill="${fg}"/>
    <path d="M50 50 C59 61 63 70 59 79 C56 86 44 86 41 79 C38 70 45 61 50 50 Z" fill="${ac}"/>` },
  rayo: { n: 'Rayo', d: (fg, ac) => `
    <path d="M60 4 L22 54 H46 L36 96 L78 40 H54 Z" fill="${fg}"/>
    <path d="M57 14 L32 50 H50 L44 78" fill="none" stroke="${ac}" stroke-width="3" stroke-linejoin="round"/>` },
  espadas: { n: 'Espadas', d: (fg, ac) => {
    const sw = `<path d="M47.5 8 L50 3 L52.5 8 L53.5 64 H46.5 Z" fill="${fg}"/><path d="M36 64 H64 V70 H36 Z" fill="${ac}"/><path d="M47.5 70 H52.5 V84 H47.5 Z" fill="${fg}"/><circle cx="50" cy="88" r="4.5" fill="${ac}"/>`;
    return `<g transform="rotate(-38 50 52)">${sw}</g><g transform="rotate(38 50 52)">${sw}</g>`; } },
  calavera: { n: 'Calavera', d: (fg, ac, bg) => `
    <path d="M50 10 C27 10 16 27 16 46 C16 58 24 65 30 67 L30 82 H70 V67 C76 65 84 58 84 46 C84 27 73 10 50 10 Z" fill="${fg}"/>
    <circle cx="36" cy="46" r="9.5" fill="${bg}"/><circle cx="64" cy="46" r="9.5" fill="${bg}"/>
    <circle cx="36" cy="47" r="3.2" fill="${ac}"/><circle cx="64" cy="47" r="3.2" fill="${ac}"/>
    <path d="M50 56 L44 66 H56 Z" fill="${bg}"/>
    <path d="M40 73 V82 M46.5 73 V82 M53.5 73 V82 M60 73 V82" stroke="${bg}" stroke-width="2.4"/>` },
  corona: { n: 'Corona', d: (fg, ac) => `
    <path d="M12 74 L18 26 L35 48 L50 16 L65 48 L82 26 L88 74 Z" fill="${fg}"/>
    <path d="M12 78 H88 V90 H12 Z" fill="${fg}"/>
    <circle cx="50" cy="60" r="6" fill="${ac}"/><circle cx="30" cy="64" r="4" fill="${ac}"/><circle cx="70" cy="64" r="4" fill="${ac}"/>
    <circle cx="18" cy="24" r="4" fill="${ac}"/><circle cx="50" cy="13" r="4.5" fill="${ac}"/><circle cx="82" cy="24" r="4" fill="${ac}"/>` },
  aguila: { n: 'Águila', d: (fg, ac, bg) => `
    <path d="M50 30 C40 20 24 18 6 22 C18 26 22 32 20 38 C28 36 34 38 36 44 C28 46 24 52 26 60 C34 54 40 56 44 62 L44 84 L50 94 L56 84 L56 62 C60 56 66 54 74 60 C76 52 72 46 64 44 C66 38 72 36 80 38 C78 32 82 26 94 22 C76 18 60 20 50 30 Z" fill="${fg}"/>
    <path d="M50 14 C56 14 60 19 60 25 L66 28 L58 31 C56 34 53 35 50 35 C45 35 41 31 41 25 C41 19 45 14 50 14 Z" fill="${fg}"/>
    <path d="M60 25 L68 28 L59 31 Z" fill="${ac}"/><circle cx="52.5" cy="23.5" r="2.2" fill="${bg}"/>` },
  pesa: { n: 'Pesa', d: (fg, ac) => `
    <rect x="8" y="34" width="10" height="32" rx="3" fill="${fg}"/><rect x="82" y="34" width="10" height="32" rx="3" fill="${fg}"/>
    <rect x="19" y="26" width="12" height="48" rx="3" fill="${fg}"/><rect x="69" y="26" width="12" height="48" rx="3" fill="${fg}"/>
    <rect x="31" y="45" width="38" height="10" rx="2" fill="${ac}"/>` },
  kettlebell: { n: 'Pesa rusa', d: (fg, ac, bg) => `
    <path d="M34 40 C30 14 70 14 66 40" fill="none" stroke="${fg}" stroke-width="9"/>
    <path d="M50 34 C72 34 84 50 84 66 C84 80 76 90 64 92 H36 C24 90 16 80 16 66 C16 50 28 34 50 34 Z" fill="${fg}"/>
    <path d="M38 62 H62" stroke="${ac}" stroke-width="6" stroke-linecap="round"/>` },
  trebol: { n: 'Trébol', d: (fg, ac) => `
    <circle cx="50" cy="28" r="17" fill="${fg}"/><circle cx="29" cy="52" r="17" fill="${fg}"/><circle cx="71" cy="52" r="17" fill="${fg}"/><circle cx="50" cy="72" r="17" fill="${fg}"/>
    <path d="M50 54 Q56 78 70 94" fill="none" stroke="${fg}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="50" cy="50" r="7" fill="${ac}"/>` },
  estrella: { n: 'Estrella', d: (fg, ac) => `
    <path d="M50 4 L62 36 L96 37 L69 58 L79 92 L50 72 L21 92 L31 58 L4 37 L38 36 Z" fill="${fg}"/>
    <path d="M50 30 L56 45 L72 46 L59 56 L64 72 L50 63 L36 72 L41 56 L28 46 L44 45 Z" fill="${ac}"/>` },
  luna: { n: 'Luna', d: (fg, ac) => `
    <path d="M62 6 C34 8 14 30 14 54 C14 78 34 96 60 94 C40 86 30 70 30 52 C30 32 42 14 62 6 Z" fill="${fg}"/>
    <path d="M70 30 L73 39 L82 42 L73 45 L70 54 L67 45 L58 42 L67 39 Z" fill="${ac}"/><circle cx="80" cy="66" r="4" fill="${ac}"/>` },
  sol: { n: 'Sol', d: (fg, ac) => `
    ${Array.from({ length: 12 }, (_, i) => `<path d="M50 4 L55 22 H45 Z" fill="${fg}" transform="rotate(${i * 30} 50 50)"/>`).join('')}
    <circle cx="50" cy="50" r="24" fill="${fg}"/><circle cx="50" cy="50" r="13" fill="${ac}"/>` },
  montana: { n: 'Montaña', d: (fg, ac) => `
    <path d="M4 88 L36 30 L52 58 L66 40 L96 88 Z" fill="${fg}"/>
    <path d="M36 30 L46 48 L40 44 L34 52 L28 44 Z M66 40 L74 53 L68 50 L62 55 L60 50 Z" fill="${ac}"/>
    <circle cx="78" cy="16" r="8" fill="${ac}"/>` },
  hacha: { n: 'Hachas', d: (fg, ac) => {
    const ax = `<path d="M48 8 H53 V92 H48 Z" fill="${ac}"/><path d="M53 12 C70 10 84 20 86 38 C76 32 64 32 53 36 Z" fill="${fg}"/><path d="M48 12 C31 10 17 20 15 38 C25 32 37 32 48 36 Z" fill="${fg}"/>`;
    return `<g transform="rotate(-30 50 50)">${ax}</g><g transform="rotate(30 50 50)">${ax}</g>`; } },
  tridente: { n: 'Tridente', d: (fg, ac) => `
    <path d="M47 30 H53 V94 H47 Z" fill="${fg}"/>
    <path d="M22 8 L28 20 L28 34 Q28 44 50 44 Q72 44 72 34 L72 20 L78 8 L80 36 Q80 54 50 54 Q20 54 20 36 Z" fill="${fg}"/>
    <path d="M50 4 L56 18 H44 Z" fill="${fg}"/><path d="M44 62 H56 V70 H44 Z" fill="${ac}"/>` },
  garra: { n: 'Garras', d: (fg, ac) => `
    <path d="M22 10 Q38 46 28 92 Q48 52 30 10 Z" fill="${fg}"/>
    <path d="M44 6 Q58 46 48 94 Q68 50 52 6 Z" fill="${ac}"/>
    <path d="M66 10 Q80 46 72 92 Q90 52 74 10 Z" fill="${fg}"/>` },
  ojo: { n: 'Ojo', d: (fg, ac, bg) => `
    <path d="M4 50 Q50 4 96 50 Q50 96 4 50 Z" fill="${fg}"/>
    <circle cx="50" cy="50" r="20" fill="${bg}"/><circle cx="50" cy="50" r="13" fill="${ac}"/>
    <path d="M50 38 C47 46 47 54 50 62 C53 54 53 46 50 38 Z" fill="${bg}"/>` },
  gema: { n: 'Gema', d: (fg, ac, bg) => `
    <path d="M24 12 H76 L96 38 L50 94 L4 38 Z" fill="${fg}"/>
    <path d="M4 38 H96 M24 12 L36 38 L50 94 L64 38 L76 12 M36 38 L50 12 L64 38" fill="none" stroke="${bg}" stroke-width="2.5" opacity=".7"/>
    <path d="M36 38 L50 12 L64 38 Z" fill="${ac}" opacity=".85"/>` },
  alas: { n: 'Alas', d: (fg, ac) => `
    <path d="M46 40 C34 20 16 14 2 18 C10 24 12 30 10 36 C18 34 24 36 26 42 C18 44 14 50 16 58 C24 52 30 54 34 60 C30 66 32 72 38 76 C40 66 44 58 46 54 Z" fill="${fg}"/>
    <path d="M54 40 C66 20 84 14 98 18 C90 24 88 30 90 36 C82 34 76 36 74 42 C82 44 86 50 84 58 C76 52 70 54 66 60 C70 66 68 72 62 76 C60 66 56 58 54 54 Z" fill="${fg}"/>
    <path d="M50 30 L58 46 L50 62 L42 46 Z" fill="${ac}"/>` },
  dragon: { n: 'Dragón', d: (fg, ac, bg) => `
    <path d="M30 20 L40 34 L52 30 L44 16 L58 24 L70 22 L64 34 C80 38 92 50 92 62 L74 60 L82 74 L64 68 L60 84 L50 72 C40 80 26 82 14 76 C24 72 30 66 32 58 C22 58 14 52 10 44 C20 46 28 44 34 40 Z" fill="${fg}"/>
    <path d="M58 44 L70 46 L62 50 Z" fill="${ac}"/><path d="M76 60 L86 62" stroke="${bg}" stroke-width="2"/>` },
  leon: { n: 'León', d: (fg, ac, bg) => `
    ${Array.from({ length: 14 }, (_, i) => `<path d="M50 4 L58 22 H42 Z" fill="${fg}" transform="rotate(${i * 360 / 14} 50 52)"/>`).join('')}
    <circle cx="50" cy="52" r="30" fill="${fg}"/>
    <path d="M30 40 Q50 30 70 40 L66 64 Q50 80 34 64 Z" fill="${bg}" opacity=".35"/>
    <path d="M36 46 L46 50 L37 53 Z M64 46 L54 50 L63 53 Z" fill="${ac}"/>
    <path d="M44 62 L56 62 L50 69 Z" fill="${bg}"/><path d="M50 69 V74 M50 74 Q44 78 40 74 M50 74 Q56 78 60 74" stroke="${bg}" stroke-width="2" fill="none"/>` },
  serpiente: { n: 'Serpiente', d: (fg, ac, bg) => `
    <path d="M66 14 C86 14 90 40 68 44 L36 50 C20 53 20 74 38 74 L70 74 C78 74 80 84 72 88 L30 92" fill="none" stroke="${fg}" stroke-width="12" stroke-linecap="round"/>
    <circle cx="64" cy="14" r="11" fill="${fg}"/><circle cx="61" cy="12" r="2.6" fill="${ac}"/>
    <path d="M54 16 L44 14 M44 14 L40 10 M44 14 L40 18" stroke="${ac}" stroke-width="2.2" stroke-linecap="round"/>` },
  fenix: { n: 'Fénix', d: (fg, ac) => `
    <path d="M50 22 C38 4 20 4 6 14 C20 16 26 24 28 34 C18 36 12 44 12 54 C22 48 32 50 38 56 C34 66 36 76 44 84 L50 96 L56 84 C64 76 66 66 62 56 C68 50 78 48 88 54 C88 44 82 36 72 34 C74 24 80 16 94 14 C80 4 62 4 50 22 Z" fill="${fg}"/>
    <path d="M50 30 C56 42 60 50 56 62 C54 70 46 70 44 62 C40 50 44 42 50 30 Z" fill="${ac}"/>` },
  cuernos: { n: 'Oni', d: (fg, ac, bg) => `
    <path d="M24 30 C16 18 18 8 26 2 C26 14 32 20 38 24 Z M76 30 C84 18 82 8 74 2 C74 14 68 20 62 24 Z" fill="${ac}"/>
    <path d="M50 18 C28 18 18 34 20 54 C22 74 34 92 50 92 C66 92 78 74 80 54 C82 34 72 18 50 18 Z" fill="${fg}"/>
    <path d="M30 46 L46 52 L32 56 Z M70 46 L54 52 L68 56 Z" fill="${ac}"/>
    <path d="M34 70 Q50 62 66 70 L62 80 Q50 74 38 80 Z" fill="${bg}"/>
    <path d="M40 70 L42 76 M60 70 L58 76" stroke="${fg}" stroke-width="2.5"/>` },
};const G_COLORS = [
  { n: 'Negro y oro', bg: '#0B0B10', fg: '#E9E4D8', ac: '#E23B3B', rim: '#C9A24A' },
  { n: 'Cian', bg: '#071A2B', fg: '#E8F7FF', ac: '#3EC6FF', rim: '#3EC6FF' },
  { n: 'Violeta', bg: '#150B2A', fg: '#EDE4FF', ac: '#B48CFF', rim: '#8B5CFF' },
  { n: 'Carmesí', bg: '#2A0709', fg: '#FFE7E2', ac: '#FFC83D', rim: '#FF4D5E' },
  { n: 'Esmeralda', bg: '#06231A', fg: '#E6FFF4', ac: '#3DF5A8', rim: '#3DF5A8' },
  { n: 'Oro', bg: '#1E1606', fg: '#FFF3D1', ac: '#FF8A3D', rim: '#FFC83D' },
  { n: 'Hielo', bg: '#0A1C2A', fg: '#F2FBFF', ac: '#9BE8FF', rim: '#CFF4FF' },
  { n: 'Lava', bg: '#1A0603', fg: '#FFB14A', ac: '#FF3D00', rim: '#FF6A1A' },
  { n: 'Sombra', bg: '#08080A', fg: '#9AA0AE', ac: '#B48CFF', rim: '#3A3F4D' },
  { n: 'Sangre', bg: '#120204', fg: '#D7263D', ac: '#F5F5F5', rim: '#8A0F1E' },
  { n: 'Bosque', bg: '#0C1A0C', fg: '#C8E6A0', ac: '#F2C14E', rim: '#6BA34A' },
  { n: 'Océano', bg: '#04132A', fg: '#7FD1FF', ac: '#FFFFFF', rim: '#1E6FD9' },
  { n: 'Rosa neón', bg: '#1E0618', fg: '#FFE0F4', ac: '#FF3DB4', rim: '#FF3DB4' },
  { n: 'Tóxico', bg: '#0E1606', fg: '#D6FF3D', ac: '#0E1606', rim: '#9BE21E' },
  { n: 'Plata', bg: '#121418', fg: '#E6E9EF', ac: '#3EC6FF', rim: '#AEB6C4' },
  { n: 'Real', bg: '#140A2E', fg: '#FFD86B', ac: '#E23B3B', rim: '#FFC83D' },
  { n: 'Blanco', bg: '#EEF1F6', fg: '#141824', ac: '#E23B3B', rim: '#141824' },
  { n: 'Atardecer', bg: '#2A0E1C', fg: '#FFD0A0', ac: '#FF5E7E', rim: '#FF9A3D' },
];
const G_DEFAULT = { shape: 'escudo', icon: 'toro', color: 0 };
let gUid = 0;
function emblemSVG(em, size, cls) {
  em = Object.assign({}, G_DEFAULT, em || {});
  const C = G_COLORS[em.color] || G_COLORS[0];
  const sh = G_SHAPES[em.shape] || G_SHAPES.escudo;
  const id = 'ge' + (++gUid);
  const inner = em.img
    ? `<clipPath id="${id}c"><path d="${sh}"/></clipPath><image href="${em.img}" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}c)"/>`
    : `<g transform="translate(19 17) scale(.62)">${(G_ICONS[em.icon] || G_ICONS.toro).d(C.fg, C.ac, C.bg)}</g>`;
  return `<svg class="emblem ${cls || ''}" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
    <defs><radialGradient id="${id}g" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="${C.rim}" stop-opacity=".28"/><stop offset=".55" stop-color="${C.bg}"/><stop offset="1" stop-color="${C.bg}"/></radialGradient></defs>
    <path d="${sh}" fill="url(#${id}g)"/>${inner}
    <path d="${sh}" fill="none" stroke="${C.rim}" stroke-width="3.2"/>
    <path d="${sh}" fill="none" stroke="${C.rim}" stroke-width="1" opacity=".55" transform="translate(50 50) scale(.9) translate(-50 -50)"/></svg>`;
}

/* ---------- Datos ---------- */
const G_RANKS = [
  { r: 'E', n: 'Gremio novato', min: 0 }, { r: 'D', n: 'Gremio en ascenso', min: 1500 },
  { r: 'C', n: 'Gremio veterano', min: 6000 }, { r: 'B', n: 'Gremio de élite', min: 15000 },
  { r: 'A', n: 'Gremio legendario', min: 35000 }, { r: 'S', n: 'Gremio de rango S', min: 80000 },
];
const gRank = p => [...G_RANKS].reverse().find(x => p >= x.min) || G_RANKS[0];
/* Cara grande (líder / ficha): foto propia si la subió (la grande primero), si no el personaje con su pelo */
function gFace(k) {
  const lk = (k && k.look) || {}; const src = okPh(lk.pf) ? lk.pf : okPh(lk.ph) ? lk.ph : '';
  return src ? `<img class="glav" src="${esc(src)}" alt="">` : faceSm(k && k.avatar, lk).replace('class="facesm"', 'class="glav"');
}
function guildMembers(g) {
  const uid = USER && USER.id;
  return (g.roster || []).filter(m => m.status === 'member').map(m => {
    const k = Object.assign({}, m.card || {});
    if (m.user_id === uid) Object.assign(k, myCardData());
    return { id: m.user_id, me: m.user_id === uid, name: m.user_id === uid ? (k.name || 'Tú') : (m.display_name || k.name || 'Sin nombre'), k, xp: +k.xp || 0, joined: m.joined_at };
  }).sort((a, b) => b.xp - a.xp || String(a.joined).localeCompare(String(b.joined)));
}
function gLoad(force) {
  if (!SOCIAL.ok() || UI.gLoading) return;
  if (!force && SOCIAL.guild && Date.now() - SOCIAL.guild.at < 60000) return;
  UI.gLoading = true;
  const p = SOCIAL.cache ? Promise.resolve() : SOCIAL.load().catch(() => {});
  p.then(() => SOCIAL.loadGuild()).then(() => { UI.gLoading = false; UI.gErr = false; gCheckLeader(); if (UI.view === 'amigos') render(); })
    .catch(e => { UI.gLoading = false; UI.gErr = (e && e.message) || 'error'; console.warn('gremio', e); if (UI.view === 'amigos') render(); });
}
function gCheckLeader() {
  const G = SOCIAL.guild && SOCIAL.guild.g; if (!G) return;
  const ms = guildMembers(G); if (!ms.length) return;
  const L = ms[0]; S.sys.guildSeen = S.sys.guildSeen || {};
  const prev = S.sys.guildSeen[G.id];
  if (prev && prev !== L.id) {
    setTimeout(() => FX.system(L.me ? '¡Eres el nuevo líder!' : 'Nuevo líder del gremio', L.me ? `Ahora mandas en ${G.name}. El más fuerte manda.` : `${L.name} tomó el mando de ${G.name}.`, 'gold'), 400);
  }
  if (prev !== L.id) { S.sys.guildSeen[G.id] = L.id; persist(); }
}

/* ---------- Pantalla ---------- */
function renderGuild() {
  if (!SOCIAL.ok()) {
    const it = (ic, t, d) => `<div class="prev-it"><span class="prev-ic" aria-hidden="true">${FX.icon(ic)}</span><span><b>${t}</b><small class="muted">${d}</small></span></div>`;
    return `<section class="card stack prevcard"><span class="lbl">Entrena acompañado</span><h3 style="margin:0">Gremio, amigos y rivales</h3>
      <div class="stack" style="gap:12px">${it('shield', 'Gremio', 'Únete con tus amigos y sumad XP juntos en el ranking semanal del gremio.')}${it('bolt', 'Rival', 'Fija a un amigo como rival y compara rango, nivel y estadísticas cada semana.')}${it('star', 'Entrenos compartidos', 'Mira las series y pesos de tus amigos (solo si ellos lo permiten).')}</div>
      <p class="small muted" style="margin:0">Necesitas una cuenta gratis: tus datos se guardan en la nube y no los pierdes si cambias de móvil. Mientras tanto, tu rival es la Sombra (en Estado).</p>
      ${SB ? '<button class="btn primary block" data-act="go-login">Crear cuenta o entrar</button>' : ''}</section>`;
  }
  const GG = SOCIAL.guild;
  if (!GG) { gLoad(); return UI.gErr ? `<section class="card stack"><span class="lbl">Gremio</span><p>No se pudo cargar el gremio.</p><button class="btn" data-act="g-reload">Reintentar</button></section>` : `<section class="card"><p class="muted">Cargando gremio…</p></section>`; }
  gLoad();
  let h = '';
  if (GG.invites.length) h += `<section class="card stack ginv"><span class="lbl">Invitaciones</span>${GG.invites.map(i => `<div class="ginvrow">${emblemSVG(i.guild.emblem, 52)}<div style="min-width:0"><b>${esc(i.guild.name)}</b><small class="muted">${esc(i.guild.motto || 'Te invitan a unirte')}</small></div><div class="row" style="flex-wrap:nowrap;gap:6px"><button class="btn sm primary" data-act="g-join" data-id="${i.guild_id}">Unirme</button><button class="btn sm" data-act="g-decline" data-id="${i.guild_id}" aria-label="Rechazar">✕</button></div></div>`).join('')}
    ${GG.g ? '<p class="small muted">Si te unes a otro gremio, sales del actual.</p>' : ''}</section>`;
  const G = GG.g;
  if (!G) return h + `<section class="card stack gcreate"><div class="gempty">${emblemSVG({ icon: 'toro', color: 0 }, 92, 'spin-in')}<div><h2>Funda tu gremio</h2><p class="small muted">Invita a tus amigos y entrenad juntos. Aquí no se vota: <b>el que tenga más XP manda</b>. Si alguien te supera, te quita el liderazgo.</p></div></div><button class="btn primary block" data-act="g-new">Crear un gremio</button></section>`;

  const ms = guildMembers(G); const L = ms[0]; const meI = ms.findIndex(m => m.me); const iAmL = meI === 0;
  if (!L || meI < 0) return h + `<section class="card stack"><p>No se pudo leer tu gremio.</p><button class="btn" data-act="g-reload">Reintentar</button></section>`;
  const power = ms.reduce((a, m) => a + m.xp, 0); const R = gRank(power); const nx = G_RANKS[G_RANKS.indexOf(R) + 1];
  const wd = ms.reduce((a, m) => a + (+m.k.weekDone || 0), 0), wp = ms.reduce((a, m) => a + (+m.k.weekPlanned || 0), 0);
  const today = todayStr(); const trainedToday = ms.filter(m => m.me ? !!sessOnDate(today) : (m.k.recent || []).some(r => r.d === today));
  const C = G_COLORS[(G.emblem || {}).color] || G_COLORS[0];
  h += `<section class="gbanner" style="--grim:${C.rim};--gac:${C.ac}">
    <div class="gglow"></div><div class="gemb">${emblemSVG(G.emblem, 128, 'float')}</div>
    <h1 class="gname">${esc(G.name)}</h1>${G.motto ? `<p class="gmotto">«${esc(G.motto)}»</p>` : ''}
    <div class="gstats"><div><b class="num">${power.toLocaleString('es')}</b><small>poder (XP total)</small></div><div><span class="rankb sm" style="--rc:${(SYS.RANKS.find(x => x.r === R.r) || SYS.RANKS[0]).c}">${R.r}</span><small>${esc(R.n)}</small></div><div><b class="num">${ms.length}</b><small>miembro${ms.length === 1 ? '' : 's'}</small></div></div>
    ${nx ? `<div class="gnext"><div class="bar"><i style="width:${Math.min(100, Math.round((power - R.min) / (nx.min - R.min) * 100))}%"></i></div><small>${(nx.min - power).toLocaleString('es')} XP para rango ${nx.r}</small></div>` : ''}
  </section>`;
  // Líder
  h += `<section class="card gthrone"><div class="gcrown" aria-hidden="true"><svg viewBox="0 0 100 60" width="56" height="34"><path d="M8 52 L14 12 L32 34 L50 4 L68 34 L86 12 L92 52 Z" fill="#FFC83D"/><circle cx="50" cy="40" r="5" fill="#E23B3B"/></svg></div>
    <div class="gleader" data-act="g-member" data-id="${L.id}">${gFace(L.k)}<div style="min-width:0"><span class="lbl" style="color:var(--gold)">Líder del gremio</span><div class="hname">${esc(L.name)}${L.me && L.name !== 'Tú' ? ' (tú)' : ''}</div><small class="muted">${rankBadge(L.k.rank || 'E', true)} Nv. ${L.k.level || 1} · ${L.xp.toLocaleString('es')} XP</small></div></div>
    <p class="small gwhy">${iAmL ? (ms[1] ? `Mandas tú. Le sacas <b>${(L.xp - ms[1].xp).toLocaleString('es')} XP</b> a ${esc(ms[1].name)}: no aflojes.` : 'Mandas tú. Invita a tus amigos para tener a quién liderar.') : `El más fuerte manda. Te faltan <b>${(L.xp - ms[meI].xp + 1).toLocaleString('es')} XP</b> para quitarle el mando a ${esc(L.name)}.`}</p></section>`;
  // Misión semanal de gremio
  const wpct = wp ? Math.round(wd / wp * 100) : 0;
  h += `<section class="card stack"><div class="row between"><span class="lbl">Misión del gremio · esta semana</span><span class="chip ${wpct >= 100 ? 'ok' : ''}">${wd}/${wp}</span></div><p class="small" style="margin:0">Completad entre todos las sesiones de la semana.</p><div class="bar gbar"><i style="width:${Math.min(100, wpct)}%"></i></div>
    <div class="gtoday">${ms.map(m => `<span class="gdot ${trainedToday.includes(m) ? 'on' : ''}" title="${esc(m.name)}">${faceSm(m.k.avatar, m.k.look)}<i>${trainedToday.includes(m) ? '✓' : ''}</i></span>`).join('')}<small class="muted">${trainedToday.length ? `${trainedToday.length} de ${ms.length} ya entrenaron hoy` : 'Nadie ha entrenado hoy todavía'}</small></div></section>`;
  // Clasificación
  const prev = (S.sys.guildPos || {})[G.id] || {};
  h += `<section class="card stack"><span class="lbl">Clasificación · el más fuerte manda</span><div class="glist">${ms.map((m, i) => {
    const was = prev[m.id]; const mv = was == null ? '' : was > i ? '<span class="gup">▲</span>' : was < i ? '<span class="gdown">▼</span>' : '';
    const pct = L.xp ? Math.max(4, Math.round(m.xp / L.xp * 100)) : 100;
    return `<button class="gm ${m.me ? 'me' : ''} ${i === 0 ? 'lead' : ''}" data-act="g-member" data-id="${m.id}" style="--d:${i * 70}ms"><span class="gpos num">${i === 0 ? '♛' : i + 1}</span>${faceSm(m.k.avatar, m.k.look)}<span class="gmi"><b>${esc(m.name)}${m.me && m.name !== 'Tú' ? ' (tú)' : ''} ${mv}</b><span class="gxpbar"><i style="width:${pct}%"></i></span><small>${rankBadge(m.k.rank || 'E', true)} Nv. ${m.k.level || 1} · ${m.xp.toLocaleString('es')} XP · racha ${m.k.streak || 0}</small></span></button>`; }).join('')}</div></section>`;
  // guarda posiciones para las flechas la próxima vez
  const pos = Object.fromEntries(ms.map((m, i) => [m.id, i])); if (JSON.stringify(pos) !== JSON.stringify(prev) && !UI.gPosSaved) { UI.gPosSaved = true; setTimeout(() => { S.sys.guildPos = Object.assign({}, S.sys.guildPos, { [G.id]: pos }); persist(); }, 4000); }
  // Invitar
  const inG = new Set((G.roster || []).map(r => r.user_id));
  const fr = (SOCIAL.cache ? SOCIAL.cache.friends : []).filter(f => !inG.has(f.user_id));
  const pend = (G.roster || []).filter(r => r.status === 'invited');
  h += `<section class="card stack"><span class="lbl">Reclutar</span>${fr.length ? fr.map(f => `<div class="fr">${faceSm((f.profile.card || {}).avatar, (f.profile.card || {}).look)}<span><b>${esc(f.profile.display_name)}</b><br><small>Nv. ${(f.profile.card || {}).level || 1} · ${((f.profile.card || {}).xp || 0).toLocaleString('es')} XP</small></span><button class="btn sm primary" data-act="g-invite" data-id="${f.user_id}">Invitar</button></div>`).join('') : '<p class="small muted" style="margin:0">Todos tus amigos ya están aquí. Añade más amigos con su código en Comunidad → Amigos.</p>'}
    ${pend.length ? `<span class="lbl">Invitaciones enviadas</span>${pend.map(p => `<div class="fr">${faceSm((p.card || {}).avatar, (p.card || {}).look)}<span><b>${esc(p.display_name)}</b><br><small>pendiente</small></span><button class="btn sm" data-act="g-uninvite" data-id="${p.user_id}">Cancelar</button></div>`).join('')}` : ''}</section>`;
  h += `<section class="card stack"><div class="row">${iAmL ? '<button class="btn" data-act="g-edit">Editar gremio y emblema</button>' : '<small class="muted">Solo el líder puede cambiar el nombre y el emblema.</small>'}<button class="btn danger" data-act="g-leave">Salir del gremio</button></div></section>`;
  return h;
}

/* ---------- Modales ---------- */
function guildFormModal(edit) {
  const G = edit && SOCIAL.guild && SOCIAL.guild.g;
  const f = UI.gForm || (UI.gForm = { name: G ? G.name : '', motto: G ? G.motto : '', em: Object.assign({}, G_DEFAULT, G ? G.emblem : {}) });
  const em = f.em;
  return `<div class="row between"><span class="lbl">${edit ? 'Editar gremio' : 'Nuevo gremio'}</span><button class="btn sm" data-act="modal-close">Cerrar</button></div>
  <div class="gprev">${emblemSVG(em, 112, 'float')}<div style="min-width:0"><h2 id="gfn">${esc(f.name || 'Tu gremio')}</h2><small class="muted" id="gfm">${esc(f.motto || '')}</small></div></div>
  <label class="field"><span>Nombre</span><input type="text" id="gf-name" maxlength="32" value="${esc(f.name)}" placeholder="Ej. Los Imparables"></label>
  <label class="field"><span>Lema (opcional)</span><input type="text" id="gf-motto" maxlength="80" value="${esc(f.motto)}" placeholder="Ej. Nunca nos rendimos"></label>
  <div class="row between"><span class="lbl">Emblema</span><button class="btn sm" data-act="g-rand">🎲 Al azar</button></div>
  <div class="gpick">${Object.entries(G_ICONS).map(([k, v]) => `<button data-act="g-em" data-k="icon" data-v="${k}" aria-pressed="${!em.img && em.icon === k}" aria-label="${v.n}">${emblemSVG(Object.assign({}, em, { icon: k, img: null }), 46)}</button>`).join('')}</div>
  <span class="lbl">Forma</span>
  <div class="gpick">${Object.keys(G_SHAPES).map(k => `<button data-act="g-em" data-k="shape" data-v="${k}" aria-pressed="${em.shape === k}" aria-label="${k}">${emblemSVG(Object.assign({}, em, { shape: k }), 40)}</button>`).join('')}</div>
  <span class="lbl">Colores</span>
  <div class="gpick">${G_COLORS.map((c, i) => `<button data-act="g-em" data-k="color" data-v="${i}" aria-pressed="${+em.color === i}" aria-label="${c.n}"><span class="gsw" style="background:${c.bg};border-color:${c.rim};box-shadow:inset 0 0 0 5px ${c.bg},inset 0 0 0 12px ${c.ac}"></span></button>`).join('')}</div>
  <div class="row"><label class="btn sm" style="cursor:pointer">Subir mi propio logo<input type="file" id="gf-img" accept="image/*" hidden></label>${em.img ? '<button class="btn sm" data-act="g-em" data-k="img" data-v="">Quitar imagen</button>' : ''}</div>
  <button class="btn primary block" data-act="${edit ? 'g-save' : 'g-create'}">${edit ? 'Guardar cambios' : 'Fundar el gremio'}</button>`;
}
function guildMemberModal(id) {
  const G = SOCIAL.guild && SOCIAL.guild.g; if (!G) return '<p>No encontrado.</p>';
  const ms = guildMembers(G); const i = ms.findIndex(m => m.id === id); const m = ms[i]; if (!m) return '<p>No encontrado.</p>';
  const k = Object.assign({ name: m.name }, m.k); const a = myCardData();
  const fr = SOCIAL.cache && SOCIAL.cache.friends.find(x => x.user_id === id);
  return `<div class="row between"><span class="lbl">${i === 0 ? '♛ Líder de ' : 'Miembro de '}${esc(G.name)}</span><button class="btn sm" data-act="modal-close">Cerrar</button></div>
  <div class="row" style="gap:12px;flex-wrap:nowrap">${gFace(k)}<div style="min-width:0"><div class="hname">${esc(k.name)}${m.me && m.name !== 'Tú' ? ' (tú)' : ''}</div><div class="htitle">${esc(k.title || '')}</div><small class="muted">${rankBadge(k.rank || 'E', true)} Nv. ${k.level || 1} · ${(k.xp || 0).toLocaleString('es')} XP</small></div></div>
  ${friendPhotos(k.look)}
  <div class="grid2"><div class="stat"><b>#${i + 1}</b><small>en el gremio</small></div><div class="stat"><b>${k.streak || 0}</b><small>días de racha</small></div><div class="stat"><b>${k.weekDone || 0}/${k.weekPlanned || 0}</b><small>sesiones esta semana</small></div><div class="stat"><b>${k.total || 0}</b><small>sesiones totales</small></div></div>
  ${m.me ? '' : `${friendWorkoutsBox(k)}<span class="lbl">Tú contra ${esc(k.name)}</span>${vsHTML(a, k, true)}${compareHTML(a, k)}`}
  ${!m.me && fr ? `<button class="btn block" data-act="fplan-open" data-id="${id}">${FX.icon('bolt')} Ver su plan completo</button>` : ''}
  ${!m.me && fr ? `<div class="row">${S.sys.rival === id ? '<span class="chip" style="color:var(--rival)">Es tu rival</span>' : `<button class="btn primary" data-act="set-rival" data-id="${id}">Fijar como rival</button>`}</div>` : ''}`;
}

/* ---------- Acciones ---------- */
function gErr(e, what) { toast(`No se pudo ${what}: ${(e && e.message) || 'error'}`); console.warn(what, e); }
function gAfter(msg) { return SOCIAL.loadGuild().then(() => { gCheckLeader(); UI.modal = null; UI.gForm = null; renderModal(); render(); if (msg) toast(msg); }); }
function guildAct(a, b) {
  const GG = SOCIAL.guild; const G = GG && GG.g;
  switch (a) {
    case 'g-reload': UI.gErr = false; gLoad(true); render(); break;
    case 'g-new': UI.gForm = null; UI.modal = { kind: 'gform' }; renderModal(); break;
    case 'g-edit': UI.gForm = null; UI.modal = { kind: 'gform', edit: true }; renderModal(); break;
    case 'g-member': UI.modal = { kind: 'gmember', id: b.dataset.id }; renderModal(); break;
    case 'g-rand': { const f = UI.gForm; if (!f) break; const pick = o => o[Math.floor(Math.random() * o.length)];
      f.em = { icon: pick(Object.keys(G_ICONS)), shape: pick(Object.keys(G_SHAPES)), color: Math.floor(Math.random() * G_COLORS.length) }; renderModal(); break; }
    case 'g-em': { const f = UI.gForm; if (!f) break; const k = b.dataset.k; f.em[k] = k === 'color' ? +b.dataset.v : (b.dataset.v || null); if (k === 'icon') f.em.img = null; renderModal(); break; }
    case 'g-create': case 'g-save': {
      const f = UI.gForm; f.name = ($('#gf-name').value || '').trim(); f.motto = ($('#gf-motto').value || '').trim();
      if (f.name.length < 2) { toast('Ponle un nombre al gremio'); break; }
      b.disabled = true; const em = Object.assign({}, f.em); if (!em.img) delete em.img;
      (a === 'g-create' ? SOCIAL.createGuild(f.name, f.motto, em) : SOCIAL.updateGuild(G.id, { name: f.name, motto: f.motto, emblem: em }))
        .then(() => gAfter()).then(() => FX.system(a === 'g-create' ? 'Gremio fundado' : 'Gremio actualizado', a === 'g-create' ? `${f.name} ha nacido. Recluta a tus amigos.` : f.name, 'gold'))
        .catch(e => { b.disabled = false; gErr(e, a === 'g-create' ? 'crear el gremio' : 'guardar'); });
      break; }
    case 'g-invite': b.disabled = true; SOCIAL.inviteGuild(G.id, b.dataset.id).then(() => gAfter('Invitación enviada')).catch(e => { b.disabled = false; gErr(e, 'invitar'); }); break;
    case 'g-uninvite': SOCIAL.cancelInvite(G.id, b.dataset.id).then(() => gAfter('Invitación cancelada')).catch(e => gErr(e, 'cancelar')); break;
    case 'g-join': b.disabled = true; SOCIAL.joinGuild(b.dataset.id).then(() => gAfter()).then(() => FX.system('Te uniste al gremio', (SOCIAL.guild.g || {}).name || '', 'gold')).catch(e => { b.disabled = false; gErr(e, 'unirte'); }); break;
    case 'g-decline': SOCIAL.cancelInvite(b.dataset.id, USER.id).then(() => gAfter('Invitación rechazada')).catch(e => gErr(e, 'rechazar')); break;
    case 'g-leave': if (!confirm(`¿Salir de ${G.name}?${guildMembers(G).length === 1 ? ' Eres el único miembro: el gremio desaparecerá.' : ''}`)) break;
      SOCIAL.leaveGuild(G.id).then(() => gAfter('Saliste del gremio')).catch(e => gErr(e, 'salir')); break;
  }
}
// Logo propio: se reduce a 256 px para guardarlo en el gremio
document.addEventListener('change', e => {
  const el = e.target; if (el.id !== 'gf-img' || !el.files || !el.files[0] || !UI.gForm) return;
  const img = new Image(); const url = URL.createObjectURL(el.files[0]);
  img.onload = () => { const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'); const r = Math.max(s / img.width, s / img.height); const w = img.width * r, h = img.height * r; x.drawImage(img, (s - w) / 2, (s - h) / 2, w, h); URL.revokeObjectURL(url);
    let d = c.toDataURL('image/webp', .82); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', .82); UI.gForm.em.img = d; renderModal(); };
  img.src = url;
});
document.addEventListener('input', e => {
  if (!UI.gForm) return;
  if (e.target.id === 'gf-name') { UI.gForm.name = e.target.value; const n = $('#gfn'); if (n) n.textContent = e.target.value || 'Tu gremio'; }
  if (e.target.id === 'gf-motto') { UI.gForm.motto = e.target.value; const n = $('#gfm'); if (n) n.textContent = e.target.value; }
});
