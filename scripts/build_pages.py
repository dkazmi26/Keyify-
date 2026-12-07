#!/usr/bin/env python3
"""Build Keyify's extra pages from the key data.

Run from the repo root after changing a CSV in data/, data/pricing.json or the page text below:

    python3 scripts/build_pages.py

It writes (and overwrites):
  keys/index.html                  every make and model
  keys/<make>/<model>/index.html   one page per model: keys by year, photos, estimates, job form, FAQ
  areas/<city>/index.html          one page per city
  lost-car-keys/, smart-key-replacement/, car-key-cost/   guides
  for-locksmiths/index.html        partner sign-up
  sitemap.xml, robots.txt
It also refreshes the shared footer, job form and phone bar inside index.html (between the
<!-- @name --> and <!-- /@name --> markers), so every page stays the same.

It only reads the cleaned CSVs. It never writes supplier names or SKUs.
"""
import csv
import datetime
import glob
import html
import json
import os
import re
from collections import defaultdict, OrderedDict
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE_URL = "https://dkazmi26.github.io/Keyify-/"   # change when a custom domain is set up
V = "47"                                            # cache number, same as index.html
TODAY = datetime.date.today().isoformat()
BASE_CITY = "Mississauga"
CITIES = ["Mississauga", "Brampton", "Oakville", "Toronto", "Etobicoke", "Milton", "Vaughan", "Burlington"]
CITY_NOTES = {
    "Mississauga": "Our home base. Square One, Meadowvale, Streetsville, Port Credit, Erin Mills, Malton and everywhere in between.",
    "Brampton": "Next door to our base. Bramalea, Springdale, Heart Lake, Mount Pleasant and the rest of Brampton.",
    "Oakville": "Glen Abbey, Bronte, River Oaks, Kerr Village and all of Oakville, a short drive from Mississauga.",
    "Toronto": "Downtown, North York, Scarborough, York and East York. Tell us where the car is and we'll tell you if we can get there.",
    "Etobicoke": "Islington, Mimico, Rexdale, The Kingsway and Long Branch, right on the Mississauga border.",
    "Milton": "Old Milton, Timberlea, Willmott, Harrison and the rest of Milton.",
    "Vaughan": "Woodbridge, Maple, Concord, Thornhill and Kleinburg.",
    "Burlington": "Aldershot, Tyandaga, Orchard, Alton Village and downtown Burlington.",
}
E = html.escape


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def money(n):
    return "${:,}".format(int(round(n)))


# ---------- data ----------
P = json.load(open(os.path.join(ROOT, "data", "pricing.json")))
EST = "" if P.get("confirmed") else " (estimate)"
# Each key's own [spare, lost] price, by "<group>|<FCC ID or part>" (from the GTA pricing spreadsheet).
KP = json.load(open(os.path.join(ROOT, "data", "key-prices.json"))).get("prices", {})
EURO = set(P.get("european", {}).get("makes", []))


def type_prices(mk, c):
    """pricing.json ranges for a key type, with the European ranges for European makes."""
    kt = dict(P["keyTypes"][c])
    if mk in EURO:
        kt.update(P["european"]["keyTypes"].get(c, {}))
    return kt


def key_price(mk, c, fcc, parts, chip):
    """[spare, lost] for one key from key-prices.json, or None."""
    for i in [fcc] + list(parts):
        if i and f"{c}|{i.upper()}" in KP:
            return KP[f"{c}|{i.upper()}"]
    return KP.get(f"{c}|{mk} {chip or 'no chip'} (no FCC)".upper())

rows = []
for f in sorted(glob.glob(os.path.join(ROOT, "data", "*.csv"))):
    with open(f, encoding="utf-8-sig", newline="") as fh:
        for r in csv.DictReader(fh):
            r = {k: (v or "").strip() for k, v in r.items()}
            if r.get("make") and r.get("model") and r.get("keyType"):
                rows.append(r)

# Key photos: the same lookup the checker uses (KEY_PHOTOS in script.js).
script = open(os.path.join(ROOT, "script.js"), encoding="utf-8").read()
photos_block = script[script.index("const KEY_PHOTOS = {"):]
photos_block = photos_block[:photos_block.index("};")]
PHOTOS = dict(re.findall(r'"([^"]+)":\s*"([^"]+)"', photos_block))


def photo_for(key_type, fcc, parts):
    t = key_type.lower()
    src = PHOTOS.get(t + "|" + fcc.upper())
    if not src and not fcc:
        for p in parts:
            src = PHOTOS.get(t + "|pn:" + p.upper())
            if src:
                break
    return src


TITLES = [(r"^\d+-button smart key$", "Smart Key (push-to-start)"), (r"^\d+-button remote head key$", "Remote Head Key"),
          (r"^\d+-button flip key$", "Flip Key (folding blade)"), (r"^\d+-button keyless entry remote$", "Keyless Entry Remote"),
          (r"^transponder key$", "Transponder Key (no remote)"), (r"^emergency key$", "Emergency Key (blade only)")]


def key_title(kt):
    for pat, t in TITLES:
        if re.match(pat, kt, re.I):
            return t
    return kt


def category(kt):
    t = kt.lower()
    if re.search(r"smart|card key|wallet", t): return "smart"
    if "remote head" in t: return "remotehead"
    if "flip" in t: return "flip"
    if "transponder" in t: return "transponder"
    if re.search(r"keyless entry|remote", t): return "remote"
    if "emergency" in t: return "blade"
    if "metal" in t: return "metal"
    return ""


KEY_CODE = re.compile(r"^(TOY|HO|HD|HU|HY\d|H\d|B\d|DW|GM\d|FO\d|T\d+S|KK|SZ|Y\d{3}|SIP\d|CY\d|NI\d|NSN\d|DA\d|MZ\d|MAZ\d|MIT\d)", re.I)


