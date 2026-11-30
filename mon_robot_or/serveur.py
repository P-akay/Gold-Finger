"""Gold_finger — serveur local (Python standard, rien à installer).

Sert la page et relaie les données (le navigateur ne peut pas les lire directement à cause du CORS) :
  /api/candles?tf=15m&limit=300   bougies PAXG/USDT de Binance (≈ prix de l'or spot)
  /api/calendar                   calendrier économique ForexFactory de la semaine
  /api/news                       titres d'actualité (FXStreet + Investing.com)
  /api/dxy                        indice dollar (variation du jour)
  /api/ia/...                     relais vers Google Gemini avec la clé du serveur (le navigateur ne la voit jamais)

  /api/claude                     relais vers Claude (Anthropic) avec la clé du serveur

Clés côté serveur (la page marche sans rien saisir, le navigateur ne les voit jamais) :
  Gemini : ta clé seule dans cle_gemini.txt à côté de ce script (ou variable GEMINI_API_KEY)
  Claude : ta clé API seule dans cle_claude.txt (ou variable ANTHROPIC_API_KEY) — nécessite `pip install anthropic`

Lancement :  python serveur.py      puis ouvrir http://localhost:8010
"""
import csv
import http.server
import io
import json
import math
import os
import re
import socketserver
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

import comptes

PORT = int(os.environ.get("PORT", "8010"))
# en hébergement (variable PORT fournie par l'hébergeur) on écoute toutes les adresses ; en local, seulement ce PC
HOST = os.environ.get("HOST", "0.0.0.0" if "PORT" in os.environ else "127.0.0.1")
ROOT = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "Mozilla/5.0 (Gold_finger)"}
CACHE = {}


def fetch(url, ttl):
    now = time.time()
    if url in CACHE and now - CACHE[url][0] < ttl:
        return CACHE[url][1]
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=10) as r:
        data = r.read()
    CACHE[url] = (now, data)
    return data


# marché -> source des bougies. Binance (crypto, et PAXG ≈ or spot) ou Yahoo Finance (forex, futures indices/matières premières)
MARKETS = {
    "gold": ("binance", "PAXGUSDT"), "silver": ("yahoo", "SI=F"), "oil": ("yahoo", "CL=F"),
    "btc": ("binance", "BTCUSDT"), "eth": ("binance", "ETHUSDT"),
    "eurusd": ("yahoo", "EURUSD=X"), "gbpusd": ("yahoo", "GBPUSD=X"), "audusd": ("yahoo", "AUDUSD=X"), "usdjpy": ("yahoo", "JPY=X"),
    "nas100": ("yahoo", "NQ=F"), "sp500": ("yahoo", "ES=F"), "us30": ("yahoo", "YM=F"),
}
YAHOO_TF = {"5m": ("5m", "5d"), "15m": ("15m", "5d"), "1h": ("1h", "60d"), "4h": ("1h", "60d"), "1d": ("1d", "2y")}


YAHOO_FULL = {"5m": ("5m", "60d"), "15m": ("15m", "60d"), "1h": ("1h", "730d"), "4h": ("1h", "730d"), "1d": ("1d", "10y")}


def yahoo(symbol, tf, full=False):
    interval, rng = (YAHOO_FULL if full else YAHOO_TF)[tf]
    err = None
    for host in ("query1", "query2"):   # deux serveurs Yahoo : si l'un refuse (hébergeurs cloud), on essaie l'autre
        try:
            url = f"https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(symbol)}?interval={interval}&range={rng}"
            r = json.loads(fetch(url, 20))["chart"]["result"][0]
            break
        except Exception as e:
            err = e
    else:
        raise err
    q = r["indicators"]["quote"][0]
    out = []
    for i, t in enumerate(r.get("timestamp") or []):
        o, h, l, c = q["open"][i], q["high"][i], q["low"][i], q["close"][i]
        if None in (o, h, l, c):
            continue
        out.append(dict(time=t, open=o, high=h, low=l, close=c, volume=q["volume"][i] or 0))
    if tf == "4h":  # Yahoo n'a pas de 4 h : on regroupe les bougies 1 h par tranches de 4 h (UTC)
        agg = []
        for k in out:
            b = k["time"] - k["time"] % 14400
            if agg and agg[-1]["time"] == b:
                a = agg[-1]; a["high"] = max(a["high"], k["high"]); a["low"] = min(a["low"], k["low"]); a["close"] = k["close"]; a["volume"] += k["volume"]
            else:
                agg.append(dict(k, time=b))
        out = agg
    return out


RAW_SYM = re.compile(r"^[A-Z0-9][A-Z0-9=^.\-]{0,24}$")


# ---------------------------------------------------------------- relais MT5 (prix MT5 du propriétaire, envoyés par mt5_local/relais.py)
RELAY_URL = (os.environ.get("UPSTASH_REDIS_REST_URL") or os.environ.get("KV_REST_API_URL") or "").rstrip("/")
RELAY_TOKEN = os.environ.get("KV_REST_API_READ_ONLY_TOKEN") or os.environ.get("UPSTASH_REDIS_REST_TOKEN") or os.environ.get("KV_REST_API_TOKEN") or ""
# synchronisation des réglages entre appareils (même base Upstash, jeton d'écriture) ;
# sur le PC (pas de variables d'environnement) : l'adresse et le jeton de mt5_local/relais.txt
SYNC_URL, SYNC_TOKEN = RELAY_URL, os.environ.get("KV_REST_API_TOKEN") or os.environ.get("UPSTASH_REDIS_REST_TOKEN") or ""
if not (SYNC_URL and SYNC_TOKEN):
    try:
        with open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "mt5_local", "relais.txt"), encoding="utf-8") as _f:
            _l = [x.strip() for x in _f if x.strip() and not x.strip().startswith("#")]
        if len(_l) >= 2:
            SYNC_URL, SYNC_TOKEN = _l[0].rstrip("/"), _l[1]
    except OSError:
        pass
