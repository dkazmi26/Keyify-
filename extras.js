// Page extras: popular car shortcuts, the "Find my key" button, the
// "Browse by make" tiles and the phone action bar. All of them drive the
// same Make / Model / Year boxes that script.js listens to.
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

  // Browse by make: the 12 makes with the most key listings, then a button for the rest.
  const grid = document.getElementById("makegrid");
  if (grid && typeof KEYS !== "undefined") {
    const counts = {};
    KEYS.forEach(k => { counts[k.make] = (counts[k.make] || 0) + 1; });
    const makes = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    const tile = m => `<button type="button" class="maketile" data-make="${m.replace(/"/g, "&quot;")}"><b>${m}</b><span>${counts[m].toLocaleString()} keys</span></button>`;
    grid.innerHTML = makes.slice(0, 12).map(tile).join("") +
      (makes.length > 12 ? `<button type="button" class="maketile more-makes"><b>All ${makes.length} makes</b><span>Show the rest</span></button>` : "");
    grid.addEventListener("click", e => {
      const more = e.target.closest(".more-makes");
      if (more) { more.remove(); grid.insertAdjacentHTML("beforeend", makes.slice(12).map(tile).join("")); return; }
      const t = e.target.closest("[data-make]");
      if (!t) return;
      set(make, t.dataset.make);
      check.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => model.focus({ preventScroll: true }), 400);
    });
  }

  // Phone action bar: hidden while the key check or the price form is on screen.
  const bar = document.getElementById("mobilebar");
  if (bar && "IntersectionObserver" in window) {
    const seen = new Set();
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => en.isIntersecting ? seen.add(en.target) : seen.delete(en.target));
      bar.classList.toggle("show", seen.size === 0);
    });
    [check, document.getElementById("quote")].forEach(el => el && io.observe(el));
  }
})();
