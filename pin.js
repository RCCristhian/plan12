/*
 * Código de 4 dígitos en un pop-up con animación:
 * casillas en fila → se ordenan en cuadrado unidas por líneas → se funden en
 * una sola con ✓ y estallan partículas → todo en verde, «verificado».
 *
 * Pin.prompt(opciones) muestra el pop-up y devuelve una promesa con el código
 * (o null si se pulsó el enlace de abajo). El código se guarda cifrado
 * (hash SHA-256 con sal), nunca tal cual.
 */
const Pin = (() => {
  const BOX = 52, GAP = 14, W = 4 * BOX + 3 * GAP, H = 150;
  const ROW = [0, 1, 2, 3].map(i => [i * (BOX + GAP), (H - BOX) / 2]);
  const GX = (W - 2 * BOX - 34) / 2;
  const GRID = [[GX, 6], [GX + BOX + 34, 6], [GX, H - BOX - 6], [GX + BOX + 34, H - BOX - 6]];
  const CENTER = [(W - BOX) / 2, (H - BOX) / 2];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOCK = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const DEL = '<svg viewBox="0 0 24 24"><path d="M21 5H9l-6 7 6 7h12z"/><path d="M17 9l-6 6M11 9l6 6"/></svg>';
  const BIO = '<svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9v4h-1M9.5 15.5a3.5 3.5 0 0 0 5 0"/></svg>';

  async function hash(code, salt) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`plan12:${salt}:${code}`));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  function newSalt() {
    const a = new Uint8Array(12); crypto.getRandomValues(a);
    return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * opciones: title, sub, mask (ocultar dígitos), validate(code) → true | false | 'mensaje',
   * successTitle, successSub, celebrate (false = sin la animación completa),
   * link: { prefix, label, onClick } (texto de abajo, como «¿Olvidaste tu código? Recupéralo»)
   */
  function prompt(o) {
    return new Promise(resolve => {
      document.getElementById('pin-lock')?.remove();
      const root = document.createElement('div');
      root.id = 'pin-lock';
      document.body.appendChild(root);
      document.body.classList.add('no-scroll');
      let code = '', busy = false, fails = 0, lockedUntil = 0, human = false;
      root.innerHTML = `
        <div class="pin-card" role="dialog" aria-modal="true" aria-labelledby="pin-title">
          <div class="pin-handle"></div>
          <h2 class="pin-title" id="pin-title">${o.title}</h2>
          <p class="pin-sub">${o.sub || ''}</p>
          <div class="pin-stage" style="width:${W}px;height:${H}px">
            <svg class="pin-lines" viewBox="0 0 ${W} ${H}" aria-hidden="true">
              ${[[0, 1], [0, 2], [1, 3], [2, 3]].map(([a, b]) => {
                const x1 = GRID[a][0] + BOX / 2, y1 = GRID[a][1] + BOX / 2, x2 = GRID[b][0] + BOX / 2, y2 = GRID[b][1] + BOX / 2;
                const len = Math.hypot(x2 - x1, y2 - y1);
                return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke-dasharray:${len};stroke-dashoffset:${len}"/>`;
              }).join('')}
            </svg>
            ${ROW.map(([x, y], i) => `<div class="pin-box" style="transform:translate(${x}px,${y}px)"><span></span></div>`).join('')}
            <div class="pin-ring" style="left:${W / 2}px;top:${H / 2}px"></div>
            <div class="pin-done" style="transform:translate(${CENTER[0]}px,${CENTER[1]}px)">${CHECK}</div>
            <div class="pin-burst" style="left:${W / 2}px;top:${H / 2}px"></div>
          </div>
          <div class="pin-pad" role="group" aria-label="Teclado numérico">
            ${['1','2','3','4','5','6','7','8','9'].map(d => `<button type="button" class="pin-key" data-k="${d}">${d}</button>`).join('')}
            ${o.bio ? `<button type="button" class="pin-key pin-fn pin-bio" data-k="bio" aria-label="${o.bio.label}">${BIO}</button>` : '<span></span>'}
            <button type="button" class="pin-key" data-k="0">0</button>
            <button type="button" class="pin-key pin-fn" data-k="del" aria-label="Borrar">${DEL}</button>
          </div>
          <p class="pin-msg" role="alert"></p>
          <p class="pin-foot">${o.link ? `${o.link.prefix ? `<span>${o.link.prefix}</span> ` : ''}<button type="button" class="pin-link">${o.link.label}</button>` : ''}</p>
          <p class="pin-secure">${LOCK} ${o.successSub || 'Verificado y seguro'}</p>
        </div>`;
      const boxes = [...root.querySelectorAll('.pin-box')];
      const msg = root.querySelector('.pin-msg');

      const paint = () => {
        boxes.forEach((b, i) => {
          const d = code[i];
          b.classList.toggle('filled', d !== undefined);
          b.classList.toggle('active', i === code.length && !busy);
          const span = b.querySelector('span');
          const txt = d === undefined ? '' : (o.mask ? '●' : d);
          if (span.textContent !== txt) { span.textContent = txt; span.style.animation = 'none'; void span.offsetWidth; span.style.animation = ''; }
        });
      };
      paint();
      const place = pos => boxes.forEach((b, i) => { b.style.transform = `translate(${pos[i][0]}px,${pos[i][1]}px)`; });

      async function fail(text) {
        fails++;
        root.classList.add('error');
        msg.textContent = text;
        if (human && navigator.vibrate) try { navigator.vibrate([60, 40, 60]); } catch { /* */ }
        await wait(500);
        root.classList.remove('error');
        code = ''; busy = false; paint();
        if (fails >= 5) {
          lockedUntil = Date.now() + 30000;
          msg.textContent = 'Demasiados intentos. Espera 30 segundos.';
          setTimeout(() => { if (msg.isConnected) msg.textContent = ''; }, 30000);
        }
      }

      async function success() {
        const fast = reduced();
        if (o.celebrate !== false && !fast) {
          root.classList.add('grid'); place(GRID);                       // 1. cuadrado con líneas
          await wait(800);
          root.classList.add('merge'); place(boxes.map(() => CENTER));   // 2. se funden en una
          root.classList.add('ok');                                    //    y pasan a verde al juntarse
          root.querySelector('.pin-title').textContent = o.successTitle || 'Verificado con éxito';
          root.querySelector('.pin-sub').textContent = o.successText || 'Tu código es correcto.';
          await wait(200);
          root.classList.add('burst');                                   // 3. ✓ y partículas
          root.querySelector('.pin-burst').innerHTML = Array.from({ length: 36 }, () => {
            const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 110;
            const c = ['#34c759', '#34c759', '#30d158', '#7ef0ac', '#1f9d55'][Math.floor(Math.random() * 5)];
            const s = 4 + Math.random() * 7;
            return `<i style="--dx:${(Math.cos(a) * r).toFixed(1)}px;--dy:${(Math.sin(a) * r).toFixed(1)}px;--c:${c};width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;border-radius:${Math.random() < .5 ? '50%' : '2px'};animation-delay:${Math.floor(Math.random() * 90)}ms"></i>`;
          }).join('');
          if (human && navigator.vibrate) try { navigator.vibrate(40); } catch { /* */ }
          await wait(500);
        } else {
          root.classList.add('merge', 'burst');
        }
        root.classList.add('ok');                                        // 4. verde: verificado
        root.querySelector('.pin-title').textContent = o.successTitle || 'Verificado con éxito';
        root.querySelector('.pin-sub').textContent = o.successText || 'Tu código es correcto.';
        await wait(fast ? 400 : 1300);
        close();
        resolve(code);
      }

      async function bio(auto) {
        if (busy || !o.bio) return;
        busy = true; msg.textContent = '';
        let ok = false; try { ok = await o.bio.run(); } catch { ok = false; }
        if (ok) { code = 'bio!'; paint(); success(); return; }
        busy = false; paint(); if (auto !== true) msg.textContent = 'No se pudo verificar. Usa tu código.';
      }
      async function key(k, trusted) {
        if (trusted) human = true;
        if (k === 'bio') return bio();
        if (busy || Date.now() < lockedUntil) return;
        msg.textContent = '';
        if (k === 'del') code = code.slice(0, -1);
        else if (/^\d$/.test(k) && code.length < 4) code += k;
        if (human && navigator.vibrate) try { navigator.vibrate(8); } catch { /* */ }
        paint();
        if (code.length < 4) return;
        busy = true; paint();
        await wait(200);
        const r = await o.validate(code);
        if (r === true) success();
        else fail(typeof r === 'string' ? r : 'Código incorrecto. Inténtalo otra vez.');
      }
      function onClick(e) {
        if (e.target.closest('.pin-link')) { close(); resolve(null); o.link.onClick(); return; }
        const b = e.target.closest('.pin-key'); if (b) key(b.dataset.k, e.isTrusted);
      }
      function onKey(e) { if (/^\d$/.test(e.key)) { e.preventDefault(); key(e.key, e.isTrusted); } else if (e.key === 'Backspace') { e.preventDefault(); key('del', e.isTrusted); } }
      function close() { root.remove(); document.removeEventListener('keydown', onKey); if (!document.getElementById('workout')) document.body.classList.remove('no-scroll'); }
      document.addEventListener('keydown', onKey);
      root.addEventListener('click', onClick);
      requestAnimationFrame(() => { root.classList.add('show'); if (o.bio && o.bio.auto) setTimeout(() => bio(true), 350); });
    });
  }

  const isOpen = () => !!document.getElementById('pin-lock');

  /* Face ID / huella con WebAuthn: el móvil verifica a la persona; guardamos solo el id de la credencial en este dispositivo. */
  const BK = 'statup.bio';
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  async function bioAvailable() { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } }
  function bioId() { try { return (JSON.parse(localStorage.getItem(BK) || 'null') || {}).id || null; } catch { return null; } }
  async function bioEnroll() {
    const c = await navigator.credentials.create({ publicKey: {
      challenge: rnd(32), rp: { name: 'StatUp' }, user: { id: rnd(16), name: 'statup', displayName: 'StatUp' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } });
    if (!c) return false; localStorage.setItem(BK, JSON.stringify({ id: b64(c.rawId), at: Date.now() })); return true;
  }
  async function bioCheck() {
    const id = bioId(); if (!id) return false;
    const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64(id) }], userVerification: 'required', timeout: 60000 } });
    return !!(a && a.response && a.response.authenticatorData && (new Uint8Array(a.response.authenticatorData)[32] & 4));
  }
  function bioOff() { try { localStorage.removeItem(BK); } catch { /* */ } }
  const bioName = () => /iPhone|iPad|Mac/.test(navigator.userAgent) ? 'Face ID o Touch ID' : 'huella o reconocimiento facial';
  return { prompt, hash, newSalt, isOpen, bioAvailable, bioId, bioEnroll, bioCheck, bioOff, bioName };
})();
