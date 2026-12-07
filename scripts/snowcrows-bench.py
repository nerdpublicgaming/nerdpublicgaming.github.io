#!/usr/bin/env python3
"""Guild Wars 2: Golem-Benchmarks von Snow Crows (snowcrows.com/benchmarks) als gw2-bench.json.

Läuft täglich per GitHub Actions (.github/workflows/loa-median.yml) und legt die Datei neben loa-median.json in den
Zweig „loa-daten“. Der NPG Log Analyzer lädt sie von dort (Golem-Training: Snow-Crows-Ziel pro Build) –
snowcrows.com selbst wird vom Programm nie abgefragt. Abruf mit Erlaubnis von Snow Crows (06.12.2026).

Aufruf:  python scripts/snowcrows-bench.py out/gw2-bench.json [--vorher out/gw2-bench.prev.json] [--weniger-erlauben]
Nur Python-Standardbibliothek.

Prüfung gegen Teil-Ergebnisse (ab 12/2026):
  - weniger als 20 Builds erkannt → Fehler (Seite vermutlich umgebaut)
  - mit --vorher DATEI (Stand vom Vortag): weniger als 80 % der bisherigen Builds → Fehler.
    Fehlt die Datei oder ist sie unlesbar, gilt nur die 20er-Grenze.
  - --weniger-erlauben schaltet die 80-%-Prüfung für einen Lauf ab (Snow Crows hat wirklich weniger Builds;
    im Workflow das Häkchen beim manuellen Start „Run workflow“). Die 20er-Grenze bleibt.
Bei Fehler (Rückgabe 1) wird nichts geschrieben – der Workflow übernimmt dann die Vortagsdatei.

Format (v1):
{"v": 1, "source": "snowcrows.com", "url": "https://snowcrows.com/benchmarks", "stand": ISO-Zeit (UTC),
 "builds": [{"spec": "Firebrand", "prof": "guardian", "name": "Condition Firebrand",
             "dtype": "power" | "condi", "role": "" | "quick" | "alac" | "boon",
             "w": [["Axe", "Torch"], ["Pistol", "Pistol"]],   # Waffensets, Zusätze wie „One Kit - “ entfernt
             "wtxt": "Axe & Torch / Pistol & Pistol",          # wie auf der Seite
             "max": 48310, "avg": 47500, "slug": "condition-firebrand-axe-torch-pistol-pistol",
             "url": "https://snowcrows.com/builds/raids/guardian/…", "log": "https://dps.report/…" | ""}]}
"""
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.request

URL = "https://snowcrows.com/benchmarks"
BASE = "https://snowcrows.com"
UA = "NPG-Log-Analyzer-Bench/1.0 (+https://nerdpublicgaming.github.io; Erlaubnis Snow Crows 12/2026)"

DTYPE = {"power": "power", "condition": "condi", "condi": "condi", "inferno": "condi"}
ROLE = {"quickness": "quick", "alacrity": "alac", "boon": "boon"}   # „Boon“ = Quickness + Alacrity (z. B. Boon Chronomancer)


def fetch(url, tries=3):
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
            return urllib.request.urlopen(req, timeout=40).read().decode("utf-8", "replace")
        except Exception as e:   # noqa: BLE001
            err = e
            time.sleep(5 * (i + 1))
    raise RuntimeError(f"Abruf fehlgeschlagen: {err}")


def num(s):
    return int(re.sub(r"[^\d]", "", s or "") or 0)


def weapons(txt):
    """„One Kit - Pistol & Pistol / Spear“ → [["Pistol", "Pistol"], ["Spear"]]."""
    sets = []
    for part in (txt or "").split("/"):
        part = part.strip()
        if " - " in part:
            part = part.split(" - ")[-1].strip()
        ws = [w.strip() for w in part.split("&") if w.strip()]
        if ws:
            sets.append(ws)
    return sets


