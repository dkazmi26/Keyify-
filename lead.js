// Job request form. Works on every page that has <form data-lead>.
// Settings (form address, phone, text number) come from site-config.js.
// While the form address is still the placeholder, nothing is sent: the confirmation
// screen offers a ready-made text, call or email instead, so a job is never lost.
(function () {
  const S = window.SITE || {};
  const smsNum = S.sms || S.phone;
  const money = n => "$" + Math.round(n).toLocaleString("en-CA");
  const SIT_TO_SERVICE = { spare: "Spare key", lost: "Lost all keys", broken: "Broken key or fob", checking: "Spare key" };
  const SIT_LABEL = { spare: "Spare key", lost: "Lost all keys", broken: "Broken key or fob not working", checking: "Spare key" };
  let quote = null;

  // Called by the estimate (home page) and by the price buttons on model pages.
  window.setQuote = function (q, quiet) {
    quote = q;
    document.querySelectorAll("form[data-lead]").forEach(f => fill(f));
    if (!quiet) {
      const f = document.querySelector("form[data-lead]");
      if (f) setTimeout(() => (f.querySelector("[name=name]") || f).focus({ preventScroll: true }), 500);
    }
  };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-quote]");
    if (!b) return;
    try { window.setQuote(JSON.parse(b.dataset.quote)); } catch (x) { /* bad data on the button */ }
  });

  function fill(form) {
    if (!quote) return;
    const set = (n, v) => { const el = form.querySelector(`[name="${n}"]`); if (el) el.value = v; };
    if (quote.vehicle) set("vehicle", quote.vehicle);
    set("key", quote.key || "");
    set("situation", SIT_LABEL[quote.situation] || "");
    set("estimate", quote.low ? `${money(quote.low)} - ${money(quote.high)}` : "");
    const svc = form.querySelector(`input[name=service][value="${SIT_TO_SERVICE[quote.situation]}"]`);
    if (svc) svc.checked = true;
    const sum = form.querySelector(".jobsum");
    if (sum) {
      sum.hidden = false;
      sum.innerHTML = `<span class="js-car">${esc(quote.vehicle || "Your car")}</span>` +
        [quote.key, SIT_LABEL[quote.situation]].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join("") +
        (quote.low ? `<span class="js-est">${money(quote.low)} – ${money(quote.high)}${quote.estimate === false ? "" : " est."}</span>` : "");
    }
    const vf = form.querySelector(".vehiclefield");
    if (vf && quote.vehicle) vf.hidden = true;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // Copy a car picked in the checker into the form, unless the person typed one.
  const make = document.getElementById("make"), model = document.getElementById("model"), year = document.getElementById("year");
  if (make && model && year) {
    [make, model, year].forEach(s => s.addEventListener("change", () => {
      document.querySelectorAll("form[data-lead] [name=vehicle]").forEach(v => {
        if (v.dataset.typed) return;
        v.value = year.value ? [year.value, make.value, model.value].join(" ") : "";
      });
    }));
  }

  document.querySelectorAll("form[data-lead]").forEach(setup);

  function setup(form) {
    const err = form.querySelector(".formerror");
    const wrap = form.closest("[data-leadwrap]") || form.parentNode;
    const done = wrap.querySelector(".thanks");
    let started = false;
    form.addEventListener("focusin", () => { if (!started) { started = true; window.track && window.track("form_started", { page: form.dataset.lead }); } });
    const v = form.querySelector("[name=vehicle]");
    if (v) v.addEventListener("input", () => { v.dataset.typed = "1"; });
    const editCar = form.querySelector(".jobsum");
    if (editCar) editCar.addEventListener("click", () => { const vf = form.querySelector(".vehiclefield"); if (vf) { vf.hidden = false; v.focus(); } });

    // "Use my location": puts the phone's coordinates and a map link in the form.
    const locBtn = form.querySelector(".uselocation");
    if (locBtn) {
      if (!navigator.geolocation) locBtn.hidden = true;
      locBtn.addEventListener("click", () => {
        locBtn.textContent = "Finding you…";
        navigator.geolocation.getCurrentPosition(p => {
          const lat = p.coords.latitude.toFixed(5), lon = p.coords.longitude.toFixed(5);
          form.querySelector("[name=area]").value = `My location (${lat}, ${lon})`;
          form.querySelector("[name=map]").value = `https://maps.google.com/?q=${lat},${lon}`;
          locBtn.textContent = "Location added ✓";
        }, () => { locBtn.textContent = "Couldn't get location, type it instead"; }, { timeout: 10000 });
      });
    }

    form.addEventListener("submit", async e => {
      e.preventDefault();
      const phone = (form.phone.value || "").replace(/\D/g, "");
      let msg = "";
      if (form.name && !form.name.value.trim()) msg = "Please add your name.";
      else if (form.vehicle && !form.vehicle.value.trim()) { msg = "Please add your vehicle."; const vf = form.querySelector(".vehiclefield"); if (vf) vf.hidden = false; }
      else if (form.area && !form.area.value.trim()) msg = "Please add where the car is (city or postal code).";
      else if (phone.length < 10) msg = "Please add a phone number we can text.";
      err.hidden = !msg; err.textContent = msg;
      if (msg) return;

      const data = new FormData(form);
      const subjectBits = [data.get("vehicle"), data.get("situation") || data.get("service")].filter(Boolean);
      const kind = form.dataset.lead;
      data.set("_subject", kind === "partner" ? `Partner sign-up: ${data.get("name")}` : kind === "dealer" ? `Dealer lot pricing: ${data.get("business") || data.get("name")}` : `New key job: ${subjectBits.join(", ")}`);
      const btn = form.querySelector("[type=submit]");
      let sent = false;
      if (S.formReady) {
        btn.disabled = true; btn.textContent = "Sending…";
        sent = await send(data);
        // Free form plans can refuse photos. Try once more without it.
        if (!sent && data.get("photo") && data.get("photo").size) { data.delete("photo"); sent = await send(data); }
        btn.disabled = false; btn.textContent = btn.dataset.label || "Send";
        if (!sent) { err.hidden = false; err.textContent = "That did not send. Try again, or use the text button below."; }
      }
      window.track && window.track(kind === "job" ? "form_sent" : kind + "_form_sent", { sent, page: kind });
      if (S.formReady && !sent) return;
      showDone(form, done, data, sent);
    });
  }

  async function send(data) {
    try {
      const r = await fetch(S.formEndpoint, { method: "POST", body: data, headers: { Accept: "application/json" } });
      return r.ok;
    } catch (x) { return false; }
  }

  function showDone(form, done, data, sent) {
    if (!done) return;
    const rows = [["Car", data.get("vehicle")], ["Key", data.get("key")], ["Situation", data.get("situation") || data.get("service")],
      ["Estimate", data.get("estimate")], ["Where", data.get("area")], ["When", data.get("when")], ["Name", data.get("name")], ["Phone", data.get("phone")]]
      .filter(r => r[1]);
    const text = `Hi, I need a car key. ${rows.filter(r => r[0] !== "Phone").map(r => `${r[0]}: ${r[1]}`).join(". ")}.`;
    const alt = [];
    if (smsNum) alt.push(`<a class="btn btn-accent" data-where="confirm" href="sms:${smsNum}?&body=${encodeURIComponent(text)}">${sent ? "Text us too" : "Send this as a text"}</a>`);
    if (S.whatsapp) alt.push(`<a class="btn btn-line" data-where="confirm" href="https://wa.me/${S.whatsapp}?text=${encodeURIComponent(text)}">WhatsApp</a>`);
    if (S.phone) alt.push(`<a class="btn btn-line" data-where="confirm" href="tel:${S.phone}">Call now</a>`);
    if (!sent && S.email) alt.push(`<a class="btn btn-line" href="mailto:${S.email}?subject=${encodeURIComponent("Car key job")}&body=${encodeURIComponent(text)}">Email it</a>`);
    const partner = form.dataset.lead !== "job";
    const dealer = form.dataset.lead === "dealer";
    done.innerHTML =
      `<span class="done-tick" aria-hidden="true">✓</span>` +
      `<h3>${sent ? (dealer ? "Thanks. Your price list is on the way." : partner ? "Thanks, you're on the list." : "Got it. We're on it.") : (partner ? "Almost there." : "Your job is ready to send.")}</h3>` +
      (sent ? `<p>${dealer ? "We text you lot pricing shortly." : partner ? "We'll be in touch when a job comes up in your area." : "We text you a price shortly. Nothing is booked until you say yes."}</p>`
            : `<p>${alt.length ? "Tap below to send it to us now." : "This form is in preview mode and isn't connected yet."}</p>`) +
      (partner ? "" : `<dl class="jobsummary">${rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl>`) +
      (partner ? "" : `<ol class="next"><li>We look at your car and key.</li><li>You get a price by text.</li><li>Say yes and we come to the car.</li></ol>`) +
      (alt.length ? `<div class="done-alt">${alt.join("")}</div>` : "");
    form.hidden = true;
    done.hidden = false;
    done.scrollIntoView({ behavior: "smooth", block: "start" });
  }
})();
