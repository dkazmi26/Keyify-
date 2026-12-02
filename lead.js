// Lead form ("Get this key made").
// FORM_ENDPOINT is where the form is sent. While it is blank the form only shows
// the thank-you message (preview mode) and nothing is sent anywhere.
// Once hosting is picked, put the form service address here (for example a Formspree URL).
const FORM_ENDPOINT = "";

(function () {
  const form = document.getElementById("leadform");
  const thanks = document.getElementById("lead-thanks");
  const err = document.getElementById("lead-error");
  const vehicle = document.getElementById("lead-vehicle");
  const sub = document.getElementById("quote-sub");
  const make = document.getElementById("make");
  const model = document.getElementById("model");
  const year = document.getElementById("year");
  let typedByHand = false;

  vehicle.addEventListener("input", () => { typedByHand = true; });

  // When a car is picked in the checker, copy it into the form.
  function syncVehicle() {
    if (typedByHand) return;
    const parts = [year.value, make.value, model.value].filter(Boolean);
    vehicle.value = year.value ? parts.join(" ") : "";
    sub.textContent = year.value
      ? `Need a key for your ${parts.join(" ")}? Tell us where the car is and we text you a price.`
      : "Tell us what you need. We text you back with a price, usually within the hour.";
  }
  [make, model, year].forEach(s => s.addEventListener("change", syncVehicle));
  document.getElementById("reset").addEventListener("click", () => { typedByHand = false; syncVehicle(); });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const phone = form.phone.value.replace(/\D/g, "");
    let msg = "";
    if (!form.vehicle.value.trim()) msg = "Please add your vehicle.";
    else if (!form.area.value.trim()) msg = "Please add your city or postal code.";
    else if (phone.length < 10) msg = "Please add a phone number we can text.";
    err.hidden = !msg;
    err.textContent = msg;
    if (msg) return;

    if (FORM_ENDPOINT) {
      try {
        const res = await fetch(FORM_ENDPOINT, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error(res.status);
      } catch (x) {
        err.hidden = false;
        err.textContent = "That did not send. Please try again in a minute.";
        return;
      }
    }
    form.hidden = true;
    thanks.hidden = false;
  });
})();

// A short "get it made" link right under the result count, so nobody has to scroll
// past every key card to find the form.
(function () {
  const results = document.getElementById("results");
  new MutationObserver(() => {
    const count = results.querySelector(".count");
    if (!count || results.querySelector(".quicklead")) return;
    const a = document.createElement("a");
    a.className = "quicklead";
    a.href = "#quote";
    a.innerHTML = "<strong>Need one of these made?</strong> We come to you. Get a price &darr;";
    count.after(a);
  }).observe(results, { childList: true });
})();
