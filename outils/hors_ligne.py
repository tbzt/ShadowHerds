#!/usr/bin/env python3
"""Tient à jour la copie hors ligne de l'app (bloc généré de sw.js).

    python3 outils/hors_ligne.py              écrit la liste et l'empreinte
    python3 outils/hors_ligne.py --verifier   n'écrit rien ; code 1 si en retard

Le service worker doit connaître CHAQUE fichier de l'app : un module oublié, et
la page démarre hors ligne puis s'arrête sur un import manquant. La liste se
déduit du disque (index.html, js/, css/, assets/), jamais de la mémoire de
quelqu'un. L'empreinte couvre le contenu : dès qu'un octet change, les
navigateurs refont leur copie.

La publication (.github/workflows/main.yml) lance la première forme : ce qui est
en ligne est toujours juste, même si on a oublié de lancer l'outil ici.
Aucune dépendance.
"""
import hashlib
import json
import os
import re
import sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SW = os.path.join(RACINE, "sw.js")
SERVIS = (".js", ".css", ".woff2", ".svg", ".png", ".webp", ".jpg", ".json")
BLOC = re.compile(r"(/\* >>> généré[^\n]*\n).*?(/\* <<< généré \*/)", re.S)


def fichiers():
    out = ["index.html"]
    for dossier in ("js", "css", "assets"):
        for dp, _, noms in os.walk(os.path.join(RACINE, dossier)):
            for n in noms:
                if n.endswith(SERVIS) and not n.startswith("."):
                    out.append(os.path.relpath(os.path.join(dp, n), RACINE).replace(os.sep, "/"))
    return sorted(out)


def lire(rel, mode="rb"):
    kw = {} if "b" in mode else {"encoding": "utf-8", "newline": ""}
    with open(os.path.join(RACINE, rel), mode, **kw) as f:
        return f.read()


def bloc(liste):
    h = hashlib.sha256()
    for f in liste:
        h.update(f.encode() + b"\0" + hashlib.sha256(lire(f)).digest())
    m = re.search(r'VERSION:\s*"([^"]+)"', lire("js/app.js", "r"))
    if not m:
        sys.exit("App.VERSION introuvable dans js/app.js")
    noms = "".join(f"  {json.dumps(f, ensure_ascii=False)},\n" for f in liste)
    return (f'const APP = "{m.group(1)}";\nconst EMPREINTE = "{h.hexdigest()[:16]}";\n'
            f"const FICHIERS = [\n{noms}];\n")


def references(liste):
    """Ce que le code NOMME et qui ne serait pas sur le disque : une faute de
    casse passe sur un Mac et casse en ligne."""
    connus = set(liste)
    absents = set()
    for f in liste:
        if not f.endswith((".js", ".html", ".css")):
            continue
        texte = lire(f, "r")
        ici = os.path.dirname(f)
        if f.endswith(".js"):
            refs = re.findall(r'(?m)^\s*(?:import|export)\b[^"\';]*?["\'](\.[^"\']+)["\']', texte)
        elif f.endswith(".css"):
            refs = [r for r in re.findall(r'url\(["\']?([^"\')]+)', texte) if not r.startswith(("data:", "#"))]
        else:
            refs = [r for r in re.findall(r'(?:src|href)="([^"]+)"', texte)
                    if not re.match(r"[a-z]+:|#|\$", r)]
        for r in refs:
            cible = os.path.normpath(os.path.join(ici, r.split("?")[0].split("#")[0])).replace(os.sep, "/")
            if cible != "." and cible not in connus:
                absents.add(f"{cible}  (cité par {f})")
    return sorted(absents)


if __name__ == "__main__":
    liste = fichiers()
    manquants = references(liste)
    for m in manquants:
        print(f"  ✗ introuvable : {m}")
    avant = lire("sw.js", "r")
    if not BLOC.search(avant):
        sys.exit("  ✗ marqueurs de génération absents de sw.js")
    apres = BLOC.sub(lambda m: m.group(1) + bloc(liste) + m.group(2), avant)
    if "--verifier" in sys.argv:
        if avant != apres:
            print("  ✗ sw.js est en retard sur les fichiers : lancer python3 outils/hors_ligne.py")
        ok = avant == apres and not manquants
        if ok:
            print(f"  ✓ {len(liste)} fichiers, copie hors ligne à jour")
        sys.exit(0 if ok else 1)
    if avant != apres:
        with open(SW, "w", encoding="utf-8", newline="") as f:
            f.write(apres)
    print(f"  {len(liste)} fichiers {'écrits dans' if avant != apres else 'déjà à jour dans'} sw.js")
    sys.exit(1 if manquants else 0)