def parse(page):
    out = []
    marks = [m.start() for m in re.finditer(r'<div class="uppercase text-xs font-bold text-[a-z]+">', page)]
    for i, s in enumerate(marks):
        chunk = page[s: marks[i + 1] if i + 1 < len(marks) else s + 12000]
        m = re.match(r'<div class="uppercase text-xs font-bold text-([a-z]+)">\s*([^<]+?)\s*</div>\s*<a href="(/builds/[^"]+)"[^>]*>\s*([^<]+?)\s*<', chunk)
        if not m:
            continue
        prof, spec, href, name = m.group(1), html.unescape(m.group(2)).strip(), m.group(3), html.unescape(m.group(4)).strip()
        mx = re.search(r"fa-angle-double-up[^>]*></i>\s*([\d,.]+)", chunk)
        av = re.search(r"fa-tilde[^>]*></i>\s*([\d,.]+)", chunk)
        if not mx:
            continue
        wm = re.search(r'<span class="mr-1">([^<]*)</span>', chunk)
        wtxt = html.unescape(wm.group(1)).strip() if wm else ""
        lg = re.search(r'href="(https://dps\.report/[^"]+)"', chunk)
        words = name.lower().split()
        dtype = next((DTYPE[w] for w in words if w in DTYPE), "")
        role = next((ROLE[w] for w in words if w in ROLE), "")
        out.append({"spec": spec, "prof": prof, "name": name, "dtype": dtype, "role": role,
                    "w": weapons(wtxt), "wtxt": wtxt, "max": num(mx.group(1)), "avg": num(av.group(1)) if av else num(mx.group(1)),
                    "slug": href.rstrip("/").split("/")[-1], "url": BASE + href, "log": lg.group(1) if lg else ""})
    return out


MIN_BUILDS = 20
MIN_ANTEIL = 0.8   # mindestens 80 % der Builds vom Vortag


def vortag_anzahl(path):
    """Anzahl Builds in der Vortagsdatei, oder None (fehlt / unlesbar / falsches Format)."""
    if not path or not os.path.isfile(path):
        return None
    try:
        with open(path, encoding="utf-8") as f:
            builds = json.load(f).get("builds")
        return len(builds) if isinstance(builds, list) else None
    except (OSError, ValueError, AttributeError):
        return None


def pruefen(n, vorher, weniger_erlauben):
    """Fehlertext oder None, wenn die Anzahl passt."""
    if n < MIN_BUILDS:   # Seite umgebaut? Dann lieber den alten Stand behalten (Workflow holt ihn zurück)
        return f"Nur {n} Builds erkannt – Seite hat sich vermutlich geändert."
    if vorher and not weniger_erlauben and n < vorher * MIN_ANTEIL:
        return (f"Nur {n} Builds erkannt, am Vortag {vorher} (weniger als {MIN_ANTEIL:.0%}) – vermutlich Teil-Ergebnis. "
                f"Hat Snow Crows wirklich weniger Builds: Workflow manuell mit „Weniger Builds erlauben“ starten.")
    return None


def main(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    weniger_erlauben = "--weniger-erlauben" in args
    args = [a for a in args if a != "--weniger-erlauben"]
    vorher_path = None
    if "--vorher" in args:
        i = args.index("--vorher")
        if i + 1 >= len(args):
            print("--vorher braucht einen Dateipfad.", file=sys.stderr)
            return 2
        vorher_path = args[i + 1]
        del args[i:i + 2]
    if len(args) != 1:
        print(__doc__)
        return 2
    target = args[0]
    vorher = vortag_anzahl(vorher_path)
    if vorher_path and vorher is None:
        print(f"Keine lesbare Vortagsdatei ({vorher_path}) – nur die {MIN_BUILDS}er-Grenze wird geprüft.")
    builds = parse(fetch(URL))
    fehler = pruefen(len(builds), vorher, weniger_erlauben)
    if fehler:
        print(fehler, file=sys.stderr)
        return 1
    if vorher and weniger_erlauben and len(builds) < vorher * MIN_ANTEIL:
        print(f"Hinweis: {len(builds)} statt {vorher} Builds – per „Weniger Builds erlauben“ übernommen.")
    data = {"v": 1, "source": "snowcrows.com", "url": URL,
            "stand": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(), "builds": builds}
    os.makedirs(os.path.dirname(os.path.abspath(target)), exist_ok=True)
    tmp = target + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, target)
    print(f"{len(builds)} Benchmarks gespeichert ({os.path.getsize(target) // 1024} KB).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
