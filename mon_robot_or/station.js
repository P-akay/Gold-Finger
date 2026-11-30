// Gold_finger — onglet Graphiques : station d'analyse multi-graphiques (ergonomie inspirée de TradingView).
//   - analyses sauvegardées (nom, dupliquer, renommer, supprimer, exporter / importer), chacune avec ses dessins
//   - 1 à 8 graphiques (14 dispositions), synchro marché / UT / curseur / défilement
//   - ~80 outils de dessin (station_draw.js), ~75 indicateurs + scripts perso (station_ind.js)
//   - thèmes et couleurs de bougies, liste de surveillance modifiable
//   - prix : MT5 local (mt5_local) > Binance / Yahoo (serveur du site)
// Bibliothèque : Lightweight Charts v5 chargée à part (l'onglet Direct garde sa v4).
(function () {
  'use strict';
  const root = document.getElementById('t-charts');
  if (!root || !window.GFSInd || !window.GFSDraw) return;
  const IND = GFSInd.list, TOOLS = GFSDraw.tools, rgba = GFSDraw.rgba;
  const MT5 = 'http://127.0.0.1:8766';
  const LW_URL = 'https://cdn.jsdelivr.net/npm/lightweight-charts@5.0.8/dist/lightweight-charts.standalone.production.js';
  const TFS = ['1s', '5s', '15s', '30s', '1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '1d', '1w'];
  const TF_SEC = { '1s': 1, '5s': 5, '15s': 15, '30s': 30, '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '1d': 86400, '1w': 604800 };
  const TF_TXT = { '1s': '1s', '5s': '5s', '15s': '15s', '30s': '30s', '1m': '1m', '3m': '3m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1H', '2h': '2H', '4h': '4H', '1d': '1J', '1w': '1S' };
  const WEB_BASE = { '1m': '1m', '3m': '1m', '5m': '5m', '15m': '15m', '30m': '15m', '1h': '1h', '2h': '1h', '4h': '4h', '1d': '1d', '1w': '1d' };
  const MOIS = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
  const LAYOUTS = [
    ['1', 1, '"a"', '1 graphique', '▢'],
    ['2h', 2, '"a b"', '2 côte à côte', '◫'], ['2v', 2, '"a" "b"', '2 l\'un sur l\'autre', '⊟'],
    ['3h', 3, '"a b c"', '3 colonnes', '⫴'], ['3v', 3, '"a" "b" "c"', '3 lignes', '☰'], ['3l', 3, '"a b" "a c"', '1 grand + 2 à droite', '◧'], ['3t', 3, '"a a" "b c"', '1 grand + 2 en bas', '⬒'],
    ['4', 4, '"a b" "c d"', '4 en grille', '⊞'], ['4h', 4, '"a b c d"', '4 colonnes', '⦙'], ['4v', 4, '"a" "b" "c" "d"', '4 lignes', '≣'], ['4l', 4, '"a b" "a c" "a d"', '1 grand + 3 à droite', '◨'],
    ['6', 6, '"a b c" "d e f"', '6 (3 × 2)', '▦'], ['6v', 6, '"a b" "c d" "e f"', '6 (2 × 3)', '▤'], ['8', 8, '"a b c d" "e f g h"', '8 (4 × 2)', '▩'],
  ];
  const THEMES = {
    lisse: { name: '✨ Lisse sombre (style logiciel TV)', smooth: true, bg: '#0f0f0f', panel: '#161616', grid: '#1f1f1f', txt: '#dbdbdb', mute: '#8c8c8c', line: '#2a2a2a', acc: '#2962ff', up: '#089981', down: '#f23645', gap: '#050505', hover: 'rgba(255,255,255,.08)', font: "-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, Ubuntu, 'Segoe UI', sans-serif" },
    lisseclair: { name: '✨ Lisse clair (style logiciel TV)', smooth: true, bg: '#ffffff', panel: '#ffffff', grid: '#f2f2f2', txt: '#0f0f0f', mute: '#6a6d78', line: '#e0e3eb', acc: '#2962ff', up: '#089981', down: '#f23645', gap: '#eceff2', hover: 'rgba(0,0,0,.06)', font: "-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, Ubuntu, 'Segoe UI', sans-serif" },
    sombre: { name: 'Sombre (Gold_finger)', bg: '#0e1116', panel: '#161b22', grid: '#1c2128', txt: '#e6e8eb', mute: '#8b949e', line: '#262d36', acc: '#e3b341', up: '#3fb950', down: '#f85149' },
    clair: { name: 'Clair', bg: '#ffffff', panel: '#f8f9fd', grid: '#f0f3fa', txt: '#131722', mute: '#6a6d78', line: '#e0e3eb', acc: '#2962ff', up: '#089981', down: '#f23645' },
    tvsombre: { name: 'Style TV sombre', bg: '#131722', panel: '#1e222d', grid: '#1e222d', txt: '#d1d4dc', mute: '#787b86', line: '#2a2e39', acc: '#2962ff', up: '#089981', down: '#f23645' },
    tvclair: { name: 'Style TV clair', bg: '#ffffff', panel: '#ffffff', grid: '#f3f3f3', txt: '#131722', mute: '#787b86', line: '#e0e3eb', acc: '#2962ff', up: '#089981', down: '#f23645' },
    mt5: { name: 'MT5 classique', bg: '#000000', panel: '#1b1b1b', grid: '#262626', txt: '#c8c8c8', mute: '#8a8a8a', line: '#3a3a3a', acc: '#00ff00', up: '#000000', down: '#ffffff', border: '#00ff00', wick: '#00ff00', gridDash: true },
    mt5blanc: { name: 'MT5 fond blanc', bg: '#ffffff', panel: '#f0f0f0', grid: '#e6e6e6', txt: '#000000', mute: '#555555', line: '#c0c0c0', acc: '#000080', up: '#ffffff', down: '#000000', border: '#000000', wick: '#000000', gridDash: true },
    retro: { name: 'Rétro terminal (vert)', bg: '#020a02', panel: '#041204', grid: '#0b2a0b', txt: '#33ff66', mute: '#1f9e3f', line: '#0f3d14', acc: '#33ff66', up: '#33ff66', down: '#0b6b20', font: '"Courier New", monospace' },
    ambre: { name: 'Rétro ambre', bg: '#0d0700', panel: '#170d00', grid: '#2a1800', txt: '#ffb000', mute: '#b37b00', line: '#3d2600', acc: '#ffb000', up: '#ffb000', down: '#7a4a00', font: '"Courier New", monospace' },
    win98: { name: 'Rétro 2000 (gris)', bg: '#c0c0c0', panel: '#d4d0c8', grid: '#b0b0b0', txt: '#000000', mute: '#404040', line: '#808080', acc: '#000080', up: '#008000', down: '#c00000', font: 'Tahoma, "MS Sans Serif", sans-serif' },
    neon: { name: 'Néon futuriste', bg: '#0b0221', panel: '#13052e', grid: '#1e0b45', txt: '#e0d4ff', mute: '#9a7fd6', line: '#2d1260', acc: '#00f5d4', up: '#00f5d4', down: '#ff007f' },
    cyber: { name: 'Cyberpunk', bg: '#0a0a12', panel: '#12121f', grid: '#1a1a2e', txt: '#fcee0a', mute: '#a9a46a', line: '#2b2b45', acc: '#fcee0a', up: '#00f0ff', down: '#ff003c' },
    synth: { name: 'Synthwave', bg: '#1a0b2e', panel: '#241040', grid: '#2e1452', txt: '#ffd1f7', mute: '#c38fd9', line: '#3d1a66', acc: '#ff71ce', up: '#05ffa1', down: '#ff71ce' },
    ocean: { name: 'Océan', bg: '#0b1d2e', panel: '#10263b', grid: '#14304a', txt: '#d6ecff', mute: '#7fa6c6', line: '#1c3f5f', acc: '#4fc3f7', up: '#26c6da', down: '#ff7043' },
    nord: { name: 'Nord', bg: '#2e3440', panel: '#3b4252', grid: '#3b4252', txt: '#eceff4', mute: '#a3acbd', line: '#4c566a', acc: '#88c0d0', up: '#a3be8c', down: '#bf616a' },
    dracula: { name: 'Dracula', bg: '#282a36', panel: '#343746', grid: '#343746', txt: '#f8f8f2', mute: '#a4a9c9', line: '#44475a', acc: '#bd93f9', up: '#50fa7b', down: '#ff5555' },
    solar: { name: 'Solarisé clair', bg: '#fdf6e3', panel: '#eee8d5', grid: '#eee8d5', txt: '#073642', mute: '#657b83', line: '#d9d2bd', acc: '#268bd2', up: '#859900', down: '#dc322f' },
    sepia: { name: 'Papier / sépia', bg: '#f4ecd8', panel: '#ebe0c5', grid: '#e6dcc3', txt: '#3b2f1e', mute: '#7a6a50', line: '#d6c8a6', acc: '#8b5a2b', up: '#2e7d32', down: '#a52714' },
    mono: { name: 'Monochrome', bg: '#111111', panel: '#1a1a1a', grid: '#1f1f1f', txt: '#eeeeee', mute: '#999999', line: '#333333', acc: '#ffffff', up: '#ffffff', down: '#555555' },
    contraste: { name: 'Contraste élevé', bg: '#000000', panel: '#000000', grid: '#202020', txt: '#ffffff', mute: '#ffff00', line: '#ffffff', acc: '#ffff00', up: '#00ff00', down: '#ff0000' },
    deuter: { name: 'Daltonien : rouge-vert (deutéranopie / protanopie)', bg: '#131722', panel: '#1e222d', grid: '#1e222d', txt: '#d1d4dc', mute: '#8a8f9c', line: '#2a2e39', acc: '#ffb000', up: '#2f7ed8', down: '#ff9f1c' },
    tritan: { name: 'Daltonien : bleu-jaune (tritanopie)', bg: '#131722', panel: '#1e222d', grid: '#1e222d', txt: '#d1d4dc', mute: '#8a8f9c', line: '#2a2e39', acc: '#ff4f7b', up: '#00b3a4', down: '#e8457c' },
    achroma: { name: 'Daltonien : achromatopsie (sans couleur)', bg: '#141414', panel: '#1e1e1e', grid: '#222222', txt: '#f0f0f0', mute: '#a0a0a0', line: '#333333', acc: '#ffffff', up: '#141414', down: '#f0f0f0', border: '#f0f0f0', wick: '#f0f0f0' },
  };
  const CANDLES = {
    theme: { name: 'Couleurs du thème' },
    vr: { name: 'Vert / rouge', up: '#089981', down: '#f23645' },
    bn: { name: 'Blanc / noir', up: '#ffffff', down: '#000000', border: '#888888', wick: '#888888' },
    nb: { name: 'Noir / blanc', up: '#000000', down: '#ffffff', border: '#888888', wick: '#888888' },
    bj: { name: 'Bleu / jaune', up: '#2962ff', down: '#ffd600' },
    br: { name: 'Bleu / rouge', up: '#2196f3', down: '#f44336' },
    sr: { name: 'Sarcelle / rose', up: '#26a69a', down: '#ec407a' },
    vv: { name: 'Vert / violet', up: '#4caf50', down: '#9c27b0' },
    oc: { name: 'Orange / cyan', up: '#00bcd4', down: '#ff9800' },
    gris: { name: 'Gris', up: '#b0b0b0', down: '#555555' },
    or: { name: 'Or / gris', up: '#e3b341', down: '#6e7681' },
    creuses: { name: 'Haussières creuses', hollow: true },
  };

  // ------------------------------------------------------------------ utilitaires
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toast = msg => { const t = document.getElementById('toasts'); if (!t) return; const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; t.appendChild(d); setTimeout(() => d.remove(), 4000); };
  const MK = id => (window.Marches && Marches.list[id]) || null;
  const uid = () => Math.random().toString(36).slice(2, 10);
  const clone = o => JSON.parse(JSON.stringify(o));
  const pad = n => String(n).padStart(2, '0');
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  async function getJ(url, ms = 20000) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms);
    try { const r = await fetch(url, { signal: ac.signal, cache: 'no-store' }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return j; }
    finally { clearTimeout(tm); }
  }

  // stockage : IndexedDB (analyses, scripts) ; secours localStorage
  const DB = (() => {
    let p;
    const open = () => p || (p = new Promise((ok, ko) => { const r = indexedDB.open('gf_station', 2); r.onupgradeneeded = () => ['ws', 'scripts', 'sounds'].forEach(n => r.result.objectStoreNames.contains(n) || r.result.createObjectStore(n)); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
    const tx = (st, mode, fn) => open().then(d => new Promise((ok, ko) => { const t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error); }));
    const fb = st => ls.get('gfs_' + st, {});
    return {
      put: (st, k, v) => tx(st, 'readwrite', s => s.put(v, k)).catch(() => { const o = fb(st); o[k] = v; ls.set('gfs_' + st, o); }),
      del: (st, k) => tx(st, 'readwrite', s => s.delete(k)).catch(() => { const o = fb(st); delete o[k]; ls.set('gfs_' + st, o); }),
      all: st => tx(st, 'readonly', s => s.getAll()).catch(() => Object.values(fb(st))),
    };
  })();

  // ------------------------------------------------------------------ instruments (marché du site, symbole MT5, Binance, Yahoo)
  const instKey = i => i.kind === 'site' ? i.id : `${i.kind}:${String(i.sym).toUpperCase()}`;
  const instName = i => i.kind === 'site' ? ((MK(i.id) || {}).short || i.id) : (i.name && i.name !== i.sym ? `${i.sym} · ${i.name}` : i.sym);
  const EQUIV = { gold: ['XAUUSD', 'GOLD', 'PAXGUSDT', 'GC=F', 'XAUUSD=X'], silver: ['XAGUSD', 'SILVER', 'SI=F'], oil: ['USOIL', 'XTIUSD', 'WTI', 'CL=F', 'USOUSD', 'UKOIL'], btc: ['BTCUSD', 'BTCUSDT', 'BTC-USD'], eth: ['ETHUSD', 'ETHUSDT', 'ETH-USD'],
    eurusd: ['EURUSD', 'EURUSD=X'], gbpusd: ['GBPUSD', 'GBPUSD=X'], audusd: ['AUDUSD', 'AUDUSD=X'], usdjpy: ['USDJPY', 'JPY=X'], nas100: ['US100', 'NAS100', 'USTEC', 'USTECH', 'NQ=F', 'NDX'], sp500: ['US500', 'SPX500', 'SP500', 'ES=F'], us30: ['US30', 'DJ30', 'WS30', 'YM=F'] };
  const EQ_IDX = {}; for (const [id, l] of Object.entries(EQUIV)) l.forEach(x => EQ_IDX[x] = id);
  const drawKeyOf = i => { if (i.kind === 'site') return i.id; const b = String(i.sym).toUpperCase().replace(/[.#_].*$/, ''); return EQ_IDX[b] || EQ_IDX[b.replace(/(CASH|M)$/, '')] || instKey(i); };
  const paneKey = P => drawKeyOf(P.cfg.inst) + (WS && WS.sync.draw === false ? '#' + P.i : '');
  const instShort = i => i.kind === 'site' ? ((MK(i.id) || {}).short || i.id) : i.sym;
  const KIND_TXT = { site: 'Gold_finger', mt5: 'MT5', binance: 'Binance', yahoo: 'Yahoo' };

  // ------------------------------------------------------------------ état
  const defInds = () => [];   // aucun indicateur par défaut : c'est l'utilisateur qui les ajoute
  const defPane = (id = 'gold', tf = '15m') => ({ inst: { kind: 'site', id }, tf, src: 'auto', type: 'candles', inds: defInds() });
  const newWs = (name = 'Analyse') => ({
    id: uid(), name, noAutoInd: true, updated: Date.now(), layout: '1', active: 0, theme: 'sombre', candles: 'theme', grid: true,
    sync: { sym: false, tf: false, cross: true, time: false }, magnet: 'off', stay: false, lockAll: false, hideAll: false,
    panes: [defPane('gold', '15m'), defPane('gold', '1h'), defPane('gold', '4h'), defPane('gold', '5m'), defPane('btc', '15m'), defPane('eurusd', '15m'), defPane('silver', '15m'), defPane('nas100', '15m')],
    draws: {},
  });
  let LW = null, WS = null, WSLIST = [], SCRIPTS = {};
  let WATCH = ls.get('gf_watch', null);
  const prefs = Object.assign({ lastTool: {}, emoji: '⭐', fav: [] }, ls.get('gf_station_prefs', {}));
  const savePrefs = () => ls.set('gf_station_prefs', prefs);
  let saveT;
  const saveWs = () => { if (!WS) return; WS.updated = Date.now(); clearTimeout(saveT); saveT = setTimeout(() => DB.put('ws', WS.id, clone(WS)), 400); };
  const draws = k => WS.draws[k] || (WS.draws[k] = []);
  const undo = [];
  const snapshot = k => { undo.push({ k, v: JSON.stringify(draws(k)) }); if (undo.length > 300) undo.shift(); };

  // ------------------------------------------------------------------ MT5 local
  const mt5 = { ok: false, terms: [], busy: false, checked: false }, MISSING = new Set();
  const RELAY = { marches: [] };   // marchés dont les prix MT5 du propriétaire sont relayés en ligne
  const relayCheck = () => getJ('/api/relais', 8000).then(r => { RELAY.marches = r.actif ? r.marches || [] : []; RELAY.tunnel = r.actif ? r.tunnel || null : null; RELAY.tunnelKey = r.tunnel_key || ''; }).catch(() => { });
  let ROLE = 'owner';   // 'guest' en accès public sans connexion : pas de MT5, pas d'indicateurs LuxAlgo
  const GUEST_HIDE = ['my_pac', 'my_oscm'];
  async function checkMt5() {
    if (ROLE !== 'owner') { mt5.checked = true; return; }
    if (mt5.busy) return; mt5.busy = true;
    const before = JSON.stringify(mt5.terms.map(t => [t.id, t.ok]));
    try { mt5.terms = (await getJ(MT5 + '/etat', 45000)).terminaux || []; } catch (e) { mt5.terms = []; }
    mt5.ok = mt5.terms.some(t => t.ok); mt5.busy = false; mt5.checked = true;
    renderTop();
    if (JSON.stringify(mt5.terms.map(t => [t.id, t.ok])) !== before) { panes.forEach(P => P.visible && P.cfg.src !== 'web' && load(P)); refreshWatch(true); }
  }
  function srcFor(c) {
    if (c.inst.kind === 'binance' || c.inst.kind === 'yahoo') return { web: true, label: KIND_TXT[c.inst.kind] };
    if (c.src !== 'web' || c.inst.kind === 'mt5') {
      const t = (c.src === 'auto' || c.src === 'web') ? mt5.terms.find(x => x.ok) : mt5.terms.find(x => x.id === c.src && x.ok) || (c.inst.kind === 'mt5' && mt5.terms.find(x => x.ok));
      if (t && !(c.src === 'auto' && c.inst.kind === 'site' && MISSING.has(t.id + ':' + c.inst.id))) return { mt5: true, id: t.id, label: t.label };
    }
    return { mt5: false, label: c.src !== 'web' && c.src !== 'auto' ? 'Web (MT5 non connecté)' : 'Web' };
  }
  function aggregate(cs, tf) {
    const s = TF_SEC[tf], out = [];
    for (const k of cs) {
      const b = tf === '1w' ? Math.floor((k.time - 345600) / s) * s + 345600 : Math.floor(k.time / s) * s, a = out[out.length - 1];
      if (a && a.time === b) { a.high = Math.max(a.high, k.high); a.low = Math.min(a.low, k.low); a.close = k.close; a.volume += k.volume || 0; }
      else out.push({ time: b, open: k.open, high: k.high, low: k.low, close: k.close, volume: k.volume || 0 });
    }
    return out;
  }
  async function fetchCandles(c, tf, limit, older) {
    const src = srcFor(c), i = c.inst;
    if (src.mt5) {
      const q = i.kind === 'mt5' ? 'symbol=' + encodeURIComponent(i.sym) : 'market=' + i.id;
      try {
        const r = await getJ(`${MT5}/bougies?t=${src.id}&${q}&tf=${tf}&limit=${limit}${older ? '&start=' + older.start : ''}`, 60000);
        return { candles: r.candles, label: (src.label === 'MT5' ? 'MT5' : 'MT5 ' + src.label) + ' · ' + r.symbol, digits: r.digits, point: r.point, live: true };
      } catch (e) {
        if (c.src !== 'auto' || i.kind !== 'site' || !/introuvable/.test(e.message)) throw e;
        MISSING.add(src.id + ':' + i.id);   // marché absent chez ce broker : on ne redemande plus à MT5
        const r = await fetchCandles(Object.assign({}, c, { src: 'web' }), tf, Math.min(limit, 3000), older); r.label = `Web (absent chez ${src.label})`; return r;
      }
    }
    if (i.kind === 'mt5') throw new Error(`${i.sym} : symbole MT5 — ouvre MT5 et lance mt5_local`);
    if (TF_SEC[tf] < 60) throw new Error('unités en secondes : seulement avec les prix MT5 (lance mt5_local)');
    const base = WEB_BASE[tf], n = Math.max(10, Math.min(5000, Math.ceil(limit * TF_SEC[tf] / TF_SEC[base])));
    const q = (i.kind === 'site' ? `market=${i.id}` + (c.src === 'web' ? '&src=web' : '') : `market=x&raw=${encodeURIComponent(i.kind + ':' + i.sym)}`) + (limit > 10 ? '&full=1' : '') + (older ? `&end=${older.end * 1000 - 1}` : '');
    let cs = await getJ(`/api/candles?tf=${base}&limit=${n}&${q}`, 60000);
    if (!Array.isArray(cs)) throw new Error('données indisponibles');
    if (base !== tf) cs = aggregate(cs, tf);
    let label = i.kind === 'site' ? (RELAY.marches.includes(i.id) && c.src !== 'web' ? 'MT5 (relais)' : src.label) : KIND_TXT[i.kind];
    if (cs.length > 3 && TF_SEC[tf] < 86400) { const gap = Math.min(...cs.slice(-4).map((k, j, a) => j ? k.time - a[j - 1].time : 1e12)); if (gap > TF_SEC[tf] * 1.5) label += ` (bougies ${Math.round(gap / 60)} min)`; }
    return { candles: cs, label, live: i.kind === 'binance' };
  }

  // ------------------------------------------------------------------ thème
  const TH = () => Object.assign({}, THEMES[WS.theme] || THEMES.sombre);
  // couleurs des indicateurs : jamais tirées du thème (seuls le fond, la grille et les bougies changent avec le thème)
  const IND_COL = '#2962ff', IND_LVL = 'rgba(120,123,134,0.6)', IND_TXT = '#9598a1';
  function candleColors() {
    const t = TH(), c = CANDLES[WS.candles] || CANDLES.theme;
    const up = c.up || t.up, down = c.down || t.down, border = c.border || t.border, wick = c.wick || t.wick;
    return { up, down, borderUp: border || up, borderDown: border || down, wickUp: wick || up, wickDown: wick || down, hollow: !!c.hollow };
  }
  function applyThemeCss() {
    const t = TH();
    const vars = { '--sc-bg': t.bg, '--sc-panel': t.panel, '--sc-line': t.line, '--sc-txt': t.txt, '--sc-mute': t.mute, '--sc-acc': t.acc, '--sc-font': t.font || 'inherit', '--sc-gap': t.gap || t.line, '--sc-hover': t.hover || 'rgba(127,127,127,.16)' };
    for (const k in vars) root.style.setProperty(k, vars[k]);
    root.classList.toggle('sc-smooth', !!t.smooth);   // thème « lisse » : arrondis, ombres douces, transitions
  }
  function chartOptions(P) {
    const t = TH();
    return {
      layout: { attributionLogo: false, background: { type: 'solid', color: t.bg }, textColor: t.mute, fontSize: 11, fontFamily: t.font || undefined, panes: { separatorColor: t.line, separatorHoverColor: rgba(t.acc, 0.3), enableResize: true } },
      grid: { vertLines: { color: WS.grid ? t.grid : 'transparent', style: t.gridDash ? 2 : 0 }, horzLines: { color: WS.grid ? t.grid : 'transparent', style: t.gridDash ? 2 : 0 } },
      rightPriceScale: { borderColor: t.line }, timeScale: { borderColor: t.line },
      crosshair: { vertLine: { color: rgba(t.mute, 0.6), labelBackgroundColor: t.panel }, horzLine: { color: rgba(t.mute, 0.6), labelBackgroundColor: t.panel } },
    };
  }

  // ------------------------------------------------------------------ squelette HTML + styles (tout est limité à #t-charts)
  const css = document.createElement('style');
  css.textContent = `
  body.gf-charts .warn, body.gf-charts #newsBanner { display:none !important; }
  #t-charts.on { display:flex; flex-direction:column; }
  #t-charts { position:relative; height:calc(100vh - 120px); min-height:460px; background:var(--sc-bg); color:var(--sc-txt); user-select:none; font-family:var(--sc-font); font-size:13px; }
  #t-charts:fullscreen { height:100vh !important; }
  #t-charts button, #t-charts select, #t-charts input, #t-charts textarea { font-family:inherit; }
  .sc-top { display:flex; align-items:center; gap:2px; padding:3px 6px; background:var(--sc-panel); border-bottom:1px solid var(--sc-line); overflow-x:auto; scrollbar-width:none; flex:none; }
  .sc-top::-webkit-scrollbar { display:none; }
  .sc-top > span { display:flex; flex:none; gap:1px; }
  .sc-b { background:none; border:1px solid transparent; color:var(--sc-txt); border-radius:4px; padding:4px 7px; font-size:13px; cursor:pointer; white-space:nowrap; line-height:1.2; }
  .sc-b:hover { background:${'rgba(127,127,127,.16)'}; } .sc-b.on { color:var(--sc-acc); background:rgba(127,127,127,.14); }
  .sc-top select { background:var(--sc-panel); color:var(--sc-txt); border:1px solid var(--sc-line); border-radius:4px; padding:3px 4px; font-size:12px; max-width:190px; }
  .sc-top { flex-wrap:nowrap; }
  .sc-credit { position:absolute; right:8px; bottom:3px; z-index:8; font-size:10px; color:var(--sc-mute); opacity:.55; text-decoration:none; pointer-events:auto; } .sc-credit:hover { opacity:1; text-decoration:underline; }
  .sc-more { display:none; position:fixed; z-index:90; background:var(--sc-panel); border:1px solid var(--sc-line); border-radius:10px; padding:10px; box-shadow:0 10px 30px rgba(0,0,0,.45); flex-direction:column; gap:10px; }
  .sc-more label { display:flex; flex-direction:column; gap:4px; font-size:12px; color:var(--sc-mute); } .sc-more select { max-width:260px !important; }
  .sc-sep { width:1px; align-self:stretch; background:var(--sc-line); margin:3px 4px; flex:none; }
  .sc-body { flex:1; display:flex; min-height:0; }
  .sc-tabs { display:flex; align-items:flex-end; gap:3px; padding:4px 6px 0; background:var(--sc-panel); border-bottom:1px solid var(--sc-line); overflow-x:auto; scrollbar-width:none; flex:none; }
  .sc-tabs::-webkit-scrollbar { display:none; }
  .sc-tab { display:flex; align-items:center; gap:6px; padding:5px 8px 5px 12px; border:1px solid var(--sc-line); border-bottom:0; border-radius:7px 7px 0 0; cursor:pointer; white-space:nowrap; font-size:12px; color:var(--sc-mute); background:rgba(127,127,127,.06); flex:none; position:relative; top:1px; }
  .sc-tab:hover { color:var(--sc-txt); background:rgba(127,127,127,.14); }
  .sc-tab.on { color:var(--sc-txt); background:var(--sc-bg); border-color:var(--sc-line); box-shadow:inset 0 2px 0 var(--sc-acc); }
  .sc-tab b { font-weight:600; } .sc-tab small { opacity:.7; }
  .sc-tab .x { margin-left:2px; padding:0 4px; border-radius:4px; opacity:.5; } .sc-tab .x:hover { opacity:1; background:rgba(127,127,127,.25); color:#f23645; }
  .sc-tab.add { padding:5px 12px; font-size:14px; border-style:dashed; }
  .sc-tab .tq { font-variant-numeric:tabular-nums; font-size:12px; } .sc-tab .tq.up { color:#089981; } .sc-tab .tq.dn { color:#f23645; }
  .sc-tab.home { padding:5px 12px; font-weight:600; }
  .qd.up { color:#089981; } .qd.dn { color:#f23645; }
  /* ---------- pages Marchés et Nouvel onglet ---------- */
  .sc-page { flex:1; min-height:0; overflow:auto; display:none; background:var(--sc-bg); }
  .hm { display:grid; grid-template-columns:minmax(0,1fr) 340px; min-height:100%; }
  .hm-main { padding:18px 26px 30px; min-width:0; }
  .hm-side { border-left:1px solid var(--sc-line); background:var(--sc-panel); display:flex; flex-direction:column; min-width:0; }
  .hm h2 { font-size:22px; font-weight:700; margin:18px 0 12px; display:flex; align-items:center; gap:8px; }
  .hm h2 .ar { margin-left:auto; display:flex; gap:6px; } .hm h2 .ar span { width:30px; height:30px; border-radius:50%; display:grid; place-items:center; background:var(--sc-hover, rgba(127,127,127,.14)); cursor:pointer; font-size:14px; }
  .hm-row { display:flex; gap:10px; overflow-x:auto; scroll-behavior:smooth; padding-bottom:4px; scrollbar-width:none; } .hm-row::-webkit-scrollbar { display:none; }
  .hm-card { flex:none; display:flex; align-items:center; gap:12px; padding:10px 18px 10px 10px; border-radius:16px; background:rgba(127,127,127,.07); cursor:pointer; min-width:200px; transition:background .15s, transform .15s; }
  .hm-card:hover { background:rgba(127,127,127,.14); } .hm-card.on { background:rgba(127,127,127,.22); }
  .hm-ic { width:40px; height:40px; border-radius:50%; display:grid; place-items:center; font-weight:700; font-size:12px; color:#fff; flex:none; letter-spacing:-.3px; }
  .hm-card .n { font-size:13px; white-space:nowrap; } .hm-card .p { font-size:13px; font-variant-numeric:tabular-nums; white-space:nowrap; } .hm-card .p small { margin-left:8px; }
  .up { color:#089981; } .dn { color:#f23645; }
  .hm-chart { height:330px; margin:6px 0 10px; position:relative; }
  .hm-per { display:flex; gap:4px; align-items:center; } .hm-per span { padding:6px 12px; border-radius:8px; cursor:pointer; color:var(--sc-mute); transition:background .15s; } .hm-per span:hover { background:rgba(127,127,127,.1); } .hm-per span.on { background:rgba(127,127,127,.18); color:var(--sc-txt); }
  .hm-head { display:flex; align-items:baseline; gap:12px; flex-wrap:wrap; margin-top:8px; } .hm-head b { font-size:20px; } .hm-head .big { font-size:26px; font-weight:700; font-variant-numeric:tabular-nums; }
  .hm-list .hd { display:flex; align-items:center; padding:12px 14px 6px; font-weight:600; } .hm-list .hd small { margin-left:auto; color:var(--sc-mute); font-weight:400; }
  .hm-list .r { display:grid; grid-template-columns:22px 1fr auto 70px; gap:8px; align-items:center; padding:6px 14px; cursor:pointer; font-variant-numeric:tabular-nums; font-size:13px; transition:background .15s; }
  .hm-list .r:hover { background:rgba(127,127,127,.1); } .hm-list .r.on { background:rgba(127,127,127,.18); }
  .hm-list .r .ic { width:20px; height:20px; border-radius:50%; font-size:8px; display:grid; place-items:center; color:#fff; font-weight:700; } .hm-list .r span:nth-child(4) { text-align:right; }
  .hm-det { border-top:1px solid var(--sc-line); padding:14px 16px 20px; display:flex; flex-direction:column; gap:10px; }
  .hm-det .nm { display:flex; align-items:center; gap:10px; font-weight:600; } .hm-det .px { font-size:30px; font-weight:700; font-variant-numeric:tabular-nums; } .hm-det .st { font-size:12px; color:var(--sc-mute); }
  .hm-det .perf { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; } .hm-det .perf div { border-radius:10px; padding:8px; text-align:center; font-size:12px; background:rgba(127,127,127,.08); } .hm-det .perf b { display:block; font-size:13px; }
  .hm-det .btns { display:flex; gap:8px; } .hm-det .btns button { flex:1; border:0; border-radius:10px; padding:9px 10px; cursor:pointer; background:rgba(127,127,127,.14); color:var(--sc-txt); font-weight:600; } .hm-det .btns button.p { background:var(--sc-acc); color:#fff; }
  .hm-news { border-radius:12px; padding:12px; background:linear-gradient(135deg, rgba(41,98,255,.16), rgba(156,39,176,.14)); display:flex; flex-direction:column; gap:8px; font-size:12.5px; }
  .hm-news a { color:var(--sc-txt); text-decoration:none; } .hm-news a:hover { text-decoration:underline; } .hm-news small { color:var(--sc-mute); }
  .nt { max-width:1200px; margin:0 auto; padding:26px 32px 40px; }
  .nt-hd { display:flex; align-items:center; gap:12px; } .nt-hd h1 { font-size:26px; margin:0; font-weight:700; } .nt-hd input { margin-left:auto; width:300px; max-width:45vw; padding:9px 16px; border-radius:22px; border:1px solid var(--sc-line); background:rgba(127,127,127,.08); color:var(--sc-txt); }
  .nt-hd select { padding:8px 10px; border-radius:20px; border:1px solid var(--sc-line); background:var(--sc-panel); color:var(--sc-txt); }
  .nt-cards { display:grid; grid-template-columns:repeat(auto-fill,minmax(270px,1fr)); gap:14px; margin-top:22px; }
  .nt-c { border:1px solid var(--sc-line); border-radius:14px; padding:14px 16px; cursor:pointer; min-height:96px; position:relative; display:flex; flex-direction:column; gap:6px; transition:background .15s, box-shadow .15s; }
  .nt-c:hover { background:rgba(127,127,127,.07); box-shadow:0 8px 24px rgba(0,0,0,.25); }
  .nt-c.add { border-style:dashed; flex-direction:row; align-items:center; gap:12px; font-weight:600; font-size:15px; }
  .nt-c .fv { font-size:16px; color:var(--sc-mute); width:20px; } .nt-c .fv.on { color:#f5b81c; }
  .nt-c .t { font-weight:600; font-size:15px; } .nt-c .m { color:var(--sc-mute); font-size:12px; } .nt-c .mn { position:absolute; right:10px; bottom:10px; width:28px; height:28px; border-radius:8px; display:grid; place-items:center; font-size:18px; }
  .nt-c .mn:hover { background:rgba(127,127,127,.18); }
  .nt-c .q { position:absolute; right:14px; top:14px; font-variant-numeric:tabular-nums; font-size:13px; }
  .nt-band { height:110px; margin:34px -32px 26px; background:radial-gradient(ellipse at 20% 0, rgba(0,188,212,.35), transparent 55%), radial-gradient(ellipse at 80% 0, rgba(156,39,176,.38), transparent 55%), radial-gradient(ellipse at 50% 0, rgba(41,98,255,.35), transparent 60%); }
  .nt-tiles { display:grid; grid-template-columns:repeat(auto-fill,minmax(210px,1fr)); gap:16px; }
  .nt-t { border:1px solid var(--sc-line); border-radius:16px; overflow:hidden; cursor:pointer; transition:transform .15s, box-shadow .15s; background:var(--sc-panel); }
  .nt-t:hover { transform:translateY(-3px); box-shadow:0 12px 30px rgba(0,0,0,.35); }
  .nt-t .art { height:128px; display:grid; place-items:center; background:repeating-linear-gradient(135deg, rgba(127,127,127,.05) 0 10px, transparent 10px 20px), radial-gradient(circle at 50% 60%, rgba(127,127,127,.12), transparent 70%); }
  .nt-t .art i { width:74px; height:74px; border-radius:20px; display:grid; place-items:center; font-size:34px; font-style:normal; background:rgba(127,127,127,.2); box-shadow:0 8px 24px rgba(0,0,0,.25); }
  .nt-t .lb { padding:14px 16px; font-size:14px; } .nt-t .lb small { display:block; color:var(--sc-mute); margin-top:3px; font-size:12px; }
  @media (max-width: 900px) { .hm { grid-template-columns:1fr; } .hm-side { border-left:0; border-top:1px solid var(--sc-line); } .nt { padding:18px 16px; } .nt-band { margin:24px -16px 20px; } }
  .sc-left { width:46px; flex:none; display:flex; flex-direction:column; align-items:center; gap:1px; padding:4px 0; background:var(--sc-panel); border-right:1px solid var(--sc-line); overflow-y:auto; scrollbar-width:none; }
  .sc-left::-webkit-scrollbar { display:none; }
  .sc-tb { position:relative; width:40px; height:34px; display:flex; align-items:center; justify-content:center; font-size:16px; border-radius:4px; cursor:pointer; color:var(--sc-txt); flex:none; }
  .sc-tb:hover { background:rgba(127,127,127,.16); } .sc-tb.on { color:var(--sc-acc); background:rgba(127,127,127,.14); }
  .sc-tb svg { display:block; }
  .sc-tb .car { position:absolute; right:-2px; top:0; bottom:0; width:13px; font-size:11px; display:flex; align-items:center; justify-content:center; color:var(--sc-mute); opacity:.35; border-radius:3px; }
  .sc-tb:hover .car { opacity:1; } .sc-tb .car:hover { background:rgba(127,127,127,.25); color:var(--sc-txt); }
  .sc-tb .emo1 { font-size:18px; line-height:1; }
  .sc-pop .it .ic svg { width:20px; height:20px; vertical-align:middle; }
  .sc-fav { position:absolute; z-index:25; display:flex; align-items:center; gap:2px; background:var(--sc-panel); border:1px solid var(--sc-line); border-radius:17px; padding:3px; box-shadow:0 4px 14px rgba(0,0,0,.35); }
  .sc-fav .hd { width:26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:grab; color:#ff9800; font-size:15px; flex:none; touch-action:none; }
  .sc-fav .hd:hover { background:rgba(127,127,127,.16); } .sc-fav.drag .hd { cursor:grabbing; }
  .sc-fav .tl { display:none; gap:1px; align-items:center; padding-right:2px; } .sc-fav:hover .tl { display:flex; } .sc-fav.drag .tl { display:none !important; }
  .sc-fav .tl .sc-tb { width:32px; height:28px; } .sc-fav .tl .sc-tb svg { width:22px; height:22px; }
  .sc-fav .empty { padding:0 8px; color:var(--sc-mute); font-size:12px; white-space:nowrap; }
  .sc-pop .it .st { margin-left:auto; padding:0 2px 0 12px; color:var(--sc-mute); font-size:15px; } .sc-pop .it .kb + .st { margin-left:0; } .sc-pop .it .st:hover, .sc-pop .it .st.on { color:#ff9800; }
  .sc-lsep { width:28px; height:1px; background:var(--sc-line); margin:3px 0; flex:none; }
  .sc-grid { flex:1; display:grid; gap:4px; min-width:0; background:var(--sc-line); position:relative; }
  .sc-split { position:absolute; z-index:20; background:transparent; transition:background .12s; }
  .sc-split.v { width:10px; margin-left:-5px; cursor:col-resize; } .sc-split.h { height:10px; margin-top:-5px; cursor:row-resize; }
  .sc-split:hover, .sc-split.drag { background:${'rgba(127,127,127,.35)'}; } .sc-split.drag { background:var(--sc-acc); opacity:.6; }
  .sc-grid.max .sc-split { display:none; }
  .sc-grid.max { grid-template-areas:"a" !important; grid-template-columns:1fr !important; grid-template-rows:1fr !important; } .sc-grid.max .sc-pane:not(.maxed) { display:none !important; } .sc-grid.max .sc-pane.maxed { grid-area:a !important; }
  .sc-pane { position:relative; background:var(--sc-bg); min-width:0; min-height:0; outline:1px solid transparent; outline-offset:-1px; }
  .sc-grid.multi .sc-pane.act { outline-color:var(--sc-acc); }
  .sc-wrap, .sc-chart { position:absolute; inset:0; overflow:hidden; }
  #t-charts, .sc-body, .sc-grid { overflow:hidden; } .sc-pane { overflow:hidden; contain:strict; }
  .sc-side { position:absolute; top:0; bottom:0; display:none; border-left:1px solid var(--sc-line); overflow:hidden; }
  .sc-side.l { border-left:0; border-right:1px solid var(--sc-line); }
  .sc-sidegrip { position:absolute; top:0; bottom:0; width:9px; margin-left:-4px; cursor:col-resize; z-index:6; display:none; }
  .sc-sidegrip:hover, .sc-sidegrip.drag { background:rgba(127,127,127,.3); }
  .sc-cv { position:absolute; left:0; top:0; pointer-events:none; z-index:3; }
  .sc-leg { position:absolute; left:8px; top:5px; z-index:4; font-size:12px; line-height:1.55; pointer-events:none; font-variant-numeric:tabular-nums; max-width:calc(100% - 100px); }
  .sc-leg .l1 { display:flex; gap:8px; flex-wrap:wrap; align-items:baseline; } .sc-leg b { font-weight:600; } .sc-leg .m { color:var(--sc-mute); } .sc-leg .err { color:#f23645; }
  .sc-il { display:flex; gap:6px; align-items:center; pointer-events:auto; width:max-content; max-width:100%; border-radius:3px; padding:0 3px; }
  .sc-il .nm { color:var(--sc-mute); } .sc-il .bt { display:none; gap:2px; } .sc-il:hover { background:rgba(127,127,127,.12); } .sc-il:hover .bt { display:flex; }
  .sc-il .bt span { cursor:pointer; padding:0 3px; border-radius:3px; } .sc-il .bt span:hover { background:rgba(127,127,127,.25); } .sc-il.off { opacity:.45; }
  .sc-subleg { position:absolute; left:8px; z-index:4; font-size:12px; font-variant-numeric:tabular-nums; }
  .sc-plus { position:absolute; z-index:7; display:none; height:20px; padding:0 5px; border-radius:4px; background:var(--sc-panel); border:1px solid var(--sc-line); color:var(--sc-txt); font-size:12px; align-items:center; gap:2px; cursor:pointer; white-space:nowrap; box-shadow:0 2px 8px rgba(0,0,0,.3); }
  .sc-plus:hover { border-color:#ff9800; color:#ff9800; }
  .sc-toastbtn { margin-left:10px; background:none; border:1px solid currentColor; color:inherit; border-radius:4px; padding:1px 8px; cursor:pointer; }
  .sc-pbtn { position:absolute; right:74px; top:4px; z-index:5; display:flex; gap:2px; opacity:0; transition:opacity .15s; }
  .sc-pane:hover .sc-pbtn { opacity:1; }
  .sc-pbtn span { background:var(--sc-panel); border:1px solid var(--sc-line); color:var(--sc-txt); border-radius:4px; font-size:12px; padding:1px 6px; cursor:pointer; }
  .sc-watch { width:250px; flex:none; background:var(--sc-panel); border-left:1px solid var(--sc-line); overflow-y:auto; font-variant-numeric:tabular-nums; display:flex; flex-direction:column; }
  .sc-watch .hd { display:flex; align-items:center; justify-content:space-between; padding:6px 8px 4px 10px; font-size:11px; text-transform:uppercase; letter-spacing:.06em; color:var(--sc-mute); }
  .sc-watch .w { display:grid; grid-template-columns:1fr auto auto 14px; gap:8px; padding:5px 6px 5px 10px; cursor:pointer; align-items:center; border-left:2px solid transparent; }
  .sc-watch .w:hover { background:rgba(127,127,127,.12); } .sc-watch .w.on { border-left-color:var(--sc-acc); background:rgba(127,127,127,.1); }
  .sc-watch .w .x { visibility:hidden; color:var(--sc-mute); text-align:center; } .sc-watch .w:hover .x { visibility:visible; } .sc-watch .w .x:hover { color:#f23645; }
  .sc-watch .w small { display:block; color:var(--sc-mute); font-size:10px; }
  .sc-watch .up { color:#089981; } .sc-watch .dn { color:#f23645; } .sc-watch .foot { color:var(--sc-mute); font-size:11px; padding:8px 10px 12px; margin-top:auto; }
  .sc-watch .w.drag { opacity:.4; }
  .sc-pop { position:fixed; z-index:90; background:var(--sc-panel); color:var(--sc-txt); border:1px solid var(--sc-line); border-radius:8px; padding:6px; box-shadow:0 10px 30px rgba(0,0,0,.45); font-size:13px; display:none; max-height:75vh; overflow-y:auto; font-family:var(--sc-font); }
  .sc-pop .h { font-size:11px; text-transform:uppercase; letter-spacing:.05em; color:var(--sc-mute); padding:6px 8px 3px; }
  .sc-pop .it { display:flex; gap:10px; align-items:center; padding:6px 10px; border-radius:5px; cursor:pointer; white-space:nowrap; }
  .sc-pop .it:hover { background:rgba(127,127,127,.16); } .sc-pop .it.on { color:var(--sc-acc); } .sc-pop .it .ic { width:20px; text-align:center; font-size:15px; }
  .sc-pop .it .kb { margin-left:auto; color:var(--sc-mute); font-size:11px; padding-left:16px; }
  .sc-pop label { display:flex; gap:8px; align-items:center; padding:4px 8px; white-space:nowrap; cursor:pointer; }
  .sc-pop .emo { display:grid; grid-template-columns:repeat(6, 32px); gap:2px; padding:4px; } .sc-pop .emo span { font-size:20px; text-align:center; cursor:pointer; border-radius:4px; } .sc-pop .emo span:hover { background:rgba(127,127,127,.2); }
  .sc-obj { position:absolute; z-index:6; display:none; gap:2px; align-items:center; background:var(--sc-panel); border:1px solid var(--sc-line); border-radius:6px; padding:3px 5px; box-shadow:0 4px 14px rgba(0,0,0,.35); }
  .sc-obj .c { width:16px; height:16px; border-radius:50%; border:2px solid transparent; cursor:pointer; flex:none; } .sc-obj .c.on { border-color:var(--sc-txt); }
  .sc-obj span.b { cursor:pointer; font-size:13px; padding:2px 5px; border-radius:4px; color:var(--sc-txt); } .sc-obj span.b:hover { background:rgba(127,127,127,.2); }
  .sc-obj input[type=color] { width:20px; height:20px; border:0; padding:0; background:none; cursor:pointer; }
  .sc-dlg { position:fixed; inset:0; z-index:80; background:rgba(0,0,0,.5); display:none; align-items:flex-start; justify-content:center; padding-top:7vh; font-family:var(--sc-font); }
  .sc-dlg > div { background:var(--sc-panel); color:var(--sc-txt); border:1px solid var(--sc-line); border-radius:10px; width:min(640px, 94vw); max-height:82vh; display:flex; flex-direction:column; box-shadow:0 20px 50px rgba(0,0,0,.5); }
  .sc-dlg .dh { display:flex; align-items:center; gap:10px; padding:12px 14px; border-bottom:1px solid var(--sc-line); font-weight:600; } .sc-dlg .dh .x { margin-left:auto; cursor:pointer; color:var(--sc-mute); font-size:18px; }
  .sc-dlg input.q { margin:10px 12px; padding:9px 12px; font-size:14px; background:var(--sc-bg); color:var(--sc-txt); border:1px solid var(--sc-line); border-radius:6px; }
  .sc-dlg .tabs { display:flex; gap:4px; padding:0 12px 8px; flex-wrap:wrap; } .sc-dlg .tabs span { padding:4px 10px; border-radius:14px; cursor:pointer; border:1px solid var(--sc-line); font-size:12px; } .sc-dlg .tabs span.on { background:var(--sc-acc); color:#000; border-color:var(--sc-acc); }
  .sc-dlg .list { overflow-y:auto; padding:0 6px 10px; } .sc-dlg .it { padding:7px 10px; border-radius:6px; cursor:pointer; display:flex; justify-content:space-between; gap:10px; align-items:center; }
  .sc-dlg .it:hover, .sc-dlg .it.sel { background:rgba(127,127,127,.15); } .sc-dlg .it small { color:var(--sc-mute); }
  .sc-dlg .badge { font-size:10px; padding:1px 6px; border-radius:8px; border:1px solid var(--sc-line); color:var(--sc-mute); margin-left:6px; }
  .sc-dlg .body { padding:12px 14px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; }
  .sc-dlg .row { display:flex; gap:10px; align-items:center; } .sc-dlg .row > label { flex:1; color:var(--sc-mute); }
  .sc-dlg .body input[type=number], .sc-dlg .body input[type=text], .sc-dlg .body select { background:var(--sc-bg); color:var(--sc-txt); border:1px solid var(--sc-line); border-radius:5px; padding:5px 8px; width:140px; }
  .sc-dlg textarea { width:100%; min-height:320px; background:var(--sc-bg); color:var(--sc-txt); border:1px solid var(--sc-line); border-radius:6px; padding:10px; font:12.5px/1.5 Consolas, "Courier New", monospace; resize:vertical; tab-size:2; }
  .sc-dlg .foot { display:flex; gap:8px; padding:10px 14px; border-top:1px solid var(--sc-line); justify-content:flex-end; flex-wrap:wrap; }
  .sc-dlg .btn { background:rgba(127,127,127,.16); color:var(--sc-txt); border:1px solid var(--sc-line); border-radius:6px; padding:6px 12px; cursor:pointer; } .sc-dlg .btn.p { background:var(--sc-acc); color:#000; border-color:var(--sc-acc); font-weight:600; }
  .sc-err { color:#f23645; font-size:12px; white-space:pre-wrap; }
  @media (max-width: 640px) { .sc-watch { display:none !important; } }
  /* ---------- thème lisse (style logiciel TV) : tout est arrondi, aéré, avec des transitions douces ---------- */
  #t-charts.sc-smooth { font-size:13px; letter-spacing:.1px; -webkit-font-smoothing:antialiased; }
  #t-charts.sc-smooth * { scrollbar-width:thin; scrollbar-color:rgba(127,127,127,.35) transparent; }
  #t-charts.sc-smooth .sc-b, #t-charts.sc-smooth .sc-tb, #t-charts.sc-smooth .sc-tab, #t-charts.sc-smooth .sc-pop .it, #t-charts.sc-smooth .sc-watch .w, #t-charts.sc-smooth .sc-dlg .it, #t-charts.sc-smooth .sc-dlg .btn, #t-charts.sc-smooth .sc-pbtn span, #t-charts.sc-smooth .sc-il { transition:background-color .15s ease, color .15s ease, box-shadow .15s ease, opacity .15s ease; }
  #t-charts.sc-smooth .sc-top { padding:5px 8px; gap:3px; border-bottom-color:var(--sc-gap); }
  #t-charts.sc-smooth .sc-b { border-radius:6px; padding:6px 9px; border:0; }
  #t-charts.sc-smooth .sc-b:hover, #t-charts.sc-smooth .sc-tb:hover, #t-charts.sc-smooth .sc-pop .it:hover, #t-charts.sc-smooth .sc-watch .w:hover, #t-charts.sc-smooth .sc-dlg .it:hover { background:var(--sc-hover); }
  #t-charts.sc-smooth .sc-b.on, #t-charts.sc-smooth .sc-tb.on { background:var(--sc-hover); color:var(--sc-acc); }
  #t-charts.sc-smooth .sc-top select { border-radius:6px; padding:5px 6px; border-color:transparent; background:var(--sc-hover); }
  #t-charts.sc-smooth .sc-sep { background:var(--sc-line); opacity:.6; margin:6px 5px; }
  #t-charts.sc-smooth .sc-left { width:50px; padding:6px 0; gap:3px; border-right-color:var(--sc-gap); }
  #t-charts.sc-smooth .sc-tb { width:38px; height:36px; border-radius:6px; }
  #t-charts.sc-smooth .sc-lsep { width:26px; opacity:.6; margin:5px 0; }
  #t-charts.sc-smooth .sc-tabs { padding:6px 8px 0; gap:4px; border-bottom-color:var(--sc-gap); }
  #t-charts.sc-smooth .sc-tab { border:0; border-radius:8px 8px 0 0; padding:7px 10px 7px 14px; background:transparent; }
  #t-charts.sc-smooth .sc-tab:hover { background:var(--sc-hover); }
  #t-charts.sc-smooth .sc-tab.on { background:var(--sc-bg); box-shadow:inset 0 2px 0 var(--sc-acc), 0 -1px 6px rgba(0,0,0,.18); }
  #t-charts.sc-smooth .sc-tab.add { border:0; border-radius:8px; }
  #t-charts.sc-smooth .sc-grid { gap:5px; padding:5px; background:var(--sc-gap); }
  #t-charts.sc-smooth .sc-pane { border-radius:8px; }
  #t-charts.sc-smooth .sc-grid.multi .sc-pane.act { outline:none; box-shadow:inset 0 0 0 1px var(--sc-acc); }
  #t-charts.sc-smooth .sc-split:hover, #t-charts.sc-smooth .sc-split.drag { background:var(--sc-acc); opacity:.35; border-radius:4px; }
  #t-charts.sc-smooth .sc-pbtn span { border-radius:6px; padding:3px 8px; border-color:transparent; box-shadow:0 2px 8px rgba(0,0,0,.25); }
  #t-charts.sc-smooth .sc-il { border-radius:5px; padding:1px 5px; }
  #t-charts.sc-smooth .sc-watch { border-left-color:var(--sc-gap); }
  #t-charts.sc-smooth .sc-watch .w { border-radius:6px; margin:0 6px; border-left:0; padding:7px 8px; }
  #t-charts.sc-smooth .sc-watch .w.on { background:var(--sc-hover); box-shadow:inset 3px 0 0 var(--sc-acc); }
  #t-charts.sc-smooth .sc-pop { border-radius:10px; padding:6px; border-color:var(--sc-line); box-shadow:0 12px 32px rgba(0,0,0,.45), 0 2px 6px rgba(0,0,0,.25); animation:scIn .12s ease-out; }
  #t-charts.sc-smooth .sc-pop .it { border-radius:6px; padding:7px 12px; }
  #t-charts.sc-smooth .sc-dlg { background:rgba(0,0,0,.45); backdrop-filter:blur(3px); }
  #t-charts.sc-smooth .sc-dlg > div { border-radius:14px; border-color:var(--sc-line); box-shadow:0 24px 60px rgba(0,0,0,.5); animation:scIn .15s ease-out; }
  #t-charts.sc-smooth .sc-dlg input.q, #t-charts.sc-smooth .sc-dlg .body input, #t-charts.sc-smooth .sc-dlg .body select, #t-charts.sc-smooth .sc-dlg textarea { border-radius:8px; }
  #t-charts.sc-smooth .sc-dlg .btn { border-radius:8px; padding:7px 14px; border:0; background:var(--sc-hover); }
  #t-charts.sc-smooth .sc-dlg .btn.p { background:var(--sc-acc); color:#fff; }
  #t-charts.sc-smooth .sc-dlg .tabs span { border-radius:8px; border:0; background:var(--sc-hover); padding:5px 12px; }
  #t-charts.sc-smooth .sc-dlg .tabs span.on { background:var(--sc-acc); color:#fff; }
  #t-charts.sc-smooth .sc-obj { border-radius:10px; padding:4px 6px; box-shadow:0 8px 24px rgba(0,0,0,.4); }
  #t-charts.sc-smooth .sc-fav { box-shadow:0 8px 24px rgba(0,0,0,.4); }
  #t-charts.sc-smooth #scReplay { border-radius:12px !important; box-shadow:0 12px 32px rgba(0,0,0,.5) !important; }
  @keyframes scIn { from { opacity:0; transform:translateY(-4px) scale(.98); } to { opacity:1; transform:none; } }
  `;
  document.head.appendChild(css);

  root.innerHTML = `
  <div class="sc-top">
    <button class="sc-b" data-a="sym" title="Changer de marché (ou tape directement des lettres)" style="font-weight:600">🔍 <span id="scSym">—</span></button>
    <div class="sc-sep"></div>
    <button class="sc-b" data-a="tfmenu" id="scTfBtn" title="Unité de temps (clic ou survol)" style="font-weight:600;min-width:44px">15m</button>
    <span id="scTf" style="display:none">${TFS.map(t => `<button class="sc-b" data-tf="${t}">${TF_TXT[t]}</button>`).join('')}</span>
    <button class="sc-b" data-a="typemenu" id="scTypeBtn" title="Type de graphique (clic ou survol)" style="font-size:16px">🕯</button>
    <select id="scType" title="Type de graphique" style="display:none">
      <option value="candles">🕯 Bougies</option><option value="hollow">🕯 Bougies creuses</option><option value="ha">🕯 Heikin Ashi</option><option value="bars">┤ Barres</option>
      <option value="line">📈 Ligne</option><option value="linemk">📈 Ligne avec points</option><option value="step">⌐ Ligne en escalier</option><option value="area">◭ Zone</option><option value="baseline">⇅ Ligne de base</option><option value="columns">▮ Colonnes</option>
    </select>
    <div class="sc-sep"></div>
    <button class="sc-b" data-a="ind" title="Indicateurs">ƒx Indicateurs</button>
    <button class="sc-b" data-a="tpl" title="Configurations d'indicateurs : enregistrer celle du graphique, la remettre en un clic">🗂 ▾</button>
    <button class="sc-b" data-a="scripts" title="Mes scripts perso">📜</button>
    <div class="sc-sep"></div>
    <button class="sc-b" data-a="alerts" title="Alertes de prix (Alt+A)">⏰ Alerte <span id="scAlN"></span></button>
    <button class="sc-b" data-a="replay" title="Replay : rejouer le marché bougie par bougie">⏪ Replay</button>
    <span style="flex:1;min-width:8px"></span>
    <button class="sc-b" data-a="layout" title="Disposition des graphiques"><span id="scLay">▢</span> ▾</button>
    <button class="sc-b" data-a="sync" title="Synchronisation entre graphiques">🔗</button>
    <button class="sc-b" data-a="theme" title="Thème et couleurs">🎨</button>
    <button class="sc-b" data-a="more" title="Source des prix et fuseau horaire">⚙</button>
    <button class="sc-b" data-a="pc" id="scPcBtn" title="Ton PC : service MT5, relais vers le site en ligne, Kronos (admin)" style="display:none">🖥️</button>
    <button class="sc-b" data-a="shot" title="Capture du graphique actif">📷</button>
    <button class="sc-b" data-a="watch" title="Afficher / masquer la liste des marchés">☰</button>
    <button class="sc-b" data-a="full" title="Plein écran">⛶</button>
    <div class="sc-sep"></div>
    <button class="sc-b" data-a="ws" title="Analyses enregistrées : nouvelle, dupliquer, renommer…" style="font-weight:600">📁 <span id="scWs">—</span> ▾</button>
    <div id="scMore" class="sc-more"><label>Source des prix<select id="scSrc" title="Source des prix du graphique actif"></select></label><label>Fuseau horaire<select id="scTz" title="Fuseau horaire des heures affichées"></select></label></div>
  </div>
  <div class="sc-tabs" id="scTabs"></div>
  <div class="sc-body">
    <div class="sc-left" id="scLeft"></div>
    <div class="sc-grid" id="scGrid"></div>
    <div class="sc-watch" id="scWatch"></div>
    <div id="scWatchTab" title="Afficher la liste des marchés" style="display:none;width:18px;flex:none;background:var(--sc-panel);border-left:1px solid var(--sc-line);cursor:pointer;writing-mode:vertical-rl;text-align:center;font-size:11px;color:var(--sc-mute);padding-top:10px">☰ Liste des marchés</div>
  </div>
  <div class="sc-page" id="scPage"></div>
  <a class="sc-credit" href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" title="Les graphiques utilisent la bibliothèque libre Lightweight Charts de TradingView (licence Apache 2.0)">Graphiques : TradingView Lightweight Charts™</a>
  <div class="sc-obj" id="scObj"></div>
  <div class="sc-fav" id="scFav"><div class="hd" title="Outils favoris (survole pour les voir, fais glisser pour déplacer)">★</div><div class="tl"></div></div>
  <div id="scReplay" style="display:none;position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:30;background:var(--sc-panel);border:1px solid var(--sc-line);border-radius:8px;padding:5px 8px;gap:4px;align-items:center;box-shadow:0 6px 20px rgba(0,0,0,.45);font-size:13px">
    <span style="color:#ff9800;font-weight:600;padding:0 6px">⏪ Replay</span>
    <button class="sc-b" data-r="pick" title="Choisir un autre point de départ">⏮</button>
    <button class="sc-b" data-r="play" title="Lecture / pause (espace)">▶</button>
    <button class="sc-b" data-r="step" title="Bougie suivante (→)">⏭</button>
    <select id="scRpSpeed" title="Vitesse"><option value="0.5">×0,5</option><option value="1" selected>×1</option><option value="2">×2</option><option value="5">×5</option><option value="10">×10</option></select>
    <label style="display:flex;gap:4px;align-items:center;padding:0 6px;white-space:nowrap"><input type="checkbox" id="scRpSync" checked> Tous les graphiques</label>
    <span id="scRpTime" style="color:var(--sc-mute);font-variant-numeric:tabular-nums;padding:0 6px"></span>
    <input type="datetime-local" id="scRpDate" title="Date et heure de départ (dans le fuseau affiché)" style="background:var(--sc-bg);color:var(--sc-txt);border:1px solid var(--sc-line);border-radius:4px;padding:3px 4px;font-size:12px;color-scheme:dark light">
    <button class="sc-b" data-r="go" title="Partir de cette date et heure">Aller</button>
    <button class="sc-b" data-r="now" title="Avancer jusqu'au présent et quitter le replay" style="color:#ff9800">⏩ Présent</button>
    <button class="sc-b" data-r="exit" title="Quitter le replay">✕</button>
  </div>
  <div class="sc-pop" id="scPop"></div>
  <div class="sc-dlg" id="scDlg"><div id="scDlgIn"></div></div>`;
  const $ = s => root.querySelector(s);
  const askEl = document.createElement('div'); askEl.className = 'sc-dlg'; askEl.style.zIndex = 95; root.appendChild(askEl);
  function ask(msg, def = '', o = {}) {
    return new Promise(res => {
      askEl.innerHTML = `<div style="width:min(480px,92vw)"><div class="dh">${esc(o.title || 'Gold_finger')}</div><div class="body"><div style="white-space:pre-wrap;color:var(--sc-txt)">${esc(msg)}</div>${o.confirm ? '' : `<input type="text" id="scAskI" style="width:100%;padding:8px 10px;font-size:14px" value="${esc(def)}">`}</div><div class="foot"><button class="btn" data-r="0">Annuler</button><button class="btn p" data-r="1">${esc(o.ok || 'OK')}</button></div></div>`;
      askEl.style.display = 'flex';
      const inp = askEl.querySelector('#scAskI'), okB = askEl.querySelector('[data-r="1"]');
      setTimeout(() => { if (inp) { inp.focus(); inp.select(); } else okB.focus(); }, 0);
      const done = v => { askEl.style.display = 'none'; askEl.onclick = askEl.onkeydown = null; res(v); };
      askEl.onclick = e => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1' ? (inp ? inp.value : true) : (inp ? null : false)); else if (e.target === askEl) done(inp ? null : false); };
      askEl.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); done(inp ? inp.value : true); } else if (e.key === 'Escape') done(inp ? null : false); };
    });
  }
  const askOk = (msg, ok) => ask(msg, '', { confirm: true, ok });
  const grid = $('#scGrid'), objBar = $('#scObj'), pop = $('#scPop'), dlg = $('#scDlg'), dlgIn = $('#scDlgIn');

  // ------------------------------------------------------------------ graphiques
  const panes = [];
  let tool = 'cross', sel = null, creating = null, drag = null, hoverId = null;
  const P0 = () => panes[WS.active] || panes[0];
  const dec = P => P.digits != null ? P.digits : P.cfg.inst.kind === 'site' ? ((MK(P.cfg.inst.id) || {}).dec ?? 2) : P.autoDec ?? 2;
  const fmtP = (P, v) => v == null || isNaN(v) ? '—' : (+v).toFixed(dec(P));
  // fuseau horaire choisi (par défaut celui de l'ordinateur) : toutes les heures affichées le suivent
  const TZ_LIST = [['', 'Auto (cet ordinateur)'], ['Europe/Paris', 'Paris'], ['Africa/Casablanca', 'Casablanca'], ['Europe/London', 'Londres'], ['America/New_York', 'New York'], ['America/Chicago', 'Chicago'], ['America/Los_Angeles', 'Los Angeles'], ['Asia/Dubai', 'Dubaï'], ['Asia/Tokyo', 'Tokyo'], ['Asia/Hong_Kong', 'Hong Kong'], ['Australia/Sydney', 'Sydney'], ['UTC', 'UTC']];
  const tzName = () => prefs.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const TZF = {};
  function tzParts(t) {
    const tz = tzName(), f = TZF[tz] || (TZF[tz] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
    const p = {}; f.formatToParts(new Date(t * 1000)).forEach(x => p[x.type] = x.value); return { y: +p.year, m: +p.month - 1, d: +p.day, H: +p.hour % 24, M: +p.minute };
  }
  function fmtT(P, t) {
    const daily = TF_SEC[P.cfg.tf] >= 86400, d = new Date(t * 1000), z = daily ? { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() } : tzParts(t);
    return `${z.d} ${MOIS[z.m]} ${String(z.y).slice(2)}` + (daily ? '' : ` ${pad(z.H)}:${pad(z.M)}`) + (TF_SEC[P.cfg.tf] < 60 ? ':' + pad(new Date(t * 1000).getUTCSeconds()) : '');
  }
  const dur = s => { s = Math.abs(s); return s >= 86400 ? `${(s / 86400).toFixed(1)} j` : `${Math.floor(s / 3600)} h ${pad(Math.round(s % 3600 / 60))}`; };

  function makePane(i) {
    const el = document.createElement('div'); el.className = 'sc-pane'; el.style.gridArea = 'abcdefgh'[i];
    el.innerHTML = `<div class="sc-wrap"><div class="sc-chart"></div><canvas class="sc-cv"></canvas></div>
      <div class="sc-leg"><div class="l1"></div><div class="l2"></div></div><div class="sc-subs"></div>
      <div class="sc-side"></div><div class="sc-sidegrip" title="Glisser pour changer la largeur de la colonne d'indicateurs"></div>
      <div class="sc-pbtn"><span data-p="side" title="Fenêtres d'indicateurs : en dessous / à droite / à gauche">◫</span><span data-p="max" title="Agrandir / réduire">⤢</span><span data-p="fit" title="Recentrer">⟲</span></div>
      <div class="sc-plus" title="Créer une alerte à ce prix (un clic)">＋⏰</div>`;
    const P = { i, el, wrap: el.querySelector('.sc-wrap'), chartEl: el.querySelector('.sc-chart'), cv: el.querySelector('.sc-cv'),
      leg1: el.querySelector('.l1'), leg2: el.querySelector('.l2'), subs: el.querySelector('.sc-subs'),
      candles: [], times: [], S: { main: null, ind: [] }, visible: false, loadId: 0, shapes: new Map(), fills: [], res: [] };
    P.ctx = P.cv.getContext('2d');
    P.sideEl = el.querySelector('.sc-side'); P.grip = el.querySelector('.sc-sidegrip'); P.legEl = el.querySelector('.sc-leg');
    Object.defineProperty(P, 'cfg', { get: () => WS.panes[P.i] });
    P.chart = LW.createChart(P.chartEl, Object.assign({
      autoSize: false, width: 10, height: 10,
      crosshair: { mode: LW.CrosshairMode.Normal },
      kineticScroll: { mouse: true, touch: true },
      handleScale: { axisPressedMouseMove: { time: true, price: true }, mouseWheel: true, pinch: true },
      timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 10, barSpacing: 8,
        tickMarkFormatter: (t, type) => { const d = new Date(t * 1000), daily = TF_SEC[P.cfg.tf] >= 86400; const g = daily ? { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() } : tzParts(t); return type === 0 ? String(g.y) : type === 1 ? MOIS[g.m] : type === 2 ? String(g.d) : `${pad(g.H)}:${pad(g.M)}`; } },
      localization: { locale: 'fr-FR', timeFormatter: t => fmtT(P, t) },
    }, chartOptions(P)));
    P.chart.subscribeCrosshairMove(p => onCross(P, p));
    P.chart.timeScale().subscribeVisibleTimeRangeChange(r => onRange(P, r));
    P.chart.timeScale().subscribeVisibleLogicalRangeChange(r => { if (r && P.chart2 && !P.rlock) { P.rlock = true; try { P.chart2.timeScale().setVisibleLogicalRange(r); } catch (e) { } P.rlock = false; } });   // colonne d'indicateurs : même zoom / défilement
    P.chart.timeScale().subscribeVisibleLogicalRangeChange(r => { if (r && r.from < 40 && P.more && !P.loadingMore && P.candles.length) loadMore(P); });
    new ResizeObserver(() => resize(P)).observe(P.wrap);
    P.wrap.addEventListener('pointerdown', e => onDown(P, e), true);
    ['mousedown', 'touchstart'].forEach(ev => P.wrap.addEventListener(ev, e => { if (P.owning) { e.stopPropagation(); if (ev === 'touchstart') e.preventDefault(); } }, { capture: true, passive: false }));
    P.wrap.addEventListener('pointermove', e => onHover(P, e));
    const here = where => { P.mouseOn = where; panes.forEach(Q => { horz(Q.chart, Q === P && where === 'main'); if (Q.chart2) horz(Q.chart2, Q === P && where === 'side'); }); };
    P.wrap.addEventListener('pointerenter', () => here('main')); P.sideEl.addEventListener('pointerenter', () => here('side'));
    P.wrap.addEventListener('pointerleave', () => { if (P.mouseOn === 'main') P.mouseOn = null; }); P.sideEl.addEventListener('pointerleave', () => { if (P.mouseOn === 'side') P.mouseOn = null; });
    P.wrap.addEventListener('wheel', e => priceWheel(P.chart, P.wrap, e), { capture: true, passive: false });   // molette sur l'échelle des prix = zoom vertical
    P.sideEl.addEventListener('wheel', e => { if (P.chart2) priceWheel(P.chart2, P.sideEl, e); }, { capture: true, passive: false });
    P.wrap.addEventListener('dblclick', e => onDbl(P, e), true);
    el.addEventListener('pointerdown', () => setActive(P.i), true);
    el.querySelector('[data-p="max"]').onclick = () => { const on = !el.classList.contains('maxed'); panes.forEach(x => x.el.classList.remove('maxed')); el.classList.toggle('maxed', on); grid.classList.toggle('max', on); };
    el.querySelector('[data-p="side"]').onclick = () => {
      const nx = { bas: 'droite', droite: 'gauche', gauche: 'bas' }[P.cfg.indPos || 'bas'];
      P.cfg.indPos = nx; saveWs(); rebuild(P);
      toast(nx === 'bas' ? "Fenêtres d'indicateurs en dessous du graphique" : `Fenêtres d'indicateurs ${nx === 'droite' ? 'à droite' : 'à gauche'} (curseur, zoom et défilement liés)`);
      if (nx !== 'bas' && !P.cfg.inds.some(i => { const d = getDef(i); return d && !d.o; })) toast('Ajoute un indicateur en fenêtre séparée (RSI, MACD…) pour voir la colonne');
    };
    P.grip.addEventListener('pointerdown', e => {   // largeur de la colonne
      e.preventDefault(); e.stopPropagation(); P.grip.setPointerCapture(e.pointerId); P.grip.classList.add('drag');
      const mv = ev => { const r = el.getBoundingClientRect(); let f = (P.cfg.indPos === 'gauche' ? ev.clientX - r.left : r.right - ev.clientX) / r.width; P.cfg.sideW = Math.max(0.15, Math.min(0.65, f)); placeSide(P); };
      const up = () => { P.grip.removeEventListener('pointermove', mv); P.grip.removeEventListener('pointerup', up); P.grip.classList.remove('drag'); saveWs(); };
      P.grip.addEventListener('pointermove', mv); P.grip.addEventListener('pointerup', up);
    });
    new ResizeObserver(() => { if (P.chart2) { side2Size(P); placeSubLegends(P); } }).observe(P.sideEl);
    ['pointerdown', 'pointermove', 'wheel', 'touchstart', 'touchmove'].forEach(ev => P.sideEl.addEventListener(ev, e => { if (ev !== 'pointermove' || e.buttons) P.side2User = Date.now(); }, { passive: true, capture: true }));
    el.querySelector('[data-p="fit"]').onclick = () => { P.chart.timeScale().resetTimeScale(); P.chart.priceScale('right', 0).applyOptions({ autoScale: true }); };
    P.plus = el.querySelector('.sc-plus');
    P.plus.addEventListener('pointerdown', e => e.stopPropagation());
    P.plus.addEventListener('click', e => { e.stopPropagation(); if (P.plusPrice != null) quickAlert(P.cfg.inst, P.plusPrice); });
    el.addEventListener('pointerleave', e => { if (!P.plus.contains(e.relatedTarget)) P.plus.style.display = 'none'; });
    P.wrap.addEventListener('contextmenu', e => onContext(P, e), true);
    P.leg2.addEventListener('click', e => indAction(P, e));
    P.subs.addEventListener('click', e => indAction(P, e));
    return P;
  }

  // ------------------------------------------------------------------ colonne d'indicateurs (à droite / à gauche du graphique)
  const sideWanted = P => (P.cfg.indPos === 'droite' || P.cfg.indPos === 'gauche') && P.cfg.inds.some(i => { const d = getDef(i); return d && !d.o; });
  function placeSide(P) {
    const on = !!P.chart2, w = Math.round((P.cfg.sideW || 0.35) * 1000) / 10, left = P.cfg.indPos === 'gauche';
    P.wrap.style.left = on && left ? w + '%' : ''; P.wrap.style.right = on && !left ? w + '%' : '';
    P.sideEl.style.display = P.grip.style.display = on ? 'block' : 'none';
    P.sideEl.classList.toggle('l', left);
    if (on) { P.sideEl.style.left = left ? '0' : (100 - w) + '%'; P.sideEl.style.right = left ? (100 - w) + '%' : '0'; P.grip.style.left = (left ? w : 100 - w) + '%'; }
    P.legEl.style.left = on && left ? `calc(${w}% + 8px)` : ''; P.legEl.style.maxWidth = on ? `calc(${100 - w}% - 100px)` : '';   // la ligne des prix reste sur son graphique
    placeSubLegends(P);
  }
  function applySide(P) {   // crée ou retire la colonne selon le réglage du graphique
    if (!sideWanted(P)) { if (P.chart2) { try { P.chart2.remove(); } catch (e) { } P.chart2 = null; P.anchor2 = null; } placeSide(P); return false; }
    if (!P.chart2) {
      P.side2Ready = false;
      P.chart2 = LW.createChart(P.sideEl, Object.assign({
        autoSize: false, width: 10, height: 10, crosshair: { mode: LW.CrosshairMode.Normal },
        handleScale: { axisPressedMouseMove: { time: true, price: true }, mouseWheel: true, pinch: true },
        timeScale: { timeVisible: TF_SEC[P.cfg.tf] < 86400, secondsVisible: false, rightOffset: 10, barSpacing: 8, tickMarkFormatter: P.chart.timeScale().options().tickMarkFormatter },
        localization: { locale: 'fr-FR', timeFormatter: t => fmtT(P, t) },
      }, chartOptions(P)));
      P.chart2.applyOptions({ timeScale: { timeVisible: TF_SEC[P.cfg.tf] < 86400, secondsVisible: TF_SEC[P.cfg.tf] < 60, rightOffset: P.chart.timeScale().options().rightOffset, barSpacing: P.chart.timeScale().options().barSpacing, tickMarkFormatter: P.chart.timeScale().options().tickMarkFormatter } });   // heures comme le graphique des prix
      P.chart2.timeScale().subscribeVisibleLogicalRangeChange(r => { if (r && !P.rlock && P.side2Ready && Date.now() - (P.side2User || 0) < 1500) { /* seulement quand tu fais défiler / zoomes la colonne */ P.rlock = true; try { P.chart.timeScale().setVisibleLogicalRange(r); } catch (e) { } P.rlock = false; } });
      P.chart2.subscribeCrosshairMove(q => {   // curseur de la colonne -> graphique des prix (seulement si la souris est sur la colonne)
        if (P.xlock || P.mouseOn !== 'side') return; P.xlock = true;
        try { if (q && q.time != null) { const j = barAt(P, q.time); if (j >= 0) { horz(P.chart, false); P.chart.setCrosshairPosition(P.candles[j].close, P.times[j], P.S.main); legend(P, j); } } else { P.chart.clearCrosshairPosition(); legend(P); } } catch (e) { }
        P.xlock = false;
      });
      P.anchor2 = P.chart2.addSeries(LW.LineSeries, { visible: false, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, 0);   // mêmes bougies que le graphique (mêmes positions)
    }
    placeSide(P);
    side2Size(P);
    return true;
  }
  function side2Size(P) {   // taille réelle de la colonne, puis même zoom / position que le graphique des prix
    if (!P.chart2 || !P.sideEl.clientWidth || !P.sideEl.clientHeight) return;
    P.chart2.resize(P.sideEl.clientWidth, P.sideEl.clientHeight);
    const r = P.chart.timeScale().getVisibleLogicalRange();
    P.rlock = true; try { if (r) P.chart2.timeScale().setVisibleLogicalRange(r); } catch (e) { } P.rlock = false;
    P.side2Ready = true;
  }
  function anchorSync(P) { if (P.anchor2 && P.anchor2._n !== P.times.length) { P.anchor2.setData(P.times.map(t => ({ time: t }))); P.anchor2._n = P.times.length; } }
  function side2Cross(P, t) {   // curseur du graphique des prix -> colonne
    if (!P.chart2 || P.xlock) return; P.xlock = true;
    try {
      const rec = P.S.ind.find(x => x && x.chart === P.chart2 && x.series[0]);
      if (t != null && rec) { horz(P.chart2, false); const j = barAt(P, t), k = P.S.ind.indexOf(rec), pl = P.res[k] && P.res[k].plots[0], v = pl ? pl.d[j - (pl.shift || 0)] : null; P.chart2.setCrosshairPosition(v != null && !isNaN(v) ? v : 0, P.times[j], rec.series[0]); }
      else P.chart2.clearCrosshairPosition();
    } catch (e) { }
    P.xlock = false;
  }
  // molette sur l'échelle des prix (à droite) : zoom vertical autour du prix sous la souris, comme TradingView
  function priceWheel(ch, host, e) {
    const r = host.getBoundingClientRect(); let w; try { w = ch.priceScale('right', 0).width(); } catch (er) { return; }
    if (!w || e.clientX - r.left < r.width - w) return;   // la souris n'est pas sur l'échelle des prix : zoom normal (horizontal)
    let ps; try { ps = ch.panes(); } catch (er) { return; }
    let y = e.clientY - r.top, k = 0;
    for (; k < ps.length; k++) { const h = ps[k].getHeight(); if (y <= h) break; y -= h + 1; }
    if (k >= ps.length) return;   // sur l'axe du temps
    const sc = ch.priceScale('right', k), vr = sc.getVisibleRange(); if (!vr || !(vr.to > vr.from)) return;
    e.preventDefault(); e.stopPropagation();
    const f = Math.exp(Math.max(-300, Math.min(300, e.deltaY * (e.deltaMode === 1 ? 33 : 1))) * 0.0015), h = ps[k].getHeight() || 1;
    const at = vr.to - (Math.max(0, Math.min(h, y)) / h) * (vr.to - vr.from);
    sc.setVisibleRange({ from: at - (at - vr.from) * f, to: at + (vr.to - at) * f });
  }
  function resize(P) {
    const w = P.wrap.clientWidth, h = P.wrap.clientHeight, r = devicePixelRatio || 1; if (!w || !h) return;
    if (P._sz === `${w}x${h}x${r}`) return;   // sinon le calque des dessins est vidé à chaque appel (il était effacé avant l'affichage)
    P._sz = `${w}x${h}x${r}`;
    P.chart.resize(w, h);
    P.cv.width = Math.round(w * r); P.cv.height = Math.round(h * r); P.cv.style.width = w + 'px'; P.cv.style.height = h + 'px'; P.ctx.setTransform(r, 0, 0, r, 0, 0);
  }

  // séries : prix + indicateurs (recréées quand la config change)
  function dataOf(P) {
    if (P.D && P.D.n === P.candles.length && P.D.last === (P.candles[P.candles.length - 1] || {}).close) return P.D;
    const cs = P.candles, o = cs.map(k => k.open), h = cs.map(k => k.high), l = cs.map(k => k.low), c = cs.map(k => k.close), v = cs.map(k => k.volume || 0), t = cs.map(k => k.time);
    return (P.D = { n: cs.length, last: c[c.length - 1], o, h, l, c, v, t, sp: cs.map(k => k.spread ?? null), point: P.point, inst: P.cfg.inst, tfSec: TF_SEC[P.cfg.tf], ext: P.ext || (P.ext = {}), hl2: h.map((x, i) => (x + l[i]) / 2), hlc3: h.map((x, i) => (x + l[i] + c[i]) / 3), ohlc4: o.map((x, i) => (x + h[i] + l[i] + c[i]) / 4) });
  }
  // données externes demandées par un indicateur (ex. volume des futures CME) : chargées une fois par minute
  function ensureExt(P, def, prm) {
    if (!def.needs) return;
    const n = def.needs(P.cfg, prm, TF_SEC[P.cfg.tf]); if (!n) return;
    P.ext = P.ext || {}; const e = P.ext[n.key];
    if (e && (e.loading || Date.now() - e.at < 60000)) return;
    P.ext[n.key] = Object.assign(e || {}, { loading: true });
    fetchCandles({ inst: n.inst, src: 'web' }, n.tf, n.limit || 3000)
      .then(r => { P.ext[n.key] = { at: Date.now(), candles: r.candles || [] }; P.D = null; setAll(P); })
      .catch(err => { P.ext[n.key] = { at: Date.now(), err: err.message, candles: [] }; P.D = null; setAll(P); });
  }
  function getDef(inst) {
    if (inst.script) {
      const s = SCRIPTS[inst.script]; if (!s) return null;
      let meta = s.meta; if (!meta) { try { const r = GFSInd.runScript(s.code, { o: [], h: [], l: [], c: [], v: [], t: [], hl2: [], hlc3: [], ohlc4: [] }, {}); meta = s.meta = { name: r.meta.name, overlay: !!r.meta.overlay, inputs: r.inputs }; } catch (e) { meta = { name: s.name, overlay: false, inputs: [] }; } }
      return { id: 'script', name: s.name || meta.name, o: !!meta.overlay, inputs: meta.inputs || [], cat: 'Mes scripts', calc: (D, P) => GFSInd.runScript(s.code, D, P) };
    }
    if (ROLE !== 'owner' && GUEST_HIDE.includes(inst.id)) return null;
    return IND[inst.id] || null;
  }
  const params = (def, inst) => Object.assign(Object.fromEntries((def.inputs || []).map(x => [x.k, x.d])), inst.inputs || {});
  function shortName(def, inst) {
    const P = params(def, inst), v = (def.inputs || []).filter(x => x.k !== 'src' && typeof x.d === 'number' && !x.opts).slice(0, 3).map(x => P[x.k]).join(' ');
    const n = def.name.replace(/ \(.*\)$/, '').replace(/^Moyenne mobile (simple|exponentielle|pondérée)/, m => ({ 'Moyenne mobile simple': 'SMA', 'Moyenne mobile exponentielle': 'EMA', 'Moyenne mobile pondérée': 'WMA' }[m]));
    return (def.id === 'sma' || def.id === 'ema' || def.id === 'wma' ? def.id.toUpperCase() : n) + (v ? ' ' + v : '');
  }
  function mainSeries(P) {
    const c = P.chart, t = P.cfg.type, cc = candleColors(), th = TH(), pf = { type: 'price', precision: dec(P), minMove: 1 / 10 ** dec(P) };
    if (t === 'line' || t === 'linemk' || t === 'step') return c.addSeries(LW.LineSeries, { color: th.acc, lineWidth: 2, priceFormat: pf, lineType: t === 'step' ? 1 : 0, pointMarkersVisible: t === 'linemk', pointMarkersRadius: 2 }, 0);
    if (t === 'area') return c.addSeries(LW.AreaSeries, { lineColor: th.acc, topColor: rgba(th.acc, 0.35), bottomColor: rgba(th.acc, 0), lineWidth: 2, priceFormat: pf }, 0);
    if (t === 'baseline') return c.addSeries(LW.BaselineSeries, { baseValue: { type: 'price', price: 0 }, topLineColor: cc.up, topFillColor1: rgba(cc.up, 0.28), topFillColor2: rgba(cc.up, 0.05), bottomLineColor: cc.down, bottomFillColor1: rgba(cc.down, 0.05), bottomFillColor2: rgba(cc.down, 0.28), priceFormat: pf }, 0);
    if (t === 'columns') return c.addSeries(LW.HistogramSeries, { color: th.acc, priceFormat: pf }, 0);
    if (t === 'bars') return c.addSeries(LW.BarSeries, { upColor: cc.borderUp === cc.up ? cc.up : cc.borderUp, downColor: cc.borderDown === cc.down ? cc.down : cc.borderDown, priceFormat: pf }, 0);
    const hollow = t === 'hollow' || cc.hollow;
    return c.addSeries(LW.CandlestickSeries, { upColor: hollow ? 'rgba(0,0,0,0)' : cc.up, downColor: cc.down, borderUpColor: hollow ? (cc.borderUp === 'rgba(0,0,0,0)' ? cc.up : cc.borderUp) : cc.borderUp, borderDownColor: cc.borderDown, wickUpColor: cc.wickUp, wickDownColor: cc.wickDown, borderVisible: true, priceFormat: pf }, 0);
  }
  function mainData(P) {
    const cs = P.candles, t = P.cfg.type;
    if (['line', 'linemk', 'step', 'area', 'baseline', 'columns'].includes(t)) return cs.map((k, i) => t === 'columns' ? { time: k.time, value: k.close, color: k.close >= (cs[i - 1] || k).close ? rgba(candleColors().up, 0.8) : rgba(candleColors().down, 0.8) } : { time: k.time, value: k.close });
    if (t === 'ha') { const o = []; cs.forEach((k, i) => { const c = (k.open + k.high + k.low + k.close) / 4, op = i ? (o[i - 1].open + o[i - 1].close) / 2 : (k.open + k.close) / 2; o.push({ time: k.time, open: op, high: Math.max(k.high, op, c), low: Math.min(k.low, op, c), close: c }); if (P.barColors && P.barColors[i]) Object.assign(o[i], { color: P.barColors[i], borderColor: P.barColors[i], wickColor: P.barColors[i] }); }); return o; }
    const bc = P.barColors;
    return cs.map((k, i) => { const o = { time: k.time, open: k.open, high: k.high, low: k.low, close: k.close }; if (bc && bc[i]) { o.color = bc[i]; o.borderColor = bc[i]; o.wickColor = bc[i]; } return o; });
  }
  function plotPoints(P, pl) {
    const t = P.times, n = t.length, s = TF_SEC[P.cfg.tf], sh = pl.shift || 0, out = [];
    for (let i = 0; i < pl.d.length; i++) {
      const j = i + sh; if (j < 0) continue;
      const time = j < n ? t[j] : t[n - 1] + (j - n + 1) * s, v = pl.d[i];
      if (v == null || isNaN(v)) { if (!pl.sparse) out.push({ time }); continue; }
      const pt = { time, value: v }; if (pl.colors && pl.colors[i]) pt.color = pl.colors[i]; out.push(pt);
    }
    return out;
  }
  function rebuild(P) {
    const c = P.chart;
    // garder la vue de l'utilisateur : zoom / position, et la hauteur de chaque fenêtre d'indicateur
    let vr = null; try { vr = c.timeScale().getVisibleLogicalRange(); } catch (e) { }
    try { const ps = c.panes(); (P.S.ind || []).forEach(rec => { if (rec && rec.pane > 0 && ps[rec.pane]) { const inst = P.cfg.inds.find(x => x.uid === rec.uid); if (inst && ps[0].getHeight() > 0) inst.pr = +(ps[rec.pane].getHeight() / ps[0].getHeight()).toFixed(3); } }); } catch (e) { }
    const n0 = P.candles.length;
    try { if (P.chart2) P.chart2.panes().forEach((p, j) => { const rec = P.S.ind.find(x => x && x.chart === P.chart2 && x.pane === j), inst = rec && P.cfg.inds.find(x => x.uid === rec.uid); if (inst) inst.ps = Math.round(p.getHeight()); }); } catch (e) { }
    [P.S.main, ...P.S.ind.flatMap(x => x.series.concat(x.segS || []))].forEach(s => { try { s && c.removeSeries(s); } catch (e) { } });
    if (P.chart2) { try { P.chart2.remove(); } catch (e) { } P.chart2 = null; P.anchor2 = null; }
    try { for (let k = c.panes().length - 1; k > 0; k--) c.removePane(k); } catch (e) { }
    P.S = { main: mainSeries(P), ind: [] };
    P.needSeries = true;
    if (P.candles.length) setAll(P);
    if (vr && n0 && P.candles.length === n0) try { c.timeScale().setVisibleLogicalRange(vr); } catch (e) { }
    if (P.chart2) try { P.chart2.timeScale().setVisibleLogicalRange(c.timeScale().getVisibleLogicalRange()); } catch (e) { }   // même données : on remet exactement la vue
  }
  function setAll(P) {
    if (!P.S.main) return;
    P.S.main.setData(mainData(P));
    if (P.cfg.type === 'baseline' && P.candles.length) P.S.main.applyOptions({ baseValue: { type: 'price', price: P.candles.reduce((s, k) => s + k.close, 0) / P.candles.length } });
    const D = dataOf(P), th = TH();
    let paneN = 1, paneS = 0;
    if (P.needSeries) { P.S.ind.forEach(x => x.series.concat(x.segS || []).forEach(s => { try { (x.chart || P.chart).removeSeries(s); } catch (e) { } })); P.S.ind = []; }
    const side = P.needSeries ? applySide(P) : !!P.chart2;
    if (side) anchorSync(P);
    P.fills = []; P.res = []; P.objs = []; P._rs = 0; const hadBC = !!P.barColors; P.barColors = null;
    P.cfg.inds.forEach((inst, k) => {
      const def = getDef(inst); if (!def) return;
      ensureExt(P, def, params(def, inst));
      let r; try { r = def.calc(D, params(def, inst)) || { plots: [] }; inst.err = null; } catch (e) { r = { plots: [] }; inst.err = e.message; }
      if (inst.script) r = { plots: r.plots, levels: r.levels, fill: r.fill };
      P.res[k] = r;
      let rec = P.S.ind[k];
      if (P.needSeries || !rec || rec.series.length !== (r.plots || []).length) {
        if (rec) rec.series.concat(rec.segS || []).forEach(s => { try { (rec.chart || P.chart).removeSeries(s); } catch (e) { } });
        const ch = !def.o && side ? P.chart2 : P.chart, pIdx = def.o ? 0 : side ? paneS++ : paneN++;
        rec = P.S.ind[k] = { pane: pIdx, series: [], uid: inst.uid, chart: ch };
        (r.plots || []).forEach((pl, j) => {
          const color = (inst.colors && inst.colors[j]) || pl.c || IND_COL, common = { priceLineVisible: false, lastValueVisible: !def.o || !pl.scale, visible: !inst.hidden, title: '' };
          if (pl.scale === 'vol') Object.assign(common, { priceScaleId: 'vol', lastValueVisible: false, priceFormat: { type: 'volume' } });
          let s;
          if (pl.t === 'hist') s = ch.addSeries(LW.HistogramSeries, Object.assign(common, { color: pl.c ? color : rgba(IND_COL, 0.6), base: 0 }), pIdx);
          else if (pl.t === 'area') s = ch.addSeries(LW.AreaSeries, Object.assign(common, { lineColor: color, topColor: rgba(color, 0.3), bottomColor: rgba(color, 0), lineWidth: pl.w || 1 }), pIdx);
          else s = ch.addSeries(LW.LineSeries, Object.assign(common, { color, lineWidth: pl.w || 1, lineType: pl.t === 'step' ? 1 : 0, lineVisible: !['dots', 'markUp', 'markDn'].includes(pl.t), pointMarkersVisible: ['dots', 'markUp', 'markDn'].includes(pl.t), pointMarkersRadius: pl.r || (pl.t === 'dots' ? 1.5 : 3), crosshairMarkerVisible: false }), pIdx);
          if (pl.scale === 'vol') try { s.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 }, visible: false }); } catch (e) { }
          if (j === 0 && r.range) s.applyOptions({ autoscaleInfoProvider: () => ({ priceRange: { minValue: r.range[0], maxValue: r.range[1] } }) });
          if (j === 0) (r.levels || []).forEach(v => s.createPriceLine({ price: v, color: IND_LVL, lineStyle: 2, lineWidth: 1, axisLabelVisible: false }));
          rec.series.push(s);
        });
      }
      (r.plots || []).forEach((pl, j) => rec.series[j] && rec.series[j].setData(plotPoints(P, pl)));
      extras(P, inst, def, r, rec);
    });
    if (hadBC || P.barColors) P.S.main.setData(mainData(P));
    applyRightSpace(P);
    if (P.needSeries) {
      P.needSeries = false;
      try {   // hauteur gardée par indicateur (réglée par l'utilisateur), sinon 20 % du graphique
        const ps = P.chart.panes(), H = P.wrap.clientHeight || 400, sub = Math.max(70, Math.min(150, H * 0.2)), def = sub / Math.max(100, H - (ps.length - 1) * sub);
        ps[0].setStretchFactor(1);   // hauteurs en proportions : la fenêtre garde sa taille relative, même si l'écran change
        ps.slice(1).forEach((p, j) => { const rec = P.S.ind.find(x => x && x.chart === P.chart && x.pane === j + 1), inst = rec && P.cfg.inds.find(x => x.uid === rec.uid); p.setStretchFactor(inst && inst.pr > 0.05 ? Math.min(inst.pr, 4) : def); });
      } catch (e) { }
      try {   // colonne : hauteurs gardées entre les fenêtres
        if (P.chart2) P.chart2.panes().forEach((p, j) => { const rec = P.S.ind.find(x => x && x.chart === P.chart2 && x.pane === j), inst = rec && P.cfg.inds.find(x => x.uid === rec.uid); p.setStretchFactor(inst && inst.ps > 30 ? inst.ps : 100); });
      } catch (e) { }
      if (P.chart2) try { P.chart2.timeScale().setVisibleLogicalRange(P.chart.timeScale().getVisibleLogicalRange()); } catch (e) { }
    }
    legend(P);
  }

  async function load(P) {
    const id = ++P.loadId, c = P.cfg;
    P.err = null; P.srcLabel = '…'; legend(P); clearInterval(P.timer);
    try {
      const mt = srcFor(c).mt5, limit = mt ? (c.tf === '1m' ? 5000 : 3000) : 3000;
      const r = await fetchCandles(c, c.tf, limit);
      if (id !== P.loadId) return;
      P.candles = r.candles || []; P.times = P.candles.map(k => k.time); P.srcLabel = r.label; P.D = null;
      if (c.inst.kind !== 'site' && P.candles.length) { const v = P.candles[P.candles.length - 1].close; P.autoDec = v >= 1000 ? 2 : v >= 10 ? 3 : v >= 1 ? 4 : 6; }
      P.digits = r.digits ?? null; P.point = r.point || null; P.key = paneKey(P); P.more = true; P.mt5Live = mt;
      rebuild(P);
      P.chart.timeScale().applyOptions({ timeVisible: TF_SEC[c.tf] < 86400, secondsVisible: TF_SEC[c.tf] < 60 });
      P.chart.timeScale().scrollToRealTime();
      P.timer = setInterval(() => live(P), r.live ? (TF_SEC[c.tf] < 60 ? 1000 : 2000) : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 2000 : 5000);
    } catch (e) {
      if (id !== P.loadId) return;
      P.err = e.message || String(e); P.candles = []; P.times = []; P.D = null;
      try { P.S.main && P.S.main.setData([]); P.S.ind.forEach(x => x.series.forEach(s => s.setData([]))); } catch (er) { }
      legend(P);
    }
  }
  async function loadMore(P) {
    if (P.rp) return;
    P.loadingMore = true; const id = P.loadId, c = P.cfg, first = P.candles[0].time;
    try {
      const r = await fetchCandles(c, c.tf, srcFor(c).mt5 ? 3000 : 2000, { start: P.candles.length, end: first });
      if (id !== P.loadId) return;
      const add = (r.candles || []).filter(k => k.time < first);
      if (!add.length) { P.more = false; return; }
      const ts = P.chart.timeScale(), vr = ts.getVisibleLogicalRange();
      P.candles = add.concat(P.candles); P.times = P.candles.map(k => k.time); P.D = null;
      setAll(P);
      if (vr) ts.setVisibleLogicalRange({ from: vr.from + add.length, to: vr.to + add.length });
      P.srcLabel = r.label;
    } catch (e) { P.more = false; }
    finally { if (id === P.loadId) P.loadingMore = false; }
  }
  async function live(P) {
    if (P.rp || window.GF_LIGHT) return;
    if (!P.visible || document.hidden || !P.candles.length || !root.classList.contains('on')) return;
    const id = P.loadId;
    try {
      const r = await fetchCandles(P.cfg, P.cfg.tf, 3);
      if (id !== P.loadId || !r.candles.length) return;
      const cs = P.candles, lastT = cs[cs.length - 1].time;
      const fresh = P.tickAt && Date.now() - P.tickAt < 3000;
      for (let k of r.candles) {
        if (k.time < lastT) continue;
        const L = cs[cs.length - 1];
        if (k.time === L.time) { if (fresh) k = Object.assign({}, k, { close: L.close, high: Math.max(k.high, L.high), low: Math.min(k.low, L.low) }); cs[cs.length - 1] = k; }
        else if (!(fresh && k.time < L.time)) { cs.push(k); P.times.push(k.time); }
      }
      P.D = null;
      mainData(P).filter(x => x.time >= lastT).forEach(x => P.S.main.update(x));
      setAllInd(P);
      if (!P.hover) legend(P);
    } catch (e) { }
  }
  // ------------------------------------------------------------------ flux continu des ticks MT5 : chaque tick dès qu'il arrive (comme TradingView)
  const FLUX = { es: {}, pend: new Set(), raf: 0, alertAt: 0 };
  const tickKey = P => { const i = P.cfg.inst; return i.kind === 'mt5' ? 's:' + i.sym : i.kind === 'site' ? 'm:' + i.id : null; };
  function fluxSync() {   // un flux par terminal MT5, avec les marchés des graphiques affichés
    const by = {}, bin = new Set();
    if (!document.hidden && root.classList.contains('on') && !window.GF_LIGHT) panes.forEach(P => { if (P.visible && !P.rp && P.candles.length) { const b = binSym(P); if (b) bin.add(b); } });
    binSync(bin);
    const tun = new Set();
    if (!document.hidden && root.classList.contains('on') && !window.GF_LIGHT) panes.forEach(P => { if (P.visible && !P.rp && P.candles.length) { const k = tunSym(P); if (k) tun.add(k); } });
    tunSync(tun);
    if (!document.hidden && root.classList.contains('on') && !window.GF_LIGHT) panes.forEach(P => { if (!P.visible || P.rp || !P.candles.length) return; const s = srcFor(P.cfg), k = tickKey(P); if (s.mt5 && k) (by[s.id] = by[s.id] || new Set()).add(k); });
    Object.keys(FLUX.es).forEach(id => { const ks = by[id] ? [...by[id]].sort().join(',') : ''; if (FLUX.es[id].ks !== ks) { FLUX.es[id].close(); delete FLUX.es[id]; } });
    Object.entries(by).forEach(([id, set]) => {
      if (FLUX.es[id]) return;
      const ks = [...set].sort().join(','), es = new EventSource(`${MT5}/flux?t=${id}&k=${encodeURIComponent(ks)}`);
      es.ks = ks; es.onmessage = e => { try { onTicks(id, JSON.parse(e.data)); } catch (er) { } };
      FLUX.es[id] = es;
    });
  }
  function applyTick(P, v) {
    const cs = P.candles, L = cs[cs.length - 1], sec = TF_SEC[P.cfg.tf], px = v.bid;
    if (!(px > 0)) return;
    const b = sec >= 86400 ? L.time : Math.floor(v.time / sec) * sec;
    if (b < L.time) return;
    if (b === L.time) { L.high = Math.max(L.high, px); L.low = Math.min(L.low, px); L.close = px; if (v.vol) L.volume = (L.volume || 0) + v.vol; }
    else { cs.push({ time: b, open: px, high: px, low: px, close: px, volume: v.vol || 0 }); P.times.push(b); }
    P.tickAt = Date.now(); FLUX.pend.add(P);
  }
  function onTicks(id, d) {
    panes.forEach(P => {
      if (!P.visible || P.rp || !P.candles.length) return;
      const v = d[tickKey(P)], s = srcFor(P.cfg); if (!v || !s.mt5 || s.id !== id) return;
      applyTick(P, v);
    });
    fluxKick();
  }
  // mode web (PC éteint) : transactions Binance en direct dans le navigateur (or = PAXG, crypto), sans passer par le serveur
  const BIN_SITE = { gold: 'PAXGUSDT', btc: 'BTCUSDT', eth: 'ETHUSDT' };
  const fxClosed = t => { const d = new Date(t * 1000), ny = new Date(d.toLocaleString('en-US', { timeZone: 'America/New_York' })), wd = ny.getDay(), h = ny.getHours(); return (wd === 5 && h >= 17) || wd === 6 || (wd === 0 && h < 18) || (wd >= 1 && wd <= 4 && h === 17); };
  const binSym = P => {
    const i = P.cfg.inst, s = srcFor(P.cfg); if (s.mt5) return null;
    if (i.kind === 'binance') return String(i.sym).toUpperCase();
    if (i.kind === 'site' && BIN_SITE[i.id] && (P.cfg.src === 'web' || (!RELAY.marches.includes(i.id) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)))) return BIN_SITE[i.id];   // sur le PC, le serveur local donne déjà les prix MT5
    return null;
  };
  const BWS = { ws: null, ks: '', retry: 0 };
  function binSync(want) {
    const ks = [...want].sort().join('/');
    if (BWS.ks === ks && BWS.ws && BWS.ws.readyState <= 1) return;
    if (BWS.ws) { BWS.ws.onclose = null; BWS.ws.close(); BWS.ws = null; }
    BWS.ks = ks; if (!ks || Date.now() < BWS.retry) return;
    const ws = new WebSocket('wss://stream.binance.com:9443/stream?streams=' + [...want].map(x => x.toLowerCase() + (x === 'PAXGUSDT' ? '@bookTicker' : '@aggTrade')).join('/'));
    ws.onmessage = e => {
      try {
        const m = JSON.parse(e.data).data; if (!m || !m.s) return;
        const now = Date.now(), v = m.p != null ? { bid: +m.p, time: Math.floor(m.T / 1000), ms: m.T, vol: +m.q } : { bid: (+m.b + +m.a) / 2, time: Math.floor(now / 1000), ms: now };
        panes.forEach(P => { if (P.visible && !P.rp && P.candles.length && binSym(P) === m.s && !(P.cfg.inst.kind === 'site' && P.cfg.inst.id === 'gold' && fxClosed(v.time))) applyTick(P, v); });
        fluxKick();
      } catch (er) { }
    };
    ws.onclose = () => { if (BWS.ws === ws) { BWS.ws = null; BWS.retry = Date.now() + 5000; } };
    BWS.ws = ws;
  }
  const TUN = { ks: '', busy: false, since: 0, ctl: null };
  const tunSym = P => { const i = P.cfg.inst, s = srcFor(P.cfg); return !s.mt5 && RELAY.tunnel && i.kind === 'site' && RELAY.marches.includes(i.id) && P.cfg.src !== 'web' ? 'm:' + i.id : null; };
  function tunSync(want) {
    const ks = [...want].sort().join(',');
    if (ks === TUN.ks) return;
    TUN.ks = ks; if (TUN.ctl) TUN.ctl.abort();
    if (ks && !TUN.busy) tunLoop();
  }
  async function tunLoop() {
    TUN.busy = true;
    while (TUN.ks && RELAY.tunnel) {
      const ks = TUN.ks, c = new AbortController(), to = setTimeout(() => c.abort(), 15000); TUN.ctl = c;
      try {
        const r = await fetch(`${RELAY.tunnel}/tick?k=${encodeURIComponent(ks)}&since=${TUN.since}&key=${encodeURIComponent(RELAY.tunnelKey || '')}`, { signal: c.signal, cache: 'no-store' }).then(x => x.json());
        const tk = r.ticks || {};
        Object.values(tk).forEach(v => { if (v.ms > TUN.since) TUN.since = v.ms; });
        panes.forEach(P => { const k = tunSym(P); if (k && tk[k] && P.visible && !P.rp && P.candles.length) applyTick(P, tk[k]); });
        fluxKick();
      } catch (e) { if (TUN.ks === ks) await new Promise(res => setTimeout(res, 3000)); }
      clearTimeout(to);
    }
    TUN.busy = false;
  }
  function fluxKick() {
    if (FLUX.pend.size && !FLUX.raf) { FLUX.raf = 1; let done = false; const go = () => { if (!done) { done = true; fluxFrame(); } }; requestAnimationFrame(go); setTimeout(go, 100); }   // image suivante (ou 100 ms si la fenêtre ne se redessine pas)
  }
  function fluxFrame() {   // au plus une mise à jour par image affichée
    FLUX.raf = 0; const now = Date.now();
    FLUX.pend.forEach(P => {
      if (!P.S.main) return;
      const n = P.candles.length; P.D = null;
      mainData(P).slice(-2).forEach(x => { try { P.S.main.update(x); } catch (e) { } });
      if (P.times.length !== n) P.times = P.candles.map(k => k.time);
      if (!P.indAt || now - P.indAt > 1000 || P.lastN !== n) { P.indAt = now; P.lastN = n; setAllInd(P); }
      if (!P.hover && (!P.legAt || now - P.legAt > 200)) { P.legAt = now; legend(P); }
    });
    FLUX.pend.clear();
    if (now - FLUX.alertAt > 300 && typeof ALERTS !== 'undefined' && ALERTS.some(a => a.active)) { FLUX.alertAt = now; checkAlerts(); }
  }
  setInterval(fluxSync, 2000);
  document.addEventListener('visibilitychange', fluxSync);

  function setAllInd(P) { // indicateurs seuls (le prix vient d'être mis à jour)
    // avant : les objets (zones, étiquettes) s'ajoutaient en double à chaque recalcul et une erreur arrêtait la fin -> lenteur croissante
    const D = dataOf(P), hadBC = !!P.barColors; P.fills = []; P.objs = []; P._rs = 0; P.barColors = null;
    if (P.chart2) anchorSync(P);
    P.cfg.inds.forEach((inst, k) => {
      const def = getDef(inst), rec = P.S.ind[k]; if (!def || !rec) return;
      ensureExt(P, def, params(def, inst));
      let r; try { r = def.calc(D, params(def, inst)) || { plots: [] }; } catch (e) { return; }
      P.res[k] = r;
      (r.plots || []).forEach((pl, j) => { const s = rec.series[j]; if (s) setPlot(s, plotPoints(P, pl)); });
      extras(P, inst, def, r, rec);
    });
    if (P.barColors) { const md = mainData(P); if (hadBC && P.S.main._n === md.length && P.S.main._t0 === (md[0] || {}).time) { try { P.S.main.update(md[md.length - 1]); } catch (e) { P.S.main.setData(md); } } else P.S.main.setData(md); P.S.main._n = md.length; P.S.main._t0 = (md[0] || {}).time; }
    else if (hadBC) { P.S.main.setData(mainData(P)); P.S.main._n = 0; }
    applyRightSpace(P);
  }
  // même nombre de points qu'avant (bougie en cours) : on ne met à jour que le dernier ; sinon (nouvelle bougie) tout est renvoyé
  function setPlot(s, pts) {
    const t0 = pts.length ? pts[0].time : null;
    if (s._n === pts.length && s._t0 === t0 && pts.length) { try { s.update(pts[pts.length - 1]); return; } catch (e) { } }
    s.setData(pts); s._n = pts.length; s._t0 = t0;
  }
  function applyRightSpace(P) { const ts = P.chart.timeScale(), want = Math.max(10, P._rs || 0); if ((ts.options().rightOffset || 0) !== want) ts.applyOptions({ rightOffset: want }); }
  // éléments en plus des courbes : zones remplies, lignes / boîtes / étiquettes sur le prix, segments et flèches en sous-fenêtre, couleur des bougies
  function extras(P, inst, def, r, rec) {
    if (inst.hidden) { if (rec.mk) rec.mk.setMarkers([]); (rec.segS || []).forEach(s => { s.applyOptions({ visible: false }); s._k = null; }); rec.mkK = null; return; }
    if (def.o) {
      if (r.fill) P.fills.push({ a: r.plots[r.fill[0]].d, b: r.plots[r.fill[1]].d, sa: r.plots[r.fill[0]].shift || 0, sb: r.plots[r.fill[1]].shift || 0, c: (inst.colors && inst.colors[r.fill[0]]) || r.plots[r.fill[0]].c, alpha: 0.08 });
      (r.fills || []).forEach(f => P.fills.push({ a: f.a, b: f.b, sa: f.shift || 0, sb: f.shift || 0, c: f.c, alpha: f.alpha ?? 0.1, cols: f.cols }));
      if (r.objs && r.objs.length) P.objs.push(r.objs);
      if (r.barColors) P.barColors = r.barColors;
      if (r.rightSpace) P._rs = Math.max(P._rs || 0, r.rightSpace);   // place à droite pour un profil / une bougie dessinés après la dernière bougie
    }
    // segments (divergences) : une petite série par segment, les 80 plus récents
    const segs = (r.segs || []).slice(-80);
    if ((rec.segS || []).length !== segs.length) {
      (rec.segS || []).forEach(s => { try { (rec.chart || P.chart).removeSeries(s); } catch (e) { } });
      rec.segS = segs.map(g => (rec.chart || P.chart).addSeries(LW.LineSeries, { color: g.c, lineWidth: 2, lineStyle: g.dash ? 2 : 0, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, title: '' }, rec.pane));
    }
    segs.forEach((g, j) => { const s = rec.segS[j], t1 = P.times[g.i1], t2 = P.times[g.i2]; if (!s || t1 == null || t2 == null || t2 <= t1) return; const key = `${t1},${t2},${g.v1},${g.v2},${g.c},${g.dash ? 1 : 0}`; if (s._k === key) return; s._k = key; s.applyOptions({ color: g.c, lineStyle: g.dash ? 2 : 0, visible: true }); s.setData([{ time: t1, value: g.v1 }, { time: t2, value: g.v2 }]); });   // seulement les traits qui ont changé
    // flèches / étiquettes
    if (r.marks) {
      const target = rec.series[0] || P.S.main;
      if (!rec.mk || rec.mkT !== target) { try { rec.mk = LW.createSeriesMarkers(target, []); rec.mkT = target; rec.mkK = null; } catch (e) { rec.mk = null; } }
      const mks = r.marks.filter(m => P.times[m.i] != null), mkK = mks.length + '|' + JSON.stringify(mks.slice(-4)) + '|' + (P.times[0] || 0); if (rec.mk && rec.mkK !== mkK) rec.mkK = mkK, rec.mk.setMarkers(mks.map(m => ({ time: P.times[m.i], position: m.pos === 'above' ? 'aboveBar' : m.pos === 'below' ? 'belowBar' : 'inBar', color: m.c, shape: m.shape || 'circle', text: m.text || '', size: 0.6 })).sort((a, b) => a.time - b.time));
    }
  }

  // ------------------------------------------------------------------ légendes (prix + indicateurs avec 👁 ⚙ ✕)
  function legend(P, idx) {
    const c = P.cfg, cs = P.candles, i = idx ?? cs.length - 1, k = cs[i], pk = cs[i - 1], cc = candleColors();
    let h = `<b>${esc(instName(c.inst))}</b><span class="m">${TF_TXT[c.tf]} · ${esc(P.srcLabel || '')}</span>`;
    if (P.err) h += `<span class="err">${esc(P.err)}</span>`;
    else if (k) { const ch = pk ? k.close - pk.close : 0, col = ch >= 0 ? (cc.up === '#000000' || cc.up === 'rgba(0,0,0,0)' ? cc.wickUp : cc.up) : (cc.down === '#000000' ? cc.wickDown : cc.down); h += `<span style="color:${col}">O <b>${fmtP(P, k.open)}</b> H <b>${fmtP(P, k.high)}</b> B <b>${fmtP(P, k.low)}</b> C <b>${fmtP(P, k.close)}</b> ${ch >= 0 ? '+' : ''}${fmtP(P, ch)} (${pk ? (ch / pk.close * 100).toFixed(2) : '0.00'} %)</span>`; }
    if (P.leg1H !== h) { P.leg1H = h; P.leg1.innerHTML = h; }
    const row = (inst, k2, def) => {
      const r = P.res[k2], vals = r && i >= 0 ? (r.plots || []).map((pl, j) => { const v = pl.d[i - (pl.shift || 0)]; return v == null || isNaN(v) ? '' : `<span style="color:${(inst.colors && inst.colors[j]) || pl.c || IND_COL}">${Math.abs(v) >= 1e5 ? Math.round(v).toLocaleString('fr-FR') : (+v).toFixed(Math.abs(v) < 10 && !def.o ? 3 : dec(P))}</span>`; }).filter(Boolean).join(' ') : '';
      (P.vv = P.vv || {})[k2] = vals;
      return `<div class="sc-il${inst.hidden ? ' off' : ''}" data-k="${k2}"><span class="nm">${esc(shortName(def, inst))}</span>${inst.err ? `<span class="err">⚠ ${esc(inst.err)}</span>` : `<span class="vv">${vals}</span>`}<span class="bt"><span data-i="eye" title="Masquer / afficher">👁</span><span data-i="set" title="Réglages">⚙</span><span data-i="del" title="Supprimer">✕</span></span></div>`;
    };
    const over = [], subs = [];
    P.cfg.inds.forEach((inst, k2) => { const def = getDef(inst); if (!def) return; (def.o ? over : subs).push([inst, k2, def]); });
    // mêmes indicateurs qu'avant : seules les valeurs changent (la barre et ses boutons 👁 ⚙ ✕ ne sont plus reconstruits à chaque tick)
    const key = over.map(x => x[1]).join(',') + '/' + subs.map(x => x[1]).join(',') + '/' + over.concat(subs).map(([inst, k2, def]) => shortName(def, inst) + (inst.hidden ? '·h' : '') + (inst.err || '')).join('|');
    const els = P.legKey === key ? over.concat(subs).map(x => P.leg2.querySelector(`[data-k="${x[1]}"] .vv`) || P.subs.querySelector(`[data-k="${x[1]}"] .vv`)) : null;
    if (els && els.every((el, j) => el || over.concat(subs)[j][0].err)) {
      over.concat(subs).forEach((x, j) => { row(...x); const el = els[j]; if (el && el._v !== P.vv[x[1]]) { el._v = P.vv[x[1]]; el.innerHTML = P.vv[x[1]]; } });
      return;
    }
    P.legKey = key;
    P.leg2.innerHTML = over.map(x => row(...x)).join('');
    P.subs.innerHTML = subs.map((x, j) => `<div class="sc-subleg" data-sub="${j + 1}">${row(...x)}</div>`).join('');
    placeSubLegends(P);
  }
  function placeSubLegends(P) {
    if (!P.subs.children.length) return;
    const sd = !!P.chart2; let ps; try { ps = sd ? P.chart2.panes() : P.chart.panes(); } catch (e) { return; }
    const top0 = P.el.getBoundingClientRect().top, left = sd ? P.sideEl.offsetLeft + 8 : 8;
    [...P.subs.children].forEach(el => { const p = ps[+el.dataset.sub - (sd ? 1 : 0)]; if (!p) return; const r = p.getHTMLElement && p.getHTMLElement(); if (r) { el.style.top = (r.getBoundingClientRect().top - top0 + 4) + 'px'; el.style.left = left + 'px'; } });
  }
  function indAction(P, e) {
    const b = e.target.closest('[data-i]'), rowEl = e.target.closest('[data-k]'); if (!b || !rowEl) return;
    const k = +rowEl.dataset.k, inst = P.cfg.inds[k]; if (!inst) return;
    if (b.dataset.i === 'del') { P.cfg.inds.splice(k, 1); rebuild(P); }
    else if (b.dataset.i === 'eye') { inst.hidden = !inst.hidden; (P.S.ind[k] || { series: [] }).series.forEach(s => s.applyOptions({ visible: !inst.hidden })); legend(P); }
    else if (b.dataset.i === 'set') openIndSettings(P, k);
    saveWs();
  }

  // ------------------------------------------------------------------ synchro
  let syncing = false;
  function barAt(P, t) { const a = P.times; if (!a.length || t < a[0]) return -1; let lo = 0, hi = a.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= t) lo = m; else hi = m - 1; } return lo; }
  // curseur recopié d'un autre graphique : seulement la ligne verticale (sinon la ligne horizontale « colle » au prix de clôture)
  function horz(ch, on) { if (!ch || ch._horz === on) return; ch._horz = on; try { ch.applyOptions({ crosshair: { horzLine: { visible: on, labelVisible: on } } }); } catch (e) { } }
  function onCross(P, p) {
    P.hover = !!(p && p.time);
    if (p && p.point && P.S.main) {
      const v = P.S.main.coordinateToPrice(p.point.y), A = area(P);
      if (v != null) P.hoverPrice = +v.toFixed(dec(P));
      if (v != null && p.point.y < A.h && !syncing && prefs.alertBtn) { P.plusPrice = P.hoverPrice; P.plus.style.display = 'flex'; P.plus.style.top = (p.point.y - 10) + 'px'; P.plus.style.left = (A.w - P.plus.offsetWidth - 4) + 'px'; }
      else if (!syncing) P.plus.style.display = 'none';
    } else if (!syncing && P.plus && !P.plus.matches(':hover')) P.plus.style.display = 'none';
    legend(P, p && p.time ? barAt(P, p.time) : undefined);
    if (P.mouseOn === 'side') return;   // le curseur vient de la colonne : rien à renvoyer
    side2Cross(P, p && p.time != null ? p.time : null);
    if (syncing || !WS.sync.cross || !P.visible || (!P.mouseOn && p && p.time)) return;   // seulement le graphique sous la souris pilote les autres
    syncing = true;
    panes.forEach(Q => {
      if (Q === P || !Q.visible || !Q.candles.length || !Q.S.main) return;
      try {
        if (p && p.time) { const j = barAt(Q, p.time); if (j >= 0) { horz(Q.chart, false); Q.chart.setCrosshairPosition(Q.candles[j].close, Q.times[j], Q.S.main); legend(Q, j); } }
        else { Q.chart.clearCrosshairPosition(); legend(Q); }
      } catch (e) { }
    });
    syncing = false;
  }
  function onRange(P, r) {
    if (syncing || !WS.sync.time || !r || P !== P0()) return;
    syncing = true; panes.forEach(Q => { if (Q !== P && Q.visible && Q.candles.length) try { Q.chart.timeScale().setVisibleRange(r); } catch (e) { } }); syncing = false;
  }

  // ------------------------------------------------------------------ conversions temps <-> écran
  function t2l(P, t) { const a = P.times, n = a.length, s = TF_SEC[P.cfg.tf]; if (!n) return 0; if (t <= a[0]) return (t - a[0]) / s; if (t >= a[n - 1]) return n - 1 + (t - a[n - 1]) / s; const i = barAt(P, t); return i + (t - a[i]) / ((a[i + 1] - a[i]) || s); }
  function l2t(P, l) { const a = P.times, n = a.length, s = TF_SEC[P.cfg.tf]; if (!n) return 0; if (l <= 0) return a[0] + l * s; if (l >= n - 1) return a[n - 1] + (l - (n - 1)) * s; const i = Math.floor(l); return a[i] + (l - i) * (a[i + 1] - a[i]); }
  // position entre deux bougies : la v5 renvoie 0 pour un indice fractionnaire -> on interpole nous-mêmes
  function lx(P, l) { const ts = P.chart.timeScale(), f = Math.floor(l), c = ts.logicalToCoordinate(f); return c == null ? null : c + (l - f) * (ts.options().barSpacing || 6); }
  const X = (P, t) => lx(P, t2l(P, t));
  const Y = (P, p) => P.S.main ? P.S.main.priceToCoordinate(p) : null;
  function area(P) { let h; try { h = P.chart.panes()[0].getHeight(); } catch (e) { h = null; } return { w: P.wrap.clientWidth - P.chart.priceScale('right', 0).width(), h: h || (P.wrap.clientHeight - P.chart.timeScale().height()) }; }
  function ptAt(P, x, y, snap = true) {
    let l = P.chart.timeScale().coordinateToLogical(x); if (l == null || !P.S.main) return null;
    l = Math.round(l); let p = P.S.main.coordinateToPrice(y);
    if (snap && WS.magnet !== 'off' && l >= 0 && l < P.candles.length) {
      const k = P.candles[l]; let best = null;
      for (const v of [k.open, k.high, k.low, k.close]) { const dy = Math.abs(Y(P, v) - y); if ((WS.magnet === 'fort' || dy < 25) && (!best || dy < best[0])) best = [dy, v]; }
      if (best) p = best[1];
    }
    return { t: l2t(P, l), p };
  }
  function rangeBars(P, t0, t1) {
    const out = [], a = barAt(P, t0) < 0 ? 0 : barAt(P, t0) + (P.times[barAt(P, t0)] < t0 ? 1 : 0);
    for (let i = Math.max(0, a); i < P.candles.length && P.times[i] <= t1; i++) { const k = P.candles[i]; out.push({ t: k.time, x: P.chart.timeScale().logicalToCoordinate(i), o: k.open, h: k.high, l: k.low, c: k.close, v: k.volume || 0 }); }
    return out;
  }
  function pipTxt(P, dp) { const m = P.cfg.inst.kind === 'site' && MK(P.cfg.inst.id); return m ? ` · ${Math.round(Math.abs(dp) / m.pip)} ${m.pipName}` : ''; }

  // ------------------------------------------------------------------ rendu des dessins (calque par-dessus la fenêtre des prix)
  function geom(P, d, A) {
    const T = TOOLS[d.type]; if (!T) return null;
    if (T.screen) return [{ x: (d.fx ?? 0.5) * A.w, y: (d.fy ?? 0.5) * A.h }];
    const g = d.pts.map(q => ({ x: X(P, q.t), y: Y(P, q.p) }));
    if (T.hline) return g[0].y == null ? null : [{ x: A.w / 2, y: g[0].y }];
    if (T.vline) return g[0].x == null ? null : [{ x: g[0].x, y: A.h / 2 }];
    return g.some(q => q.x == null || q.y == null) ? null : g;
  }
  function baseEnv(P, A) {
    const th = TH(), cc = candleColors();
    return { w: A.w, h: A.h, X: t => X(P, t), Y: p => Y(P, p), fmtP: v => fmtP(P, v), fmtT: t => fmtT(P, t), pip: dp => pipTxt(P, dp), dur,
      bars: (a, b) => Math.round(t2l(P, b) - t2l(P, a)), range: (a, b) => rangeBars(P, a, b), barW: P.chart.timeScale().options().barSpacing || 6,
      up: cc.up === 'rgba(0,0,0,0)' || cc.up === th.bg ? cc.wickUp : cc.up, down: cc.down === th.bg ? cc.wickDown : cc.down, mute: th.mute, txt: th.txt, bgLabel: rgba(th.panel, 0.92) };
  }
  function drawFills(P, ctx, A) {
    if (!P.fills.length) return;
    const ts = P.chart.timeScale(), vr = ts.getVisibleLogicalRange(); if (!vr) return;
    const i0 = Math.max(0, Math.floor(vr.from) - 1), i1 = Math.min(P.candles.length + 60, Math.ceil(vr.to) + 1);
    P.fills.forEach(f => {
      const pts = [];
      for (let j = i0; j <= i1; j++) { const va = f.a[j - f.sa], vb = f.b[j - f.sb]; if (va == null || vb == null || isNaN(va) || isNaN(vb)) { pts.push(null); continue; } const x = ts.logicalToCoordinate(j), ya = Y(P, va), yb = Y(P, vb); pts.push(x == null || ya == null || yb == null ? null : [x, ya, yb, f.cols ? f.cols[j - f.sa] : null]); }
      if (f.cols) { for (let k = 1; k < pts.length; k++) { const p = pts[k - 1], q = pts[k]; if (!p || !q || !q[3]) continue; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[2]); ctx.lineTo(p[0], p[2]); ctx.closePath(); ctx.fillStyle = q[3]; ctx.fill(); } return; }
      ctx.fillStyle = rgba(f.c && f.c[0] === '#' ? f.c : '#2962ff', f.alpha ?? 0.08);
      let run = [];
      const flush = () => { if (run.length > 1) { ctx.beginPath(); run.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); for (let k = run.length - 1; k >= 0; k--) ctx.lineTo(run[k][0], run[k][2]); ctx.closePath(); ctx.fill(); } run = []; };
      pts.forEach(p => p ? run.push(p) : flush()); flush();
    });
  }
  function drawObjs(P, ctx, A) {
    if (!P.objs || !P.objs.length) return;
    const XI = i => i == null ? A.w : lx(P, i), font = '10px -apple-system, "Segoe UI", system-ui, sans-serif';
    const vr = P.chart.timeScale().getVisibleLogicalRange(), v0 = vr ? vr.from - 2 : -Infinity, v1 = vr ? vr.to + 2 : Infinity;
    ctx.font = font; ctx.textBaseline = 'middle';
    P.objs.forEach(list => list.forEach(o => {
      if (o.k === 'label' ? (o.i != null && (o.i < v0 || o.i > v1)) : (o.k === 'box' || o.k === 'line') && ((o.i2 != null && o.i2 < v0) || o.i1 > v1)) return;   // hors de l'écran
      if (o.k === 'cells') {   // tableau en ligne (ex. ATR) en bas au centre
        ctx.font = '11px -apple-system, "Segoe UI", system-ui, sans-serif';
        const ws = o.cells.map(c => ctx.measureText(c[0]).width + 16), W = ws.reduce((a, b) => a + b, 0), x0 = (A.w - W) / 2, y0 = A.h - 46;
        ctx.fillStyle = rgba(TH().panel, 0.85); ctx.fillRect(x0, y0, W, 22);
        let x = x0; o.cells.forEach((c, k) => { ctx.fillStyle = c[1]; ctx.fillText(c[0], x + 8, y0 + 11); x += ws[k]; });
        ctx.font = font; return;
      }
      if (o.k === 'label') {
        const x = XI(o.i), y = Y(P, o.p); if (x == null || y == null) return;
        ctx.font = '10px -apple-system, "Segoe UI", system-ui, sans-serif'; const w = ctx.measureText(o.text).width + 8, x0 = o.align === 'right' ? x - w : x;
        ctx.fillStyle = o.bg || TH().panel; ctx.fillRect(x0, y - 8, w, 16); ctx.fillStyle = o.fg || '#fff'; ctx.fillText(o.text, x0 + 4, y); return;
      }
      if (o.k === 'table') {
        const w = 120, rh = 18, x0 = A.w - w - 8, y0 = 30;
        ctx.fillStyle = rgba(TH().panel, 0.85); ctx.fillRect(x0, y0, w, rh * o.rows.length + 6); ctx.strokeStyle = TH().line; ctx.strokeRect(x0, y0, w, rh * o.rows.length + 6);
        o.rows.forEach(([a, b, c], k) => { ctx.fillStyle = TH().mute; ctx.fillText(a, x0 + 8, y0 + 12 + k * rh); ctx.fillStyle = c; ctx.fillText(b, x0 + 44, y0 + 12 + k * rh); });
        return;
      }
      const x1 = XI(o.i1), x2 = XI(o.i2); if (x1 == null || x2 == null || (x2 < 0 && o.i2 != null) || x1 > A.w) return;
      if (o.k === 'box') {
        const y1 = Y(P, o.top), y2 = Y(P, o.btm); if (y1 == null || y2 == null) return;
        ctx.fillStyle = o.fill; ctx.fillRect(x1, Math.min(y1, y2), x2 - x1, Math.abs(y2 - y1));
        if (o.border) { ctx.setLineDash([]); ctx.strokeStyle = o.border; ctx.lineWidth = 1; ctx.strokeRect(x1, Math.min(y1, y2), x2 - x1, Math.abs(y2 - y1)); }
        if (o.text) { ctx.fillStyle = o.tc || IND_TXT; ctx.textAlign = 'right'; ctx.fillText(o.text, Math.min(x2, A.w) - 6, (y1 + y2) / 2); ctx.textAlign = 'left'; }
      } else if (o.k === 'line') {
        const y1 = Y(P, o.p1), y2 = Y(P, o.p2); if (y1 == null || y2 == null) return;
        ctx.strokeStyle = o.c; ctx.lineWidth = o.w || 1; ctx.setLineDash(o.dash ? [4, 3] : []); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
        if (o.text) { ctx.fillStyle = o.c; ctx.textAlign = 'center'; ctx.fillText(o.text, (x1 + Math.min(x2, A.w)) / 2, (y1 + y2) / 2 + (o.tpos === 'below' ? 8 : -8)); ctx.textAlign = 'left'; }
      }
    }));
  }
  let INTER = 0;   // chaque geste (souris, molette, clavier) peut changer un dessin, une sélection, un survol
  ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup'].forEach(ev => root.addEventListener(ev, () => { INTER++; }, { passive: true, capture: true }));
  function paneSig(P, W, H) {
    const cs = P.candles, lc = cs[cs.length - 1]; if (!lc || !P.S.main) return W + 'x' + H + '|vide';
    const vr = P.chart.timeScale().getVisibleLogicalRange();
    return [W, H, vr ? vr.from.toFixed(2) : '', vr ? vr.to.toFixed(2) : '', Y(P, lc.close), Y(P, lc.close * 1.002), cs.length, lc.close, lc.high, lc.low,
      INTER, draws(P.key).length, WS.hideAll, WS.theme, ALERTS.length, ALERTS.filter(a => a.active).length].join('|');
  }
  function render() {
    if (!WS || !root.classList.contains('on') || document.hidden) return;
    for (const P of panes) {
      if (!P.visible) continue;
      const ctx = P.ctx, W = P.wrap.clientWidth, H = P.wrap.clientHeight;
      const sig = paneSig(P, W, H);
      if (sig === P.sig && P.objs === P.sigObjs && P.fills === P.sigFills && !(P.trail && P.trail.length) && !(creating && creating.P === P) && !zoomBox) continue;   // rien n'a bougé : on garde l'image
      P.sig = sig; P.sigObjs = P.objs; P.sigFills = P.fills;
      ctx.clearRect(0, 0, W, H);
      if (!P.candles.length || !P.S.main) continue;
      const A = area(P);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, A.w, A.h); ctx.clip();
      drawFills(P, ctx, A);
      drawObjs(P, ctx, A);
      P.shapes.clear();
      const base = baseEnv(P, A), list = draws(P.key), one = d => {
        const g = geom(P, d, A); if (!g) return;
        const E = GFSDraw.makeEnv(ctx, base); E.st = { color: d.color || '#2962ff', w: d.w || 1, dash: !!d.dash, fill: d.fill ?? 0.15 };
        E.active = (sel && sel.d === d) || hoverId === d.id;
        try { TOOLS[d.type].draw(E, g, d); } catch (e) { }
        P.shapes.set(d.id, E.shapes);
        if (sel && sel.d === d) handles(P, d, A, g).forEach(h => { ctx.setLineDash([]); ctx.beginPath(); ctx.arc(h.x, h.y, 5, 0, 7); ctx.fillStyle = TH().bg; ctx.fill(); ctx.strokeStyle = TH().acc; ctx.lineWidth = 2; ctx.stroke(); });
      };
      if (!WS.hideAll) for (const d of list) if (!d.hidden) one(d);
      if (creating && creating.P === P) one(creating.d);
      drawAlertLines(P, ctx, A);
      if (P.trail && P.trail.length) {   // pointeur laser : traînée qui s'efface en 1 s
        const now = performance.now(); P.trail = P.trail.filter(q => now - q.t < 1000);
        for (let k = 1; k < P.trail.length; k++) { const a = P.trail[k - 1], b = P.trail[k], al = 1 - (now - b.t) / 1000; ctx.strokeStyle = `rgba(255,40,80,${al})`; ctx.lineWidth = 4 * al + 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        const l = P.trail[P.trail.length - 1]; if (l) { ctx.fillStyle = 'rgba(255,40,80,.9)'; ctx.beginPath(); ctx.arc(l.x, l.y, 4, 0, 7); ctx.fill(); }
      }
      if (zoomBox && zoomBox.P === P) { ctx.fillStyle = rgba(TH().acc, 0.12); ctx.strokeStyle = TH().acc; ctx.setLineDash([4, 3]); ctx.fillRect(zoomBox.x0, 0, zoomBox.x1 - zoomBox.x0, A.h); ctx.strokeRect(zoomBox.x0, 0, zoomBox.x1 - zoomBox.x0, A.h); }
      ctx.restore();
      placeSubLegends(P);
    }
    placeObjBar();
  }
  let renderErr = ''; (function loop() { try { render(); } catch (e) { if (String(e) !== renderErr) { renderErr = String(e); console.error('station render', e); } } requestAnimationFrame(loop); })();
  function handles(P, d, A, g = geom(P, d, A)) {
    if (!g) return []; const T = TOOLS[d.type];
    if (T.free) return [];
    return g.map((q, i) => ({ x: q.x, y: q.y, i }));
  }

  // ------------------------------------------------------------------ souris : créer / sélectionner / déplacer / gomme / zoom
  let zoomBox = null;
  const local = (P, e) => { const r = P.wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function hitAt(P, e) {
    const p = local(P, e), A = area(P), list = draws(P.key);
    if (sel && sel.P === P) for (const h of handles(P, sel.d, A)) if (Math.hypot(h.x - p.x, h.y - p.y) < 8) return { d: sel.d, h: h.i };
    if (WS.hideAll) return null;
    for (let i = list.length - 1; i >= 0; i--) { const d = list[i]; if (d.hidden) continue; const sh = P.shapes.get(d.id); if (sh && GFSDraw.hit(sh, p)) return { d, h: -1 }; }
    return null;
  }
  const own = (P, e) => { P.owning = true; e.stopPropagation(); e.preventDefault(); };
  const isDrawTool = t => TOOLS[t] && TOOLS[t].draw;
  function onDown(P, e) {
    if (e.button !== 0 || !P.candles.length) return;
    const p = local(P, e), A = area(P);
    if (p.x > A.w || p.y > A.h) return;
    if (RP.pick) { own(P, e); P.wrap.style.cursor = ''; replayBegin(P, p.x); return; }
    if (e.shiftKey && !isDrawTool(tool)) {   // Maj + glisser = règle temporaire, comme sur TradingView
      own(P, e); const q = ptAt(P, p.x, p.y, false); if (!q) return;
      creating = { P, d: { id: 'ruler', type: 'ruler', pts: [q, { ...q }], color: '#2962ff', w: 1 }, x: p.x, y: p.y, temp: true }; return;
    }
    if (!isDrawTool(tool) && P.alertBoxes) {
      const b = P.alertBoxes.find(z => Math.abs(p.y - z.y) < 6 || (p.y > z.y - 9 && p.y < z.y + 9 && p.x >= z.x0 && p.x <= z.x1));
      if (b) {
        own(P, e);
        if (p.x >= b.xx0 && p.x <= b.xx1 && Math.abs(p.y - b.y) < 9) { ALERTS = ALERTS.filter(z => z !== b.a); saveAlerts(); toast('⏰ Alerte supprimée'); return; }
        alertDrag = { P, a: b.a, y: p.y, moved: false, onLabel: p.x >= b.x0 && p.x < b.xx0 }; return;
      }
    }
    if (tool === 'zoom') { own(P, e); zoomBox = { P, x0: p.x, x1: p.x, sx: p.x }; return; }
    if (TOOLS[tool] && TOOLS[tool].eraser) { const h = hitAt(P, e); if (h) { own(P, e); snapshot(P.key); const a = draws(P.key); a.splice(a.indexOf(h.d), 1); saveWs(); } return; }
    if (isDrawTool(tool)) {
      own(P, e);
      if (WS.lockAll) { toast('Dessins verrouillés (🔒 dans la barre de gauche)'); return; }
      const T = TOOLS[tool], q = ptAt(P, p.x, p.y); if (!q) return;
      if (creating && creating.P === P) {   // clics suivants
        const d = creating.d;
        if (T.n === -1) {
          if (tool === 'polyline' && d.pts.length > 2) { const f = { x: X(P, d.pts[0].t), y: Y(P, d.pts[0].p) }; if (Math.hypot(f.x - p.x, f.y - p.y) < 8) { d.pts.pop(); d.closed = true; return finish(); } }
          d.pts[d.pts.length - 1] = q; d.pts.push({ ...q }); return;
        }
        d.pts[d.pts.length - 1] = q;
        if (d.pts.length >= T.n) return finish();
        d.pts.push({ ...q }); return;
      }
      const d = { id: uid(), type: tool, pts: [q], color: T.defColor || defColor(tool), w: 1 };
      if (T.screen) { d.fx = p.x / A.w; d.fy = p.y / A.h; }
      if (T.free) { creating = { P, d, free: true }; return; }
      if (T.n === 1) {
        if (T.position) { const ys = [0, A.h * 0.6].map(y => P.S.main.coordinateToPrice(y)), span = Math.abs(ys[0] - ys[1]) || q.p * 0.01, s = T.position, t2 = q.t + 25 * TF_SEC[P.cfg.tf]; d.pts = [q, { t: t2, p: q.p + s * span * 0.2 }, { t: t2, p: q.p - s * span * 0.1 }]; }
        if (T.emoji) d.text = prefs.emoji;
        if (T.text) {
          ask(T.table ? 'Tableau : cellules séparées par |, rangées séparées par ;\nExemple : Niveau | Prix ; TP1 | 3680 ; SL | 3620' : 'Texte :', T.table ? 'Niveau | Prix ; TP1 | ; SL | ' : '', { title: TOOLS[tool].name }).then(t => {
            if (!t) return; d.text = T.table ? t.split(';').map(x => x.trim()).join('\n') : t; d.w = tool === 'text' || tool === 'atext' ? 2 : 1;
            creating = { P, d }; finish();
          });
          return;
        }
        creating = { P, d }; return finish();
      }
      d.pts.push({ ...q }); creating = { P, d, x: p.x, y: p.y, temp: !!T.temp }; return;
    }
    const h = hitAt(P, e);
    if (h) {
      own(P, e); sel = { P, d: h.d }; showObjBar();
      if (h.d.locked || WS.lockAll) return;
      drag = { P, d: h.d, h: h.h, x: p.x, y: p.y, orig: clone(h.d.pts), fx: h.d.fx, fy: h.d.fy, moved: false };
    } else if (sel) { sel = null; showObjBar(); }
  }
  function finish() {
    const { P, d } = creating; creating = null;
    if (TOOLS[d.type].n === -1 && d.pts.length > 1) { const a = d.pts[d.pts.length - 1], b = d.pts[d.pts.length - 2]; if (a.t === b.t && a.p === b.p) d.pts.pop(); }
    if (TOOLS[d.type].free && d.pts.length < 2) return;
    if (d.type === 'text' || d.type === 'atext' || TOOLS[d.type].text) { }
    if (d.type === 'image') { if (!pendingImg) return toast('Choisis d\'abord une image'); d.img = pendingImg; }
    snapshot(P.key); draws(P.key).push(d); saveWs();
    sel = { P, d }; showObjBar();
    if (!WS.stay) setTool('cross');
  }
  function defColor(t) { return { trend: '#2962ff', ray: '#2962ff', hline: '#e3b341', hray: '#e3b341', vline: '#787b86', fib: '#787b86', fibext: '#787b86' }[t] || '#2962ff'; }
  let alertDrag = null;
  window.addEventListener('pointermove', e => {
    if (alertDrag) { const P = alertDrag.P, p = local(P, e); if (!alertDrag.moved && Math.abs(p.y - alertDrag.y) < 3) return; alertDrag.moved = true; const v = P.S.main.coordinateToPrice(p.y); if (v != null) { alertDrag.a.price = +v.toFixed(dec(P)); alertDrag.a.lastP = null; } return; }
    if (zoomBox) { zoomBox.x1 = local(zoomBox.P, e).x; zoomBox.x0 = Math.min(zoomBox.sx, zoomBox.x1); zoomBox.x1 = Math.max(zoomBox.sx, zoomBox.x1); return; }
    if (creating) {
      const P = creating.P, p = local(P, e), d = creating.d;
      if (creating.free) { if (e.buttons) { const q = ptAt(P, p.x, p.y, false); if (q) { q.t = l2t(P, P.chart.timeScale().coordinateToLogical(p.x)); d.pts.push(q); } } return; }
      const q = ptAt(P, p.x, p.y); if (q && d.pts.length > 1) d.pts[d.pts.length - 1] = q;
      return;
    }
    if (!drag) return;
    const P = drag.P, p = local(P, e), d = drag.d, T = TOOLS[d.type], A = area(P);
    if (!drag.moved) { if (Math.hypot(p.x - drag.x, p.y - drag.y) < 3) return; drag.moved = true; snapshot(P.key); }
    if (T.screen) { d.fx = Math.max(0, Math.min(1, drag.fx + (p.x - drag.x) / A.w)); d.fy = Math.max(0, Math.min(1, drag.fy + (p.y - drag.y) / A.h)); return; }
    if (drag.h >= 0) {
      const q = ptAt(P, p.x, p.y); if (!q) return;
      if (T.hline) d.pts[0].p = q.p;
      else if (T.vline) d.pts[0].t = q.t;
      else if (T.position && drag.h > 0) { d.pts[drag.h] = q; d.pts[3 - drag.h].t = q.t; }
      else d.pts[drag.h] = q;
    } else {
      const ts = P.chart.timeScale(), dl = Math.round((ts.coordinateToLogical(p.x) ?? 0) - (ts.coordinateToLogical(drag.x) ?? 0));
      const dp = P.S.main.coordinateToPrice(p.y) - P.S.main.coordinateToPrice(drag.y);
      d.pts = drag.orig.map(o => ({ t: T.hline ? o.t : T.free ? o.t + dl * TF_SEC[P.cfg.tf] : l2t(P, t2l(P, o.t) + dl), p: T.vline ? o.p : o.p + dp }));
    }
  });
  window.addEventListener('pointerup', e => {
    if (alertDrag) { const a = alertDrag; alertDrag = null; panes.forEach(P => P.owning = false); if (a.moved) { saveAlerts(); toast(`⏰ Alerte déplacée à ${fmtP(a.P, a.a.price)}`); } else if (a.onLabel) openAlertForm(a.a, a.a); return; }
    if (zoomBox) { const P = zoomBox.P, ts = P.chart.timeScale(); if (zoomBox.x1 - zoomBox.x0 > 8) ts.setVisibleLogicalRange({ from: ts.coordinateToLogical(zoomBox.x0), to: ts.coordinateToLogical(zoomBox.x1) }); zoomBox = null; if (!WS.stay) setTool('cross'); }
    if (creating && creating.temp) { creating = null; panes.forEach(P => P.owning = false); if (tool === 'ruler' && !WS.stay) setTool('cross'); return; }   // règle : disparaît au relâchement
    if (creating) {
      const P = creating.P, p = local(P, e), T = TOOLS[creating.d.type];
      if (creating.free) finish();
      else if (T.n === 2 && creating.x != null && Math.hypot(p.x - creating.x, p.y - creating.y) > 5) finish();
      else if (creating) creating.x = null;
    }
    if (drag) { if (drag.moved) saveWs(); drag = null; }
    panes.forEach(P => P.owning = false);
  });
  function onDbl(P, e) {
    if (creating && creating.P === P && TOOLS[creating.d.type].n === -1) { e.stopPropagation(); creating.d.pts.pop(); if (creating.d.pts.length > 1 && creating.d.pts[creating.d.pts.length - 1].t === creating.d.pts[creating.d.pts.length - 2].t) creating.d.pts.pop(); return finish(); }
    const h = hitAt(P, e); if (h && (TOOLS[h.d.type].text || h.d.text != null)) { e.stopPropagation(); editText(P, h.d); }
  }
  function onHover(P, e) {
    if (tool === 'demo') { const p = local(P, e); (P.trail = P.trail || []).push({ x: p.x, y: p.y, t: performance.now() }); if (P.trail.length > 80) P.trail.shift(); }
    if (drag || e.buttons) return;
    const p = local(P, e), A = area(P), T = TOOLS[tool];
    if (p.x > A.w || p.y > A.h) { P.wrap.style.cursor = ''; return; }
    const ab = !isDrawTool(tool) && P.alertBoxes && P.alertBoxes.find(z => Math.abs(p.y - z.y) < 6 || (p.y > z.y - 9 && p.y < z.y + 9 && p.x >= z.x0 && p.x <= z.x1));
    if (ab) { P.wrap.style.cursor = p.x >= ab.xx0 && p.x <= ab.xx1 ? 'pointer' : p.x >= ab.x0 && p.x <= ab.x1 ? 'pointer' : 'ns-resize'; return; }
    const h = !isDrawTool(tool) && tool !== 'zoom' ? hitAt(P, e) : null; hoverId = h ? h.d.id : null;
    P.wrap.style.cursor = isDrawTool(tool) || tool === 'zoom' ? 'crosshair' : h ? (h.h >= 0 ? 'grab' : 'pointer') : T && T.cursor ? T.cursor : '';
  }

  // barre d'édition de l'objet sélectionné
  const COLORS = ['#2962ff', '#089981', '#f23645', '#ff9800', '#e3b341', '#9c27b0', '#00bcd4', '#787b86', '#ffffff', '#000000'];
  function showObjBar() {
    if (!sel) { objBar.style.display = 'none'; return; }
    const d = sel.d, T = TOOLS[d.type] || {};
    objBar.innerHTML = `<span class="b" title="${esc(T.name)}" style="color:var(--sc-mute)">${T.ic || ''}</span>`
      + COLORS.map(c => `<span class="c${d.color === c ? ' on' : ''}" data-c="${c}" style="background:${c}"></span>`).join('')
      + `<input type="color" data-o="color" value="${/^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '#2962ff'}" title="Autre couleur">`
      + `<span class="b" data-o="w" title="Épaisseur">≡ ${d.w || 1}</span><span class="b" data-o="dash" title="Pointillés">${d.dash ? '┅' : '━'}</span>`
      + (['rect', 'fib'].includes(d.type) ? `<span class="b" data-o="ext" title="Prolonger à droite">${d.extend ? '⇥' : '→'}</span>` : '')
      + (T.text || d.text != null ? '<span class="b" data-o="txt" title="Modifier le texte">✏️</span>' : '')
      + (T.emoji ? '<span class="b" data-o="emo" title="Changer l\'émoji">😀</span>' : '')
      + (T.image ? '<span class="b" data-o="img" title="Changer l\'image">🖼</span>' : '')
      + (T.position ? '<span class="b" data-o="risk" title="Risque en $ (calcule la quantité)">💵</span>' : '')
      + (LINE_ALERT.includes(d.type) ? '<span class="b" data-o="alert" title="Créer une alerte sur cette ligne">⏰</span>' : '')
      + `<span class="b" data-o="lock" title="Verrouiller">${d.locked ? '🔒' : '🔓'}</span><span class="b" data-o="hide" title="Masquer">👁</span><span class="b" data-o="dup" title="Dupliquer">⧉</span><span class="b" data-o="del" title="Supprimer (Suppr)">🗑</span>`;
    objBar.style.display = 'flex'; placeObjBar();
  }
  function placeObjBar() {
    if (!sel || objBar.style.display === 'none') return;
    const r = sel.P.el.getBoundingClientRect(), rr = root.getBoundingClientRect();
    objBar.style.left = Math.max(4, r.left - rr.left + r.width / 2 - objBar.offsetWidth / 2) + 'px'; objBar.style.top = (r.top - rr.top + 52) + 'px';
  }
  objBar.addEventListener('pointerdown', e => e.stopPropagation());
  objBar.addEventListener('input', e => { if (sel && e.target.dataset.o === 'color') { sel.d.color = e.target.value; saveWs(); } });
  objBar.onclick = e => {
    if (!sel) return;
    const d = sel.d, k = sel.P.key, c = e.target.closest('[data-c]'), o = e.target.closest('[data-o]'), a = o && o.dataset.o;
    if (a === 'color') return;
    snapshot(k);
    if (c) d.color = c.dataset.c;
    else if (a === 'w') d.w = (d.w || 1) % 4 + 1;
    else if (a === 'dash') d.dash = !d.dash;
    else if (a === 'ext') d.extend = !d.extend;
    else if (a === 'lock') d.locked = !d.locked;
    else if (a === 'hide') { d.hidden = true; sel = null; }
    else if (a === 'txt') { undo.pop(); return editText(sel.P, d); }
    else if (a === 'img') { undo.pop(); const P = sel.P; return pickImage(data => { snapshot(P.key); d.img = data; saveWs(); }); }
    else if (a === 'emo') { undo.pop(); return openEmoji(o, x => { d.text = x; saveWs(); }); }
    else if (a === 'alert') { undo.pop(); return quickAlert(sel.P.cfg.inst, null, { drawId: d.id, drawKey: sel.P.key }); }
    else if (a === 'risk') { undo.pop(); return ask('Risque en $ pour cette position (vide = aucun) :', d.risk || '', { title: 'Position' }).then(v => { if (v == null) return; snapshot(k); d.risk = v ? +v : null; saveWs(); showObjBar(); }); }
    else if (a === 'dup') { const n = clone(d); n.id = uid(); const sh = TF_SEC[sel.P.cfg.tf] * 5; n.pts.forEach(q => q.t += sh); if (n.fx != null) n.fx = Math.min(1, n.fx + 0.03); draws(k).push(n); sel = { P: sel.P, d: n }; }
    else if (a === 'del') { undo.pop(); return delSel(); }
    else { undo.pop(); return; }
    saveWs(); showObjBar();
  };
  function editText(P, d) {
    const tb = d.type === 'table';
    ask(tb ? 'Tableau : cellules séparées par |, rangées séparées par ;' : 'Texte :', tb ? String(d.text || '').split('\n').join(' ; ') : d.text || '', { title: 'Modifier le texte' }).then(t => {
      if (t == null) return; snapshot(P.key); d.text = tb ? t.split(';').map(x => x.trim()).join('\n') : t; saveWs();
    });
  }
  function delSel() { if (!sel) return; const k = sel.P.key, a = draws(k), i = a.indexOf(sel.d); if (i >= 0) { snapshot(k); a.splice(i, 1); saveWs(); } sel = null; showObjBar(); }
  function doUndo() { const u = undo.pop(); if (!u) return; WS.draws[u.k] = JSON.parse(u.v); saveWs(); sel = null; showObjBar(); }

  // ------------------------------------------------------------------ barre d'outils de gauche (groupes + menus déroulants)
  function renderLeft() {
    const G = GFSDraw.groups, last = g => prefs.lastTool[g.id] && g.tools.includes(prefs.lastTool[g.id]) ? prefs.lastTool[g.id] : g.tools[0];
    const I = GFSDraw.ICONS, gIcon = (g, t) => g.id === 'cursors' ? I[t] || I.cross : g.id === 'emoji' ? `<span class="emo1">${prefs.emoji}</span>` : I[g.id];
    $('#scLeft').innerHTML = G.map(g => { const t = g.tools.includes(tool) ? tool : last(g), T = TOOLS[t]; return `<div class="sc-tb${g.tools.includes(tool) ? ' on' : ''}" data-g="${g.id}" data-t="${t}" title="${esc(T.name)} (${esc(g.name)} : clique sur › pour les ${g.tools.length} outils)">${gIcon(g, t)}${g.tools.length > 1 || g.id === 'emoji' ? `<span class="car" data-car="${g.id}" title="Tous les outils : ${esc(g.name)}">›</span>` : ''}</div>`; }).join('')
      + `<div class="sc-lsep"></div>`
      + `<div class="sc-tb${tool === 'pricerange' ? ' on' : ''}" data-t="pricerange" title="Plage de prix">${I.measure}</div>`
      + `<div class="sc-tb${tool === 'ruler' ? ' on' : ''}" data-t="ruler" title="Règle : tire pour mesurer, elle disparaît quand tu relâches (ou Maj + glisser sur le graphique)">${I.ruler}</div>`
      + `<div class="sc-tb${tool === 'zoom' ? ' on' : ''}" data-t="zoom" title="Zoom : sélectionne une zone à agrandir">${I.zoom}</div>`
      + `<div class="sc-lsep"></div>`
      + `<div class="sc-tb${WS.magnet !== 'off' ? ' on' : ''}" data-a="magnet" title="Aimant : ${WS.magnet === 'off' ? 'désactivé' : WS.magnet} (colle les points aux OHLC) — clic : désactivé → faible → fort">${I.magnet}${WS.magnet === 'fort' ? '<sup style="position:absolute;right:5px;top:3px;font-size:9px">+</sup>' : ''}</div>`
      + `<div class="sc-tb${WS.stay ? ' on' : ''}" data-a="stay" title="Garder l'outil actif après chaque dessin">${I.stay}</div>`
      + `<div class="sc-tb${WS.lockAll ? ' on' : ''}" data-a="lock" title="Verrouiller tous les dessins">${WS.lockAll ? I.locked : I.lock}</div>`
      + `<div class="sc-tb${WS.hideAll ? ' on' : ''}" data-a="hide" title="Masquer tous les dessins">${WS.hideAll ? I.eyeoff : I.eye}</div>`
      + `<div class="sc-tb${WS.sync.draw !== false ? ' on' : ''}" data-a="link" title="Synchroniser les dessins entre les graphiques du même marché">${I.link}</div>`
      + `<div class="sc-tb" data-a="remove" title="Supprimer…">${I.trash}</div>`
      + `<div class="sc-lsep"></div>`
      + `<div class="sc-tb" data-a="undo" title="Annuler (Ctrl+Z)">${I.undo}</div>`
      + `<div class="sc-tb" data-a="tree" title="Arborescence des objets">${I.tree}</div>`;
    renderFav();
  }
  // ------------------------------------------------------------------ barre flottante des outils favoris (☆ dans les listes d'outils)
  const favEl = $('#scFav');
  const tIcon = t => GFSDraw.ICONS[t] || (TOOLS[t] && TOOLS[t].ic) || '•';
  function renderFav() {
    prefs.fav = (prefs.fav || []).filter(t => TOOLS[t]);
    favEl.querySelector('.tl').innerHTML = prefs.fav.length ? prefs.fav.map(t => `<div class="sc-tb${t === tool ? ' on' : ''}" data-t="${t}" title="${esc(TOOLS[t].name)} (clic droit : retirer des favoris)">${tIcon(t)}</div>`).join('')
      : `<span class="empty">Aucun favori : clique sur ☆ dans une liste d'outils (flèche › à gauche)</span>`;
    placeFav();
  }
  function placeFav(x, y) {
    const fp = prefs.favPos || { x: 56, y: 82 };
    if (x == null) { x = fp.x; y = fp.y; }
    const W = root.clientWidth, H = root.clientHeight;
    x = Math.max(0, Math.min(x, W - 36)); y = Math.max(0, Math.min(y, H - 36));
    favEl.style.left = x + 'px'; favEl.style.top = y + 'px';
    return { x, y };
  }
  function toggleFav(t) {
    const i = prefs.fav.indexOf(t);
    if (i >= 0) prefs.fav.splice(i, 1); else prefs.fav.push(t);
    savePrefs(); renderFav();
    toast(i >= 0 ? `${TOOLS[t].name} retiré des favoris` : `★ ${TOOLS[t].name} ajouté aux favoris`);
  }
  favEl.querySelector('.tl').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) setTool(b.dataset.t); });
  favEl.querySelector('.tl').addEventListener('contextmenu', e => { const b = e.target.closest('[data-t]'); if (b) { e.preventDefault(); toggleFav(b.dataset.t); } });
  favEl.querySelector('.hd').addEventListener('pointerdown', e => {
    e.preventDefault(); const h = e.currentTarget; h.setPointerCapture(e.pointerId);
    const r = root.getBoundingClientRect(), f = favEl.getBoundingClientRect(), dx = e.clientX - f.left, dy = e.clientY - f.top;
    let moved = false; favEl.classList.add('drag');
    const mv = ev => { moved = true; prefs.favPos = placeFav(ev.clientX - r.left - dx, ev.clientY - r.top - dy); };
    const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); favEl.classList.remove('drag'); if (moved) savePrefs(); };
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up);
  });
  addEventListener('resize', () => placeFav());
  $('#scLeft').addEventListener('click', e => {
    const car = e.target.closest('[data-car]'), b = e.target.closest('.sc-tb'); if (!b) return;
    if (car || (b.dataset.g && b.classList.contains('on') && b.dataset.g !== 'cursors') || (b.dataset.g === 'emoji' && tool === 'emoji')) return openGroup(b, car ? car.dataset.car : b.dataset.g);   // clic sur la flèche, ou 2e clic sur l'outil actif = liste du groupe
    if (b.dataset.t) { if (b.dataset.g === 'emoji') { setTool('emoji'); return openGroup(b, 'emoji'); } return setTool(b.dataset.t); }
    const a = b.dataset.a;
    if (a === 'magnet') WS.magnet = { off: 'faible', faible: 'fort', fort: 'off' }[WS.magnet] || 'off';
    else if (a === 'stay') WS.stay = !WS.stay;
    else if (a === 'lock') WS.lockAll = !WS.lockAll;
    else if (a === 'hide') WS.hideAll = !WS.hideAll;
    else if (a === 'link') { WS.sync.draw = WS.sync.draw === false; sel = null; showObjBar(); panes.forEach(P => P.key = paneKey(P)); toast(WS.sync.draw ? 'Dessins partagés entre les graphiques du même marché' : 'Chaque graphique a ses propres dessins'); }
    else if (a === 'undo') return doUndo();
    else if (a === 'tree') return openTree();
    else if (a === 'remove') return openPop(b, `<div class="it" data-r="draw"><span class="ic">✏️</span>Supprimer les dessins de ce marché</div><div class="it" data-r="ind"><span class="ic">ƒx</span>Supprimer les indicateurs du graphique</div><div class="it" data-r="all"><span class="ic">🗑</span>Tout supprimer</div>`, it => {
      const P = P0(), r = it.dataset.r, n = draws(P.key).length;
      const go = () => { if (r === 'ind' || r === 'all') { P.cfg.inds = []; rebuild(P); } saveWs(); };
      if ((r === 'draw' || r === 'all') && n) askOk(`Supprimer les ${n} dessins de ${instShort(P.cfg.inst)} dans cette analyse ?`, 'Supprimer').then(y => { if (y) { snapshot(P.key); WS.draws[P.key] = []; sel = null; showObjBar(); } go(); });
      else go();
    }, 'right');
    saveWs(); renderLeft();
  });
  $('#scLeft').addEventListener('contextmenu', e => { const b = e.target.closest('[data-g]'); if (b) { e.preventDefault(); openGroup(b, b.dataset.g); } });
  function openGroup(btn, gid) {
    const g = GFSDraw.groups.find(x => x.id === gid);
    if (gid === 'emoji') return openEmoji(btn, x => { prefs.emoji = x; savePrefs(); setTool('emoji'); });
    const star = t => { const f = (prefs.fav || []).includes(t); return `<span class="st${f ? ' on' : ''}" data-fav="${t}" title="${f ? 'Retirer des favoris' : 'Ajouter à la barre des favoris'}">${f ? '★' : '☆'}</span>`; };
    openPop(btn, `<div class="h">${esc(g.name)}</div>` + g.tools.map(t => `<div class="it${t === tool ? ' on' : ''}" data-t="${t}"><span class="ic">${g.id === 'cursors' && GFSDraw.ICONS[t] ? GFSDraw.ICONS[t] : TOOLS[t].ic}</span>${esc(TOOLS[t].name)}${KEYS[t] ? `<span class="kb">${KEYS[t]}</span>` : ''}${star(t)}</div>`).join(''), it => setTool(it.dataset.t), 'right');
    const pick = pop.onclick;
    pop.onclick = e => {   // ☆ : ajoute / retire des favoris sans fermer la liste
      const s = e.target.closest('[data-fav]');
      if (!s) return pick(e);
      toggleFav(s.dataset.fav); const f = prefs.fav.includes(s.dataset.fav);
      s.classList.toggle('on', f); s.textContent = f ? '★' : '☆'; s.title = f ? 'Retirer des favoris' : 'Ajouter à la barre des favoris';
    };
  }
  function openEmoji(btn, fn) { openPop(btn, `<div class="h">Icônes et émojis</div><div class="emo">${GFSDraw.EMOJIS.map(x => `<span data-e="${x}">${x}</span>`).join('')}</div>`, null, 'right'); pop.onclick = e => { const s = e.target.closest('[data-e]'); if (s) { fn(s.dataset.e); closePop(); renderLeft(); } }; }
  const KEYS = { trend: 'Alt+T', hline: 'Alt+H', vline: 'Alt+V', fib: 'Alt+F', rect: 'Alt+Shift+R', long: 'Alt+L', short: 'Alt+S', text: 'Alt+X', crossline: 'Alt+C', hray: 'Alt+J' };
  let pendingImg = null;
  function pickImage(then) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); then(c.toDataURL('image/jpeg', 0.85)); }; im.src = fr.result; }; fr.readAsDataURL(f); };
    inp.click();
  }
  function setTool(t) {
    if (t === 'image') { pickImage(data => { pendingImg = data; toast('Trace maintenant le cadre de l\'image sur le graphique'); }); }
    tool = t; creating = null;
    const g = GFSDraw.groups.find(x => x.tools.includes(t)); if (g) { prefs.lastTool[g.id] = t; savePrefs(); }
    const T = TOOLS[t];
    panes.forEach(P => P.chart.applyOptions({ crosshair: { mode: T && T.noCross ? LW.CrosshairMode.Hidden : T && T.dotCross ? LW.CrosshairMode.Magnet : LW.CrosshairMode.Normal } }));
    renderLeft();
  }

  // ------------------------------------------------------------------ replay (bougie par bougie, synchronisé ou non)
  const RP = { on: false, pick: false, T: null, play: false, timer: null, src: null };
  const rpEl = () => $('#scReplay');
  const rpPanes = () => (rpEl().querySelector('#scRpSync').checked ? panes.filter(Q => Q.visible && Q.candles.length) : [RP.src]).filter(Boolean);
  function rpShow(P) {   // affiche les bougies jusqu'au temps RP.T (une UT supérieure : seulement ses bougies terminées)
    if (!P.rp) P.rp = { full: P.candles };
    const base = TF_SEC[RP.src.cfg.tf], sec = TF_SEC[P.cfg.tf];
    P.candles = P.rp.full.filter(k => k.time + sec <= RP.T + base); P.times = P.candles.map(k => k.time); P.D = null;
    setAll(P);
  }
  function replayStart() {
    if (RP.on) return replayPick();
    RP.pick = true; toast('⏪ Replay : clique sur la bougie de départ, ou choisis une date et heure dans la barre');
    panes.forEach(P => P.wrap.style.cursor = 'col-resize');
    rpEl().style.display = 'flex'; rpLabel();
  }
  function replayPick() { replayPause(); RP.pick = true; toast('Clique sur la nouvelle bougie de départ'); }
  function replayBegin(P, x) { rpBeginIdx(P, Math.round(P.chart.timeScale().coordinateToLogical(x))); }
  function rpBeginIdx(P, l) {
    const full = P.rp ? P.rp.full : P.candles;
    if (l == null || isNaN(l) || l < 5 || l >= full.length) return toast('Choisis une bougie dans l\'historique');
    panes.forEach(Q => Q.wrap.style.cursor = '');
    RP.pick = false; RP.on = true; RP.src = P; RP.T = full[l].time;
    panes.forEach(Q => { if (Q.rp && !rpPanes().includes(Q)) { Q.candles = Q.rp.full; Q.times = Q.candles.map(k => k.time); Q.rp = null; Q.D = null; setAll(Q); } });
    rpPanes().forEach(rpShow);
    rpPanes().forEach(Q => Q.chart.timeScale().scrollToRealTime());
    rpEl().style.display = 'flex'; rpLabel();
  }
  // heure tapée dans le fuseau affiché -> temps unix
  function tzToUnix(y, m, d, H, M) {
    const g = Date.UTC(y, m, d, H, M) / 1000;
    let t = g;
    for (let i = 0; i < 2; i++) { const z = tzParts(t); t -= (Date.UTC(z.y, z.m, z.d, z.H, z.M) / 1000 - g); }
    return t;
  }
  async function replayAt() {
    const v = rpEl().querySelector('#scRpDate').value, mm = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(v);
    if (!mm) return toast('Choisis une date et une heure');
    const P = RP.src || P0();
    if (!P || !P.candles.length) return;
    const daily = TF_SEC[P.cfg.tf] >= 86400;
    const t = daily ? Date.UTC(+mm[1], +mm[2] - 1, +mm[3]) / 1000 : tzToUnix(+mm[1], +mm[2] - 1, +mm[3], +mm[4], +mm[5]);
    replayPause();
    panes.forEach(Q => { if (Q.rp) { Q.candles = Q.rp.full; Q.times = Q.candles.map(k => k.time); Q.rp = null; Q.D = null; setAll(Q); } });
    const need = rpEl().querySelector('#scRpSync').checked ? panes.filter(Q => Q.visible && Q.candles.length) : [P];
    if (P.candles[0].time > t) toast('Chargement de l\'historique jusqu\'à cette date…');
    for (const Q of need) { for (let i = 0; i < 25 && Q.more && Q.candles.length && Q.candles[0].time > t; i++) await loadMore(Q); }
    if (P.candles[0].time > t) toast('Historique disponible seulement depuis le ' + fmtT(P, P.candles[0].time));
    const l = P.candles.findIndex(k => k.time >= t);
    if (l < 0) return toast('Cette date est dans le futur : rien à rejouer');
    rpBeginIdx(P, Math.max(5, l));
  }
  function replayNow() { const on = RP.on; replayExit(); if (on) toast('⏩ Retour au présent'); }
  function rpLabel() {
    const di = rpEl().querySelector('#scRpDate');
    if (RP.T && RP.src && document.activeElement !== di) { const z = TF_SEC[RP.src.cfg.tf] >= 86400 ? (d => ({ y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), H: 0, M: 0 }))(new Date(RP.T * 1000)) : tzParts(RP.T); di.value = `${z.y}-${pad(z.m + 1)}-${pad(z.d)}T${pad(z.H)}:${pad(z.M)}`; }
    rpEl().querySelector('#scRpTime').textContent = RP.T && RP.src ? fmtT(RP.src, RP.T) : ''; rpEl().querySelector('[data-r="play"]').textContent = RP.play ? '⏸' : '▶'; }
  function replayStep() {
    const P = RP.src; if (!P || !P.rp) return;
    const nxt = P.rp.full.find(k => k.time > RP.T);
    if (!nxt) { replayPause(); return toast('Fin de l\'historique : tu es revenu au présent'); }
    RP.T = nxt.time; rpPanes().forEach(rpShow); rpLabel();
  }
  function replayPause() { RP.play = false; clearInterval(RP.timer); if (rpEl()) rpLabel(); }
  function replayPlay() {
    if (RP.play) return replayPause();
    if (!RP.on) return toast("Choisis d'abord le point de départ (clic sur une bougie ou date)");
    RP.play = true; clearInterval(RP.timer);
    RP.timer = setInterval(replayStep, 1000 / (+rpEl().querySelector('#scRpSpeed').value || 1)); rpLabel();
  }
  function replayExit() {
    replayPause(); RP.on = RP.pick = false; RP.src = null; RP.T = null; rpEl().style.display = 'none';
    panes.forEach(Q => Q.wrap.style.cursor = '');
    panes.forEach(Q => { if (Q.rp) { Q.rp = null; load(Q); } });
  }
  rpEl().addEventListener('click', e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    ({ pick: replayPick, play: replayPlay, step: () => { replayPause(); replayStep(); }, go: replayAt, now: replayNow, exit: replayExit })[b.dataset.r]();
  });
  rpEl().querySelector('#scRpDate').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); replayAt(); } });
  rpEl().querySelector('#scRpSpeed').onchange = () => { if (RP.play) { RP.play = false; replayPlay(); } };
  rpEl().querySelector('#scRpSync').onchange = () => { if (RP.on && RP.src) replayBegin(RP.src, RP.src.chart.timeScale().logicalToCoordinate(RP.src.candles.length - 1)); };

  // ------------------------------------------------------------------ 🖥️ PC (admin) : service MT5, relais, Kronos sur le PC du propriétaire
  const pcCmd = c => fetch(`${MT5}/pc/${c}`, { method: 'POST', headers: { 'X-Gold-Finger': '1' } }).then(r => r.json());
  async function openPc(st) {
    if (!st) { try { st = await getJ(MT5 + '/pc', 8000); } catch (e) { st = null; } }
    const dot = on => on ? '🟢' : '🔴', kr = st && st.kronos;
    openDlg(`<div class="dh">🖥️ Mon PC<span class="x">✕</span></div><div class="body">
      ${!st ? `<div class="row"><label>Service MT5</label><span>🔴 pas lancé sur ce PC</span></div><small style="color:var(--sc-mute)">Une seule fois : double-clique <b>mt5_local\installer_demarrage_auto.bat</b>. Le service démarrera ensuite tout seul avec Windows, et tu piloteras le reste d'ici. (Ce panneau ne marche que sur le PC où tourne MT5.)</small>` : `
      <div class="row"><label>Service MT5</label><span>🟢 en marche ${mt5.ok ? '· ' + esc(mt5.terms.filter(t => t.ok).map(t => t.label + ' ' + (t.server || '')).join(', ')) : '· aucun MT5 connecté'}</span></div>
      <div class="row"><label>Relais vers le site en ligne</label><span>${dot(st.relais)} ${st.relais ? 'en marche' : 'arrêté'}</span><button class="btn${st.relais ? '' : ' p'}" data-pc="relais/${st.relais ? 'arreter' : 'demarrer'}">${st.relais ? '⏹ Arrêter' : '▶ Démarrer'}</button></div>
      ${st.relais_config ? '' : '<small style="color:#f23645">relais.txt manquant dans mt5_local (adresse + token Upstash).</small>'}
      <div class="row"><label>Démarrer le relais avec le PC</label><input type="checkbox" data-pc="relais/auto"${st.relais_auto ? ' checked' : ''}></div>
      ${(st.relais_log || []).length ? `<small style="color:var(--sc-mute);white-space:pre-wrap">${esc(st.relais_log.join('\n'))}</small>` : ''}
      <div class="row"><label>Tunnel Cloudflare (ticks en direct pour les visiteurs)</label><span>${st.tunnel_url ? '🟢 ouvert' : st.tunnel ? '⏳ ouverture…' : '🔴 fermé'}</span><button class="btn${st.tunnel ? '' : ' p'}" data-pc="tunnel/${st.tunnel ? 'arreter' : 'demarrer'}"${st.cloudflared === false && !st.tunnel ? ' disabled' : ''}>${st.tunnel ? '⏹ Arrêter' : '▶ Démarrer'}</button></div>
      ${st.cloudflared === false ? '<small style="color:#f23645">Installe d\'abord Cloudflare : dans PowerShell, <b>winget install --id Cloudflare.cloudflared</b>, puis clique ↻ Actualiser.</small>' : st.tunnel_url ? `<small style="color:var(--sc-mute)">${esc(st.tunnel_url)} — adresse gratuite, elle change à chaque redémarrage (le relais la transmet au site tout seul). Lecture des prix seulement.</small>` : ''}
      <div class="row"><label>Kronos (prévision IA)</label><span>${kr === 'pret' ? '🟢 prêt' : kr === 'chargement' ? '⏳ chargement…' : kr === 'absent' ? '⚪ service arrêté' : '⚪ arrêté'}</span><button class="btn${kr === 'pret' ? '' : ' p'}" data-pc="kronos/${kr === 'pret' || kr === 'chargement' ? 'arreter' : 'demarrer'}">${kr === 'pret' || kr === 'chargement' ? '⏹ Arrêter' : '▶ Démarrer'}</button></div>
      <small style="color:var(--sc-mute)">Le relais envoie tes prix MT5 chaque minute au site en ligne (visiteurs et membres). Kronos utilise la carte graphique.</small>`}
      </div><div class="foot"><button class="btn" data-pc="refresh">↻ Actualiser</button></div>`);
    dlgIn.querySelectorAll('[data-pc]').forEach(b => b[b.type === 'checkbox' ? 'onchange' : 'onclick'] = async () => {
      if (b.dataset.pc === 'refresh') return openPc();
      b.disabled = true; try { const r = await pcCmd(b.dataset.pc); if (r.error) toast('⚠ ' + r.error); openPc(r.error ? null : r); } catch (e) { toast('Service MT5 injoignable'); openPc(); }
    });
  }

  // ------------------------------------------------------------------ menus déroulants / fenêtres
  function openPop(btn, html, onPick, side) {
    pop.innerHTML = html; pop.style.display = 'block';
    const r = btn.getBoundingClientRect();
    if (side === 'right') { pop.style.left = (r.right + 4) + 'px'; pop.style.top = Math.max(8, Math.min(r.top, innerHeight - pop.offsetHeight - 8)) + 'px'; }
    else if (side === 'up') { pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px'; pop.style.top = Math.max(8, r.top - pop.offsetHeight - 4) + 'px'; }
    else { pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px'; pop.style.top = (r.bottom + 4) + 'px'; }
    pop.onclick = onPick ? (e => { const it = e.target.closest('.it'); if (it) { closePop(); onPick(it); } }) : null;
    pop.onchange = null;
  }
  const closePop = () => { pop.style.display = 'none'; };
  document.addEventListener('pointerdown', e => { if (pop.style.display === 'block' && !pop.contains(e.target) && !e.target.closest('.sc-tb,[data-a]')) closePop(); });
  function openDlg(html) { dlgIn.innerHTML = html; dlg.style.display = 'flex'; }
  const closeDlg = () => { dlg.style.display = 'none'; };
  dlg.addEventListener('pointerdown', e => { if (e.target === dlg) closeDlg(); });
  dlg.addEventListener('click', e => { if (e.target.closest('.dh .x')) closeDlg(); });

  // ------------------------------------------------------------------ barre du haut
  function setActive(i) { if (WS.active === i) return; WS.active = i; saveWs(); panes.forEach(P => P.el.classList.toggle('act', P.i === i)); renderTop(); }
  function renderTop() {
    if (!WS) return;
    const P = P0(); if (!P) return;
    const c = P.cfg;
    $('#scWs').textContent = WS.name;
    renderTabs();
    $('#scSym').textContent = instShort(c.inst);
    root.querySelectorAll('#scTf [data-tf]').forEach(b => b.classList.toggle('on', b.dataset.tf === c.tf));
    $('#scTfBtn').textContent = TF_TXT[c.tf] || c.tf;
    const ty = TYPES.find(x => x[0] === c.type) || TYPES[0]; $('#scTypeBtn').textContent = ty[1]; $('#scTypeBtn').title = `Type de graphique : ${ty[2]} (clic ou survol)`;
    $('#scLay').textContent = (LAYOUTS.find(l => l[0] === WS.layout) || LAYOUTS[0])[4];
    $('#scType').value = c.type;
    root.querySelector('[data-a="watch"]').classList.toggle('on', prefs.watch !== false);
    $('#scWatch').style.display = prefs.watch === false ? 'none' : '';
    $('#scWatchTab').style.display = prefs.watch === false ? '' : 'none';
    const s = $('#scSrc');
    if (c.inst.kind === 'binance' || c.inst.kind === 'yahoo') { s.innerHTML = `<option>🌐 ${KIND_TXT[c.inst.kind]}</option>`; s.disabled = true; }
    else {
      s.disabled = false;
      const relayed = c.inst.kind === 'site' && RELAY.marches.includes(c.inst.id);
      const opts = [['auto', mt5.ok ? `⚡ Auto (MT5 ${(mt5.terms.find(t => t.ok) || {}).label})` : relayed ? '⚡ Auto (MT5 relais)' : '⚡ Auto (web)'], ...mt5.terms.map(t => [t.id, `${t.ok ? '🟢' : '🔴'} MT5 ${t.label}${t.server ? ' · ' + t.server : ''}`])];
      if (c.inst.kind === 'site') opts.push(['web', '🌐 Web (Binance / Yahoo)']);
      if (!opts.some(o => o[0] === c.src)) opts.push([c.src, '🔴 MT5 (absent)']);
      s.innerHTML = opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(''); s.value = c.src;
      s.title = mt5.ok ? 'Prix lus dans ton MT5' : mt5.checked ? 'Service MT5 non détecté : lance mt5_local\\lancer_mt5.bat (prix web en attendant)' : 'Recherche du service MT5…';
    }
    drawWatch();
  }
  function forPanes(kind, fn) { (WS.sync[kind] ? panes.filter(Q => Q.visible) : [P0()]).forEach(fn); }
  function setTf(tf) {
    if (RP.on) replayExit(); forPanes('tf', Q => { Q.cfg.tf = tf; load(Q); }); saveWs(); renderTop(); }
  function setInst(inst) {
    if (RP.on) replayExit(); forPanes('sym', Q => { Q.cfg.inst = clone(inst); if (inst.kind !== 'site' && Q.cfg.src === 'web') Q.cfg.src = 'auto'; Q.digits = null; Q.key = paneKey(Q); load(Q); }); sel = null; showObjBar(); saveWs(); renderTop(); }
  function setLayout(l) {
    const L = LAYOUTS.find(x => x[0] === l) || LAYOUTS[0]; WS.layout = L[0]; saveWs();
    grid.style.gridTemplateAreas = L[2];
    const rows = L[2].match(/"[^"]+"/g).length, cols = L[2].match(/"([^"]+)"/)[1].split(' ').length;
    applySizes();
    grid.classList.toggle('multi', L[1] > 1); grid.classList.remove('max');
    panes.forEach(P => { const v = P.i < L[1]; P.el.style.display = v ? '' : 'none'; P.el.classList.remove('maxed'); if (v && !P.visible) { P.visible = true; load(P); } else if (!v) { P.visible = false; clearInterval(P.timer); } });
    if (WS.active >= L[1]) WS.active = 0;
    panes.forEach(P => P.el.classList.toggle('act', P.i === WS.active));
    renderTop();
  }
  // tailles des graphiques : colonnes / lignes en « fr », déplaçables à la souris (double-clic = égaliser)
  const areasOf = l => (LAYOUTS.find(x => x[0] === l) || LAYOUTS[0])[2].match(/"([^"]+)"/g).map(r => r.slice(1, -1).split(' '));
  function sizesOf() {
    const A = areasOf(WS.layout), z = (WS.sizes = WS.sizes || {})[WS.layout];
    if (z && z.c.length === A[0].length && z.r.length === A.length) return z;
    return (WS.sizes[WS.layout] = { c: A[0].map(() => 1), r: A.map(() => 1) });
  }
  function applySizes() {
    const z = sizesOf();
    grid.style.gridTemplateColumns = z.c.map(x => `minmax(0,${x}fr)`).join(' ');
    grid.style.gridTemplateRows = z.r.map(x => `minmax(0,${x}fr)`).join(' ');
    requestAnimationFrame(drawSplitters);
  }
  function drawSplitters() {
    grid.querySelectorAll('.sc-split').forEach(x => x.remove());
    const A = areasOf(WS.layout), z = sizesOf(), W = grid.clientWidth, H = grid.clientHeight, gap = 4;
    if (!W || !H) return;
    const sum = a => a.reduce((s, x) => s + x, 0), pos = (a, k, tot) => { const n = a.length; return (tot - gap * (n - 1)) * sum(a.slice(0, k + 1)) / sum(a) + gap * k + gap / 2; };
    const segs = (n, same) => { const out = []; let st = null; for (let j = 0; j <= n; j++) { const on = j < n && !same(j); if (on && st == null) st = j; if (!on && st != null) { out.push([st, j]); st = null; } } return out; };
    const edge = (a, j, tot) => j === 0 ? 0 : pos(a, j - 1, tot) + gap / 2;
    for (let k = 0; k < A[0].length - 1; k++) segs(A.length, r => A[r][k] === A[r][k + 1]).forEach(([a, b]) => add('v', k, pos(z.c, k, W), edge(z.r, a, H), (b >= A.length ? H : edge(z.r, b, H) - gap) - edge(z.r, a, H)));
    for (let k = 0; k < A.length - 1; k++) segs(A[0].length, c => A[k][c] === A[k + 1][c]).forEach(([a, b]) => add('h', k, pos(z.r, k, H), edge(z.c, a, W), (b >= A[0].length ? W : edge(z.c, b, W) - gap) - edge(z.c, a, W)));
    function add(dir, k, p, from, len) {
      const d = document.createElement('div'); d.className = 'sc-split ' + dir; d.title = 'Glisser pour redimensionner · double-clic : tailles égales';
      if (dir === 'v') Object.assign(d.style, { left: p + 'px', top: from + 'px', height: len + 'px' }); else Object.assign(d.style, { top: p + 'px', left: from + 'px', width: len + 'px' });
      d.addEventListener('dblclick', () => { const s = sizesOf(); s[dir === 'v' ? 'c' : 'r'] = s[dir === 'v' ? 'c' : 'r'].map(() => 1); saveWs(); applySizes(); });
      d.addEventListener('pointerdown', e => {
        e.preventDefault(); d.setPointerCapture(e.pointerId); d.classList.add('drag');
        const s = sizesOf(), arr = s[dir === 'v' ? 'c' : 'r'], tot = (dir === 'v' ? W : H) - gap * (arr.length - 1), px = arr.map(x => x / sum(arr) * tot), start = dir === 'v' ? e.clientX : e.clientY, a0 = px[k], b0 = px[k + 1];
        const mv = ev => { const dlt = (dir === 'v' ? ev.clientX : ev.clientY) - start, a = Math.max(80, Math.min(a0 + b0 - 80, a0 + dlt)); px[k] = a; px[k + 1] = a0 + b0 - a; s[dir === 'v' ? 'c' : 'r'] = px.map(x => +(x / tot * arr.length).toFixed(4)); grid.style[dir === 'v' ? 'gridTemplateColumns' : 'gridTemplateRows'] = s[dir === 'v' ? 'c' : 'r'].map(x => `minmax(0,${x}fr)`).join(' '); d.style[dir === 'v' ? 'left' : 'top'] = pos(s[dir === 'v' ? 'c' : 'r'], k, dir === 'v' ? W : H) + 'px'; };
        const up = () => { d.removeEventListener('pointermove', mv); d.removeEventListener('pointerup', up); d.classList.remove('drag'); saveWs(); drawSplitters(); };
        d.addEventListener('pointermove', mv); d.addEventListener('pointerup', up);
      });
      grid.appendChild(d);
    }
  }
  new ResizeObserver(() => { if (WS) drawSplitters(); }).observe(grid);

  root.querySelector('.sc-top').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tf) return setTf(b.dataset.tf);
    const a = b.dataset.a;
    if (a === 'sym') openSearch('pane', '');
    else if (a === 'ind') openIndicators();
    else if (a === 'tfmenu') return openTfMenu(b);
    else if (a === 'typemenu') return openTypeMenu(b);
    else if (a === 'more') return toggleMore(b);
    else if (a === 'tpl') openTemplates(b);
    else if (a === 'scripts') openScripts();
    else if (a === 'layout') openPop(b, `<div class="h">Disposition</div>` + LAYOUTS.map(l => `<div class="it${l[0] === WS.layout ? ' on' : ''}" data-l="${l[0]}"><span class="ic">${l[4]}</span>${esc(l[3])}</div>`).join('') + `<div class="h">Tailles</div><div class="it" data-eq="1"><span class="ic">⇔</span>Égaliser les tailles des graphiques</div><div class="it" data-x="1" style="color:var(--sc-mute);cursor:default"><span class="ic">↔</span>Glisse les bords entre les graphiques pour les redimensionner</div>`, it => { if (it.dataset.eq) { const z = sizesOf(); z.c = z.c.map(() => 1); z.r = z.r.map(() => 1); saveWs(); applySizes(); } else if (it.dataset.l) setLayout(it.dataset.l); });
    else if (a === 'sync') { const S = WS.sync, ck = (k, t) => `<label><input type="checkbox" data-k="${k}"${S[k] ? ' checked' : ''}> ${t}</label>`; openPop(b, `<div class="h">Synchroniser les graphiques</div>${ck('sym', 'Marché')}${ck('tf', 'Unité de temps')}${ck('cross', 'Curseur (réticule)')}${ck('time', 'Défilement / zoom')}<label title="Coché : un dessin apparaît sur tous les graphiques du même marché (toutes UT, toutes sources). Décoché : chaque graphique a ses propres dessins."><input type="checkbox" data-k="draw"${S.draw !== false ? ' checked' : ''}> Dessins (même marché)</label>`); pop.onchange = ev => { S[ev.target.dataset.k] = ev.target.checked; if (ev.target.dataset.k === 'draw') { sel = null; showObjBar(); panes.forEach(P => P.key = paneKey(P)); } saveWs(); }; }
    else if (a === 'theme') openThemeMenu(b);
    else if (a === 'ws') openWsMenu(b);
    else if (a === 'shot') shot();
    else if (a === 'alerts') openAlerts();
    else if (a === 'replay') replayStart();
    else if (a === 'pc') openPc();
    else if (a === 'watch') toggleWatch();
    else if (a === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen && root.requestFullscreen(); }
  });
  $('#scType').onchange = e => { const P = P0(); P.cfg.type = e.target.value; saveWs(); rebuild(P); };
  $('#scTz').innerHTML = TZ_LIST.map(([v, t]) => `<option value="${v}">🕒 ${t}</option>`).join('');
  $('#scTz').value = prefs.tz || '';
  $('#scTz').onchange = e => { prefs.tz = e.target.value; savePrefs(); panes.forEach(P => { P.chart.applyOptions({ localization: { locale: 'fr-FR', timeFormatter: t => fmtT(P, t) } }); P.chart.timeScale().applyOptions({ rightOffset: P.chart.timeScale().options().rightOffset }); legend(P); }); toast('Heures affichées : ' + (TZ_LIST.find(z => z[0] === prefs.tz) || [0, tzName()])[1]); };
  $('#scSrc').onchange = e => { const P = P0(); P.cfg.src = e.target.value; saveWs(); P.digits = null; load(P); };

  // thèmes
  function openThemeMenu(btn) {
    openPop(btn, `<div class="h">Thème</div>` + Object.entries(THEMES).map(([k, t]) => `<div class="it${k === WS.theme ? ' on' : ''}" data-th="${k}"><span class="ic"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${t.bg};border:1px solid ${t.line};box-shadow:inset 6px 0 0 ${t.up}, inset -6px 0 0 ${t.down}"></span></span>${esc(t.name)}</div>`).join('')
      + `<div class="h">Couleurs des bougies</div>` + Object.entries(CANDLES).map(([k, c]) => `<div class="it${k === WS.candles ? ' on' : ''}" data-cd="${k}"><span class="ic">${c.up ? `<span style="display:inline-block;width:6px;height:13px;background:${c.up};border:1px solid #888"></span><span style="display:inline-block;width:6px;height:13px;background:${c.down};border:1px solid #888;margin-left:2px"></span>` : c.hollow ? '◻' : '🎨'}</span>${esc(c.name)}</div>`).join('')
      + `<div class="h">Affichage</div><div class="it" data-gr="1"><span class="ic">${WS.grid ? '☑' : '☐'}</span>Grille</div>`, it => {
      if (it.dataset.th) WS.theme = it.dataset.th; else if (it.dataset.cd) WS.candles = it.dataset.cd; else if (it.dataset.gr) WS.grid = !WS.grid;
      applyTheme(); saveWs();
    });
  }
  function applyTheme() { applyThemeCss(); panes.forEach(P => { P.chart.applyOptions(chartOptions(P)); rebuild(P); }); renderLeft(); renderTop(); }

  // analyses (espaces de travail)
  function openWsMenu(btn) {
    const list = WSLIST.slice().sort((a, b) => b.updated - a.updated);
    openPop(btn, `<div class="h">Mes analyses</div>` + list.map(w => `<div class="it${w.id === WS.id ? ' on' : ''}" data-ws="${w.id}"><span class="ic">${w.id === WS.id ? '●' : '○'}</span>${esc(w.name)}<span class="kb">${new Date(w.updated).toLocaleDateString('fr-FR')}</span></div>`).join('')
      + `<div class="h">Actions</div><div class="it" data-do="dup"><span class="ic">⧉</span>Dupliquer cette analyse (mêmes tracés)</div><div class="it" data-do="new"><span class="ic">＋</span>Nouvelle analyse vierge</div><div class="it" data-do="ren"><span class="ic">✏️</span>Renommer</div><div class="it" data-do="del"><span class="ic">🗑</span>Supprimer cette analyse</div><div class="it" data-do="exp"><span class="ic">⬇</span>Exporter (sauvegarde .json)</div><div class="it" data-do="imp"><span class="ic">⬆</span>Importer</div>`, async it => {
      if (it.dataset.ws) return switchWs(it.dataset.ws);
      const d = it.dataset.do;
      if (d === 'dup') { const n = await ask('Nom de la copie (l\'original reste intact) :', WS.name + ' (copie)', { title: 'Dupliquer l\'analyse', ok: 'Dupliquer' }); if (!n) return; const w = clone(WS); w.id = uid(); w.name = n; w.updated = Date.now(); await DB.put('ws', w.id, w); WSLIST.push(w); switchWs(w.id); toast(`Copie « ${n} » créée — l'original reste intact`); }
      else if (d === 'new') { const n = await ask('Nom de la nouvelle analyse :', 'Analyse ' + (WSLIST.length + 1), { title: 'Nouvelle analyse', ok: 'Créer' }); if (!n) return; const w = newWs(n); w.theme = WS.theme; w.candles = WS.candles; await DB.put('ws', w.id, w); WSLIST.push(w); switchWs(w.id); }
      else if (d === 'ren') { const n = await ask('Nouveau nom :', WS.name, { title: 'Renommer l\'analyse', ok: 'Renommer' }); if (!n) return; WS.name = n; const r = WSLIST.find(x => x.id === WS.id); if (r) r.name = n; saveWs(); renderTop(); }
      else if (d === 'del') { if (WSLIST.length < 2) return toast('Garde au moins une analyse'); if (!await askOk(`Supprimer définitivement l'analyse « ${WS.name} » et ses dessins ?`, 'Supprimer')) return; await DB.del('ws', WS.id); WSLIST = WSLIST.filter(x => x.id !== WS.id); switchWs(WSLIST[0].id); }
      else if (d === 'exp') { const b = new Blob([JSON.stringify({ gold_finger_station: 1, analyses: WSLIST, scripts: Object.values(SCRIPTS) }, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `gold_finger_analyses_${new Date().toISOString().slice(0, 10)}.json`; a.click(); }
      else if (d === 'imp') { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json'; inp.onchange = async () => { try { const j = JSON.parse(await inp.files[0].text()); for (const w of j.analyses || []) { if (!w.panes) continue; w.id = WSLIST.some(x => x.id === w.id) ? uid() : w.id; await DB.put('ws', w.id, w); WSLIST.push(w); } for (const s of j.scripts || []) { SCRIPTS[s.id] = s; await DB.put('scripts', s.id, s); } toast(`${(j.analyses || []).length} analyse(s) importée(s)`); } catch (e) { toast('Fichier invalide'); } }; inp.click(); }
    });
  }
  function switchWs(id) {
    const w = WSLIST.find(x => x.id === id); if (!w) return;
    if (WS) { const cur = WSLIST.findIndex(x => x.id === WS.id); if (cur >= 0) WSLIST[cur] = WS; DB.put('ws', WS.id, clone(WS)); }
    WS = w; ls.set('gf_station_ws', id); sel = null; creating = null; showObjBar(); undo.length = 0;
    applyThemeCss(); panes.forEach(P => { P.chart.applyOptions(chartOptions(P)); P.visible = false; clearInterval(P.timer); P.key = paneKey(P); });
    setLayout(WS.layout); renderLeft(); renderTop();
  }

  // ------------------------------------------------------------------ onglets : une analyse (marché, graphiques, dessins) par onglet
  function tabIds() {
    const t = (prefs.tabs || []).filter(id => WSLIST.some(w => w.id === id));
    if (WS && !t.includes(WS.id)) t.push(WS.id);
    prefs.tabs = t; return t;
  }
  function renderTabs() {
    if (!WS) return;
    const ids = tabIds();
    $('#scTabs').innerHTML = `<div class="sc-tab home${VIEW === 'home' ? ' on' : ''}" data-tabhome="1" title="Marchés : vue d'ensemble">🌐 Marchés</div>`
      + ids.map(id => {
        const w = id === WS.id ? WS : WSLIST.find(x => x.id === id), p = w.panes[w.active || 0] || w.panes[0], k = instKey(p.inst);
        return `<div class="sc-tab${id === WS.id && VIEW === 'chart' ? ' on' : ''}" data-tab="${id}" title="${esc(w.name)} (double-clic : renommer)"><b>${esc(instShort(p.inst))}</b><span class="tq" data-tq="${esc(k)}">${tabQuote(p.inst)}</span><small>${esc(TF_TXT[p.tf] || p.tf)} · ${esc(w.name)}</small>${ids.length > 1 ? `<span class="x" data-tabx="${id}" title="Fermer l'onglet (l'analyse reste dans 📁)">✕</span>` : ''}</div>`;
      }).join('')
      + (VIEW === 'new' ? `<div class="sc-tab on" data-tabnew="1">Nouvel onglet<span class="x" data-tabnewx="1" title="Fermer">✕</span></div>` : '')
      + `<div class="sc-tab add" data-tabadd="1" title="Nouvel onglet">＋</div>`;
    savePrefs();
  }
  function closeTab(id) {
    const ids = tabIds(); if (ids.length < 2) return;
    const i = ids.indexOf(id); prefs.tabs = ids.filter(x => x !== id); savePrefs();
    if (id === WS.id) switchWs(prefs.tabs[Math.max(0, i - 1)]); else renderTabs();
  }
  async function newTab(inst) {
    const w = newWs(instShort(inst)); w.theme = WS.theme; w.candles = WS.candles; w.grid = WS.grid;
    w.panes.forEach(p => { p.inst = clone(inst); });   // tous les graphiques de l'onglet sur ce marché (UT différentes)
    await DB.put('ws', w.id, w); WSLIST.push(w);
    prefs.tabs = tabIds().concat(w.id); savePrefs();
    switchWs(w.id); setView('chart'); toast(`Onglet ${instShort(inst)} ouvert`);
  }
  $('#scTabs').addEventListener('click', e => {
    const x = e.target.closest('[data-tabx]'); if (x) { e.stopPropagation(); return closeTab(x.dataset.tabx); }
    if (e.target.closest('[data-tabnewx]')) { e.stopPropagation(); return setView('chart'); }
    if (e.target.closest('[data-tabadd]') || e.target.closest('[data-tabnew]')) return setView('new');
    if (e.target.closest('[data-tabhome]')) return setView('home');
    const t = e.target.closest('[data-tab]'); if (!t) return;
    if (t.dataset.tab !== WS.id) switchWs(t.dataset.tab);
    setView('chart');
  });
  $('#scTabs').addEventListener('auxclick', e => { const t = e.target.closest('[data-tab]'); if (t && e.button === 1) { e.preventDefault(); closeTab(t.dataset.tab); } });   // clic molette = fermer
  $('#scTabs').addEventListener('dblclick', async e => {
    const t = e.target.closest('[data-tab]'); if (!t || t.dataset.tab !== WS.id) return;
    const n = await ask("Nom de l'onglet :", WS.name, { title: "Renommer l'onglet", ok: 'Renommer' }); if (!n) return;
    WS.name = n; const r = WSLIST.find(x => x.id === WS.id); if (r) r.name = n; saveWs(); renderTop();
  });

  // ------------------------------------------------------------------ cours en direct (onglets + page Marchés)
  const QUOTES = {};   // instKey -> { last, prev, dir }
  const qDec = (inst, v) => inst.kind === 'site' ? ((MK(inst.id) || {}).dec ?? 2) : v >= 1000 ? 2 : v >= 1 ? 4 : 6;
  function qHtml(inst, v, dir) {   // les 2 derniers chiffres s'allument en vert / rouge à chaque tick, comme sur TV
    if (v == null) return '—';
    const t = (+v).toLocaleString('fr-FR', { minimumFractionDigits: qDec(inst, v), maximumFractionDigits: qDec(inst, v) });
    return `${t.slice(0, -2)}<span class="qd ${dir > 0 ? 'up' : dir < 0 ? 'dn' : ''}">${t.slice(-2)}</span>`;
  }
  const qChg = q => q && q.prev ? (q.last - q.prev) / q.prev * 100 : null;
  function tabQuote(inst) {
    const q = QUOTES[instKey(inst)]; if (!q) return '';
    const c = qChg(q); return `<span class="${c == null ? '' : c >= 0 ? 'up' : 'dn'}">${c == null ? '' : c >= 0 ? '▲' : '▼'}</span> ${qHtml(inst, q.last, q.dir)}`;
  }
  function quoteSet() {
    const m = new Map();
    tabIds().forEach(id => { const w = WSLIST.find(x => x.id === id) || (WS && WS.id === id ? WS : null); if (!w) return; const p = w.panes[w.active || 0] || w.panes[0]; m.set(instKey(p.inst), p.inst); });
    if (VIEW === 'home') { Object.keys(Marches.list).forEach(id => m.set(id, { kind: 'site', id })); (WATCH || []).forEach(x => m.set(instKey(x.inst), x.inst)); if (HOME.inst) m.set(instKey(HOME.inst), HOME.inst); }
    return [...m.values()];
  }
  let quoteBusy = false, quoteT = null;
  async function refreshQuotes() {
    clearTimeout(quoteT);
    if (WS && root.classList.contains('on') && !document.hidden && !quoteBusy && !window.GF_LIGHT) {
      quoteBusy = true;
      await Promise.all(quoteSet().map(async inst => {
        try {
          const c = (await fetchCandles({ inst, src: 'auto' }, '1d', 2)).candles; if (!c || !c.length) return;
          const k = instKey(inst), o = QUOTES[k], last = c[c.length - 1].close;
          QUOTES[k] = { last, prev: c.length > 1 ? c[c.length - 2].close : null, dir: o && last !== o.last ? (last > o.last ? 1 : -1) : o ? o.dir : 0 };
          watchData[k] = { last, prev: QUOTES[k].prev };
        } catch (e) { }
      }));
      quoteBusy = false; paintQuotes();
    }
    quoteT = setTimeout(refreshQuotes, mt5.ok ? 2000 : 30000);
  }
  function paintQuotes() {
    root.querySelectorAll('[data-tq]').forEach(el => { const k = el.dataset.tq, inst = instFromKey(k); if (inst) el.innerHTML = tabQuote(inst); });
    if (VIEW === 'home') paintHome();
    if (VIEW === 'new') root.querySelectorAll('[data-ntq]').forEach(el => { const inst = instFromKey(el.dataset.ntq), q = inst && QUOTES[el.dataset.ntq]; if (q) el.innerHTML = qHtml(inst, q.last, q.dir); });
  }
  const instFromKey = k => { if (Marches.list[k]) return { kind: 'site', id: k }; const m = /^(\w+):(.+)$/.exec(k); return m ? { kind: m[1], sym: m[2] } : null; };

  // ------------------------------------------------------------------ vues : graphiques / Marchés / Nouvel onglet
  let VIEW = 'chart';
  function setView(v) {
    VIEW = v; const chart = v === 'chart';
    root.querySelector('.sc-top').style.display = chart ? '' : 'none';
    root.querySelector('.sc-body').style.display = chart ? '' : 'none';
    favEl.style.display = chart ? '' : 'none';
    $('#scPage').style.display = chart ? 'none' : 'block';
    if (!chart) { closePop(); $('#scPage').scrollTop = 0; }
    if (v === 'home') renderHome(); else if (v === 'new') renderNewTab(); else if (HOME.chart) { /* le petit graphique reste prêt */ }
    renderTabs(); refreshQuotes();
  }

  // ------------------------------------------------------------------ page « Marchés »
  const HOME = { inst: { kind: 'site', id: 'gold' }, per: '1J', chart: null, series: null, perf: {}, news: null, newsAt: 0, loadId: 0 };
  const CATS = [['Métaux', ['gold', 'silver']], ['Forex', ['eurusd', 'gbpusd', 'audusd', 'usdjpy']], ['Indices', ['nas100', 'sp500', 'us30']], ['Crypto', ['btc', 'eth']], ['Énergie', ['oil']]];
  const BADGE = { gold: ['XAU', '#c9a227'], silver: ['XAG', '#8d99a6'], oil: ['WTI', '#4e4e4e'], btc: ['₿', '#f7931a'], eth: ['Ξ', '#627eea'], eurusd: ['€$', '#2962ff'], gbpusd: ['£$', '#3f51b5'], audusd: ['A$', '#00897b'], usdjpy: ['$¥', '#d81b60'], nas100: ['NDX', '#00a1e4'], sp500: ['500', '#e53935'], us30: ['DJI', '#6d4c41'] };
  const badge = inst => { const b = inst.kind === 'site' && BADGE[inst.id]; return b ? [b[0], b[1]] : [String(inst.sym || '?').slice(0, 3), '#546e7a']; };
  const NEWS_RX = { gold: /gold|xau|precious/i, silver: /silver|xag/i, oil: /oil|wti|crude|opec/i, btc: /bitcoin|btc|crypto/i, eth: /ether|eth\b|crypto/i, eurusd: /eur\b|euro|ecb/i, gbpusd: /gbp|pound|sterling|boe/i, audusd: /aud\b|australia|rba/i, usdjpy: /jpy|yen|boj/i, nas100: /nasdaq|tech/i, sp500: /s&p|wall street|stocks/i, us30: /dow/i };
  const PERIODS = { '1J': ['5m', 400, 86400], '1M': ['1h', 800, 31 * 86400], '3M': ['4h', 650, 92 * 86400], '1A': ['1d', 400, 366 * 86400], '5A': ['1w', 300, 5 * 366 * 86400], 'Tout': ['1w', 3000, 0] };
  function renderHome() {
    const sel = instKey(HOME.inst);
    const card = id => { const inst = { kind: 'site', id }, [b, col] = badge(inst), m = MK(id) || {}; return `<div class="hm-card${id === sel ? ' on' : ''}" data-hk="${id}"><div class="hm-ic" style="background:${col}">${b}</div><div><div class="n">${esc(m.short || id)}</div><div class="p" data-hq="${id}"></div></div></div>`; };
    const wl = (WATCH || []).map(x => x.inst);
    $('#scPage').innerHTML = `<div class="hm"><div class="hm-main">
        <div class="hm-head"><b data-hname></b><span class="big" data-hbig></span><span data-hchg></span></div>
        <div class="hm-chart" id="hmChart"></div>
        <div class="hm-per">${Object.keys(PERIODS).map(k => `<span data-per="${k}"${k === HOME.per ? ' class="on"' : ''}>${k}</span>`).join('')}<span style="margin-left:auto" data-hopen title="Ouvrir ce marché dans un onglet de graphique">📈 Ouvrir le graphique</span></div>
        ${CATS.map(([t, ids]) => { const ok = ids.filter(id => Marches.list[id]); return ok.length ? `<h2>${t} ›<span class="ar"><span data-scroll="-1">‹</span><span data-scroll="1">›</span></span></h2><div class="hm-row">${ok.map(card).join('')}</div>` : ''; }).join('')}
      </div>
      <div class="hm-side"><div class="hm-list"><div class="hd">Ma liste<small>Dernier · Var.</small></div>${wl.map(inst => { const k = instKey(inst), [b, col] = badge(inst); return `<div class="r${k === sel ? ' on' : ''}" data-hk="${esc(k)}"><span class="ic" style="background:${col}">${b}</span><span>${esc(instShort(inst))}</span><span data-lq="${esc(k)}">—</span><span data-lc="${esc(k)}"></span></div>`; }).join('')}</div>
        <div class="hm-det" id="hmDet"></div></div></div>`;
    // petit graphique en aire (créé à chaque affichage de la page)
    try { if (HOME.chart) HOME.chart.remove(); } catch (e) { }
    const el = $('#hmChart'), t = TH();
    HOME.chart = LW.createChart(el, { autoSize: true, layout: { background: { type: 'solid', color: 'transparent' }, textColor: t.mute, fontFamily: t.font || undefined, attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: rgba(t.mute, 0.12) } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, timeVisible: true },
      crosshair: { vertLine: { labelBackgroundColor: t.panel }, horzLine: { labelBackgroundColor: t.panel } }, handleScroll: false, handleScale: false,
      localization: { locale: 'fr-FR', timeFormatter: x => { const z = tzParts(x); return `${z.d} ${MOIS[z.m]} ${pad(z.H)}:${pad(z.M)}`; } } });
    HOME.series = HOME.chart.addSeries(LW.AreaSeries, { lineWidth: 2, priceLineVisible: false, lastValueVisible: true });
    homeLoad(); homeDetails(); paintHome();
  }
  async function homeLoad() {
    const id = ++HOME.loadId, [tf, lim, span] = PERIODS[HOME.per], inst = HOME.inst;
    try {
      let cs = (await fetchCandles({ inst, src: 'auto' }, tf, lim)).candles || [];
      if (id !== HOME.loadId || !HOME.series) return;
      if (span && cs.length) { const t0 = cs[cs.length - 1].time - span; cs = cs.filter(k => k.time >= t0); }
      const up = cs.length > 1 && cs[cs.length - 1].close >= cs[0].close, col = up ? '#089981' : '#f23645';
      HOME.series.applyOptions({ lineColor: col, topColor: rgba(col, 0.35), bottomColor: rgba(col, 0.02), priceFormat: { type: 'price', precision: qDec(inst, cs.length ? cs[cs.length - 1].close : 1), minMove: 1 / 10 ** qDec(inst, cs.length ? cs[cs.length - 1].close : 1) } });
      HOME.series.setData(cs.map(k => ({ time: k.time, value: k.close })));
      HOME.chart.timeScale().fitContent();
      const ch = cs.length > 1 ? (cs[cs.length - 1].close - cs[0].close) / cs[0].close * 100 : null;
      const e = root.querySelector('[data-hchg]'); if (e) e.innerHTML = ch == null ? '' : `<span class="${ch >= 0 ? 'up' : 'dn'}">${ch >= 0 ? '+' : ''}${ch.toFixed(2).replace('.', ',')} % sur ${HOME.per === 'Tout' ? "tout l'historique" : HOME.per}</span>`;
    } catch (e) { }
  }
  async function homeDetails() {   // fiche : performance sur 1S / 1M / 3M / 6M / début d'année / 1A + actualités
    const k = instKey(HOME.inst), inst = HOME.inst, det = $('#hmDet'); if (!det) return;
    const m = inst.kind === 'site' ? MK(inst.id) || {} : {}, [b, col] = badge(inst), crypto = inst.kind === 'binance' || (inst.kind === 'site' && (inst.id === 'btc' || inst.id === 'eth'));
    const open = crypto || !fxClosed(Date.now() / 1000);
    det.innerHTML = `<div class="nm"><span class="hm-ic" style="background:${col};width:30px;height:30px;font-size:10px">${b}</span>${esc(m.name || instName(inst))}</div>
      <div class="px" data-dq="${esc(k)}">—</div><div data-dc="${esc(k)}"></div>
      <div class="st">${open ? '🟢 Marché ouvert' : '⚪ Marché fermé'} · ${esc(srcFor({ inst, src: 'auto' }).label)}</div>
      <div class="btns"><button class="p" data-hopen>📈 Graphique</button><button data-hwatch>${(WATCH || []).some(x => instKey(x.inst) === k) ? '✓ Dans ma liste' : '＋ Ma liste'}</button></div>
      <div style="font-weight:600;margin-top:4px">Performance</div><div class="perf" id="hmPerf">${['1S', '1M', '3M', '6M', 'Année', '1A'].map(x => `<div>${x}<b>…</b></div>`).join('')}</div>
      <div class="hm-news" id="hmNews"><b>📰 Actualités</b><small>Chargement…</small></div>`;
    paintHome();
    try {
      const d = (await fetchCandles({ inst, src: 'auto' }, '1d', 400)).candles || []; if (instKey(HOME.inst) !== k || !d.length) throw 0;
      const last = d[d.length - 1].close, y0 = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)) / 1000, back = n => d[Math.max(0, d.length - 1 - n)].close;
      const yr = (d.find(x => x.time >= y0) || d[0]).close, pf = [['1S', back(5)], ['1M', back(21)], ['3M', back(63)], ['6M', back(126)], ['Année', yr], ['1A', back(252)]];
      const el = $('#hmPerf'); if (el) el.innerHTML = pf.map(([n, v]) => { const c = (last - v) / v * 100; return `<div style="background:${rgba(c >= 0 ? '#089981' : '#f23645', 0.12)}">${n}<b class="${c >= 0 ? 'up' : 'dn'}">${c >= 0 ? '+' : ''}${c.toFixed(2).replace('.', ',')} %</b></div>`; }).join('');
    } catch (e) { const el = $('#hmPerf'); if (el) el.innerHTML = '<div style="grid-column:1/-1">Indisponible</div>'; }
    try {
      if (!HOME.news || Date.now() - HOME.newsAt > 300000) { HOME.news = await getJ('/api/news', 15000); HOME.newsAt = Date.now(); }
      if (instKey(HOME.inst) !== k) return;
      const rx = inst.kind === 'site' && NEWS_RX[inst.id], all = Array.isArray(HOME.news) ? HOME.news : [], pick = (rx ? all.filter(n => rx.test(n.title + ' ' + (n.description || ''))) : []).concat(all).filter((n, i, a) => a.indexOf(n) === i).slice(0, 4);
      const el = $('#hmNews'); if (el) el.innerHTML = '<b>📰 Actualités</b>' + (pick.length ? pick.map(n => `<div><a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">${esc(n.title)}</a><br><small>${esc(n.source || '')} · ${esc(new Date(n.date).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</small></div>`).join('') : '<small>Aucune actualité</small>');
    } catch (e) { const el = $('#hmNews'); if (el) el.innerHTML = '<b>📰 Actualités</b><small>Indisponibles</small>'; }
  }
  function paintHome() {
    const pg = $('#scPage'); if (!pg) return;
    pg.querySelectorAll('[data-hq]').forEach(el => { const k = el.dataset.hq, q = QUOTES[k], inst = instFromKey(k), c = qChg(q); el.innerHTML = q ? `${qHtml(inst, q.last, q.dir)}<small class="${c >= 0 ? 'up' : 'dn'}">${c == null ? '' : (c >= 0 ? '+' : '') + c.toFixed(2).replace('.', ',') + ' %'}</small>` : '…'; });
    pg.querySelectorAll('[data-lq]').forEach(el => { const k = el.dataset.lq, q = QUOTES[k]; if (q) el.innerHTML = qHtml(instFromKey(k), q.last, q.dir); });
    pg.querySelectorAll('[data-lc]').forEach(el => { const c = qChg(QUOTES[el.dataset.lc]); el.className = c == null ? '' : c >= 0 ? 'up' : 'dn'; el.textContent = c == null ? '' : (c >= 0 ? '+' : '') + c.toFixed(2).replace('.', ',') + ' %'; });
    const k = instKey(HOME.inst), q = QUOTES[k], c = qChg(q);
    pg.querySelectorAll('[data-dq], [data-hbig]').forEach(el => { el.innerHTML = q ? qHtml(HOME.inst, q.last, q.dir) : '—'; });
    pg.querySelectorAll('[data-dc]').forEach(el => { el.innerHTML = q && q.prev ? `<span class="${c >= 0 ? 'up' : 'dn'}">${c >= 0 ? '+' : ''}${(q.last - q.prev).toFixed(qDec(HOME.inst, q.last))} (${c >= 0 ? '+' : ''}${c.toFixed(2).replace('.', ',')} %) aujourd'hui</span>` : ''; });
    const nm = pg.querySelector('[data-hname]'); if (nm) nm.textContent = instShort(HOME.inst);
  }
  function homeSelect(k) {
    const inst = instFromKey(k) || (WATCH || []).map(x => x.inst).find(i => instKey(i) === k); if (!inst) return;
    HOME.inst = inst;
    $('#scPage').querySelectorAll('[data-hk]').forEach(el => el.classList.toggle('on', el.dataset.hk === k));
    homeLoad(); homeDetails(); refreshQuotes();
  }
  function openInTab(inst) {   // un onglet de graphique sur ce marché (existant, sinon nouveau)
    const k = instKey(inst), id = tabIds().find(x => { const w = WSLIST.find(y => y.id === x); if (!w) return false; const p = w.panes[w.active || 0] || w.panes[0]; return instKey(p.inst) === k; });
    if (id) { if (id !== WS.id) switchWs(id); setView('chart'); } else newTab(inst);
  }
  $('#scPage').addEventListener('click', e => {
    if (VIEW === 'home') {
      const per = e.target.closest('[data-per]'); if (per) { HOME.per = per.dataset.per; $('#scPage').querySelectorAll('[data-per]').forEach(x => x.classList.toggle('on', x === per)); return homeLoad(); }
      const sc = e.target.closest('[data-scroll]'); if (sc) { const row = sc.closest('h2').nextElementSibling; row.scrollBy({ left: +sc.dataset.scroll * row.clientWidth * 0.8, behavior: 'smooth' }); return; }
      if (e.target.closest('[data-hopen]')) return openInTab(HOME.inst);
      if (e.target.closest('[data-hwatch]')) { const k = instKey(HOME.inst); if (!(WATCH || []).some(x => instKey(x.inst) === k)) { WATCH.push({ inst: HOME.inst }); ls.set('gf_watch', WATCH); toast('Ajouté à ta liste'); renderHome(); } return; }
      const hk = e.target.closest('[data-hk]'); if (hk) return homeSelect(hk.dataset.hk);
    }
    if (VIEW === 'new') ntClick(e);
  });
  $('#scPage').addEventListener('dblclick', e => { if (VIEW === 'home') { const hk = e.target.closest('[data-hk]'); if (hk) { const inst = instFromKey(hk.dataset.hk); if (inst) openInTab(inst); } } });

  // ------------------------------------------------------------------ page « Nouvel onglet » : mes analyses + outils
  const NT = { q: '', sort: prefs.ntSort || 'recent' };
  const TILES = [['📈', 'Graphiques', 'Tes analyses en cours', 'chart'], ['🌐', 'Marchés', 'Vue d\'ensemble et performances', 'home'], ['🗓️', 'Calendrier & actualités', 'Annonces économiques, news', 'site:live'],
    ['🤖', 'Robot & signaux', 'Méthode 0,5, order blocks', 'site:live'], ['⏰', 'Alertes', 'Tes alertes de prix', 'alerts'], ['📓', 'Journal', 'Trades du robot et les tiens', 'site:journal'],
    ['💬', 'Chat IA', 'Pose tes questions sur le marché', 'site:chat'], ['📸', 'Analyse de graphique', 'Envoie une capture à l\'IA', 'site:image'], ['🧮', 'Outils', 'Calculateurs de position, pips…', 'site:tools'], ['📚', 'Stratégies', 'Tes méthodes et backtests', 'site:strat']];
  function renderNewTab() {
    const q = NT.q.trim().toLowerCase();
    let list = WSLIST.map(w => w.id === WS.id ? WS : w).filter(w => { const p = w.panes[w.active || 0] || w.panes[0]; return !q || (w.name + ' ' + instShort(p.inst)).toLowerCase().includes(q); });
    list.sort(NT.sort === 'nom' ? (a, b) => a.name.localeCompare(b.name, 'fr') : NT.sort === 'fav' ? (a, b) => (!!b.fav - !!a.fav) || (b.updated - a.updated) : (a, b) => b.updated - a.updated);
    $('#scPage').innerHTML = `<div class="nt"><div class="nt-hd"><h1>Mes analyses</h1><input id="ntQ" placeholder="🔍 Rechercher une analyse ou un marché" value="${esc(NT.q)}"><select id="ntSort"><option value="recent">Plus récentes</option><option value="nom">Nom A → Z</option><option value="fav">Favoris d'abord</option></select></div>
      <div class="nt-cards"><div class="nt-c add" data-ntnew>＋&nbsp; Créer une nouvelle analyse</div>${list.map(w => { const p = w.panes[w.active || 0] || w.panes[0], k = instKey(p.inst), qq = QUOTES[k];
        return `<div class="nt-c" data-ntopen="${w.id}"><span class="fv${w.fav ? ' on' : ''}" data-ntfav="${w.id}" title="Favori">${w.fav ? '★' : '☆'}</span><span class="q" data-ntq="${esc(k)}">${qq ? qHtml(p.inst, qq.last, qq.dir) : ''}</span><span class="t">${esc(w.name)}</span><span class="m">${esc(instShort(p.inst))}, ${esc(TF_TXT[p.tf] || p.tf)} · ${new Date(w.updated || Date.now()).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: '2-digit' })}${tabIds().includes(w.id) ? ' · ouverte' : ''}</span><span class="mn" data-ntmenu="${w.id}" title="Plus d'actions">⋮</span></div>`; }).join('')}</div>
      <div class="nt-band"></div>
      <div class="nt-tiles">${TILES.map(([ic, n, d, go]) => `<div class="nt-t" data-tile="${go}"><div class="art"><i>${ic}</i></div><div class="lb">${n}<small>${d}</small></div></div>`).join('')}</div></div>`;
    $('#ntSort').value = NT.sort;
    $('#ntSort').onchange = e => { NT.sort = prefs.ntSort = e.target.value; savePrefs(); renderNewTab(); };
    const qi = $('#ntQ'); qi.oninput = () => { NT.q = qi.value; const pos = qi.selectionStart; renderNewTab(); const n = $('#ntQ'); n.focus(); n.setSelectionRange(pos, pos); };
    if (!q) qi.blur();
  }
  function openWsTab(id) { prefs.tabs = tabIds().includes(id) ? tabIds() : tabIds().concat(id); savePrefs(); if (id !== WS.id) switchWs(id); setView('chart'); }
  async function ntClick(e) {
    if (e.target.closest('[data-ntnew]')) return openSearch('tab', '');
    const fv = e.target.closest('[data-ntfav]'); if (fv) { const w = fv.dataset.ntfav === WS.id ? WS : WSLIST.find(x => x.id === fv.dataset.ntfav); if (w) { w.fav = !w.fav; await DB.put('ws', w.id, clone(w)); renderNewTab(); } return; }
    const mn = e.target.closest('[data-ntmenu]');
    if (mn) {
      const id = mn.dataset.ntmenu, w = id === WS.id ? WS : WSLIST.find(x => x.id === id); if (!w) return;
      return openPop(mn, `<div class="it" data-a="open"><span class="ic">📈</span>Ouvrir</div><div class="it" data-a="ren"><span class="ic">✏️</span>Renommer</div><div class="it" data-a="dup"><span class="ic">⧉</span>Dupliquer</div><div class="it" data-a="exp"><span class="ic">⬇</span>Exporter (.json)</div><div class="it" data-a="del"><span class="ic">🗑</span>Supprimer</div>`, async it => {
        const a = it.dataset.a;
        if (a === 'open') return openWsTab(id);
        if (a === 'ren') { const n = await ask('Nouveau nom :', w.name, { title: "Renommer l'analyse", ok: 'Renommer' }); if (!n) return; w.name = n; await DB.put('ws', w.id, clone(w)); if (w === WS) renderTop(); return renderNewTab(); }
        if (a === 'dup') { const c = clone(w); c.id = uid(); c.name = w.name + ' (copie)'; c.updated = Date.now(); c.fav = false; await DB.put('ws', c.id, c); WSLIST.push(c); toast(`Copie « ${c.name} » créée`); return renderNewTab(); }
        if (a === 'exp') { const b = new Blob([JSON.stringify({ gold_finger_station: 1, analyses: [w] }, null, 1)], { type: 'application/json' }), l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = `analyse_${w.name.replace(/[^\w]+/g, '_')}.json`; l.click(); return; }
        if (a === 'del') {
          if (WSLIST.length < 2) return toast('Garde au moins une analyse');
          if (!await askOk(`Supprimer définitivement l'analyse « ${w.name} » et ses dessins ?`, 'Supprimer')) return;
          await DB.del('ws', id); WSLIST = WSLIST.filter(x => x.id !== id); prefs.tabs = (prefs.tabs || []).filter(x => x !== id); savePrefs();
          if (id === WS.id) { WS = null; switchWs(WSLIST[0].id); setView('new'); } else renderNewTab();
        }
      }, 'down');
    }
    const op = e.target.closest('[data-ntopen]'); if (op) return openWsTab(op.dataset.ntopen);
    const tl = e.target.closest('[data-tile]');
    if (tl) {
      const g = tl.dataset.tile;
      if (g === 'chart') return setView('chart');
      if (g === 'home') return setView('home');
      if (g === 'alerts') { setView('chart'); return openAlerts(); }
      if (g.startsWith('site:')) { const b = document.querySelector(`#tabs [data-t="${g.slice(5)}"]`); if (b) b.click(); }
    }
  }

  // recherche de marché (Gold_finger + MT5 + Binance + Yahoo) — pour le graphique ou la liste
  let sMode = 'pane', sItems = [], sSel = 0, sT;
  function openSearch(mode, q) {
    sMode = mode;
    openDlg(`<div class="dh">🔍 ${mode === 'watch' ? 'Ajouter à la liste de surveillance' : mode === 'tab' ? 'Nouvel onglet : quel marché ?' : 'Rechercher un marché'}<span class="x">✕</span></div><input class="q" id="scQ" placeholder="or, xau, btc, sol, pétrole, ger40, apple, eurusd…" autocomplete="off"><div class="list" id="scList"></div>`);
    const i = $('#scQ'); i.value = q; i.focus(); fillSearch();
    i.addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(fillSearch, 220); });
    i.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeDlg();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sSel = Math.max(0, Math.min(sItems.length - 1, sSel + (e.key === 'ArrowDown' ? 1 : -1))); drawSearch(); e.preventDefault(); }
      else if (e.key === 'Enter' && sItems[sSel]) pickSearch(sItems[sSel]);
    });
    $('#scList').onclick = e => { const it = e.target.closest('[data-i]'); if (it) pickSearch(sItems[+it.dataset.i]); };
  }
  async function fillSearch() {
    const qi = $('#scQ'); if (!qi) return; const q = qi.value.trim().toLowerCase();
    const site = Object.values(Marches.list).filter(m => !q || (m.short + ' ' + m.name + ' ' + m.id).toLowerCase().includes(q) || m.alias.test(q)).map(m => ({ inst: { kind: 'site', id: m.id }, name: m.short, desc: m.name, badge: 'Gold_finger' }));
    sItems = site; sSel = 0; drawSearch();
    if (q.length < 2) return;
    const jobs = [];
    const t = mt5.terms.find(x => x.ok);
    if (t) jobs.push(getJ(`${MT5}/symboles?t=${t.id}&q=${encodeURIComponent(q)}`, 10000).then(r => r.slice(0, 25).map(s => ({ inst: { kind: 'mt5', sym: s.name, name: s.desc }, name: s.name, desc: s.desc || s.path, badge: 'MT5 ' + t.label }))).catch(() => []));
    jobs.push(getJ(`/api/search?q=${encodeURIComponent(q)}`, 12000).then(r => (Array.isArray(r) ? r : []).map(s => ({ inst: { kind: s.src, sym: s.symbol, name: s.name }, name: s.symbol, desc: `${s.name}${s.type ? ' · ' + s.type : ''}${s.exch ? ' · ' + s.exch : ''}`, badge: KIND_TXT[s.src] }))).catch(() => []));
    const more = (await Promise.all(jobs)).flat();
    if (!$('#scQ') || $('#scQ').value.trim().toLowerCase() !== q) return;
    sItems = site.concat(more); drawSearch();
  }
  function drawSearch() { const l = $('#scList'); if (l) l.innerHTML = sItems.map((it, i) => `<div class="it${i === sSel ? ' sel' : ''}" data-i="${i}"><span><b>${esc(it.name)}</b><span class="badge">${esc(it.badge)}</span></span><small>${esc(it.desc)}</small></div>`).join('') || '<div class="it"><small>Aucun résultat</small></div>'; }
  function pickSearch(it) {
    closeDlg();
    if (sMode === 'tab') return newTab(it.inst);
    if (sMode === 'watch') { if (!WATCH.some(w => instKey(w.inst) === instKey(it.inst))) { WATCH.push({ inst: it.inst }); ls.set('gf_watch', WATCH); refreshWatch(true); } return; }
    setInst(it.inst);
  }

  // indicateurs
  let indCat = 'Tous';
  function openIndicators() {
    const cats = ['Tous', 'Mes indicateurs', 'Moyennes', 'Tendance', 'Oscillateurs', 'Volatilité', 'Volume', 'Bill Williams', 'Mes scripts'];
    openDlg(`<div class="dh">ƒx Indicateurs<span class="x">✕</span></div><input class="q" id="scIQ" placeholder="Rechercher : rsi, macd, bollinger, ichimoku…" autocomplete="off"><div class="tabs" id="scICat">${cats.map(c => `<span data-c="${c}"${c === indCat ? ' class="on"' : ''}>${c}</span>`).join('')}</div><div class="list" id="scIList"></div>`);
    const draw = () => {
      const q = $('#scIQ').value.trim().toLowerCase();
      let items = Object.entries(IND).filter(([id]) => ROLE === 'owner' || !GUEST_HIDE.includes(id)).map(([id, d]) => ({ id, name: d.name, cat: d.cat, o: !!d.o }));
      items = items.concat(Object.values(SCRIPTS).map(s => ({ script: s.id, name: s.name, cat: 'Mes scripts', o: s.meta ? s.meta.overlay : false })));
      items = items.filter(x => (indCat === 'Tous' || x.cat === indCat) && (!q || x.name.toLowerCase().includes(q) || (x.id || '').includes(q)));
      $('#scIList').innerHTML = items.map(x => `<div class="it" data-id="${x.id || ''}" data-s="${x.script || ''}"><span>${esc(x.name)}</span><small>${x.cat} · ${x.o ? 'sur le prix' : 'fenêtre séparée'}</small></div>`).join('') + (indCat === 'Mes scripts' ? '<div class="it" data-new="1"><span>＋ Créer un nouveau script…</span></div>' : '') || '<div class="it"><small>Aucun indicateur</small></div>';
    };
    draw(); $('#scIQ').focus();
    $('#scIQ').oninput = draw;
    $('#scICat').onclick = e => { const c = e.target.closest('[data-c]'); if (!c) return; indCat = c.dataset.c; $('#scICat').querySelectorAll('span').forEach(s => s.classList.toggle('on', s === c)); draw(); };
    $('#scIList').onclick = e => {
      const it = e.target.closest('.it'); if (!it) return;
      if (it.dataset.new) return openScripts(null, true);
      const P = P0(), inst = { uid: uid(), inputs: {} }; if (it.dataset.s) inst.script = it.dataset.s; else if (it.dataset.id) inst.id = it.dataset.id; else return;
      P.cfg.inds.push(withDefaults(inst)); rebuild(P); saveWs(); toast(`${it.querySelector('span').textContent} ajouté`);
    };
  }
  // ------------------------------------------------------------------ configurations d'indicateurs (modèles, comme TradingView)
  const TPL_KEY = 'gf_ind_templates';
  const tplList = () => ls.get(TPL_KEY, []);
  const tplSave = l => ls.set(TPL_KEY, l);
  const indName = inst => { const d = getDef(inst); return d ? d.name : '?'; };
  // menus compacts de la barre du haut (clic ou survol), comme TradingView
  const TF_GROUPS = [['Secondes (MT5)', ['1s', '5s', '15s', '30s']], ['Minutes', ['1m', '3m', '5m', '15m', '30m']], ['Heures', ['1h', '2h', '4h']], ['Jours', ['1d', '1w']]];
  const TF_LONG = { '1s': '1 seconde', '5s': '5 secondes', '15s': '15 secondes', '30s': '30 secondes', '1m': '1 minute', '3m': '3 minutes', '5m': '5 minutes', '15m': '15 minutes', '30m': '30 minutes', '1h': '1 heure', '2h': '2 heures', '4h': '4 heures', '1d': '1 jour', '1w': '1 semaine' };
  const TYPES = [['candles', '🕯', 'Bougies'], ['hollow', '🕯', 'Bougies creuses'], ['ha', '🕯', 'Heikin Ashi'], ['bars', '┤', 'Barres'], ['line', '📈', 'Ligne'], ['linemk', '📈', 'Ligne avec points'], ['step', '⌐', 'Ligne en escalier'], ['area', '◭', 'Zone'], ['baseline', '⇅', 'Ligne de base'], ['columns', '▮', 'Colonnes']];
  function openTfMenu(btn) {
    const cur = P0().cfg.tf;
    openPop(btn, TF_GROUPS.map(([g, l]) => `<div class="h">${g}</div>` + l.map(t => `<div class="it${t === cur ? ' on' : ''}" data-tf="${t}"><span class="ic" style="width:auto;min-width:30px;font-size:12px">${TF_TXT[t]}</span>${TF_LONG[t]}</div>`).join('')).join(''), it => setTf(it.dataset.tf));
    pop._btn = btn;
  }
  function openTypeMenu(btn) {
    const cur = P0().cfg.type;
    openPop(btn, `<div class="h">Type de graphique</div>` + TYPES.map(([v, ic, n]) => `<div class="it${v === cur ? ' on' : ''}" data-ty="${v}"><span class="ic">${ic}</span>${n}</div>`).join(''), it => { const sel = $('#scType'); sel.value = it.dataset.ty; sel.onchange({ target: sel }); renderTop(); });
    pop._btn = btn;
  }
  function toggleMore(btn) {
    const m = $('#scMore'), on = m.style.display !== 'flex';
    closePop(); m.style.display = on ? 'flex' : 'none';
    if (on) { const r = btn.getBoundingClientRect(); m.style.top = (r.bottom + 4) + 'px'; m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px'; }
  }
  document.addEventListener('pointerdown', e => { const m = $('#scMore'); if (m && m.style.display === 'flex' && !m.contains(e.target) && !e.target.closest('[data-a="more"]')) m.style.display = 'none'; }, true);
  // ouverture au survol (et fermeture quand la souris quitte le bouton et le menu)
  let hovT = null;
  ['tfmenu', 'typemenu'].forEach(a => {
    const b = root.querySelector(`[data-a="${a}"]`); if (!b) return;
    b.addEventListener('mouseenter', () => { clearTimeout(hovT); hovT = setTimeout(() => { if (pop.style.display !== 'block' || pop._btn !== b) { (a === 'tfmenu' ? openTfMenu : openTypeMenu)(b); pop._hov = true; } }, 160); });
    b.addEventListener('mouseleave', e => { clearTimeout(hovT); if (pop._hov && !pop.contains(e.relatedTarget)) hovT = setTimeout(() => { if (pop._hov && !pop.matches(':hover') && !b.matches(':hover')) { closePop(); pop._hov = false; } }, 350); });
  });
  pop.addEventListener('mouseleave', e => { if (pop._hov && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-a="tfmenu"],[data-a="typemenu"]'))) { hovT = setTimeout(() => { if (!pop.matches(':hover')) { closePop(); pop._hov = false; } }, 350); } });
  pop.addEventListener('mouseenter', () => clearTimeout(hovT));
  function openTemplates(btn) {
    const P = P0(), L = tplList(), cur = P.cfg.inds.length;
    openPop(btn, `<div class="h">Mes configurations d'indicateurs</div>`
      + (L.length ? L.map((t, i) => `<div class="it" data-tpl="${i}" title="${esc(t.inds.map(indName).join(', '))}"><span class="ic">🗂</span>${esc(t.name)}<span class="kb">${t.inds.length} ind.</span><span class="st" data-tdel="${i}" title="Supprimer cette configuration">✕</span></div>`).join('')
        : `<div class="it" style="cursor:default;opacity:.7"><span class="ic">ℹ️</span>Aucune configuration enregistrée</div>`)
      + `<div class="h">Actions</div>`
      + `<div class="it" data-tdo="save"><span class="ic">💾</span>Enregistrer les ${cur} indicateur${cur > 1 ? 's' : ''} de ce graphique…</div>`
      + (L.length ? `<div class="it" data-tdo="mode"><span class="ic">${prefs.tplAdd ? '☑' : '☐'}</span>Ajouter aux indicateurs déjà là (sinon : les remplacer)</div>` : ''), null, 'down');
    pop.onclick = async e => {
      const del = e.target.closest('[data-tdel]');
      if (del) { e.stopPropagation(); const l = tplList(), t = l[+del.dataset.tdel]; closePop(); if (!t || !await askOk(`Supprimer la configuration « ${t.name} » ?`, 'Supprimer')) return; l.splice(+del.dataset.tdel, 1); tplSave(l); return toast('Configuration supprimée'); }
      const it = e.target.closest('.it'); if (!it) return;
      if (it.dataset.tdo === 'mode') { prefs.tplAdd = !prefs.tplAdd; savePrefs(); return openTemplates(btn); }
      closePop();
      if (it.dataset.tdo === 'save') {
        if (!P.cfg.inds.length) return toast('Ajoute d\'abord des indicateurs sur ce graphique (ƒx Indicateurs)');
        const n = await ask('Nom de la configuration :', 'Ma config ' + (tplList().length + 1), { title: 'Enregistrer la configuration d\'indicateurs', ok: 'Enregistrer' }); if (!n) return;
        const l = tplList(), inds = clone(P.cfg.inds).map(x => { delete x.uid; return x; }), j = l.findIndex(t => t.name.toLowerCase() === n.toLowerCase());
        if (j >= 0) { if (!await askOk(`Une configuration « ${l[j].name} » existe déjà. La remplacer ?`, 'Remplacer')) return; l[j] = { name: n, inds, at: Date.now() }; }
        else l.push({ name: n, inds, at: Date.now() });
        tplSave(l); return toast(`🗂 Configuration « ${n} » enregistrée (${inds.length} indicateur${inds.length > 1 ? 's' : ''})`);
      }
      if (it.dataset.tpl != null) {
        const t = tplList()[+it.dataset.tpl]; if (!t) return;
        const ok = t.inds.filter(x => getDef(x) && !(ROLE !== 'owner' && GUEST_HIDE.includes(x.id))).map(x => Object.assign(clone(x), { uid: uid() }));
        const miss = t.inds.length - ok.length;
        P.cfg.inds = prefs.tplAdd ? P.cfg.inds.concat(ok) : ok;
        rebuild(P); saveWs();
        toast(`🗂 « ${t.name} » appliquée${miss ? ` (${miss} indicateur${miss > 1 ? 's' : ''} introuvable${miss > 1 ? 's' : ''} ici)` : ''}`);
      }
    };
  }
  function openIndSettings(P, k) {
    const inst = P.cfg.inds[k], def = getDef(inst); if (!def) return;
    const prm = params(def, inst), r = P.res[k] || { plots: [] };
    openDlg(`<div class="dh">⚙ ${esc(def.name)}<span class="x">✕</span></div><div class="body">
      ${(def.inputs || []).map(x => `<div class="row"><label>${esc(x.l)}</label>${x.opts ? `<select data-in="${esc(x.k)}">${x.opts.map(o => `<option${o == prm[x.k] ? ' selected' : ''}>${o}</option>`).join('')}</select>` : typeof x.d === 'boolean' ? `<input type="checkbox" data-in="${esc(x.k)}"${prm[x.k] ? ' checked' : ''}>` : /^#[0-9a-f]{6}$/i.test(x.d) ? `<input type="color" data-in="${esc(x.k)}" value="${esc(prm[x.k])}">` : `<input type="${typeof x.d === 'number' ? 'number' : 'text'}" step="any" data-in="${esc(x.k)}" value="${esc(prm[x.k])}">`}</div>`).join('') || '<small>Aucun réglage</small>'}
      ${(r.plots || []).filter(pl => !pl.colors).length ? '<div style="margin-top:6px;color:var(--sc-mute)">Couleurs des courbes</div>' : ''}
      ${(r.plots || []).map((pl, j) => pl.colors ? '' : `<div class="row"><label>${esc(pl.n)}</label><input type="color" data-col="${j}" value="${/^#[0-9a-f]{6}$/i.test((inst.colors && inst.colors[j]) || pl.c) ? ((inst.colors && inst.colors[j]) || pl.c) : '#2962ff'}"></div>`).join('')}
      </div><div class="foot"><button class="btn" data-x="cfg" style="margin-right:auto">Configurer ▾</button><button class="btn" data-x="cancel">Annuler</button><button class="btn p" data-x="ok">D'accord</button></div>`);
    const read = () => {   // valeurs actuellement dans la fenêtre
      const o = { inputs: {}, colors: inst.colors ? clone(inst.colors) : null };
      dlgIn.querySelectorAll('[data-in]').forEach(el => { const d0 = (def.inputs.find(x => x.k === el.dataset.in) || {}).d; o.inputs[el.dataset.in] = el.type === 'checkbox' ? el.checked : el.type === 'number' || (typeof d0 === 'number' && el.tagName === 'SELECT') ? +el.value : el.value; });
      dlgIn.querySelectorAll('[data-col]').forEach(el => { (o.colors = o.colors || [])[+el.dataset.col] = el.value; });
      return o;
    };
    const apply = o => { inst.inputs = clone(o.inputs || {}); inst.colors = o.colors ? clone(o.colors) : null; closeDlg(); rebuild(P); saveWs(); };
    dlgIn.querySelector('.foot').onclick = async e => {
      const b = e.target.closest('[data-x]'), x = b && b.dataset.x; if (!x) return;
      if (x === 'cancel') return closeDlg();
      if (x === 'ok') return apply(read());
      // menu « Configurer » : comme TradingView (réinitialiser, enregistrer par défaut) + préréglages nommés
      const key = presetKey(inst), all = ls.get(PRESET_KEY, {}), pr = all[key] || { named: [] };
      openPop(b, `<div class="it" data-pa="reset"><span class="ic">↺</span>Réinitialiser les paramètres</div>`
        + (pr.def ? `<div class="it" data-pa="mydef"><span class="ic">⭐</span>Revenir à mes paramètres par défaut</div>` : '')
        + `<div class="it" data-pa="savedef"><span class="ic">💾</span>Sauvegarder comme paramètres par défaut</div>`
        + (pr.def ? `<div class="it" data-pa="forget"><span class="ic">🗑</span>Oublier mes paramètres par défaut</div>` : '')
        + `<div class="h">Préréglages</div><div class="it" data-pa="saveas"><span class="ic">＋</span>Enregistrer comme préréglage…</div>`
        + (pr.named || []).map((n, i) => `<div class="it" data-pn="${i}"><span class="ic">🎛</span>${esc(n.name)}<span class="st" data-pdel="${i}" title="Supprimer ce préréglage">✕</span></div>`).join(''), null, 'up');
      pop.onclick = async ev => {
        const del = ev.target.closest('[data-pdel]');
        if (del) { ev.stopPropagation(); const a2 = ls.get(PRESET_KEY, {}), p2 = a2[key]; if (p2 && p2.named) { p2.named.splice(+del.dataset.pdel, 1); ls.set(PRESET_KEY, a2); } closePop(); return toast('Préréglage supprimé'); }
        const it = ev.target.closest('.it'); if (!it) return; closePop();
        const a2 = ls.get(PRESET_KEY, {}), p2 = a2[key] = a2[key] || { named: [] };
        const act = it.dataset.pa;
        if (act === 'reset') return apply({ inputs: {}, colors: null });
        if (act === 'mydef') return apply(p2.def);
        if (act === 'savedef') { p2.def = read(); ls.set(PRESET_KEY, a2); return toast(`⭐ Paramètres par défaut enregistrés pour ${def.name.split(' —')[0]} (utilisés à chaque nouvel ajout)`); }
        if (act === 'forget') { delete p2.def; ls.set(PRESET_KEY, a2); return toast('Paramètres par défaut oubliés'); }
        if (act === 'saveas') {
          const n = await ask('Nom du préréglage :', 'Mon réglage ' + ((p2.named || []).length + 1), { title: 'Enregistrer comme préréglage', ok: 'Enregistrer' }); if (!n) return;
          const v = read(), j = p2.named.findIndex(z => z.name.toLowerCase() === n.toLowerCase());
          if (j >= 0) p2.named[j] = Object.assign({ name: n }, v); else p2.named.push(Object.assign({ name: n }, v));
          ls.set(PRESET_KEY, a2); return toast(`🎛 Préréglage « ${n} » enregistré`);
        }
        if (it.dataset.pn != null) { const z = p2.named[+it.dataset.pn]; if (z) { apply(z); toast(`🎛 « ${z.name} » appliqué`); } }
      };
    };
  }
  // préréglages par indicateur : { [indicateur]: { def: {inputs, colors}, named: [{name, inputs, colors}] } }
  const PRESET_KEY = 'gf_ind_presets';
  const presetKey = inst => inst.script ? 'script:' + inst.script : inst.id;
  function withDefaults(inst) {   // un indicateur ajouté prend tes paramètres par défaut s'il y en a
    const d = (ls.get(PRESET_KEY, {})[presetKey(inst)] || {}).def;
    if (d) { inst.inputs = clone(d.inputs || {}); if (d.colors) inst.colors = clone(d.colors); }
    return inst;
  }

  // scripts perso
  function openScripts(id, fresh) {
    let cur = fresh ? null : SCRIPTS[id] || Object.values(SCRIPTS)[0] || null;
    const render = () => {
      openDlg(`<div class="dh">📜 Mes scripts<span class="x">✕</span></div>
        <div class="body" style="flex-direction:row;gap:12px;align-items:stretch">
          <div style="width:170px;flex:none;display:flex;flex-direction:column;gap:4px">
            ${Object.values(SCRIPTS).map(s => `<div class="btn${cur && cur.id === s.id ? ' p' : ''}" data-open="${s.id}" style="text-align:left">${esc(s.name)}</div>`).join('')}
            <div class="btn" data-open="">＋ Nouveau</div>
            <small style="color:var(--sc-mute);margin-top:8px">JavaScript avec une API proche de Pine (voir l'exemple). Colle-moi un script Pine dans le chat si tu veux que je le convertisse.</small>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0">
            <input type="text" id="scSN" value="${esc(cur ? cur.name : 'Mon script')}" style="width:100%">
            <textarea id="scSC" spellcheck="false">${esc(cur ? cur.code : GFSInd.EXAMPLE)}</textarea>
            <div class="sc-err" id="scSE"></div>
          </div>
        </div>
        <div class="foot">${cur ? '<button class="btn" data-x="del">Supprimer</button>' : ''}<button class="btn" data-x="save">💾 Enregistrer</button><button class="btn p" data-x="add">Enregistrer et ajouter au graphique</button></div>`);
      dlgIn.style.width = 'min(980px, 96vw)';
      $('#scSC').addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const t = e.target, s = t.selectionStart; t.value = t.value.slice(0, s) + '  ' + t.value.slice(t.selectionEnd); t.selectionStart = t.selectionEnd = s + 2; } });
      dlgIn.onclick = async e => {
        const o = e.target.closest('[data-open]'); if (o) { cur = o.dataset.open ? SCRIPTS[o.dataset.open] : null; return render(); }
        const x = e.target.dataset.x; if (!x) return;
        if (x === 'del') { if (!await askOk(`Supprimer le script « ${cur.name} » ?`, 'Supprimer')) return; delete SCRIPTS[cur.id]; await DB.del('scripts', cur.id); WSLIST.concat([WS]).forEach(w => w.panes.forEach(p => p.inds = p.inds.filter(i => i.script !== cur.id))); cur = null; panes.forEach(P => P.visible && rebuild(P)); return render(); }
        const code = $('#scSC').value, name = $('#scSN').value.trim() || 'Mon script', P = P0();
        let meta; try { const r = GFSInd.runScript(code, dataOf(P), {}); meta = { name: r.meta.name, overlay: !!r.meta.overlay, inputs: r.inputs }; if (!r.plots.length) throw new Error('le script ne trace rien : ajoute au moins un plot(...)'); }
        catch (err) { $('#scSE').textContent = '⚠ ' + err.message; return; }
        const s = cur || { id: uid() }; Object.assign(s, { name, code, meta }); SCRIPTS[s.id] = s; cur = s; await DB.put('scripts', s.id, s);
        panes.forEach(Q => Q.visible && Q.cfg.inds.some(i => i.script === s.id) && rebuild(Q));
        if (x === 'add') { P.cfg.inds.push({ uid: uid(), script: s.id, inputs: {} }); rebuild(P); saveWs(); closeDlg(); toast(`Script « ${name} » ajouté`); }
        else { $('#scSE').textContent = '✓ Enregistré'; render(); }
      };
    };
    render();
  }

  // arborescence des objets
  function openTree() {
    const P = P0(), list = draws(P.key);
    openDlg(`<div class="dh">🗂 Objets — ${esc(instName(P.cfg.inst))} (${list.length} dessins)<span class="x">✕</span></div><div class="list" id="scTree" style="padding:8px">${list.map((d, i) => `<div class="it" data-i="${i}"><span>${TOOLS[d.type] ? TOOLS[d.type].ic : '?'} ${esc(TOOLS[d.type] ? TOOLS[d.type].name : d.type)}${d.text ? ' — ' + esc(String(d.text).slice(0, 30)) : ''}</span><span><span data-t="eye" style="cursor:pointer;opacity:${d.hidden ? 0.4 : 1}">👁</span> <span data-t="lock" style="cursor:pointer">${d.locked ? '🔒' : '🔓'}</span> <span data-t="del" style="cursor:pointer">🗑</span></span></div>`).join('') || '<div class="it"><small>Aucun dessin sur ce marché</small></div>'}</div>
      <div style="padding:8px 14px;color:var(--sc-mute);font-size:12px">Indicateurs : ${P.cfg.inds.map(i => { const d = getDef(i); return d ? esc(shortName(d, i)) : ''; }).join(', ') || 'aucun'}</div>`);
    $('#scTree').onclick = e => {
      const it = e.target.closest('[data-i]'); if (!it) return; const d = list[+it.dataset.i], t = e.target.dataset.t;
      snapshot(P.key);
      if (t === 'eye') d.hidden = !d.hidden; else if (t === 'lock') d.locked = !d.locked; else if (t === 'del') list.splice(+it.dataset.i, 1); else { undo.pop(); d.hidden = false; sel = { P, d }; showObjBar(); closeDlg(); return; }
      saveWs(); openTree();
    };
  }

  // capture
  function shot() {
    const P = P0(), c = P.chart.takeScreenshot(), x = c.getContext('2d');
    x.drawImage(P.cv, 0, 0, c.width, c.height);
    x.fillStyle = rgba(TH().acc, 0.9); x.font = `${12 * (devicePixelRatio || 1)}px system-ui`; x.textBaseline = 'top';
    x.fillText(`Gold_finger · ${instShort(P.cfg.inst)} · ${TF_TXT[P.cfg.tf]} · ${new Date().toLocaleString('fr-FR')}`, 10, 8);
    c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `gold_finger_${instShort(P.cfg.inst).replace(/[^\w]+/g, '_')}_${P.cfg.tf}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  }

  // ------------------------------------------------------------------ liste de surveillance (modifiable, glisser pour réordonner)
  const watchData = {};
  function drawWatch() {
    const P = P0(); if (!WATCH) return;
    const curK = P ? instKey(P.cfg.inst) : '';
    $('#scWatch').innerHTML = `<div class="hd"><span>Liste de surveillance</span><span><button class="sc-b" data-wa="add" title="Ajouter un marché">＋</button><button class="sc-b" data-wa="reset" title="Revenir à la liste par défaut">↺</button><button class="sc-b" data-wa="hide" title="Masquer la liste (☰ pour la rouvrir)">✕</button></span></div>`
      + WATCH.map((w, i) => {
        const k = instKey(w.inst), d = watchData[k], ch = d && d.prev ? (d.last - d.prev) / d.prev * 100 : null, dp = w.inst.kind === 'site' ? ((MK(w.inst.id) || {}).dec ?? 2) : d && d.last >= 1000 ? 2 : d && d.last >= 1 ? 4 : 6;
        return `<div class="w${k === curK ? ' on' : ''}" draggable="true" data-w="${i}"><span>${esc(instShort(w.inst))}${w.inst.kind !== 'site' ? `<small>${KIND_TXT[w.inst.kind]}</small>` : ''}</span><b>${d ? (+d.last).toFixed(dp) : '—'}</b><span class="${ch == null ? '' : ch >= 0 ? 'up' : 'dn'}">${ch == null ? '' : (ch >= 0 ? '+' : '') + ch.toFixed(2) + ' %'}</span><span class="x" data-wx="${i}" title="Retirer">✕</span></div>`;
      }).join('')
      + `<div class="foot">${mt5.ok ? '🟢 Prix MT5 : ' + esc(mt5.terms.filter(t => t.ok).map(t => t.label).join(', ')) : '🌐 Prix web — lance mt5_local pour tes prix MT5'}<br>Variation sur le jour · glisse pour réordonner.</div>`;
  }
  $('#scWatch').addEventListener('click', e => {
    const a = e.target.closest('[data-wa]'), x = e.target.closest('[data-wx]'), w = e.target.closest('[data-w]');
    if (a && a.dataset.wa === 'add') return openSearch('watch', '');
    if (a && a.dataset.wa === 'hide') return toggleWatch();
    if (a && a.dataset.wa === 'reset') { askOk('Revenir à la liste de surveillance par défaut ?', 'Rétablir').then(y => { if (y) { WATCH = defaultWatch(); ls.set('gf_watch', WATCH); refreshWatch(true); } }); return; }
    if (x) { WATCH.splice(+x.dataset.wx, 1); ls.set('gf_watch', WATCH); drawWatch(); return; }
    if (w) setInst(WATCH[+w.dataset.w].inst);
  });
  let dragW = null;
  $('#scWatch').addEventListener('dragstart', e => { const w = e.target.closest('[data-w]'); if (w) { dragW = +w.dataset.w; w.classList.add('drag'); } });
  $('#scWatch').addEventListener('dragover', e => { if (dragW != null) e.preventDefault(); });
  $('#scWatch').addEventListener('drop', e => { const w = e.target.closest('[data-w]'); if (w && dragW != null) { const to = +w.dataset.w, [it] = WATCH.splice(dragW, 1); WATCH.splice(to, 0, it); ls.set('gf_watch', WATCH); } dragW = null; drawWatch(); });
  $('#scWatch').addEventListener('dragend', () => { dragW = null; drawWatch(); });
  function toggleWatch() { prefs.watch = prefs.watch === false; savePrefs(); renderTop(); refreshWatch(true); }
  $('#scWatchTab').addEventListener('click', toggleWatch);
  const defaultWatch = () => Object.keys(Marches.list).map(id => ({ inst: { kind: 'site', id } }));
  let watchT, watchBusy = false;
  async function refreshWatch(now) {
    clearTimeout(watchT);
    if (WS && root.classList.contains('on') && prefs.watch !== false && !document.hidden && !watchBusy && !window.GF_LIGHT) {
      watchBusy = true;
      if (now) drawWatch();
      await Promise.all(WATCH.map(async w => {
        try { const r = await fetchCandles({ inst: w.inst, src: 'auto' }, '1d', 2), c = r.candles; if (c.length) watchData[instKey(w.inst)] = { last: c[c.length - 1].close, prev: c.length > 1 ? c[c.length - 2].close : null }; } catch (e) { }
      }));
      watchBusy = false; drawWatch();
    }
    watchT = setTimeout(refreshWatch, mt5.ok ? 3000 : 30000);
  }


  // ------------------------------------------------------------------ alertes de prix (sons fournis + sons perso)
  const LINE_ALERT = ['hline', 'hray', 'trend', 'ray', 'extline'];
  const COND = { cross: 'Croise', up: 'Croise vers le haut', down: 'Croise vers le bas', above: 'Est au-dessus de', below: 'Est en dessous de' };
  let AC = null;
  const ac = () => { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; };
  document.addEventListener('pointerdown', () => { try { if (AC && AC.state === 'suspended') AC.resume(); } catch (e) { } }, true);
  function tone(f, t0, dur, vol, type = 'sine', f2) {
    const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  const SOUNDS = {
    bip: ['Bip', v => tone(880, 0, 0.18, v)],
    double: ['Double bip', v => { tone(880, 0, 0.14, v); tone(880, 0.2, 0.14, v); }],
    cloche: ['Cloche', v => { tone(1320, 0, 1.6, v * 0.7); tone(2640, 0, 0.9, v * 0.25); tone(660, 0, 1.2, v * 0.3); }],
    carillon: ['Carillon', v => { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.16, 0.7, v * 0.6)); }],
    alarme: ['Alarme', v => { for (let i = 0; i < 6; i++) tone(i % 2 ? 620 : 930, i * 0.18, 0.16, v * 0.5, 'square'); }],
    piece: ['Pièce', v => { tone(988, 0, 0.09, v * 0.6, 'square'); tone(1319, 0.08, 0.45, v * 0.6, 'square'); }],
    notif: ['Notification', v => { tone(660, 0, 0.18, v); tone(990, 0.15, 0.3, v); }],
    sonar: ['Sonar', v => { tone(1200, 0, 1.2, v * 0.8); tone(1200, 0.5, 0.9, v * 0.25); }],
    laser: ['Laser', v => tone(1600, 0, 0.35, v * 0.5, 'sawtooth', 180)],
    gong: ['Gong', v => { tone(110, 0, 3, v); tone(220, 0, 2.2, v * 0.5); tone(331, 0, 1.4, v * 0.25); }],
    marimba: ['Marimba', v => { [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.35, v * 0.8, 'triangle')); }],
    sirene: ['Sirène', v => { tone(500, 0, 0.6, v * 0.45, 'sawtooth', 1100); tone(1100, 0.6, 0.6, v * 0.45, 'sawtooth', 500); }],
  };
  let CUSTOM = {};
  DB.all('sounds').then(l => (l || []).forEach(x => CUSTOM[x.id] = x)).catch(() => { });
  function playSound(id, vol = 0.8) {
    try {
      if (CUSTOM[id]) { const a = new Audio(CUSTOM[id].data); a.volume = Math.max(0, Math.min(1, vol)); a.play().catch(() => { }); return; }
      (SOUNDS[id] || SOUNDS.cloche)[1](vol);
    } catch (e) { }
  }
  let ALERTS = ls.get('gf_alerts', []), ALOG = ls.get('gf_alert_log', []);
  const saveAlerts = () => { ls.set('gf_alerts', ALERTS); const n = ALERTS.filter(a => a.active).length; const el = document.getElementById('scAlN'); if (el) el.textContent = n || ''; };
  function findDraw(a) { const ws = [WS, ...WSLIST].filter(Boolean); for (const w of ws) { const l = (w.draws || {})[a.drawKey] || []; const d = l.find(x => x.id === a.drawId); if (d) return d; } return null; }
  function alertPrice(a, now = Date.now() / 1000) {
    if (!a.drawId) return a.price;
    const d = findDraw(a); if (!d) return null;
    if (d.type === 'hline' || d.type === 'hray') return d.pts[0].p;
    const [p, q] = d.pts; if (!q || q.t === p.t) return p.p;
    if (d.type === 'trend' && now > Math.max(p.t, q.t)) return null;   // segment terminé
    return p.p + (q.p - p.p) * (now - p.t) / (q.t - p.t);
  }
  const fmtV = v => v == null ? '—' : (+v).toFixed(5).replace(/\.?0+$/, '');
  function fire(a, price) {
    const name = instName(a.inst), msg = a.msg || `${name} : ${COND[a.cond].toLowerCase()} ${fmtV(alertPrice(a))}`;
    playSound(a.sound, a.vol ?? 0.8);
    toast('⏰ ' + msg + ` (prix ${price})`);
    try { if ('Notification' in window && Notification.permission === 'granted') new Notification('⏰ Alerte Gold_finger', { body: msg + ` — prix ${price}`, tag: a.id }); } catch (e) { }
    ALOG.unshift({ t: Date.now(), msg, price, inst: a.inst }); ALOG = ALOG.slice(0, 200); ls.set('gf_alert_log', ALOG);
    a.last = Date.now(); a.count = (a.count || 0) + 1;
    if (a.repeat === 'once') a.active = false;
    saveAlerts();
  }
  let alertBusy = false;
  async function checkAlerts() {
    const act = ALERTS.filter(a => a.active); if (!act.length || alertBusy) return;
    if (window.GF_LIGHT) { if (Date.now() - (checkAlerts.at || 0) < 60000) return; checkAlerts.at = Date.now(); }   // mode léger : 1 fois par minute
    alertBusy = true;
    try {
      if (!mt5.checked && !mt5.busy) checkMt5();
      const groups = {}; act.forEach(a => (groups[instKey(a.inst)] = groups[instKey(a.inst)] || []).push(a));
      await Promise.all(Object.entries(groups).map(async ([k, list]) => {
        let cur = null;
        const P = panes.find(Q => Q.visible && instKey(Q.cfg.inst) === k && Q.candles.length);
        if (P && P.mt5Live) cur = P.candles[P.candles.length - 1].close;
        else { try { const r = await fetchCandles({ inst: list[0].inst, src: 'auto' }, '5m', 2); if (r.candles.length) cur = r.candles[r.candles.length - 1].close; } catch (e) { } }
        if (cur == null) return;
        list.forEach(a => {
          const lvl = alertPrice(a), prev = a.lastP; a.lastP = cur;
          if (lvl == null || prev == null) return;
          if (a.repeat === 'every' && a.last && Date.now() - a.last < 60000) return;   // pas plus d'une fois par minute
          const up = prev < lvl && cur >= lvl, dn = prev > lvl && cur <= lvl;
          const hit = a.cond === 'cross' ? up || dn : a.cond === 'up' ? up : a.cond === 'down' ? dn : a.cond === 'above' ? cur > lvl : cur < lvl;
          if (hit) fire(a, cur);
        });
      }));
      ls.set('gf_alerts', ALERTS);
    } finally { alertBusy = false; }
  }
  setInterval(checkAlerts, 3000);
  function drawAlertLines(P, ctx, A) {
    P.alertBoxes = [];
    ALERTS.forEach(a => {
      if (!a.active || instKey(a.inst) !== instKey(P.cfg.inst)) return;
      const v = alertPrice(a); if (v == null) return;
      const y = Y(P, v); if (y == null) return;
      if (a.drawId) { ctx.font = '13px system-ui'; ctx.textBaseline = 'middle'; ctx.fillText('⏰', 4, y - 12); return; }
      ctx.setLineDash([2, 4]); ctx.strokeStyle = '#ff9800'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(A.w, y); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '11px system-ui'; const t = `⏰ ${fmtP(P, v)}${a.msg ? ' · ' + a.msg.slice(0, 24) : ''}`, w = ctx.measureText(t).width + 10; ctx.fillStyle = '#ff9800'; ctx.fillRect(4, y - 9, w + 18, 18); ctx.fillStyle = '#000'; ctx.textBaseline = 'middle'; ctx.fillText(t, 9, y);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(4 + w, y - 9, 18, 18); ctx.fillStyle = '#000'; ctx.fillText('✕', 4 + w + 5, y);
      P.alertBoxes.push({ a, y, x0: 4, x1: 4 + w + 18, xx0: 4 + w, xx1: 4 + w + 18 });
    });
  }
  function quickAlert(inst, price, extra = {}) {
    const o = Object.assign({ id: uid(), created: Date.now(), inst: clone(inst), price: price == null ? null : +price, cond: 'cross', repeat: 'once', msg: '', sound: prefs.sound || 'cloche', vol: prefs.vol ?? 0.8, active: true, lastP: null, drawId: null, drawKey: null }, extra);
    if (o.price == null && !o.drawId) return toast('Pas de prix sous le curseur');
    ALERTS.push(o); saveAlerts();
    try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { }
    toastAct(`⏰ Alerte créée : ${instShort(o.inst)} croise ${o.drawId ? 'la ligne' : fmtV(o.price)}`, [['Modifier', () => openAlertForm(o, o)], ['Annuler', () => { ALERTS = ALERTS.filter(z => z !== o); saveAlerts(); }]]);
    return o;
  }
  function toastAct(msg, acts) {
    const t = document.getElementById('toasts'); if (!t) return;
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg;
    acts.forEach(([lbl, fn]) => { const b = document.createElement('button'); b.className = 'sc-toastbtn'; b.textContent = lbl; b.onclick = () => { d.remove(); fn(); }; d.appendChild(b); });
    t.appendChild(d); setTimeout(() => d.remove(), 6000);
  }
  // clic droit sur le graphique : menu rapide comme TradingView
  function onContext(P, e) {
    if (!P.candles.length || !P.S.main) return;
    e.preventDefault(); e.stopPropagation();
    const p = local(P, e), A = area(P); if (p.x > A.w || p.y > A.h) return;
    const v = P.S.main.coordinateToPrice(p.y); if (v == null) return;
    const price = +v.toFixed(dec(P)), h = hitAt(P, e), name = instShort(P.cfg.inst);
    const items = (h && LINE_ALERT.includes(h.d.type) ? `<div class="it" data-c="line"><span class="ic">⏰</span>Alerte sur cette ligne</div>` : '')
      + `<div class="it" data-c="alert"><span class="ic">⏰</span>Alerte ${esc(name)} à ${fmtP(P, price)}<span class="kb">Alt+A</span></div>`
      + `<div class="it" data-c="alertset"><span class="ic">⚙</span>Alerte avec réglages…</div>`
      + `<div class="it" data-c="hline"><span class="ic">─</span>Ligne horizontale à ${fmtP(P, price)}</div>`
      + (h ? `<div class="it" data-c="del"><span class="ic">🗑</span>Supprimer ce dessin</div>` : '')
      + `<div class="it" data-c="list"><span class="ic">☰</span>Toutes les alertes</div><div class="it" data-c="fit"><span class="ic">⟲</span>Recentrer le graphique</div>`;
    openPop({ getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) }, items, it => {
      const c = it.dataset.c;
      if (c === 'alert') quickAlert(P.cfg.inst, price);
      else if (c === 'line') quickAlert(P.cfg.inst, null, { drawId: h.d.id, drawKey: P.key });
      else if (c === 'alertset') openAlertForm({ inst: clone(P.cfg.inst), price });
      else if (c === 'hline') { const q = ptAt(P, p.x, p.y, false); const d = { id: uid(), type: 'hline', pts: [{ t: q ? q.t : P.times[P.times.length - 1], p: price }], color: '#e3b341', w: 1 }; snapshot(P.key); draws(P.key).push(d); saveWs(); sel = { P, d }; showObjBar(); }
      else if (c === 'del') { sel = { P, d: h.d }; delSel(); }
      else if (c === 'list') openAlerts();
      else if (c === 'fit') { P.chart.timeScale().resetTimeScale(); P.chart.priceScale('right', 0).applyOptions({ autoScale: true }); }
    });
  }
  const soundOptions = sel => Object.entries(SOUNDS).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>🔔 ${v[0]}</option>`).join('') + Object.values(CUSTOM).map(c => `<option value="${c.id}"${c.id === sel ? ' selected' : ''}>🎵 ${esc(c.name)}</option>`).join('') + '<option value="__add">＋ Ajouter un son perso…</option>';
  function openAlertForm(init = {}, edit) {
    const a = Object.assign({ cond: 'cross', repeat: 'once', sound: prefs.sound || 'cloche', vol: prefs.vol ?? 0.8, msg: '' }, init);
    if (a.price == null && !a.drawId) { const P = panes.find(Q => instKey(Q.cfg.inst) === instKey(a.inst) && Q.candles.length); a.price = P ? P.candles[P.candles.length - 1].close : ''; }
    const d = a.drawId ? findDraw(a) : null;
    openDlg(`<div class="dh">⏰ ${edit ? 'Modifier l\'alerte' : 'Nouvelle alerte'} — ${esc(instName(a.inst))}<span class="x">✕</span></div><div class="body">
      <div class="row"><label>Condition</label><select id="alC">${Object.entries(COND).map(([k, v]) => `<option value="${k}"${k === a.cond ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      ${d ? `<div class="row"><label>Ligne</label><span>${esc(TOOLS[d.type].name)} (suit la ligne si tu la déplaces)</span></div>` : `<div class="row"><label>Prix</label><input type="number" step="any" id="alP" value="${esc(a.price)}"></div>`}
      <div class="row"><label>Déclenchement</label><select id="alR"><option value="once"${a.repeat === 'once' ? ' selected' : ''}>Une seule fois</option><option value="every"${a.repeat === 'every' ? ' selected' : ''}>À chaque fois (max 1/min)</option></select></div>
      <div class="row"><label>Message</label><input type="text" id="alM" value="${esc(a.msg)}" placeholder="facultatif" style="width:240px"></div>
      <div class="row"><label>Son</label><select id="alS">${soundOptions(a.sound)}</select><button class="btn" id="alT" title="Écouter">▶</button></div>
      <div class="row"><label>Volume</label><input type="range" id="alV" min="0" max="1" step="0.05" value="${a.vol}" style="width:160px"></div>
      <input type="file" id="alF" accept="audio/*" style="display:none">
      <small style="color:var(--sc-mute)">L'alerte sonne tant que le site est ouvert dans ce navigateur (n'importe quel onglet du site). Une notification Windows s'affiche aussi si tu l'autorises.</small>
      </div><div class="foot">${edit ? '<button class="btn" data-x="del">Supprimer</button>' : ''}<button class="btn p" data-x="ok">${edit ? 'Enregistrer' : 'Créer l\'alerte'}</button></div>`);
    const S = $('#alS'), F = $('#alF');
    S.onchange = () => { if (S.value === '__add') F.click(); };
    F.onchange = async () => {
      const f = F.files[0]; if (!f) return;
      if (f.size > 3e6) { toast('Son trop lourd (3 Mo maximum)'); return; }
      const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
      const c = { id: 'c_' + uid(), name: f.name.replace(/\.[^.]+$/, ''), data }; CUSTOM[c.id] = c; await DB.put('sounds', c.id, c);
      S.innerHTML = soundOptions(c.id); playSound(c.id, +$('#alV').value);
    };
    $('#alT').onclick = () => { if (S.value !== '__add') playSound(S.value, +$('#alV').value); };
    dlgIn.querySelector('.foot').onclick = e => {
      const x = e.target.dataset.x; if (!x) return;
      if (x === 'del') { ALERTS = ALERTS.filter(z => z.id !== edit.id); saveAlerts(); closeDlg(); return; }
      if (S.value === '__add') return toast('Choisis un son');
      const o = edit || { id: uid(), created: Date.now() };
      Object.assign(o, { inst: a.inst, drawId: a.drawId || null, drawKey: a.drawKey || null, cond: $('#alC').value, repeat: $('#alR').value, msg: $('#alM').value.trim(), sound: S.value, vol: +$('#alV').value, active: true, lastP: null });
      if (!a.drawId) { if (!$('#alP').value || !isFinite(+$('#alP').value)) return toast('Indique un prix'); o.price = +$('#alP').value; }
      if (!edit) ALERTS.push(o);
      prefs.sound = o.sound; prefs.vol = o.vol; savePrefs(); saveAlerts(); closeDlg();
      try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (er) { }
      toast('⏰ Alerte enregistrée');
    };
  }
  function openAlerts() {
    const row = a => `<div class="it" data-al="${a.id}"><span>${a.active ? '🟢' : '⚪'} <b>${esc(instShort(a.inst))}</b> ${COND[a.cond].toLowerCase()} ${fmtV(alertPrice(a))}${a.drawId ? ' <small>(ligne)</small>' : ''}${a.msg ? ' — ' + esc(a.msg) : ''}</span><span><small>${(SOUNDS[a.sound] || [((CUSTOM[a.sound] || {}).name || '?')])[0]}${a.count ? ' · ' + a.count + '×' : ''}</small> <span data-ad="tog" title="Activer / suspendre" style="cursor:pointer">${a.active ? '⏸' : '▶'}</span> <span data-ad="del" title="Supprimer" style="cursor:pointer">🗑</span></span></div>`;
    openDlg(`<div class="dh">⏰ Alertes de prix<span class="x">✕</span></div>
      <div class="list" id="alL" style="padding:8px">${ALERTS.map(row).join('') || '<div class="it"><small>Aucune alerte. Crée-en une ci-dessous, avec Alt+A sur un graphique, ou avec ⏰ sur une ligne tracée.</small></div>'}</div>
      <div style="padding:4px 14px;color:var(--sc-mute);font-size:12px">Journal (dernières alertes déclenchées)</div>
      <div class="list" style="padding:0 8px 8px;max-height:160px">${ALOG.slice(0, 30).map(l => `<div class="it"><small>${new Date(l.t).toLocaleString('fr-FR')}</small><span>${esc(l.msg)} — ${l.price}</span></div>`).join('') || '<div class="it"><small>Rien pour l\'instant</small></div>'}</div>
      <div class="foot"><button class="btn" data-x="clearlog">Vider le journal</button><button class="btn p" data-x="new">＋ Nouvelle alerte sur ${esc(instShort(P0().cfg.inst))}</button></div>`);
    $('#alL').onclick = e => {
      const it = e.target.closest('[data-al]'); if (!it) return; const a = ALERTS.find(z => z.id === it.dataset.al), t = e.target.dataset.ad;
      if (!a) return;
      if (t === 'del') { ALERTS = ALERTS.filter(z => z !== a); saveAlerts(); return openAlerts(); }
      if (t === 'tog') { a.active = !a.active; a.lastP = null; saveAlerts(); return openAlerts(); }
      openAlertForm(a, a);
    };
    dlgIn.querySelector('.foot').onclick = e => { const x = e.target.dataset.x; if (x === 'new') openAlertForm({ inst: clone(P0().cfg.inst) }); if (x === 'clearlog') { ALOG = []; ls.set('gf_alert_log', ALOG); openAlerts(); } };
  }

  // ------------------------------------------------------------------ clavier (uniquement onglet affiché, hors champs de saisie)
  document.addEventListener('keydown', e => {
    if (!WS || !root.classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || dlg.style.display === 'flex' || askEl.style.display === 'flex') return;
    const k = e.key.toLowerCase();
    if (RP.on && e.key === ' ') { e.preventDefault(); return replayPlay(); }
    if (RP.on && e.key === 'ArrowRight') { e.preventDefault(); replayPause(); return replayStep(); }
    if ((RP.on || RP.pick) && e.key === 'Escape' && !creating && !sel) return replayExit();
    if (e.key === 'Escape') { if (creating && TOOLS[creating.d.type].n === -1 && creating.d.pts.length > 2) { creating.d.pts.pop(); return finish(); } setTool('cross'); sel = null; showObjBar(); closePop(); }
    else if (e.key === 'Enter' && creating && TOOLS[creating.d.type].n === -1) { creating.d.pts.pop(); finish(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { delSel(); e.preventDefault(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'z') { doUndo(); e.preventDefault(); }
    else if (e.altKey && k === 'a') { e.preventDefault(); const P = P0(); quickAlert(P.cfg.inst, P.hoverPrice ?? (P.candles.length ? P.candles[P.candles.length - 1].close : null)); }
    else if (e.altKey) { const m = e.shiftKey ? { r: 'rect' } : { t: 'trend', h: 'hline', v: 'vline', f: 'fib', l: 'long', s: 'short', x: 'text', c: 'crossline', j: 'hray' }; if (m[k]) { setTool(m[k]); e.preventDefault(); } }
    else if (!e.ctrlKey && !e.metaKey && /^[a-z0-9]$/i.test(e.key)) { openSearch('pane', e.key); e.preventDefault(); }
  });

  // ------------------------------------------------------------------ hauteur : l'onglet remplit la fenêtre, sans le bandeau d'avertissement
  function fit() { if (!root.classList.contains('on') || document.fullscreenElement) return; const top = root.getBoundingClientRect().top + scrollY; root.style.height = Math.max(460, innerHeight - top - 4) + 'px'; }
  addEventListener('resize', () => { fit(); placeObjBar(); });
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => { document.body.classList.toggle('gf-charts', b.dataset.t === 'charts'); setTimeout(() => { fit(); if (b.dataset.t === 'charts') start(); }, 0); }));

  // ------------------------------------------------------------------ démarrage (au premier affichage de l'onglet)
  async function loadLW() {
    const code = await (await fetch(LW_URL)).text();
    // exécution synchrone : on récupère la v5 puis on remet la v4 de l'onglet Direct (rien ne peut s'exécuter entre les deux)
    const v4 = window.LightweightCharts;
    let v5;
    try { new Function(code)(); v5 = window.LightweightCharts; } finally { window.LightweightCharts = v4; }
    if (!v5 || !v5.LineSeries) throw new Error('bibliothèque graphique non chargée');
    return v5;
  }
  async function loadWorkspaces() {
    WSLIST = (await DB.all('ws')) || [];
    (await DB.all('scripts') || []).forEach(s => SCRIPTS[s.id] = s);
    if (!WSLIST.length) {   // première fois : on reprend l'ancien onglet (réglages + dessins)
      const w = newWs('Principale'), old = ls.get('gf_charts_cfg', null);
      if (old && old.panes) {
        w.layout = { '1': '1', '2h': '2h', '2v': '2v', '3': '3l', '4': '4', '6': '6' }[old.layout] || '1';
        old.panes.forEach((p, i) => { if (!w.panes[i]) return; w.panes[i].inst = p.symbol ? { kind: 'mt5', sym: p.symbol } : { kind: 'site', id: p.market || 'gold' }; w.panes[i].tf = p.tf || '15m'; w.panes[i].src = p.src || 'auto'; w.panes[i].type = p.type || 'candles'; });
        Object.assign(w.sync, old.sync || {});
      }
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('gf_draw_')) { let key = k.slice(8); if (key.startsWith('sym_')) key = 'mt5:' + key.slice(4); w.draws[key] = ls.get(k, []).map(d => d.type === 'measure' ? Object.assign(d, { type: 'dprange' }) : d); } }
      await DB.put('ws', w.id, w); WSLIST = [w];
    }
    WSLIST.forEach(w => {
      while (w.panes.length < 8) w.panes.push(defPane());
      w.panes.forEach(p => (p.inds || []).forEach(i => { if (!i.uid) i.uid = uid(); }));   // chaque indicateur a son identifiant (hauteur de fenêtre gardée)
      if (!w.noAutoInd) {   // une seule fois : on retire Volume + EMA 20/50 ajoutés automatiquement (s'ils n'ont pas été modifiés)
        w.panes.forEach(p => { p.inds = (p.inds || []).filter(i => !((i.id === 'volume' && !Object.keys(i.inputs || {}).length && !i.colors) || (i.id === 'ema' && ((i.inputs || {}).len === 20 || (i.inputs || {}).len === 50) && Object.keys(i.inputs || {}).length === 1 && JSON.stringify(i.colors) === JSON.stringify([(i.inputs.len === 20 ? '#2962ff' : '#ff9800')])))); });
        w.noAutoInd = true;
      }
      for (const k of Object.keys(w.draws || {})) { const m = k.match(/^(mt5|binance|yahoo):(.+)$/); if (!m) continue; const nk = drawKeyOf({ kind: m[1], sym: m[2] }); if (nk !== k) { w.draws[nk] = (w.draws[nk] || []).concat(w.draws[k]); delete w.draws[k]; } }
    });
    WS = WSLIST.find(x => x.id === ls.get('gf_station_ws', '')) || WSLIST[0];
    if (!WATCH) { WATCH = defaultWatch(); ls.set('gf_watch', WATCH); }
  }
  let started = false;
  async function start() {
    if (started) { panes.forEach(P => P.visible && resize(P)); refreshWatch(true); return; }
    started = true;
    grid.innerHTML = '<div style="padding:30px;color:var(--sc-mute)">Chargement de la station graphique…</div>';
    try { const st = await getJ('/api/ia/status', 8000).catch(() => ({})); ROLE = st.role || 'owner'; } catch (e) { }
    await relayCheck(); setInterval(relayCheck, 60000);
    setTimeout(refreshQuotes, 2500);   // cours des onglets
    if (ROLE === 'owner') $('#scPcBtn').style.display = '';
    try { [LW] = await Promise.all([loadLW(), loadWorkspaces()]); }
    catch (e) { grid.innerHTML = `<div style="padding:30px;color:#f23645">Impossible de charger la station : ${esc(e.message)}</div>`; started = false; return; }
    grid.innerHTML = '';
    applyThemeCss();
    for (let i = 0; i < 8; i++) { const P = makePane(i); panes.push(P); grid.appendChild(P.el); P.key = paneKey(P); }
    setTool('cross'); setLayout(WS.layout); renderLeft();
    window.__gfStation = { panes, home: () => HOME, ws: () => WS, flux: () => ({ tunnel: RELAY.tunnel, tunnelKeys: TUN.ks, binance: BWS.ks, binanceOpen: !!(BWS.ws && BWS.ws.readyState === 1), mt5: Object.keys(FLUX.es).map(k => k + ' ' + FLUX.es[k].ks) }) };   // inspection (console du navigateur)
    checkMt5(); setInterval(() => { if (root.classList.contains('on')) checkMt5(); }, 30000);
    refreshWatch(true); saveAlerts();
    window.addEventListener('beforeunload', () => { if (WS) DB.put('ws', WS.id, clone(WS)); });
  }
})();