def badge(make, cat):
    for r in P["onsite"]["rules"]:
        if make in r["makes"] and cat in r["types"]:
            return r["result"]
    return "confirm"


BADGE = {"onsite": ("onsite", "Usually done on-site, same day"), "partner": ("partner", "May need a partner locksmith or the dealer"),
         "confirm": ("confirm", "We'll confirm when we text you")}
CAT_ORDER = ["smart", "remotehead", "flip", "transponder", "remote", "blade", "metal"]

models = defaultdict(list)
for r in rows:
    models[(r["make"], r["model"])].append(r)
makes = OrderedDict()
for (mk, md) in sorted(models):
    makes.setdefault(mk, []).append(md)
popular = sorted(models, key=lambda k: -len(models[k]))


def model_url(mk, md):
    return "keys/%s/%s/" % (slug(mk), slug(md))


# ---------- shared parts ----------
def head(r, title, desc, path, extra_ld=None):
    url = SITE_URL + path
    ld = "".join('<script type="application/ld+json">%s</script>' % json.dumps(x, ensure_ascii=False) for x in (extra_ld or []))
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{E(title)}</title>
  <meta name="description" content="{E(desc)}">
  <link rel="canonical" href="{url}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{E(title)}">
  <meta property="og:description" content="{E(desc)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{SITE_URL}images/og.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#000000">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Sofia+Sans+Condensed:wght@700;800&family=Instrument+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="{r}style.css?v={V}">
  <!-- Analytics: paste the Plausible or Google Analytics tag here (see analytics.js). -->
  {ld}
