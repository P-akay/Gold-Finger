/* Gold_finger — économie du site EN LIGNE (jamais l'appli sur le PC).
   ⏸ Pause (aussi automatique après 30 min sans activité) = MODE LÉGER : seul le robot de l'or tourne (1 analyse / min,
     notifications gardées) ; plus de prix en direct, plus de graphiques qui bougent, plus de surveillance des autres marchés.
     ▶ Reprendre : tout repart tout de suite.
   ⏹ Tout couper = plus aucune demande du tout (robot compris). ▶ Reprendre recharge la page (rien n'est perdu).
   Fermer l'onglet arrête tout aussi. Se déconnecter, non : la page continue en mode visiteur. */
(function () {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;   // appli locale : jamais en pause
  const IDLE_MS = 30 * 60 * 1000;
  let last = Date.now(), stopped = false;
  window.GF_LIGHT = false;
  const live = new Set();   // connexions ouvertes (WebSocket Binance, flux MT5)
  ['WebSocket', 'EventSource'].forEach(name => {
    const Orig = window[name]; if (!Orig) return;
    const Wrapped = function (...a) { const o = new Orig(...a); live.add(o); return o; };
    Wrapped.prototype = Orig.prototype;
    ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(k => { if (k in Orig) Wrapped[k] = Orig[k]; });
    window[name] = Wrapped;
  });
  const closeLive = () => { live.forEach(o => { try { o.close(); } catch (e) { } }); live.clear(); };
  const origFetch = window.fetch.bind(window);
  window.fetch = (...a) => {
    if (stopped) return Promise.reject(new Error('Gold_finger coupé'));
    if (window.GF_LIGHT) {   // mode léger : plus de demandes « en attente du prochain tick » (tunnel)
      const u = String(a[0] && a[0].url || a[0]);
      if (/trycloudflare\.com\/tick/.test(u)) return Promise.reject(new Error('mode léger'));
    }
    return origFetch(...a);
  };

  const CSS = 'position:fixed;left:50%;transform:translateX(-50%);z-index:99998;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;';
  let bar = null;
  function setBtns() {
    const p = document.getElementById('pauseBtn'), s = document.getElementById('stopBtn');
    if (p) { p.textContent = window.GF_LIGHT ? '▶ Reprendre' : '⏸ Pause'; p.title = window.GF_LIGHT ? 'Tout relancer (prix en direct, graphiques, surveillance)' : 'Mode léger : seul le robot de l\'or continue (notifications gardées). Automatique après 30 min sans activité.'; }
    if (s) s.style.display = stopped ? 'none' : '';
  }
  function light(why) {
    if (stopped || window.GF_LIGHT) return;
    window.GF_LIGHT = true; closeLive();
    bar = document.createElement('div');
    bar.style.cssText = CSS + 'top:8px;background:#1b1f27;color:#e6edf3;border:1px solid #f5b81c;border-radius:999px;padding:7px 8px 7px 16px;display:flex;gap:10px;align-items:center;box-shadow:0 6px 20px rgba(0,0,0,.5);max-width:calc(100vw - 24px)';
    bar.innerHTML = `<span>⏸ <b>Mode léger</b> — ${why} Seul le robot de l'or tourne (notifications gardées).</span>
      <button style="border:0;border-radius:999px;padding:6px 14px;background:#f5b81c;color:#111;font-weight:700;cursor:pointer;white-space:nowrap">▶ Reprendre</button>`;
    bar.querySelector('button').onclick = resume;
    document.body.appendChild(bar);
    document.title = '⏸ ' + document.title.replace(/^⏸ /, '');
    setBtns();
  }
  function resume() {
    if (stopped) return location.reload();
    window.GF_LIGHT = false; last = Date.now();
    if (bar) { bar.remove(); bar = null; }
    document.title = document.title.replace(/^⏸ /, '');
    setBtns();
  }
  function stopAll() {
    if (stopped) return;
    stopped = true; window.GF_LIGHT = true;
    const top = setTimeout(() => { }, 0);   // arrête tous les minuteurs de la page (robot compris)
    for (let i = 0; i <= top; i++) { clearTimeout(i); clearInterval(i); }
    closeLive();
    if (bar) { bar.remove(); bar = null; }
    const d = document.createElement('div');
    d.id = 'gfPause';
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(8,10,14,.9);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:14px;color:#e6edf3;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:center;padding:24px;cursor:pointer';
    d.innerHTML = `<div style="font-size:44px">⏹</div><div style="font-size:20px;font-weight:700">Gold_finger coupé</div>
      <div style="opacity:.75;max-width:420px">Plus rien ne tourne, robot compris : aucune donnée n'est demandée.</div>
      <button style="margin-top:6px;padding:10px 22px;border-radius:10px;border:0;background:#f5b81c;color:#111;font-weight:700;font-size:15px;cursor:pointer">▶ Reprendre</button>`;
    d.onclick = () => location.reload();
    document.body.appendChild(d);
    document.title = '⏹ ' + document.title.replace(/^⏸ /, '');
    setBtns();
  }

  const poke = () => { last = Date.now(); };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, poke, { passive: true, capture: true }));
  const idle = () => { if (!stopped && !window.GF_LIGHT && Date.now() - last > IDLE_MS) light('30 min sans activité.'); };
  setInterval(idle, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { idle(); poke(); } });
  window.GF_pause = () => window.GF_LIGHT ? resume() : light('mis en pause par toi.');
  window.GF_stop = stopAll;

  addEventListener('DOMContentLoaded', () => {
    const ref = document.getElementById('lookBtn'); if (!ref) return;
    const mk = (id, txt, fn) => { const b = document.createElement('button'); b.id = id; b.textContent = txt; b.style.marginLeft = '8px'; b.onclick = fn; return b; };
    const p = mk('pauseBtn', '⏸ Pause', () => window.GF_pause());
    const s = mk('stopBtn', '⏹ Tout couper', stopAll);
    s.title = 'Tout arrêter, robot compris : plus aucune demande. Reprise d\'un clic.';
    ref.insertAdjacentElement('afterend', s); ref.insertAdjacentElement('afterend', p);
    setBtns();
  });
})();
