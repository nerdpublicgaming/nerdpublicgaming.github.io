#!/usr/bin/env python3
"""Erzeugt die GW2-Guide-Seiten (Fraktale, Strikes, Raids) aus content/fraktale/*.json und content/raids/*.json.

Aufruf (im Hauptordner der Seite):  python scripts/build-guides.py
Texte ändern: in content/fraktale/<name>.json bearbeiten und das Skript neu starten.
Neuen Guide einer Kategorie zuordnen: Namen unten in CATS eintragen.
Das Skript aktualisiert außerdem das Menü in index.html, impressum.html, datenschutz.html, insta.html, sc-logs/index.html, klassen/*.html
und log-analyzer/index.html und erzeugt kill-zeiten.html (liest data/kill-zeiten.json – die schreibt der NPG Log Analyzer)
sowie loa-kill-zeiten.html für Lost Ark (liest data/loa-kill-zeiten.json, ebenfalls vom NPG Log Analyzer).
Lost-Ark-Guides (ab 06.12.2026): content/lost-ark/<name>.json -> lost-ark/<name>.html + lost-ark/index.html; neue Guides oben in LOA_GUIDES eintragen.
Optionale Felder im Lost-Ark-JSON (ab 08.12.2026): "kind" (Art, Standard „Shadow Raid“, z. B. „Abyssal Dungeon“) und
"modes" (Schwierigkeiten für die Seitenbeschreibung, Standard „Normal und Hard“).
Versionsnummern (ab 26.12.2026): Zum Schluss hängt das Skript an jede eigene .css- und .js-Datei „?v=…“ (aus dem Inhalt berechnet).
Ändert sich eine Datei, ändert sich die Nummer und Besucher bekommen sofort den neuen Stand. Nach jeder Änderung an .css/.js also dieses Skript starten.
"""
import json, html, os, re, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content", "fraktale")
RAIDS = os.path.join(ROOT, "content", "raids")
LOA = os.path.join(ROOT, "content", "lost-ark")
# Lost-Ark-Raid-Guides (ab 06.12.2026): Texte in content/lost-ark/<name>.json, Seiten unter lost-ark/<name>.html
LOA_GUIDES = ["serca", "belgardin", "horizon-cathedral"]
LOA_NAME = {"serca": "Shadow Raid · Serca", "belgardin": "Shadow Raid · Belgardin", "horizon-cathedral": "Abyssal Dungeon · Horizon Cathedral"}

# Kategorien: Ordner, Name, Schild auf den Karten, Untertitel, Guides
CATS = [
    {"key": "fraktale", "name": "Fraktale", "label": "Fraktal-CM", "mode": "Fraktal Challenge Mode", "players": "5 Spieler",
     "intro": "Die Challenge Modes der Fraktale (5 Spieler).",
     "guides": ["nightmare", "shattered-observatory", "sunqua-peak", "silent-surf", "lonely-tower", "kinfall"]},
    {"key": "strikes", "name": "Strikes", "label": "Strike-CM", "mode": "Strike Challenge Mode", "players": "10 Spieler",
     "intro": "Die Challenge Modes der Strike Missions (10 Spieler).",
     "guides": ["aetherblade-hideout", "xunlai-jade-junkyard", "kaineng-overlook", "harvest-temple", "old-lions-court",
                "cosmic-observatory", "temple-of-febe"]},
    {"key": "raids", "name": "Raids", "label": "Raid", "mode": "Raid", "players": "10 Spieler",
     "intro": "Alle Raid-Wings mit jedem Boss (10 Spieler).",
     "guides": ["wing-1-spirit-vale", "wing-2-salvation-pass", "wing-3-stronghold-of-the-faithful", "wing-4-bastion-of-the-penitent",
                "wing-5-hall-of-chains", "wing-6-mythwright-gambit", "wing-7-key-of-ahdashim", "wing-8-mount-balrior"]},
]
# Klassen-Guides (ab 25.12.2026): fertige Seiten unter klassen/<name>.html, hier wird dort nur das Menü aktuell gehalten
KLASSEN = [("waechter", "Wächter"), ("krieger", "Krieger"), ("wiedergaenger", "Wiedergänger"), ("ingenieur", "Ingenieur"), ("waldlaeufer", "Waldläufer"),
           ("dieb", "Dieb"), ("elementarmagier", "Elementarmagier"), ("mesmer", "Mesmer"), ("nekromant", "Nekromant")]
CAT_OF = {g: c for c in CATS for g in c["guides"]}
ABOUT = {"cm": "Für alle, die den Normal Mode kennen: Jeder Guide beginnt mit dem, was im Challenge Mode neu ist, danach kommen alle Mechaniken im Detail und Klassentipps.",
         "raids": "Ein Guide pro Wing: zu jedem Boss erst das Wichtigste, dann die Details zum Nachschlagen – bei Bossen mit Challenge Mode zusätzlich, was im CM neu ist. Am Ende Klassen, Rollen und Klassentipps."}
ORDER = [g for c in CATS for g in c["guides"]]
SHORT = {"aetherblade-hideout": "Ätherklingen-Versteck", "xunlai-jade-junkyard": "Xunlai Jade Junkyard", "kaineng-overlook": "Kaineng Overlook",
         "harvest-temple": "Harvest Temple", "old-lions-court": "Old Lion’s Court", "cosmic-observatory": "Cosmic Observatory",
         "temple-of-febe": "Temple of Febe", "nightmare": "Nightmare", "shattered-observatory": "Shattered Observatory",
         "sunqua-peak": "Sunqua Peak", "silent-surf": "Silent Surf", "lonely-tower": "Lonely Tower", "kinfall": "Kinfall",
         "wing-1-spirit-vale": "Wing 1 · Spirit Vale", "wing-2-salvation-pass": "Wing 2 · Salvation Pass",
         "wing-3-stronghold-of-the-faithful": "Wing 3 · Stronghold of the Faithful", "wing-4-bastion-of-the-penitent": "Wing 4 · Bastion of the Penitent",
         "wing-5-hall-of-chains": "Wing 5 · Hall of Chains", "wing-6-mythwright-gambit": "Wing 6 · Mythwright Gambit",
         "wing-7-key-of-ahdashim": "Wing 7 · Key of Ahdashim", "wing-8-mount-balrior": "Wing 8 · Mount Balrior"}
# Name im Menü und bei "Vorheriger/Nächster Guide"
def NAME(s): return SHORT[s] if s.startswith("wing-") else SHORT[s] + " CM"
PROF_COLOR = {"Wächter": "#72c1d9", "Widergänger": "#d16e5a", "Krieger": "#ffd166", "Ingenieur": "#d09c59", "Waldläufer": "#8cdc82",
              "Dieb": "#c08f95", "Elementarmagier": "#f68a87", "Mesmer": "#b679d5", "Nekromant": "#52a76f"}
BADGE = {"DPS": "red", "Heal-Support": "green", "Boon-Support": "blue", "Boon-DPS": "blue", "Support": "blue", "Heal": "green"}
# Rollen-Schilder in den Raid-Guides (Stichwort im Namen -> Farbe)
RBADGE = [("heal", "green"), ("support", "blue"), ("quick", "blue"), ("alac", "blue"), ("stabi", "blue"), ("reflect", "blue"), ("projektil", "blue"),
          ("dps", "red"), ("power", "red"), ("condi", "red"), ("burst", "red"), ("confusion", "red")]

