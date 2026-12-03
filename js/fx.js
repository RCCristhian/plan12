/*
 * StatUp · efectos visuales: iconos animados, XP flotante, partículas,
 * notificaciones del Sistema, subida de nivel/rango y cofres de recompensa.
 */
"use strict";
const FX = (() => {
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* ---------- Iconos (SVG en línea, coloreados con currentColor) ---------- */
  const I = {
    water: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.5S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5z"/></svg>',
    meat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 3.5c3 0 5 2.2 5 5.2 0 4.6-5.4 7.8-9.6 7.8l-3.6 3.6a1.8 1.8 0 1 1-2.5-2.5l3.6-3.6C8.4 9.7 11.4 3.5 15.5 3.5z"/><path d="M14.5 8.5l2 2"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M17 3.5v2M16 4.5h2" stroke-linecap="round"/></svg>',
    shoe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 16.5V9.5l4 1 3-4 3 6 6 1.5a2.5 2.5 0 0 1 2 2.5v.5H3z"/><path d="M3 19.5h18" stroke-linecap="round"/></svg>',
    sword: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 3.5H20.5V9.5L9 21 3 15z"/><path d="M6 12l6 6M4 20l2-2"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/></svg>',
    crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>',
    skull: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3a8 8 0 0 0-8 8c0 2.6 1.3 4.4 3 5.5V20h10v-3.5c1.7-1.1 3-2.9 3-5.5a8 8 0 0 0-8-8z"/><circle cx="9" cy="11.5" r="1.6" fill="currentColor"/><circle cx="15" cy="11.5" r="1.6" fill="currentColor"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.5c1 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.4 1.2-4 2.5-5 .1 2 .9 3 2 3.5C10.5 9 11 5.5 12 2.5z"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13.5 2.5L4.5 13.5h6.5l-1 8 9-11h-6.5z"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l7-7 7 7M5 19l7-7 7 7"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    rank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.5l8.5 5v9L12 21.5 3.5 16.5v-9z"/><path d="M12 7.5l4 2.4v4.2L12 16.5l-4-2.4V9.9z"/></svg>',
    chest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3.5 10.5h17v9h-17zM3.5 10.5a8.5 5 0 0 1 17 0"/><path d="M10.5 12.5h3v3h-3z"/></svg>',
    coin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" stroke-linecap="round"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.6 3.6-5.5 6.5-5.5s5.5 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16 14.6c2.6-.3 4.7 1.3 5.5 4.4"/></svg>',
    vs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5l4 12 4-12M20 7c-1-1.5-5-2-5 .8 0 3 5.5 1.5 5.5 5 0 3-4.5 2.8-5.8 1.2"/></svg>',
    snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6M9.5 4l2.5 2 2.5-2M9.5 20l2.5-2 2.5 2"/></svg>',
    gate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4.5 21.5V10a7.5 7.5 0 0 1 15 0v11.5"/><path d="M8 21.5v-9a4 4 0 0 1 8 0v9"/></svg>',
    potion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9.5 2.5h5M10.5 2.5v5L5.5 16a4 4 0 0 0 3.5 5.5h6a4 4 0 0 0 3.5-5.5l-5-8.5v-5"/><path d="M7 15h10"/></svg>',
    scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 9a5 5 0 0 1 8 0M12 12l1.5-3" stroke-linecap="round"/></svg>',
  };
  const icon = (k, cls = '') => `<span class="ico ${cls}" aria-hidden="true">${I[k] || I.star}</span>`;

  /* ---------- Vaso de agua animado (0–8) ---------- */
  function glass(n, max = 8) {
    const p = Math.max(0, Math.min(1, n / max)), y = 30 - 24 * p;
    return `<svg class="glass" viewBox="0 0 30 34" aria-hidden="true"><defs><clipPath id="gl${max}"><path d="M5 3h20l-2.4 27.5a2 2 0 0 1-2 1.5H9.4a2 2 0 0 1-2-1.5z"/></clipPath></defs>
      <g clip-path="url(#gl${max})"><g class="wave" style="transform:translateY(${y.toFixed(1)}px)"><path d="M-30 2q7.5-3 15 0t15 0 15 0 15 0 15 0V40H-30z" class="water"/></g></g>
      <path d="M5 3h20l-2.4 27.5a2 2 0 0 1-2 1.5H9.4a2 2 0 0 1-2-1.5z" class="glass-o"/></svg>`;
  }

  /* ---------- Efectos ---------- */
  function layer() { let l = document.getElementById('fx-layer'); if (!l) { l = document.createElement('div'); l.id = 'fx-layer'; document.body.appendChild(l); } return l; }
  function at(el) { if (!el) return [innerWidth / 2, innerHeight / 2]; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function float(el, text, cls = 'xp') {
    const [x, y] = at(el); const d = document.createElement('div'); d.className = 'fx-float ' + cls; d.textContent = text;
    d.style.left = x + 'px'; d.style.top = y + 'px'; layer().appendChild(d); setTimeout(() => d.remove(), 1300);
  }
  function burst(el, color = '#3EC6FF', n = 18) {
    if (RM) return; const [x, y] = at(el); const L = layer();
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'); p.className = 'fx-p'; const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 60;
      p.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.cos(a) * r).toFixed(0)}px;--dy:${(Math.sin(a) * r).toFixed(0)}px;--c:${color};animation-delay:${Math.floor(Math.random() * 80)}ms`;
      L.appendChild(p); setTimeout(() => p.remove(), 1000);
    }
  }
  let toastQ = Promise.resolve();
  function system(title, body, tone = '') {
    toastQ = toastQ.then(() => new Promise(res => {
      const d = document.createElement('div'); d.className = 'fx-sys ' + tone; d.setAttribute('role', 'status');
      d.innerHTML = `<div class="fx-sys-h">${document.documentElement.dataset.style === '2' ? title : `[ ${title} ]`}</div><div class="fx-sys-b">${body}</div>`;
      layer().appendChild(d); requestAnimationFrame(() => d.classList.add('in'));
      setTimeout(() => { d.classList.remove('in'); setTimeout(() => { d.remove(); res(); }, 350); }, 2600);
    }));
  }
  function overlay(html, cls, ms = 2600) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'fx-ov ' + cls; o.innerHTML = html; layer().appendChild(o);
      requestAnimationFrame(() => o.classList.add('in'));
      const close = () => { o.classList.remove('in'); setTimeout(() => { o.remove(); res(); }, 400); };
      o.addEventListener('click', close); setTimeout(close, ms);
    });
  }
  const rays = '<div class="fx-rays"></div>';
  function levelUp(level, rank) {
    return overlay(`${rays}<div class="fx-lv"><div class="fx-lv-k">[ NOTIFICACIÓN DEL SISTEMA ]</div><div class="fx-lv-t">¡SUBISTE DE NIVEL!</div><div class="fx-lv-n">Nv. <b>${level}</b></div><div class="fx-lv-s">Todas tus estadísticas han aumentado.</div></div>`, 'lv', 2800);
  }
  function rankUp(rank) {
    return overlay(`${rays}<div class="fx-lv"><div class="fx-lv-k">[ ASCENSO DE RANGO ]</div><div class="fx-rank" style="--rc:${rank.c}">${rank.r}</div><div class="fx-lv-t">RANGO ${rank.r}</div><div class="fx-lv-s">${rank.n}</div></div>`, 'rk', 3200);
  }
  function chest(title, lines) {
    return overlay(`${rays}<div class="fx-lv"><div class="fx-lv-k">[ RECOMPENSA ]</div><div class="fx-chest">${I.chest}</div><div class="fx-lv-t">${title}</div><div class="fx-lv-s">${lines}</div></div>`, 'ch', 2600);
  }
  return { I, icon, glass, float, burst, system, levelUp, rankUp, chest, overlay, RM };
})();