</head>
<body class="sub">"""


def nav(r):
    return f"""    <nav class="nav">
      <a class="logo" href="{r}"><i aria-hidden="true"></i>Keyify</a>
      <div class="navlinks">
        <a href="{r}#check">Key check</a>
        <a href="{r}car-key-cost/">Prices</a>
        <a href="{r}lost-car-keys/">Lost keys</a>
        <a href="{r}for-locksmiths/">For locksmiths</a>
        <a class="navcta" href="#quote">Get a quote</a>
      </div>
    </nav>"""


def leadform(r, title="Get this key made", sub="Tell us what you need. We text you back with a price.", vehicle=""):
    vhidden = ""
    return f"""    <section id="quote" class="quote" aria-labelledby="quote-title" data-hidebar data-leadwrap>
      <div class="quote-head">
        <h2 id="quote-title">{E(title)}</h2>
        <p class="quote-sub">{E(sub)}</p>
        <ul class="quote-points">
          <li>Price by text before anything is booked</li>
          <li>Made at your car, no tow</li>
          <li>Takes about 30 seconds</li>
        </ul>
        <p class="partner">If it is a job we cannot do, we connect you with a trusted locksmith who can, so you are never left stuck.</p>
        <div class="quote-call"><a class="btn btn-line" data-call data-where="form" hidden>Call</a><a class="btn btn-line" data-text data-where="form" hidden>Text</a></div>
      </div>
      <form data-lead="job" novalidate>
        <div class="jobsum" hidden title="Tap to change the car"></div>
        <input type="hidden" name="key"><input type="hidden" name="situation"><input type="hidden" name="estimate"><input type="hidden" name="map">
        <input type="hidden" name="page" value="{E(r and 'sub' or 'home')}">
        <fieldset class="chips">
          <legend>What do you need?</legend>
          <label><input type="radio" name="service" value="Spare key" checked><span>Spare key</span></label>
          <label><input type="radio" name="service" value="Lost all keys"><span>Lost all keys</span></label>
          <label><input type="radio" name="service" value="Broken key or fob"><span>Broken key or fob</span></label>
          <label><input type="radio" name="service" value="Locked out"><span>Locked out</span></label>
          <label><input type="radio" name="service" value="Program a key I bought"><span>Program a key I bought</span></label>
        </fieldset>
        <div class="formgrid">
          <div class="field vehiclefield"{vhidden}>
            <label for="lead-vehicle">Car</label>
            <input id="lead-vehicle" name="vehicle" type="text" value="{E(vehicle)}" placeholder="e.g. 2017 Honda Civic" autocomplete="off" required>
          </div>
          <div class="field">
            <label for="lead-name">Your name</label>
            <input id="lead-name" name="name" type="text" autocomplete="given-name" placeholder="First name" required>
          </div>
          <div class="field">
            <label for="lead-phone">Phone</label>
            <input id="lead-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="We text you the price" required>
          </div>
          <div class="field">
            <label for="lead-area">Where is the car?</label>
            <div class="withbtn"><input id="lead-area" name="area" type="text" autocomplete="postal-code" placeholder="Postal code or city" required><button type="button" class="uselocation">Use my location</button></div>
          </div>
        </div>
        <fieldset class="chips when">
          <legend>When?</legend>
          <label><input type="radio" name="when" value="Today, as soon as possible" checked><span>Today</span></label>
          <label><input type="radio" name="when" value="This week"><span>This week</span></label>
          <label><input type="radio" name="when" value="Just want a price"><span>Just a price</span></label>
        </fieldset>
        <details class="extras">
          <summary>Add a photo of your key or a note <span class="opt">(optional)</span></summary>
          <div class="formgrid">
            <div class="field"><label for="lead-photo">Photo of the old key</label><input id="lead-photo" name="photo" type="file" accept="image/*"></div>
            <div class="field"><label for="lead-notes">Note</label><input id="lead-notes" name="notes" type="text" placeholder="e.g. push-to-start, car is in a garage"></div>
          </div>
        </details>
        <p class="formerror" hidden></p>
        <button type="submit" class="btn btn-accent btn-wide" data-label="Get my price">Get my price</button>
        <p class="fineprint">Your number is only used to reply about this job.</p>
      </form>
      <div class="thanks" hidden aria-live="polite"></div>
    </section>"""


def footer(r):
    pop = "".join(f'<li><a href="{r}{model_url(mk, md)}">{E(mk)} {E(md)}</a></li>' for mk, md in popular[:12])
    areas = "".join(f'<li><a href="{r}areas/{slug(c)}/">{c}</a></li>' for c in CITIES)
    return f"""  <footer class="foot">
    <div class="foot-grid">
      <div class="foot-brand"><a class="logo" href="{r}"><i aria-hidden="true"></i>Keyify</a>
        <p>Mobile car keys in Mississauga and the GTA. Cut and programmed at your car.</p>
        <p><a data-call data-where="footer" hidden><span data-phone-text hidden></span></a></p></div>
      <div><h3>Popular cars</h3><ul>{pop}<li><a href="{r}keys/">All makes and models</a></li></ul></div>
      <div><h3>Areas</h3><ul>{areas}</ul></div>
      <div><h3>Guides</h3><ul><li><a href="{r}car-key-cost/">What a car key costs</a></li><li><a href="{r}lost-car-keys/">Lost your car keys?</a></li><li><a href="{r}smart-key-replacement/">Smart key replacement</a></li><li><a href="{r}for-locksmiths/">For locksmiths</a></li></ul></div>
    </div>
    <p class="foot-legal">Key details come from listings and have not been checked against every car. Confirm with your VIN before buying. Prices shown are estimates until confirmed by text.</p>
  </footer>"""


def mobilebar(r, first_href, first_label, accent="Get a quote"):
    return f"""  <div class="mobilebar" id="mobilebar">
    <a href="{first_href}">{first_label}</a>
    <a data-text data-where="bar" hidden>Text us</a>
    <a href="#quote" class="mb-accent">{accent}</a>
  </div>"""


def scripts(r):
    return "".join(f'\n  <script src="{r}{s}?v={V}"></script>' for s in ["site-config.js", "analytics.js", "lead.js", "site.js"])


def faq_html(items):
    return '    <section class="faq" id="faq" aria-labelledby="faq-title">\n      <div class="sechead"><h2 id="faq-title">Questions</h2></div>\n' + \
        "".join(f"      <details><summary>{E(q)}</summary><p>{E(a)}</p></details>\n" for q, a in items) + "    </section>"


def faq_ld(items):
    return {"@context": "https://schema.org", "@type": "FAQPage",
            "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in items]}


def crumbs_ld(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE_URL + u} for i, (n, u) in enumerate(items)]}


def business_ld(area=None):
    b = {"@context": "https://schema.org", "@type": "Locksmith", "name": "Keyify", "url": SITE_URL,
         "image": SITE_URL + "images/og.jpg", "priceRange": "$$",
         "description": "Mobile car key replacement, spare keys, all keys lost and fob programming at your car.",
         "address": {"@type": "PostalAddress", "addressLocality": BASE_CITY, "addressRegion": "ON", "addressCountry": "CA"},
         "areaServed": [{"@type": "City", "name": c} for c in ([area] if area else CITIES)]}
    return b


def crumbs_html(r, items):
    parts = [f'<a href="{r}">Home</a>'] + [f'<a href="{r}{u}">{E(n)}</a>' if u else f"<span>{E(n)}</span>" for n, u in items]
    return '<nav class="crumbs" aria-label="Breadcrumb">' + " <i>/</i> ".join(parts) + "</nav>"


def price_table(cats, make=None, title="What it costs"):
    trs = ""
    for c in cats:
        kt = P["keyTypes"][c]
        b = BADGE[badge(make, c)] if make else None
        trs += (f'<tr><th scope="row">{E(kt["label"])}' + (f'<span class="badge {b[0]}">{b[1]}</span>' if b else "") + "</th>"
                f'<td>{money(kt["spare"][0])} – {money(kt["spare"][1])}</td><td>{money(kt["lost"][0])} – {money(kt["lost"][1])}</td>'
                f'<td class="dealer">{money(kt["dealer"][0])} – {money(kt["dealer"][1])}</td></tr>')
    tag = "" if P.get("confirmed") else '<span class="est-tag">Estimates</span>'
    return f"""    <section class="prices" aria-labelledby="prices-title">
      <div class="sechead"><h2 id="prices-title">{E(title)}</h2><p>Typical ranges in the GTA. {tag} You get an exact price by text before anything is booked.</p></div>
      <div class="tablewrap"><table class="pricetable">
        <thead><tr><th scope="col">Key</th><th scope="col">Spare (you have a key)</th><th scope="col">All keys lost</th><th scope="col" class="dealer">Dealer usually</th></tr></thead>
        <tbody>{trs}</tbody>
      </table></div>
    </section>"""


def page(path, title, desc, body, ld, hero_inner, first=("#check", "Check my key"), accent="Get a quote"):
    depth = path.count("/")
    r = "../" * depth
    out = head(r, title, desc, path, ld) + f"""
  <section class="hero subhero">
{nav(r)}
    <div class="subhero-in">
{hero_inner}
    </div>
  </section>
  <main>
{body}
  </main>
{footer(r)}
{mobilebar(r, first[0] if first[0] == '#quote' else r + first[0], first[1], accent)}{scripts(r)}
</body>
</html>
"""
    full = os.path.join(ROOT, path, "index.html")
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as fh:
        fh.write(out)
    return r


# ---------- model pages ----------
def year_text(a, b):
    return str(a) if a == b else f"{a}–{b}"


def build_model(mk, md):
    path = model_url(mk, md)
    r = "../../../"
    rs = models[(mk, md)]
    # One card per key: same title, FCC/key code, chip, frequency and buttons; years merged.
    groups = OrderedDict()
    for x in rs:
        k = (key_title(x["keyType"]), x["fcc"], x["chip"], x["frequency"], x.get("buttons", ""))
        g = groups.setdefault(k, {"years": set(), "parts": [], "kt": x["keyType"], "photo": None})
        g["years"].update(range(int(x["yearFrom"]), int(x["yearTo"]) + 1))
        for p in re.split(r"[;,]\s*", x.get("partNumber", "")):
            if p and p not in g["parts"]:
                g["parts"].append(p)
        g["photo"] = g["photo"] or photo_for(x["keyType"], x["fcc"], g["parts"])
    cards = sorted(groups.items(), key=lambda kv: (CAT_ORDER.index(category(kv[1]["kt"])) if category(kv[1]["kt"]) in CAT_ORDER else 9, -max(kv[1]["years"])))
    y0 = min(min(g["years"]) for g in groups.values())
    y1 = max(max(g["years"]) for g in groups.values())
    cats = [c for c in CAT_ORDER if any(category(g["kt"]) == c for g in groups.values())]
    if len(cats) > 1 and "blade" in cats:
        cats.remove("blade")
    # "From" price: real keys only, unless the car only has a remote or a blade.
    keycats = [c for c in cats if c not in ("remote", "blade")] or cats
    # Each card's price: the key's own price, else the range for its type.
    cprice = {}
    for k, g in groups.items():
        c = category(g["kt"])
        if c in P["keyTypes"]:
            kp = key_price(mk, c, k[1], g["parts"], k[2])
            kt = type_prices(mk, c)
            cprice[k] = ([kp[0], kp[0]], [kp[1], kp[1]]) if kp else (kt["spare"], kt["lost"])
    low = min(cprice[k][0][0] for k, g in groups.items() if k in cprice and category(g["kt"]) in keycats) if cats else None
    name = f"{mk} {md}"

    card_html = ""
    SHOW = 9
    for i, ((title, fcc, chip, freq, buttons), g) in enumerate(cards):
        c = category(g["kt"])
        yrs = sorted(g["years"])
        span = year_text(yrs[0], yrs[-1])
        no_remote = re.match(r"^(emergency key|transponder key)$", g["kt"], re.I) and KEY_CODE.match(fcc)
        specs = ""
        if fcc and fcc.lower() != "unknown":
            specs += f'<div class="spec"><span class="spec-label">{"Key code" if no_remote else "FCC ID"}</span><span class="spec-value">{E(fcc)}</span></div>'
        if chip and chip.lower() != "unknown":
            specs += f'<div class="spec"><span class="spec-label">Chip</span><span class="spec-value">{E(chip.upper().replace("-", " "))}</span></div>'
        if freq:
            specs += f'<div class="spec"><span class="spec-label">Frequency</span><span class="spec-value">{E(freq)}</span></div>'
        btns = ""
        n = re.match(r"(\d+)-button", g["kt"], re.I)
        if buttons and not re.match(r"^(transponder|emergency) key$", g["kt"], re.I):
            btns = f'<p class="buttons"><strong>{n.group(1) + " buttons:" if n else "Buttons:"}</strong> {E(" · ".join(b.strip() for b in buttons.split(",")))}</p>'
        elif n:
            btns = f'<p class="buttons"><strong>{n.group(1)} buttons</strong></p>'
        parts = f'<p class="parts"><strong>Part #:</strong> {E(" · ".join(g["parts"][:3]))}</p>' if g["parts"] else ""
        img = f'<img class="keyphoto" src="{r}{g["photo"]}" alt="{E(name)} {E(title)}" width="360" height="360" loading="lazy" onerror="this.remove()">' if g["photo"] else ""
        price = ""
        if c in P["keyTypes"]:
            kt = P["keyTypes"][c]
            pr = {"spare": cprice[(title, fcc, chip, freq, buttons)][0], "lost": cprice[(title, fcc, chip, freq, buttons)][1]}
            rng = lambda v: money(v[0]) if v[0] == v[1] else f"{money(v[0])}–{money(v[1])}"
            q = lambda s: E(json.dumps({"vehicle": f"{name} ({span})", "key": kt["label"], "situation": s, "low": pr[s][0], "high": pr[s][1]}))
            price = (f'<div class="cardprice"><a href="#quote" data-quote="{q("spare")}"><span>Spare</span><b>{rng(pr["spare"])}</b></a>'
                     f'<a href="#quote" data-quote="{q("lost")}"><span>All keys lost</span><b>{rng(pr["lost"])}</b></a></div>')
        card_html += f"""        <div class="card reveal{' hasphoto' if img else ''}"{' hidden data-extra' if i >= SHOW else ''}>
          {img}
          <span class="years">{span}</span>
          <h2>{E(title)}</h2>
          {btns}
          {'<div class="specs">' + specs + '</div>' if specs else ''}
          {parts}
          {price}
        </div>