e = lambda t: html.escape(str(t or ""), quote=True)
SUPPORT = "https://streamelements.com/nerdpublicgaming/tip"   # Spendenlink (Menüpunkt "Unterstütze mich gerne!") – ab 01.12.2026 StreamElements

def webify(h):
    """PDF-Verweise an die Webseite anpassen."""
    h = h.replace("(Details S. 2)", "(Details weiter unten)").replace("Details S. 2", "Details weiter unten")
    h = h.replace("Dann reicht diese Seite.", "Dann reicht der erste Abschnitt.")
    return h

# Englische Menütexte (nur auf Seiten mit Sprachschalter, also klassen/*.html)
MENU_EN = {"Klassen &amp; Builds": "Classes &amp; builds", "Klassentinder": "Class test", "Rotationstrainer": "Rotation trainer", "Glossar": "Glossary", "Unsere Kill-Zeiten": "Our kill times",
           "Lost-Ark-Guides": "Lost Ark guides", "Unsere Raid-Zeiten": "Our raid times", "Über mich": "About me", "Unterstützen": "Support me",
           "Unterstütze mich gerne!": "Support me", "Phils ": "Phil’s ", "kommt bald": "coming soon", "Ätherklingen-Versteck CM": "Aetherblade Hideout CM",
           "Wächter": "Guardian", "Krieger": "Warrior", "Wiedergänger": "Revenant", "Ingenieur": "Engineer", "Waldläufer": "Ranger", "Dieb": "Thief",
           "Elementarmagier": "Elementalist", "Nekromant": "Necromancer", "Impressum": "Legal notice", "Datenschutz": "Privacy", "Fraktale": "Fractals"}

def bilingual(h):
    """Deutsche Texte in Menü und Fußzeile um die englische Fassung ergänzen."""
    return re.sub(r">([^<>]+)<", lambda m: f'><span class="l-de">{m[1]}</span><span class="l-en">{MENU_EN[m[1]]}</span><' if m[1] in MENU_EN else m[0], h)

def header(prefix, active=""):
    cur = ' aria-current="page"'
    groups = ""
    for c in CATS:
        links = "".join(f'<a href="{prefix}{c["key"]}/{s}.html"{cur if s == active else ""}>{e(NAME(s))}</a>' for s in c["guides"])
        if not links: links = '<span class="dd-empty">kommt bald</span>'
        groups += f'<div class="dd-group"><a class="dd-head" href="{prefix}{c["key"]}/index.html">{e(c["name"])}</a>{links}</div>'
    links = "".join(f'<a href="{prefix}klassen/{k}.html"{cur if active == "klasse-" + k else ""}>{n}</a>' for k, n in KLASSEN)
    groups += f'<div class="dd-group"><a class="dd-head" href="{prefix}klassen/index.html"{cur if active == "klassen" else ""}>Klassen &amp; Builds</a><a href="{prefix}klassen/klassentinder.html"{cur if active == "klasse-klassentinder" else ""}>Klassentinder</a><a href="{prefix}klassen/rotationstrainer.html"{cur if active == "klasse-rotationstrainer" else ""}>Rotationstrainer</a><a href="{prefix}klassen/glossar.html"{cur if active == "klasse-glossar" else ""}>Glossar</a>{links}</div>'
    return f'''<header class="nav">
  <a class="brand" href="{prefix}index.html" aria-label="NerdPublic Gaming – Start">
    <img src="{prefix}assets/logo-round.png" alt="" width="44" height="44">
    <span>NerdPublic <b>Gaming</b></span>
  </a>
  <nav class="links" aria-label="Hauptmenü">
    <a href="{prefix}index.html#stream">Stream</a>
    <a href="{prefix}index.html#videos">Videos</a>
    <a href="{prefix}index.html#clips">Clips</a>
    <div class="dd">
      <button type="button" class="dd-btn" aria-expanded="false" aria-controls="ddMenu">Guild Wars 2 <span aria-hidden="true">▾</span></button>
      <div class="dd-menu" id="ddMenu">
        <a class="dd-all" href="{prefix}guides/index.html"{cur if active == "gw2-guides" else ""}>Guides</a>
        <a class="dd-all" href="{prefix}kill-zeiten.html"{cur if active == "kill-zeiten" else ""}>Unsere Kill-Zeiten</a>
        <div class="dd-groups">{groups}</div>
      </div>
    </div>
    <div class="dd dd-loa">
      <button type="button" class="dd-btn" aria-expanded="false" aria-controls="ddMenuLoa">Lost Ark <span aria-hidden="true">▾</span></button>
      <div class="dd-menu" id="ddMenuLoa">
        <a class="dd-all" href="{prefix}lost-ark/index.html"{cur if active == "loa-guides" else ""}>Lost-Ark-Guides</a>
        <a class="dd-all" href="{prefix}loa-kill-zeiten.html"{cur if active == "loa-kill-zeiten" else ""}>Unsere Raid-Zeiten</a>
        <div class="dd-group"><a class="dd-head" href="{prefix}lost-ark/index.html">Raids</a>{"".join(f'<a href="{prefix}lost-ark/{s}.html"{cur if active == "loa-" + s else ""}>{e(LOA_NAME[s])}</a>' for s in LOA_GUIDES)}</div>
      </div>
    </div>
    <a href="{prefix}log-analyzer/index.html"{cur if active == "log-analyzer" else ""}><span class="nav-long">NPG </span>Log Analyzer</a>
    <a class="lock-link" href="{prefix}sc-logs/index.html"><svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3H9z"/></svg>SC-Logs</a>
    <a href="{prefix}insta.html"{cur if active == "insta" else ""}><span class="nav-long">Phils </span>Insta<span class="nav-long"> inc. Dog-Pics!</span></a>
    <a href="{prefix}index.html#about">Über mich</a>
    <a class="support-link" href="{SUPPORT}" target="_blank" rel="noopener" title="Unterstütze mich gerne! (StreamElements)"><svg class="lk" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.1 0 3.9 1.2 5.4 3.1 1.5-1.9 3.3-3.1 5.4-3.1 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg><span class="nav-long">Unterstütze mich gerne!</span><span class="nav-short">Unterstützen</span></a>
  </nav>
</header>'''

FINE_GW2 = "Guild Wars 2 ist eine Marke von ArenaNet, LLC. Diese Seite ist ein Fanprojekt und steht in keiner Verbindung zu ArenaNet oder NCSOFT."
FINE_LOA = "Lost Ark ist eine Marke von Smilegate RPG. Diese Seite ist ein Fanprojekt und steht in keiner Verbindung zu Smilegate oder Amazon Games."

def footer(prefix, fine=FINE_GW2):
    return f'''<footer class="foot band">
  <p>© <span class="year">2026</span> NerdPublic Gaming · <a href="{prefix}impressum.html">Impressum</a> · <a href="{prefix}datenschutz.html">Datenschutz</a></p>
  <p class="fine">{fine}</p>
</footer>
<script src="{prefix}nav.js"></script>'''

FINE_EN = "Guild Wars 2 is a trademark of ArenaNet, LLC. This site is a fan project and is not affiliated with ArenaNet or NCSOFT."
FOOT_KLASSEN = bilingual(footer("../").split("\n<script")[0]).replace(FINE_GW2, f'<span class="l-de">{FINE_GW2}</span><span class="l-en">{FINE_EN}</span>')