SYNC_MAX = 8_000_000   # octets


def upstash(cmd, timeout=15):
    req = urllib.request.Request(SYNC_URL, data=json.dumps(cmd).encode(), headers={"Authorization": "Bearer " + SYNC_TOKEN, "Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read()).get("result")


RELAY_MAX_AGE = 180   # s : au-delà, le PC ne relaie plus -> prix web
_RELAY = {}


def _redis_get(key, ttl):
    hit = _RELAY.get(key)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    req = urllib.request.Request(f"{RELAY_URL}/get/{urllib.parse.quote(key, safe='')}", headers={"Authorization": "Bearer " + RELAY_TOKEN})
    with urllib.request.urlopen(req, timeout=8) as r:
        res = json.loads(r.read()).get("result")
    val = json.loads(res) if res else None
    _RELAY[key] = (time.time(), val)
    return val


def relay_live():
    if not RELAY_URL or not RELAY_TOKEN:
        return None
    try:
        live = _redis_get("gf:mt5:live", 15)
    except Exception:
        return None
    return live if live and time.time() - live.get("ts", 0) <= RELAY_MAX_AGE else None


def relay_candles(market, tf, limit):
    """Bougies MT5 relayées (historique + dernières bougies), ou None si le relais n'est pas actif pour ce marché."""
    live = relay_live()
    if not live or market not in live.get("markets", {}):
        return None
    try:
        hist = _redis_get(f"gf:mt5:{market}:{tf}:h", 300) or []
    except Exception:
        hist = []
    rows = {b[0]: b for b in hist}
    for b in live["markets"][market].get(tf, []):
        rows[b[0]] = b
    out = [dict(time=b[0], open=b[1], high=b[2], low=b[3], close=b[4], volume=b[5]) for b in sorted(rows.values())]
    return out[-limit:] if out else None


# Sur le PC du propriétaire (application de bureau / lancer.bat) : bougies prises directement dans MT5 (service mt5_local),
# au lieu du PAXG de Binance ou du relais. Jamais sur l'hébergeur (le PC n'y est pas joignable).
MT5_LOCAL = "http://127.0.0.1:8766"
_MT5_DOWN = {}   # marché -> heure jusqu'à laquelle on ne redemande pas (service absent / marché absent chez le broker)


def mt5_local_candles(market, tf, limit):
    if os.environ.get("VERCEL") or os.environ.get("GF_NO_LOCAL_MT5") or _MT5_DOWN.get(market, 0) > time.time():
        return None
    try:
        req = urllib.request.Request(f"{MT5_LOCAL}/bougies?market={market}&tf={tf}&limit={int(limit)}", headers={"Origin": "http://localhost:8010"})
        with urllib.request.urlopen(req, timeout=4) as r:
            out = json.loads(r.read()).get("candles") or None
        if not out:
            _MT5_DOWN[market] = time.time() + 60
        return out
    except Exception:
        _MT5_DOWN[market] = time.time() + 30
        return None


ALWAYS_OPEN = {"btc", "eth"}   # cryptos : 24 h/24, 7 j/7


def _ny_offset(ts):
    """Décalage de New York (s) : heure d'été du 2e dimanche de mars 2 h au 1er dimanche de novembre 2 h."""
    y = time.gmtime(ts).tm_year

    def sunday(month, n):
        first = int(time.mktime((y, month, 1, 0, 0, 0, 0, 0, 0)) - time.timezone)
        wd = time.gmtime(first).tm_wday
        return first + ((6 - wd) % 7 + 7 * (n - 1)) * 86400
    start, end = sunday(3, 2) + 7 * 3600, sunday(11, 1) + 6 * 3600   # 2 h locales en UTC
    return -4 * 3600 if start <= ts < end else -5 * 3600


def market_closed(ts):
    """Or / forex / indices fermés : du vendredi 17 h au dimanche 18 h (New York) + pause quotidienne 17 h - 18 h."""
    t = time.gmtime(ts + _ny_offset(ts))
    wd, h = t.tm_wday, t.tm_hour   # lundi = 0
    return (wd == 4 and h >= 17) or wd == 5 or (wd == 6 and h < 18) or (wd < 4 and h == 17)


def candles(tf, limit, market="gold", raw=None, end=None, full=False, web=False):
    if raw or market in ALWAYS_OPEN:
        return _candles(tf, limit, market, raw, end, full, web)
    # le PAXG (or sur Binance) s'échange aussi le week-end : ces bougies ne sont pas le vrai marché de l'or -> retirées.
    # On en demande davantage à la source pour rendre quand même le nombre de bougies voulu.
    want = max(10, min(5000 if full else 1000, int(limit)))
    out = _candles(tf, min(5000 if full else 1000, int(want * 1.8) + 60), market, raw, end, full, web)
    if not isinstance(out, list):
        return out
    return [k for k in out if not market_closed(k["time"])][-want:]


def _candles(tf, limit, market="gold", raw=None, end=None, full=False, web=False):
    """raw = "binance:SOLUSDT" ou "yahoo:CL=F" : n'importe quel symbole de ces deux sources (onglet Graphiques)."""
    if tf not in ("1m", "5m", "15m", "1h", "4h", "1d") or (market not in MARKETS and not raw):
        raise ValueError("tf / marché")
    limit = max(10, min(5000 if full else 1000, limit))
    end = int(end) if end and str(end).isdigit() else None   # ms : bougies avant cette date (Binance)
    if not raw and not web:   # prix MT5 : d'abord MT5 sur ce PC, sinon le relais du propriétaire, sinon Binance / Yahoo comme avant
        loc = mt5_local_candles(market, tf, limit)
        if loc is not None:
            return [] if end else loc
        rel = relay_candles(market, tf, limit)
        if rel is not None:
            return [] if end else rel
    if raw or full or end:
        src, sym = (raw.partition(":")[0], raw.partition(":")[2]) if raw else MARKETS[market]
        sym = sym.upper()
        if src not in ("binance", "yahoo") or not RAW_SYM.match(sym):
            raise ValueError("symbole")
        if src == "binance":
            return binance(sym, tf, limit, end)
        if end:
            return []   # Yahoo : pas de pagination, tout est déjà chargé en mode « full »
        return yahoo(sym, "15m" if tf == "1m" else tf, full=True)[-limit:]
    if raw:
        src, _, sym = raw.partition(":")
        sym = sym.upper()
        if src not in ("binance", "yahoo") or not RAW_SYM.match(sym):
            raise ValueError("symbole")
        if src == "binance":
            return binance(sym, tf, limit)
        return yahoo(sym, "15m" if tf == "1m" else tf)[-limit:]
    src, sym = MARKETS[market]
    if src == "yahoo":
        return yahoo(sym, "15m" if tf == "1m" else tf)[-limit:]
    # Binance, puis secours : Coinbase (même actif), puis Yahoo (contrat à terme) pour l'or
    err = None
    for name, fn in (("binance", lambda: binance(sym, tf, limit)), ("coinbase", lambda: coinbase(COINBASE[market], tf, limit)),
                     ("yahoo", lambda: yahoo(BACKUP_YAHOO[market], "15m" if tf == "1m" else tf)[-limit:])):
        if name == "yahoo" and market not in BACKUP_YAHOO:
            continue
        try:
            out = fn()
            if out:
                return out
        except Exception as e:
            err = e
    raise err or RuntimeError("aucune source de prix")


def search(q):
    """Recherche de symboles pour l'onglet Graphiques : cryptos Binance (paires USDT) + Yahoo Finance (actions, indices, futures, forex)."""
    q = q.strip()[:30]
    if len(q) < 1:
        return []
    out = []
    try:
        info = json.loads(fetch("https://data-api.binance.vision/api/v3/exchangeInfo?permissions=SPOT", 86400))
        Q = re.sub(r"[^A-Z0-9]", "", q.upper())
        hits = [x["symbol"] for x in info.get("symbols", []) if x.get("quoteAsset") == "USDT" and x.get("status") == "TRADING" and Q and x["baseAsset"].startswith(Q)]
        hits.sort(key=lambda s: (s != Q + "USDT", len(s)))
        out += [dict(src="binance", symbol=s, name=s[:-4] + " / USDT", type="Crypto", exch="Binance") for s in hits[:12]]
    except Exception:
        pass
    try:
        r = json.loads(fetch("https://query2.finance.yahoo.com/v1/finance/search?" + urllib.parse.urlencode({"q": q, "quotesCount": 15, "newsCount": 0}), 3600))
        out += [dict(src="yahoo", symbol=x["symbol"], name=x.get("shortname") or x.get("longname") or x["symbol"], type=x.get("typeDisp") or x.get("quoteType", ""), exch=x.get("exchDisp", ""))
                for x in r.get("quotes", []) if x.get("symbol") and RAW_SYM.match(x["symbol"].upper())]
    except Exception:
        pass
    return out


COINBASE = {"gold": "PAXG-USD", "btc": "BTC-USD", "eth": "ETH-USD"}
BACKUP_YAHOO = {"gold": "GC=F", "btc": "BTC-USD", "eth": "ETH-USD"}


def binance(sym, tf, limit, end=None):
    out = []
    while limit > 0:   # Binance : 1000 bougies maximum par appel -> plusieurs pages en remontant le temps
        n = min(1000, limit)
        url = f"https://data-api.binance.vision/api/v3/klines?symbol={sym}&interval={tf}&limit={n}" + (f"&endTime={end}" if end else "")
        raw = json.loads(fetch(url, 20))
        page = _bn(raw)
        out = page + out
        limit -= n
        if len(raw) < n or not page:
            break
        end = page[0]["time"] * 1000 - 1
    return out


def _bn(raw):
    return [dict(time=k[0] // 1000, open=float(k[1]), high=float(k[2]), low=float(k[3]), close=float(k[4]), volume=float(k[5]))
            for k in raw]


def coinbase(product, tf, limit):
    """Bougies Coinbase (max 300, de la plus récente à la plus ancienne ; pas de 4 h -> regroupement des 1 h)."""
    g = {"1m": 60, "5m": 300, "15m": 900, "1h": 3600, "4h": 3600, "1d": 86400}[tf]
    raw = json.loads(fetch(f"https://api.exchange.coinbase.com/products/{product}/candles?granularity={g}", 20))
    out = [dict(time=k[0], open=float(k[3]), high=float(k[2]), low=float(k[1]), close=float(k[4]), volume=float(k[5])) for k in reversed(raw)]
    if tf == "4h":
        agg = []
        for k in out:
            b = k["time"] - k["time"] % 14400
            if agg and agg[-1]["time"] == b:
                a = agg[-1]; a["high"] = max(a["high"], k["high"]); a["low"] = min(a["low"], k["low"]); a["close"] = k["close"]; a["volume"] += k["volume"]
            else:
                agg.append(dict(k, time=b))
        out = agg
    return out[-limit:]


def sante():
    """Teste chaque source de données (sans rien de personnel) : utile pour diagnostiquer un hébergement."""
    tests = {
        "Binance (or PAXG)": lambda: len(binance("PAXGUSDT", "15m", 5)),
        "Coinbase (or PAXG)": lambda: len(coinbase("PAXG-USD", "15m", 5)),
        "Yahoo (EUR/USD)": lambda: len(yahoo("EURUSD=X", "15m")),
        "Yahoo (Nasdaq)": lambda: len(yahoo("NQ=F", "1h")),
        "Calendrier ForexFactory": lambda: len(calendar()),
        "Actualités": lambda: len([n for n in news() if n.get("link")]),
        "Dollar DXY": lambda: dxy()["price"],
    }
    out = {}
    for k, fn in tests.items():
        t = time.time()
        try:
            out[k] = f"ok ({fn()}) en {time.time() - t:.1f} s"
        except Exception as e:
            out[k] = f"ERREUR {type(e).__name__}: {str(e)[:120]} ({time.time() - t:.1f} s)"
    return out


def calendar():
    raw = json.loads(fetch("https://nfs.faireconomy.media/ff_calendar_thisweek.json", 900))
    return [e for e in raw if e.get("impact") in ("High", "Medium")]


def news():
    out = []
    for src, url in (("FXStreet", "https://www.fxstreet.com/rss/news"), ("Investing", "https://www.investing.com/rss/news_285.rss")):
        try:
            root = ET.fromstring(fetch(url, 300))
            for it in root.iter("item"):
                t = (it.findtext("title") or "").strip()
                d = re.sub(r"<[^>]+>", "", it.findtext("description") or "").strip()[:300]
                out.append(dict(source=src, title=t, description=d, link=it.findtext("link") or "", date=it.findtext("pubDate") or ""))
        except Exception as e:  # une source en panne ne bloque pas l'autre
            out.append(dict(source=src, title=f"(source indisponible : {e})", description="", link="", date=""))
    return out


def dxy():
    """Indice dollar (ICE DX-Y.NYB, Yahoo) : dernier prix et variation du jour en %."""
    m = json.loads(fetch("https://query1.finance.yahoo.com/v8/finance/chart/DX-Y.NYB?interval=1d&range=5d", 300))["chart"]["result"][0]["meta"]
    prev = m.get("chartPreviousClose") or m.get("previousClose")
    price = m["regularMarketPrice"]
    return dict(price=price, change=round((price - prev) / prev * 100, 3) if prev else m.get("regularMarketChangePercent", 0))


def fear_greed():
    """Sentiment : Fear & Greed crypto (alternative.me, API publique gratuite).
    Celui des actions US (CNN) n'a pas d'API publique : l'agent le cherche avec la recherche web."""
    out = {"actions_us": "pas d'API publique : utilise web_search (CNN Fear and Greed Index)"}
    try:
        d = json.loads(fetch("https://api.alternative.me/fng/?limit=8", 900))["data"]
        out["crypto"] = dict(score=int(d[0]["value"]), label=d[0]["value_classification"], hier=int(d[1]["value"]), semaine=int(d[7]["value"]))
    except Exception as e:
        out["crypto"] = {"erreur": str(e)[:120]}
    return out


# ---------------------------------------------------------------- macro : taux US, COT, GEX (sources officielles gratuites, sans clé)
def _treasury(kind, year):
    url = ("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/"
           f"{year}/all?type={kind}&field_tdr_date_value={year}&page&_format=csv")
    rows = list(csv.DictReader(io.StringIO(fetch(url, 3600).decode("utf-8-sig"))))
    return [(r["Date"], r) for r in rows]


def taux():
    """Taux du Trésor américain (publication officielle, fin de journée) + 10 ans en séance (Yahoo ^TNX)."""
    y = time.gmtime().tm_year
    real = _treasury("daily_treasury_real_yield_curve", y) + _treasury("daily_treasury_real_yield_curve", y - 1)
    nom = _treasury("daily_treasury_yield_curve", y) + _treasury("daily_treasury_yield_curve", y - 1)
    col = lambda rows, k: [(d, float(r[k])) for d, r in rows if r.get(k) not in (None, "", "N/A")]
    r10, n10, n2 = col(real, "10 YR"), col(nom, "10 Yr"), col(nom, "2 Yr")
    bp = lambda s, k: round((s[0][1] - s[k][1]) * 100) if len(s) > k else None
    out = dict(date=r10[0][0], reel_10a=r10[0][1], reel_10a_1j_pb=bp(r10, 1), reel_10a_5j_pb=bp(r10, 5), reel_10a_20j_pb=bp(r10, 20),
               nominal_10a=n10[0][1], nominal_10a_5j_pb=bp(n10, 5), nominal_2a=n2[0][1], nominal_2a_5j_pb=bp(n2, 5),
               inflation_anticipee_10a=round(n10[0][1] - r10[0][1], 2))
    try:
        m = json.loads(fetch("https://query1.finance.yahoo.com/v8/finance/chart/%5ETNX?interval=1d&range=5d", 300))["chart"]["result"][0]["meta"]
        prev = m.get("chartPreviousClose") or m.get("previousClose")
        out["nominal_10a_seance"] = dict(taux=m["regularMarketPrice"], variation_pb=round((m["regularMarketPrice"] - prev) * 100) if prev else None)
    except Exception:
        pass
    return out


COT_CODES = {"gold": "088691", "silver": "084691", "oil": "067651", "eurusd": "099741", "gbpusd": "096742", "audusd": "232741", "usdjpy": "097741",
             "sp500": "13874A", "nas100": "209742", "us30": "124603", "btc": "133741", "eth": "146021"}


def cot(market):
    """Rapport COT de la CFTC (hebdo, positions du mardi publiées le vendredi) : spéculateurs (non commerciaux).
    Indice COT = où se situe la position nette actuelle entre son min (0) et son max (100) des 3 dernières années."""
    code = COT_CODES.get(market)
    if not code:
        return None
    q = urllib.parse.urlencode({"$where": f"cftc_contract_market_code='{code}'", "$order": "report_date_as_yyyy_mm_dd DESC", "$limit": "160",
                                "$select": "report_date_as_yyyy_mm_dd,market_and_exchange_names,noncomm_positions_long_all,noncomm_positions_short_all,open_interest_all"})
    rows = json.loads(fetch("https://publicreporting.cftc.gov/resource/6dca-aqww.json?" + q, 6 * 3600))
    name = rows[0]["market_and_exchange_names"]
    rows = [r for r in rows if r["market_and_exchange_names"] == name][:156]
    net = [int(float(r["noncomm_positions_long_all"])) - int(float(r["noncomm_positions_short_all"])) for r in rows]
    lo, hi = min(net), max(net)
    return dict(marche=name, date=rows[0]["report_date_as_yyyy_mm_dd"][:10], net_speculateurs=net[0], variation_semaine=net[0] - net[1] if len(net) > 1 else None,
                long=int(float(rows[0]["noncomm_positions_long_all"])), short=int(float(rows[0]["noncomm_positions_short_all"])),
                open_interest=int(float(rows[0]["open_interest_all"])), indice_cot_3ans=round((net[0] - lo) / (hi - lo) * 100) if hi > lo else 50)


MONTHS = {m: i for i, m in enumerate(("JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"), 1)}


def gex(market):
    """GEX approximatif à partir des options Deribit (BTC / ETH seulement : source gratuite sans clé).
    Hypothèse classique : les teneurs de marché sont acheteurs des calls (+) et vendeurs des puts (-).
    GEX d'un strike = gamma (Black-Scholes, vol implicite de Deribit) x open interest x prix² x 1 %."""
    cur = {"btc": "BTC", "eth": "ETH"}.get(market)
    if not cur:
        return None
    data = json.loads(fetch(f"https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency={cur}&kind=option", 600))["result"]
    now, per = time.time(), {}
    spot = None
    for o in data:
        try:
            _, exp, strike, kind = o["instrument_name"].split("-")
            d, mo, yy = int(exp[:-5]), MONTHS[exp[-5:-2]], 2000 + int(exp[-2:])
            t = (calendar_utc(yy, mo, d) + 8 * 3600 - now) / (365 * 86400)
            oi, iv, s = float(o.get("open_interest") or 0), float(o.get("mark_iv") or 0) / 100, float(o.get("underlying_price") or 0)
            if t <= 0 or t > 60 / 365 or not oi or not iv or not s:
                continue
            spot = spot or float(o.get("estimated_delivery_price") or s)
            k = float(strike)
            d1 = (math.log(s / k) + 0.5 * iv * iv * t) / (iv * math.sqrt(t))
            g = math.exp(-d1 * d1 / 2) / math.sqrt(2 * math.pi) / (s * iv * math.sqrt(t))
            per[k] = per.get(k, 0) + (1 if kind == "C" else -1) * g * oi * s * s * 0.01
        except (ValueError, KeyError, ZeroDivisionError):
            continue
    if not per:
        return None
    ks = sorted(per)
    cum, flip = 0.0, None
    for k in ks:   # niveau où le GEX cumulé (du bas vers le haut) change de signe ≈ « zero gamma »
        prev = cum
        cum += per[k]
        if flip is None and prev < 0 <= cum:
            flip = k
    near = [k for k in ks if spot and abs(k - spot) / spot < 0.25]
    return dict(source="Deribit (options BTC/ETH, échéances < 60 jours)", prix=round(spot or 0, 2), gex_total_usd_par_1pct=round(sum(per.values())),
                regime="gamma positif : mouvements plutôt freinés" if sum(per.values()) > 0 else "gamma négatif : mouvements plutôt amplifiés",
                zero_gamma=flip, mur_calls=max(near, key=lambda k: per[k]) if near else None, mur_puts=min(near, key=lambda k: per[k]) if near else None,
                gros_strikes=[dict(strike=k, gex=round(per[k])) for k in sorted(near, key=lambda k: -abs(per[k]))[:6]])


def calendar_utc(y, m, d):
    import calendar as _cal
    return _cal.timegm((y, m, d, 0, 0, 0, 0, 0, 0))


def macro(market):
    out = {}
    for k, fn in (("taux_us", taux), ("cot", lambda: cot(market)), ("gex", lambda: gex(market))):
        try:
            out[k] = fn()
        except Exception as e:
            out[k] = {"erreur": str(e)[:150]}
    if out.get("gex") is None:
        out["gex"] = {"indisponible": "pas de source d'options gratuite sans clé pour ce marché (seulement BTC et ETH via Deribit)"}
    return out


GEMINI = "https://generativelanguage.googleapis.com/v1beta/"
STATIC = {"/index.html", "/moteur.js", "/ia.js", "/analyse.js", "/app.js", "/marches.js", "/agent.js", "/ob.js", "/lecture.js", "/methode.js", "/journal.js", "/station.js", "/station_ind.js", "/station_draw.js", "/station_perso.js", "/pause.js", "/sync.js", "/sw.js", "/manifest.json", "/icon-192.png", "/icon-512.png", "/icon-maskable.png", "/apple-touch-icon.png", "/.well-known/assetlinks.json"}   # seuls fichiers servis (jamais la clé ni le .py)


# Accès public : PUBLIC_ACCESS=1 -> tout le monde entre sans compte (journal, analyses, alertes gardés dans SON navigateur).
# Le propriétaire se connecte (compte dans USERS) pour avoir les clés IA du serveur, Kronos et MT5.
# (ACCES_PUBLIC accepté aussi : Vercel refuse le mode « secret » pour les noms qui commencent par PUBLIC_)
PUBLIC = any(os.environ.get(k, "").strip().lower() in ("1", "true", "oui", "yes") for k in ("PUBLIC_ACCESS", "ACCES_PUBLIC"))


def server_key():
    k = os.environ.get("GEMINI_API_KEY", "").strip()
    if not k:
        try:
            with open(os.path.join(ROOT, "cle_gemini.txt"), encoding="utf-8") as f:
                k = f.read().strip()
        except OSError:
            k = ""
    return k


def gemini(path, body=None):
    """Appel Gemini avec la clé du serveur ; renvoie (code HTTP, octets JSON)."""
    req = urllib.request.Request(GEMINI + path, data=body, method="POST" if body is not None else "GET",
                                 headers={"Content-Type": "application/json", "x-goog-api-key": server_key()})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


# ---------------------------------------------------------------- Claude (Anthropic) — clé dans cle_claude.txt
FALLBACK_MODELS = ("claude-opus-5-5", "claude-sonnet-5-5")   # modèles qui acceptent fallbacks="default"


def claude_key():
    k = os.environ.get("ANTHROPIC_API_KEY", "").strip()
    if not k:
        try:
            with open(os.path.join(ROOT, "cle_claude.txt"), encoding="utf-8") as f:
                k = f.read().strip()
        except OSError:
            k = ""
    return k


def claude_client(key=None):
    import anthropic  # pip install anthropic
    return anthropic.Anthropic(api_key=key or claude_key())


def claude_models(key=None):
    return [m.id for m in claude_client(key).models.list() if m.id.startswith("claude-")]


def claude_call(req, key=None):
    """req = {model, system, messages:[{role, parts:[{text}|{image:{mime,data}}]}], search, effort}
    key = clé de l'utilisateur (en-tête X-Claude-Key, jamais enregistrée) ou, à défaut, celle du serveur.
    Renvoie {text, model, sources}."""
    model = req.get("model") or "claude-haiku-5-5"   # le moins cher par défaut
    msgs = []
    for m in req.get("messages", []):
        blocks = []
        for p in m.get("parts", []):
            if "image" in p:
                blocks.append({"type": "image", "source": {"type": "base64", "media_type": p["image"]["mime"], "data": p["image"]["data"]}})
            elif p.get("text"):
                blocks.append({"type": "text", "text": p["text"]})
        if blocks:
            msgs.append({"role": "assistant" if m.get("role") == "assistant" else "user", "content": blocks})
    kw = dict(model=model, max_tokens=16000, messages=msgs, output_config={"effort": req.get("effort") or "medium"})
    if req.get("system"):
        kw["system"] = req["system"]
    if req.get("search"):
        # la version avec filtrage dynamique n'existe pas sur Haiku : version de base pour lui
        tool = "web_search_20250305" if "haiku" in model else "web_search_20260209"
        kw["tools"] = [{"type": tool, "name": "web_search", "max_uses": 3}]
    if model in FALLBACK_MODELS:  # si le modèle refuse pour raison de sécurité, l'API relance sur un autre modèle
        kw["betas"] = ["server-side-fallback-2026-07-01"]
        kw["fallbacks"] = "default"
    client = claude_client(key)
    create = client.beta.messages.create
    resp = create(**kw)
    for _ in range(5):  # la recherche web peut mettre le tour en pause : on le reprend
        if resp.stop_reason != "pause_turn":
            break
        kw["messages"] = msgs + [{"role": "assistant", "content": resp.content}]
        resp = create(**kw)
    if resp.stop_reason == "refusal":
        raise RuntimeError("Claude a refusé cette demande.")
    text = "".join(b.text for b in resp.content if b.type == "text")
    sources = []
    for b in resp.content:
        if b.type == "web_search_tool_result" and isinstance(b.content, list):
            sources += [r.title or r.url for r in b.content if getattr(r, "type", "") == "web_search_result"]
    if not text:
        raise RuntimeError(f"réponse vide ({resp.stop_reason})")
    return {"text": text, "model": resp.model, "sources": sources[:4]}


TOOL_NAME = re.compile(r"[a-z_]{2,40}")


def claude_agent(req, key=None):
    """Un tour de l'agent marché. Le navigateur fait la boucle : il exécute les outils (données en direct)
    et renvoie les résultats ; ici on n'appelle Claude qu'une fois par requête (court -> passe sur Vercel).
    req = {model, system, messages:[blocs Anthropic bruts], tools:[{name, description, input_schema}], effort}
    Renvoie {content:[blocs], stop_reason, model}."""
    model = str(req.get("model") or "claude-haiku-5-5")
    if not model.startswith("claude-"):
        raise ValueError("modèle invalide")
    tools = []
    for t in req.get("tools", [])[:20]:   # seulement des outils "client" décrits par la page, jamais d'outil serveur arbitraire
        if TOOL_NAME.fullmatch(str(t.get("name", ""))) and isinstance(t.get("input_schema"), dict):
            tools.append({"name": t["name"], "description": str(t.get("description", ""))[:1500], "input_schema": t["input_schema"]})
    tools.append({"type": "web_search_20250305" if "haiku" in model else "web_search_20260209", "name": "web_search", "max_uses": 4})
    msgs = [m for m in req.get("messages", []) if m.get("role") in ("user", "assistant")]
    effort = req.get("effort") if req.get("effort") in ("low", "medium", "high") else "medium"
    kw = dict(model=model, max_tokens=16000, messages=msgs, tools=tools, output_config={"effort": effort})
    if req.get("system"):
        kw["system"] = str(req["system"])[:20000]
    if model in FALLBACK_MODELS:
        kw["betas"] = ["server-side-fallback-2026-07-01"]
        kw["fallbacks"] = "default"
    create = claude_client(key).beta.messages.create
    resp = create(**kw)
    done = []
    for _ in range(3):  # recherche web longue : le tour est mis en pause, on le reprend
        if resp.stop_reason != "pause_turn":
            break
        done += resp.content
        kw["messages"] = msgs + [{"role": "assistant", "content": done}]
        resp = create(**kw)
    if resp.stop_reason == "refusal":
        raise RuntimeError("Claude a refusé cette demande.")
    blocks = [b.model_dump(mode="json", exclude_none=True) for b in done + list(resp.content)]
    return {"content": blocks, "stop_reason": resp.stop_reason, "model": resp.model}


def claude_error(e):
    """Erreurs du SDK -> (code HTTP, message clair en français)."""
    import anthropic
    if isinstance(e, anthropic.AuthenticationError):
        return 401, "clé Claude invalide (vérifie-la dans Réglages)"
    if isinstance(e, anthropic.PermissionDeniedError):
        return 403, "cette clé Claude n'a pas accès à ce modèle"
    if isinstance(e, anthropic.NotFoundError):
        return 404, "modèle Claude introuvable"
    if isinstance(e, anthropic.RateLimitError):
        return 429, "limite de requêtes Claude atteinte, réessaie dans un moment"
    if isinstance(e, anthropic.BadRequestError):
        msg = e.message
        if "credit balance" in msg.lower():
            return 400, "crédit API Claude épuisé : ajoute du crédit sur platform.claude.com (Billing)"
        return 400, msg
    if isinstance(e, anthropic.APIStatusError):
        return e.status_code, e.message
    if isinstance(e, anthropic.APIConnectionError):
        return 502, "impossible de joindre l'API Claude (connexion)"
    return 500, str(e)



LOGIN_PAGE = """<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connexion — Gold_finger</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0d12;color:#e6e8eb;font:15px system-ui,-apple-system,"Segoe UI",sans-serif;padding:16px;box-sizing:border-box}
form{width:min(360px,100%);background:#11141b;border:1px solid #222733;border-radius:16px;padding:26px}
h1{margin:0 0 18px;font-size:22px;color:#f5b81c}label{display:block;font-size:13px;color:#8b949e;margin:12px 0 5px}
input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid #2a303c;background:#0d1117;color:#e6e8eb;font:inherit}
button{margin-top:18px;width:100%;padding:11px;border:0;border-radius:10px;background:#f5b81c;color:#111;font-weight:700;font:inherit;cursor:pointer}
#err{color:#f85149;font-size:13px;min-height:18px;margin-top:10px}</style></head><body>
<form id="f"><h1>🥇 Gold_finger</h1><label for="u">Identifiant</label><input id="u" autocomplete="username" required>
<label for="p">Mot de passe</label><input id="p" type="password" autocomplete="current-password" required>
<button>Se connecter</button><div id="err"></div></form>
<script>document.getElementById('f').onsubmit=async e=>{e.preventDefault();
const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:u.value,mdp:p.value})});
if(r.ok)location.href='/';else{const j=await r.json().catch(()=>({}));err.textContent=j.error||'Identifiant ou mot de passe incorrect.';}};</script>
</body></html>"""


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def send_raw(self, code, data):
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    # ---------------------------------------------------------------- connexion (seulement si des comptes existent)
    def ip(self):
        return (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[0].strip()

    def session_user(self):
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == "gf_session":
                return comptes.read_token(v)
        return None

    def set_cookie(self, value, max_age):
        secure = "; Secure" if self.headers.get("X-Forwarded-Proto", "") == "https" else ""
        return f"gf_session={value}; Path=/; HttpOnly; SameSite=Lax; Max-Age={max_age}{secure}"

    def sync_key(self):
        if self.is_owner():
            return "gf:sync:owner"
        u = self.session_user() if comptes.USERS else None
        return f"gf:sync:u:{u}" if u else None

    def is_owner(self):
        """Propriétaire = connecté (si des comptes existent) ; sans compte : tout le monde, sauf en accès public."""
        if comptes.USERS:
            return comptes.is_admin(self.session_user())
        return not PUBLIC

    def guard(self, path):
        """True si la requête peut passer ; sinon la réponse (redirection / 401) est déjà envoyée."""
        if PUBLIC or not comptes.USERS or path in ("/login", "/api/login", "/api/sante") or self.session_user():
            return True
        if path.startswith("/api/"):
            self.send_json({"error": "connexion requise"}, 401)
        else:
            self.send_response(302); self.send_header("Location", "/login"); self.send_header("Content-Length", "0"); self.end_headers()
        return False

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == "/api/login":
            ip = self.ip()
            if comptes.blocked(ip):
                return self.send_json({"error": "Trop d'essais. Réessaie dans 15 minutes."}, 429)
            try:
                d = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 10_000)) or b"{}")
            except ValueError:
                d = {}
            uid = str(d.get("id", "")).strip().lower()
            if comptes.check(uid, str(d.get("mdp", ""))):
                b = json.dumps({"ok": True}).encode()
                self.send_response(200); self.send_header("Content-Type", "application/json")
                self.send_header("Set-Cookie", self.set_cookie(comptes.make_token(uid), comptes.SESSION_DAYS * 86400))
                self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
                return
            comptes.failed(ip)
            return self.send_json({"error": "Identifiant ou mot de passe incorrect."}, 401)
        if u.path == "/api/logout":
            self.send_response(200); self.send_header("Set-Cookie", self.set_cookie("", 0)); self.send_header("Content-Length", "0"); self.end_headers()
            return
        if not self.guard(u.path):
            return
        if u.path == "/api/sync":
            k = self.sync_key()
            if not k:
                return self.send_json({"error": "connecte-toi pour synchroniser"}, 403)
            if not (SYNC_URL and SYNC_TOKEN):
                return self.send_json({"error": "pas de base de synchronisation"}, 503)
            n = int(self.headers.get("Content-Length", 0))
            if n > SYNC_MAX:
                return self.send_json({"error": "trop gros"}, 413)
            try:
                d = json.loads(self.rfile.read(n) or b"{}")
                if not isinstance(d, dict) or not isinstance(d.get("data"), dict) or not isinstance(d.get("ts"), (int, float)):
                    return self.send_json({"error": "format"}, 400)
                upstash(["SET", k, json.dumps({"ts": d["ts"], "data": d["data"]}, separators=(",", ":"))])
                return self.send_json({"ok": True, "ts": d["ts"]})
            except Exception as e:
                return self.send_json({"error": str(e)}, 502)
        if u.path in ("/api/claude", "/api/agent"):
            key = self.user_claude_key() or (claude_key() if self.is_owner() else "")
            if not key:
                return self.send_json({"error": {"message": "pas de clé Claude : mets la tienne dans Réglages"}}, 400)
            try:
                req = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 25_000_000)) or b"{}")
                return self.send_json((claude_agent if u.path == "/api/agent" else claude_call)(req, key))
            except Exception as e:
                code, msg = claude_error(e)
                return self.send_json({"error": {"message": msg}}, code)
        if u.path != "/api/ia/generate":
            return self.send_json({"error": "introuvable"}, 404)
        if not server_key() or not self.is_owner():
            return self.send_json({"error": {"message": "pas de clé Gemini disponible : mets la tienne dans Réglages"}}, 400)
        model = urllib.parse.parse_qs(u.query).get("model", [""])[0]
        if not re.fullmatch(r"[A-Za-z0-9.\-]+", model):
            return self.send_json({"error": {"message": "modèle invalide"}}, 400)
        body = self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 25_000_000))
        return self.send_raw(*gemini(f"models/{model}:generateContent", body))

    def log_message(self, *a):
        pass

    def end_headers(self):
        # pages et scripts : le navigateur revérifie à chaque fois -> une mise à jour du site est vue tout de suite
        if not urllib.parse.urlparse(self.path).path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def user_claude_key(self):
        k = (self.headers.get("X-Claude-Key") or "").strip()
        return k if re.fullmatch(r"[A-Za-z0-9_\-]{20,300}", k) else ""

    def send_json(self, obj, code=200):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == "/entrer":   # lien d'invitation personnel : connecte la personne puis l'envoie sur le site
            tok = urllib.parse.parse_qs(u.query).get("t", [""])[0]
            ok = bool(comptes.read_token(tok))
            self.send_response(302)
            if ok:
                self.send_header("Set-Cookie", self.set_cookie(tok, comptes.SESSION_DAYS * 86400 * 12))
            self.send_header("Location", "/" if ok else "/login"); self.send_header("Content-Length", "0"); self.end_headers()
            return
        if u.path == "/login":
            if not comptes.USERS:
                self.send_response(302); self.send_header("Location", "/"); self.send_header("Content-Length", "0"); self.end_headers()
                return
            b = LOGIN_PAGE.encode()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(b)))
            self.end_headers(); self.wfile.write(b)
            return
        if not self.guard(u.path):
            return
        q = urllib.parse.parse_qs(u.query)
        try:
            if u.path == "/api/candles":
                return self.send_json(candles(q.get("tf", ["15m"])[0], int(q.get("limit", ["300"])[0]), q.get("market", ["gold"])[0], q.get("raw", [None])[0], q.get("end", [None])[0], q.get("full", ["0"])[0] == "1", q.get("src", [""])[0] == "web"))
            if u.path == "/api/sync":
                k = self.sync_key()
                if not k:
                    return self.send_json({"error": "connecte-toi pour synchroniser"}, 403)
                if not (SYNC_URL and SYNC_TOKEN):
                    return self.send_json({"error": "pas de base de synchronisation"}, 503)
                try:
                    v = upstash(["GET", k])
                    return self.send_json(json.loads(v) if v else {"ts": 0})
                except Exception as e:
                    return self.send_json({"error": str(e)}, 502)
            if u.path == "/api/relais":
                live = relay_live()
                tun = (live or {}).get("tunnel") or ""
                own = self.is_owner() and re.match(r"^https://[a-z0-9-]+\.trycloudflare\.com$", tun)   # tunnel (ticks en direct) : admin seulement
                return self.send_json({"actif": bool(live), "age": int(time.time() - live["ts"]) if live else None, "marches": sorted((live or {}).get("markets", {}).keys()),
                                       "tunnel": tun if own else None, "tunnel_key": (live or {}).get("tunnel_key") if own else None})
            if u.path == "/api/search":
                return self.send_json(search(q.get("q", [""])[0]))
            if u.path == "/api/calendar":
                return self.send_json(calendar())
            if u.path == "/api/news":
                return self.send_json(news())
            if u.path == "/api/dxy":
                return self.send_json(dxy())
            if u.path == "/api/feargreed":
                return self.send_json(fear_greed())
            if u.path == "/api/macro":
                mk = q.get("market", ["gold"])[0]
                if mk not in MARKETS:
                    return self.send_json({"error": "marché inconnu"}, 400)
                return self.send_json(macro(mk))
            if u.path == "/api/sante":
                return self.send_json(sante())
            if u.path == "/api/ia/status":
                own = self.is_owner()
                user = self.session_user() if comptes.USERS else None
                return self.send_json({"serverKey": bool(server_key()) and own, "claudeKey": bool(claude_key()) and own, "user": user,
                                       "role": "owner" if own else "member" if user else "guest", "public": PUBLIC, "login": bool(comptes.USERS)})
            if u.path == "/api/claude/models":
                key = self.user_claude_key() or (claude_key() if self.is_owner() else "")
                if not key:
                    return self.send_json({"error": {"message": "pas de clé Claude"}}, 400)
                try:
                    return self.send_json(claude_models(key))
                except Exception as e:
                    code, msg = claude_error(e)
                    return self.send_json({"error": {"message": msg}}, code)
            if u.path == "/api/ia/models":
                if not server_key() or not self.is_owner():
                    return self.send_json({"error": {"message": "pas de clé Gemini sur le serveur"}}, 400)
                return self.send_raw(*gemini("models?pageSize=1000"))
        except Exception as e:
            return self.send_json({"error": str(e)}, 502)
        if u.path in ("/", "/index.html"):
            user = self.session_user() if comptes.USERS else None
            sess = json.dumps({"user": user, "role": "owner" if self.is_owner() else "member" if user else "guest"})
            with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as f:
                html = f.read().replace("<head>", f"<head><script>window.GF_SESSION={sess};</script>", 1)
            b = html.encode()
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.send_header("Content-Length", str(len(b)))
            self.end_headers(); self.wfile.write(b)
            return
        elif u.path not in STATIC:
            return self.send_json({"error": "introuvable"}, 404)
        return super().do_GET()


if __name__ == "__main__":
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer((HOST, PORT), H) as s:
        print(f"Gold_finger : http://localhost:{PORT}  (Ctrl+C pour arrêter)")
        s.serve_forever()
