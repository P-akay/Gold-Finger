// Gold_finger — lecture en mots simples : un commentaire pour chaque métrique du moteur, puis une synthèse
// (ce qui va dans un sens, ce qui contredit, ce qui est neutre, conclusion) et le scénario le plus probable
// en combinant le moteur, les tendances, les zones et Kronos (s'il tourne sur le PC).
(function (G) {
  'use strict';
  const num = s => { const m = String(s || '').match(/-?\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; };

  // ---------------------------------------------------------------- commentaire d'une métrique, lue seule
  function comment(x, f) {
    const d = x.detail || '', s = +x.score, up = s > 0, dn = s < 0;
    switch (x.name) {
      case 'Tendance (EMA)':
        if (/9>21>50>200/.test(d)) return 'Toutes les moyennes sont empilées vers le haut : tendance haussière propre. Les replis vers l\'EMA 21/50 sont des zones de rachat classiques.';
        if (/9<21<50<200/.test(d)) return 'Toutes les moyennes sont empilées vers le bas : tendance baissière propre. Les rebonds vers l\'EMA 21/50 sont des zones de vente classiques.';
        if (/9>21>50/.test(d)) return 'Tendance haussière à court et moyen terme, mais pas encore confirmée par la moyenne longue (200).';
        if (/9<21<50/.test(d)) return 'Tendance baissière à court et moyen terme, pas encore confirmée par la moyenne longue (200).';
        if (/9>21/.test(d)) return 'Seule la moyenne très courte passe au-dessus : simple rebond pour l\'instant, pas une tendance.';
        if (/9<21/.test(d)) return 'Seule la moyenne très courte passe dessous : simple repli pour l\'instant, pas une tendance.';
        return 'Moyennes emmêlées : pas de tendance claire, marché en range.';
      case 'RSI': {
        const r = f && f.rsi != null ? Math.round(f.rsi) : num(d);
        if (r < 30) return `RSI ${r} : survendu. Le prix a baissé vite ; un rebond technique est possible, mais en forte tendance baissière le RSI peut rester bas longtemps.`;
        if (r < 40) return `RSI ${r} : faible, les vendeurs dominent sans excès. Pas encore une zone de survente.`;
        if (r > 70) return `RSI ${r} : suracheté. Le prix a monté vite ; risque de pause ou de repli, mais en forte tendance haussière il peut rester haut longtemps.`;
        if (r > 60) return `RSI ${r} : élan acheteur sain, sans excès.`;
        return `RSI ${r} : zone neutre (40-60), aucun camp ne domine. Indique surtout l'absence d'excès.`;
      }
      case 'MACD':
        if (/croisement haussier/.test(d)) return 'Croisement haussier qui vient de se produire : l\'élan repasse du côté acheteur. Signal plus fiable dans le sens de la tendance de fond.';
        if (/croisement baissier/.test(d)) return 'Croisement baissier qui vient de se produire : l\'élan repasse du côté vendeur.';
        return up ? 'MACD positif : l\'élan reste acheteur, sans nouveau signal.' : 'MACD négatif : l\'élan reste vendeur, sans nouveau signal.';
      case 'Bollinger':
        if (/bande basse/.test(d)) return 'Prix sur la bande basse : étiré vers le bas. En range ça rebondit souvent ; en tendance baissière ça peut « marcher » le long de la bande.';
        if (/bande haute/.test(d)) return 'Prix sur la bande haute : étiré vers le haut. En range ça redescend souvent ; en tendance haussière ça peut longer la bande.';
        return up ? 'Prix au-dessus du milieu des bandes : léger avantage acheteur.' : 'Prix sous le milieu des bandes : léger avantage vendeur.';
      case 'Stochastique':
        if (/survente/.test(d)) return 'Stochastique qui remonte de la survente : le rebond de court terme démarre.';
        if (/surachat/.test(d)) return 'Stochastique qui redescend du surachat : le repli de court terme démarre.';
        return `${d} : signal de très court terme, peu fiable seul.`;
      case 'SuperTrend':
        return up ? 'SuperTrend haussier : le suivi de tendance (basé sur l\'ATR) place le stop logique sous le prix.' : 'SuperTrend baissier : le suivi de tendance place le stop logique au-dessus du prix.';
      case 'ADX': {
        const a = f && f.adx != null ? Math.round(f.adx) : num(d);
        if (a < 20) return `ADX ${a} : moins de 20 = pas de vraie tendance. Le marché oscille ; les cassures échouent souvent, les rebonds sur zones marchent mieux. L'ADX ne dit pas la direction, seulement la force.`;
        if (a < 25) return `ADX ${a} : entre 20 et 25 = tendance qui naît ou s'essouffle. À confirmer : s'il monte, la tendance se renforce.`;
        if (a < 40) return `ADX ${a} : tendance forte ${up ? 'à la hausse' : 'à la baisse'} (sens donné par +DI/-DI). Suivre la tendance marche mieux que la contrer.`;
        return `ADX ${a} : tendance très forte, souvent proche de son épuisement. Attention aux entrées tardives.`;
      }
      case 'Figures':
        return /aucune/.test(d) ? 'Aucune figure de bougie notable sur les dernières bougies.' : `${d} : figure(s) de bougies ${up ? 'plutôt haussière(s)' : dn ? 'plutôt baissière(s)' : 'sans direction nette'}. À valider seulement sur une zone (support, résistance, OB).`;
      case 'Sentiment news':
        return /neutre/.test(d) ? 'Les titres d\'actualité ne penchent d\'aucun côté.' : `Titres récents : ${d}. Lecture par mots-clés, grossière : indique l'ambiance, pas l'impact réel.`;
      case 'Dollar (DXY)':
        return /indisponible/.test(d) ? 'Dollar indisponible.' : `Dollar ${d}. Un dollar qui monte pèse en général sur l'or et l'EUR/USD.`;
      case 'Taux US':
        return /indisponible|ignoré/.test(d) ? `Taux US : ${d}.` : `${d}. Pour l'or, des taux réels qui baissent rendent l'or plus attractif (il ne rapporte pas d'intérêt) ; qui montent, l'inverse. C'est un fond de marché sur plusieurs jours, pas un signal d'entrée.`;
      case 'COT':
        return /indisponible/.test(d) ? 'COT indisponible.' : `${d}. Le COT est hebdomadaire : il dit si les gros spéculateurs sont déjà très chargés d'un côté (risque de retournement), pas où entrer.`;
      case 'Volume':
        return /normal/.test(d) ? 'Volume normal : pas de participation particulière.' : `Volume en hausse ${up ? 'dans un mouvement haussier' : 'dans un mouvement baissier'} : le mouvement est soutenu par plus d'échanges.`;
      case 'Position 12 h':
        if (/bas/.test(d)) return 'Prix près des plus bas des 12 dernières heures : proche d\'un support de court terme.';
        if (/hauts/.test(d)) return 'Prix près des plus hauts des 12 dernières heures : proche d\'une résistance de court terme.';
        return 'Prix au milieu de son range des 12 dernières heures.';
      case 'Session':
        return `${d}. Les mouvements les plus francs de l'or arrivent surtout à Londres et à New York ; hors sessions, cassures moins fiables.`;
      case 'Divergence RSI': case 'Divergence MACD':
        return up ? 'Divergence haussière : le prix fait un plus bas mais l\'indicateur non. La baisse s\'essouffle ; signal de retournement à confirmer.' : 'Divergence baissière : le prix fait un plus haut mais l\'indicateur non. La hausse s\'essouffle ; à confirmer.';
      case 'Ichimoku':
        return up ? 'Prix au-dessus du nuage Ichimoku : contexte haussier.' : dn ? 'Prix sous le nuage Ichimoku : contexte baissier.' : 'Prix dans le nuage Ichimoku : zone d\'indécision.';
      case 'VWAP':
        return up ? 'Prix au-dessus du VWAP (prix moyen pondéré par le volume) : les acheteurs du jour sont en gain, avantage acheteur.' : dn ? 'Prix sous le VWAP : les acheteurs du jour sont en perte, avantage vendeur.' : 'Prix collé au VWAP : équilibre.';
      case 'Chasse de liquidité':
        return up ? 'Les plus bas récents ont été balayés puis repris : les stops vendeurs ont été pris, signal de retournement haussier possible.' : 'Les plus hauts récents ont été balayés puis rejetés : les stops acheteurs ont été pris, retournement baissier possible.';
      case 'Order block':
        return up ? `Order block haussier récent (${d}) : zone où des acheteurs sont entrés fort.` : `Order block baissier récent (${d}) : zone où des vendeurs sont entrés fort.`;
      case 'Fibonacci':
        return 'Prix sur un retracement de Fibonacci (50-78,6 %) : zone où les replis s\'arrêtent souvent dans une tendance.';
      default:
        return d;
    }
  }

  // ---------------------------------------------------------------- synthèse : pour / contre / neutres + conclusion + scénario
  // f = Moteur.score, res = Moteur.decide, ctx = {m, kronos, zones:{above, below}}
  function synthese(f, res, ctx) {
    const m = ctx.m, net = Math.round(f.bull - f.bear), dir = net > 0 ? 1 : net < 0 ? -1 : 0;
    const label = dir > 0 ? 'hausse' : dir < 0 ? 'baisse' : 'aucun sens';
    const items = f.F.map(x => ({ name: x.name, score: +x.score, texte: comment(x, f) }));
    const pour = dir ? items.filter(x => Math.sign(x.score) === dir) : [], contre = dir ? items.filter(x => Math.sign(x.score) === -dir) : [];
    const neutres = items.filter(x => x.score === 0 || !dir);
    const mtf = res.mtf || {}, aligned = ['15m', '1h', '4h'].filter(t => mtf[t] === (dir > 0 ? 'HAUSSE' : 'BAISSE')).length;
    const k = ctx.kronos, kDir = k ? (k.proba_hausse >= 60 ? 1 : k.proba_hausse <= 40 ? -1 : 0) : null;
    const pip = v => Math.round(Math.abs(v) / m.pip);
    let concl = dir === 0 ? 'Les métriques s\'annulent : pas de sens clair, mieux vaut attendre.'
      : `Les métriques penchent vers la ${label} (score net ${net > 0 ? '+' : ''}${net}, ${pour.length} pour / ${contre.length} contre), avec ${aligned}/3 unités de temps (15m, 1h, 4h) dans le même sens.`;
    if (f.adx < 20) concl += ` ADX faible (${Math.round(f.adx)}) : marché sans tendance, les signaux de suivi sont moins fiables.`;
    if (k) concl += ` Kronos voit ${k.proba_hausse} % de scénarios haussiers sur ${k.horizon_txt} (${kDir === dir && dir ? 'd\'accord' : kDir === 0 ? 'indécis' : dir === 0 ? 'seul avis directionnel' : 'en désaccord'}).`;
    concl += res.signal === 'WAIT' ? ` Le moteur reste en attente (${res.reason || 'conditions non réunies'}).` : ` Le moteur donne ${res.signal.replace('_', ' ')}.`;

    // scénario le plus probable : moteur + tendances + Kronos, cibles = zones du côté du scénario, dans le range attendu
    const votes = [dir, aligned >= 2 ? dir : 0, kDir || 0].filter(v => v !== 0);
    const sum = votes.reduce((a, b) => a + b, 0), sc = sum > 0 ? 1 : sum < 0 ? -1 : 0;
    const strength = Math.abs(sum) === 3 ? 'fort' : Math.abs(sum) === 2 ? 'modéré' : 'faible';
    const reach = k ? k.range_attendu_pips * m.pip : 3 * f.atr;
    const target = sc > 0 ? (ctx.zones.above || []).find(z => z.prix - f.price <= reach) : sc < 0 ? (ctx.zones.below || []).find(z => f.price - z.prix <= reach) : null;
    const inval = sc > 0 ? (ctx.zones.below || [])[0] : sc < 0 ? (ctx.zones.above || [])[0] : null;
    let scen;
    if (!sc) scen = { sens: 'range', force: '—', texte: `Aucun scénario ne domine : le prix devrait plutôt osciller${k ? ` dans un range d'environ ${k.range_attendu_pips} ${m.pipName}` : ''} entre ${(ctx.zones.below || [])[0] ? (ctx.zones.below[0].nom + ' ' + ctx.zones.below[0].prix) : 'le support proche'} et ${(ctx.zones.above || [])[0] ? (ctx.zones.above[0].nom + ' ' + ctx.zones.above[0].prix) : 'la résistance proche'}. Mieux vaut trader les bords du range ou attendre une cassure.` };
    else scen = { sens: sc > 0 ? 'hausse' : 'baisse', force: strength,
      texte: `Scénario principal : ${sc > 0 ? 'hausse' : 'baisse'} (${strength}, ${votes.filter(v => v === sc).length}/${3} avis d'accord : moteur, unités de temps, Kronos)`
        + (target ? `, objectif probable ${target.nom} ${target.prix} (${pip(target.prix - f.price)} ${m.pipName})` : '')
        + (k ? `, ${k.range_attendu_pips} ${m.pipName} de range attendu par Kronos` : '')
        + (inval ? `. Invalidé si le prix casse ${inval.nom} ${inval.prix} (${pip(inval.prix - f.price)} ${m.pipName}).` : '.') };
    return { direction: label, net, pour, contre, neutres, conclusion: concl, scenario: scen };
  }

  G.Lecture = { comment, synthese };
})(window);
