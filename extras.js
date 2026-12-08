// Page extras: popular car shortcuts, the "Find my key" button, buttons that
// pre-pick a service on the price form, and car details passed in the address. The car
// shortcuts drive the same Make / Model / Year boxes that script.js listens to.
(function () {
  const make = document.getElementById("make");
  const model = document.getElementById("model");
  const year = document.getElementById("year");
  const results = document.getElementById("results");
  const check = document.getElementById("check");

  function set(sel, value) { sel.value = String(value); sel.dispatchEvent(new Event("change")); }
  function toResults() { setTimeout(() => results.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }
  function openNext() {
    const next = [make, model, year].find(s => !s.value && !s.disabled);
    if (!next) return false;
    next.focus({ preventScroll: true });
    try { next.showPicker && next.showPicker(); } catch (e) { /* some browsers only allow it on a tap */ }
    return true;
  }

  // "2018 Civic" style shortcuts.
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-pick]");
    if (!b) return;
    const [mk, md, yr] = b.dataset.pick.split("|");
    set(make, mk); set(model, md); set(year, yr);
    toResults();
  });

  // After a year is picked, bring the results into view.
  year.addEventListener("change", () => { if (year.value) toResults(); });

  // Opens the next empty box, or jumps to the results when all three are filled.
  document.getElementById("findkey").addEventListener("click", () => {
    if (!openNext() && year.value) toResults();
  });

  // Buttons that jump to the price form with a service already picked.
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-service]");
    if (!b) return;
    const r = document.querySelector(`form[data-lead] input[name="service"][value="${b.dataset.service}"]`);
    if (r) r.checked = true;
  });

  // Step 1 of the hero quote: "What happened?" tiles. The pick carries into the estimate
  // (quote.js) and the job form, then step 2 (the car) opens.
  const SERVICE = { spare: "Spare key", lost: "Lost all keys", broken: "Broken key or fob", checking: "Spare key" };
  function start(sit, focusCar) {
    window.KEYIFY_START = sit;
    document.querySelectorAll("[data-start]").forEach(b => { const on = b.dataset.start === sit; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    const r = document.querySelector(`form[data-lead] input[name="service"][value="${SERVICE[sit]}"]`);
    if (r) r.checked = true;
    document.dispatchEvent(new CustomEvent("keyify:start", { detail: sit }));
    window.track && window.track("start_picked", { situation: sit });
    if (focusCar && !year.value) openNext();
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-start]");
    if (b) { start(b.dataset.start, true); return; }
    const l = e.target.closest("[data-start-link]");
    if (l) start(l.dataset.startLink, false);
  });

  // "Do you come to me?" Postal code (first 3 characters) or city name -> yes / ask us.
  const AREAS = [
    [/^L4[T-Z]|^L5[A-W]/, "Mississauga"], [/^L6[P-Z]|^L7A/, "Brampton"], [/^L6[H-M]/, "Oakville"], [/^L9[TE]/, "Milton"],
    [/^L7[L-T]/, "Burlington"], [/^L4[HJKL]|^L6A/, "Vaughan"], [/^M8[V-Z]|^M9[A-CP-W]/, "Etobicoke"], [/^M/, "Toronto"],
    [/^L7[CEK]/, "Caledon"], [/^L7[GJ]/, "Halton Hills"]];
  const CITIES = ["Mississauga", "Brampton", "Oakville", "Milton", "Burlington", "Vaughan", "Etobicoke", "Toronto", "Caledon", "Halton Hills", "North York", "Scarborough", "Woodbridge", "Georgetown", "Bolton"];
  const zf = document.querySelector("[data-zipcheck]");
  if (zf) zf.addEventListener("submit", e => {
    e.preventDefault();
    const raw = zf.querySelector("input").value.trim(), out = zf.querySelector(".answer");
    if (!raw) return;
    const pc = raw.toUpperCase().replace(/\s+/g, "");
    let city = null;
    if (/^[A-Z]\d[A-Z]/.test(pc)) { const hit = AREAS.find(([re]) => re.test(pc.slice(0, 3))); city = hit ? hit[1] : null; }
    else city = CITIES.find(c => c.toLowerCase() === raw.toLowerCase()) || null;
    out.hidden = false;
    out.className = "answer " + (city ? "yes" : "maybe");
    out.innerHTML = city ? `Yes, we come to ${city}. <a href="#check">Get your price</a>`
      : `That may be outside our usual area. <a href="#quote">Ask anyway</a> and if we can't come, we find you someone who can.`;
    document.querySelectorAll("form[data-lead] [name=area]").forEach(a => { if (!a.value) a.value = raw; });
    window.track && window.track("zip_checked", { area: city || "outside", input: pc.slice(0, 3) });
  });

  // Links from the model pages open here with the car filled in: ?make=Honda&model=Civic&year=2018
  const q = new URLSearchParams(location.search);
  if (q.get("make") && [...make.options].some(o => o.value === q.get("make"))) {
    set(make, q.get("make"));
    if (q.get("model") && [...model.options].some(o => o.value === q.get("model"))) {
      set(model, q.get("model"));
      if (q.get("year") && [...year.options].some(o => o.value === q.get("year"))) { set(year, q.get("year")); toResults(); }
      else setTimeout(() => { check.scrollIntoView({ block: "center" }); year.focus({ preventScroll: true }); }, 200);
    }
  }
})();