def page(title, desc, prefix, body, active="", fine=FINE_GW2):
    return f'''<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)} – NerdPublic Gaming</title>
<meta name="description" content="{e(desc)}">
<link rel="icon" href="{prefix}assets/favicon.png">
<link rel="stylesheet" href="{prefix}style.css">
<link rel="stylesheet" href="{prefix}guide.css">
</head>
<body class="guide-page">
{header(prefix, active)}
<main>
{body}
</main>
{footer(prefix, fine)}
</body>
</html>
'''

def table_html(t, kind):
    head = "".join(f"<th>{e(h)}</th>" for h in t["head"])
    rows = ""
    if kind == "popular":
        vals = [float(re.sub(r"[^\d,]", "", r[1]).replace(",", ".") or 0) for r in t["rows"]]
        mx = max(vals) or 1
        for r, v in zip(t["rows"], vals):
            rows += f'<tr><td>{e(r[0])}</td><td class="num">{e(r[1])}</td><td class="barcell"><span class="bar" style="width:{v / mx * 100:.0f}%"></span></td></tr>'
        return f'<table class="tbl pop"><thead><tr>{head}<th aria-hidden="true"></th></tr></thead><tbody>{rows}</tbody></table>'
    if kind == "roles":
        for r in t["rows"]:
            b = r[0]
            col = next((v for k, v in BADGE.items() if b["badge"].startswith(k)), "gold")
            rows += f'<tr><td data-l="Rolle"><span class="badge {col}">{e(b["badge"])}</span> {e(b["text"])}</td><td data-l="Specs">{e(r[1])}</td><td data-l="Warum">{e(r[2])}</td></tr>'
        return f'<table class="tbl roles stack"><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>'
    for r in t["rows"]:
        rows += "<tr>" + "".join(f'<td{" class=num" if i else ""}>{e(c)}</td>' for i, c in enumerate(r)) + "</tr>"
    return f'<div class="scroll"><table class="tbl dps"><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>'

def prevnext(prev, nxt):
    pn = f'<a class="pn prev" href="{prev}.html"><small>Vorheriger Guide</small>{e(NAME(prev))}</a>' if prev else "<span></span>"
    if nxt: pn += f'<a class="pn next" href="{nxt}.html"><small>Nächster Guide</small>{e(NAME(nxt))}</a>'
    return pn

def guide_html(g, prev, nxt):
    s = g["slug"]; P = "../"
    img = lambda n: f"{P}assets/fraktale/{n}"
    cat = CAT_OF[s]
    pdf = f"{P}guides/{cat['key']}/{s}-cm.pdf"
    cmsrc = next((x for x in g["sources"] if "hardstuck" in x["url"] and "(NM)" not in x["text"]), None) \
        or next((x for x in g["sources"] if " CM" in x["text"] and "wingman" not in x["url"]), None)
    hard = cmsrc["url"] if cmsrc else ""
    hard_name = cmsrc["text"].split(" – ")[0] if cmsrc else ""
    chips = "".join(f"<li>{e(c)}</li>" for c in g["chips"])
    tl = "".join(f'<li style="--c:{t["color"]}"><b>{e(t["label"])}</b><span>{e(t["desc"])}</span></li>' for t in g["timeline"])
    rules = "".join(f'<article class="rule parchment{" wide" if r["wide"] else ""}"><span class="rn">{r["n"]}</span><div><h3>{e(r["title"])}</h3><p>{webify(r["html"])}</p></div></article>' for r in g["rules"])
    figs = "".join(f'<figure><img src="{img(f["img"])}" alt="{e(f["caption"])}" loading="lazy"><figcaption>{e(f["caption"])}</figcaption></figure>' for f in g["figures"])
    det = ""
    for i, d in enumerate(g["details"]):
        ims = "".join(f'<figure><img src="{img(x["img"])}" alt="{e(x["caption"])}" loading="lazy"><figcaption>{e(x["caption"])}</figcaption></figure>' for x in d["imgs"])
        body, ul = "", []
        def flush():
            nonlocal body, ul
            if ul: body += "<ul>" + "".join(f"<li>{webify(x)}</li>" for x in ul) + "</ul>"; ul = []
        boxes = []
        for it in d["items"]:
            if it["t"] == "li":
                if boxes: body += '<div class="boxes">' + "".join(f'<div class="box">{b}</div>' for b in boxes) + "</div>"; boxes = []
                ul.append(it["html"])
            elif it["t"] == "h":
                flush()
                if boxes: body += '<div class="boxes">' + "".join(f'<div class="box">{b}</div>' for b in boxes) + "</div>"; boxes = []
                body += f'<h4>{re.sub("</?strong>", "", it["html"])}</h4>'
            else:
                flush(); boxes.append(it["html"])
        flush()
        if boxes: body += '<div class="boxes">' + "".join(f'<div class="box">{b}</div>' for b in boxes) + "</div>"
        det += f'''<section class="det parchment" id="det-{i + 1}"><h3>{e(d["title"])}</h3>
  <div class="det-grid{" noimg" if not ims else ""}">{f'<div class="det-imgs">{ims}</div>' if ims else ""}<div class="det-body">{body}</div></div></section>'''
    c = g["classes"]
    tabs = c["tables"]
    pop = next((t for t in tabs if t["title"].startswith("Am häufigsten")), None)
    dps = next((t for t in tabs if t["title"].startswith("Höchster")), None)
    roles = next((t for t in tabs if t["title"].startswith("Rollen")), None)
    profs = "".join(f'''<article class="prof" style="--pc:{PROF_COLOR.get(p["name"], "#e3b75a")}"><h3>{e(p["name"])}</h3><p class="specs">{e(p["specs"])}</p>
      <ul>{"".join(f"<li>{x}</li>" for x in p["items"])}</ul></article>''' for p in c["profs"])
    srcs = " · ".join(f'<a href="{e(x["url"])}" rel="noopener">{e(x["text"])}</a>' for x in g["sources"])
    pn = prevnext(prev, nxt)
    body = f'''
<div class="crumbs band"><a href="../index.html">Start</a> › <a href="../guides/index.html">GW2 Guides</a> › <a href="index.html">{e(cat["name"])}</a> › <span>{e(g["title"])}</span></div>
<section class="g-hero band">
  <div class="g-hero-in">
    <p class="kick">Guild Wars 2 · {e(cat["mode"])} · {e(cat["players"])}</p>
    <h1>{e(g["title"])}</h1>
    <p class="sub">{e(webify(g["subtitle"]))}</p>
    <ul class="chips">{chips}</ul>
    <div class="g-actions">
      <a class="btn btn-gold" href="{pdf}" target="_blank" rel="noopener"><svg class="btn-bg" aria-hidden="true" viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M6 34 C40 14 90 10 150 12 C230 8 300 6 352 14 C380 18 396 26 392 36 C386 48 330 52 260 50 C190 52 110 54 50 50 C20 48 2 44 6 34Z"/></svg>Als PDF (zum Ausdrucken)</a>
      {f'<a class="ghost" href="{e(hard)}" rel="noopener">Ganzer Guide auf {e(hard_name)} →</a>' if hard else ""}
    </div>
  </div>
</section>
<nav class="toc scroll band" aria-label="Abschnitte">
  <a href="#neu">Nur das Neue</a><a href="#details">Details</a><a href="#klassen">Klassen & Rollen</a><a href="#tipps">Klassentipps</a>
</nav>

<section class="band" id="neu">
  <h2 class="brush">Nur das Neue im CM</h2>
  <ol class="timeline">{tl}</ol>
  <div class="rules">{rules}</div>
  {f'<div class="figs">{figs}</div>' if figs else ""}
</section>

<section class="band band-dark" id="details">
  <h2 class="brush">Details zum Nachschlagen</h2>{f"""
  <p class="meta">{e(g["details_intro"])}</p>""" if g.get("details_intro") else ""}
  <div class="dets">{det}</div>
</section>

<section class="band" id="klassen">
  <h2 class="brush">Klassen & Rollen</h2>
  <p class="meta">{e(re.sub("<[^>]+>", "", c["meta"]).replace("M,A.M.A.", "M.A.M.A."))}</p>
  <div class="cl-grid">
    {f'<div class="panel"><h3>{e(pop["title"])}</h3>{table_html(pop, "popular")}</div>' if pop else ""}
    {f'<div class="panel"><h3>{e(dps["title"])}</h3>{table_html(dps, "dps")}</div>' if dps else ""}
  </div>
  {f'<div class="panel"><h3>{e(roles["title"])}</h3>{table_html(roles, "roles")}</div>' if roles else ""}
  {f'<p class="tip">{c["tip"]}</p>' if c["tip"] else ""}
</section>

<section class="band band-dark" id="tipps">
  <h2 class="brush">Klassentipps – worauf du achten musst</h2>
  <p class="meta">{e(c["intro"])}</p>
  <div class="profs">{profs}</div>
</section>

<section class="band">
  <p class="srcs fine">Bilder & Mechaniken: {srcs}</p>
  <div class="prevnext">{pn}</div>
</section>'''
    return page(g["title"] + " Guide", f'{g["title"]}: was im Challenge Mode neu ist, alle Mechaniken und Klassentipps – kompakt auf Deutsch.', P, body, s)

