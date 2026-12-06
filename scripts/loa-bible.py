"""lostark.bible -> loa-median.json für den NPG Log Analyzer.

Läuft täglich nach dem Reset automatisch auf GitHub (.github/workflows/loa-median.yml im Homepage-Repo, Zweig „loa-daten“).
Von Hand (Notfall): python loa-bible.py <Ausgabedatei>

Erlaubnis lostark.bible (Discord, 02.12.2026): alles öffentlich Einsehbare darf verwendet werden.
Holt pro Boss, Schwierigkeit und Item-Level-Stufe die Klassen-Werte (Q1, Median, Q3, Floor, Ceiling, Best, Anzahl)
für rDPS, DPS, nDPS, uDPS und für Supports die rContribution. Top-Logs und Log-IDs werden NICHT übernommen.
Ab 0.11.10 zusätzlich pro Gate: Schaden pro Combat Power je Spec („cpd“) und die Clear-Rate der letzten 14 Tage („clear“).

Aufruf:
  python loa-bible.py <Ausgabedatei> [--step 10] [--extreme] [--dry] [--pause 1.5] [--only Belgardin] [--no-extras]
  python loa-bible.py <Ausgabedatei> --extras-from <vorhandene loa-median.json>   (nur Combat Power + Clear-Rate ergänzen)
Ohne Ausgabedatei: <Homepage-Repo>\\data\\loa-median.json (Standard-Pfad unten).
Sicherung: Schlagen mehr als 10 % der Abrufe fehl oder kommen weniger als --min-gates Einträge zusammen,
wird nichts geschrieben und das Skript endet mit Fehler (die letzte gute Datei bleibt stehen).
"""
import argparse
import base64
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.request

SITE = "https://lostark.bible"
UA = "NPG-Log-Analyzer-Datenabruf (wöchentlich; +https://nerdpublicgaming.github.io/log-analyzer/)"
DEFAULT_OUT = os.path.join(os.path.expanduser("~"), "Documents", "GitHub", "nerdpublicgaming.github.io", "data", "loa-median.json")
DTYPES = ["rdps", "dps", "ndps", "udps"]
OPEN_TOP = 40       # Schwierigkeit ohne Obergrenze: so viele Item-Level über dem Minimum in Stufen, darüber eine offene Stufe


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            return urllib.request.urlopen(req, timeout=40).read()
        except Exception as e:
            if i == tries - 1:
                raise
            print(f"  … Fehler ({e}), neuer Versuch in {5 * (i + 1)} s", file=sys.stderr)
            time.sleep(5 * (i + 1))


def js_literal(lit):
    lit = re.sub(r"new Date\(`([^`]*)`\)", r'"\1"', lit)
    lit = re.sub(r"`([^`]*)`", lambda m: json.dumps(m.group(1)), lit)
    lit = re.sub(r"([{,])\s*([A-Za-z_]\w*)\s*:", r'\1"\2":', lit)
    return json.loads(lit.replace("!0", "true").replace("!1", "false"))


def site_info():
    """Hash der Remote-Funktion, Raid-Liste, Boss-Aliase und aktuellen Patch direkt aus der Seite lesen."""
    html = get(SITE + "/stats/raids").decode("utf-8", "replace")
    files = sorted(set(re.findall(r"_app/immutable/[^\"']+\.js", html)))
    seen, todo = set(), list(files)
    info = {}
    while todo and len(seen) < 120:
        f = todo.pop(0)
        if f in seen:
            continue
        seen.add(f)
        try:
            s = get(f"{SITE}/{f}").decode("utf-8", "replace")
        except Exception:
            continue
        for imp in re.findall(r"""["']\./([A-Za-z0-9_.-]+\.js)["']""", s):
            todo.append(f.rsplit("/", 1)[0] + "/" + imp)
        m = re.search(r"`([a-z0-9]+)/raidStatsSearch`", s)
        if m:
            info["hash"] = m.group(1)
        if "category:`" in s and "gates:[" in s and "raids" not in info:
            i = s.find("[{category:`")
            depth = 0
            for k in range(i, len(s)):
                depth += s[k] == "["
                depth -= s[k] == "]"
                if depth == 0:
                    info["raids"] = js_literal(s[i:k + 1])
                    break
            m = re.search(r"var e=`[^`]+`,t=`[^`]+`,n=`([a-z]+\d+)`", s)
            if m:
                info["patch"] = m.group(1)
            m = re.search(r",i=(\{\"[^;]+?\}\}),a=", s)
            if m:
                try:
                    info["alias"] = js_literal(m.group(1))
                except Exception:
                    pass
        if {"hash", "raids"} <= info.keys() and "patch" in info:
            break
    if "hash" not in info or "raids" not in info:
        raise SystemExit("Konnte Hash oder Raid-Liste nicht in lostark.bible finden – Seite umgebaut? Bitte Claude Bescheid geben.")
    info.setdefault("alias", {})
    return info


