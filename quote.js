// Instant estimate on the home page.
// After a car is checked, this adds a "What happened?" box above the key cards:
// pick a situation (and a key, if the car has more than one kind), and it shows
// a price range, the dealer's usual price, the savings and an on-site badge.
// "Get my exact price" fills the job form below with all of it.
// Prices and the badge rules come from data/pricing.json.
(function () {
  const results = document.getElementById("results");
  const make = document.getElementById("make");
  const model = document.getElementById("model");
  const year = document.getElementById("year");
  if (!results) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let P = null;
  let KP = {};
  fetch("data/pricing.json?v=49").then(r => r.json()).then(j => { P = j; render(); }).catch(() => {});
  // Each key's own [spare, all keys lost] price, by "<group>|<FCC ID or part>" (data/key-prices.json).
  fetch("data/key-prices.json?v=49").then(r => r.json()).then(j => { KP = j.prices || {}; if (P) render(); }).catch(() => {});

  // keyType text from the data -> one of the price groups in pricing.json.
  function category(keyType) {
    const t = String(keyType || "").toLowerCase();
    if (/smart|card key|wallet/.test(t)) return "smart";
    if (/remote head/.test(t)) return "remotehead";
    if (/flip/.test(t)) return "flip";
    if (/transponder/.test(t)) return "transponder";
    if (/keyless entry|remote/.test(t)) return "remote";
    if (/emergency/.test(t)) return "blade";
    if (/metal/.test(t)) return "metal";
    return "";
  }
  function badge(mk, cat) {
    for (const r of (P.onsite && P.onsite.rules) || []) {
      if (r.makes.includes(mk) && r.types.includes(cat)) return r.result;
    }
    return "confirm";
  }
  const BADGE = {
    onsite: ["onsite", "Usually done on-site, same day"],
    partner: ["partner", "May need a partner locksmith or the dealer"],
    confirm: ["confirm", "We'll confirm when we text you"]
  };
  const money = n => "$" + Math.round(n).toLocaleString("en-CA");
  window.KEYIFY = { category, money };

  // The hero's "What happened?" tiles (extras.js) set the starting situation.
  const state = { situation: window.KEYIFY_START || "", cat: "" };
  document.addEventListener("keyify:start", e => { state.situation = e.detail; render(); });

  function cats() {
    const order = ["smart", "remotehead", "flip", "transponder", "remote", "blade", "metal"];
    const found = new Set();
    results.querySelectorAll(".card[data-keytype]").forEach(c => { const k = category(c.dataset.keytype); if (k) found.add(k); });
    // The emergency blade comes with a smart key, so it is only offered on its own when nothing else is.
    if (found.size > 1) found.delete("blade");
    return order.filter(k => found.has(k));
  }

  function countUp(el, lo, hi) {
    const fmt = (a, b) => (hi === lo ? money(a) : `${money(a)} – ${money(b)}`);
    if (reduced) { el.textContent = fmt(lo, hi); return; }
    const t0 = performance.now(), d = 600;
    (function step(t) {
      const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(lo * e, hi * e);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  const isEuro = mk => !!(P.european && P.european.makes.includes(mk));
  // Price groups for this make: European makes use their own ranges where pricing.json has them.
  function typePrices(cat) {
    const base = P.keyTypes[cat];
    const eu = isEuro(make.value) && P.european.keyTypes && P.european.keyTypes[cat];
    return eu ? Object.assign({}, base, eu) : base;
  }
  // The car's own keys of this type that have a price -> [low, high] for spare or lost.
  function ownRange(cat, sit) {
    const i = sit === "lost" ? 1 : 0, found = [];
    results.querySelectorAll(".card[data-keytype]").forEach(c => {
      if (category(c.dataset.keytype) !== cat) return;
      const id = String(c.dataset.keyid || "").trim().toUpperCase();
      const p = (id && KP[cat + "|" + id]) || KP[cat + "|" + `${make.value} ${c.dataset.chip || "no chip"} (no FCC)`.toUpperCase()]
        || KP[cat + "|" + `${make.value} ${c.dataset.chip || "no chip"} (no FCC)`];
      if (p) found.push(p[i]);
    });
    return found.length ? [Math.min(...found), Math.max(...found)] : null;
  }
  function priceRange(cat, sit) {
    if (sit === "spare" || sit === "lost") { const own = ownRange(cat, sit); if (own) return own; }
    const kt = typePrices(cat);
    return kt[sit] || kt.spare;
  }

  function vehicleText() { return [year.value, make.value, model.value].filter(Boolean).join(" "); }

  function render() {
    const count = results.querySelector(".count");
    if (!P || !count || !year.value) return;
    const list = cats();
    if (!list.length) return;
    if (!list.includes(state.cat)) state.cat = list[0];
    let box = results.querySelector(".quotebox");
    if (!box) {
      box = document.createElement("section");
      box.className = "quotebox";
      box.setAttribute("data-hidebar", "");
      box.setAttribute("aria-label", "Instant estimate");
      count.after(box);
      if (window.hideBarFor) window.hideBarFor(box);
      results.querySelectorAll(".card[data-keytype]").forEach(c => {
        const k = category(c.dataset.keytype);
        if (!k) return;
        const b = document.createElement("button");
        b.type = "button"; b.className = "pricethis"; b.dataset.cat = list.includes(k) ? k : list[0];
        b.textContent = "Price this key";
        c.appendChild(b);
      });
    }
    const real = list.filter(k => k !== "remote" && k !== "blade");
    const from = Math.min(...(real.length ? real : list).map(k => priceRange(k, "spare")[0]));
    const sit = Object.entries(P.situations).map(([k, v]) =>
      `<button type="button" class="sit${state.situation === k ? " on" : ""}" data-sit="${k}" aria-pressed="${state.situation === k}">${v.label}</button>`).join("");
    const keyChips = list.length > 1
      ? `<div class="qb-row"><span class="qb-n">2</span><span class="qb-q">Which key?</span></div><div class="qb-chips">` +
        list.map(k => `<button type="button" class="kc${state.cat === k ? " on" : ""}" data-cat="${k}" aria-pressed="${state.cat === k}">${P.keyTypes[k].label}</button>`).join("") + "</div>"
      : "";
    box.innerHTML =
      `<div class="qb-head"><h3>Get an instant estimate</h3><p>Keys for this car from <b>${money(from)}</b>${P.confirmed ? "" : " (estimate)"}. Pick what happened.</p></div>` +
      `<div class="qb-row"><span class="qb-n">1</span><span class="qb-q">What happened?</span></div><div class="qb-chips">${sit}</div>` +
      keyChips + `<div class="qb-est" id="qbest"></div>`;
    if (state.situation) showEstimate(box.querySelector("#qbest"));
  }

  function showEstimate(el) {
    const kt = typePrices(state.cat);
    const sitKey = state.situation === "checking" ? "spare" : state.situation;
    const [lo, hi] = priceRange(state.cat, sitKey);
    let [dlo, dhi] = kt.dealer;
    const extra = state.situation === "lost" && P.dealerExtra && P.dealerExtra.lost;
    if (extra) { dlo += extra[0]; dhi += extra[1]; }
    const save = Math.round(((dlo + dhi) / 2 - (lo + hi) / 2) / 10) * 10;
    const [bcls, btxt] = BADGE[badge(make.value, state.cat)];
    const sitNote = P.situations[state.situation].note;
    const cta = state.situation === "checking" ? "Get a spare made" : "Get my exact price";
    el.innerHTML =
      `<div class="est-top"><div><span class="est-label">${kt.label} · ${P.situations[state.situation].label.replace(/^I /, "")}</span>` +
      `<span class="est-range" id="estrange"></span>${P.confirmed ? "" : '<span class="est-tag">Estimate</span>'}</div>` +
      `<span class="badge ${bcls}">${btxt}</span></div>` +
      `<div class="est-vs"><span>Dealer usually <b>${money(dlo)} – ${money(dhi)}</b>${extra ? " incl. tow" : ""}</span>` +
      (save > 0 ? `<span class="save">About ${money(save)} less than the dealer</span>` : "") + `</div>` +
      `<p class="est-note">${sitNote} The exact price depends on your year and key. Confirm with your VIN.</p>` +
      `<a class="btn btn-accent est-go" href="#quote">${cta} &rarr;</a>`;
    countUp(el.querySelector("#estrange"), lo, hi);
    const q = { vehicle: vehicleText(), key: kt.label, situation: state.situation, low: lo, high: hi };
    el.querySelector(".est-go").addEventListener("click", () => window.setQuote && window.setQuote(q));
    if (window.setQuote) window.setQuote(q, true);
    window.track && window.track("estimate_shown", { situation: state.situation, key: state.cat, make: make.value });
  }

  results.addEventListener("click", e => {
    const s = e.target.closest("[data-sit]"), k = e.target.closest(".kc"), p = e.target.closest(".pricethis");
    if (s) { state.situation = s.dataset.sit; window.track && window.track("situation_picked", { situation: state.situation }); render(); }
    else if (k) { state.cat = k.dataset.cat; render(); }
    else if (p) {
      state.cat = p.dataset.cat; if (!state.situation) state.situation = "spare"; render();
      results.querySelector(".quotebox").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }
  });

  new MutationObserver(() => { if (results.querySelector(".count") && !results.querySelector(".quotebox")) render(); })
    .observe(results, { childList: true });
  year.addEventListener("change", () => { if (year.value) window.track && window.track("checker_used", { make: make.value, model: model.value, year: year.value }); });
})();
