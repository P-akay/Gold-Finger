// Gold_finger — onglet Graphiques : bibliothèque d'indicateurs (classiques présents sur TradingView et MT5)
// + exécution des scripts perso. Chaque indicateur reçoit les bougies et renvoie des tracés alignés sur les bougies.
(function (G) {
  'use strict';
  const N = n => new Array(n).fill(null);
  const ok = v => v != null && !isNaN(v);

  // ------------------------------------------------------------------ fonctions de calcul (style Pine « ta. »)
  const ta = {
    sma(s, n) { const o = N(s.length), q = []; let sum = 0; for (let i = 0; i < s.length; i++) { const v = s[i]; if (!ok(v)) { q.length = 0; sum = 0; continue; } q.push(v); sum += v; if (q.length > n) sum -= q.shift(); if (q.length === n) o[i] = sum / n; } return o; },
    ema(s, n, alpha) {
      const a = alpha ?? 2 / (n + 1), o = N(s.length); let e = null, cnt = 0, sum = 0;
      for (let i = 0; i < s.length; i++) { const v = s[i]; if (!ok(v)) continue; if (e == null) { sum += v; if (++cnt === n) { e = sum / n; o[i] = e; } continue; } e = a * v + (1 - a) * e; o[i] = e; }
      return o;
    },
    rma(s, n) { return ta.ema(s, n, 1 / n); },
    smma(s, n) { return ta.rma(s, n); },
    wma(s, n) { const o = N(s.length), den = n * (n + 1) / 2; for (let i = n - 1; i < s.length; i++) { let x = 0, bad = false; for (let j = 0; j < n; j++) { const v = s[i - j]; if (!ok(v)) { bad = true; break; } x += v * (n - j); } if (!bad) o[i] = x / den; } return o; },
    hma(s, n) { const a = ta.wma(s, Math.max(1, Math.round(n / 2))), b = ta.wma(s, n); return ta.wma(a.map((x, i) => ok(x) && ok(b[i]) ? 2 * x - b[i] : null), Math.max(1, Math.round(Math.sqrt(n)))); },
    dema(s, n) { const e = ta.ema(s, n), e2 = ta.ema(e, n); return e.map((x, i) => ok(x) && ok(e2[i]) ? 2 * x - e2[i] : null); },
    tema(s, n) { const e = ta.ema(s, n), e2 = ta.ema(e, n), e3 = ta.ema(e2, n); return e.map((x, i) => ok(x) && ok(e2[i]) && ok(e3[i]) ? 3 * x - 3 * e2[i] + e3[i] : null); },
    vwma(s, v, n) { const a = ta.sum(s.map((x, i) => x * (v[i] || 0)), n), b = ta.sum(v.map(x => x || 0), n); return a.map((x, i) => ok(x) && b[i] ? x / b[i] : ta.sma(s, n)[i]); },
    alma(s, n, off = 0.85, sig = 6) {
      const m = off * (n - 1), sd = n / sig, w = []; let ws = 0; for (let j = 0; j < n; j++) { const x = Math.exp(-((j - m) ** 2) / (2 * sd * sd)); w.push(x); ws += x; }
      const o = N(s.length); for (let i = n - 1; i < s.length; i++) { let x = 0, bad = false; for (let j = 0; j < n; j++) { const v = s[i - n + 1 + j]; if (!ok(v)) { bad = true; break; } x += v * w[j]; } if (!bad) o[i] = x / ws; } return o;
    },
    sum(s, n) { const o = N(s.length); let sum = 0, cnt = 0; for (let i = 0; i < s.length; i++) { const v = ok(s[i]) ? s[i] : 0; sum += v; cnt++; if (cnt > n) sum -= ok(s[i - n]) ? s[i - n] : 0; if (cnt >= n) o[i] = sum; } return o; },
    stdev(s, n) { const m = ta.sma(s, n); return m.map((x, i) => { if (!ok(x)) return null; let q = 0; for (let j = i - n + 1; j <= i; j++) q += (s[j] - x) ** 2; return Math.sqrt(q / n); }); },
    highest(s, n) { return s.map((_, i) => { if (i < n - 1) return null; let m = -Infinity; for (let j = i - n + 1; j <= i; j++) if (ok(s[j]) && s[j] > m) m = s[j]; return m === -Infinity ? null : m; }); },
    lowest(s, n) { return s.map((_, i) => { if (i < n - 1) return null; let m = Infinity; for (let j = i - n + 1; j <= i; j++) if (ok(s[j]) && s[j] < m) m = s[j]; return m === Infinity ? null : m; }); },
    change(s, n = 1) { return s.map((x, i) => i >= n && ok(x) && ok(s[i - n]) ? x - s[i - n] : null); },
    roc(s, n) { return s.map((x, i) => i >= n && ok(x) && s[i - n] ? (x - s[i - n]) / s[i - n] * 100 : null); },
    tr(h, l, c) { return h.map((x, i) => i ? Math.max(x - l[i], Math.abs(x - c[i - 1]), Math.abs(l[i] - c[i - 1])) : x - l[i]); },
    atr(h, l, c, n) { return ta.rma(ta.tr(h, l, c), n); },
    rsi(s, n) { const ch = ta.change(s), up = ta.rma(ch.map(x => ok(x) ? Math.max(x, 0) : null), n), dn = ta.rma(ch.map(x => ok(x) ? Math.max(-x, 0) : null), n); return up.map((u, i) => ok(u) && ok(dn[i]) ? (dn[i] === 0 ? 100 : 100 - 100 / (1 + u / dn[i])) : null); },
    stoch(c, h, l, n) { const hh = ta.highest(h, n), ll = ta.lowest(l, n); return c.map((x, i) => ok(hh[i]) && ok(ll[i]) ? (hh[i] - ll[i] ? (x - ll[i]) / (hh[i] - ll[i]) * 100 : 50) : null); },
    linreg(s, n, off = 0) { return s.map((_, i) => { if (i < n - 1) return null; let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let j = 0; j < n; j++) { const y = s[i - n + 1 + j]; if (!ok(y)) return null; sx += j; sy += y; sxy += j * y; sxx += j * j; } const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n; return a + b * (n - 1 - off); }); },
    cci(s, n) { const m = ta.sma(s, n); return m.map((x, i) => { if (!ok(x)) return null; let d = 0; for (let j = i - n + 1; j <= i; j++) d += Math.abs(s[j] - x); d /= n; return d ? (s[i] - x) / (0.015 * d) : 0; }); },
    mom(s, n) { return ta.change(s, n); },
    wpr(c, h, l, n) { const hh = ta.highest(h, n), ll = ta.lowest(l, n); return c.map((x, i) => ok(hh[i]) && hh[i] - ll[i] ? (hh[i] - x) / (hh[i] - ll[i]) * -100 : null); },
    cross(a, b) { return a.map((x, i) => i && ok(x) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && ((a[i - 1] <= b[i - 1] && x > b[i]) || (a[i - 1] >= b[i - 1] && x < b[i]))); },
    crossover(a, b) { return a.map((x, i) => i && ok(x) && ok(b[i]) && a[i - 1] <= b[i - 1] && x > b[i]); },
    crossunder(a, b) { return a.map((x, i) => i && ok(x) && ok(b[i]) && a[i - 1] >= b[i - 1] && x < b[i]); },
    kama(s, n, f = 2, sl = 30) { const fa = 2 / (f + 1), sa = 2 / (sl + 1), o = N(s.length); let k = null; for (let i = n; i < s.length; i++) { const ch = Math.abs(s[i] - s[i - n]); let vol = 0; for (let j = i - n + 1; j <= i; j++) vol += Math.abs(s[j] - s[j - 1]); const er = vol ? ch / vol : 0, sc = (er * (fa - sa) + sa) ** 2; k = k == null ? s[i - 1] : k; k = k + sc * (s[i] - k); o[i] = k; } return o; },
    dmi(h, l, c, n, sm) {
      const up = h.map((x, i) => i ? x - h[i - 1] : null), dn = l.map((x, i) => i ? l[i - 1] - x : null);
      const pdm = up.map((u, i) => ok(u) && u > dn[i] && u > 0 ? u : 0), mdm = dn.map((d, i) => ok(d) && d > up[i] && d > 0 ? d : 0);
      const tr = ta.rma(ta.tr(h, l, c), n), p = ta.rma(pdm, n).map((x, i) => ok(x) && tr[i] ? 100 * x / tr[i] : null), m = ta.rma(mdm, n).map((x, i) => ok(x) && tr[i] ? 100 * x / tr[i] : null);
      const dx = p.map((x, i) => ok(x) && ok(m[i]) && x + m[i] ? 100 * Math.abs(x - m[i]) / (x + m[i]) : null);
      return { plus: p, minus: m, adx: ta.rma(dx, sm || n) };
    },
    pivotsHL(h, l, left, right) { const ph = N(h.length), pl = N(l.length); for (let i = left; i < h.length - right; i++) { let H = true, L = true; for (let j = i - left; j <= i + right; j++) { if (j === i) continue; if (h[j] >= h[i]) H = false; if (l[j] <= l[i]) L = false; } if (H) ph[i] = h[i]; if (L) pl[i] = l[i]; } return { ph, pl }; },
  };
  const op = (a, b, f) => a.map((x, i) => ok(x) && ok(typeof b === 'number' ? b : b[i]) ? f(x, typeof b === 'number' ? b : b[i]) : null);
  const shift = (s, k) => s.map((_, i) => ok(s[i - k]) ? s[i - k] : null);

  // couleurs par défaut
  const C = { b: '#2962ff', o: '#ff9800', r: '#f23645', g: '#089981', p: '#9c27b0', y: '#e3b341', c: '#00bcd4', w: '#b2b5be', pk: '#e91e63', l: '#4caf50' };
  const histUD = (d, up = 'rgba(8,153,129,.7)', dn = 'rgba(242,54,69,.7)') => d.map((x, i) => ok(x) && (i === 0 || !ok(d[i - 1]) || x >= d[i - 1]) ? up : dn);
  const srcOf = (D, s) => ({ close: D.c, open: D.o, high: D.h, low: D.l, hl2: D.hl2, hlc3: D.hlc3, ohlc4: D.ohlc4 }[s] || D.c);
  const SRC = { k: 'src', l: 'Source', d: 'close', opts: ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'] };
  const L = (k, d, l = 'Période') => ({ k, l, d });
  const ma1 = (name, fn, extra = []) => ({ name, cat: 'Moyennes', o: true, inputs: [L('len', 20), SRC, ...extra], calc: (D, P) => ({ plots: [{ n: name.split(' (')[0], d: fn(srcOf(D, P.src), +P.len, P), c: C.b, w: 2 }] }) });

  const IND = {
    // ---------------------------------------------------------------- moyennes & tendance (sur le prix)
    sma: ma1('Moyenne mobile simple (SMA)', (s, n) => ta.sma(s, n)),
    ema: ma1('Moyenne mobile exponentielle (EMA)', (s, n) => ta.ema(s, n)),
    wma: ma1('Moyenne mobile pondérée (WMA)', (s, n) => ta.wma(s, n)),
    hma: ma1('Moyenne mobile de Hull (HMA)', (s, n) => ta.hma(s, n)),
    dema: ma1('Double EMA (DEMA)', (s, n) => ta.dema(s, n)),
    tema: ma1('Triple EMA (TEMA)', (s, n) => ta.tema(s, n)),
    smma: ma1('Moyenne lissée (SMMA / RMA)', (s, n) => ta.smma(s, n)),
    vwma: { name: 'Moyenne pondérée par le volume (VWMA)', cat: 'Moyennes', o: true, inputs: [L('len', 20)], calc: (D, P) => ({ plots: [{ n: 'VWMA', d: ta.vwma(D.c, D.v, +P.len), c: C.p, w: 2 }] }) },
    alma: ma1('Arnaud Legoux (ALMA)', (s, n, P) => ta.alma(s, n, +P.off, +P.sig), [L('off', 0.85, 'Décalage'), L('sig', 6, 'Sigma')]),
    lsma: ma1('Moyenne des moindres carrés (LSMA)', (s, n) => ta.linreg(s, n)),
    kama: { name: 'Moyenne adaptative de Kaufman (KAMA / AMA)', cat: 'Moyennes', o: true, inputs: [L('len', 10), L('f', 2, 'Rapide'), L('s', 30, 'Lente')], calc: (D, P) => ({ plots: [{ n: 'KAMA', d: ta.kama(D.c, +P.len, +P.f, +P.s), c: C.o, w: 2 }] }) },
    vidya: { name: 'VIDYA (Variable Index Dynamic Average)', cat: 'Moyennes', o: true, inputs: [L('cmo', 9, 'Période CMO'), L('len', 12, 'Période EMA')], calc: (D, P) => {
      const n = +P.cmo, a = 2 / (+P.len + 1), ch = ta.change(D.c), o = N(D.c.length); let v = null;
      for (let i = n; i < D.c.length; i++) { let up = 0, dn = 0; for (let j = i - n + 1; j <= i; j++) { if (ch[j] > 0) up += ch[j]; else dn -= ch[j] || 0; } const k = up + dn ? Math.abs(up - dn) / (up + dn) : 0; v = v == null ? D.c[i] : a * k * D.c[i] + (1 - a * k) * v; o[i] = v; }
      return { plots: [{ n: 'VIDYA', d: o, c: C.c, w: 2 }] };
    } },
    frama: { name: 'FRAMA (Fractal Adaptive MA)', cat: 'Moyennes', o: true, inputs: [L('len', 16)], calc: (D, P) => {
      const n = Math.max(4, +P.len & ~1), h = n / 2, o = N(D.c.length); let f = null;
      for (let i = n - 1; i < D.c.length; i++) {
        const r = (a, b) => { let H = -Infinity, Lo = Infinity; for (let j = a; j <= b; j++) { H = Math.max(H, D.h[j]); Lo = Math.min(Lo, D.l[j]); } return H - Lo; };
        const n1 = r(i - n + 1, i - h) / h, n2 = r(i - h + 1, i) / h, n3 = r(i - n + 1, i) / n;
        const dim = n1 + n2 > 0 && n3 > 0 ? (Math.log(n1 + n2) - Math.log(n3)) / Math.log(2) : 1, a = Math.min(1, Math.max(0.01, Math.exp(-4.6 * (dim - 1))));
        f = f == null ? D.c[i] : a * D.c[i] + (1 - a) * f; o[i] = f;
      }
      return { plots: [{ n: 'FRAMA', d: o, c: C.pk, w: 2 }] };
    } },
    mcg: { name: 'McGinley Dynamic', cat: 'Moyennes', o: true, inputs: [L('len', 14)], calc: (D, P) => { const n = +P.len, o = N(D.c.length); let m = null; D.c.forEach((x, i) => { m = m == null ? x : m + (x - m) / (n * (x / m) ** 4); o[i] = m; }); return { plots: [{ n: 'McGinley', d: o, c: C.c, w: 2 }] }; } },
    macross: { name: 'Croisement de moyennes (MA Cross)', cat: 'Moyennes', o: true, inputs: [L('a', 50, 'Rapide'), L('b', 200, 'Lente')], calc: (D, P) => ({ plots: [{ n: 'MA ' + P.a, d: ta.sma(D.c, +P.a), c: C.o, w: 2 }, { n: 'MA ' + P.b, d: ta.sma(D.c, +P.b), c: C.b, w: 2 }] }) },
    ribbon: { name: 'Ruban de moyennes (MA Ribbon)', cat: 'Moyennes', o: true, inputs: [L('a', 20, 'Première'), L('st', 5, 'Écart')], calc: (D, P) => ({ plots: Array.from({ length: 8 }, (_, k) => ({ n: 'EMA ' + (+P.a + k * P.st), d: ta.ema(D.c, +P.a + k * P.st), c: `hsl(${200 - k * 22},80%,55%)`, w: 1 })) }) },
    bb: { name: 'Bandes de Bollinger', cat: 'Volatilité', o: true, inputs: [L('len', 20), L('mult', 2, 'Écart-type'), SRC], calc: (D, P) => { const s = srcOf(D, P.src), m = ta.sma(s, +P.len), sd = ta.stdev(s, +P.len); return { plots: [{ n: 'Base', d: m, c: C.o }, { n: 'Haute', d: op(m, sd, (a, b) => a + P.mult * b), c: C.b }, { n: 'Basse', d: op(m, sd, (a, b) => a - P.mult * b), c: C.b }], fill: [1, 2] }; } },
    keltner: { name: 'Canaux de Keltner', cat: 'Volatilité', o: true, inputs: [L('len', 20), L('mult', 2, 'Multiplicateur'), L('atr', 10, 'ATR')], calc: (D, P) => { const m = ta.ema(D.c, +P.len), a = ta.atr(D.h, D.l, D.c, +P.atr); return { plots: [{ n: 'Base', d: m, c: C.b }, { n: 'Haut', d: op(m, a, (x, y) => x + P.mult * y), c: C.b }, { n: 'Bas', d: op(m, a, (x, y) => x - P.mult * y), c: C.b }], fill: [1, 2] }; } },
    donchian: { name: 'Canaux de Donchian', cat: 'Volatilité', o: true, inputs: [L('len', 20)], calc: (D, P) => { const h = ta.highest(D.h, +P.len), l = ta.lowest(D.l, +P.len); return { plots: [{ n: 'Haut', d: h, c: C.b }, { n: 'Bas', d: l, c: C.b }, { n: 'Base', d: op(h, l, (a, b) => (a + b) / 2), c: C.o }], fill: [0, 1] }; } },
    env: { name: 'Enveloppes', cat: 'Volatilité', o: true, inputs: [L('len', 20), L('pct', 2.5, 'Écart %')], calc: (D, P) => { const m = ta.sma(D.c, +P.len); return { plots: [{ n: 'Base', d: m, c: C.o }, { n: 'Haut', d: m.map(x => ok(x) ? x * (1 + P.pct / 100) : null), c: C.b }, { n: 'Bas', d: m.map(x => ok(x) ? x * (1 - P.pct / 100) : null), c: C.b }] }; } },
    pchan: { name: 'Canal de prix (Price Channel)', cat: 'Tendance', o: true, inputs: [L('len', 20)], calc: (D, P) => ({ plots: [{ n: 'Haut', d: ta.highest(D.h, +P.len), c: C.r }, { n: 'Bas', d: ta.lowest(D.l, +P.len), c: C.g }] }) },
    ichimoku: { name: 'Ichimoku Kinko Hyo', cat: 'Tendance', o: true, inputs: [L('t', 9, 'Tenkan'), L('k', 26, 'Kijun'), L('s', 52, 'Senkou B'), L('d', 26, 'Décalage')], calc: (D, P) => {
      const mid = n => op(ta.highest(D.h, n), ta.lowest(D.l, n), (a, b) => (a + b) / 2);
      const t = mid(+P.t), k = mid(+P.k), a = op(t, k, (x, y) => (x + y) / 2), b = mid(+P.s);
      return { plots: [{ n: 'Tenkan', d: t, c: C.b }, { n: 'Kijun', d: k, c: '#b71c1c' }, { n: 'Chikou', d: D.c, c: C.l, shift: -P.d }, { n: 'Senkou A', d: a, c: '#43a047', shift: +P.d }, { n: 'Senkou B', d: b, c: '#ef5350', shift: +P.d }], fill: [3, 4] };
    } },
    psar: { name: 'Parabolic SAR', cat: 'Tendance', o: true, inputs: [L('st', 0.02, 'Départ'), L('inc', 0.02, 'Pas'), L('max', 0.2, 'Maximum')], calc: (D, P) => {
      const o = N(D.c.length); if (D.c.length < 2) return { plots: [] };
      let up = D.c[1] >= D.c[0], af = +P.st, ep = up ? D.h[0] : D.l[0], sar = up ? D.l[0] : D.h[0];
      for (let i = 1; i < D.c.length; i++) {
        sar = sar + af * (ep - sar);
        if (up) { sar = Math.min(sar, D.l[i - 1], D.l[Math.max(0, i - 2)]); if (D.l[i] < sar) { up = false; sar = ep; ep = D.l[i]; af = +P.st; } else if (D.h[i] > ep) { ep = D.h[i]; af = Math.min(+P.max, af + +P.inc); } }
        else { sar = Math.max(sar, D.h[i - 1], D.h[Math.max(0, i - 2)]); if (D.h[i] > sar) { up = true; sar = ep; ep = D.h[i]; af = +P.st; } else if (D.l[i] < ep) { ep = D.l[i]; af = Math.min(+P.max, af + +P.inc); } }
        o[i] = sar;
      }
      return { plots: [{ n: 'SAR', d: o, c: C.b, t: 'dots' }] };
    } },
    supertrend: { name: 'SuperTrend', cat: 'Tendance', o: true, inputs: [L('len', 10, 'ATR'), L('mult', 3, 'Facteur')], calc: (D, P) => {
      const a = ta.atr(D.h, D.l, D.c, +P.len), up = N(D.c.length), dn = N(D.c.length); let fu = null, fl = null, dir = 1;
      for (let i = 0; i < D.c.length; i++) {
        if (!ok(a[i])) continue; const m = (D.h[i] + D.l[i]) / 2, bu = m + P.mult * a[i], bl = m - P.mult * a[i];
        fu = fu == null || bu < fu || D.c[i - 1] > fu ? bu : fu; fl = fl == null || bl > fl || D.c[i - 1] < fl ? bl : fl;
        if (dir === 1 && D.c[i] < fl) dir = -1; else if (dir === -1 && D.c[i] > fu) dir = 1;
        if (dir === 1) up[i] = fl; else dn[i] = fu;
      }
      return { plots: [{ n: 'Haussier', d: up, c: C.g, w: 2 }, { n: 'Baissier', d: dn, c: C.r, w: 2 }] };
    } },
    vwap: { name: 'VWAP (séance du jour)', cat: 'Volume', o: true, inputs: [L('sd', 0, 'Bandes (écarts-types, 0 = aucune)')], calc: (D, P) => {
      const o = N(D.c.length), u = N(D.c.length), l = N(D.c.length), any = D.v.some(x => x > 0); let day = null, pv = 0, vv = 0, pv2 = 0;
      D.c.forEach((_, i) => { const d = Math.floor(D.t[i] / 86400); if (d !== day) { day = d; pv = vv = pv2 = 0; } const w = any ? (D.v[i] || 0) : 1, p = D.hlc3[i]; pv += p * w; vv += w; pv2 += p * p * w; if (vv) { o[i] = pv / vv; const sd = Math.sqrt(Math.max(0, pv2 / vv - o[i] ** 2)); if (+P.sd) { u[i] = o[i] + P.sd * sd; l[i] = o[i] - P.sd * sd; } } });
      return { plots: [{ n: 'VWAP', d: o, c: C.c, w: 2 }].concat(+P.sd ? [{ n: '+σ', d: u, c: C.l }, { n: '-σ', d: l, c: C.l }] : []) };
    } },
    pivots: { name: 'Points pivots standards (jour)', cat: 'Tendance', o: true, inputs: [], calc: (D) => {
      const keys = ['P', 'R1', 'S1', 'R2', 'S2', 'R3', 'S3'], out = Object.fromEntries(keys.map(k => [k, N(D.c.length)]));
      let day = null, H = -Infinity, Lo = Infinity, Cl = null, cur = null;
      D.c.forEach((c, i) => {
        const d = Math.floor(D.t[i] / 86400);
        if (d !== day) { if (day != null) { const p = (H + Lo + Cl) / 3; cur = { P: p, R1: 2 * p - Lo, S1: 2 * p - H, R2: p + (H - Lo), S2: p - (H - Lo), R3: H + 2 * (p - Lo), S3: Lo - 2 * (H - p) }; } day = d; H = -Infinity; Lo = Infinity; }
        H = Math.max(H, D.h[i]); Lo = Math.min(Lo, D.l[i]); Cl = c; if (cur) keys.forEach(k => out[k][i] = cur[k]);
      });
      return { plots: keys.map(k => ({ n: k, d: out[k], c: k === 'P' ? C.y : k[0] === 'R' ? C.r : C.g, t: 'step' })) };
    } },
    alligator: { name: 'Alligator (Bill Williams)', cat: 'Bill Williams', o: true, inputs: [L('j', 13, 'Mâchoire'), L('jd', 8, 'Décalage'), L('t', 8, 'Dents'), L('td', 5, 'Décalage'), L('l', 5, 'Lèvres'), L('ld', 3, 'Décalage')], calc: (D, P) => ({ plots: [{ n: 'Mâchoire', d: ta.smma(D.hl2, +P.j), c: C.b, shift: +P.jd }, { n: 'Dents', d: ta.smma(D.hl2, +P.t), c: C.r, shift: +P.td }, { n: 'Lèvres', d: ta.smma(D.hl2, +P.l), c: C.l, shift: +P.ld }] }) },
    fractals: { name: 'Fractales (Bill Williams)', cat: 'Bill Williams', o: true, inputs: [L('n', 2, 'Bougies de chaque côté')], calc: (D, P) => { const { ph, pl } = ta.pivotsHL(D.h, D.l, +P.n, +P.n); return { plots: [{ n: 'Haut', d: ph, c: C.r, t: 'markUp' }, { n: 'Bas', d: pl, c: C.g, t: 'markDn' }] }; } },
    zigzag: { name: 'ZigZag', cat: 'Tendance', o: true, inputs: [L('dev', 1, 'Écart minimum %'), L('n', 5, 'Profondeur')], calc: (D, P) => {
      const o = N(D.c.length); let lastI = 0, lastP = D.c[0], dir = 0;
      for (let i = 1; i < D.c.length; i++) {
        const hi = D.h[i], lo = D.l[i];
        if (dir >= 0 && hi > lastP && dir === 1) { lastI = i; lastP = hi; }
        else if (dir <= 0 && lo < lastP && dir === -1) { lastI = i; lastP = lo; }
        if (dir !== -1 && lastP && (lastP - lo) / lastP * 100 >= P.dev && i - lastI >= 1 && dir === 1) { o[lastI] = lastP; dir = -1; lastI = i; lastP = lo; }
        else if (dir !== 1 && lastP && (hi - lastP) / lastP * 100 >= P.dev && i - lastI >= 1 && dir === -1) { o[lastI] = lastP; dir = 1; lastI = i; lastP = hi; }
        else if (dir === 0) { if ((hi - lastP) / lastP * 100 >= P.dev) { o[0] = D.l[0]; dir = 1; lastI = i; lastP = hi; } else if ((lastP - lo) / lastP * 100 >= P.dev) { o[0] = D.h[0]; dir = -1; lastI = i; lastP = lo; } }
      }
      o[lastI] = lastP;
      return { plots: [{ n: 'ZigZag', d: o, c: C.y, w: 2, sparse: true }] };
    } },
    lrc: { name: 'Canal de régression linéaire', cat: 'Tendance', o: true, inputs: [L('len', 100), L('dev', 2, 'Écarts-types')], calc: (D, P) => {
      const n = Math.min(+P.len, D.c.length), s = D.c.length - n, m = N(D.c.length), u = N(D.c.length), l = N(D.c.length); if (n < 3) return { plots: [] };
      let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let j = 0; j < n; j++) { const y = D.c[s + j]; sx += j; sy += y; sxy += j * y; sxx += j * j; }
      const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n; let q = 0; for (let j = 0; j < n; j++) q += (D.c[s + j] - (a + b * j)) ** 2; const sd = Math.sqrt(q / n);
      for (let j = 0; j < n; j++) { m[s + j] = a + b * j; u[s + j] = m[s + j] + P.dev * sd; l[s + j] = m[s + j] - P.dev * sd; }
      return { plots: [{ n: 'Régression', d: m, c: C.r }, { n: 'Haut', d: u, c: C.b }, { n: 'Bas', d: l, c: C.b }], fill: [1, 2] };
    } },
    chandelier: { name: 'Chandelier Exit', cat: 'Tendance', o: true, inputs: [L('len', 22), L('mult', 3, 'ATR x')], calc: (D, P) => { const a = ta.atr(D.h, D.l, D.c, +P.len), hh = ta.highest(D.h, +P.len), ll = ta.lowest(D.l, +P.len); return { plots: [{ n: 'Sortie achat', d: op(hh, a, (x, y) => x - P.mult * y), c: C.g }, { n: 'Sortie vente', d: op(ll, a, (x, y) => x + P.mult * y), c: C.r }] }; } },
    volume: { name: 'Volume', cat: 'Volume', o: true, vol: true, inputs: [L('ma', 20, 'Moyenne')], calc: (D, P) => ({ plots: [{ n: 'Volume', d: D.v, t: 'hist', colors: D.c.map((x, i) => x >= D.o[i] ? 'rgba(8,153,129,.45)' : 'rgba(242,54,69,.45)'), scale: 'vol' }, { n: 'Moy.', d: ta.sma(D.v, +P.ma), c: C.b, scale: 'vol' }] }) },

    // ---------------------------------------------------------------- oscillateurs (sous-fenêtre)
    rsi: { name: 'RSI (Relative Strength Index)', cat: 'Oscillateurs', inputs: [L('len', 14), SRC, L('ma', 0, 'Moyenne du RSI (0 = aucune)')], calc: (D, P) => { const r = ta.rsi(srcOf(D, P.src), +P.len); return { plots: [{ n: 'RSI', d: r, c: C.p, w: 2 }].concat(+P.ma ? [{ n: 'Moy.', d: ta.sma(r, +P.ma), c: C.y }] : []), levels: [70, 50, 30], range: [0, 100] }; } },
    stoch: { name: 'Stochastique', cat: 'Oscillateurs', inputs: [L('k', 14, '%K'), L('sk', 1, 'Lissage %K'), L('d', 3, '%D')], calc: (D, P) => { const k = ta.sma(ta.stoch(D.c, D.h, D.l, +P.k), +P.sk); return { plots: [{ n: '%K', d: k, c: C.b }, { n: '%D', d: ta.sma(k, +P.d), c: C.o }], levels: [80, 20] }; } },
    stochrsi: { name: 'RSI stochastique', cat: 'Oscillateurs', inputs: [L('k', 3, '%K'), L('d', 3, '%D'), L('r', 14, 'RSI'), L('s', 14, 'Stoch')], calc: (D, P) => { const r = ta.rsi(D.c, +P.r), st = ta.stoch(r, r, r, +P.s), k = ta.sma(st, +P.k); return { plots: [{ n: 'K', d: k, c: C.b }, { n: 'D', d: ta.sma(k, +P.d), c: C.o }], levels: [80, 20] }; } },
    macd: { name: 'MACD', cat: 'Oscillateurs', inputs: [L('f', 12, 'Rapide'), L('s', 26, 'Lente'), L('sig', 9, 'Signal'), SRC], calc: (D, P) => { const s = srcOf(D, P.src), m = op(ta.ema(s, +P.f), ta.ema(s, +P.s), (a, b) => a - b), g = ta.ema(m, +P.sig), h = op(m, g, (a, b) => a - b); return { plots: [{ n: 'Histogramme', d: h, t: 'hist', colors: h.map((x, i) => x >= 0 ? (x >= (h[i - 1] ?? 0) ? '#26a69a' : '#b2dfdb') : (x <= (h[i - 1] ?? 0) ? '#ff5252' : '#ffcdd2')) }, { n: 'MACD', d: m, c: C.b }, { n: 'Signal', d: g, c: C.o }], levels: [0] }; } },
    osma: { name: 'OsMA (Moving Average of Oscillator)', cat: 'Oscillateurs', inputs: [L('f', 12, 'Rapide'), L('s', 26, 'Lente'), L('sig', 9, 'Signal')], calc: (D, P) => { const m = op(ta.ema(D.c, +P.f), ta.ema(D.c, +P.s), (a, b) => a - b), h = op(m, ta.sma(m, +P.sig), (a, b) => a - b); return { plots: [{ n: 'OsMA', d: h, t: 'hist', colors: histUD(h) }], levels: [0] }; } },
    cci: { name: 'CCI (Commodity Channel Index)', cat: 'Oscillateurs', inputs: [L('len', 20), SRC], calc: (D, P) => ({ plots: [{ n: 'CCI', d: ta.cci(srcOf(D, P.src === 'close' ? 'hlc3' : P.src), +P.len), c: C.b }], levels: [100, 0, -100] }) },
    wpr: { name: 'Williams %R', cat: 'Oscillateurs', inputs: [L('len', 14)], calc: (D, P) => ({ plots: [{ n: '%R', d: ta.wpr(D.c, D.h, D.l, +P.len), c: C.p }], levels: [-20, -50, -80], range: [-100, 0] }) },
    dmi: { name: 'ADX / DMI (mouvement directionnel)', cat: 'Tendance', inputs: [L('len', 14, 'DI'), L('sm', 14, 'Lissage ADX')], calc: (D, P) => { const r = ta.dmi(D.h, D.l, D.c, +P.len, +P.sm); return { plots: [{ n: 'ADX', d: r.adx, c: C.r, w: 2 }, { n: '+DI', d: r.plus, c: C.b }, { n: '-DI', d: r.minus, c: C.o }], levels: [25] }; } },
    adx: { name: 'ADX seul', cat: 'Tendance', inputs: [L('len', 14)], calc: (D, P) => ({ plots: [{ n: 'ADX', d: ta.dmi(D.h, D.l, D.c, +P.len).adx, c: C.r, w: 2 }], levels: [25] }) },
    atr: { name: 'ATR (Average True Range)', cat: 'Volatilité', inputs: [L('len', 14)], calc: (D, P) => ({ plots: [{ n: 'ATR', d: ta.atr(D.h, D.l, D.c, +P.len), c: C.r }] }) },
    adr: { name: 'Amplitude moyenne journalière (ADR)', cat: 'Volatilité', inputs: [L('len', 14)], calc: (D, P) => ({ plots: [{ n: 'ADR', d: ta.sma(D.h.map((x, i) => x - D.l[i]), +P.len), c: C.o }] }) },
    mom: { name: 'Momentum', cat: 'Oscillateurs', inputs: [L('len', 10), SRC], calc: (D, P) => ({ plots: [{ n: 'Mom', d: ta.mom(srcOf(D, P.src), +P.len), c: C.b }], levels: [0] }) },
    roc: { name: 'ROC (Rate of Change)', cat: 'Oscillateurs', inputs: [L('len', 9), SRC], calc: (D, P) => ({ plots: [{ n: 'ROC', d: ta.roc(srcOf(D, P.src), +P.len), c: C.b }], levels: [0] }) },
    trix: { name: 'TRIX', cat: 'Oscillateurs', inputs: [L('len', 18)], calc: (D, P) => { const e = ta.ema(ta.ema(ta.ema(D.c.map(Math.log), +P.len), +P.len), +P.len); return { plots: [{ n: 'TRIX', d: ta.change(e).map(x => ok(x) ? x * 10000 : null), c: C.r }], levels: [0] }; } },
    uo: { name: 'Ultimate Oscillator', cat: 'Oscillateurs', inputs: [L('a', 7, 'Court'), L('b', 14, 'Moyen'), L('c', 28, 'Long')], calc: (D, P) => {
      const bp = D.c.map((c, i) => c - Math.min(D.l[i], i ? D.c[i - 1] : D.l[i])), tr = D.c.map((c, i) => Math.max(D.h[i], i ? D.c[i - 1] : D.h[i]) - Math.min(D.l[i], i ? D.c[i - 1] : D.l[i]));
      const av = n => op(ta.sum(bp, n), ta.sum(tr, n), (a, b) => b ? a / b : 0), a = av(+P.a), b = av(+P.b), c = av(+P.c);
      return { plots: [{ n: 'UO', d: a.map((x, i) => ok(x) && ok(b[i]) && ok(c[i]) ? 100 * (4 * x + 2 * b[i] + c[i]) / 7 : null), c: C.r }], levels: [70, 30] };
    } },
    ao: { name: 'Awesome Oscillator', cat: 'Bill Williams', inputs: [], calc: D => { const h = op(ta.sma(D.hl2, 5), ta.sma(D.hl2, 34), (a, b) => a - b); return { plots: [{ n: 'AO', d: h, t: 'hist', colors: histUD(h) }], levels: [0] }; } },
    ac: { name: 'Accelerator Oscillator', cat: 'Bill Williams', inputs: [], calc: D => { const ao = op(ta.sma(D.hl2, 5), ta.sma(D.hl2, 34), (a, b) => a - b), h = op(ao, ta.sma(ao, 5), (a, b) => a - b); return { plots: [{ n: 'AC', d: h, t: 'hist', colors: histUD(h) }], levels: [0] }; } },
    gator: { name: 'Gator Oscillator', cat: 'Bill Williams', inputs: [], calc: D => {
      const j = shift(ta.smma(D.hl2, 13), 8), t = shift(ta.smma(D.hl2, 8), 5), l = shift(ta.smma(D.hl2, 5), 3), u = op(j, t, (a, b) => Math.abs(a - b)), d = op(t, l, (a, b) => -Math.abs(a - b));
      return { plots: [{ n: 'Haut', d: u, t: 'hist', colors: histUD(u) }, { n: 'Bas', d: d, t: 'hist', colors: histUD(d.map(x => ok(x) ? -x : null)) }], levels: [0] };
    } },
    bwmfi: { name: 'Market Facilitation Index (BW MFI)', cat: 'Bill Williams', inputs: [], calc: D => { const m = D.h.map((h, i) => D.v[i] ? (h - D.l[i]) / D.v[i] : 0); return { plots: [{ n: 'MFI', d: m, t: 'hist', colors: m.map((x, i) => { const up = i && x > m[i - 1], vu = i && D.v[i] > D.v[i - 1]; return up && vu ? '#4caf50' : !up && !vu ? '#795548' : up ? '#2196f3' : '#e91e63'; }) }] }; } },
    mfi: { name: 'MFI (Money Flow Index)', cat: 'Volume', inputs: [L('len', 14)], calc: (D, P) => {
      const raw = D.hlc3.map((p, i) => p * (D.v[i] || 0)), pos = raw.map((x, i) => i && D.hlc3[i] > D.hlc3[i - 1] ? x : 0), neg = raw.map((x, i) => i && D.hlc3[i] < D.hlc3[i - 1] ? x : 0);
      return { plots: [{ n: 'MFI', d: op(ta.sum(pos, +P.len), ta.sum(neg, +P.len), (a, b) => b ? 100 - 100 / (1 + a / b) : 100), c: C.p }], levels: [80, 20] };
    } },
    obv: { name: 'OBV (On Balance Volume)', cat: 'Volume', inputs: [], calc: D => { let s = 0; return { plots: [{ n: 'OBV', d: D.c.map((c, i) => (s += i ? Math.sign(c - D.c[i - 1]) * (D.v[i] || 0) : 0)), c: C.b }] }; } },
    ad: { name: 'Accumulation / Distribution', cat: 'Volume', inputs: [], calc: D => { let s = 0; return { plots: [{ n: 'A/D', d: D.c.map((c, i) => (s += D.h[i] - D.l[i] ? ((c - D.l[i]) - (D.h[i] - c)) / (D.h[i] - D.l[i]) * (D.v[i] || 0) : 0)), c: C.b }] }; } },
    cmf: { name: 'Chaikin Money Flow', cat: 'Volume', inputs: [L('len', 20)], calc: (D, P) => { const mfv = D.c.map((c, i) => D.h[i] - D.l[i] ? ((c - D.l[i]) - (D.h[i] - c)) / (D.h[i] - D.l[i]) * (D.v[i] || 0) : 0); return { plots: [{ n: 'CMF', d: op(ta.sum(mfv, +P.len), ta.sum(D.v, +P.len), (a, b) => b ? a / b : 0), c: C.l }], levels: [0] }; } },
    chaikin: { name: 'Oscillateur de Chaikin', cat: 'Volume', inputs: [L('f', 3, 'Rapide'), L('s', 10, 'Lente')], calc: (D, P) => { let s = 0; const ad = D.c.map((c, i) => (s += D.h[i] - D.l[i] ? ((c - D.l[i]) - (D.h[i] - c)) / (D.h[i] - D.l[i]) * (D.v[i] || 0) : 0)); return { plots: [{ n: 'Chaikin', d: op(ta.ema(ad, +P.f), ta.ema(ad, +P.s), (a, b) => a - b), c: C.r }], levels: [0] }; } },
    force: { name: 'Force Index (Elder)', cat: 'Volume', inputs: [L('len', 13)], calc: (D, P) => ({ plots: [{ n: 'Force', d: ta.ema(D.c.map((c, i) => i ? (c - D.c[i - 1]) * (D.v[i] || 0) : null), +P.len), c: C.r }], levels: [0] }) },
    bears: { name: 'Bears Power', cat: 'Oscillateurs', inputs: [L('len', 13)], calc: (D, P) => { const h = op(D.l, ta.ema(D.c, +P.len), (a, b) => a - b); return { plots: [{ n: 'Bears', d: h, t: 'hist', colors: h.map(() => 'rgba(242,54,69,.7)') }], levels: [0] }; } },
    bulls: { name: 'Bulls Power', cat: 'Oscillateurs', inputs: [L('len', 13)], calc: (D, P) => { const h = op(D.h, ta.ema(D.c, +P.len), (a, b) => a - b); return { plots: [{ n: 'Bulls', d: h, t: 'hist', colors: h.map(() => 'rgba(8,153,129,.7)') }], levels: [0] }; } },
    elder: { name: 'Elder Ray (Bulls + Bears)', cat: 'Oscillateurs', inputs: [L('len', 13)], calc: (D, P) => { const e = ta.ema(D.c, +P.len); return { plots: [{ n: 'Bulls', d: op(D.h, e, (a, b) => a - b), c: C.g }, { n: 'Bears', d: op(D.l, e, (a, b) => a - b), c: C.r }], levels: [0] }; } },
    demarker: { name: 'DeMarker', cat: 'Oscillateurs', inputs: [L('len', 14)], calc: (D, P) => { const mx = D.h.map((h, i) => i ? Math.max(h - D.h[i - 1], 0) : 0), mn = D.l.map((l, i) => i ? Math.max(D.l[i - 1] - l, 0) : 0), a = ta.sma(mx, +P.len), b = ta.sma(mn, +P.len); return { plots: [{ n: 'DeM', d: op(a, b, (x, y) => x + y ? x / (x + y) : 0.5), c: C.b }], levels: [0.7, 0.3], range: [0, 1] }; } },
    rvi: { name: 'RVI (Relative Vigor Index)', cat: 'Oscillateurs', inputs: [L('len', 10)], calc: (D, P) => {
      const sw = s => s.map((_, i) => i >= 3 ? (s[i] + 2 * s[i - 1] + 2 * s[i - 2] + s[i - 3]) / 6 : null);
      const num = sw(D.c.map((c, i) => c - D.o[i])), den = sw(D.h.map((h, i) => h - D.l[i])), r = op(ta.sum(num, +P.len), ta.sum(den, +P.len), (a, b) => b ? a / b : 0);
      return { plots: [{ n: 'RVI', d: r, c: C.g }, { n: 'Signal', d: sw(r), c: C.r }], levels: [0] };
    } },
    rvol: { name: 'Relative Volatility Index', cat: 'Volatilité', inputs: [L('sd', 10, 'Écart-type'), L('len', 14)], calc: (D, P) => { const s = ta.stdev(D.c, +P.sd), ch = ta.change(D.c), u = ta.ema(s.map((x, i) => ch[i] > 0 ? x : 0), +P.len), d = ta.ema(s.map((x, i) => ch[i] <= 0 ? x : 0), +P.len); return { plots: [{ n: 'RVI', d: op(u, d, (a, b) => a + b ? 100 * a / (a + b) : 50), c: C.p }], levels: [80, 20] }; } },
    stddev: { name: 'Écart-type (Standard Deviation)', cat: 'Volatilité', inputs: [L('len', 20)], calc: (D, P) => ({ plots: [{ n: 'StdDev', d: ta.stdev(D.c, +P.len), c: C.b }] }) },
    hv: { name: 'Volatilité historique', cat: 'Volatilité', inputs: [L('len', 10), L('ann', 365, 'Jours par an')], calc: (D, P) => { const lr = D.c.map((c, i) => i ? Math.log(c / D.c[i - 1]) : null); return { plots: [{ n: 'HV', d: ta.stdev(lr, +P.len).map(x => ok(x) ? 100 * x * Math.sqrt(+P.ann) : null), c: C.b }] }; } },
    aroon: { name: 'Aroon', cat: 'Tendance', inputs: [L('len', 14)], calc: (D, P) => { const n = +P.len, up = N(D.c.length), dn = N(D.c.length); for (let i = n; i < D.c.length; i++) { let hi = i, lo = i; for (let j = i - n; j <= i; j++) { if (D.h[j] >= D.h[hi]) hi = j; if (D.l[j] <= D.l[lo]) lo = j; } up[i] = 100 * (n - (i - hi)) / n; dn[i] = 100 * (n - (i - lo)) / n; } return { plots: [{ n: 'Haut', d: up, c: C.o }, { n: 'Bas', d: dn, c: C.b }] }; } },
    vortex: { name: 'Vortex', cat: 'Tendance', inputs: [L('len', 14)], calc: (D, P) => { const vp = D.h.map((h, i) => i ? Math.abs(h - D.l[i - 1]) : 0), vm = D.l.map((l, i) => i ? Math.abs(l - D.h[i - 1]) : 0), tr = ta.sum(ta.tr(D.h, D.l, D.c), +P.len); return { plots: [{ n: 'VI+', d: op(ta.sum(vp, +P.len), tr, (a, b) => a / b), c: C.b }, { n: 'VI-', d: op(ta.sum(vm, +P.len), tr, (a, b) => a / b), c: C.r }], levels: [1] }; } },
    coppock: { name: 'Courbe de Coppock', cat: 'Oscillateurs', inputs: [L('w', 10, 'WMA'), L('l', 14, 'ROC long'), L('s', 11, 'ROC court')], calc: (D, P) => ({ plots: [{ n: 'Coppock', d: ta.wma(op(ta.roc(D.c, +P.l), ta.roc(D.c, +P.s), (a, b) => a + b), +P.w), c: C.b }], levels: [0] }) },
    kst: { name: 'Know Sure Thing (KST)', cat: 'Oscillateurs', inputs: [L('sig', 9, 'Signal')], calc: (D, P) => { const r = (a, b) => ta.sma(ta.roc(D.c, a), b), k = r(10, 10).map((x, i) => [x, r(15, 10)[i], r(20, 10)[i], r(30, 15)[i]].every(ok) ? x + 2 * r(15, 10)[i] + 3 * r(20, 10)[i] + 4 * r(30, 15)[i] : null); return { plots: [{ n: 'KST', d: k, c: C.g }, { n: 'Signal', d: ta.sma(k, +P.sig), c: C.r }], levels: [0] }; } },
    dpo: { name: 'Detrended Price Oscillator', cat: 'Oscillateurs', inputs: [L('len', 21)], calc: (D, P) => { const n = +P.len, m = ta.sma(D.c, n), k = Math.floor(n / 2) + 1; return { plots: [{ n: 'DPO', d: D.c.map((c, i) => ok(m[i]) && i - k >= 0 ? D.c[i - k] - m[i] : null), c: C.b }], levels: [0] }; } },
    cmo: { name: 'Chande Momentum Oscillator', cat: 'Oscillateurs', inputs: [L('len', 9)], calc: (D, P) => { const ch = ta.change(D.c), u = ta.sum(ch.map(x => x > 0 ? x : 0), +P.len), d = ta.sum(ch.map(x => x < 0 ? -x : 0), +P.len); return { plots: [{ n: 'CMO', d: op(u, d, (a, b) => a + b ? 100 * (a - b) / (a + b) : 0), c: C.b }], levels: [50, 0, -50] }; } },
    ppo: { name: 'PPO (Price Oscillator %)', cat: 'Oscillateurs', inputs: [L('f', 12, 'Rapide'), L('s', 26, 'Lente'), L('sig', 9, 'Signal')], calc: (D, P) => { const a = ta.ema(D.c, +P.f), b = ta.ema(D.c, +P.s), p = op(a, b, (x, y) => (x - y) / y * 100), g = ta.ema(p, +P.sig), h = op(p, g, (x, y) => x - y); return { plots: [{ n: 'Hist.', d: h, t: 'hist', colors: histUD(h) }, { n: 'PPO', d: p, c: C.b }, { n: 'Signal', d: g, c: C.o }], levels: [0] }; } },
    bop: { name: 'Balance of Power', cat: 'Oscillateurs', inputs: [L('len', 14, 'Lissage')], calc: (D, P) => ({ plots: [{ n: 'BOP', d: ta.sma(D.c.map((c, i) => D.h[i] - D.l[i] ? (c - D.o[i]) / (D.h[i] - D.l[i]) : 0), +P.len), c: C.r }], levels: [0] }) },
    eom: { name: 'Ease of Movement', cat: 'Volume', inputs: [L('len', 14), L('div', 10000, 'Diviseur')], calc: (D, P) => ({ plots: [{ n: 'EOM', d: ta.sma(D.hl2.map((m, i) => i && D.v[i] ? P.div * (m - D.hl2[i - 1]) * (D.h[i] - D.l[i]) / D.v[i] : 0), +P.len), c: C.l }], levels: [0] }) },
    fisher: { name: 'Fisher Transform', cat: 'Oscillateurs', inputs: [L('len', 9)], calc: (D, P) => { const hh = ta.highest(D.hl2, +P.len), ll = ta.lowest(D.hl2, +P.len), f = N(D.c.length); let v = 0, fi = 0; D.hl2.forEach((x, i) => { if (!ok(hh[i])) return; v = 0.66 * ((hh[i] - ll[i] ? (x - ll[i]) / (hh[i] - ll[i]) : 0.5) - 0.5) + 0.67 * v; v = Math.max(-0.999, Math.min(0.999, v)); fi = 0.5 * Math.log((1 + v) / (1 - v)) + 0.5 * fi; f[i] = fi; }); return { plots: [{ n: 'Fisher', d: f, c: C.b }, { n: 'Signal', d: shift(f, 1), c: C.o }], levels: [1.5, 0, -1.5] }; } },
    chop: { name: 'Choppiness Index', cat: 'Volatilité', inputs: [L('len', 14)], calc: (D, P) => { const n = +P.len, s = ta.sum(ta.tr(D.h, D.l, D.c), n), hh = ta.highest(D.h, n), ll = ta.lowest(D.l, n); return { plots: [{ n: 'CHOP', d: s.map((x, i) => ok(x) && hh[i] - ll[i] ? 100 * Math.log10(x / (hh[i] - ll[i])) / Math.log10(n) : null), c: C.b }], levels: [61.8, 38.2] }; } },
    bbpct: { name: 'Bollinger %B', cat: 'Volatilité', inputs: [L('len', 20), L('mult', 2, 'Écart-type')], calc: (D, P) => { const m = ta.sma(D.c, +P.len), sd = ta.stdev(D.c, +P.len); return { plots: [{ n: '%B', d: D.c.map((c, i) => ok(sd[i]) && sd[i] ? (c - (m[i] - P.mult * sd[i])) / (2 * P.mult * sd[i]) : null), c: C.c }], levels: [1, 0.5, 0] }; } },
    bbw: { name: 'Bollinger BandWidth', cat: 'Volatilité', inputs: [L('len', 20), L('mult', 2, 'Écart-type')], calc: (D, P) => { const m = ta.sma(D.c, +P.len), sd = ta.stdev(D.c, +P.len); return { plots: [{ n: 'BBW', d: op(m, sd, (a, b) => 2 * P.mult * b / a * 100), c: C.b }] }; } },
    volsub: { name: 'Volume (fenêtre séparée)', cat: 'Volume', inputs: [L('ma', 20, 'Moyenne')], calc: (D, P) => ({ plots: [{ n: 'Volume', d: D.v, t: 'hist', colors: D.c.map((x, i) => x >= D.o[i] ? 'rgba(8,153,129,.6)' : 'rgba(242,54,69,.6)') }, { n: 'Moy.', d: ta.sma(D.v, +P.ma), c: C.b }] }) },
    volosc: { name: 'Oscillateur de volume', cat: 'Volume', inputs: [L('f', 5, 'Court'), L('s', 10, 'Long')], calc: (D, P) => ({ plots: [{ n: 'VO', d: op(ta.ema(D.v, +P.f), ta.ema(D.v, +P.s), (a, b) => b ? 100 * (a - b) / b : 0), c: C.b }], levels: [0] }) },
    mass: { name: 'Mass Index', cat: 'Volatilité', inputs: [L('len', 25)], calc: (D, P) => { const r = D.h.map((h, i) => h - D.l[i]), e = ta.ema(r, 9), e2 = ta.ema(e, 9); return { plots: [{ n: 'Mass', d: ta.sum(op(e, e2, (a, b) => b ? a / b : 1), +P.len), c: C.b }], levels: [27, 26.5] }; } },
    tsi: { name: 'True Strength Index', cat: 'Oscillateurs', inputs: [L('l', 25, 'Long'), L('s', 13, 'Court'), L('sig', 13, 'Signal')], calc: (D, P) => { const ch = ta.change(D.c), a = ta.ema(ta.ema(ch, +P.l), +P.s), b = ta.ema(ta.ema(ch.map(x => ok(x) ? Math.abs(x) : null), +P.l), +P.s), t = op(a, b, (x, y) => y ? 100 * x / y : 0); return { plots: [{ n: 'TSI', d: t, c: C.b }, { n: 'Signal', d: ta.ema(t, +P.sig), c: C.r }], levels: [0] }; } },
    crsi: { name: 'Connors RSI', cat: 'Oscillateurs', inputs: [L('r', 3, 'RSI'), L('s', 2, 'Série'), L('p', 100, 'Rang ROC')], calc: (D, P) => {
      const streak = []; D.c.forEach((c, i) => { const p = i ? streak[i - 1] : 0; streak.push(!i ? 0 : c > D.c[i - 1] ? (p > 0 ? p + 1 : 1) : c < D.c[i - 1] ? (p < 0 ? p - 1 : -1) : 0); });
      const r1 = ta.rsi(D.c, +P.r), r2 = ta.rsi(streak, +P.s), roc = ta.roc(D.c, 1), rank = roc.map((x, i) => { if (i < +P.p) return null; let k = 0; for (let j = i - P.p; j < i; j++) if (roc[j] < x) k++; return 100 * k / P.p; });
      return { plots: [{ n: 'CRSI', d: r1.map((x, i) => ok(x) && ok(r2[i]) && ok(rank[i]) ? (x + r2[i] + rank[i]) / 3 : null), c: C.p }], levels: [90, 10] };
    } },
    ulcer: { name: 'Ulcer Index', cat: 'Volatilité', inputs: [L('len', 14)], calc: (D, P) => { const hh = ta.highest(D.c, +P.len), dd = D.c.map((c, i) => ok(hh[i]) ? (100 * (c - hh[i]) / hh[i]) ** 2 : null); return { plots: [{ n: 'Ulcer', d: ta.sma(dd, +P.len).map(x => ok(x) ? Math.sqrt(x) : null), c: C.r }] }; } },
    klinger: { name: 'Oscillateur de Klinger', cat: 'Volume', inputs: [L('f', 34, 'Rapide'), L('s', 55, 'Lent'), L('sig', 13, 'Signal')], calc: (D, P) => { const sv = D.hlc3.map((x, i) => i ? (x >= D.hlc3[i - 1] ? 1 : -1) * (D.v[i] || 0) : 0), k = op(ta.ema(sv, +P.f), ta.ema(sv, +P.s), (a, b) => a - b); return { plots: [{ n: 'KO', d: k, c: C.b }, { n: 'Signal', d: ta.ema(k, +P.sig), c: C.l }], levels: [0] }; } },
    smi: { name: 'SMI Ergodic', cat: 'Oscillateurs', inputs: [L('l', 20, 'Long'), L('s', 5, 'Court'), L('sig', 5, 'Signal')], calc: (D, P) => { const ch = ta.change(D.c), a = ta.ema(ta.ema(ch, +P.s), +P.l), b = ta.ema(ta.ema(ch.map(x => ok(x) ? Math.abs(x) : null), +P.s), +P.l), t = op(a, b, (x, y) => y ? x / y : 0); return { plots: [{ n: 'SMI', d: t, c: C.b }, { n: 'Signal', d: ta.ema(t, +P.sig), c: C.o }], levels: [0] }; } },
  };
  for (const [id, d] of Object.entries(IND)) { d.id = id; d.o = !!d.o; }

  // ------------------------------------------------------------------ scripts perso (JavaScript, API proche de Pine)
  const PAL = ['#2962ff', '#ff9800', '#e91e63', '#4caf50', '#9c27b0', '#00bcd4', '#e3b341', '#f44336'];
  function runScript(code, D, vals = {}) {
    const meta = { name: 'Mon script', overlay: false }, inputs = [], plots = [], levels = [];
    const api = {
      indicator: o => Object.assign(meta, typeof o === 'string' ? { name: o } : o || {}),
      input: (label, def, opts) => { inputs.push({ k: label, l: label, d: def, opts }); return label in vals ? (typeof def === 'number' ? +vals[label] : vals[label]) : def; },
      plot: (d, o = {}) => { plots.push({ n: o.title || o.name || 'Tracé ' + (plots.length + 1), d: Array.from(d, x => ok(x) ? x : null), c: o.color || PAL[plots.length % PAL.length], t: o.style || o.type || 'line', w: o.linewidth || o.width || 2, colors: o.colors }); },
      hline: (v, o = {}) => levels.push(v),
      ta, open: D.o, high: D.h, low: D.l, close: D.c, volume: D.v, time: D.t, hl2: D.hl2, hlc3: D.hlc3, ohlc4: D.ohlc4,
      bar_index: D.c.map((_, i) => i), na: null, nz: (x, y = 0) => ok(x) ? x : y, math: Math,
      series: (fn) => D.c.map((_, i) => fn(i)),
    };
    const f = new Function(...Object.keys(api), '"use strict";\n' + code);
    f(...Object.values(api));
    return { meta, inputs, plots, levels };
  }
  const EXAMPLE = `// Script perso — JavaScript avec une API proche de Pine Script.
// Données : open high low close volume time hl2 hlc3 ohlc4 (tableaux), bar_index
// Fonctions : ta.sma ta.ema ta.rma ta.wma ta.hma ta.rsi ta.atr ta.stdev ta.highest ta.lowest
//             ta.change ta.roc ta.cci ta.stoch ta.linreg ta.crossover ta.crossunder ta.dmi ...
// Tracés : plot(tableau, {title, color, style:'line'|'hist'|'dots'|'step'|'area', linewidth})
//          hline(valeur)   input('Nom', valeurParDéfaut)   indicator({name, overlay:true|false})

indicator({ name: 'RSI lissé', overlay: false });
const periode = input('Période', 14);
const lissage = input('Lissage', 5);
const r = ta.rsi(close, periode);
plot(r, { title: 'RSI', color: '#7e57c2' });
plot(ta.ema(r, lissage), { title: 'RSI lissé', color: '#e3b341' });
hline(70); hline(30);
`;

  G.GFSInd = { list: IND, ta, runScript, EXAMPLE };
})(window);