"""
    same_make = [m for m in makes[mk] if m != md][:24]
    related = "".join(f'<li><a href="{r}{model_url(mk, m)}">{E(mk)} {E(m)}</a></li>' for m in same_make)
    faqs = [
        (f"How much is a {name} key?", f"A spare {name} key usually runs {money(low)} and up{EST}, depending on the year and key type. Losing every key costs more, because the new key is made from scratch at the car. A dealer usually charges more and you may need a tow. Send the form for an exact price by text." if low else f"Send the form for an exact price by text."),
        (f"Can you make a {name} key if I lost all of them?", f"For most {name} years, yes. The key is cut and programmed at the car, so there is no tow. Have your ownership and ID ready, because we must see the car is yours."),
        (f"Which key does my {name} use?", f"It depends on the year. The list above shows each key with its years, FCC ID and chip. For your exact year, use the key check on the home page, then confirm with your VIN."),
        (f"I bought a {name} fob online. Can you program it?", "Often, yes, if the FCC ID, part number and frequency match your car. Cheap fobs sometimes refuse to program, so send us the details before you buy if you are unsure."),
        ("How long does it take?", "Most keys are done in one visit at the car, often under an hour. We tell you what to expect when we text the price."),
    ]
    desc = f"{name} key replacement in {BASE_CITY} and the GTA. See every {md} key by year with FCC ID and chip, get an instant estimate{', from ' + money(low) if low else ''}, and have it cut and programmed at your car."
    title = f"{name} Key Replacement & Fob Programming in {BASE_CITY} | Keyify"
    ld = [crumbs_ld([("Home", ""), ("Keys", "keys/"), (mk, f"keys/{slug(mk)}/"), (md, path)]), faq_ld(faqs)]
    if cats:
        ld.append({"@context": "https://schema.org", "@type": "Service", "name": f"{name} key replacement",
                   "serviceType": "Car key replacement", "provider": business_ld(), "areaServed": [{"@type": "City", "name": c} for c in CITIES],
                   "offers": {"@type": "AggregateOffer", "priceCurrency": "CAD",
                              "lowPrice": min(v[0][0] for k, v in cprice.items() if category(groups[k]["kt"]) in cats),
                              "highPrice": max(v[1][1] for k, v in cprice.items() if category(groups[k]["kt"]) in cats)}})
    hero = f"""      {crumbs_html(r, [("Keys", "keys/"), (mk, None), (md, None)])}
      <h1>{E(name)} key replacement in {BASE_CITY}</h1>
      <p class="hero-lede">Every key for the {year_text(y0, y1)} {E(md)}, cut and programmed at your car anywhere in the GTA.{f' Spare keys from <b>{money(low)}</b>{EST}.' if low else ''}</p>
      <div class="hero-ctas"><a class="btn btn-accent" href="#quote">Get my price</a><a class="btn btn-line light" href="{r}?make={quote(mk)}&amp;model={quote(md)}#check">Check my exact year</a></div>"""
    body = f"""    <section class="modelkeys" aria-labelledby="keys-title">
      <div class="sechead"><h2 id="keys-title">{E(md)} keys by year</h2><p>Tap a price to start your request. Confirm with your VIN before buying a key.</p></div>
      <div class="cards">
{card_html}      </div>
      {f'<button type="button" class="more" data-morecards>Show all {len(cards)} {E(md)} keys &#9662;</button>' if len(cards) > SHOW else ''}
    </section>
{price_table(cats, mk, f"What a {name} key costs") if cats else ''}
{leadform(r, f"Get your {md} key made", f"Tell us your year and where the car is. We text you a price.", name)}
{faq_html(faqs)}
    <section class="related" aria-labelledby="rel-title">
      <div class="sechead"><h2 id="rel-title">Other {E(mk)} keys</h2></div>
      <ul class="linkgrid">{related}</ul>
    </section>"""
    page(path, title, desc, body, ld, hero, ("?make=%s&model=%s#check" % (quote(mk), quote(md)), "Check my year"))


# ---------- city pages ----------
def build_city(city):
    path = f"areas/{slug(city)}/"
    r = "../../"
    pop = "".join(f'<li><a href="{r}{model_url(mk, md)}">{E(mk)} {E(md)}</a></li>' for mk, md in popular[:24])
    others = "".join(f'<li><a href="{r}areas/{slug(c)}/">{c}</a></li>' for c in CITIES if c != city)
    faqs = [
        (f"Do you come to me in {city}?", f"Yes. We are a mobile locksmith based in {BASE_CITY} and drive to the car anywhere in {city}. Tell us where the car is when you ask for a price."),
        (f"How much is a car key in {city}?", f"A spare usually starts around {money(P['keyTypes']['transponder']['spare'][0])} for a transponder key and {money(P['keyTypes']['smart']['spare'][0])} for a push-to-start smart key{EST}. Use the key check for your car, or send the form for an exact price by text."),
        ("Can you make a key if I lost all of them?", "For most cars, yes, at the car with no tow. Have your ownership and ID ready."),
        ("What if you can't do my car?", "We tell you up front and connect you with a trusted locksmith who can, so you are not left stuck."),
    ]
    cats = ["smart", "remotehead", "flip", "transponder", "remote"]
    hero = f"""      {crumbs_html(r, [("Areas", None), (city, None)])}
      <h1>Car key replacement in {city}</h1>
      <p class="hero-lede">Spare keys, lost keys and fob programming, made at your car. {E(CITY_NOTES.get(city, ''))}</p>
      <div class="hero-ctas"><a class="btn btn-accent" href="#quote">Get my price</a><a class="btn btn-line light" href="{r}#check">Check my key</a></div>"""
    body = f"""    <section class="services" aria-labelledby="svc-title">
      <div class="sechead"><h2 id="svc-title">What we do in {city}</h2><p>Car keys only. Everything is done at your car.</p></div>
      <div class="svc-grid">
        <div class="svc reveal"><h3>Spare keys</h3><p>A second key or fob, cut and programmed so you are never down to one.</p></div>
        <div class="svc reveal"><h3>All keys lost</h3><p>No key left? A new one made at the car, no tow to the dealer.</p></div>
        <div class="svc reveal"><h3>Fob programming</h3><p>Bought a fob online? We program it to your car.</p></div>
        <div class="svc reveal"><h3>Broken keys and fobs</h3><p>Cracked shell, worn buttons or a dead fob. Often a quick fix.</p></div>
        <div class="svc reveal"><h3>Car lockouts</h3><p>Keys locked inside? We get you back in without damage.</p></div>
        <div class="svc reveal"><h3>Key cutting</h3><p>Emergency blades and older keys cut to your lock.</p></div>
      </div>
    </section>
{price_table(cats, None, f"Car key prices in {city}")}
{leadform(r, f"Get a key made in {city}", "Tell us the car and where it is. We text you a price.")}
    <section class="related" aria-labelledby="pop-title">
      <div class="sechead"><h2 id="pop-title">Popular cars in {city}</h2><p>See every key for your model, with photos and prices.</p></div>
      <ul class="linkgrid">{pop}</ul>
    </section>
{faq_html(faqs)}
    <section class="related" aria-labelledby="oth-title">
      <div class="sechead"><h2 id="oth-title">Other areas</h2></div>
      <ul class="linkgrid">{others}</ul>
    </section>"""
    ld = [crumbs_ld([("Home", ""), ("Areas", "areas/" + slug(city) + "/"), (city, path)]), faq_ld(faqs), business_ld(city)]
    page(path, f"Car Key Replacement {city} | Mobile Car Locksmith | Keyify",
         f"Mobile car key replacement in {city}: spare keys, all keys lost and fob programming made at your car. Instant estimates, price by text.",
         body, ld, hero, ("#check", "Check my key"))


# ---------- guides ----------
def build_guides():
    kt = P["keyTypes"]
    # What a car key costs
    faqs = [
        ("How much does a car key cost in the GTA?", f"From about {money(kt['transponder']['spare'][0])} for a spare transponder key to {money(kt['smart']['lost'][1])} for a push-to-start key when every key is lost{EST}. Dealers usually charge more, plus a tow when no key works."),
        ("Why is a car key so expensive?", "Modern keys hold a chip the car checks every time you start. A new key has to be cut and then programmed to the car, which takes special tools."),
        ("Is a locksmith cheaper than the dealer?", "Usually, yes. Published guides put dealers at about 1.5 to 2 times a mobile locksmith for the same key, and the locksmith comes to the car."),
        ("Does insurance cover lost car keys?", "Standard policies usually don't. Check your roadside assistance, extended warranty or credit card benefits before paying."),
        ("Is it cheaper to buy a fob online?", "Sometimes. It only works if the FCC ID, part number and frequency match your car, and it still has to be cut and programmed. Use the key check to match it first."),
    ]
    rows_html = "".join(f'<tr><th scope="row">{E(v["label"])}</th><td>{money(v["spare"][0])} – {money(v["spare"][1])}</td><td>{money(v["lost"][0])} – {money(v["lost"][1])}</td><td class="dealer">{money(v["dealer"][0])} – {money(v["dealer"][1])}</td></tr>' for v in kt.values())
    body = f"""    <article class="guide">
      <p class="lead">What you pay depends on three things: the type of key, whether you still have one that works, and who makes it. Here are typical GTA ranges{EST.lower()}.</p>
      <div class="tablewrap"><table class="pricetable"><thead><tr><th>Key</th><th>Spare</th><th>All keys lost</th><th class="dealer">Dealer usually</th></tr></thead><tbody>{rows_html}</tbody></table></div>
      <h2>What changes the price</h2>
      <ul class="ticks">
        <li><b>Key type.</b> A push-to-start smart key costs the most. A plain metal key costs the least.</li>
        <li><b>Spare or all keys lost.</b> With a working key, a new one is copied. With none, it is made from scratch at the car, which takes longer.</li>
        <li><b>Who makes it.</b> Dealers often order the key and need the car brought in, or towed in if no key works.</li>
        <li><b>Your year.</b> Some very new models need dealer-only programming for the first year or two.</li>
      </ul>
      <h2>How to pay less</h2>
      <ul class="ticks">
        <li>Get a spare while you still have a key. It is the cheapest time.</li>
        <li>Try a new coin-cell battery before replacing a fob that stopped working.</li>
        <li>Check roadside assistance and warranty coverage.</li>
        <li>Get the price in writing first, including cutting, programming and any trip fee.</li>
      </ul>
      <div class="guide-cta"><b>Want the price for your car?</b><a class="btn btn-accent" href="../#check">Check my key</a></div>
    </article>
{leadform('../', 'Get an exact price', 'Tell us the car and where it is. We text you a price.')}
{faq_html(faqs)}"""
    page("car-key-cost/", "How Much Does a Car Key Cost? GTA Price Guide | Keyify",
         "Car key replacement prices in Mississauga and the GTA: spare keys, all keys lost and smart keys, locksmith vs dealer, and how to pay less.",
         body, [crumbs_ld([("Home", ""), ("Car key cost", "car-key-cost/")]), faq_ld(faqs)],
         f"""      {crumbs_html('../', [("Car key cost", None)])}
      <h1>How much does a car key cost?</h1>
      <p class="hero-lede">Real price ranges for the GTA, locksmith vs dealer, and what changes the price.</p>""", ("#check", "Check my key"))

    # Lost car keys
    faqs2 = [
        ("Can a locksmith make a car key without the original?", "Yes, for most cars. The key is cut from the lock or vehicle details and programmed to the car on the spot."),
        ("Do I need to tow my car to the dealer?", "No. A mobile locksmith makes the key where the car is parked, so leave it there."),
        ("What do I need to show?", "Proof the car is yours, such as your ownership, and photo ID."),
        ("How much does it cost when all keys are lost?", f"From about {money(kt['transponder']['lost'][0])} for a transponder key to {money(kt['smart']['lost'][1])} for a smart key{EST}. Send the form for an exact price."),
        ("Is there a way to get my lost keys back?", "In Canada, the War Amps key tag service returns found keys that carry their tag, free. Worth a check before you replace a key."),
    ]
    body2 = f"""    <article class="guide">
      <ol class="lost-steps big">
        <li><b>Leave the car where it is.</b>We make the new key at the car. There is no need to tow it to a dealer.</li>
        <li><b>Retrace and check.</b>Pockets, bags, the last store. If your keys had a War Amps tag, they may be mailed back.</li>
        <li><b>Find the VIN.</b>On the dashboard at the bottom of the windshield, on the driver door frame, or on your ownership.</li>
        <li><b>Have your ownership and ID ready.</b>We must see the car is yours before making a key.</li>
        <li><b>Send us where the car is.</b>We text you a price before anything is booked, then come to the car.</li>
      </ol>
      <h2>What it costs</h2>
      <p>Losing every key costs more than a spare because the key is made from scratch. Typical ranges{EST.lower()}: transponder {money(kt['transponder']['lost'][0])} – {money(kt['transponder']['lost'][1])}, remote head {money(kt['remotehead']['lost'][0])} – {money(kt['remotehead']['lost'][1])}, smart key {money(kt['smart']['lost'][0])} – {money(kt['smart']['lost'][1])}.</p>
      <h2>After you have a new key</h2>
      <ul class="ticks"><li>Get a spare made at the same visit. It costs far less than doing this again.</li><li>Old keys can be removed from the car's memory so a found key can't start it.</li></ul>
    </article>
{leadform('../', 'Lost your keys? Get a price', 'Tell us the car and where it is. We text you a price.')}
{faq_html(faqs2)}"""
    page("lost-car-keys/", "Lost Car Keys in Mississauga? What To Do Now | Keyify",
         "Lost all your car keys in Mississauga or the GTA? Don't tow it. What to do, what it costs and how a new key is made at your car.",
         body2, [crumbs_ld([("Home", ""), ("Lost car keys", "lost-car-keys/")]), faq_ld(faqs2)],
         f"""      {crumbs_html('../', [("Lost car keys", None)])}
      <h1>Lost your car keys? Don't tow it yet.</h1>
      <p class="hero-lede">What to do right now, what it costs, and how a new key is made at your car.</p>
      <div class="hero-ctas"><a class="btn btn-accent" href="#quote" data-quote='{E(json.dumps({"situation": "lost"}))}'>Get a price for a lost key</a></div>""")

    # Smart keys
    faqs3 = [
        ("Can a locksmith replace a push-to-start key?", "For most cars, yes, at the car. Some very new models need dealer programming for the first year or two. We tell you up front."),
        ("Why does a smart key cost more?", "It holds a chip, a remote and a proximity radio, and it has to be programmed to the car's computer."),
        ("My smart key stopped working. Do I need a new one?", "Often not. Try a new coin-cell battery first. Many push-to-start cars also start if you hold the dead key against the start button."),
        ("Can I buy a smart key online?", "Only if the FCC ID, part number and frequency match. It still has to be programmed and the blade cut. Use the key check first."),
    ]
    s = kt["smart"]
    body3 = f"""    <article class="guide">
      <p class="lead">A smart key (push-to-start, proximity or keyless go) stays in your pocket. The car finds it by radio, and a small emergency blade hides inside for when the battery dies.</p>
      <div class="statrow"><div><span>Spare smart key</span><b>{money(s['spare'][0])} – {money(s['spare'][1])}</b></div><div><span>All keys lost</span><b>{money(s['lost'][0])} – {money(s['lost'][1])}</b></div><div class="dealer"><span>Dealer usually</span><b>{money(s['dealer'][0])} – {money(s['dealer'][1])}</b></div></div>
      <p class="small">{'Estimates. ' if not P.get('confirmed') else ''}Exact price by text for your car.</p>
      <h2>How it is done</h2>
      <ul class="ticks"><li>We match the key to your car by FCC ID, chip and frequency.</li><li>The new key is programmed to the car with diagnostic tools, at the car.</li><li>The emergency blade is cut to your door lock.</li><li>Lost keys can be removed from the car's memory.</li></ul>
      <div class="guide-cta"><b>Find the smart key for your car</b><a class="btn btn-accent" href="../#check">Check my key</a></div>
    </article>
{leadform('../', 'Get a smart key made', 'Tell us the car and where it is. We text you a price.')}
{faq_html(faqs3)}"""
    page("smart-key-replacement/", "Smart Key Replacement in Mississauga & GTA | Keyify",
         "Push-to-start smart key replacement and programming at your car in Mississauga and the GTA. Prices, what it takes and what to try first.",
         body3, [crumbs_ld([("Home", ""), ("Smart key replacement", "smart-key-replacement/")]), faq_ld(faqs3)],
         f"""      {crumbs_html('../', [("Smart key replacement", None)])}
      <h1>Smart key replacement</h1>
      <p class="hero-lede">Push-to-start keys programmed at your car, usually for far less than the dealer.</p>""")


# ---------- for locksmiths ----------
def build_partners():
    body = """    <section class="pitch">
      <div class="pitch-grid">
        <div class="svc reveal"><h3>Jobs sent to you</h3><p>Drivers in your area who already know their car, key and situation. You get the details before you call.</p></div>
        <div class="svc reveal"><h3>Only the jobs you want</h3><p>Tell us which makes, key types and jobs you take. We only send those.</p></div>
        <div class="svc reveal"><h3>No sign-up cost</h3><p>Free to join. A referral fee only on jobs you accept and complete.</p></div>
        <div class="svc reveal"><h3>Real lead details</h3><p>Car, year, key, FCC ID, situation, location and when, in one message.</p></div>
      </div>
    </section>
    <section id="quote" class="quote" aria-labelledby="quote-title" data-hidebar data-leadwrap>
      <div class="quote-head">
        <h2 id="quote-title">Join the partner list</h2>
        <p class="quote-sub">Takes a minute. We reach out before sending your first job.</p>
      </div>
      <form data-lead="partner" novalidate>
        <div class="formgrid">
          <div class="field"><label for="p-name">Your name</label><input id="p-name" name="name" type="text" autocomplete="name" required></div>
          <div class="field"><label for="p-biz">Business name <span class="opt">(optional)</span></label><input id="p-biz" name="business" type="text" autocomplete="organization"></div>
          <div class="field"><label for="p-phone">Phone</label><input id="p-phone" name="phone" type="tel" autocomplete="tel" required></div>
          <div class="field"><label for="p-area">Area you cover</label><input id="p-area" name="area" type="text" placeholder="e.g. Brampton, Vaughan, North York" required></div>
        </div>
        <div class="field"><label for="p-tools">Programming tools</label><input id="p-tools" name="tools" type="text" placeholder="e.g. Autel IM608, Xhorse Key Tool Plus, Smart Pro"></div>
        <fieldset class="chips multi">
          <legend>Jobs you take</legend>
          <label><input type="checkbox" name="jobs" value="Spare keys"><span>Spare keys</span></label>
          <label><input type="checkbox" name="jobs" value="All keys lost"><span>All keys lost</span></label>
          <label><input type="checkbox" name="jobs" value="Smart keys"><span>Smart keys</span></label>
          <label><input type="checkbox" name="jobs" value="European cars"><span>European cars</span></label>
          <label><input type="checkbox" name="jobs" value="Lockouts"><span>Lockouts</span></label>
          <label><input type="checkbox" name="jobs" value="Ignition repair"><span>Ignition repair</span></label>
          <label><input type="checkbox" name="jobs" value="Module programming"><span>Module programming</span></label>
        </fieldset>
        <div class="field"><label for="p-notes">Anything else <span class="opt">(optional)</span></label><input id="p-notes" name="notes" type="text" placeholder="Hours, makes you don't take, etc."></div>
        <p class="formerror" hidden></p>
        <button type="submit" class="btn btn-accent btn-wide" data-label="Join the list">Join the list</button>
      </form>
      <div class="thanks" hidden aria-live="polite"></div>
    </section>"""
    page("for-locksmiths/", "For Locksmiths: Get Car Key Jobs in the GTA | Keyify",
         "Automotive locksmiths in the GTA: join the Keyify partner list and get car key jobs that match your tools and area.",
         body, [crumbs_ld([("Home", ""), ("For locksmiths", "for-locksmiths/")])],
         f"""      {crumbs_html('../', [("For locksmiths", None)])}
      <h1>More car key jobs, without the ads.</h1>
      <p class="hero-lede">Keyify gets car key requests across the GTA. The ones we don't take go to trusted local locksmiths. Join the list.</p>
      <div class="hero-ctas"><a class="btn btn-accent" href="#quote">Join the partner list</a></div>""", ("", "Keyify home"), "Join the list")


# ---------- all models ----------
def build_index():
    blocks = "".join(f'<section class="makeblock" id="{slug(mk)}"><h2>{E(mk)}</h2><ul class="linkgrid">' +
                     "".join(f'<li><a href="../{model_url(mk, md)}">{E(md)}</a></li>' for md in mds) + "</ul></section>"
                     for mk, mds in makes.items())
    jump = "".join(f'<a href="#{slug(mk)}">{E(mk)}</a>' for mk in makes)
    body = f'    <nav class="jump" aria-label="Makes">{jump}</nav>\n    {blocks}'
    page("keys/", "Car Keys by Make and Model | Keyify",
         f"Car key replacement for {len(models)} models across {len(makes)} makes. Pick your car to see every key with FCC ID, chip, photos and prices.",
         body, [crumbs_ld([("Home", ""), ("Keys", "keys/")])],
         f"""      {crumbs_html('../', [("Keys", None)])}
      <h1>Every car key we cover</h1>
      <p class="hero-lede">{len(models)} models across {len(makes)} makes. Pick yours to see each key by year, with photos and prices.</p>""")


# ---------- index.html shared blocks ----------
def patch_home():
    p = os.path.join(ROOT, "index.html")
    s = open(p, encoding="utf-8").read()
    for name, content in [("form", leadform("")), ("footer", footer("")), ("mobilebar", mobilebar("", "#check", "Check my key"))]:
        s = re.sub(r"<!-- @%s -->.*?<!-- /@%s -->" % (name, name), lambda m: f"<!-- @{name} -->\n{content}\n  <!-- /@{name} -->", s, flags=re.S)
    open(p, "w", encoding="utf-8").write(s)


def build_sitemap(paths):
    urls = "".join(f"<url><loc>{SITE_URL}{p}</loc><lastmod>{TODAY}</lastmod></url>\n" for p in paths)
    open(os.path.join(ROOT, "sitemap.xml"), "w").write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n')
    open(os.path.join(ROOT, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\nDisallow: /docs/\nDisallow: /scripts/\nDisallow: /tools/\nSitemap: {SITE_URL}sitemap.xml\n")


def main():
    paths = [""]
    for mk, md in models:
        build_model(mk, md)
        paths.append(model_url(mk, md))
    for c in CITIES:
        build_city(c)
        paths.append(f"areas/{slug(c)}/")
    build_guides()
    build_partners()
    build_index()
    paths += ["keys/", "car-key-cost/", "lost-car-keys/", "smart-key-replacement/", "for-locksmiths/"]
    patch_home()
    build_sitemap(paths)
    print(f"Built {len(models)} model pages, {len(CITIES)} city pages, 3 guides, partner page, keys index, sitemap ({len(paths)} URLs).")


if __name__ == "__main__":
    main()