def devalue(obj):
    vals, keys = [None], {}
    for k, v in obj.items():
        if v is None:
            keys[k] = -1
        else:
            vals.append(v)
            keys[k] = len(vals) - 1
    vals[0] = keys
    return json.dumps(vals, separators=(",", ":"), ensure_ascii=False)


def undevalue(arr):
    cache = {}

    def h(i):
        if i == -1:
            return None
        if i in cache:
            return cache[i]
        v = arr[i]
        if isinstance(v, list):
            r = []; cache[i] = r; r.extend(h(x) for x in v); return r
        if isinstance(v, dict):
            r = {}; cache[i] = r; r.update({k: h(x) for k, x in v.items()}); return r
        cache[i] = v
        return v
    return h(0)


def query(h, arg, fn="raidStatsSearch"):
    p = base64.b64encode(devalue(arg).encode()).decode().rstrip("=").replace("+", "-").replace("/", "_")
    j = json.loads(get(f"{SITE}/_app/remote/{h}/{fn}?payload={p}"))
    if j.get("type") != "result":
        raise RuntimeError(str(j)[:200])
    return undevalue(json.loads(j["data"]))["_"]


def extras(info, jobs, gates, pause):
    """ab 0.11.10 (D 15): pro Gate + Schwierigkeit zusätzlich
    - „cpd“: Schaden pro Punkt Combat Power je Spec (combatPowerDPSSearch, wie lostark.bible → Stats → Combat Power)
      {"rdps": {"<klasse>|<spec>": [Schnitt, Anzahl]}, "dps": …, "ndps": …, "udps": …}
    - „clear“: Clear-Rate aller Spieler der letzten 14 Tage (raidClearRatesSearch)
      {"rate": 77.3, "at": ISO-Zeit, "days": [[Tag-Start ms, Rate oder null, Anzahl Versuche], …]}
    Gibt die Anzahl fehlgeschlagener Abrufe zurück."""
    failed = 0
    for r, g, diff, boss, bands, open_top in jobs:
        entry = gates.get(f"{boss}|{diff}")
        if entry is None:
            continue
        alias = (info["alias"].get(boss) or {}).get(diff) or boss
        cpd = {}
        for t in DTYPES:
            try:
                res = query(info["hash"], {"boss": alias, "difficulty": diff, "patch": info.get("patch"), "dpsType": t}, "combatPowerDPSSearch")
                cpd[t] = {f"{norm(x.get('class'))}|{norm(x.get('spec'))}": [round(x.get("avg") or 0), x.get("count") or 0]
                          for x in (res or []) if x.get("avg")}
            except Exception as e:
                print(f"  ! {g['raidName']} {diff} Combat Power {t}: {e}", file=sys.stderr)
                failed += 1
            time.sleep(pause)
        if any(cpd.values()):
            entry["cpd"] = cpd
        try:
            res = query(info["hash"], {"raidName": g.get("raidName") or f"{r['name']} {g['shortName']}", "difficulty": diff}, "raidClearRatesSearch")
            entry["clear"] = {"rate": res.get("clearRate"), "at": res.get("generatedAt"),
                              "days": [[x.get("time"), x.get("clearRate"), x.get("activity") or 0] for x in (res.get("daily") or [])]}
        except Exception as e:
            print(f"  ! {g['raidName']} {diff} Clear-Rate: {e}", file=sys.stderr)
            failed += 1
        time.sleep(pause)
        print(f"  {g['raidName']} {diff}: Combat Power + Clear-Rate fertig", flush=True)
    return failed


