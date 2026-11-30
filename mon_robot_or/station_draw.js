// Gold_finger — onglet Graphiques : outils de dessin (barre latérale, groupes comme sur TradingView).
// Chaque outil : n = nombre de points (0 = main levée, -1 = points libres jusqu'au double-clic), draw(E, g, d).
// E dessine ET mémorise les formes (pour savoir sur quoi on clique).
(function (G) {
  'use strict';
  const FIB_R = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const FIB_E = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618, 2, 2.618];
  const FIB_COL = ['#787b86', '#f23645', '#ff9800', '#4caf50', '#089981', '#00bcd4', '#787b86', '#2962ff', '#9c27b0', '#e91e63', '#f23645'];
  const FIBSEQ = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y }), mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }), mid = (a, b) => lerp(a, b, 0.5), len = a => Math.hypot(a.x, a.y);
  const rgba = (c, a) => { if (!c || c[0] !== '#') return c; const n = parseInt(c.length === 4 ? c.slice(1).split('').map(x => x + x).join('') : c.slice(1, 7), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  // ------------------------------------------------------------------ « pinceau » : dessine + mémorise les formes cliquables
  function makeEnv(ctx, base) {
    const E = Object.assign({ ctx, shapes: [], st: { color: '#2962ff', w: 1, dash: false, fill: 0.15 } }, base);
    const stroke = (o = {}) => { ctx.strokeStyle = o.color || E.st.color; ctx.lineWidth = o.w || E.st.w; ctx.setLineDash(o.dash ?? E.st.dash ? [6, 4] : []); };
    E.line = (a, b, o = {}) => { stroke(o); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); if (!o.nohit) E.shapes.push({ k: 'seg', a, b }); };
    E.ext = (a, b, back = false) => { const d = sub(b, a), L = len(d) || 1, u = mul(d, 1e4 / L); return [back ? sub(a, u) : a, add(b, u)]; };
    E.ray = (a, b, o) => { const [p, q] = E.ext(a, b); E.line(p, q, o); };
    E.xline = (a, b, o) => { const [p, q] = E.ext(a, b, true); E.line(p, q, o); };
    E.hl = (y, x0 = 0, x1 = E.w, o) => E.line({ x: x0, y }, { x: x1, y }, o);
    E.vl = (x, o) => E.line({ x, y: 0 }, { x, y: E.h }, o);
    E.poly = (pts, o = {}) => {
      if (pts.length < 2) return; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y)); if (o.close) ctx.closePath();
      if (o.fill) { ctx.fillStyle = rgba(o.fillColor || o.color || E.st.color, o.fill === true ? E.st.fill : o.fill); ctx.fill(); }
      if (o.stroke !== false) { stroke(o); ctx.stroke(); }
      E.shapes.push({ k: 'poly', pts, close: !!o.close, fill: !!o.fill });
    };
    E.rect = (a, b, o = {}) => E.poly([a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], Object.assign({ close: true }, o));
    E.circle = (c, r, o = {}) => { ctx.beginPath(); ctx.arc(c.x, c.y, Math.abs(r), 0, Math.PI * 2); if (o.fill) { ctx.fillStyle = rgba(o.fillColor || o.color || E.st.color, o.fill === true ? E.st.fill : o.fill); ctx.fill(); } if (o.stroke !== false) { stroke(o); ctx.stroke(); } E.shapes.push({ k: 'circ', c, r: Math.abs(r), fill: !!o.fill }); };
    E.ellipse = (c, rx, ry, o = {}) => { ctx.beginPath(); ctx.ellipse(c.x, c.y, Math.abs(rx) || 1, Math.abs(ry) || 1, o.rot || 0, 0, Math.PI * 2); if (o.fill) { ctx.fillStyle = rgba(o.color || E.st.color, E.st.fill); ctx.fill(); } stroke(o); ctx.stroke(); E.shapes.push({ k: 'box', x0: c.x - Math.abs(rx), y0: c.y - Math.abs(ry), x1: c.x + Math.abs(rx), y1: c.y + Math.abs(ry) }); };
    E.arc = (c, r, a0, a1, o = {}) => { stroke(o); ctx.beginPath(); ctx.arc(c.x, c.y, Math.abs(r), a0, a1, o.ccw); ctx.stroke(); const pts = []; for (let k = 0; k <= 16; k++) { const t = a0 + (a1 - a0) * k / 16; pts.push({ x: c.x + Math.abs(r) * Math.cos(t), y: c.y + Math.abs(r) * Math.sin(t) }); } E.shapes.push({ k: 'poly', pts }); };
    E.curve = (pts, o = {}) => { stroke(o); ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); if (pts.length === 3) ctx.quadraticCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y); else ctx.bezierCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y, pts[3].x, pts[3].y); ctx.stroke(); const s = []; for (let k = 0; k <= 20; k++) { const t = k / 20; if (pts.length === 3) { const a = lerp(pts[0], pts[1], t), b = lerp(pts[1], pts[2], t); s.push(lerp(a, b, t)); } else { const a = lerp(pts[0], pts[1], t), b = lerp(pts[1], pts[2], t), c = lerp(pts[2], pts[3], t); s.push(lerp(lerp(a, b, t), lerp(b, c, t), t)); } } E.shapes.push({ k: 'poly', pts: s }); };
    E.head = (a, b, sz = 10, o = {}) => { const d = sub(b, a), L = len(d) || 1, u = mul(d, 1 / L), n = { x: -u.y, y: u.x }; const p1 = add(sub(b, mul(u, sz)), mul(n, sz * 0.55)), p2 = sub(sub(b, mul(u, sz)), mul(n, sz * 0.55)); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.closePath(); ctx.fillStyle = o.color || E.st.color; ctx.fill(); };
    E.text = (s, x, y, o = {}) => {
      const size = o.size || 12; ctx.font = `${o.bold ? '600 ' : ''}${size}px -apple-system, "Segoe UI", system-ui, sans-serif`; ctx.setLineDash([]);
      const lines = String(s ?? '').split('\n'), w = Math.max(...lines.map(l => ctx.measureText(l).width)), lh = size * 1.3, H = lines.length * lh, pad = o.bg ? (o.pad ?? 5) : 0;
      let x0 = o.align === 'right' ? x - w - 2 * pad : o.align === 'center' ? x - w / 2 - pad : x, y0 = o.base === 'bottom' ? y - H - 2 * pad : o.base === 'middle' ? y - H / 2 - pad : y;
      if (o.bg) { ctx.fillStyle = o.bg; const r = o.radius ?? 3; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, w + 2 * pad, H + 2 * pad, r) : ctx.rect(x0, y0, w + 2 * pad, H + 2 * pad); ctx.fill(); if (o.border) { ctx.strokeStyle = o.border; ctx.lineWidth = 1; ctx.stroke(); } }
      ctx.fillStyle = o.color || E.st.color; ctx.textBaseline = 'top'; lines.forEach((l, k) => ctx.fillText(l, x0 + pad, y0 + pad + k * lh + (lh - size) / 2));
      if (!o.nohit) E.shapes.push({ k: 'box', x0, y0, x1: x0 + w + 2 * pad, y1: y0 + H + 2 * pad });
      return { x0, y0, x1: x0 + w + 2 * pad, y1: y0 + H + 2 * pad };
    };
    E.tag = (s, x, y, bg, align = 'center', fg = '#fff') => E.text(s, x, y, { bg, color: fg, align, base: 'middle', size: 11, pad: 4, nohit: true });
    E.dot = (p, r = 3, c) => { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fillStyle = c || E.st.color; ctx.fill(); };
    E.glyph = (s, x, y, size = 18) => { ctx.font = `${size}px "Segoe UI Emoji", "Apple Color Emoji", system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = E.st.color; ctx.fillText(s, x, y); ctx.textAlign = 'left'; E.shapes.push({ k: 'box', x0: x - size / 2, y0: y - size / 2, x1: x + size / 2, y1: y + size / 2 }); };
    return E;
  }

  // ------------------------------------------------------------------ dessins réutilisables
  const label = (E, g, names, ratios) => g.forEach((p, i) => { const up = i === 0 ? g[1] && g[1].y > p.y : g[i - 1].y > p.y; E.tag(names[i] + (ratios && ratios[i] ? ' ' + ratios[i] : ''), p.x, p.y + (up ? -12 : 12), rgba(E.st.color, 0.9)); });
  const ratio = (a, b) => (Math.abs(a) > 1e-12 ? Math.abs(b / a).toFixed(3) : '—');
  const pitch = (E, o, b, c) => {
    const m = mid(b, c), dir = sub(m, o);
    E.ray(o, m); E.ray(b, add(b, dir)); E.ray(c, add(c, dir)); E.line(b, c, { dash: true });
    const far = mul(dir, 1e4 / (len(dir) || 1)); E.poly([b, add(b, far), add(c, far), c], { close: true, fill: 0.06, stroke: false });
  };
  function fibLevels(E, d, a, b, levels, ext = false, x0, x1) {
    const pA = d.pts[0].p, pB = d.pts[1].p; x0 = x0 ?? Math.min(a.x, b.x); x1 = x1 ?? Math.max(a.x, b.x, x0 + 40);
    levels.forEach((lv, j) => {
      const pr = ext ? lv.base + lv.delta : pB - (pB - pA) * lv, y = E.Y(pr); if (y == null) return;
      const col = (d.levelColors || FIB_COL)[j % FIB_COL.length];
      if (j < levels.length - 1 && !ext) { const yn = E.Y(pB - (pB - pA) * levels[j + 1]); if (yn != null) { E.ctx.fillStyle = rgba(col, 0.06); E.ctx.fillRect(x0, Math.min(y, yn), x1 - x0, Math.abs(yn - y)); } }
      E.hl(y, x0, d.extend ? E.w : x1, { color: col, w: lv === 0.5 ? 2 : 1 });
      E.text(`${ext ? lv.lv : lv} (${E.fmtP(pr)})`, x0 + 3, y - 1, { color: col, size: 11, base: 'bottom', nohit: true });
    });
  }
  function profile(E, t0, t1, x0, x1) {
    const bars = E.range(t0, t1); if (bars.length < 2) return;
    let lo = Infinity, hi = -Infinity; bars.forEach(b => { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); });
    const rows = 24, step = (hi - lo) / rows || 1, up = new Array(rows).fill(0), dn = new Array(rows).fill(0), any = bars.some(b => b.v > 0);
    bars.forEach(b => { const v = any ? b.v || 0 : 1, a = Math.max(0, Math.floor((b.l - lo) / step)), z = Math.min(rows - 1, Math.floor((b.h - lo) / step)), share = v / (z - a + 1); for (let k = a; k <= z; k++) (b.c >= b.o ? up : dn)[k] += share; });
    const tot = up.map((u, k) => u + dn[k]), mx = Math.max(...tot) || 1, poc = tot.indexOf(mx), W = Math.max(40, (x1 - x0) * 0.6);
    // zone de valeur 70 %
    let va = tot[poc], lo2 = poc, hi2 = poc; const all = tot.reduce((s, x) => s + x, 0);
    while (va < all * 0.7 && (lo2 > 0 || hi2 < rows - 1)) { const nl = lo2 > 0 ? tot[lo2 - 1] : -1, nh = hi2 < rows - 1 ? tot[hi2 + 1] : -1; if (nh >= nl) va += tot[++hi2]; else va += tot[--lo2]; }
    for (let k = 0; k < rows; k++) {
      const yA = E.Y(lo + k * step), yB = E.Y(lo + (k + 1) * step); if (yA == null || yB == null) continue;
      const h = Math.max(1, Math.abs(yA - yB) - 1), y = Math.min(yA, yB) + 0.5, inVA = k >= lo2 && k <= hi2, wu = up[k] / mx * W, wd = dn[k] / mx * W;
      E.ctx.fillStyle = inVA ? 'rgba(41,98,255,.45)' : 'rgba(41,98,255,.18)'; E.ctx.fillRect(x0, y, wu, h);
      E.ctx.fillStyle = inVA ? 'rgba(251,192,45,.45)' : 'rgba(251,192,45,.18)'; E.ctx.fillRect(x0 + wu, y, wd, h);
    }
    const yp = E.Y(lo + (poc + 0.5) * step); if (yp != null) E.hl(yp, x0, x1, { color: '#f23645', w: 2 });
    E.rect({ x: x0, y: E.Y(hi) }, { x: x1, y: E.Y(lo) }, { stroke: false, fill: 0.02 });
  }
  function vwapFrom(E, t0) {
    const bars = E.range(t0, Infinity); if (!bars.length) return; let pv = 0, vv = 0; const any = bars.some(b => b.v > 0), pts = [];
    bars.forEach(b => { const w = any ? b.v || 0 : 1; pv += (b.h + b.l + b.c) / 3 * w; vv += w; if (vv) pts.push({ x: b.x, y: E.Y(pv / vv) }); });
    E.poly(pts.filter(p => p.y != null), { w: 2 });
  }

  // ------------------------------------------------------------------ outils
  const T = {};
  const def = (id, name, ic, n, draw, extra = {}) => (T[id] = Object.assign({ id, name, ic, n, draw }, extra));

  // curseurs
  def('cross', 'Réticule', '✛', 0, null, { cursor: 'crosshair' });
  def('dot', 'Point', '•', 0, null, { cursor: 'default', dotCross: true });
  def('arrowcur', 'Flèche', '➚', 0, null, { cursor: 'default', noCross: true });
  def('eraser', 'Gomme', '⌫', 0, null, { cursor: 'not-allowed', eraser: true });

  // lignes
  def('trend', 'Ligne de tendance', '╱', 2, (E, [a, b]) => E.line(a, b));
  def('ray', 'Rayon', '↗', 2, (E, [a, b]) => E.ray(a, b));
  def('infoline', 'Ligne d\'information', 'ⓘ', 2, (E, [a, b], d) => {
    E.line(a, b); const dp = d.pts[1].p - d.pts[0].p, ang = Math.atan2(a.y - b.y, b.x - a.x) * 180 / Math.PI;
    E.text(`${dp >= 0 ? '+' : ''}${E.fmtP(dp)} (${(dp / d.pts[0].p * 100).toFixed(2)} %)${E.pip(dp)}\n${E.bars(d.pts[0].t, d.pts[1].t)} bougies, ${E.dur(d.pts[1].t - d.pts[0].t)}\n${ang.toFixed(1)}°`, b.x + 8, b.y, { bg: E.bgLabel, color: E.txt, size: 11, base: 'middle' });
  });
  def('extline', 'Ligne étendue', '⟷', 2, (E, [a, b]) => E.xline(a, b));
  def('angle', 'Angle de tendance', '∠', 2, (E, [a, b]) => { E.line(a, b); const ang = Math.atan2(a.y - b.y, b.x - a.x); E.hl(a.y, a.x, a.x + 60, { dash: true }); E.arc(a, 40, -ang < 0 ? -ang : 0, -ang < 0 ? 0 : -ang); E.text(`${(ang * 180 / Math.PI).toFixed(1)}°`, a.x + 46, a.y - 8 * Math.sign(ang || 1), { size: 11, base: 'middle', nohit: true }); });
  def('hline', 'Ligne horizontale', '─', 1, (E, [a], d) => { E.hl(a.y); E.tag(E.fmtP(d.pts[0].p), E.w - 2, a.y, E.st.color, 'right'); if (d.text) E.text(d.text, 6, a.y - 2, { base: 'bottom', size: 11, nohit: true }); }, { hline: true });
  def('hray', 'Rayon horizontal', '⟶', 1, (E, [a], d) => { E.hl(a.y, a.x); E.tag(E.fmtP(d.pts[0].p), E.w - 2, a.y, E.st.color, 'right'); });
  def('vline', 'Ligne verticale', '│', 1, (E, [a], d) => { E.vl(a.x); E.tag(E.fmtT(d.pts[0].t), a.x, E.h - 12, E.st.color); }, { vline: true });
  def('crossline', 'Ligne croisée', '┼', 1, (E, [a], d) => { E.vl(a.x); E.hl(a.y); E.tag(E.fmtP(d.pts[0].p), E.w - 2, a.y, E.st.color, 'right'); });
  def('channel', 'Canal parallèle', '▱', 3, (E, [a, b, c]) => { const off = sub(c, a), off2 = { x: 0, y: c.y - (a.y + (b.y - a.y) * ((c.x - a.x) / ((b.x - a.x) || 1))) }; const a2 = add(a, off2), b2 = add(b, off2); E.line(a, b); E.line(a2, b2); E.line(mid(a, a2), mid(b, b2), { dash: true }); E.poly([a, b, b2, a2], { close: true, fill: true, stroke: false }); void off; });
  def('regression', 'Tendance de régression', '⫽', 2, (E, [a, b], d) => {
    const bars = E.range(Math.min(d.pts[0].t, d.pts[1].t), Math.max(d.pts[0].t, d.pts[1].t)); if (bars.length < 3) return E.line(a, b, { dash: true });
    const n = bars.length; let sx = 0, sy = 0, sxy = 0, sxx = 0; bars.forEach((k, j) => { sx += j; sy += k.c; sxy += j * k.c; sxx += j * j; });
    const sl = (n * sxy - sx * sy) / (n * sxx - sx * sx), ic = (sy - sl * sx) / n; let q = 0; bars.forEach((k, j) => q += (k.c - ic - sl * j) ** 2); const sd = Math.sqrt(q / n);
    const P = (j, off) => ({ x: bars[j].x, y: E.Y(ic + sl * j + off) }), A = P(0, 0), B = P(n - 1, 0), U = [P(0, 2 * sd), P(n - 1, 2 * sd)], D = [P(0, -2 * sd), P(n - 1, -2 * sd)];
    E.line(A, B, { w: 2 }); E.line(U[0], U[1]); E.line(D[0], D[1]); E.poly([U[0], U[1], D[1], D[0]], { close: true, fill: 0.08, stroke: false });
  });
  def('flattop', 'Sommet / creux plat', '⊤', 3, (E, [a, b, c]) => { E.line(a, b); E.hl(c.y, Math.min(a.x, b.x), Math.max(a.x, b.x)); E.poly([a, b, { x: b.x, y: c.y }, { x: a.x, y: c.y }], { close: true, fill: true, stroke: false }); });
  def('disjoint', 'Canal disjoint', '⋀', 3, (E, [a, b, c]) => { const d2 = { x: b.x, y: c.y - (b.y - a.y) }; E.line(a, b); E.line({ x: a.x, y: c.y }, d2); E.poly([a, b, d2, { x: a.x, y: c.y }], { close: true, fill: true, stroke: false }); });
  def('pitchfork', 'Fourchette d\'Andrews', 'Ψ', 3, (E, [a, b, c]) => pitch(E, a, b, c));
  def('schiff', 'Fourchette de Schiff', 'Ψ', 3, (E, [a, b, c]) => pitch(E, { x: a.x, y: (a.y + b.y) / 2 }, b, c));
  def('mschiff', 'Schiff modifiée', 'Ψ', 3, (E, [a, b, c]) => pitch(E, mid(a, b), b, c));
  def('insidepf', 'Fourchette intérieure', 'Ψ', 3, (E, [a, b, c]) => { const o = mid(a, b); pitch(E, o, mid(o, b), mid(o, c)); E.line(a, b, { dash: true }); E.line(b, c, { dash: true }); });

  // Fibonacci & Gann
  def('fib', 'Retracement de Fibonacci', 'φ', 2, (E, [a, b], d) => { E.line(a, b, { dash: true }); fibLevels(E, d, a, b, d.levels || FIB_R); });
  def('fibext', 'Extension de Fibonacci (tendance)', 'φ⁺', 3, (E, [a, b, c], d) => { E.line(a, b, { dash: true }); E.line(b, c, { dash: true }); const delta = d.pts[1].p - d.pts[0].p; fibLevels(E, d, c, c, FIB_E.map(lv => ({ lv, base: d.pts[2].p, delta: delta * lv })), true, Math.min(c.x, b.x), Math.max(c.x, b.x) + 60); });
  def('fibchannel', 'Canal de Fibonacci', 'φ▱', 3, (E, [a, b, c]) => { const off = { x: 0, y: c.y - (a.y + (b.y - a.y) * ((c.x - a.x) / ((b.x - a.x) || 1))) }; [0, 0.382, 0.5, 0.618, 1, 1.618].forEach((lv, j) => { const o = mul(off, lv); E.ray(add(a, o), add(b, o), { color: FIB_COL[(j + 1) % FIB_COL.length] }); }); });
  def('fibtime', 'Zones temporelles de Fibonacci', 'φ│', 2, (E, [a, b]) => { const dx = b.x - a.x; FIBSEQ.forEach((k, j) => { const x = a.x + dx * k; if (x > -5 && x < E.w + 5) { E.vl(x, { color: FIB_COL[j % FIB_COL.length] }); E.text(String(k), x + 2, E.h - 16, { size: 10, nohit: true }); } }); });
  def('fibfan', 'Éventail de vitesse (Fibonacci)', 'φ⋰', 2, (E, [a, b]) => { [0.25, 0.382, 0.5, 0.618, 0.75, 1].forEach((lv, j) => { const col = FIB_COL[(j + 1) % FIB_COL.length]; E.ray(a, { x: b.x, y: a.y + (b.y - a.y) * lv }, { color: col }); E.ray(a, { x: a.x + (b.x - a.x) * lv, y: b.y }, { color: col }); }); E.rect(a, b, { dash: true, fill: 0.03 }); });
  def('fibtrendtime', 'Temps de Fibonacci (tendance)', 'φ⇥', 3, (E, [a, b, c]) => { const dx = b.x - a.x; [0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.618, 3.618, 4.236].forEach((lv, j) => { const x = c.x + dx * lv; E.vl(x, { color: FIB_COL[j % FIB_COL.length] }); E.text(String(lv), x + 2, 4, { size: 10, nohit: true }); }); E.line(a, b, { dash: true }); E.line(b, c, { dash: true }); });
  def('fibcircles', 'Cercles de Fibonacci', 'φ◯', 2, (E, [a, b]) => { const r = len(sub(b, a)); [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618].forEach((lv, j) => E.circle(mid(a, b), r / 2 * lv * 2, { color: FIB_COL[(j + 1) % FIB_COL.length] })); E.line(a, b, { dash: true }); });
  def('fibspiral', 'Spirale de Fibonacci', 'φ@', 2, (E, [a, b]) => { const R = len(sub(b, a)), a0 = Math.atan2(b.y - a.y, b.x - a.x), pts = []; for (let t = 0; t <= Math.PI * 8; t += 0.08) { const r = R * Math.pow(1.618, -t / (Math.PI / 2)); pts.push({ x: a.x + r * Math.cos(a0 + t), y: a.y + r * Math.sin(a0 + t) }); } for (let t = 0; t <= Math.PI * 2; t += 0.08) { const r = R * Math.pow(1.618, t / (Math.PI / 2)); pts.unshift({ x: a.x + r * Math.cos(a0 - t), y: a.y + r * Math.sin(a0 - t) }); } E.poly(pts); });
  def('fibarcs', 'Arcs de vitesse (Fibonacci)', 'φ◠', 2, (E, [a, b]) => { const r = len(sub(b, a)), up = a.y < b.y; [0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((lv, j) => E.arc(b, r * lv, up ? Math.PI : 0, up ? 2 * Math.PI : Math.PI, { color: FIB_COL[(j + 1) % FIB_COL.length] })); E.line(a, b, { dash: true }); });
  def('fibwedge', 'Coin de Fibonacci', 'φ◸', 3, (E, [a, b, c]) => { E.ray(a, b); E.ray(a, c); const r = len(sub(b, a)), t0 = Math.atan2(b.y - a.y, b.x - a.x), t1 = Math.atan2(c.y - a.y, c.x - a.x); [0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((lv, j) => E.arc(a, r * lv, t0, t1, { color: FIB_COL[(j + 1) % FIB_COL.length], ccw: ((t1 - t0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI < 0 })); });
  def('pitchfan', 'Pitchfan', 'Ψ⋰', 3, (E, [a, b, c]) => { [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((lv, j) => E.ray(a, lerp(b, c, lv), { color: FIB_COL[j % FIB_COL.length] })); E.line(b, c, { dash: true }); });
  def('gannbox', 'Boîte de Gann', '▦', 2, (E, [a, b]) => { const L = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]; E.rect(a, b, { fill: 0.04 }); L.forEach((lv, j) => { const x = a.x + (b.x - a.x) * lv, y = a.y + (b.y - a.y) * lv, col = FIB_COL[j % FIB_COL.length]; E.line({ x, y: a.y }, { x, y: b.y }, { color: col, nohit: true }); E.line({ x: a.x, y }, { x: b.x, y }, { color: col, nohit: true }); }); E.line(a, b, { dash: true, nohit: true }); E.line({ x: a.x, y: b.y }, { x: b.x, y: a.y }, { dash: true, nohit: true }); });
  def('gannsqfixed', 'Carré de Gann fixe', '◰', 2, (E, [a, b]) => { const s = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)), q = { x: a.x + s * Math.sign(b.x - a.x || 1), y: a.y + s * Math.sign(b.y - a.y || 1) }; T.gannsq.draw(E, [a, q]); });
  def('gannsq', 'Carré de Gann', '◫', 2, (E, [a, b]) => { E.rect(a, b, { fill: 0.04 }); [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4].forEach(lv => { const x = a.x + (b.x - a.x) * lv, y = a.y + (b.y - a.y) * lv; E.line({ x, y: a.y }, { x, y: b.y }, { nohit: true, color: rgba(E.st.color, 0.5) }); E.line({ x: a.x, y }, { x: b.x, y }, { nohit: true, color: rgba(E.st.color, 0.5) }); }); E.line(a, b, { nohit: true }); E.line({ x: a.x, y: b.y }, { x: b.x, y: a.y }, { nohit: true }); E.line(a, { x: b.x, y: mid(a, b).y }, { nohit: true, dash: true }); E.line(a, { x: mid(a, b).x, y: b.y }, { nohit: true, dash: true }); });
  def('gannfan', 'Éventail de Gann', '⋰', 2, (E, [a, b]) => { const dx = b.x - a.x, dy = b.y - a.y; [[1, 8], [1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [8, 1]].forEach(([p, t], j) => { E.ray(a, { x: a.x + dx * t / Math.max(p, t), y: a.y + dy * p / Math.max(p, t) }, { color: FIB_COL[(j + 1) % FIB_COL.length] }); const e = { x: a.x + dx * t / Math.max(p, t), y: a.y + dy * p / Math.max(p, t) }; E.text(`${p}x${t}`, e.x + 3, e.y, { size: 10, nohit: true }); }); });

  // figures
  const pattern = (id, name, ic, names, extra) => def(id, name, ic, names.length, (E, g, d) => { E.poly(g); if (extra) extra(E, g, d); label(E, g, names); });
  pattern('xabcd', 'Figure XABCD (harmonique)', 'Ⅹ', ['X', 'A', 'B', 'C', 'D'], (E, g, d) => { const p = d.pts.map(q => q.p); E.poly([g[0], g[1], g[2]], { close: true, fill: true, stroke: false }); if (g[4]) E.poly([g[2], g[3], g[4]], { close: true, fill: true, stroke: false }); E.line(g[0], g[2], { dash: true }); if (g[4]) { E.line(g[2], g[4], { dash: true }); E.line(g[0], g[4], { dash: true }); } const r = [, , ratio(p[1] - p[0], p[2] - p[1]), ratio(p[2] - p[1], p[3] - p[2]), p[4] != null ? ratio(p[1] - p[0], p[4] - p[1]) : '']; [2, 3, 4].forEach(i => g[i] && r[i] && E.tag(r[i], mid(g[i - 1], g[i]).x, mid(g[i - 1], g[i]).y, rgba(E.st.color, 0.7))); });
  pattern('cypher', 'Figure Cypher', 'Ⅽ', ['X', 'A', 'B', 'C', 'D'], (E, g) => { E.poly([g[0], g[1], g[2]], { close: true, fill: true, stroke: false }); if (g[4]) E.poly([g[2], g[3], g[4]], { close: true, fill: true, stroke: false }); });
  pattern('hs', 'Tête et épaules', '⛰', ['', 'Épaule', '', 'Tête', '', 'Épaule', ''], (E, g) => { if (g[4]) E.xline(g[2], g[4], { color: '#f23645', dash: true }); });
  pattern('abcd', 'Figure ABCD', 'ⓐ', ['A', 'B', 'C', 'D'], (E, g, d) => { const p = d.pts.map(q => q.p); if (g[2]) E.tag(ratio(p[1] - p[0], p[2] - p[1]), mid(g[1], g[2]).x, mid(g[1], g[2]).y, rgba(E.st.color, 0.7)); if (g[3]) { E.tag(ratio(p[2] - p[1], p[3] - p[2]), mid(g[2], g[3]).x, mid(g[2], g[3]).y, rgba(E.st.color, 0.7)); E.line(g[0], g[2], { dash: true }); E.line(g[1], g[3], { dash: true }); } });
  pattern('tripattern', 'Figure en triangle', '△', ['A', 'B', 'C', 'D'], (E, g) => { E.ray(g[0], g[2], { dash: true }); if (g[3]) E.ray(g[1], g[3], { dash: true }); });
  pattern('threedrives', 'Trois poussées', '③', ['', '1', 'A', '2', 'B', '3', '']);
  pattern('ew_impulse', 'Vague d\'Elliott : impulsion (12345)', '⑤', ['0', '(1)', '(2)', '(3)', '(4)', '(5)']);
  pattern('ew_corr', 'Vague d\'Elliott : correction (ABC)', 'Ⓐ', ['0', '(A)', '(B)', '(C)']);
  pattern('ew_tri', 'Vague d\'Elliott : triangle (ABCDE)', 'Ⓔ', ['0', '(A)', '(B)', '(C)', '(D)', '(E)']);
  pattern('ew_double', 'Vague d\'Elliott : double combinaison (WXY)', 'Ⓦ', ['0', '(W)', '(X)', '(Y)']);
  pattern('ew_triple', 'Vague d\'Elliott : triple combinaison (WXYXZ)', 'Ⓩ', ['0', '(W)', '(X)', '(Y)', '(X)', '(Z)']);
  def('cyclic', 'Lignes cycliques', '⦀', 2, (E, [a, b]) => { const dx = b.x - a.x; if (Math.abs(dx) < 3) return E.vl(a.x); for (let k = 0, x = a.x; k < 200 && x >= -5 && x <= E.w + 5; k++, x = a.x + dx * k) E.vl(x); });
  def('timecycles', 'Cycles temporels', '◠◠', 2, (E, [a, b]) => { const dx = Math.abs(b.x - a.x) || 10; for (let k = -40; k < 80; k++) { const x0 = a.x + dx * k; if (x0 > E.w + dx || x0 < -dx) continue; E.arc({ x: x0 + dx / 2, y: a.y }, dx / 2, Math.PI, 2 * Math.PI); } });
  def('sine', 'Ligne sinusoïdale', '∿', 2, (E, [a, b]) => { const hp = (b.x - a.x) || 10, amp = (b.y - a.y) / 2, cy = a.y + amp, pts = []; for (let x = 0; x <= E.w; x += 2) pts.push({ x, y: cy - amp * Math.cos(Math.PI * (x - a.x) / hp) }); E.poly(pts); });

  // prévision & mesure
  const pos = (E, g, d, long) => {
    const [a, b, c] = g, x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x, x0 + 30), e = d.pts[0].p, tp = d.pts[1].p, sl = d.pts[2].p;
    E.rect({ x: x0, y: a.y }, { x: x1, y: b.y }, { fill: 0.22, fillColor: '#089981', stroke: false });
    E.rect({ x: x0, y: a.y }, { x: x1, y: c.y }, { fill: 0.22, fillColor: '#f23645', stroke: false });
    E.hl(a.y, x0, x1, { color: E.mute, w: 1 });
    if (!E.active) return;   // hors survol / sélection : seulement les zones de couleur (comme TradingView)
    const rr = Math.abs(tp - e) / (Math.abs(e - sl) || 1e-12), cx = (x0 + x1) / 2, qty = d.risk && Math.abs(e - sl) ? d.risk / Math.abs(e - sl) : null;
    E.tag(`Objectif ${E.fmtP(tp)} (${((tp - e) / e * 100).toFixed(2)} %)${E.pip(tp - e)}`, cx, b.y + (b.y < a.y ? -12 : 12), '#089981');
    E.tag(`Stop ${E.fmtP(sl)} (${((sl - e) / e * 100).toFixed(2)} %)${E.pip(sl - e)}`, cx, c.y + (c.y > a.y ? 12 : -12), '#f23645');
    E.tag(`${long ? 'Achat' : 'Vente'} ${E.fmtP(e)} · RR ${rr.toFixed(2)}${qty ? ' · qté ' + qty.toFixed(2) : ''}`, cx, a.y, 'rgba(60,64,74,.95)');
    // simulation : à partir de l'entrée, le prix a-t-il touché l'objectif ou le stop en premier ?
    const bars = E.range(d.pts[0].t, Math.max(d.pts[0].t, d.pts[1].t));
    let res = null;
    for (const k of bars.slice(1)) {
      const hitTp = long ? k.h >= tp : k.l <= tp, hitSl = long ? k.l <= sl : k.h >= sl;
      if (hitSl || hitTp) { res = { k, sl: hitSl, n: bars.indexOf(k) }; break; }   // même bougie : on compte le stop (prudent)
    }
    const pct = v => `${v >= 0 ? '+' : ''}${E.fmtP(v)} (${(v / e * 100).toFixed(2)} %)${E.pip(v)}`, a0 = { x: a.x, y: a.y };
    if (res) {
      const lvl = res.sl ? sl : tp, y = E.Y(lvl), col = res.sl ? '#f23645' : '#089981', pnl = (long ? 1 : -1) * (lvl - e), p = { x: res.k.x, y };
      E.line(a0, p, { color: col, dash: true, w: 1.5, nohit: true }); E.dot(p, 4, col);
      E.tag(`${res.sl ? '✕ Stop touché' : '✓ Objectif atteint'} ${pct(pnl)} · ${res.n} bougie${res.n > 1 ? 's' : ''}`, p.x, y + (y < a.y ? -14 : 14), col, 'center');
    } else if (bars.length > 1) {   // ni objectif ni stop : résultat en cours au dernier prix
      const k = bars[bars.length - 1], pnl = (long ? 1 : -1) * (k.c - e), p = { x: k.x, y: E.Y(k.c) }, col = pnl >= 0 ? '#089981' : '#f23645';
      E.line(a0, p, { color: E.mute, dash: true, w: 1, nohit: true }); E.dot(p, 3, col);
      E.tag(`En cours ${pct(pnl)} · ${bars.length - 1} bougies`, p.x, p.y + (p.y < a.y ? -14 : 14), rgba(col, 0.9), 'center');
    }
  };
  def('long', 'Position acheteuse', '▲', 1, (E, g, d) => pos(E, g, d, true), { position: 1 });
  def('short', 'Position vendeuse', '▼', 1, (E, g, d) => pos(E, g, d, false), { position: -1 });
  def('forecast', 'Prévision', '⤳', 2, (E, [a, b], d) => { E.line(a, b, { dash: true }); E.head(a, b, 10); const dp = d.pts[1].p - d.pts[0].p; E.tag(`${dp >= 0 ? '+' : ''}${E.fmtP(dp)} (${(dp / d.pts[0].p * 100).toFixed(2)} %) · ${E.bars(d.pts[0].t, d.pts[1].t)} bougies`, b.x, b.y + (dp >= 0 ? -14 : 14), dp >= 0 ? '#089981' : '#f23645'); E.dot(a, 4); });
  def('daterange', 'Plage de dates', '↔', 2, (E, [a, b], d) => { E.rect({ x: a.x, y: 0 }, { x: b.x, y: E.h }, { fill: 0.12, stroke: false }); E.vl(a.x, { nohit: true }); E.vl(b.x, { nohit: true }); const bars = E.range(Math.min(d.pts[0].t, d.pts[1].t), Math.max(d.pts[0].t, d.pts[1].t)), vol = bars.reduce((s, k) => s + (k.v || 0), 0); E.line({ x: a.x, y: E.h / 2 }, { x: b.x, y: E.h / 2 }); E.head(a.x < b.x ? { x: a.x, y: E.h / 2 } : { x: b.x, y: E.h / 2 }, a.x < b.x ? { x: b.x, y: E.h / 2 } : { x: a.x, y: E.h / 2 }); E.tag(`${E.bars(d.pts[0].t, d.pts[1].t)} bougies, ${E.dur(d.pts[1].t - d.pts[0].t)}${vol ? ' · vol ' + Math.round(vol).toLocaleString('fr-FR') : ''}`, (a.x + b.x) / 2, E.h / 2 - 16, rgba(E.st.color, 0.9)); });
  def('pricerange', 'Plage de prix', '↕', 2, (E, [a, b], d) => { E.rect({ x: 0, y: a.y }, { x: E.w, y: b.y }, { fill: 0.1, stroke: false }); E.hl(a.y, 0, E.w, { nohit: true }); E.hl(b.y, 0, E.w, { nohit: true }); const dp = d.pts[1].p - d.pts[0].p; E.line({ x: a.x, y: a.y }, { x: a.x, y: b.y }); E.head({ x: a.x, y: a.y }, { x: a.x, y: b.y }); E.tag(`${dp >= 0 ? '+' : ''}${E.fmtP(dp)} (${(dp / d.pts[0].p * 100).toFixed(2)} %)${E.pip(dp)}`, a.x, (a.y + b.y) / 2, rgba(E.st.color, 0.9)); });
  def('dprange', 'Mesure (date et prix)', '📏', 2, (E, [a, b], d) => {
    const dp = d.pts[1].p - d.pts[0].p, cc = dp >= 0 ? '#2962ff' : '#f23645';
    E.rect(a, b, { fill: 0.15, fillColor: cc, stroke: false }); E.line({ x: (a.x + b.x) / 2, y: a.y }, { x: (a.x + b.x) / 2, y: b.y }, { color: cc }); E.line({ x: a.x, y: (a.y + b.y) / 2 }, { x: b.x, y: (a.y + b.y) / 2 }, { color: cc });
    E.head({ x: (a.x + b.x) / 2, y: a.y }, { x: (a.x + b.x) / 2, y: b.y }, 8, { color: cc });
    const vol = E.range(Math.min(d.pts[0].t, d.pts[1].t), Math.max(d.pts[0].t, d.pts[1].t)).reduce((s, k) => s + (k.v || 0), 0);
    E.text(`${dp >= 0 ? '+' : ''}${E.fmtP(dp)} (${(dp / d.pts[0].p * 100).toFixed(2)} %)${E.pip(dp)}\n${E.bars(d.pts[0].t, d.pts[1].t)} bougies, ${E.dur(d.pts[1].t - d.pts[0].t)}${vol ? '\nVol ' + Math.round(vol).toLocaleString('fr-FR') : ''}`, (a.x + b.x) / 2, dp >= 0 ? Math.min(a.y, b.y) - 6 : Math.max(a.y, b.y) + 6, { bg: cc, color: '#fff', align: 'center', base: dp >= 0 ? 'bottom' : 'top', size: 11 });
  });
  def('ruler', 'Règle (mesure temporaire, Maj + glisser)', '📏', 2, (E, g, d) => T.dprange.draw(E, g, d), { temp: true });
  def('barspattern', 'Motif de bougies (copie)', '⧉', 2, (E, [a, b], d) => {
    const bars = E.range(Math.min(d.pts[0].t, d.pts[1].t), Math.max(d.pts[0].t, d.pts[1].t)); if (!bars.length) return; E.rect({ x: a.x, y: E.Y(Math.max(...bars.map(k => k.h))) }, { x: b.x, y: E.Y(Math.min(...bars.map(k => k.l))) }, { dash: true, fill: 0.04 });
    const dx = Math.abs(b.x - a.x) + E.barW, dp = bars[bars.length - 1].c - bars[0].o;
    bars.forEach(k => { const x = k.x + dx, o = E.Y(k.o + dp), c = E.Y(k.c + dp), h = E.Y(k.h + dp), l = E.Y(k.l + dp); E.ctx.strokeStyle = E.ctx.fillStyle = rgba(k.c >= k.o ? E.up : E.down, 0.45); E.ctx.beginPath(); E.ctx.moveTo(x, h); E.ctx.lineTo(x, l); E.ctx.stroke(); E.ctx.fillRect(x - E.barW * 0.35, Math.min(o, c), E.barW * 0.7, Math.max(1, Math.abs(c - o))); });
  });
  def('ghostfeed', 'Flux fantôme (bougies imaginées)', '👻', -1, (E, g) => { E.poly(g, { dash: true, color: E.mute }); for (let i = 1; i < g.length; i++) { const a = g[i - 1], b = g[i], n = Math.max(1, Math.round(Math.abs(b.x - a.x) / E.barW)); for (let k = 0; k < n; k++) { const p0 = lerp(a, b, k / n), p1 = lerp(a, b, (k + 1) / n), up = p1.y < p0.y, wick = Math.abs(p1.y - p0.y) * 0.6 + 3; E.ctx.fillStyle = E.ctx.strokeStyle = rgba(up ? E.up : E.down, 0.4); E.ctx.beginPath(); E.ctx.moveTo((p0.x + p1.x) / 2, Math.min(p0.y, p1.y) - wick); E.ctx.lineTo((p0.x + p1.x) / 2, Math.max(p0.y, p1.y) + wick); E.ctx.stroke(); E.ctx.fillRect((p0.x + p1.x) / 2 - E.barW * 0.35, Math.min(p0.y, p1.y), E.barW * 0.7, Math.max(1, Math.abs(p1.y - p0.y))); } } });
  def('projection', 'Projection', '◺', 3, (E, [a, b, c], d) => { E.poly([a, b, c], { close: true, fill: true }); const r = Math.abs((d.pts[2].p - d.pts[1].p) / ((d.pts[1].p - d.pts[0].p) || 1e-12)); E.tag(`${(r * 100).toFixed(1)} %`, c.x, c.y + (c.y < b.y ? -12 : 12), rgba(E.st.color, 0.9)); });
  def('avwap', 'VWAP ancré', '⚓', 1, (E, [a], d) => { vwapFrom(E, d.pts[0].t); E.dot(a, 4); E.tag('VWAP', a.x, a.y + 14, rgba(E.st.color, 0.9)); });
  def('frvp', 'Profil de volume (plage fixe)', '▤', 2, (E, [a, b], d) => { profile(E, Math.min(d.pts[0].t, d.pts[1].t), Math.max(d.pts[0].t, d.pts[1].t), Math.min(a.x, b.x), Math.max(a.x, b.x)); E.vl(a.x, { dash: true, nohit: true }); E.vl(b.x, { dash: true, nohit: true }); E.shapes.push({ k: 'box', x0: Math.min(a.x, b.x), y0: 0, x1: Math.max(a.x, b.x), y1: E.h }); });
  def('avp', 'Profil de volume ancré', '▥', 1, (E, [a], d) => { profile(E, d.pts[0].t, Infinity, a.x, E.w); E.vl(a.x, { dash: true }); });

  // formes
  def('brush', 'Pinceau', '🖌', 0, (E, g) => E.poly(g, {}), { free: true });
  def('highlighter', 'Surligneur', '🖍', 0, (E, g) => E.poly(g, { w: 12, color: rgba(E.st.color, 0.35) }), { free: true, defColor: '#ffeb3b' });
  def('arrowmarker', 'Marqueur flèche', '➤', 2, (E, [a, b]) => { const d = sub(b, a), L = len(d) || 1, u = mul(d, 1 / L), n = { x: -u.y, y: u.x }, w = Math.min(14, L / 4 + 4), hd = Math.min(L * 0.4, 22); const p = [add(a, mul(n, w / 2)), add(sub(b, mul(u, hd)), mul(n, w / 2)), add(sub(b, mul(u, hd)), mul(n, w)), b, sub(sub(b, mul(u, hd)), mul(n, w)), sub(sub(b, mul(u, hd)), mul(n, w / 2)), sub(a, mul(n, w / 2))]; E.poly(p, { close: true, fill: 0.85 }); });
  def('arrow', 'Flèche', '→', 2, (E, [a, b]) => { E.line(a, b); E.head(a, b, 12); });
  def('arrowup', 'Marque flèche haut', '⬆', 1, (E, [a]) => { E.poly([{ x: a.x, y: a.y }, { x: a.x - 9, y: a.y + 12 }, { x: a.x - 3, y: a.y + 12 }, { x: a.x - 3, y: a.y + 24 }, { x: a.x + 3, y: a.y + 24 }, { x: a.x + 3, y: a.y + 12 }, { x: a.x + 9, y: a.y + 12 }], { close: true, fill: 0.95 }); }, { defColor: '#089981' });
  def('arrowdown', 'Marque flèche bas', '⬇', 1, (E, [a]) => { E.poly([{ x: a.x, y: a.y }, { x: a.x - 9, y: a.y - 12 }, { x: a.x - 3, y: a.y - 12 }, { x: a.x - 3, y: a.y - 24 }, { x: a.x + 3, y: a.y - 24 }, { x: a.x + 3, y: a.y - 12 }, { x: a.x + 9, y: a.y - 12 }], { close: true, fill: 0.95 }); }, { defColor: '#f23645' });
  def('rect', 'Rectangle', '▭', 2, (E, [a, b], d) => { E.rect(a, b, { fill: true }); if (d.text) E.text(d.text, Math.min(a.x, b.x) + 4, Math.min(a.y, b.y) + 3, { size: 11, nohit: true }); if (d.extend) { E.hl(a.y, Math.max(a.x, b.x), E.w, { dash: true, nohit: true }); E.hl(b.y, Math.max(a.x, b.x), E.w, { dash: true, nohit: true }); } }, { defColor: '#9c27b0' });
  def('rotrect', 'Rectangle incliné', '◇', 3, (E, [a, b, c]) => { const d = sub(b, a), L = len(d) || 1, n = { x: -d.y / L, y: d.x / L }, h = (c.x - a.x) * n.x + (c.y - a.y) * n.y, o = mul(n, h); E.poly([a, b, add(b, o), add(a, o)], { close: true, fill: true }); }, { defColor: '#9c27b0' });
  def('path', 'Chemin', '⤷', -1, (E, g) => { E.poly(g); if (g.length > 1) E.head(g[g.length - 2], g[g.length - 1], 10); });
  def('circle', 'Cercle', '◯', 2, (E, [a, b]) => E.circle(a, len(sub(b, a)), { fill: true }), { defColor: '#ff9800' });
  def('ellipse', 'Ellipse', '⬭', 2, (E, [a, b]) => E.ellipse(mid(a, b), (b.x - a.x) / 2, (b.y - a.y) / 2, { fill: true }), { defColor: '#ff9800' });
  def('polyline', 'Polyligne', '⌇', -1, (E, g, d) => E.poly(g, { close: d.closed, fill: d.closed }));
  def('triangle', 'Triangle', '△', 3, (E, g) => E.poly(g, { close: true, fill: true }), { defColor: '#ff9800' });
  def('arc', 'Arc', '⌒', 3, (E, [a, b, c]) => E.curve([a, { x: 2 * c.x - (a.x + b.x) / 2, y: 2 * c.y - (a.y + b.y) / 2 }, b]));
  def('curve', 'Courbe', '∫', 3, (E, [a, b, c]) => { E.curve([a, c, b]); E.line(a, c, { dash: true, nohit: true, color: rgba(E.st.color, 0.3) }); E.line(c, b, { dash: true, nohit: true, color: rgba(E.st.color, 0.3) }); });
  def('dcurve', 'Double courbe', '∾', 4, (E, [a, b, c, d]) => E.curve([a, c, d, b]));

  // annotations
  const bubble = (E, p, s, o = {}) => E.text(s || '…', p.x, p.y, Object.assign({ bg: o.bg || rgba(E.st.color, 0.95), color: '#fff', size: o.size || 12, pad: 6, radius: 6 }, o));
  def('text', 'Texte', 'T', 1, (E, [a], d) => E.text(d.text, a.x, a.y, { size: 12 + 2 * ((d.w || 1) - 1), color: E.st.color, bg: d.bg ? rgba(d.bg, 0.9) : null }), { text: true, defColor: '#e6e8eb' });
  def('atext', 'Texte ancré (fixe à l\'écran)', 'Ŧ', 1, (E, [a], d) => E.text(d.text, a.x, a.y, { size: 12 + 2 * ((d.w || 1) - 1) }), { text: true, screen: true, defColor: '#e6e8eb' });
  def('note', 'Note', '📝', 1, (E, [a], d) => { E.glyph('📌', a.x, a.y - 9, 18); if (E.active) bubble(E, { x: a.x + 10, y: a.y - 30 }, d.text); }, { text: true, defColor: '#ff9800' });
  def('anote', 'Note ancrée', '🗒', 1, (E, [a], d) => { E.glyph('📌', a.x, a.y - 9, 18); if (E.active) bubble(E, { x: a.x + 10, y: a.y - 30 }, d.text); }, { text: true, screen: true, defColor: '#ff9800' });
  def('signpost', 'Panneau', '⚑', 1, (E, [a], d) => { E.line(a, { x: a.x, y: a.y - 40 }); bubble(E, { x: a.x, y: a.y - 40 }, d.text, { align: 'center', base: 'bottom' }); E.dot(a, 3); }, { text: true, defColor: '#2962ff' });
  def('callout', 'Bulle d\'appel', '💬', 2, (E, [a, b], d) => { const r = bubble(E, b, d.text, { base: 'middle' }); const c = { x: Math.max(r.x0, Math.min(a.x, r.x1)), y: a.y < r.y0 ? r.y0 : r.y1 }; E.poly([a, { x: c.x - 6, y: c.y }, { x: c.x + 6, y: c.y }], { close: true, fill: 0.95, stroke: false }); }, { text: true, defColor: '#2962ff' });
  def('comment', 'Commentaire', '🗨', 1, (E, [a], d) => { const r = bubble(E, { x: a.x, y: a.y - 12 }, d.text, { base: 'bottom', radius: 10 }); E.poly([a, { x: a.x, y: r.y1 }, { x: a.x + 12, y: r.y1 }], { close: true, fill: 0.95, stroke: false }); }, { text: true, defColor: '#00bcd4' });
  def('pricelabel', 'Étiquette de prix', '🏷', 1, (E, [a], d) => { const r = bubble(E, { x: a.x + 10, y: a.y }, E.fmtP(d.pts[0].p), { base: 'middle', size: 11 }); E.poly([a, { x: r.x0, y: a.y - 6 }, { x: r.x0, y: a.y + 6 }], { close: true, fill: 0.95, stroke: false }); }, { defColor: '#2962ff' });
  def('pricenote', 'Note de prix', '💲', 2, (E, [a, b], d) => { E.line(a, b); E.dot(a, 3); bubble(E, b, E.fmtP(d.pts[0].p) + (d.text ? '\n' + d.text : ''), { base: 'middle', size: 11 }); }, { defColor: '#2962ff' });
  def('flag', 'Drapeau', '🚩', 1, (E, [a]) => { E.line(a, { x: a.x, y: a.y - 26 }, { w: 2 }); E.poly([{ x: a.x, y: a.y - 26 }, { x: a.x + 16, y: a.y - 21 }, { x: a.x, y: a.y - 16 }], { close: true, fill: 0.95 }); }, { defColor: '#f23645' });

  // icônes / émojis
  const EMOJIS = ['🚀', '🔥', '💰', '⚠️', '✅', '❌', '🎯', '⭐', '💎', '📈', '📉', '🐂', '🐻', '👀', '⏰', '💡', '🛑', '🔔', '👍', '👎', '😀', '😱', '🤔', '💪', '🏁', '🧲', '⚡', '🌙', '☀️', '❤️'];
  def('emoji', 'Icônes et émojis', '😀', 1, (E, [a], d) => E.glyph(d.text || '⭐', a.x, a.y, 18 + 6 * ((d.w || 1) - 1)), { emoji: true });

  // outils ajoutés : pointeur laser (démonstration), image, tableau
  def('demo', 'Démonstration (pointeur laser)', '✨', 0, null, { cursor: 'crosshair', noCross: true, demo: true });
  const IMGS = {};
  def('image', 'Image', '🖼', 2, (E, [a, b], d) => {
    const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    if (d.img) { let im = IMGS[d.id]; if (!im) { im = IMGS[d.id] = new Image(); im.src = d.img; } if (im.complete && im.naturalWidth) E.ctx.drawImage(im, x0, y0, w, h); }
    E.rect(a, b, { fill: d.img ? 0 : 0.08, dash: !d.img });
  }, { image: true, defColor: '#787b86' });
  def('table', 'Tableau', '▦', 1, (E, [a], d) => {
    const rows = String(d.text || '').split('\n').map(r => r.split('|').map(c => c.trim()));
    E.ctx.font = '12px -apple-system, "Segoe UI", system-ui, sans-serif';
    const nc = Math.max(...rows.map(r => r.length)), cw = Array.from({ length: nc }, (_, j) => Math.max(40, ...rows.map(r => E.ctx.measureText(r[j] || '').width + 14))), rh = 22, W = cw.reduce((s, x) => s + x, 0), H = rows.length * rh;
    E.ctx.fillStyle = rgba(E.st.color, 0.12); E.ctx.fillRect(a.x, a.y, W, H); E.ctx.fillStyle = rgba(E.st.color, 0.25); E.ctx.fillRect(a.x, a.y, W, rh);
    E.ctx.strokeStyle = rgba(E.st.color, 0.6); E.ctx.lineWidth = 1; E.ctx.setLineDash([]);
    for (let r = 0; r <= rows.length; r++) { E.ctx.beginPath(); E.ctx.moveTo(a.x, a.y + r * rh); E.ctx.lineTo(a.x + W, a.y + r * rh); E.ctx.stroke(); }
    let x = a.x; for (let j = 0; j <= nc; j++) { E.ctx.beginPath(); E.ctx.moveTo(x, a.y); E.ctx.lineTo(x, a.y + H); E.ctx.stroke(); x += cw[j] || 0; }
    E.ctx.fillStyle = E.txt; E.ctx.textBaseline = 'middle';
    rows.forEach((r, i) => { let xx = a.x; r.forEach((c, j) => { E.ctx.font = `${i === 0 ? '600 ' : ''}12px -apple-system, "Segoe UI", system-ui, sans-serif`; E.ctx.fillText(c, xx + 7, a.y + i * rh + rh / 2); xx += cw[j]; }); });
    E.shapes.push({ k: 'box', x0: a.x, y0: a.y, x1: a.x + W, y1: a.y + H });
  }, { text: true, table: true, defColor: '#2962ff' });

  // icônes au trait (style TradingView) pour la barre de gauche
  const sv = b => `<svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
  const ICONS = {
    cross: sv('<path d="M14 5v18M5 14h18"/>'), dot: sv('<circle cx="14" cy="14" r="2.4" fill="currentColor" stroke="none"/>'),
    arrowcur: sv('<path d="M9 5l11 10-5.2.6 3.2 6.4-2.2 1-3.1-6.5L9 20z"/>'), eraser: sv('<path d="M6 18l8.5-8.5a2 2 0 012.8 0l3.2 3.2a2 2 0 010 2.8L15 21H9z"/><path d="M12 12l5 5M9 21h13"/>'),
    demo: sv('<path d="M5 20c4-1 5-7 9-7s5 5 9 4"/><circle cx="23" cy="17" r="1.8" fill="currentColor"/>'),
    lines: sv('<path d="M7.5 20.5L20.5 7.5"/><circle cx="6" cy="22" r="2"/><circle cx="22" cy="6" r="2"/>'),
    fib: sv('<path d="M5 7h18M5 12h18M5 17h18M5 22h18"/><circle cx="7" cy="22" r="1.6" fill="currentColor"/><circle cx="21" cy="7" r="1.6" fill="currentColor"/>'),
    patterns: sv('<path d="M5 20l5-12 5 9 5-11 3 9"/><circle cx="5" cy="20" r="1.6"/><circle cx="10" cy="8" r="1.6"/><circle cx="15" cy="17" r="1.6"/><circle cx="20" cy="6" r="1.6"/><circle cx="23" cy="15" r="1.6"/>'),
    forecast: sv('<path d="M5 9h18M5 14h18M5 19h18"/><path d="M9 6v16"/><path d="M18 11h3v6h-3z"/>'),
    shapes: sv('<path d="M5 21c2.5-.5 3.5-2.5 5.5-2.5S13 21 15 21"/><path d="M13 17l7.5-9.5a1.6 1.6 0 012.4 2L15.5 19z"/>'),
    annot: sv('<path d="M7 7h14M14 7v15"/>'),
    emoji: sv('<circle cx="14" cy="14" r="8.5"/><circle cx="11" cy="12" r=".9" fill="currentColor"/><circle cx="17" cy="12" r=".9" fill="currentColor"/><path d="M10.5 16.5c1.8 2 5.2 2 7 0"/>'),
    measure: sv('<path d="M7 6v16M21 6v16"/><path d="M14 9l2 5-2 5-2-5z"/>'),
    ruler: sv('<path d="M5 19L19 5l4 4L9 23z"/><path d="M9 15l2 2M12 12l2 2M15 9l2 2"/>'),
    zoom: sv('<circle cx="12.5" cy="12.5" r="6.5"/><path d="M17.5 17.5L23 23M12.5 9.5v6M9.5 12.5h6"/>'),
    magnet: sv('<path d="M8 6v8a6 6 0 0012 0V6"/><path d="M8 10h4M16 10h4M12 6v8a2 2 0 004 0V6"/>'),
    stay: sv('<path d="M6 19.5L16.5 9l2.5 2.5L8.5 22H6z"/><rect x="18" y="17" width="6" height="5" rx="1"/><path d="M19.5 17v-1.5a1.5 1.5 0 013 0V17"/>'),
    lock: sv('<rect x="8" y="13" width="12" height="9" rx="1.5"/><path d="M11 13V9.5a3 3 0 016 0"/>'),
    locked: sv('<rect x="8" y="13" width="12" height="9" rx="1.5"/><path d="M11 13V9.5a3 3 0 016 0V13"/>'),
    eye: sv('<path d="M4 14s3.5-6 10-6 10 6 10 6-3.5 6-10 6S4 14 4 14z"/><circle cx="14" cy="14" r="3"/>'),
    eyeoff: sv('<path d="M4 14s3.5-6 10-6 10 6 10 6-3.5 6-10 6S4 14 4 14z"/><path d="M6 22L22 6"/>'),
    link: sv('<path d="M12 16l4-4"/><path d="M13.5 9.5l1.8-1.8a3.5 3.5 0 015 5l-1.8 1.8M14.5 18.5l-1.8 1.8a3.5 3.5 0 01-5-5l1.8-1.8"/>'),
    trash: sv('<path d="M6 9h16M11 9V6.5h6V9M8.5 9l1 13h9l1-13"/>'),
    undo: sv('<path d="M9 10H17a5 5 0 010 10h-5"/><path d="M12 6L8 10l4 4"/>'),
    tree: sv('<path d="M7 7h14M7 14h14M7 21h14"/><circle cx="4.5" cy="7" r=".8" fill="currentColor"/><circle cx="4.5" cy="14" r=".8" fill="currentColor"/><circle cx="4.5" cy="21" r=".8" fill="currentColor"/>'),
  };

  const GROUPS = [
    { id: 'cursors', name: 'Curseurs', tools: ['cross', 'dot', 'arrowcur', 'demo', 'eraser'] },
    { id: 'lines', name: 'Lignes de tendance', tools: ['trend', 'ray', 'infoline', 'extline', 'angle', 'hline', 'hray', 'vline', 'crossline', 'channel', 'regression', 'flattop', 'disjoint', 'pitchfork', 'schiff', 'mschiff', 'insidepf'] },
    { id: 'fib', name: 'Fibonacci et Gann', tools: ['fib', 'fibext', 'fibchannel', 'fibtime', 'fibfan', 'fibtrendtime', 'fibcircles', 'fibspiral', 'fibarcs', 'fibwedge', 'pitchfan', 'gannbox', 'gannsqfixed', 'gannsq', 'gannfan'] },
    { id: 'patterns', name: 'Figures', tools: ['xabcd', 'cypher', 'hs', 'abcd', 'tripattern', 'threedrives', 'ew_impulse', 'ew_corr', 'ew_tri', 'ew_double', 'ew_triple', 'cyclic', 'timecycles', 'sine'] },
    { id: 'forecast', name: 'Prévision et mesure', tools: ['long', 'short', 'forecast', 'daterange', 'pricerange', 'dprange', 'barspattern', 'ghostfeed', 'projection', 'avwap', 'frvp', 'avp'] },
    { id: 'shapes', name: 'Formes', tools: ['brush', 'highlighter', 'arrowmarker', 'arrow', 'arrowup', 'arrowdown', 'rect', 'rotrect', 'path', 'circle', 'ellipse', 'polyline', 'triangle', 'arc', 'curve', 'dcurve'] },
    { id: 'annot', name: 'Annotations', tools: ['text', 'atext', 'note', 'anote', 'signpost', 'callout', 'comment', 'pricelabel', 'pricenote', 'flag', 'table', 'image'] },
    { id: 'emoji', name: 'Icônes', tools: ['emoji'] },
  ];

  // ------------------------------------------------------------------ « sur quoi a-t-on cliqué ? »
  function segDist(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0; return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); }
  function inPoly(p, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / ((b.y - a.y) || 1e-9) + a.x) c = !c; } return c; }
  function hit(shapes, p, tol = 6) {
    for (const s of shapes) {
      if (s.k === 'seg' && segDist(p, s.a, s.b) < tol) return true;
      if (s.k === 'poly') { for (let i = 1; i < s.pts.length; i++) if (segDist(p, s.pts[i - 1], s.pts[i]) < tol) return true; if (s.close && segDist(p, s.pts[s.pts.length - 1], s.pts[0]) < tol) return true; if (s.fill && inPoly(p, s.pts)) return true; }
      if (s.k === 'circ' && (Math.abs(Math.hypot(p.x - s.c.x, p.y - s.c.y) - s.r) < tol || (s.fill && Math.hypot(p.x - s.c.x, p.y - s.c.y) < s.r))) return true;
      if (s.k === 'box' && p.x >= Math.min(s.x0, s.x1) - 3 && p.x <= Math.max(s.x0, s.x1) + 3 && p.y >= Math.min(s.y0, s.y1) - 3 && p.y <= Math.max(s.y0, s.y1) + 3) return true;
    }
    return false;
  }

  G.GFSDraw = { tools: T, groups: GROUPS, makeEnv, hit, EMOJIS, rgba, ICONS };
})(window);
