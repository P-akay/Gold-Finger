// Gold_finger — order blocks « volumétriques » internes, même logique que l'indicateur Price Action Concepts
// fourni par l'utilisateur (structure interne 5 bougies, mode Manual, Positioning « Precise », Hide Overlap « Previous »,
// Mitigation « Absolute », 5 OB par côté), recodée en JavaScript sur les bougies clôturées.
//   - un sommet / creux interne = pivot sur 5 bougies de chaque côté ;
//   - clôture au-dessus du dernier sommet interne (BOS ou CHoCH haussier) -> OB haussier : de la plus basse mèche depuis
//     ce sommet jusqu'au milieu (hl2) de la bougie d'avant ; inverse pour le baissier ;
//   - un nouvel OB qui chevauche le précédent du même côté est ignoré ;
//   - un OB haussier disparaît quand une bougie clôture sous son bas (baissier : au-dessus de son haut).
(function (G) {
  'use strict';
  const LEN = 5, NUM = 5;

  function pivotHigh(c, k) {   // c[k] plus haut que les LEN bougies avant (strict) et après (>=)
    for (let j = k - LEN; j <= k + LEN; j++) if (j !== k && (j < k ? c[j].high >= c[k].high : c[j].high > c[k].high)) return false;
    return true;
  }
  function pivotLow(c, k) {
    for (let j = k - LEN; j <= k + LEN; j++) if (j !== k && (j < k ? c[j].low <= c[k].low : c[j].low < c[k].low)) return false;
    return true;
  }

  // candles : de la plus ancienne à la plus récente ; la dernière (en cours) est ignorée pour la détection
  function find(candles) {
    const c = candles.slice(0, -1), N = c.length;
    const upP = [], upL = [], dnP = [], dnL = [];
    let hN = 0, lN = 0;
    const bull = [], bear = [];
    const hl2 = k => (c[k].high + c[k].low) / 2, hlcc4 = k => (c[k].high + c[k].low + 2 * c[k].close) / 4;
    const structure = [];   // derniers BOS / CHoCH internes (pour info)
    let itrend = 0;
    for (let i = 2 * LEN; i < N; i++) {
      const p = i - LEN, iH = pivotHigh(c, p), iL = pivotLow(c, p);
      if (iH) { upP.unshift(c[p].high); upL.unshift(c[p].high); }
      else if (iL) { dnP.unshift(c[p].low); dnL.unshift(c[p].low); }
      let bullOb = false, bearOb = false;
      if (upP.length && dnL.length > 1) {
        const lv = upP[0];
        if (c[i].close > lv && c[i - 1].close <= lv) {
          structure.unshift({ sens: 'haussier', type: itrend < 0 ? (dnL[0] > dnL[1] ? 'CHoCH+' : 'CHoCH') : 'BOS', niveau: lv, time: c[i].time });
          bullOb = true; itrend = 1; upP.length = 0;
        }
      }
      if (dnP.length && upL.length > 1) {
        const lv = dnP[0];
        if (c[i].close < lv && c[i - 1].close >= lv) {
          structure.unshift({ sens: 'baissier', type: itrend > 0 ? (upL[0] < upL[1] ? 'CHoCH+' : 'CHoCH') : 'BOS', niveau: lv, time: c[i].time });
          bearOb = true; itrend = -1; dnP.length = 0;
        }
      }
      if (iH) hN = p;
      if (iL) lN = p;
      for (const [isBull, cdn, loc, list] of [[true, bullOb, hN, bull], [false, bearOb, lN, bear]]) {
        if (cdn) {
          const cnt = Math.abs(loc - i);
          let iMin = 0, iMax = 0;   // indice (0 = bougie i) du plus bas / plus haut, première occurrence
          for (let k = 0; k < cnt; k++) {
            if (c[i - k].low < c[i - iMin].low) iMin = k;
            if (c[i - k].high > c[i - iMax].high) iMax = k;
          }
          const U = i - (iMin + 1), D = i - (iMax + 1);   // le script décale d'une bougie (indexof + 1)
          if (U >= 0 && D >= 0) {
            let top, btm;
            if (isBull) { top = hl2(U); btm = c[i - iMin].low; }
            else { top = c[i - iMax].high; btm = hl2(D); }
            let avg = (top + btm) / 2;
            if (isBull) {
              if (avg < Math.min(c[U].close, c[U].open) && top > hlcc4(U)) { top = avg; avg = (top + btm) / 2; }
            } else {
              const ref = c[U].close < c[U].open ? c[D].open : c[D].close;
              if (avg > ref && btm < hlcc4(D)) { btm = avg; avg = (top + btm) / 2; }
            }
            const leftBar = isBull ? i - iMin : i - iMax;
            const ob = { top, btm, avg, left: c[leftBar].time, born: c[i].time, volume: isBull ? c[U].volume : c[D].volume };
            list.unshift(ob);
            if (list.length > 1 && (isBull ? ob.btm < list[1].top : ob.top > list[1].btm)) list.shift();   // Hide Overlap « Previous »
          }
        }
        // Mitigation « Absolute » sur la clôture
        for (let k = list.length - 1; k >= 0; k--) if (isBull ? c[i].close < list[k].btm : c[i].close > list[k].top) list.splice(k, 1);
      }
    }
    return { bull: bull.slice(0, NUM), bear: bear.slice(0, NUM), structure: structure.slice(0, 6), trend: itrend };
  }

  // OB le plus proche de chaque côté par rapport au prix : demande (haussier) sous / dans le prix, offre (baissier) au-dessus / dans
  function nearest(res, price) {
    const dist = (ob, bull) => price >= ob.btm && price <= ob.top ? 0 : bull ? price - ob.top : ob.btm - price;
    const pick = (list, bull) => list.map(ob => Object.assign({}, ob, { bull, dist: dist(ob, bull) })).filter(x => x.dist >= 0).sort((a, b) => a.dist - b.dist)[0] || null;
    return { bull: pick(res.bull, true), bear: pick(res.bear, false) };
  }

  G.OB = { find, nearest };
})(window);