def norm(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def cell(x):
    r = lambda v: round(v, 4) if isinstance(v, float) and v < 10 else (round(v) if v is not None else None)
    return [r(x.get("q1")), r(x.get("median")), r(x.get("q3")), r(x.get("lowerWhisker")), r(x.get("upperWhisker")), r(x.get("max")), x.get("count") or 0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out", nargs="?", default=DEFAULT_OUT)
    ap.add_argument("--step", type=int, default=10)
    ap.add_argument("--extreme", action="store_true", help="Extreme-Event-Raids mitnehmen")
    ap.add_argument("--dry", action="store_true", help="nur zählen, nichts abrufen")
    ap.add_argument("--pause", type=float, default=1.5)
    ap.add_argument("--only", default="", help="nur Raids, deren Name das enthält")
    ap.add_argument("--min-gates", type=int, default=10, help="weniger Einträge = Fehler, nichts schreiben")
    ap.add_argument("--no-extras", action="store_true", help="ohne Combat Power und Clear-Rate (ab 0.11.10)")
    ap.add_argument("--extras-from", default="", help="nur Combat Power + Clear-Rate zu einer vorhandenen Datei ergänzen (schnell)")
    a = ap.parse_args()

    info = site_info()
    print(f"Hash {info['hash']} · Patch {info.get('patch')} · {len(info['raids'])} Raids in der Liste")
    jobs = []
    for r in info["raids"]:
        if r.get("stoppedAcceptingStatsAt"):
            continue
        if r["category"] == "Event Raid" and not a.extreme:
            continue
        if a.only and a.only.lower() not in r["name"].lower():
            continue
        for d in r["difficulties"]:
            lo = d["minItemLevel"]
            hi = d.get("defaultMax") or lo + OPEN_TOP
            bands = list(range(lo, hi, a.step)) or [lo]
            for g in r["gates"]:
                boss = g["bosses"][0]
                jobs.append((r, g, d["difficulty"], boss, bands, d.get("defaultMax") is None))
    if a.extras_from:   # ab 0.11.10: vorhandene Datei nur ergänzen
        out = json.load(open(a.extras_from, encoding="utf-8"))
        failed = extras(info, jobs, out.get("gates") or {}, a.pause)
        if failed > max(3, len(jobs) * (len(DTYPES) + 1) // 10):
            raise SystemExit(f"Abbruch: {failed} Abrufe fehlgeschlagen – nichts geschrieben.")
        tmp = a.out + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, a.out)
        print(f"Ergänzt: {a.out} ({os.path.getsize(a.out) // 1024} KB)")
        return
    n_req = sum(len(b) * (len(DTYPES) + 1) for *_, b, _o in jobs) + (0 if a.no_extras else len(jobs) * (len(DTYPES) + 1))
    print(f"{len(jobs)} Gate/Schwierigkeit · {n_req} Abrufe · ca. {round(n_req * (a.pause + 0.6) / 60)} min")
    if a.dry:
        for r, g, diff, boss, bands, open_top in jobs:
            print(f"  {g['raidName']:<24} {diff:<16} {boss:<34} Stufen {bands}{' + offen' if open_top else ''}")
        return

    out = {"v": 1, "source": "lostark.bible", "stand": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
           "patch": info.get("patch"), "step": a.step, "raids": [], "gates": {}}
    done = failed = 0
    for r, g, diff, boss, bands, open_top in jobs:
        alias = (info["alias"].get(boss) or {}).get(diff) or boss
        entry = {"raid": r["name"], "gate": g["shortName"], "bands": bands, "dps": {t: {} for t in DTYPES}, "sup": {}}
        for bi, lo in enumerate(bands):
            last = bi == len(bands) - 1
            base = {"boss": alias, "difficulty": diff, "filterBy": "ilvl", "minGearScore": lo,
                    "maxGearScore": None if (last and open_top) else lo + a.step, "minCombatPower": None, "maxCombatPower": None,
                    "includeBus": None, "includeWeird": None, "patch": info.get("patch")}
            for t in DTYPES + ["sup"]:
                arg = dict(base, isSupport=(t == "sup"), dpsType="r_contribution" if t == "sup" else t)
                try:
                    res = query(info["hash"], arg)
                except Exception as e:
                    print(f"  ! {g['raidName']} {diff} {lo} {t}: {e}", file=sys.stderr)
                    res = {"stats": []}
                    failed += 1
                tab = entry["sup"] if t == "sup" else entry["dps"][t]
                for x in res.get("stats") or []:
                    k = f"{norm(x.get('class'))}|{norm(x.get('spec'))}"
                    tab.setdefault(k, [None] * len(bands))[bi] = cell(x)
                done += 1
                time.sleep(a.pause)
            print(f"  {g['raidName']} {diff} {lo}+ fertig ({done} Abrufe)", flush=True)
        out["gates"][f"{boss}|{diff}"] = entry
        if alias != boss:
            out["gates"][f"{alias}|{diff}"] = entry
    if not a.no_extras:   # ab 0.11.10: Combat Power + Clear-Rate
        failed += extras(info, jobs, out["gates"], a.pause)
    out["raids"] = [{"category": r["category"], "name": r["name"], "difficulties": r["difficulties"],
                     "gates": [{"gate": g["shortName"], "bosses": g["bosses"]} for g in r["gates"]]}
                    for r in info["raids"] if not r.get("stoppedAcceptingStatsAt")]
    if failed > max(3, n_req // 10) or len(out["gates"]) < (a.min_gates if not a.only else 1):
        raise SystemExit(f"Abbruch: {failed} von {done} Abrufen fehlgeschlagen, {len(out['gates'])} Einträge – nichts geschrieben.")
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    tmp = a.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, a.out)
    print(f"Geschrieben: {a.out} ({os.path.getsize(a.out) // 1024} KB, {len(out['gates'])} Einträge)")


if __name__ == "__main__":
    main()