def rbadge(name):
    n = name.lower()
    return next((c for k, c in RBADGE if k in n), "gold")

def boss_id(b):
    return "b-" + re.sub(r"[^a-z0-9]+", "-", (b["title"] + (" cm" if b["cm"] else "")).lower()).strip("-")

def raid_html(g, prev, nxt):
    s = g["slug"]; P = "../"
    img = lambda n: f"{P}assets/raids/{n}"
    cat = CAT_OF[s]
    pdf = f"{P}guides/raids/{s}.pdf"
    bosses = g["boss_list"]
    names = [b["title"] for b in bosses if not b["cm"]]
    toc = "".join(f'<a href="#{boss_id(b)}">{e(b["title"])}{" CM" if b["cm"] else ""}</a>' for b in bosses)
    secs = ""
    for b in bosses:
        bid = boss_id(b)
        chips = "".join(f'<li{"" if c["hot"] else " class=cool"}>{e(c["text"])}</li>' for c in b["chips"])
        tl = "".join(f'<li style="--c:{t["color"]}"><b>{e(t["label"])}</b><span>{e(t["desc"])}</span></li>' for t in b["timeline"])
        rules = "".join(f'<article class="rule parchment{" wide" if r["wide"] else ""}"><span class="rn">{r["n"]}</span><div><h3>{e(r["title"])}</h3><p>{r["html"]}</p></div></article>' for r in b["rules"])
        figs = "".join(f'<figure><img src="{img(f["img"])}" alt="{e(f["caption"])}" loading="lazy"><figcaption>{e(f["caption"])}</figcaption></figure>' for f in b["figures"])
        srcs = e(b["note"]).replace("Klassentipps auf der letzten Seite", "Klassentipps weiter unten")
        for x in b["sources"]:
            srcs = srcs.replace(e(x["text"]), f'<a href="{e(x["url"])}" rel="noopener">{e(x["text"])}</a>', 1)
        kick = "Challenge Mode · nur das Neue" if b["cm"] else "Normal Mode · das Wichtigste"
        title = f'{e(b["title"])} <span class="cm-tag">CM</span>' if b["cm"] else e(b["title"])
        secs += f'''
<section class="band boss{" boss-cm" if b["cm"] else ""}" id="{bid}">
  <div class="boss-head">
    <p class="kick">{kick}</p>
    <h2 class="brush">{title}</h2>
    <p class="boss-sub">{e(b["subtitle"])}</p>
    <ul class="chips">{chips}</ul>
  </div>
  <ol class="timeline n" style="--n:{max(len(b["timeline"]), 1)}">{tl}</ol>
  <div class="rules">{rules}</div>
  {f'<div class="figs">{figs}</div>' if figs else ""}
  {f'<p class="srcs fine boss-src">{srcs}</p>' if srcs else ""}
</section>'''
        if b["details"]:
            dets = ""
            for d in b["details"]:
                ul = "".join(f'<li>{it["html"]}</li>' for it in d["items"])
                dets += f'<section class="det parchment"><h3>{e(d["title"])}</h3><ul>{ul}</ul></section>'
            secs += f'''
<section class="band band-dark boss-det">
  <h3 class="det-title">{e(b["title"])} – Details zum Nachschlagen</h3>
  <div class="det-cols">{dets}</div>
</section>'''
    c = g["classes"]
    t1, t2 = c["tables"]
    rows1 = "".join(f'<tr><td data-l="Boss"><b>{e(r[0]["name"])}</b><small>{e(r[0]["sub"])}</small></td><td data-l="{e(t1["head"][1])}">{e(r[1])}</td><td data-l="{e(t1["head"][2])}">{e(r[2])}</td></tr>' for r in t1["rows"])
    strip = lambda h: re.sub("</?strong>", "", h)
    rows2 = "".join(f'<tr><td data-l="Rolle"><span class="badge {rbadge(r[0]["badge"])}">{e(r[0]["badge"])}</span></td><td data-l="Specs"><b>{e(strip(r[1]))}</b></td><td data-l="Warum">{r[2]}</td></tr>' for r in t2["rows"])
    profs = "".join(f'''<article class="prof" style="--pc:{PROF_COLOR.get(p["name"], "#e3b75a")}"><h3>{e(p["name"])}</h3><p class="specs">{e(p["specs"])}</p>
      <ul>{"".join(f"<li>{x}</li>" for x in p["items"])}</ul></article>''' for p in c["profs"])
    sub = f'{", ".join(names[:-1])} und {names[-1]}' if len(names) > 1 else names[0]
    hchips = "".join(f'<li>{e(b["title"])}{" CM" if b["cm"] else ""}</li>' for b in bosses)
    th1 = "".join(f"<th>{e(h)}</th>" for h in t1["head"])
    th2 = "".join(f"<th>{e(h)}</th>" for h in t2["head"])
    body = f'''
<div class="crumbs band"><a href="../index.html">Start</a> › <a href="../guides/index.html">GW2 Guides</a> › <a href="index.html">{e(cat["name"])}</a> › <span>{e(g["title"])}</span></div>
<section class="g-hero band">
  <div class="g-hero-in">
    <p class="kick">Guild Wars 2 · Raid · Wing {g["wing"]} · {e(cat["players"])}</p>
    <h1>{e(g["title"])}</h1>
    <p class="sub">{e(sub)} – zu jedem Boss das Wichtigste, Details zum Nachschlagen und am Ende Klassen, Rollen und Klassentipps.</p>
    <ul class="chips">{hchips}</ul>
    <div class="g-actions">
      <a class="btn btn-gold" href="{pdf}" target="_blank" rel="noopener"><svg class="btn-bg" aria-hidden="true" viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M6 34 C40 14 90 10 150 12 C230 8 300 6 352 14 C380 18 396 26 392 36 C386 48 330 52 260 50 C190 52 110 54 50 50 C20 48 2 44 6 34Z"/></svg>Als PDF (zum Ausdrucken)</a>
    </div>
  </div>
</section>
<nav class="toc scroll band" aria-label="Abschnitte">
  {toc}<a href="#klassen">Klassen & Rollen</a><a href="#tipps">Klassentipps</a>
</nav>
{secs}

<section class="band" id="klassen">
  <h2 class="brush">Klassen & Rollen</h2>
  <p class="meta">{e(c["meta"])}</p>
  <div class="panel"><h3>Was laut Wingman funktioniert</h3>
    <table class="tbl raid-bosses stack"><thead><tr>{th1}</tr></thead><tbody>{rows1}</tbody></table></div>
  <div class="panel"><h3>{e(c["title2"])}</h3>
    <table class="tbl roles stack"><thead><tr>{th2}</tr></thead><tbody>{rows2}</tbody></table></div>
  {f'<p class="tip">{c["tip"]}</p>' if c["tip"] else ""}
</section>

<section class="band band-dark" id="tipps">
  <h2 class="brush">Klassentipps – worauf du achten musst</h2>
  <p class="meta">{e(c["intro"])}</p>
  <div class="profs">{profs}</div>
</section>

<section class="band">
  <div class="prevnext">{prevnext(prev, nxt)}</div>
</section>'''
    return page(g["title"] + " – Raid-Guide", f'{g["title"]}: {sub} – Mechaniken, Details und Klassentipps für den Raid, kompakt auf Deutsch.', P, body, s)

