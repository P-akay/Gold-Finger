/* Gold_finger — synchronisation entre tes appareils (PC, iPhone, tablette), par compte.
   Synchronisé : analyses + dessins, scripts perso, configurations et préréglages d'indicateurs, alertes, liste de marchés,
   réglages du site, historique du robot.
   PAS synchronisé : le journal (lourd, captures), les sons perso, les clés IA, et quelques réglages propres à chaque
   appareil (robot allumé ou non, adresse de Kronos, quotas).
   Principe : à l'ouverture on récupère la version en ligne si elle est plus récente (la page se recharge une fois) ;
   après chaque changement, la nouvelle version part dans ta base (au plus une fois toutes les 20 s). */
(function () {
  const EXCL = /key|cle_|token|secret|pass|mdp|quota|kronos_url|^mro_robot$|::|^gf_sync|journal|gfs_sounds/i;
  const lsOk = k => !!k && !EXCL.test(k);
  const META = 'gf_sync_meta';
  let meta = {}; try { meta = JSON.parse(localStorage.getItem(META) || '{}') || {}; } catch (e) { }
  const saveMeta = () => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { } };
  let enabled = true, ready = false, applying = false, choosing = false, timer = null, lastPush = 0, remote = null;

  // ---------- IndexedDB de la station graphique (analyses, scripts)
  const idb = () => new Promise((ok, ko) => {
    const r = indexedDB.open('gf_station', 2);
    r.onupgradeneeded = () => ['ws', 'scripts', 'sounds'].forEach(n => r.result.objectStoreNames.contains(n) || r.result.createObjectStore(n));
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
  async function idbAll(st) {
    const d = await idb();
    return new Promise((ok, ko) => { const out = [], c = d.transaction(st, 'readonly').objectStore(st).openCursor(); c.onsuccess = () => { const x = c.result; if (x) { out.push([x.key, x.value]); x.continue(); } else ok(out); }; c.onerror = () => ko(c.error); });
  }
  async function idbReplace(st, rows) {
    const d = await idb();
    return new Promise((ok, ko) => { const t = d.transaction(st, 'readwrite'), s = t.objectStore(st); s.clear(); (rows || []).forEach(([k, v]) => s.put(v, k)); t.oncomplete = () => ok(); t.onerror = () => ko(t.error); });
  }

  // ---------- instantané de ce qui est synchronisé
  function lsAll() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (lsOk(k)) o[k] = localStorage.getItem(k); } return o; }
  function clean(k, v) {   // valeurs qui bougent toutes seules (dernier prix vu par une alerte) : ignorées
    if (k === 'gf_alerts') { try { return JSON.stringify(JSON.parse(v).map(a => { const b = Object.assign({}, a); delete b.lastP; return b; })); } catch (e) { } }
    return v;
  }
  async function snapshot() {
    const ls = lsAll(); Object.keys(ls).sort().forEach(k => { ls[k] = clean(k, ls[k]); });
    let ws = [], scripts = []; try { ws = await idbAll('ws'); scripts = await idbAll('scripts'); } catch (e) { }
    return { ls, ws, scripts };
  }
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
  const body = d => JSON.stringify({ ls: Object.keys(d.ls || {}).sort().reduce((o, k) => (o[k] = d.ls[k], o), {}), ws: d.ws || [], scripts: d.scripts || [] });

  // ---------- envoi
  async function push(force) {
    if (!enabled || !ready || applying || choosing) return;
    const data = await snapshot(), h = hash(body(data));
    if (!force && h === meta.hash) return;
    const ts = Date.now();
    try {
      const r = await fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ts, data }) });
      if (r.status === 401 || r.status === 403 || r.status === 503) { enabled = false; return; }
      if (!r.ok) return;
      meta.ts = ts; meta.hash = h; saveMeta(); lastPush = Date.now();
    } catch (e) { }
  }
  function schedule() {
    if (!enabled || applying) return;
    clearTimeout(timer);
    timer = setTimeout(push, Math.max(5000, 20000 - (Date.now() - lastPush)));
  }

  // ---------- réception
  async function apply(j) {
    applying = true;
    try {
      const cur = lsAll(), rl = (j.data && j.data.ls) || {};
      Object.keys(cur).forEach(k => { if (!(k in rl)) localStorage.removeItem(k); });
      Object.entries(rl).forEach(([k, v]) => localStorage.setItem(k, v));
      await idbReplace('ws', j.data.ws); await idbReplace('scripts', j.data.scripts);
      meta.ts = j.ts; meta.hash = hash(body(j.data)); saveMeta();
    } catch (e) { applying = false; return; }
    location.reload();
  }
  function banner() {
    if (document.getElementById('gfSyncBar')) return;
    const b = document.createElement('div'); b.id = 'gfSyncBar';
    b.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99997;background:#1b1f27;color:#e6edf3;border:1px solid #2962ff;border-radius:999px;padding:8px 8px 8px 16px;display:flex;gap:10px;align-items:center;font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.45)';
    b.innerHTML = '🔄 Tes réglages ont changé sur un autre appareil <button style="border:0;border-radius:999px;padding:6px 12px;background:#2962ff;color:#fff;font-weight:600;cursor:pointer">Mettre à jour</button>';
    b.querySelector('button').onclick = () => { if (remote) apply(remote); };
    document.body.appendChild(b);
  }
  function choose(j, mine) {
    const n = (j.data.ws || []).length, d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:16px';
    d.innerHTML = `<div style="background:#1b1f27;color:#e6edf3;border-radius:14px;padding:20px 22px;max-width:440px;box-shadow:0 20px 50px rgba(0,0,0,.5)">
      <div style="font-size:17px;font-weight:700;margin-bottom:8px">🔄 Synchroniser cet appareil</div>
      <div style="opacity:.85">Cet appareil a déjà ses propres données (${mine} analyse${mine > 1 ? 's' : ''}), et ta synchronisation en ligne en a aussi (${n} analyse${n > 1 ? 's' : ''}, envoyées le ${new Date(j.ts).toLocaleString('fr-FR')}).<br>Lesquelles garder ? Les autres seront remplacées (le journal n'est jamais touché).</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:16px">
        <button data-c="remote" style="border:0;border-radius:10px;padding:10px;background:#2962ff;color:#fff;font-weight:700;cursor:pointer">Garder celles en ligne (mes autres appareils)</button>
        <button data-c="local" style="border:0;border-radius:10px;padding:10px;background:#2a2e39;color:#e6edf3;font-weight:600;cursor:pointer">Garder celles de cet appareil (et les envoyer)</button></div></div>`;
    d.onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; d.remove(); choosing = false; if (b.dataset.c === 'remote') apply(j); else push(true); };
    document.body.appendChild(d);
  }
  async function pull(first) {
    let r; try { r = await fetch('/api/sync', { cache: 'no-store' }); } catch (e) { ready = true; return; }
    if (r.status === 401 || r.status === 403 || r.status === 503) { enabled = false; ready = true; return; }
    if (!r.ok) { ready = true; return; }
    let j; try { j = await r.json(); } catch (e) { ready = true; return; }
    ready = true;
    if (!j || !j.ts) return push(true);   // rien en ligne encore : cet appareil envoie ce qu'il a
    if (j.ts <= (meta.ts || 0)) return push();   // on est à jour (on envoie nos propres changements éventuels)
    try { if (hash(body(j.data)) === hash(body(await snapshot()))) { meta.ts = j.ts; meta.hash = hash(body(j.data)); saveMeta(); return; } } catch (e) { }   // même contenu : rien à faire
    remote = j;
    if (first && !meta.ts) {   // premier passage de cet appareil : s'il a déjà ses propres analyses, on demande lesquelles garder
      let mine = 0; try { mine = (await idbAll('ws')).length; } catch (e) { }
      if (mine) { choosing = true; return choose(j, mine); }
    }
    if (first && !sessionStorage.getItem('gf_sync_reload')) { sessionStorage.setItem('gf_sync_reload', '1'); return apply(j); }
    banner();
  }

  // ---------- repérer les changements
  const SP = Storage.prototype, set0 = SP.setItem, rm0 = SP.removeItem;
  SP.setItem = function (k, v) { const r = set0.apply(this, arguments); if (this === window.localStorage && !applying && lsOk(k)) schedule(); return r; };
  SP.removeItem = function (k) { const r = rm0.apply(this, arguments); if (this === window.localStorage && !applying && lsOk(k)) schedule(); return r; };
  const OS = IDBObjectStore.prototype, put0 = OS.put, del0 = OS.delete;
  const touched = st => { try { if (!applying && (st.name === 'ws' || st.name === 'scripts') && /gf_station$/.test(st.transaction.db.name)) schedule(); } catch (e) { } };
  OS.put = function () { const r = put0.apply(this, arguments); touched(this); return r; };
  OS.delete = function () { const r = del0.apply(this, arguments); touched(this); return r; };

  // ---------- démarrage, retour sur la page, avant de quitter
  addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('gf_sync_reload'), 5000));
  pull(true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (timer) { clearTimeout(timer); push(); } } else if (ready && !window.GF_PAUSED) pull(false); });
  setInterval(() => { if (!document.hidden && ready && !window.GF_LIGHT && !window.GF_PAUSED) pull(false); }, 120000);
  window.GF_sync = { push: () => push(true), pull: () => pull(false), state: () => ({ enabled, ready, meta }) };
})();
