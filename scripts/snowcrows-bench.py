#!/usr/bin/env python3
"""Guild Wars 2: Golem-Benchmarks von Snow Crows (snowcrows.com/benchmarks) als gw2-bench.json.

Läuft täglich per GitHub Actions (.github/workflows/loa-median.yml) und legt die Datei neben loa-median.json in den
Zweig „loa-daten“. Der NPG Log Analyzer lädt sie von dort (Golem-Training: Snow-Crows-Ziel pro Build) –
snowcrows.com selbst wird vom Programm nie abgefragt. Abruf mit Erlaubnis von Snow Crows (06.12.2026).

Aufruf:  python scripts/snowcrows-bench.py out/gw2-bench.json
Nur Python-Standardbibliothek.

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


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    target = sys.argv[1]
    builds = parse(fetch(URL))
    if len(builds) < 20:   # Seite umgebaut? Dann lieber den alten Stand behalten (Workflow holt ihn zurück)
        print(f"Nur {len(builds)} Builds erkannt – Seite hat sich vermutlich geändert.", file=sys.stderr)
        return 1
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