def card(g, href):
    c = CAT_OF[g["slug"]]
    return f'''<a class="ov parchment" href="{href}">
  <div class="cover"><img src="../assets/guides/{g["slug"]}.jpg" alt="" loading="lazy"></div>
  <div class="ov-top"><p class="kicker">{e(c["label"])}</p><h3>{e(g["title"])}</h3><p class="sub">{e(g["bosses"])}</p></div>
  <p>{e(g["summary"])}</p>
  <ul class="chips dark">{"".join(f"<li>{e(x)}</li>" for x in g["chips"])}</ul>
  <span class="open">Guide öffnen →</span>
</a>'''

SRC_NOTE = '''<p class="fine srcs">Mechaniken nach den Guides von <a href="https://hardstuck.gg/gw2/guides/" rel="noopener">Hardstuck</a>{extra},
    Klassendaten von <a href="https://gw2wingman.nevermindcreations.de/" rel="noopener">GW2 Wingman</a>.</p>'''

def empty_note(c):
    one = {"fraktale": "Fraktal", "strikes": "Strike", "raids": "Raid"}.get(c["key"], c["name"])
    return f'<p class="empty-cat parchment">Noch keine {e(one)}-Guides – die kommen bald.</p>'

def overview(c, gs):
    cards = "".join(card(g, f'{g["slug"]}.html') for g in gs) or empty_note(c)
    tabs = "".join(f'<a href="../{x["key"]}/index.html"{" aria-current=\"page\"" if x is c else ""}>{e(x["name"])}</a>' for x in CATS)
    body = f'''
<div class="crumbs band"><a href="../index.html">Start</a> › <a href="../guides/index.html">GW2 Guides</a> › <span>{e(c["name"])}</span></div>
<section class="g-hero band">
  <div class="g-hero-in">
    <p class="kick">Guild Wars 2 · Guides</p>
    <h1>{e(c["name"])}</h1>
    <p class="sub">{e(c["intro"])} {e(ABOUT.get(c["key"], ABOUT["cm"]))}</p>
  </div>
</section>
<nav class="toc scroll band cat-tabs" aria-label="Kategorien">{tabs}</nav>
<section class="band">
  <div class="ovs">{cards}</div>
  {SRC_NOTE.format(extra=' (Cosmic Observatory: <a href="https://snowcrows.com/" rel="noopener">Snow Crows</a>, Temple of Febe: <a href="https://silverhalf.github.io/temple-of-febe/" rel="noopener">Silverhalf</a>)' if c["key"] == "strikes" else "") if gs else ""}
</section>'''
    return page(f'{c["name"]} – GW2 Guides', f'Guild Wars 2 {c["name"]}: kompakte Guides auf Deutsch – was im Challenge Mode neu ist, Mechaniken, Klassentipps.', "../", body)

def hub(by_cat):
    secs = ""
    for c in CATS:
        gs = by_cat[c["key"]]
        cards = "".join(card(g, f'../{c["key"]}/{g["slug"]}.html') for g in gs) or empty_note(c)
        secs += f'''<section class="band" id="{c["key"]}">
  <div class="sec-head"><h2 class="brush">{e(c["name"])}</h2><a class="more" href="../{c["key"]}/index.html">Alle {e(c["name"])} →</a></div>
  <p class="cat-intro">{e(c["intro"])}</p>
  <div class="ovs">{cards}</div>
</section>'''
    tabs = "".join(f'<a href="#{c["key"]}">{e(c["name"])} ({len(by_cat[c["key"]])})</a>' for c in CATS)
    body = f'''
<div class="crumbs band"><a href="../index.html">Start</a> › <span>GW2 Guides</span></div>
<section class="g-hero band">
  <div class="g-hero-in">
    <p class="kick">Guild Wars 2</p>
    <h1>GW2 Guides</h1>
    <p class="sub">Kompakte Guides auf Deutsch – sortiert nach Fraktalen, Strikes und Raids.</p>
  </div>
</section>
<nav class="toc scroll band cat-tabs" aria-label="Kategorien">{tabs}</nav>
{secs}
<section class="band">{SRC_NOTE.format(extra=", Snow Crows und Silverhalf")}</section>'''
    return page("GW2 Guides", "Guild Wars 2 Guides auf Deutsch: Fraktale, Strikes und Raids.", "../", body, "gw2-guides")

