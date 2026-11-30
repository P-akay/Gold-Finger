"""Comptes utilisateurs (identifiant + mot de passe) pour Gold_finger.

Les comptes viennent de la variable d'environnement USERS (sur Hugging Face : Settings → Variables and secrets → New secret)
ou, en local, du fichier utilisateurs.txt à côté de serveur.py. Une ligne par compte :
    identifiant:pbkdf2$200000$<sel>$<empreinte>
Les mots de passe ne sont jamais stockés en clair (PBKDF2-SHA256). Pour créer une ligne :
    python comptes.py ajouter ali
Sans aucun compte défini, le site reste ouvert (pas de connexion demandée).
"""
import base64
import getpass
import hashlib
import hmac
import os
import secrets
import sys
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
ITER = 200_000
SESSION_DAYS = 30


def hash_password(pwd, salt=None, it=ITER):
    salt = salt or secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac("sha256", pwd.encode(), bytes.fromhex(salt), it).hex()
    return f"pbkdf2${it}${salt}${h}"


def load_users():
    raw = os.environ.get("USERS", "")
    if not raw:
        try:
            with open(os.path.join(ROOT, "utilisateurs.txt"), encoding="utf-8") as f:
                raw = f.read()
        except OSError:
            raw = ""
    users = {}
    for line in raw.replace(";", "\n").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and ":" in line:
            uid, h = line.split(":", 1)
            users[uid.strip().lower()] = h.strip()
    return users


USERS = load_users()
# Admins = comptes qui ont la main sur tout (clés IA du serveur, Kronos, MT5, robot allumé par défaut).
# Variable ADMINS = "akram" (plusieurs : "akram,ali"). Sans ADMINS : tous les comptes sont admins (comme avant).
ADMINS = {a.strip().lower() for a in os.environ.get("ADMINS", "").replace(";", ",").split(",") if a.strip()}


def is_admin(uid):
    return bool(uid) and uid in USERS and (not ADMINS or uid in ADMINS)
# Clé qui signe les sessions. Elle doit être LA MÊME sur tous les serveurs : Vercel lance plusieurs copies de la fonction,
# et une clé tirée au hasard par copie faisait refuser la session par les autres copies (page qui reste vide après connexion).
#   1) variable SESSION_SECRET si elle existe ;
#   2) sinon, dérivée des comptes (USERS est secret et identique partout) -> stable, change seulement si les comptes changent ;
#   3) sans aucun compte, la connexion n'est de toute façon pas utilisée.
_RAW_USERS = "\n".join(f"{k}:{v}" for k, v in sorted(USERS.items()))
SECRET = (os.environ.get("SESSION_SECRET", "").strip()
          or hashlib.sha256(("gold_finger-session|" + _RAW_USERS).encode()).hexdigest()).encode()


def check(uid, pwd):
    h = USERS.get((uid or "").strip().lower())
    if not h:
        hash_password(pwd or "x")            # même temps de calcul qu'un vrai compte
        return False
    try:
        _, it, salt, _ = h.split("$")
        return hmac.compare_digest(hash_password(pwd or "", salt, int(it)), h)
    except ValueError:
        return False


def make_token(uid, days=SESSION_DAYS):
    exp = int(time.time()) + int(days) * 86400
    msg = f"{uid}|{exp}".encode()
    sig = hmac.new(SECRET, msg, hashlib.sha256).hexdigest()
    return base64.urlsafe_b64encode(msg).decode() + "." + sig


def read_token(tok):
    """Renvoie l'identifiant si la session est valide, sinon None."""
    try:
        b, sig = tok.split(".", 1)
        msg = base64.urlsafe_b64decode(b.encode())
        if not hmac.compare_digest(hmac.new(SECRET, msg, hashlib.sha256).hexdigest(), sig):
            return None
        uid, exp = msg.decode().split("|")
        return uid if int(exp) > time.time() and uid in USERS else None
    except Exception:
        return None


# anti force brute : 8 essais ratés par adresse IP sur 15 min
_FAILS = {}


def blocked(ip):
    now = time.time()
    _FAILS[ip] = [t for t in _FAILS.get(ip, []) if now - t < 900]
    return len(_FAILS[ip]) >= 8


def failed(ip):
    _FAILS.setdefault(ip, []).append(time.time())


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "lien":
        # Lien d'invitation : la personne clique et elle est connectée (sans mot de passe), valable 365 jours.
        uid = sys.argv[2].strip().lower()
        site = (sys.argv[3] if len(sys.argv) > 3 else "https://goldfinger-two.vercel.app").rstrip("/")
        if uid not in USERS:
            print(f"Attention : {uid} n'est pas encore dans USERS. Ajoute d'abord cette ligne dans USERS (compte sans mot de passe) :\n  {uid}:lien\n")
        if not os.environ.get("SESSION_SECRET"):
            sys.exit("Il faut la MÊME variable SESSION_SECRET ici et sur Vercel (sinon le lien sera refusé). Exemple :\n"
                     "  $env:SESSION_SECRET='<ton secret>'; python comptes.py lien " + uid)
        print(f"\nLien personnel de {uid} (valable 365 jours, à n'envoyer qu'à lui) :\n\n{site}/entrer?t={make_token(uid, 365)}\n")
    elif len(sys.argv) >= 4 and sys.argv[1] == "liens":
        # Plusieurs comptes d'un coup : python comptes.py liens 1 10 [site]  -> comptes « 1 » à « 10 »
        #                               python comptes.py liens eleve 1 10 [site] -> « eleve1 » à « eleve10 »
        args = sys.argv[2:]
        prefix = "" if args[0].isdigit() else args.pop(0).strip().lower()
        a, b = int(args[0]), int(args[1])
        site = (args[2] if len(args) > 2 else "https://goldfinger-two.vercel.app").rstrip("/")
        if not os.environ.get("SESSION_SECRET"):
            sys.exit("Il faut la MÊME variable SESSION_SECRET ici et sur Vercel. Exemple :\n"
                     "  $env:SESSION_SECRET='<ton secret>'; python comptes.py liens 1 10")
        ids = [f"{prefix}{i}" for i in range(a, b + 1)]
        print("\n1) À AJOUTER à la fin de la valeur de USERS sur Vercel (après ta ligne admin), puis Redeploy :\n")
        print("".join(f";{u}:lien" for u in ids))
        print("\n2) Liens personnels (valables 365 jours) — un par personne, ne les publie pas :\n")
        for u in ids:
            print(f"{u} : {site}/entrer?t={make_token(u, 365)}")
        print()
    elif len(sys.argv) == 2 and sys.argv[1] == "secret":
        print("\nSESSION_SECRET à mettre sur Vercel (et à garder) :\n\n" + secrets.token_hex(32) + "\n")
    elif len(sys.argv) == 3 and sys.argv[1] == "ajouter":
        uid = sys.argv[2].strip().lower()
        p1 = getpass.getpass(f"Mot de passe pour {uid} (rien ne s'affiche, c'est normal) : ")
        p2 = getpass.getpass("Encore une fois : ")
        if p1 != p2 or len(p1) < 8:
            sys.exit("Mots de passe différents ou trop courts (8 caractères minimum).")
        print("\nLigne à ajouter (dans le secret USERS sur Hugging Face, ou dans utilisateurs.txt en local) :\n")
        print(f"{uid}:{hash_password(p1)}")
    else:
        print(__doc__)
