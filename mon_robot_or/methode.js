// Gold_finger — méthode « 0,5 » de l'utilisateur (seule logique de signaux du robot).
// Pas de backtest : choix de l'utilisateur. Règles traduites de sa façon de trader :
//   1. Impulsion : depuis le dernier sommet (0) le prix descend franchement (>= MIN_ATR × ATR) jusqu'au plus bas (1),
//      après un premier pullback déjà vérifié (voir findSetup). BOS / CHoCH = simple remarque. Inverse pour l'achat.
//   2. Correction confirmée : une bougie de l'unité du signal CLÔTURE en contre-tendance après le plus bas, ou plus tôt,
//      l'unité inférieure (M5 pour H1, M1 pour M15) casse déjà son dernier petit sommet après le plus bas.
//   3. Ordre en attente à 0,5. SL = 0 (départ de l'impulsion). TP1 = 1 (RR 1:1), TP2 = RR 1:2, TP3 dynamique (trailing).
//   4. Annulé si le prix refait un plus bas sous le 1 avant d'entrer (l'impulsion continue) ou trop vieux.
//   5. Pas exécuté (mais noté au journal) si contradiction : divergence RSI / MACD contre le trade au bout de l'impulsion,
//      ou OB opposé entre l'entrée et le TP1 (rebond probable). La tendance de fond ne filtre pas : elle est notée.
// Gestion : TP1 -> SL à l'entrée (BE) ; TP2 -> SL au TP1 ; ensuite stop suiveur = extrême − k × ATR,
// k = 1,5 normalement, 0,75 si le mouvement faiblit (divergence, CHoCH contraire, OB opposé, grosse bougie contraire).
(function (G) {
  'use strict';
  const P = 3;            // pivot : 3 bougies de chaque côté
  const MIN_ATR = 1.5;    // taille minimale de l'impulsion
  const MAX_LEG = 60;     // durée max de l'impulsion (bougies)
  const LOOK = 150;       // bougies examinées
  const TRAIL_K = 1.5, TRAIL_WEAK_K = 0.75;

  const atrArr = c => {   // ATR de Wilder, même longueur que c (na au début)
    const out = new Array(c.length).fill(null); let a = null;
    for (let i = 1; i < c.length; i++) {
      const tr = Math.max(c[i].high - c[i].low, Math.abs(c[i].high - c[i - 1].close), Math.abs(c[i].low - c[i - 1].close));
      a = i <= 14 ? ((a || 0) * (i - 1) + tr) / i : (a * 13 + tr) / 14;
      out[i] = a;
    }
    return out;
  };
  const emaArr = (v, p) => { const k = 2 / (p + 1); let e = null; return v.map(x => (e = e == null ? x : x * k + e * (1 - k))); };
  const rsiArr = (v, p = 14) => {
    const out = new Array(v.length).fill(null); let ag = 0, al = 0;
    for (let i = 1; i < v.length; i++) {
      const d = v[i] - v[i - 1], g = Math.max(d, 0), l = Math.max(-d, 0);
      if (i <= p) { ag += g / p; al += l / p; if (i === p) out[i] = 100 - 100 / (1 + ag / (al || 1e-10)); }
      else { ag = (ag * (p - 1) + g) / p; al = (al * (p - 1) + l) / p; out[i] = 100 - 100 / (1 + ag / (al || 1e-10)); }
    }
    return out;
  };
  const macdArr = v => { const f = emaArr(v, 12), s = emaArr(v, 26); return v.map((_, i) => f[i] - s[i]); };
  const isPH = (c, k, n = P) => { if (k - n < 0 || k + n >= c.length) return false; for (let j = k - n; j <= k + n; j++) if (j !== k && c[j].high > c[k].high) return false; return true; };
  const isPL = (c, k, n = P) => { if (k - n < 0 || k + n >= c.length) return false; for (let j = k - n; j <= k + n; j++) if (j !== k && c[j].low < c[k].low) return false; return true; };

  // divergence au bout de l'impulsion : pour un SELL, le creux de l'impulsion (iEnd) comparé au creux pivot précédent
  // (5 à 60 bougies avant) — prix plus bas mais RSI / MACD plus haut = divergence haussière = contradiction.
  function divergenceAt(c, iEnd, sell, osc) {
    for (let k = iEnd - 5; k >= Math.max(P, iEnd - 60); k--) {
      if (sell ? !isPL(c, k) : !isPH(c, k)) continue;
      if (osc[k] == null || osc[iEnd] == null) return false;
      return sell ? (c[iEnd].low < c[k].low && osc[iEnd] > osc[k]) : (c[iEnd].high > c[k].high && osc[iEnd] < osc[k]);
    }
    return false;
  }

  // confirmation anticipée sur l'unité inférieure : après le plus bas (temps tEnd), clôture au-dessus d'un petit sommet
  // (pivot 2) formé après ce plus bas. Renvoie le temps (s) de la bougie qui casse, ou null.
  function ltfBreak(ltf, tEnd, sell, tfSec) {
    if (!ltf || ltf.length < 10) return null;
    const step = ltf[ltf.length - 1].time - ltf[ltf.length - 2].time;
    if (!(step > 0 && step < tfSec / 2)) return null;   // pas de vraie petite unité (ex. Yahoo sans M1)
    const c = ltf.slice(0, -1).filter(x => x.time >= tEnd);
    let lvl = null;
    for (let i = 2; i < c.length; i++) {
      const k = i - 2;
      if (k >= 2 && (sell ? isPH(c, k, 2) : isPL(c, k, 2))) lvl = sell ? c[k].high : c[k].low;
      if (lvl != null && (sell ? c[i].close > lvl : c[i].close < lvl)) return c[i].time;
    }
    return null;
  }

  // dernier setup (achat ou vente) sur les bougies du signal. c = bougies (la dernière, en cours, est ignorée pour la structure)
  // Condition (règle de l'utilisateur, 27/11) : un PREMIER pullback déjà vérifié dans le mouvement. Pour un SELL :
  //   sommet Hp -> creux Lp (jambe précédente) -> pullback jusqu'au 0 (plus bas que Hp, même modeste) -> la jambe actuelle
  //   passe sous Lp (le pullback est vérifié) jusqu'au 1. On trade alors la correction de cette jambe, puis les suivantes.
  //   Le tout premier pullback après un retournement n'est pas tradé : c'est lui qui confirme.
  // BOS / CHoCH (pivots de 3 bougies) : seulement notés comme remarque, plus une condition.
  function findSetup(all, sell, ctx) {
    const c = all.slice(Math.max(0, all.length - 1 - LOOK), -1), N = c.length;
    if (N < 40) return null;
    const A = atrArr(c);
    const ph = [], pl = [], sh = [], sl = [];   // pivots 3 (structure, remarque) et petits pivots 2 (jambes / pullbacks)
    for (let k = 2; k < N - 2; k++) {
      if (isPH(c, k)) ph.push(k); if (isPL(c, k)) pl.push(k);
      if (isPH(c, k, 2)) sh.push(k); if (isPL(c, k, 2)) sl.push(k);
    }
    const tops = sell ? sh : sl, bots = sell ? sl : sh;   // départs possibles (0) / bouts des jambes
    for (let t = tops.length - 1; t >= Math.max(0, tops.length - 8); t--) {
      const i0 = tops[t];
      // bout de l'impulsion (1) = extrême après le départ
      let i1 = i0;
      for (let k = i0 + 1; k < N; k++) if (sell ? c[k].low < c[i1].low : c[k].high > c[i1].high) i1 = k;
      if (i1 === i0 || i1 - i0 > MAX_LEG) continue;
      if (tops.some(k => k > i0 && k < i1)) continue;   // la jambe la plus récente
      const p0 = sell ? c[i0].high : c[i0].low, p1 = sell ? c[i1].low : c[i1].high, range = Math.abs(p0 - p1), atr = A[i1] || A[N - 1];
      if (!atr || range < MIN_ATR * atr) continue;
      // premier pullback vérifié : jambe précédente Hp -> Lp, le 0 est un sommet plus bas que Hp, et la jambe actuelle casse Lp
      const iLp = bots.filter(k => k < i0).pop();
      if (iLp == null) continue;
      const iHp = tops.filter(k => k < iLp).pop();
      if (iHp == null || (sell ? c[i0].high >= c[iHp].high : c[i0].low <= c[iHp].low)) continue;
      const lvl = sell ? c[iLp].low : c[iLp].high;
      let iBrk = -1;
      for (let k = i0 + 1; k <= i1; k++) if (sell ? c[k].low < lvl : c[k].high > lvl) { iBrk = k; break; }
      if (iBrk < 0) continue;
      // remarque structure : clôture au-delà du dernier pivot 3 d'avant le départ = BOS, CHoCH si la structure était inverse
      const prev3 = (sell ? pl : ph).filter(k => k < i0).pop();
      let bos = false;
      if (prev3 != null) for (let k = i0 + 1; k <= i1; k++) if (sell ? c[k].close < c[prev3].low : c[k].close > c[prev3].high) { bos = true; break; }
      const t3 = (sell ? ph : pl).filter(k => k < i0).slice(-2);
      const choch = bos && t3.length === 2 && (sell ? c[t3[1]].high > c[t3[0]].high : c[t3[1]].low < c[t3[0]].low);
      // confirmation de la correction
      let iConf = -1;
      for (let k = i1; k < N; k++) if (sell ? c[k].close > c[k].open : c[k].close < c[k].open) { iConf = k; break; }
      const tfSec = c[N - 1].time - c[N - 2].time;
      const ltfT = iConf < 0 ? ltfBreak(ctx.ltf, c[i1].time, sell, tfSec) : null;
      const confirmed = iConf >= 0 || ltfT != null;
      const s = sell ? -1 : 1, entry = p1 - s * range / 2, risk = range / 2;
      const closes = c.map(x => x.close);
      const divR = divergenceAt(c, i1, sell, rsiArr(closes)), divM = divergenceAt(c, i1, sell, macdArr(closes));
      return {
        dir: sell ? 'SELL' : 'BUY', tf: ctx.tf, key: `${ctx.tf}|${sell ? 'S' : 'B'}|${c[i0].time}|${c[i1].time}`,
        t0: c[i0].time, t1: c[i1].time, tBrk: c[iBrk].time, brkLevel: lvl, tHp: c[iHp].time, pHp: sell ? c[iHp].high : c[iHp].low, tLp: c[iLp].time,
        bos, choch, bosLevel: prev3 != null ? (sell ? c[prev3].low : c[prev3].high) : null,
        p0, p1, range, atr, entry, sl: p0, tp1: p1, tp2: entry + s * 2 * risk, tp3ref: entry + s * 3 * risk, risk,
        legBars: i1 - i0, confirmed, confBy: iConf >= 0 ? 'clôture' : ltfT != null ? 'petite unité' : null,
        tConf: iConf >= 0 ? c[iConf].time : ltfT, divR, divM,
        // déjà touché 0,5 depuis la confirmation ? (setup périmé si on arrive en retard)
        touchedSince: iConf >= 0 ? c.slice(iConf + 1).some(x => sell ? x.high >= entry : x.low <= entry) : false,
      };
    }
    return null;
  }

  // contradictions bloquantes + contexte (tendances de fond, OB, score) -> confiance
  function evaluate(st, ctx) {
    const sell = st.dir === 'SELL', why = [], plus = [], block = [];
    if (st.divR) block.push(`divergence ${sell ? 'haussière' : 'baissière'} du RSI au bout de l'impulsion`);
    if (st.divM) block.push(`divergence ${sell ? 'haussière' : 'baissière'} du MACD au bout de l'impulsion`);
    const lo = Math.min(st.entry, st.tp1), hi = Math.max(st.entry, st.tp1);
    for (const o of ctx.obs || []) {
      const opp = sell ? o.res.bull : o.res.bear, same = sell ? o.res.bear : o.res.bull;
      const hit = opp.find(ob => ob.top >= lo && ob.btm <= hi);
      if (hit) block.push(`OB ${sell ? 'haussier (demande)' : 'baissier (offre)'} ${o.tf} entre l'entrée et le TP1 (${hit.btm.toFixed(ctx.dec)} – ${hit.top.toFixed(ctx.dec)}) : rebond probable`);
      const at0 = same.find(ob => sell ? (ob.top >= st.entry && ob.btm <= st.p0) : (ob.btm <= st.entry && ob.top >= st.p0));
      if (at0) plus.push(`OB ${sell ? 'baissier' : 'haussier'} ${o.tf} entre l'entrée et le SL (${at0.btm.toFixed(ctx.dec)} – ${at0.top.toFixed(ctx.dec)}) : zone qui protège le trade`);
    }
    let conf = 60;
    const htf = ctx.htf || [];
    const want = sell ? 'BAISSE' : 'HAUSSE', opp = sell ? 'HAUSSE' : 'BAISSE';
    for (const h of htf) {
      if (h.trend === want) { conf += 8; plus.push(`tendance ${h.tf} dans le même sens`); }
      else if (h.trend === opp) { conf -= 8; why.push(`tendance ${h.tf} en sens inverse (pas bloquant)`); }
      else why.push(`${h.tf} sans tendance claire (range)`);
    }
    if (st.choch) plus.push('remarque : CHoCH pendant l\'impulsion');
    else if (st.bos) plus.push('remarque : BOS pendant l\'impulsion');
    else why.push('remarque : pas de BOS ni de CHoCH (structure à 3 bougies) — pas bloquant');
    if (st.range >= 2.5 * st.atr) { conf += 5; plus.push(`impulsion forte (${(st.range / st.atr).toFixed(1)} ATR)`); }
    if (plus.some(x => /protège/.test(x))) conf += 5;
    if (ctx.net != null) {
      if (ctx.net * (sell ? -1 : 1) > 10) { conf += 5; plus.push(`score multi-facteurs d'accord (net ${ctx.net > 0 ? '+' : ''}${ctx.net})`); }
      else if (ctx.net * (sell ? -1 : 1) < -10) { conf -= 5; why.push(`score multi-facteurs contraire (net ${ctx.net > 0 ? '+' : ''}${ctx.net})`); }
    }
    return { conf: Math.max(35, Math.min(92, Math.round(conf))), plus, why, block };
  }

  // signes de faiblesse du mouvement (pour serrer le stop suiveur du TP3)
  function weakness(c, dir, sinceT, obs) {
    const all = c.slice(0, -1), sell = dir === 'SELL', out = [];
    if (all.length < 40) return out;
    const closes = all.map(x => x.close), A = atrArr(all), N = all.length, atr = A[N - 1];
    // dernier extrême dans le sens du trade
    let iE = N - 1;
    for (let k = N - 1; k >= Math.max(0, N - 40); k--) if (sell ? all[k].low < all[iE].low : all[k].high > all[iE].high) iE = k;
    if (divergenceAt(all, iE, sell, rsiArr(closes))) out.push('divergence RSI contre le trade');
    if (divergenceAt(all, iE, sell, macdArr(closes))) out.push('divergence MACD contre le trade');
    const last = all[N - 1];
    if (Math.abs(last.close - last.open) > 1.5 * atr && (sell ? last.close > last.open : last.close < last.open)) out.push('grosse bougie contraire (> 1,5 ATR)');
    if (window.OB) {
      const st = OB.find(c).structure.find(s => s.time >= sinceT && s.sens === (sell ? 'haussier' : 'baissier'));
      if (st) out.push(`${st.type} ${st.sens} interne`);
    }
    for (const o of obs || []) {
      const opp = sell ? o.res.bull : o.res.bear, px = last.close;
      if (opp.some(ob => px >= ob.btm - 0.3 * atr && px <= ob.top + 0.3 * atr)) out.push(`prix collé à un OB opposé ${o.tf}`);
    }
    return out;
  }

  // ---------------------------------------------------------------- suivi d'un trade de la méthode
  // h.state : PENDING -> ACTIVE -> DONE (h.end = 'SL' | 'BE' | 'TP1' (stop au TP1 après TP2) | 'TRAIL') ; ou CANCEL / EXPIRE.
  // La dernière bougie (en cours) est relue à chaque minute : tout est idempotent. Le stop n'est testé que sur les bougies
  // APRÈS celle où il a été déplacé (dans une même bougie on ne connaît pas l'ordre), plus le prix en direct.
  function step(h, k, ev) {
    const buy = h.dir === 'BUY', s = buy ? 1 : -1, t = k.time * 1000;
    const reach = x => buy ? k.high >= x : k.low <= x, back = x => buy ? k.low <= x : k.high >= x;
    if (h.state === 'PENDING') {
      if (buy ? k.high > h.p1 : k.low < h.p1) { h.state = 'CANCEL'; h.endT = t; ev(h, 'annulé : le prix a refait un ' + (buy ? 'plus haut' : 'plus bas') + ' avant d\'atteindre 0,5 (l\'impulsion continue)', 'cancel'); return; }
      if (!back(h.entry)) {
        if (t - h.t > h.maxWait) { h.state = 'EXPIRE'; h.endT = t; ev(h, 'expiré : 0,5 pas atteint à temps', 'cancel'); }
        return;
      }
      h.state = 'ACTIVE'; h.fillT = Math.max(t, h.t); h.stop = h.sl; h.stopK = t; h.stopWall = Date.now(); h.best = 0; h.ext = h.entry;
      ev(h, `exécuté à ${h.entry.toFixed(h.dec)} (0,5 touché)`, 'fill');
      if (back(h.sl)) { closeAt(h, h.sl, t, ev); return; }   // entrée et SL dans la même bougie : on suppose le pire
    }
    if (h.state !== 'ACTIVE') return;
    if (t > h.stopK && back(h.stop)) { closeAt(h, h.stop, t, ev); return; }
    h.ext = buy ? Math.max(h.ext, k.high) : Math.min(h.ext, k.low);
    const mv = () => { h.stopK = t; h.stopWall = Date.now(); };
    if (h.best < 1 && reach(h.tp1)) { h.best = 1; h.stop = h.entry; mv(); ev(h, `TP1 touché (${h.tp1.toFixed(h.dec)}) : SL déplacé au point d'entrée (BE)`, 'tp'); }
    if (h.best < 2 && reach(h.tp2)) { h.best = 2; h.stop = h.tp1; mv(); h.trailFrom = t; ev(h, `TP2 touché (${h.tp2.toFixed(h.dec)}) : SL déplacé au TP1, TP3 dynamique (stop suiveur)`, 'tp'); }
    if (h.best >= 2) {
      // sans faiblesse : stop suiveur large (jamais sous le TP1) ; mouvement qui faiblit : stop serré et, si le prix est
      // encore au-delà du TP2, pas sous le TP2 -> sortie entre TP2 et TP3
      const weak = h.weak && h.weak.length, k2 = weak ? TRAIL_WEAK_K : TRAIL_K;
      let trail = h.ext - s * k2 * h.atrNow;
      if (weak && k.close != null && (buy ? k.close > h.tp2 && trail < h.tp2 : k.close < h.tp2 && trail > h.tp2)) trail = h.tp2;
      if (buy ? trail > h.stop : trail < h.stop) h.stop = trail;
      if (h.best < 3 && reach(h.tp3ref)) { h.best = 3; ev(h, `niveau RR 1:3 dépassé (${h.tp3ref.toFixed(h.dec)}), le stop suiveur continue`, 'tp'); }
    }
  }
  function closeAt(h, px, t, ev) {
    const r = (h.dir === 'BUY' ? px - h.entry : h.entry - px) / h.risk;
    h.state = 'DONE'; h.exit = px; h.endT = t; h.r = Math.round(r * 100) / 100;
    h.end = h.best === 0 ? 'SL' : h.best === 1 ? 'BE' : Math.abs(px - h.tp1) < 1e-9 ? 'TP1' : 'TRAIL';
    ev(h, `sortie à ${px.toFixed(h.dec)} (${h.end === 'SL' ? 'SL' : h.end === 'BE' ? 'retour au point d\'entrée' : h.end === 'TP1' ? 'stop au TP1' : 'stop suiveur'}) : ${r >= 0 ? '+' : ''}${r.toFixed(2)} R`, 'exit');
  }
  const live = h => h.state === 'PENDING' || h.state === 'ACTIVE';
  // met à jour un trade avec les bougies de son unité (la dernière = en cours) et le prix actuel
  function track(h, candles, price, nowMs, ctx, ev) {
    if (!live(h) || !candles || candles.length < 20) return;
    const A = atrArr(candles); h.atrNow = A[A.length - 1] || h.atr;
    if (h.state === 'ACTIVE' && h.best >= 2 && ctx) {
      const w = weakness(candles, h.dir, Math.floor((h.trailFrom || h.fillT) / 1000), ctx.obs);
      if (w.join() !== (h.weak || []).join()) {
        if (w.length) ev(h, 'le mouvement faiblit (' + w.join(', ') + ') : stop suiveur resserré à ' + TRAIL_WEAK_K + ' ATR', 'weak');
        else if ((h.weak || []).length) ev(h, 'plus de signe de faiblesse : stop suiveur à ' + TRAIL_K + ' ATR', 'weak');
        h.weak = w;
      }
    }
    for (const k of candles) {
      const kt = k.time * 1000;
      if (kt + h.tfMs <= h.t || kt < (h.lastT || 0)) continue;
      step(h, k, ev); h.lastT = kt;
      if (!live(h)) return;
    }
    // prix en direct : stop franchi dans la bougie en cours (au moins 90 s après le dernier déplacement du stop par un TP)
    if (h.state === 'ACTIVE' && price != null && nowMs - (h.stopWall || 0) > 90e3 && (h.dir === 'BUY' ? price <= h.stop : price >= h.stop)) closeAt(h, h.stop, nowMs, ev);
  }

  G.Methode = { findSetup, evaluate, track, weakness, atrArr, live, MIN_ATR, TRAIL_K, TRAIL_WEAK_K };
})(window);