KILL_JS = r"""
(async () => {
  const box = document.getElementById("kz");
  const fmt = (ms) => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const day = (d) => new Date(d + "T12:00").toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let d;
  try { const r = await fetch("data/kill-zeiten.json", { cache: "no-cache" }); if (!r.ok) throw 0; d = await r.json(); }
  catch { box.innerHTML = '<p class="empty-cat parchment">Noch keine Kill-Zeiten veröffentlicht – die kommen nach dem nächsten Raid-Abend.</p>'; return; }
  document.getElementById("kz-stand").textContent = "Stand: " + day(d.updated) + " · " + d.bosses.length + " Bosse";
  const RC = { "Tank": "t", "Heal-Quick": "h", "Heal-Alac": "h", "Quick-DPS": "b", "Alac-DPS": "b", "DPS": "d" };
  const team = (b) => (b.team || []).length ? `<tr class="kz-team"><td colspan="2"><details><summary>Aufstellung beim Bestzeit-Kill (${b.team.length})</summary><ul>${b.team.map((m) =>
    `<li><b>${esc(m.name)}</b> <span class="kz-prof">${esc(m.prof)}</span> <span class="kz-role kz-r-${RC[m.role] || "d"}">${esc(m.role)}</span></li>`).join("")}</ul></details></td></tr>` : "";
  const CATS = [["raid", "Raids"], ["strike", "Strikes"], ["fractal", "Fraktal-CMs"]];
  let html = "", tabs = "";
  for (const [c, name] of CATS) {
    const bs = d.bosses.filter((b) => b.cat === c);
    if (!bs.length) continue;
    tabs += `<a href="#kz-${c}">${name} (${bs.length})</a>`;
    const groups = [];
    for (const b of bs) { let g = groups.find((x) => x.name === b.group); if (!g) groups.push(g = { name: b.group, guide: b.guide, bs: [] }); g.bs.push(b); if (!g.guide && b.guide) g.guide = b.guide; }
    html += `<section class="band kz-sec" id="kz-${c}"><div class="sec-head"><h2 class="brush">${name}</h2></div><div class="kz-grid">` + groups.map((g) => `
      <div class="kz-card parchment"><div class="kz-h"><h3>${esc(g.name || name)}</h3>${g.guide ? `<a class="open" href="${esc(g.guide)}">Guide →</a>` : ""}</div>
      <table class="kz-t">${g.bs.map((b) => `<tr><td><b>${esc(b.title)}</b>${b.mode === "CM" ? ' <span class="kz-cm">CM</span>' : b.mode === "LCM" ? ' <span class="kz-cm">LCM</span>' : ""}<br><small>${b.kills} Kill${b.kills === 1 ? "" : "s"}</small></td>
        <td class="kz-time">${fmt(b.best_ms)}<br><small>${day(b.day)}</small></td></tr>${team(b)}`).join("")}</table></div>`).join("") + `</div></section>`;
  }
  document.getElementById("kz-tabs").innerHTML = tabs;
  box.innerHTML = html;
})();
"""

def killtimes():
    body = f'''
<div class="crumbs band"><a href="index.html">Start</a> › <a href="guides/index.html">GW2 Guides</a> › <span>Kill-Zeiten</span></div>
<section class="g-hero band">
  <div class="g-hero-in">
    <p class="kick">Guild Wars 2 · Unsere Gruppe</p>
    <h1>Unsere Kill-Zeiten</h1>
    <p class="sub">Die Bestzeiten unserer Gruppe pro Boss – Raids, Strikes und Fraktal-CMs, jeweils mit der Aufstellung beim schnellsten Kill. Gemessen mit arcdps und ausgewertet mit dem <a href="log-analyzer/index.html">NPG Log Analyzer</a>.</p>
    <p class="kz-stand" id="kz-stand"></p>
  </div>
</section>
<nav class="toc scroll band cat-tabs" aria-label="Kategorien" id="kz-tabs"></nav>
<div id="kz"><section class="band"><p class="kz-load">Lade Kill-Zeiten …</p></section></div>
<script>{KILL_JS}</script>'''
    return page("Unsere Kill-Zeiten", "Bestzeiten der NerdPublic-Gaming-Gruppe in Guild Wars 2: Raids, Strikes und Fraktal-CMs.", "", body, "kill-zeiten")

LOA_KILL_JS = r"""
(async () => {
  const box = document.getElementById("kz");
  const fmt = (ms) => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const day = (d) => new Date(d + "T12:00").toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let d;
  try { const r = await fetch("data/loa-kill-zeiten.json", { cache: "no-cache" }); if (!r.ok) throw 0; d = await r.json(); }
  catch { box.innerHTML = '<section class="band"><p class="empty-cat parchment">Noch keine Lost-Ark-Zeiten veröffentlicht – die kommen nach dem nächsten Raid-Abend.</p></section>'; return; }
  document.getElementById("kz-stand").textContent = "Stand: " + day(d.updated) + " · " + d.gates.length + " Gates";
  const team = (g) => (g.team || []).length ? `<tr class="kz-team"><td colspan="2"><details><summary>Aufstellung beim Bestzeit-Clear (${g.team.length})</summary><ul>${g.team.map((m) =>
    `<li><b>${esc(m.name)}</b> <span class="kz-prof">${esc(m.cls)}</span> <span class="kz-role kz-r-${m.role === "Support" ? "h" : "d"}">${esc(m.role)}</span></li>`).join("")}</ul></details></td></tr>` : "";
  const cats = [];
  for (const g of d.gates) { if (!cats.includes(g.category)) cats.push(g.category); }
  let html = "", tabs = "";
  for (const c of cats) {
    const gs = d.gates.filter((g) => g.category === c), id = "kz-" + c.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    tabs += `<a href="#${id}">${esc(c)} (${gs.length})</a>`;
    const groups = [];
    for (const g of gs) { const k = g.raid + " · " + g.difficulty; let x = groups.find((y) => y.k === k); if (!x) groups.push(x = { k, raid: g.raid, diff: g.difficulty, gs: [] }); x.gs.push(g); }
    html += `<section class="band kz-sec" id="${id}"><div class="sec-head"><h2 class="brush">${esc(c)}</h2></div><div class="kz-grid">` + groups.map((x) => `
      <div class="kz-card parchment"><div class="kz-h"><h3>${esc(x.raid)}</h3><span class="kz-cm">${esc(x.diff)}</span></div>
      <table class="kz-t">${x.gs.map((g) => `<tr><td><b>${esc(g.gate)}</b> · ${esc(g.boss)}<br><small>${g.clears} Clear${g.clears === 1 ? "" : "s"}</small></td>
        <td class="kz-time">${fmt(g.best_ms)}<br><small>${day(g.day)}</small></td></tr>${team(g)}`).join("")}</table></div>`).join("") + `</div></section>`;
  }
  document.getElementById("kz-tabs").innerHTML = tabs;
  box.innerHTML = html;
})();
"""

def loa_killtimes():
    body = f'''
<div class="crumbs band"><a href="index.html">Start</a> › <a href="lost-ark/index.html">Lost Ark</a> › <span>Raid-Zeiten</span></div>
<section class="g-hero band">
  <div class="g-hero-in">
    <p class="kick">Lost Ark · Unsere Gruppe</p>
    <h1>Unsere Raid-Zeiten</h1>
    <p class="sub">Die Bestzeiten unserer Gruppe pro Gate – jeweils mit der Aufstellung beim schnellsten Clear. Gemessen mit LOA Logs und ausgewertet mit dem <a href="log-analyzer/index.html">NPG Log Analyzer</a>.</p>
    <p class="kz-stand" id="kz-stand"></p>
  </div>
</section>
<nav class="toc scroll band cat-tabs" aria-label="Kategorien" id="kz-tabs"></nav>
<div id="kz"><section class="band"><p class="kz-load">Lade Lost-Ark-Zeiten …</p></section></div>
<script>{LOA_KILL_JS}</script>'''
    return page("Unsere Raid-Zeiten – Lost Ark", "Bestzeiten der NerdPublic-Gaming-Gruppe in Lost Ark: Raids und Gates mit Aufstellung.", "", body, "loa-kill-zeiten", FINE_LOA)

