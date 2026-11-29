// Gold_finger — journal : trades du robot (capture + explication) et trades perso (captures + texte).
// Tout reste dans CE navigateur (IndexedDB, assez grand pour des centaines de captures) ; Exporter / Importer = sauvegarde.
(function (G) {
  'use strict';
  const DB = 'goldfinger_journal';
  let dbP = null;
  function db() {
    if (!dbP) dbP = new Promise((ok, ko) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { const d = r.result; for (const s of ['shots', 'perso', 'notes']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); };
      r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
    });
    return dbP;
  }
  const tx = async (store, mode, fn) => { const d = await db(); return new Promise((ok, ko) => { const t = d.transaction(store, mode), s = t.objectStore(store); const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }); };
  const get = (s, id) => tx(s, 'readonly', st => st.get(id));
  const put = (s, v) => tx(s, 'readwrite', st => st.put(v));
  const del = (s, id) => tx(s, 'readwrite', st => st.delete(id));
  const all = s => tx(s, 'readonly', st => st.getAll());

  // ---------------------------------------------------------------- capture d'un trade du robot
  // petit graphique caché (mêmes couleurs que le site) : bougies de l'unité du signal + niveaux fibo + repères
  async function snapshot(h, candles, phase) {
    if (!window.LightweightCharts || !candles || candles.length < 10) return null;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:-10000px;top:0;width:960px;height:500px';
    document.body.appendChild(box);
    try {
      const ch = LightweightCharts.createChart(box, { width: 960, height: 500,
        layout: { background: { type: 'solid', color: '#0e1116' }, textColor: '#c9d1d9' },
        grid: { vertLines: { color: '#1c2128' }, horzLines: { color: '#1c2128' } },
        timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 6 }, rightPriceScale: { borderColor: '#262d36' } });
      const s = ch.addCandlestickSeries({ upColor: '#3fb950', downColor: '#f85149', wickUpColor: '#3fb950', wickDownColor: '#f85149', borderVisible: false,
        priceFormat: { type: 'price', precision: h.dec, minMove: Math.pow(10, -h.dec) } });
      const t0 = h.t0, i0 = Math.max(0, candles.findIndex(k => k.time >= t0) - 25);
      const endT = phase === 'exit' && h.endT ? h.endT / 1000 : Infinity;
      let i1 = candles.length; if (endT !== Infinity) { i1 = candles.findIndex(k => k.time > endT + 3 * h.tfMs / 1000); if (i1 < 0) i1 = candles.length; }
      const data = candles.slice(i0, i1);
      s.setData(data.map(k => ({ time: k.time, open: k.open, high: k.high, low: k.low, close: k.close })));
      const L = (p, c, t, st = 2, w = 1) => s.createPriceLine({ price: p, color: c, lineWidth: w, lineStyle: st, axisLabelVisible: true, title: t });
      L(h.p0, '#f85149', '0 · SL', 0, 2); L(h.entry, '#e3b341', '0,5 · entrée', 0, 2); L(h.p1, '#3fb950', '1 · TP1'); L(h.tp2, '#3fb950', 'TP2 (1:2)');
      L(h.p1 + (h.p0 - h.p1) * 0.382, '#6e7681', '0,382', 3); L(h.p1 + (h.p0 - h.p1) * 0.618, '#6e7681', '0,618', 3);
      if (phase === 'exit' && h.exit != null) L(h.exit, '#d2a8ff', `sortie ${h.r >= 0 ? '+' : ''}${h.r} R`, 0, 2);
      const sell = h.dir === 'SELL', near = t => { let b = data[0].time; for (const k of data) if (k.time <= t) b = k.time; return b; };
      if (h.pHp != null) L(h.pHp, '#6e7681', 'départ jambe préc.', 1);
      const mk = [{ time: near(h.t0), position: sell ? 'aboveBar' : 'belowBar', color: '#f85149', shape: sell ? 'arrowDown' : 'arrowUp', text: '0 départ' },
        { time: near(h.tBrk), position: sell ? 'belowBar' : 'aboveBar', color: '#8b949e', shape: 'circle', text: h.tHp ? 'pullback ✓' + (h.choch ? ' CHoCH' : h.bos ? ' BOS' : '') : (h.choch ? 'CHoCH' : 'BOS') },
        { time: near(h.t1), position: sell ? 'belowBar' : 'aboveBar', color: '#3fb950', shape: 'circle', text: '1 bout' }];
      if (h.tConf) mk.push({ time: near(h.tConf), position: sell ? 'belowBar' : 'aboveBar', color: '#e3b341', shape: 'square', text: 'correction ✓' });
      if (h.fillT) mk.push({ time: near(h.fillT / 1000), position: sell ? 'aboveBar' : 'belowBar', color: '#e3b341', shape: sell ? 'arrowDown' : 'arrowUp', text: 'entrée' });
      if (phase === 'exit' && h.endT) mk.push({ time: near(h.endT / 1000), position: 'aboveBar', color: '#d2a8ff', shape: 'square', text: 'fin' });
      mk.sort((a, b) => a.time - b.time); s.setMarkers(mk);
      ch.timeScale().fitContent();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const url = ch.takeScreenshot().toDataURL('image/jpeg', 0.85);
      ch.remove();
      return url;
    } catch (e) { return null; } finally { box.remove(); }
  }
  async function saveShot(h, candles, phase) {
    const url = await snapshot(h, candles, phase);
    if (!url) return;
    const cur = (await get('shots', h.id).catch(() => null)) || { id: h.id };
    cur[phase] = url; await put('shots', cur).catch(() => { });
  }

  // ---------------------------------------------------------------- explication d'un trade du robot
  const TFN = { '15m': 'M15', '1h': 'H1', '4h': 'H4', '1d': 'D1' };
  function explain(h, m) {
    const f = x => x == null ? '—' : (+x).toFixed(h.dec), p = (a, b) => Math.round(Math.abs(a - b) / m.pip), u = m.pipName;
    const sell = h.dir === 'SELL', d = t => new Date(t * 1000).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const L = [];
    L.push(`<b>Pourquoi ce ${sell ? 'SELL' : 'BUY'} en ${TFN[h.tf]} ?</b>`);
    L.push(`1. <b>Impulsion ${sell ? 'baissière' : 'haussière'}</b> : départ (0) à ${f(h.p0)} le ${d(h.t0)}, bout (1) à ${f(h.p1)} le ${d(h.t1)} — ${p(h.p0, h.p1)} ${u} en ${h.legBars} bougies, soit ${(h.range / h.atr).toFixed(1)} ATR (minimum demandé : ${Methode.MIN_ATR} ATR).`);
    if (h.tHp) L.push(`2. <b>Premier pullback vérifié</b> : ${sell ? 'baisse' : 'hausse'} depuis ${f(h.pHp)} (${d(h.tHp)}) jusqu'à ${f(h.brkLevel)} (${d(h.tLp)}), pullback jusqu'au 0 sans dépasser ${f(h.pHp)}, puis ${f(h.brkLevel)} cassé le ${d(h.tBrk)} → le mouvement est confirmé, on trade la correction suivante.`
      + ` <span class="mute">Remarque structure : ${h.choch ? '<b>CHoCH</b> pendant l\'impulsion' : h.bos ? '<b>BOS</b> pendant l\'impulsion' : 'pas de BOS ni de CHoCH sur la structure à 3 bougies'} (pas une condition).</span>`);
    else L.push(`2. <b>Cassure</b> : ${f(h.brkLevel)} cassé le ${d(h.tBrk)}${h.choch ? ' (CHoCH)' : ' (BOS)'}.`);
    L.push(`3. <b>Correction confirmée</b> ${h.confBy === 'clôture' ? `par la clôture d'une bougie ${sell ? 'haussière' : 'baissière'} ${TFN[h.tf]} le ${d(h.tConf)}` : `en avance par la petite unité (${h.tf === '1h' ? 'M5' : 'M1'}) qui a cassé son dernier petit ${sell ? 'sommet' : 'creux'} le ${d(h.tConf)}`}.`);
    L.push(`4. <b>Niveaux</b> (fibo de l'impulsion) : entrée à 0,5 = ${f(h.entry)} · SL au 0 = ${f(h.sl)} (${p(h.entry, h.sl)} ${u}) · TP1 au 1 = ${f(h.tp1)} (${p(h.entry, h.tp1)} ${u}, RR 1:1) · TP2 = ${f(h.tp2)} (${p(h.entry, h.tp2)} ${u}, RR 1:2) · TP3 dynamique (repère RR 1:3 : ${f(h.tp3ref)}).`);
    L.push(`5. <b>Gestion</b> : TP1 → SL à l'entrée (BE) ; TP2 → SL au TP1 ; ensuite stop suiveur à ${Methode.TRAIL_K} ATR de l'extrême, resserré à ${Methode.TRAIL_WEAK_K} ATR si le mouvement faiblit (divergence RSI/MACD, CHoCH contraire, OB opposé, grosse bougie contraire).`);
    const e = h.eval || { plus: [], why: [], block: [] };
    if (h.state === 'SKIP') L.push(`<b class="neg">Non exécuté</b> : ${e.block.join(' ; ')}.`);
    else L.push(`<b>Contradictions vérifiées</b> : divergence RSI, divergence MACD, OB opposé entre l'entrée et le TP1 → aucune.`);
    if (e.plus.length) L.push(`<b class="pos">Pour</b> : ${e.plus.join(' ; ')}.`);
    if (e.why.length) L.push(`<b class="mute">À noter</b> : ${e.why.join(' ; ')}.`);
    L.push(`<b>Confiance ${h.conf} %</b> <span class="mute">(base 60, ± tendances ${(h.htf || []).map(x => TFN[x.tf] + ' ' + x.trend.toLowerCase()).join(', ')}, CHoCH, force de l'impulsion, OB, score multi-facteurs — indicatif, pas mesuré)</span>.`);
    return L.join('<br>');
  }

  const fileToUrl = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(f); });
  // réduit une capture collée / ajoutée (max 1600 px de large, JPEG) pour ne pas remplir le navigateur
  async function shrink(url) {
    const img = new Image(); img.src = url; await img.decode().catch(() => { });
    if (!img.width) return url;
    const k = Math.min(1, 1600 / img.width), cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.85);
  }

  async function exportAll(robot) {
    const data = { app: 'gold_finger_journal', v: 1, at: new Date().toISOString(), robot, shots: await all('shots'), perso: await all('perso'), notes: await all('notes') };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `journal_gold_finger_${data.at.slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function importAll(file) {
    const j = JSON.parse(await file.text());
    if (j.app !== 'gold_finger_journal') throw new Error('ce fichier n\'est pas une sauvegarde du journal');
    for (const s of ['shots', 'perso', 'notes']) for (const v of j[s] || []) if (v && v.id) await put(s, v);
    return j.robot || {};
  }

  G.Journal = { get, put, del, all, saveShot, explain, fileToUrl, shrink, exportAll, importAll };
})(window);
