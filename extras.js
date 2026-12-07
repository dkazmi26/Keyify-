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