def loa_raid_html(g, prev, nxt):
    """Lost-Ark-Raid-Guide: gleicher Aufbau wie die GW2-Raid-Seiten (pro Gate das Wichtigste + Details), Klassendaten von lostark.bible."""
    s = g["slug"]; P = "../"
    bosses = g["bosses"]
    toc = "".join(f'<a href="#{b["anchor"]}">{e(b["title"])}</a>' for b in bosses)
    gen = g.get("general")
    secs = ""
    if gen:
        secs += f'''
<section class="band band-dark boss-det" id="allgemein">
  <h3 class="det-title">{e(gen["title"])}</h3>
  <div class="det-cols"><section class="det parchment"><ul>{"".join(f"<li>{x}</li>" for x in gen["items"])}</ul></section></div>
</section>'''
    for b in bosses:
        chips = "".join(f'<li{"" if c["hot"] else " class=cool"}>{e(c["text"])}</li>' for c in b["chips"])
        tl = "".join(f'<li style="--c:{t["color"]}"><b>{e(t["label"])}</b><span>{e(t["desc"])}</span></li>' for t in b["timeline"])
        rules = "".join(f'<article class="rule parchment{" wide" if r["wide"] else ""}"><span class="rn">{r["n"]}</span><div><h3>{e(r["title"])}</h3><p>{r["html"]}</p></div></article>' for r in b["rules"])
        srcs = e(b["note"])
        for x in b["sources"]:
            srcs = srcs.replace(e(x["text"]), f'<a href="{e(x["url"])}" rel="noopener">{e(x["text"])}</a>', 1)
        secs += f'''
<section class="band boss" id="{b["anchor"]}">
  <div class="boss-head">
    <p class="kick">{e(b["kicker"])}</p>
    <h2 class="brush">{e(b["title"])}</h2>
    <p class="boss-sub">{e(b["subtitle"])}</p>
    <ul class="chips">{chips}</ul>
  </div>
  <ol class="timeline n" style="--n:{max(len(b["timeline"]), 1)}">{tl}</ol>
  <div class="rules">{rules}</div>
  <p class="srcs fine boss-src">{srcs}</p>
</section>'''
        if b["details"]:
            dets = "".join(f'<section class="det parchment"><h3>{e(d["title"])}</h3><ul>{"".join(f"<li>{it}</li>" for it in d["items"])}</ul></section>' for d in b["details"])
            secs += f'''
<section class="band band-dark boss-det">
  <h3 class="det-title">{e(b["title"])} – Details zum Nachschlagen</h3>
  <div class="det-cols">{dets}</div>
</section>'''
    c = g["classes"]
    th1 = "".join(f"<th>{e(h)}</th>" for h in c["head"])
    rows1 = "".join(f'<tr><td data-l="Gate"><b>{e(r[0])}</b><small>{e(r[1])}</small></td><td data-l="{e(c["head"][1])}">{e(r[2])}</td><td data-l="{e(c["head"][2])}">{e(r[3])}</td></tr>' for r in c["rows"])
    rows2 = "".join(f'<tr><td data-l="Rolle"><span class="badge {rbadge(r[0]["badge"])}">{e(r[0]["badge"])}</span></td><td data-l="Specs"><b>{e(r[1])}</b></td><td data-l="Warum">{e(r[2])}</td></tr>' for r in g["roles"])
    hchips = "".join(f'<li>{e(b["title"])}</li>' for b in bosses)
    body = f'''
<div class="crumbs band"><a href="../index.html">Start</a> › <a href="index.html">Lost Ark</a> › <span>{e(g["title"])}</span></div>
<section class="g-hero band">
  <div class="g-hero-in">
    <p class="kick">Lost Ark · {e(g.get("kind", "Shadow Raid"))} · {e(g["players"])} · {e(g["levels"])}</p>
    <h1>{e(g["title"])}</h1>
    <p class="sub">{e(g["summary"])} Zu jedem Gate erst das Wichtigste, dann Details zum Nachschlagen und am Ende Klassen und Rollen.</p>
    <ul class="chips">{hchips}</ul>
  </div>
</section>
<nav class="toc scroll band" aria-label="Abschnitte">
  {'<a href="#allgemein">Allgemein</a>' if gen else ""}{toc}<a href="#klassen">Klassen & Rollen</a>
</nav>
{secs}

<section class="band" id="klassen">
  <h2 class="brush">Klassen & Rollen</h2>
  <p class="meta">{e(c["meta"])}</p>
  <div class="panel"><h3>Was laut lostark.bible gespielt wird</h3>
    <table class="tbl raid-bosses stack"><thead><tr>{th1}</tr></thead><tbody>{rows1}</tbody></table></div>
  <div class="panel"><h3>Rollen</h3>
    <table class="tbl roles stack"><thead><tr><th>Rolle</th><th>Specs</th><th>Warum</th></tr></thead><tbody>{rows2}</tbody></table></div>
  <p class="tip">Eure eigenen Werte pro Gate – % vom Spec-Median, Skill-Auswertung und persönliche Tipps – zeigt der <a href="../log-analyzer/index.html">NPG Log Analyzer</a> aus euren LOA Logs. Unsere Bestzeiten stehen unter <a href="../loa-kill-zeiten.html">Unsere Raid-Zeiten</a>.</p>
</section>

<section class="band">
  <div class="prevnext">{loa_prevnext(prev, nxt)}</div>
</section>'''
    gates = " und ".join(b["title"].split(" · ", 1)[-1] for b in bosses)
    return page(g["title"] + " – Lost-Ark-Guide", f'{g["title"]}: {gates} – Mechaniken für {g.get("modes", "Normal und Hard")}, Details und Klassen, kompakt auf Deutsch.', P, body, "loa-" + s, FINE_LOA)

def loa_prevnext(prev, nxt):
    pn = f'<a class="pn prev" href="{prev}.html"><small>Vorheriger Guide</small>{e(LOA_NAME[prev])}</a>' if prev else "<span></span>"
    if nxt: pn += f'<a class="pn next" href="{nxt}.html"><small>Nächster Guide</small>{e(LOA_NAME[nxt])}</a>'
    return pn

def loa_card(g):
    return f'''<a class="ov parchment" href="{g["slug"]}.html" style="padding-top:20px">
  <div class="ov-top"><p class="kicker">{e(g.get("kind", "Shadow Raid"))} · {e(g["players"])}</p><h3>{e(g["name"])}</h3><p class="sub">{e(" · ".join(b["title"].split(" · ", 1)[-1] for b in g["bosses"]))}</p></div>
  <p>{e(g["summary"])}</p>
  <ul class="chips dark">{"".join(f"<li>{e(x)}</li>" for x in g["card_chips"])}</ul>
  <span class="open">Guide öffnen →</span>
</a>'''

