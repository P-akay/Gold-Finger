// Gold_finger — onglet Graphiques : « Mes indicateurs » = conversion des 4 scripts Pine de l'utilisateur
//   1. RSI + Divergences        2. MACD + Divergences        3. Oscillator Matrix (propre)
//   4. Price Action Concepts [LuxAlgo] (structure BOS/CHoCH, order blocks volumétriques, FVG, EQH/EQL,
//      premium/discount, scanner MTF, zones de retournement, Neo Cloud, couleur des bougies MACD)
// Format renvoyé en plus des courbes : segs (segments en sous-fenêtre), marks (flèches / étiquettes),
// objs (lignes, boîtes, étiquettes, tableau sur le prix), fills (zones remplies), barColors (couleur des bougies).
(function (G) {
  'use strict';
  if (!G.GFSInd) return;
  const { ta } = G.GFSInd, IND = G.GFSInd.list;
  const ok = v => v != null && !isNaN(v);
  const N = n => new Array(n).fill(null);
  const rgba = (c, a) => { const n = parseInt(c.slice(1, 7), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  // pivots façon Pine : la valeur apparaît sur la bougie de CONFIRMATION (pivot + R bougies)
  function pivot(src, L, R, high) {
    const o = N(src.length);
    for (let i = L + R; i < src.length; i++) {
      const c = i - R, v = src[c]; if (!ok(v)) continue;
      let good = true;
      for (let k = 1; k <= L && good; k++) { const x = src[c - k]; if (!ok(x) || (high ? x >= v : x <= v)) good = false; }
      for (let k = 1; k <= R && good; k++) { const x = src[c + k]; if (!ok(x) || (high ? x > v : x < v)) good = false; }
      if (good) o[i] = v;
    }
    return o;
  }
  // divergences classiques / cachées entre un oscillateur et le prix (même logique que tes scripts)
  function divergences(D, osc, P) {
    const segs = [], marks = [], R = +P.divRight, pl = pivot(osc, +P.divLeft, R, false), ph = pivot(osc, +P.divLeft, R, true);
    let lastL = null, lastH = null;
    for (let i = 0; i < osc.length; i++) {
      const j = i - R;
      if (ok(pl[i])) {
        if (lastL != null) {
          const since = i - lastL - 1, pj = lastL - R, inL = since >= +P.divMin && since <= +P.divMax;
          if (inL && P.showDiv && osc[j] > osc[pj] && D.l[j] < D.l[pj]) { segs.push({ i1: pj, v1: osc[pj], i2: j, v2: osc[j], c: P.bullCol }); marks.push({ i: j, pos: 'below', shape: 'arrowUp', c: P.bullCol, text: 'Div ▲' }); }
          if (inL && P.showHidden && osc[j] < osc[pj] && D.l[j] > D.l[pj]) { segs.push({ i1: pj, v1: osc[pj], i2: j, v2: osc[j], c: P.bullCol, dash: true }); marks.push({ i: j, pos: 'below', shape: 'arrowUp', c: P.bullCol, text: 'cachée ▲' }); }
        }
        lastL = i;
      }
      if (ok(ph[i])) {
        if (lastH != null) {
          const since = i - lastH - 1, pj = lastH - R, inH = since >= +P.divMin && since <= +P.divMax;
          if (inH && P.showDiv && osc[j] < osc[pj] && D.h[j] > D.h[pj]) { segs.push({ i1: pj, v1: osc[pj], i2: j, v2: osc[j], c: P.bearCol }); marks.push({ i: j, pos: 'above', shape: 'arrowDown', c: P.bearCol, text: 'Div ▼' }); }
          if (inH && P.showHidden && osc[j] > osc[pj] && D.h[j] < D.h[pj]) { segs.push({ i1: pj, v1: osc[pj], i2: j, v2: osc[j], c: P.bearCol, dash: true }); marks.push({ i: j, pos: 'above', shape: 'arrowDown', c: P.bearCol, text: 'cachée ▼' }); }
        }
        lastH = i;
      }
    }
    return { segs, marks };
  }
  const B = (k, l, d) => ({ k, l, d });
  const O = (k, l, d, opts) => ({ k, l, d, opts });
  const DIV_IN = [B('showDiv', 'Divergences classiques', true), B('showHidden', 'Divergences cachées (continuation)', false), B('divLeft', 'Pivot : bougies à gauche', 5), B('divRight', 'Pivot : bougies à droite (= retard de confirmation)', 5), B('divMin', 'Écart min entre 2 pivots (bougies)', 5), B('divMax', 'Écart max entre 2 pivots (bougies)', 60), B('bullCol', 'Couleur haussière', '#00e676'), B('bearCol', 'Couleur baissière', '#ff1744')];
  const srcOf = (D, s) => ({ close: D.c, open: D.o, high: D.h, low: D.l, hl2: D.hl2, hlc3: D.hlc3, ohlc4: D.ohlc4 }[s] || D.c);
  const SRC = O('src', 'Source', 'close', ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4']);

  // ================================================================== 1. RSI + Divergences
  IND.my_rsi = {
    name: 'RSI + Divergences', cat: 'Mes indicateurs', o: false,
    inputs: [B('len', 'Longueur', 14), SRC, B('ob', 'Surachat', 70), B('os', 'Survente', 30), ...DIV_IN, B('showArrow', 'Flèches de sortie de surachat / survente', true)],
    calc(D, P) {
      const r = ta.rsi(srcOf(D, P.src), +P.len), dv = divergences(D, r, P);
      if (P.showArrow) r.forEach((x, i) => { if (!i || !ok(x) || !ok(r[i - 1])) return; if (r[i - 1] <= P.os && x > P.os) dv.marks.push({ i, pos: 'below', shape: 'arrowUp', c: P.bullCol }); if (r[i - 1] >= P.ob && x < P.ob) dv.marks.push({ i, pos: 'above', shape: 'arrowDown', c: P.bearCol }); });
      return { plots: [{ n: 'RSI', d: r, c: '#9c27b0', w: 2, colors: r.map(x => !ok(x) ? null : x >= P.ob ? '#f44336' : x <= P.os ? '#4caf50' : '#9c27b0') }], levels: [+P.ob, 50, +P.os], range: [0, 100], segs: dv.segs, marks: dv.marks };
    },
  };

  // ================================================================== 2. MACD + Divergences
  IND.my_macd = {
    name: 'MACD + Divergences', cat: 'Mes indicateurs', o: false,
    inputs: [SRC, B('fast', 'Rapide', 12), B('slow', 'Lente', 26), B('sig', 'Signal', 9), O('oscT', 'Type de moyenne (oscillateur)', 'EMA', ['EMA', 'SMA']), O('sigT', 'Type de moyenne (signal)', 'EMA', ['EMA', 'SMA']),
      B('showHist', 'Afficher l\'histogramme', true), B('showLine', 'Afficher la ligne MACD', true), B('showSig', 'Afficher la ligne de signal', true), ...DIV_IN, B('showX', 'Points de croisement MACD / signal', true)],
    calc(D, P) {
      const s = srcOf(D, P.src), ma = (x, n, t) => t === 'SMA' ? ta.sma(x, n) : ta.ema(x, n);
      const fa = ma(s, +P.fast, P.oscT), sl = ma(s, +P.slow, P.oscT), m = fa.map((x, i) => ok(x) && ok(sl[i]) ? x - sl[i] : null), g = ma(m, +P.sig, P.sigT), h = m.map((x, i) => ok(x) && ok(g[i]) ? x - g[i] : null);
      const dv = divergences(D, m, P), xu = N(m.length), xd = N(m.length);
      if (P.showX) m.forEach((x, i) => { if (!i || !ok(x) || !ok(g[i]) || !ok(m[i - 1]) || !ok(g[i - 1])) return; if (m[i - 1] <= g[i - 1] && x > g[i]) xu[i] = x; if (m[i - 1] >= g[i - 1] && x < g[i]) xd[i] = x; });
      return {
        plots: [
          { n: 'Histogramme', d: P.showHist ? h : N(h.length), t: 'hist', colors: h.map((x, i) => !ok(x) ? null : x >= 0 ? (x > (h[i - 1] ?? 0) ? '#26a69a' : '#b2dfdb') : (x > (h[i - 1] ?? 0) ? '#ffcdd2' : '#ff5252')) },
          { n: 'MACD', d: P.showLine ? m : N(m.length), c: '#0c4ae7' }, { n: 'Signal', d: P.showSig ? g : N(g.length), c: '#ff6d00' },
          { n: 'Croisement haussier', d: xu, c: P.bullCol, t: 'dots', r: 4 }, { n: 'Croisement baissier', d: xd, c: P.bearCol, t: 'dots', r: 4 },
        ], levels: [0], segs: dv.segs, marks: dv.marks,
      };
    },
  };

  // ================================================================== 3. Oscillator Matrix (propre)
  function mfi(src, vol, n) {
    const ch = ta.change(src), up = ta.sum(src.map((x, i) => ok(ch[i]) && ch[i] > 0 ? x * (vol[i] || 0) : 0), n), dn = ta.sum(src.map((x, i) => ok(ch[i]) && ch[i] < 0 ? x * (vol[i] || 0) : 0), n);
    return up.map((u, i) => ok(u) && ok(dn[i]) ? (dn[i] === 0 ? 100 : 100 - 100 / (1 + u / dn[i])) : null);
  }
  IND.my_oscm = {
    name: 'Oscillator Matrix (propre)', cat: 'Mes indicateurs', o: false,
    inputs: [B('dW', 'Afficher la Hyper Wave', true), B('mL', 'Longueur Hyper Wave', 7), O('sT', 'Signal', 'SMA', ['SMA', 'EMA']), B('sL', 'Lissage', 3), B('fCSS', 'Couleur haussière', '#51B155'), B('sCSS', 'Couleur baissière', '#80828D'),
      B('dvT', 'Sensibilité des divergences', 20), B('sDiv', 'Afficher les divergences', true), B('blDv', 'Divergence haussière', '#2962ff'), B('brDv', 'Divergence baissière', '#f23645'),
      B('Smf', 'Afficher le Money Flow', true), B('mfL', 'Longueur Money Flow', 35), B('mfS', 'Lissage Money Flow', 6), B('mfBL', 'Money Flow haussier', '#089981'), B('mfBR', 'Money Flow baissier', '#f23645'),
      B('sCNB', 'Zones de confluence (haut / bas)', true), B('rsS', 'Afficher les retournements', true), O('rsF', 'Facteur de retournement', 4, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])],
    calc(D, P) {
      const n = D.c.length, mL = +P.mL, rsF = +P.rsF, mfL = +P.mfL;
      const hi = ta.highest(D.h, mL), lo = ta.lowest(D.l, mL), av = ta.sma(D.hl2, mL);
      const raw = D.c.map((c, i) => ok(hi[i]) && ok(av[i]) ? (hi[i] - lo[i] > 0 ? (c - (hi[i] + lo[i] + av[i]) / 3) / (hi[i] - lo[i]) * 100 : 0) : null);
      const sig = ta.ema(ta.linreg(raw, mL, 0), +P.sL), sgD = P.sT === 'SMA' ? ta.sma(sig, 2) : ta.ema(sig, 2);
      const m = ta.sma(mfi(D.hl2, D.v, mfL).map(x => ok(x) ? x - 50 : null), +P.mfS);
      // seuils du Money Flow (tableaux comme dans le script, erreur du seuil baissier corrigée)
      const blT = [], brT = [], blA = N(n), brA = N(n), avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
      for (let i = 0; i < n; i++) {
        const v = m[i], lag = m[i - mfL];
        if (ok(v) && v > 0) { if (brT.length > 1) brT.pop(); if (blT.length > mfL) blT.pop(); const a = avg(blT); blT.unshift(a == null || v > a ? v : (ok(lag) && lag > 0 ? lag : v)); }
        else if (ok(v) && v < 0) { if (blT.length > 1) blT.pop(); if (brT.length > mfL) brT.pop(); const a = avg(brT); brT.unshift(a == null || v < a ? v : (ok(lag) && lag < 0 ? lag : v)); }
        blA[i] = avg(blT); brA[i] = avg(brT);
      }
      const blM = m.map((v, i) => ok(v) && v > 0 && v > (blA[i] ?? 1e10) ? v - 10 : 0), brM = m.map((v, i) => ok(v) && v < 0 && v < (brA[i] ?? -1e10) ? v + 10 : 0);
      // retournements (volume)
      const vMA = ta.sma(D.v, 7), vRsi = ta.rsi(vMA, 7).map(x => ok(x) ? x - 50 : null), mj = N(n), mn = N(n), mjU = N(n), mjD = N(n), mnU = N(n), mnD = N(n);
      for (let i = 0; i < n - 1; i++) {   // la dernière bougie n'est pas clôturée
        if (!ok(vMA[i]) || !ok(sig[i])) continue;
        const tMj = D.v[i] > vMA[i] * (rsF !== 10 ? 1 + rsF / 10 : 2), tMn = D.v[i] > vMA[i] * (rsF !== 10 ? rsF / 10 : 2) && !tMj;
        if (tMj && sig[i] < -rsF && m[i] < (brA[i] ?? -1e10)) mjU[i] = -65;
        if (tMj && sig[i] > rsF && m[i] > (blA[i] ?? 1e10)) mjD[i] = 65;
        if (tMn && sig[i] < -20 && sig[i] < sgD[i] && vRsi[i] < -20) mnU[i] = -65;
        if (tMn && sig[i] > 20 && sig[i] > sgD[i] && vRsi[i] > 20) mnD[i] = 65;
      }
      void mj; void mn;
      // croisements + divergences de la Hyper Wave
      const xU = N(n), xD = N(n), segs = [];
      let dvN = null, dvSrc = null, dvP = null;
      for (let i = 1; i < n - 1; i++) {
        if (!ok(sig[i]) || !ok(sgD[i]) || !ok(sig[i - 1]) || !ok(sgD[i - 1])) continue;
        const up = sig[i - 1] <= sgD[i - 1] && sig[i] > sgD[i], dn = sig[i - 1] >= sgD[i - 1] && sig[i] < sgD[i];
        if (up) xU[i] = Math.min(sig[i], sgD[i]); if (dn) xD[i] = Math.max(sig[i], sgD[i]);
        if (!P.sDiv) continue;
        const mx = Math.max(sig[i], sgD[i], sig[i - 1], sgD[i - 1]), mnv = Math.min(sig[i], sgD[i], sig[i - 1], sgD[i - 1]);
        const mxid = mx === sig[i - 1] || mx === sgD[i - 1] ? 1 : 0, mnid = mnv === sig[i - 1] || mnv === sgD[i - 1] ? 1 : 0;
        if (sig[i] > +P.dvT && dn) {
          const s = Math.max(D.o[i - mxid], D.c[i - mxid]);
          if (dvSrc == null) { dvN = i - mxid; dvSrc = s; dvP = mx; }
          else if (s > dvSrc && !(sig[i - mxid] > dvP)) { segs.push({ i1: dvN, v1: dvP, i2: i - mxid, v2: mx, c: P.brDv }); dvN = dvSrc = dvP = null; }
          else { dvN = i - mxid; dvSrc = s; dvP = mx; }
        } else if (sig[i] < -P.dvT && up) {
          const s = Math.min(D.o[i - mnid], D.c[i - mnid]);
          if (dvSrc == null) { dvN = i - mnid; dvSrc = s; dvP = mnv; }
          else if (s < dvSrc && !(sig[i - mnid] < dvP)) { segs.push({ i1: dvN, v1: dvP, i2: i - mnid, v2: mnv, c: P.blDv }); dvN = dvSrc = dvP = null; }
          else { dvN = i - mnid; dvSrc = s; dvP = mnv; }
        }
      }
      const oscCol = sig.map((x, i) => ok(x) && ok(sgD[i]) && x > sgD[i] ? P.fCSS : P.sCSS), neutral = 'rgba(54,58,69,.6)';
      const cfUp = sig.map((x, i) => x > 0 && m[i] > 0 ? P.mfBL : x < 0 && m[i] < 0 ? neutral : rgba(P.mfBL, 0.4));
      const cfDn = sig.map((x, i) => x < 0 && m[i] < 0 ? P.mfBR : x > 0 && m[i] > 0 ? neutral : rgba(P.mfBR, 0.4));
      const E = N(n);
      return {
        plots: [
          { n: 'Hyper Wave', d: P.dW ? sig : E, c: P.fCSS, w: 2, colors: oscCol },
          { n: 'Signal', d: P.dW ? sgD : E, c: rgba(P.sCSS, 0.35), w: 1 },
          { n: 'Money Flow', d: P.Smf ? m : E, t: 'hist', colors: m.map(v => ok(v) ? rgba(v > 0 ? P.mfBL : P.mfBR, 0.45) : null) },
          { n: 'Money Flow fort +', d: P.Smf ? blM : E, t: 'hist', colors: blM.map(() => P.mfBL) },
          { n: 'Money Flow fort -', d: P.Smf ? brM : E, t: 'hist', colors: brM.map(() => P.mfBR) },
          { n: 'Seuil haussier', d: P.Smf ? blA.map((x, i) => m[i] > 0 ? x : null) : E, c: P.mfBL },
          { n: 'Seuil baissier', d: P.Smf ? brA.map((x, i) => m[i] < 0 ? x : null) : E, c: P.mfBR },
          { n: 'Confluence haut', d: P.sCNB ? D.c.map(() => 55) : E, c: P.mfBL, w: 3, colors: cfUp },
          { n: 'Confluence bas', d: P.sCNB ? D.c.map(() => -55) : E, c: P.mfBR, w: 3, colors: cfDn },
          { n: 'Croisement haussier', d: P.dW ? xU : E, c: P.fCSS, t: 'dots', r: 3 },
          { n: 'Croisement baissier', d: P.dW ? xD : E, c: P.sCSS, t: 'dots', r: 3 },
          { n: 'Retournement haussier', d: P.rsS ? mjU : E, c: '#089981', t: 'dots', r: 5 },
          { n: 'Retournement baissier', d: P.rsS ? mjD : E, c: '#f23645', t: 'dots', r: 5 },
          { n: 'Petit retournement haussier', d: P.rsS ? mnU : E, c: '#089981', t: 'dots', r: 2 },
          { n: 'Petit retournement baissier', d: P.rsS ? mnD : E, c: '#f23645', t: 'dots', r: 2 },
        ], levels: [20, 0, -20], segs,
      };
    },
  };

  // ================================================================== 4. Price Action Concepts [LuxAlgo] (+ overlays du script)
  const MS_OPTS = ['All', 'CHoCH', 'CHoCH+', 'BOS', 'None'];
  function structure(D, iLen, sLen, keep) {
    const n = D.c.length, iH = pivot(D.h, iLen, iLen, true), iL = pivot(D.l, iLen, iLen, false), sH = pivot(D.h, sLen, sLen, true), sL = pivot(D.l, sLen, sLen, false);
    const st = { up: { p: [], n: [], l: [] }, dn: { p: [], n: [], l: [] }, sup: { p: [], n: [], l: [] }, sdn: { p: [], n: [], l: [] } };
    let itrend = 0, trend = 0; const ev = [], hN = [], lN = [], hS = [], lS = [], itr = new Array(n).fill(0), str = new Array(n).fill(0);
    const cross = (i, lvl, up) => i > 0 && (up ? D.c[i] > lvl && D.c[i - 1] <= lvl : D.c[i] < lvl && D.c[i - 1] >= lvl);
    for (let i = 0; i < n; i++) {
      if (ok(iH[i])) { st.up.p.unshift(D.h[i - iLen]); st.up.l.unshift(D.h[i - iLen]); st.up.n.unshift(i - iLen); }
      else if (ok(iL[i])) { st.dn.p.unshift(D.l[i - iLen]); st.dn.l.unshift(D.l[i - iLen]); st.dn.n.unshift(i - iLen); }
      else if (ok(sL[i])) { st.sdn.p.unshift(D.l[i - sLen]); st.sdn.l.unshift(D.l[i - sLen]); st.sdn.n.unshift(i - sLen); }
      else if (ok(sH[i])) { st.sup.p.unshift(D.h[i - sLen]); st.sup.l.unshift(D.h[i - sLen]); st.sup.n.unshift(i - sLen); }
      const flags = { bull_ob: null, bear_ob: null, s_bull_ob: null, s_bear_ob: null };
      const step = (A, Bk, bull, swing) => {
        if (!(A.p.length > 0 && Bk.l.length > 1) || !cross(i, A.p[0], bull)) return;
        const tr = swing ? trend : itrend, choch = bull ? tr < 0 : tr > 0, plus = bull ? Bk.l[0] > Bk.l[1] : Bk.l[0] < Bk.l[1];
        const txt = !choch ? 'BOS' : plus ? 'CHoCH+' : 'CHoCH';
        if (keep) ev.push({ i, from: A.n[0], lvl: A.p[0], bull, swing, txt });
        flags[(swing ? 's_' : '') + (bull ? 'bull_ob' : 'bear_ob')] = txt;
        if (swing) trend = bull ? 1 : -1; else itrend = bull ? 1 : -1;
        A.n.length = 0; A.p.length = 0;
      };
      step(st.up, st.dn, true, false); step(st.dn, st.up, false, false); step(st.sup, st.sdn, true, true); step(st.sdn, st.sup, false, true);
      if (ok(iH[i])) hN.unshift(i - iLen); if (ok(iL[i])) lN.unshift(i - iLen); if (ok(sH[i])) hS.unshift(i - sLen); if (ok(sL[i])) lS.unshift(i - sLen);
      if (keep) keep(i, flags, { hN: hN[0] ?? i, lN: lN[0] ?? i, hS: hS[0] ?? i, lS: lS[0] ?? i });
      itr[i] = itrend; str[i] = trend;
    }
    return { ev, itrend, trend, itr, str };
  }
  function aggregate(D, sec) {
    const o = { o: [], h: [], l: [], c: [], v: [], t: [] };
    D.t.forEach((t, i) => { const b = sec >= 86400 ? Math.floor(t / 86400) * 86400 : Math.floor(t / sec) * sec, k = o.t.length - 1; if (k >= 0 && o.t[k] === b) { o.h[k] = Math.max(o.h[k], D.h[i]); o.l[k] = Math.min(o.l[k], D.l[i]); o.c[k] = D.c[i]; o.v[k] += D.v[i]; } else { o.t.push(b); o.o.push(D.o[i]); o.h.push(D.h[i]); o.l.push(D.l[i]); o.c.push(D.c[i]); o.v.push(D.v[i]); } });
    return o;
  }
  function supersmoother(src, len) {
    const a1 = Math.exp(-Math.SQRT2 * Math.PI / len), b1 = 2 * a1 * Math.cos(Math.SQRT2 * Math.PI / len), c3 = -a1 * a1, c2 = b1, c1 = 1 - c2 - c3, o = N(src.length);
    src.forEach((x, i) => { if (!ok(x)) return; const p1 = ok(o[i - 1]) ? o[i - 1] : (ok(src[i - 1]) ? src[i - 1] : x), p2 = ok(o[i - 2]) ? o[i - 2] : (ok(src[i - 2]) ? src[i - 2] : x); o[i] = c1 * x + c2 * p1 + c3 * p2; });
    return o;
  }
  function neoAvg(D, len, mult) {
    const atr = ta.atr(D.h, D.l, D.c, len), n = D.c.length, out = N(n); let upper = 0, lower = 0, os = 0, max = 0, min = 0, spt = 0, pSpt = null;
    for (let i = 0; i < n; i++) {
      if (!ok(atr[i])) continue;
      const a = atr[i] * mult, up = D.hl2[i] + a, dn = D.hl2[i] - a, src = D.c[i], prev = D.c[i - 1];
      upper = i && prev < upper ? Math.min(up, upper) : up; lower = i && prev > lower ? Math.max(dn, lower) : dn;
      os = src > upper ? 1 : src < lower ? 0 : os; spt = os === 1 ? lower : upper;
      const crossed = pSpt != null && ((prev <= pSpt && src > spt) || (prev >= pSpt && src < spt));
      max = crossed ? Math.max(src, max) : os === 1 ? Math.max(src, max) : spt; min = crossed ? Math.min(src, min) : os === 0 ? Math.min(src, min) : spt;
      out[i] = (max + min) / 2; pSpt = spt;
    }
    return out;
  }
  IND.my_pac = {
    name: 'Price Action Concepts [LuxAlgo] — structure, OB, FVG…', cat: 'Mes indicateurs', o: true,
    inputs: [O('swingMs', 'Structure swing', 'All', MS_OPTS), O('intMs', 'Structure interne', 'All', MS_OPTS), B('iLen', 'Longueur interne', 5), B('sLen', 'Longueur swing', 50),
      B('mtf', 'Afficher le tableau BAISSIER / HAUSSIER (15m · 1H · 4H · 1J)', true), B('eql', 'EQH / EQL', false), B('barColor', 'Colorer les bougies selon la structure', false),
      B('obShow', 'Order blocks internes', true), B('obNum', 'Nombre d\'order blocks', 5), B('obSwing', 'Order blocks swing', false), O('obFilter', 'Filtrer les OB par', 'None', ['None', 'BOS', 'CHoCH', 'CHoCH+']), O('obMit', 'Invalidation des OB', 'Absolute', ['Absolute', 'Middle']),
      B('obMid', 'Ligne médiane des OB', true), B('obMetric', 'Volume des OB', true), B('overlap', 'Cacher les OB qui se chevauchent', true), O('overlapM', 'Chevauchement : garder', 'Previous', ['Previous', 'Recent']),
      B('fvg', 'Fair Value Gaps', false), B('fvgNum', 'Nombre de FVG', 5), B('fvgExt', 'Prolonger les FVG (bougies)', 10), O('fvgMit', 'Invalidation des FVG', 'Close', ['Close', 'Wick']),
      B('pd', 'Premium / équilibre / discount + Strong/Weak High/Low', false),
      B('revZone', 'Zones de retournement', true), B('neo', 'Neo Cloud', false), O('candles', 'Couleur des bougies (MACD)', 'Confirmation Simple', ['Confirmation Simple', 'Confirmation Gradient', 'Contrarian Gradient', 'None']),
      B('upC', 'Couleur haussière', '#089981'), B('dnC', 'Couleur baissière', '#f23645')],
    calc(D, P) {
      const n = D.c.length, iLen = +P.iLen, sLen = +P.sLen, objs = [], fills = [], up = P.upC, dn = P.dnC;
      const shows = (sel, txt) => sel === 'All' || sel === txt;
      const ob = { ib: [], is: [], sb: [], ss: [] };   // order blocks : internes haussiers / baissiers, swing haussiers / baissiers
      const mkOB = (arr, bull, i, loc) => {
        const cnt = Math.abs(loc - i); if (cnt < 1) return;
        let iMin = 0, iMax = 0; for (let k = 0; k < cnt; k++) { if (D.l[i - k] < D.l[i - iMin]) iMin = k; if (D.h[i - k] > D.h[i - iMax]) iMax = k; }
        const iU = Math.min(i, iMin + 1), iD = Math.min(i, iMax + 1), hl2 = j => (D.h[i - j] + D.l[i - j]) / 2, hlcc4 = j => (D.h[i - j] + D.l[i - j] + 2 * D.c[i - j]) / 4;
        const o = bull ? { top: hl2(iU), btm: D.l[i - iMin], left: i - iMin, v: D.v[i - iU] } : { top: D.h[i - iMax], btm: hl2(iD), left: i - iMax, v: D.v[i - iD] };
        o.avg = (o.top + o.btm) / 2;
        if (bull && o.avg < Math.min(D.c[i - iU], D.o[i - iU]) && o.top > hlcc4(iU)) { o.top = o.avg; o.avg = (o.top + o.btm) / 2; }
        if (!bull && o.avg > (D.c[i - iU] < D.o[i - iU] ? D.o[i - iD] : D.c[i - iD]) && o.btm < hlcc4(iD)) { o.btm = o.avg; o.avg = (o.top + o.btm) / 2; }
        arr.unshift(o);
        if (P.overlap && arr.length > 1 && (bull ? arr[0].btm < arr[1].top : arr[0].top > arr[1].btm)) arr.splice(P.overlapM === 'Recent' ? 1 : 0, 1);
      };
      const mitigate = (arr, bull, i) => { for (let k = arr.length - 1; k >= 0; k--) { const lv = P.obMit === 'Middle' ? arr[k].avg : bull ? arr[k].btm : arr[k].top; if (bull ? D.c[i] < lv : D.c[i] > lv) arr.splice(k, 1); } };
      const filt = txt => P.obFilter === 'None' || P.obFilter === txt;
      const S = structure(D, iLen, sLen, (i, f, loc) => {
        if (f.bull_ob && filt(f.bull_ob)) mkOB(ob.ib, true, i, loc.hN);
        if (f.bear_ob && filt(f.bear_ob)) mkOB(ob.is, false, i, loc.lN);
        if (P.obSwing && f.s_bull_ob && filt(f.s_bull_ob)) mkOB(ob.sb, true, i, loc.hS);
        if (P.obSwing && f.s_bear_ob && filt(f.s_bear_ob)) mkOB(ob.ss, false, i, loc.lS);
        if (i < n - 1) { mitigate(ob.ib, true, i); mitigate(ob.is, false, i); mitigate(ob.sb, true, i); mitigate(ob.ss, false, i); }
      });
      // lignes BOS / CHoCH (les 250 dernières)
      S.ev.filter(e => shows(e.swing ? P.swingMs : P.intMs, e.txt)).slice(-250).forEach(e => {
        const c = e.txt === 'BOS' ? (e.bull ? up : dn) : (e.bull ? '#067461' : '#b5293a');
        objs.push({ k: 'line', i1: e.from, p1: e.lvl, i2: e.i, p2: e.lvl, c, dash: !e.swing, w: e.swing ? 1.5 : 1, text: e.txt, tpos: e.bull ? 'above' : 'below' });
      });
      // order blocks
      const drawOB = (arr, bull, swing) => {
        const list = arr.slice(0, +P.obNum), tot = list.reduce((s, o) => s + (o.v || 0), 0);
        list.forEach(o => {
          const c = swing ? (bull ? '#787b86' : '#b2b5be') : (bull ? up : dn);
          objs.push({ k: 'box', i1: o.left, i2: null, top: o.top, btm: o.btm, fill: rgba(c, swing ? 0.1 : 0.12), border: swing ? c : null, text: P.obMetric ? `${o.v >= 1e6 ? (o.v / 1e6).toFixed(2) + 'M' : o.v >= 1e3 ? (o.v / 1e3).toFixed(2) + 'K' : Math.round(o.v)} (${tot ? Math.floor(o.v / tot * 100) : 0}%)` : '', tc: c });
          if (P.obMid) objs.push({ k: 'line', i1: o.left, p1: o.avg, i2: null, p2: o.avg, c: rgba(c, 0.8), dash: true });
        });
      };
      if (P.obShow) { drawOB(ob.ib, true, false); drawOB(ob.is, false, false); }
      if (P.obSwing) { drawOB(ob.sb, true, true); drawOB(ob.ss, false, true); }
      // EQH / EQL
      if (P.eql) {
        const ph = pivot(D.h, 1, 1, true), pl = pivot(D.l, 1, 1, false), atr = ta.atr(D.h, D.l, D.c, 200); let pt = null, pti = 0, pb = null, pbi = 0; const eqs = [];
        for (let i = 0; i < n; i++) {
          const a = (atr[i] || 0) * 0.1;
          if (ok(ph[i])) { if (pt != null && Math.abs(ph[i] - pt) < a) eqs.push({ k: 'line', i1: pti, p1: pt, i2: i - 1, p2: ph[i], c: dn, dash: true, text: 'EQH', tpos: 'above' }); pt = ph[i]; pti = i - 1; }
          else if (ok(pl[i])) { if (pb != null && Math.abs(pl[i] - pb) < a) eqs.push({ k: 'line', i1: pbi, p1: pb, i2: i - 1, p2: pl[i], c: up, dash: true, text: 'EQL', tpos: 'below' }); pb = pl[i]; pbi = i - 1; }
        }
        objs.push(...eqs.slice(-50));
      }
      // FVG
      if (P.fvg) {
        const L = []; const wick = P.fvgMit === 'Wick';
        for (let i = 2; i < n; i++) {
          if (D.l[i] > D.h[i - 2]) L.unshift({ bull: true, top: D.l[i], btm: D.h[i - 2], i1: i - 2, i2: i + +P.fvgExt });
          if (D.h[i] < D.l[i - 2]) L.unshift({ bull: false, top: D.l[i - 2], btm: D.h[i], i1: i - 2, i2: i + +P.fvgExt });
          if (i < n - 1) for (let k = L.length - 1; k >= 0; k--) { const f = L[k]; if (f.i1 + 2 === i) continue; if (f.bull ? (wick ? D.l[i] : D.c[i]) < f.btm : (wick ? D.h[i] : D.c[i]) > f.top) L.splice(k, 1); }
        }
        L.slice(0, +P.fvgNum).forEach(f => { const c = f.bull ? up : '#f44336'; objs.push({ k: 'box', i1: f.i1, i2: f.i2, top: f.top, btm: f.btm, fill: rgba(c, 0.2) }); objs.push({ k: 'line', i1: f.i1, p1: (f.top + f.btm) / 2, i2: f.i2, p2: (f.top + f.btm) / 2, c: rgba(c, 0.6) }); });
      }
      // premium / équilibre / discount + strong / weak high / low
      if (P.pd) {
        const sh = pivot(D.h, sLen, sLen, true), sl = pivot(D.l, sLen, sLen, false); let tx = null, bx = null;
        for (let i = n - 1; i >= 0 && (tx == null || bx == null); i--) { if (tx == null && ok(sh[i])) tx = i - sLen; if (bx == null && ok(sl[i])) bx = i - sLen; }
        if (tx != null && bx != null) {
          let tup = -Infinity, tdn = Infinity; for (let i = tx; i < n; i++) tup = Math.max(tup, D.h[i]); for (let i = bx; i < n; i++) tdn = Math.min(tdn, D.l[i]);
          const L0 = Math.max(tx, bx), R = n - 1 + 50;
          objs.push({ k: 'box', i1: L0, i2: R, top: tup, btm: 0.95 * tup + 0.05 * tdn, fill: rgba('#f44336', 0.25), text: 'Premium', tc: '#f44336' });
          objs.push({ k: 'box', i1: L0, i2: R, top: 0.525 * tup + 0.475 * tdn, btm: 0.525 * tdn + 0.475 * tup, fill: rgba('#787b86', 0.25), text: 'Équilibre', tc: '#9598a1' });
          objs.push({ k: 'box', i1: L0, i2: R, top: 0.95 * tdn + 0.05 * tup, btm: tdn, fill: rgba(up, 0.25), text: 'Discount', tc: up });
          objs.push({ k: 'line', i1: tx, p1: tup, i2: R, p2: tup, c: '#f44336', text: S.trend < 0 ? 'Strong High' : 'Weak High', tpos: 'above' });
          objs.push({ k: 'line', i1: bx, p1: tdn, i2: R, p2: tdn, c: up, text: S.trend > 0 ? 'Strong Low' : 'Weak Low', tpos: 'below' });
        }
      }
      // scanner multi-unités de temps (tendance de la structure interne)
      if (P.mtf && n > 2) {
        const tfSec = D.t[n - 1] - D.t[n - 2] || 60, rows = [['15m', 900], ['1H', 3600], ['4H', 14400], ['1J', 86400]].map(([lbl, sec]) => {
          if (sec < tfSec) return [lbl, '—', '#787b86'];
          const A = sec === tfSec ? D : aggregate(D, sec); if (A.c.length < iLen * 3) return [lbl, '—', '#787b86'];
          const it = structure(Object.assign({}, A, { hl2: A.h.map((x, i) => (x + A.l[i]) / 2) }), iLen, sLen, null).itrend;
          return [lbl, it === 1 ? 'HAUSSIER' : it === -1 ? 'BAISSIER' : '—', it === 1 ? up : it === -1 ? dn : '#787b86'];
        });
        objs.push({ k: 'table', rows });
      }
      // zones de retournement (canal de retour à la moyenne, SuperSmoother 100)
      if (P.revZone) {
        const mean = supersmoother(D.hlc3, 100), rng = supersmoother(ta.tr(D.h, D.l, D.c), 100), m2 = Math.PI * 2.415;
        const band = (s, k) => mean.map((x, i) => ok(x) && ok(rng[i]) ? x + s * rng[i] * m2 + s * rng[i] * 0.5 * k : null);
        const u1 = band(1, 4), u5 = band(1, 0), u9 = band(1, -4), d1 = band(-1, 4), d5 = band(-1, 0), d9 = band(-1, -4);
        fills.push({ a: u1, b: u5, c: '#56202d', alpha: 0.8 }, { a: u5, b: u9, c: '#3f1d29', alpha: 0.4 }, { a: d1, b: d5, c: '#0f3e3f', alpha: 0.8 }, { a: d5, b: d9, c: '#113135', alpha: 0.4 });
      }
      // Neo Cloud
      if (P.neo) {
        const tk = neoAvg(D, 365, 3), kj = neoAvg(D, 365, 7), sb = neoAvg(D, 365, 15), sa = tk.map((x, i) => ok(x) && ok(kj[i]) ? (x + kj[i]) / 2 : null);
        fills.push({ a: sa, b: sb, shift: 1, cols: sa.map((x, i) => ok(x) && ok(sb[i]) && x > sb[i] ? 'rgba(0,105,137,.53)' : 'rgba(255,82,82,.34)') });
      }
      // couleur des bougies (MACD) — comme le script
      let barColors = null;
      if (P.candles !== 'None') {
        const g = P.candles !== 'Confirmation Simple', [f, s, sg] = g ? [10, 25, 8] : [12, 26, 9];
        const mc = ta.ema(D.c, f), slow = ta.ema(D.c, s), M = mc.map((x, i) => ok(x) && ok(slow[i]) ? x - slow[i] : null), Sg = ta.ema(M, sg), H = M.map((x, i) => ok(x) && ok(Sg[i]) ? x - Sg[i] : null);
        let gH = '#4ce653', gMH = '#4ce653', gML = '#4ce653', gL = '#56328f', yL = '#56328f', rH = '#ff0000', rMH = '#ff0000', rML = '#ff0000', rL = '#56328f';
        if (P.candles === 'Confirmation Gradient') [gH, gMH, gML, gL, yL, rH, rMH, rML, rL] = ['#01d70c', '#269444', '#4f966c', '#425970', '#513a88', '#ff0000', '#c21637', '#c33252', '#8e215f'];
        if (P.candles === 'Contrarian Gradient') [rH, rMH, rML, rL, yL, gH, gMH, gML, gL] = ['#01d70c', '#269444', '#4f966c', '#425970', '#513a88', '#ff0000', '#c21637', '#c33252', '#8e215f'];
        barColors = H.map((h, i) => {
          if (!ok(h)) return null; let c = yL; const m = M[i];
          if (h > 0 && h > H[i - 1] && H[i - 1] > 0) c = gL;
          if (h < 0 && h < H[i - 1] && H[i - 1] < 0) c = rL;
          if (m > 0 && h > 0) { c = gML; if (h > H[i - 1] && M[i - 1] > 0 && H[i - 1] > 0) { c = gMH; if (h > H[i - 2] && M[i - 2] > 0 && H[i - 2] > 0) c = gH; } }
          if (m < 0 && h < 0) { c = rML; if (h < H[i - 1] && M[i - 1] < 0 && H[i - 1] < 0) { c = rMH; if (h < H[i - 2] && M[i - 2] < 0 && H[i - 2] < 0) c = rH; } }
          return c;
        });
      }
      if (P.barColor) barColors = S.itr.map(t => t > 0 ? up : t < 0 ? dn : null);
      return { plots: [], objs, fills, barColors };
    },
  };

  // ================================================================== Volume des futures CME (vrai volume centralisé)
  const FUT = { gold: 'GC=F', silver: 'SI=F', oil: 'CL=F', eurusd: '6E=F', gbpusd: '6B=F', audusd: '6A=F', usdjpy: '6J=F', nas100: 'NQ=F', sp500: 'ES=F', us30: 'YM=F', btc: 'BTC=F', eth: 'ETH=F' };
  const futOf = (inst, s) => s && s !== 'auto' ? s : inst.kind === 'site' ? FUT[inst.id] : ({ XAUUSD: 'GC=F', XAGUSD: 'SI=F', EURUSD: '6E=F', GBPUSD: '6B=F', AUDUSD: '6A=F', USDJPY: '6J=F', US500: 'ES=F', US30: 'YM=F', USTEC: 'NQ=F' })[String(inst.sym || '').toUpperCase().replace(/[.#_].*$/, '')];
  const futTf = sec => sec >= 86400 ? '1d' : sec >= 14400 ? '4h' : sec >= 3600 ? '1h' : sec >= 900 ? '15m' : '5m';
  IND.cme_vol = {
    name: 'Volume des futures CME (vrai volume)', cat: 'Volume', o: false,
    inputs: [B('sym', 'Contrat (auto = selon le marché)', 'auto'), B('ma', 'Moyenne', 20)],
    needs: (cfg, P, sec) => { const s = futOf(cfg.inst, P.sym); return s ? { key: 'fut:' + s + ':' + futTf(sec), inst: { kind: 'yahoo', sym: s }, tf: futTf(sec), limit: 3000 } : null; },
    calc(D, P) {
      const s = futOf(D.inst, P.sym); if (!s) throw new Error('pas de contrat CME pour ce marché');
      const e = D.ext['fut:' + s + ':' + futTf(D.tfSec)]; if (!e || !e.candles) throw new Error('chargement du volume ' + s + '…');
      if (e.err) throw new Error(e.err);
      const ec = e.candles, n = D.t.length, v = N(n); let j = 0;
      for (let i = 0; i < n; i++) {   // somme des bougies CME qui tombent dans chaque bougie du graphique
        const t0 = D.t[i], t1 = i + 1 < n ? D.t[i + 1] : t0 + D.tfSec; let sum = 0, hit = false;
        while (j < ec.length && ec[j].time < t0) j++;
        let k = j; while (k < ec.length && ec[k].time < t1) { sum += ec[k].volume || 0; hit = true; k++; }
        if (hit) v[i] = sum;
      }
      return { plots: [{ n: 'Volume ' + s, d: v, t: 'hist', colors: D.c.map((c, i) => c >= D.o[i] ? 'rgba(8,153,129,.6)' : 'rgba(242,54,69,.6)') }, { n: 'Moy.', d: ta.sma(v.map(x => x ?? 0), +P.ma).map((x, i) => v[i] == null ? null : x), c: '#2962ff' }] };
    },
  };

  // ================================================================== Spread MT5 et ligne Ask
  const needSp = D => { if (!D.point || !D.sp.some(x => x != null)) throw new Error('spread : seulement avec les prix MT5'); };
  IND.mt5_spread = {
    name: 'Spread (MT5)', cat: 'Volatilité', o: false, inputs: [O('unit', 'Unité', 'prix', ['prix', 'points'])],
    calc(D, P) { needSp(D); const d = D.sp.map(x => x == null ? null : P.unit === 'points' ? x : x * D.point); return { plots: [{ n: 'Spread', d, t: 'hist', colors: d.map(() => 'rgba(255,152,0,.7)') }] }; },
  };
  IND.mt5_ask = {
    name: 'Ligne Ask + spread (MT5)', cat: 'Volatilité', o: true, inputs: [B('col', 'Couleur', '#ff9800')],
    calc(D, P) {
      needSp(D); const n = D.c.length, ask = D.c.map((c, i) => D.sp[i] == null ? null : c + D.sp[i] * D.point), last = ask[n - 1];
      return { plots: [{ n: 'Ask', d: ask, c: P.col, w: 1 }], objs: last == null ? [] : [{ k: 'line', i1: n - 1, p1: last, i2: null, p2: last, c: P.col, dash: true }, { k: 'label', i: n + 2, p: last, text: `Ask ${last.toFixed(5).replace(/0+$/, '')} · spread ${(D.sp[n - 1] * D.point).toFixed(5).replace(/\.?0+$/, '')}`, bg: P.col, fg: '#000' }] };
    },
  };

  // ================================================================== outils de séance (fuseau, heures)
  const TZF = {};
  function tzp(t, tz) { const f = TZF[tz] || (TZF[tz] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })); const p = {}; f.formatToParts(new Date(t * 1000)).forEach(x => p[x.type] = x.value); return { day: `${p.year}-${p.month}-${p.day}`, wd: p.weekday, m: (+p.hour % 24) * 60 + +p.minute }; }
  const hm = s => { const [a, b] = String(s).split('-'); const f = x => +x.slice(0, 2) * 60 + +x.slice(2, 4); return [f(a), f(b)]; };
  const inSess = (m, [a, b]) => a <= b ? m >= a && m < b : m >= a || m < b;
  function profile(D, i0, i1, rows, va) {
    let hi = -Infinity, lo = Infinity; for (let i = i0; i <= i1; i++) { hi = Math.max(hi, D.h[i]); lo = Math.min(lo, D.l[i]); }
    const step = (hi - lo) / rows || 1, vol = new Array(rows).fill(0), up = new Array(rows).fill(0), any = D.v.slice(i0, i1 + 1).some(x => x > 0);
    for (let i = i0; i <= i1; i++) {
      const V = any ? D.v[i] || 0 : 1, a = Math.max(0, Math.min(rows - 1, Math.floor((D.l[i] - lo) / step))), b = Math.max(0, Math.min(rows - 1, Math.floor((D.h[i] - lo) / step))), rg = D.h[i] - D.l[i];
      for (let r = a; r <= b; r++) { const ot = Math.min(D.h[i], lo + step * (r + 1)), ob = Math.max(D.l[i], lo + step * r), add = rg > 0 ? V * Math.max(0, ot - ob) / rg : V / (b - a + 1); vol[r] += add; if (D.c[i] >= D.o[i]) up[r] += add; }
    }
    const mx = Math.max(...vol), poc = vol.indexOf(mx), tot = vol.reduce((s, x) => s + x, 0); let vah = poc, val = poc, acc = vol[poc];
    while (acc < tot * va / 100 && (vah < rows - 1 || val > 0)) { const A = vah < rows - 1 ? vol[vah + 1] : -1, Bv = val > 0 ? vol[val - 1] : -1; if (A > Bv) acc += vol[++vah]; else if (val > 0) acc += vol[--val]; else acc += vol[++vah]; }
    return { lo, hi, step, vol, up, mx, poc, vah, val, any };
  }

  // ================================================================== SVP + candle + Max volume [midst] (ton script)
  IND.my_svp = {
    name: 'SVP + candle + Max volume [midst]', cat: 'Mes indicateurs', o: true,
    inputs: [B('off', 'Décalage global (bougies)', 20), O('sessT', 'Séances', 'All', ['All', 'Custom']), B('sess', 'Séance perso (HHMM-HHMM)', '0930-1600'), B('tz', 'Fuseau de la séance', 'America/New_York'),
      B('va', 'Zone de valeur %', 70), B('rows', 'Nombre de lignes', 200), B('showVP', 'Afficher le profil', true), B('pw', 'Largeur du profil %', 30), O('place', 'Placement', 'Right', ['Right', 'Left']), B('poff', 'Décalage du profil', 10),
      B('upC', 'Volume haussier', '#26a69a'), B('dnC', 'Volume baissier', '#e040fb'),
      B('poc', 'Afficher le POC', true), B('pocC', 'Couleur POC', '#e040fb'), B('pocW', 'Épaisseur POC', 2), B('extPOC', 'Prolonger le POC', false), B('extVA', 'Prolonger VAH / VAL', false), B('lbl', 'Étiquettes POC / VAH / VAL', true),
      B('htf', 'Bougie UT supérieure', true), O('htfTf', 'UT de la bougie', 'D', ['1h', '4h', 'D', 'W']), B('htfOff', 'Décalage de la bougie', 0), B('htfW', 'Largeur de la bougie', 5), B('htfOHLC', 'Prix O / H / L / C', true),
      B('mvp', 'Prix au volume max', true), B('mvpPrev', 'Prix au volume max précédent', true), B('mvpC', 'Couleur volume max', '#ffeb3b'),
      B('atr', 'Tableau ATR', true), B('atrLen', 'ATR longueur', 21), O('atrSm', 'Lissage ATR', 'RMA', ['RMA', 'SMA', 'EMA', 'WMA']), B('atrMult', 'ATR multiplicateur', 1), O('src1', 'Source haut', 'High', ['High', 'Low', 'Close']), O('src2', 'Source bas', 'Low', ['High', 'Low', 'Close'])],
    calc(D, P) {
      const n = D.c.length; if (n < 2) return { plots: [] };
      const objs = [], last = n - 1, rows = Math.max(20, Math.min(500, +P.rows)), sess = hm(P.sess);
      // début de la séance en cours
      let s0 = last;
      if (P.sessT === 'All') { const d = tzp(D.t[last], P.tz).day; while (s0 > 0 && tzp(D.t[s0 - 1], P.tz).day === d) s0--; }
      else { while (s0 >= 0 && !inSess(tzp(D.t[s0], P.tz).m, sess)) s0--; if (s0 < 0) s0 = last; while (s0 > 0 && inSess(tzp(D.t[s0 - 1], P.tz).m, sess) && D.t[s0] - D.t[s0 - 1] < 6 * 3600) s0--; }
      const pr = profile(D, s0, last, rows, +P.va), rightEdge = last + +P.off + +P.poff, maxW = Math.max(3, (last - s0) * P.pw / 100), up = P.upC, dn = P.dnC;
      if (P.showVP && pr.mx > 0) for (let r = 0; r < rows; r++) {
        if (!pr.vol[r]) continue; const inVA = r >= pr.val && r <= pr.vah, w = pr.vol[r] / pr.mx * maxW, uw = w * pr.up[r] / pr.vol[r], top = pr.lo + pr.step * (r + 1), btm = pr.lo + pr.step * r, A = inVA ? 0.5 : 0.7;
        if (P.place === 'Right') { objs.push({ k: 'box', i1: rightEdge - w, i2: rightEdge, top, btm, fill: rgba(dn, A) }); if (uw > 0) objs.push({ k: 'box', i1: rightEdge - uw, i2: rightEdge, top, btm, fill: rgba(up, A) }); }
        else { objs.push({ k: 'box', i1: s0, i2: s0 + w, top, btm, fill: rgba(dn, A) }); if (uw > 0) objs.push({ k: 'box', i1: s0, i2: s0 + uw, top, btm, fill: rgba(up, A) }); }
      }
      const lvl = r => pr.lo + pr.step * (r + 0.5), pocP = lvl(pr.poc), vahP = lvl(pr.vah), valP = lvl(pr.val);
      if (pr.mx > 0) {
        if (P.poc) { objs.push({ k: 'line', i1: s0, p1: pocP, i2: P.extPOC ? null : rightEdge, p2: pocP, c: P.pocC, w: +P.pocW }); if (P.lbl) objs.push({ k: 'label', i: rightEdge + 1, p: pocP, text: 'POC', bg: P.pocC }); }
        objs.push({ k: 'line', i1: s0, p1: vahP, i2: P.extVA ? null : rightEdge, p2: vahP, c: up, dash: true }, { k: 'line', i1: s0, p1: valP, i2: P.extVA ? null : rightEdge, p2: valP, c: dn, dash: true });
        if (P.lbl) objs.push({ k: 'label', i: rightEdge + 1, p: vahP, text: 'VAH', bg: rgba(up, 0.9) }, { k: 'label', i: rightEdge + 1, p: valP, text: 'VAL', bg: rgba(dn, 0.9) });
      }
      // bougie de l'unité de temps supérieure (en cours)
      if (P.htf) {
        const sec = { '1h': 3600, '4h': 14400, 'D': 86400, 'W': 604800 }[P.htfTf]; let h0 = last;
        const key = t => P.htfTf === 'D' ? tzp(t, P.tz).day : P.htfTf === 'W' ? Math.floor((t - 345600) / sec) : Math.floor(t / sec);
        const k0 = key(D.t[last]); while (h0 > 0 && key(D.t[h0 - 1]) === k0) h0--;
        let H = -Infinity, L = Infinity; for (let i = h0; i <= last; i++) { H = Math.max(H, D.h[i]); L = Math.min(L, D.l[i]); }
        const O1 = D.o[h0], C1 = D.c[last], bull = C1 >= O1, cx = last + +P.off + +P.htfOff, hw = +P.htfW / 2, col = bull ? '#4caf50' : '#f23645';
        objs.push({ k: 'line', i1: cx, p1: Math.max(O1, C1), i2: cx, p2: H, c: '#9e9e9e' }, { k: 'line', i1: cx, p1: Math.min(O1, C1), i2: cx, p2: L, c: '#9e9e9e' });
        objs.push({ k: 'box', i1: cx - hw, i2: cx + hw, top: Math.max(O1, C1), btm: Math.min(O1, C1), fill: col, border: bull ? '#9e9e9e' : '#000' });
        if (P.htfOHLC) [['O', O1, '#787b86'], ['H', H, '#787b86'], ['L', L, '#787b86'], ['C', C1, col]].forEach(([t, v, c]) => objs.push({ k: 'label', i: cx + hw + 1, p: v, text: `${t}: ${v.toFixed(2)}`, bg: c }));
      }
      // prix au volume max (mode simple du script : moyenne clôture/haut si haussière, clôture/bas sinon)
      const mvp = D.c.map((c, i) => c >= D.o[i] ? (c + D.h[i]) / 2 : (c + D.l[i]) / 2);
      // tableau ATR
      if (P.atr) {
        const tr = ta.tr(D.h, D.l, D.c), sm = { RMA: ta.rma, SMA: ta.sma, EMA: ta.ema, WMA: ta.wma }[P.atrSm] || ta.rma, a = sm(tr, +P.atrLen)[last] * +P.atrMult;
        const pick = s => s === 'High' ? D.h[last] : s === 'Low' ? D.l[last] : D.c[last];
        if (ok(a)) objs.push({ k: 'cells', cells: [[`ATR: ${a.toFixed(1)}`, '#2962ff'], [`H: ${(pick(P.src1) + a).toFixed(1)}`, '#f23645'], [`L: ${(pick(P.src2) - a).toFixed(1)}`, '#26a69a']] });
      }
      return { plots: [{ n: 'Volume max', d: P.mvp ? mvp : N(n), c: P.mvpC, t: 'dots', r: 2 }, { n: 'Volume max préc.', d: P.mvpPrev ? mvp : N(n), c: rgba(P.mvpC, 0.6), t: 'dots', r: 1.5, shift: 1 }], objs, rightSpace: +P.off + Math.max(+P.poff, +P.htfOff + +P.htfW) + 14 };
    },
  };

  // ================================================================== Session Volume Profile classique (un profil par séance)
  const FX_SESS = [['Asie', '2200-0700'], ['Londres', '0700-1300'], ['New York', '1300-2200']];
  IND.svp_classic = {
    name: 'Session Volume Profile (chaque séance)', cat: 'Volume', o: true,
    inputs: [O('mode', 'Séances', 'Jour', ['Jour', 'Asie · Londres · New York']), B('tz', 'Fuseau (jour)', 'UTC'), B('nb', 'Nombre de séances', 10), B('rows', 'Lignes par profil', 24), B('va', 'Zone de valeur %', 70), B('pw', 'Largeur (% de la séance)', 60),
      B('upC', 'Volume haussier', '#2962ff'), B('dnC', 'Volume baissier', '#fbc02d'), B('pocC', 'Couleur POC', '#f23645'), B('vaLines', 'Lignes VAH / VAL', true), B('box', 'Cadre de séance', true)],
    calc(D, P) {
      const n = D.c.length; if (n < 2) return { plots: [] };
      const sessKey = D.tfSec >= 86400 ? (t => Math.floor(t / 604800)) : P.mode === 'Jour' ? (t => tzp(t, P.tz).day)
        : (t => { const p = tzp(t, 'UTC'), m = p.m, k = FX_SESS.findIndex(([, s]) => inSess(m, hm(s))); return (k === 0 && m >= 22 * 60 ? 'n' : '') + p.day + '|' + k; });
      const ses = []; let st = 0;
      for (let i = 1; i <= n; i++) if (i === n || sessKey(D.t[i]) !== sessKey(D.t[i - 1])) { ses.push([st, i - 1]); st = i; }
      const objs = [], rows = Math.max(8, Math.min(120, +P.rows));
      ses.slice(-Math.max(1, +P.nb)).forEach(([a, b]) => {
        if (b - a < 2) return; const pr = profile(D, a, b, rows, +P.va), maxW = Math.max(2, (b - a + 1) * P.pw / 100);
        for (let r = 0; r < rows; r++) {
          if (!pr.vol[r]) continue; const inVA = r >= pr.val && r <= pr.vah, w = pr.vol[r] / pr.mx * maxW, uw = w * pr.up[r] / pr.vol[r], top = pr.lo + pr.step * (r + 1), btm = pr.lo + pr.step * r;
          objs.push({ k: 'box', i1: a, i2: a + uw, top, btm, fill: rgba(P.upC, inVA ? 0.45 : 0.2) }, { k: 'box', i1: a + uw, i2: a + w, top, btm, fill: rgba(P.dnC, inVA ? 0.45 : 0.2) });
        }
        const lvl = r => pr.lo + pr.step * (r + 0.5);
        objs.push({ k: 'line', i1: a, p1: lvl(pr.poc), i2: b + 1, p2: lvl(pr.poc), c: P.pocC, w: 2 });
        if (P.vaLines) objs.push({ k: 'line', i1: a, p1: lvl(pr.vah), i2: b + 1, p2: lvl(pr.vah), c: rgba(P.upC, 0.8), dash: true }, { k: 'line', i1: a, p1: lvl(pr.val), i2: b + 1, p2: lvl(pr.val), c: rgba(P.upC, 0.8), dash: true });
        if (P.box) objs.push({ k: 'box', i1: a, i2: b + 1, top: pr.hi, btm: pr.lo, fill: 'rgba(0,0,0,0)', border: 'rgba(127,127,127,.35)' });
      });
      return { plots: [], objs };
    },
  };

  // identifiants (les indicateurs intégrés les reçoivent dans station_ind.js, avant ce fichier)
  ['my_rsi', 'my_macd', 'my_oscm', 'my_pac', 'cme_vol', 'mt5_spread', 'mt5_ask', 'my_svp', 'svp_classic'].forEach(id => { IND[id].id = id; IND[id].o = !!IND[id].o; });
})(window);