def loa_hub(gs=()):
    """Lost-Ark-Bereich: Raid-Guides + Verweis auf die Raid-Zeiten."""
    cards = "".join(loa_card(g) for g in gs)
    guides = (f'''<div class="ovs">{cards}</div>
  <p class="fine srcs">Mechaniken nach den Guides von <a href="https://maxroll.gg/lost-ark" rel="noopener">Maxroll</a> und Community-Guides (Quellen auf jeder Seite),
    Klassendaten von <a href="https://lostark.bible" rel="noopener">lostark.bible</a>.</p>''' if gs else '<p class="cat-intro">Hier erscheinen bald die ersten Lost-Ark-Guides.</p>')
    body = f'''
<div class="crumbs band"><a href="../index.html">Start</a> › <span>Lost Ark</span></div>
<section class="g-hero band">
  <div class="g-hero-in">
    <p class="kick">Lost Ark</p>
    <h1>Lost-Ark-Guides</h1>
    <p class="sub">Kompakte Raid-Guides auf Deutsch – pro Gate das Wichtigste für jede Schwierigkeit, Details zum Nachschlagen und welche Klassen gespielt werden. Dazu unsere Bestzeiten pro Raid und Gate.</p>
  </div>
</section>
<section class="band">
  <div class="sec-head"><h2 class="brush">Raid-Guides</h2></div>
  {guides}
</section>
<section class="band">
  <div class="sec-head"><h2 class="brush">Unsere Raid-Zeiten</h2><a class="more" href="../loa-kill-zeiten.html">Zu den Raid-Zeiten →</a></div>
  <p class="cat-intro">Die Bestzeiten unserer Gruppe pro Gate – mit der Aufstellung beim schnellsten Clear.</p>
</section>'''
    return page("Lost-Ark-Guides", ("Lost Ark Raid-Guides auf Deutsch" + (f" ({', '.join(g['name'] for g in gs)})" if gs else "") + " und die Raid-Bestzeiten der NerdPublic-Gaming-Gruppe."), "../", body, "loa-guides", FINE_LOA)

def redirect(target):
    return f'''<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Weitergeleitet</title>
<meta http-equiv="refresh" content="0; url={target}"><link rel="canonical" href="{target}"></head>
<body><p>Diese Seite ist umgezogen: <a href="{target}">{target}</a></p></body></html>
'''

def sync_headers():
    """Menü in den übrigen Seiten auf den aktuellen Stand bringen."""
    for f, prefix, act in [("index.html", "", ""), ("impressum.html", "", ""), ("datenschutz.html", "", ""), ("insta.html", "", "insta"),
                           ("sc-logs/index.html", "../", ""), ("log-analyzer/index.html", "../", "log-analyzer")]:
        p = os.path.join(ROOT, f)
        if not os.path.exists(p): continue
        t = open(p, encoding="utf-8").read()
        t2 = re.sub(r'<header class="nav">.*?</header>', lambda m: header(prefix, act), t, count=1, flags=re.S)
        if t2 != t: open(p, "w", encoding="utf-8").write(t2)
    kd = os.path.join(ROOT, "klassen")   # Klassen-Guides: nur das Menü
    for f in sorted(os.listdir(kd)) if os.path.isdir(kd) else []:
        if not f.endswith(".html"): continue
        k = f[:-5]; act = "klassen" if k == "index" else "klasse-" + k
        t = open(os.path.join(kd, f), encoding="utf-8").read()
        t2 = re.sub(r'<header class="nav">.*?</header>', lambda m: bilingual(header("../", act)), t, count=1, flags=re.S)
        t2 = re.sub(r'<footer class="foot band">.*?</footer>', lambda m: FOOT_KLASSEN, t2, count=1, flags=re.S)
        if t2 != t: open(os.path.join(kd, f), "w", encoding="utf-8").write(t2)

def versionen():
    """An alle eigenen .css- und .js-Dateien in den HTML-Seiten eine Versionsnummer hängen (Kurz-Prüfsumme des Inhalts)."""
    pruef = {}
    def v(datei):
        if datei not in pruef:
            pruef[datei] = hashlib.md5(open(datei, "rb").read().replace(b"\r\n", b"\n")).hexdigest()[:8] if os.path.isfile(datei) else ""
        return pruef[datei]
    for ordner, unter, dateien in os.walk(ROOT):
        unter[:] = [u for u in unter if not u.startswith(".")]
        for f in dateien:
            if not f.endswith(".html"): continue
            p = os.path.join(ordner, f)
            t = open(p, encoding="utf-8", newline="").read()
            def neu(m):
                x = v(os.path.normpath(os.path.join(ordner, m[2])))
                return f'{m[1]}{m[2]}?v={x}"' if x else m[0]
            t2 = re.sub(r'(<(?:link rel="stylesheet" href|script src)=")((?!https?:|//)[^"?]+\.(?:css|js))(?:\?v=\w+)?"', neu, t)
            if t2 != t: open(p, "w", encoding="utf-8", newline="").write(t2)

if __name__ == "__main__":
    meta = {re.sub(r"(-cm)?\.pdf$", "", x["pdf"].split("/")[-1]): x for x in json.load(open(os.path.join(ROOT, "data", "guides.json"), encoding="utf-8"))}
    by_cat = {c["key"]: [] for c in CATS}
    for c in CATS:
        os.makedirs(os.path.join(ROOT, c["key"]), exist_ok=True)
        for s in c["guides"]:
            g = json.load(open(os.path.join(RAIDS if c["key"] == "raids" else CONTENT, s + ".json"), encoding="utf-8"))
            if c["key"] == "raids":
                g["title"] = SHORT[s]
                g["boss_list"] = g["bosses"]
                g["chips"] = meta.get(s, {}).get("tags", [])
            g["bosses"] = meta.get(s, {}).get("bosses", "")
            g["summary"] = meta.get(s, {}).get("summary", "")
            by_cat[c["key"]].append(g)
        gs = by_cat[c["key"]]
        for i, g in enumerate(gs):
            prev = gs[i - 1]["slug"] if i > 0 else None
            nxt = gs[i + 1]["slug"] if i + 1 < len(gs) else None
            html_ = raid_html(g, prev, nxt) if c["key"] == "raids" else guide_html(g, prev, nxt)
            open(os.path.join(ROOT, c["key"], g["slug"] + ".html"), "w", encoding="utf-8").write(html_)
        open(os.path.join(ROOT, c["key"], "index.html"), "w", encoding="utf-8").write(overview(c, gs))
    os.makedirs(os.path.join(ROOT, "guides"), exist_ok=True)
    open(os.path.join(ROOT, "guides", "index.html"), "w", encoding="utf-8").write(hub(by_cat))
    # alte Adressen von Guides, die die Kategorie gewechselt haben, weiterleiten
    for c in CATS:
        if c["key"] != "strikes": continue
        for s in ["aetherblade-hideout"]:  # nur Guides, die früher unter Fraktale lagen
            open(os.path.join(ROOT, "fraktale", s + ".html"), "w", encoding="utf-8").write(redirect(f"../{c['key']}/{s}.html"))
    open(os.path.join(ROOT, "kill-zeiten.html"), "w", encoding="utf-8").write(killtimes())
    open(os.path.join(ROOT, "loa-kill-zeiten.html"), "w", encoding="utf-8").write(loa_killtimes())
    os.makedirs(os.path.join(ROOT, "lost-ark"), exist_ok=True)
    loa = [json.load(open(os.path.join(LOA, x + ".json"), encoding="utf-8")) for x in LOA_GUIDES if os.path.exists(os.path.join(LOA, x + ".json"))]
    for i, g in enumerate(loa):
        prev = loa[i - 1]["slug"] if i > 0 else None
        nxt = loa[i + 1]["slug"] if i + 1 < len(loa) else None
        open(os.path.join(ROOT, "lost-ark", g["slug"] + ".html"), "w", encoding="utf-8").write(loa_raid_html(g, prev, nxt))
    open(os.path.join(ROOT, "lost-ark", "index.html"), "w", encoding="utf-8").write(loa_hub(loa))
    sync_headers()
    versionen()
    print("OK:", ", ".join(f'{c["name"]} {len(by_cat[c["key"]])}' for c in CATS), f"+ Übersichten, Kill-Zeiten (GW2), Lost Ark ({len(loa)} Guides + Raid-Zeiten), Menü aktualisiert")
