// One place for tracking. Call track("event_name", { any: "details" }).
// It sends to Plausible or Google Analytics when either tag is on the page, and does nothing otherwise.
// To turn on Plausible, add to <head>:  <script defer data-domain="YOURDOMAIN" src="https://plausible.io/js/script.js"></script>
// To turn on Google Analytics 4, add the gtag snippet with your G-XXXX id to <head>.
// Events used: checker_used, situation_picked, estimate_shown, form_started, form_sent, call_tapped, text_tapped, photo_tapped, partner_form_sent, dealer_form_sent, start_picked, zip_checked.
(function () {
  const once = new Set();
  window.track = function (name, props, onlyOnce) {
    if (onlyOnce) { if (once.has(name)) return; once.add(name); }
    try {
      if (window.plausible) window.plausible(name, { props: props || {} });
      if (window.gtag) window.gtag("event", name, props || {});
    } catch (e) { /* tracking must never break the page */ }
    if (location.hostname === "localhost") console.debug("[track]", name, props || {});
  };
  // Call and text taps anywhere on the page.
  document.addEventListener("click", e => {
    const a = e.target.closest("a[href^='tel:'], a[href^='sms:'], a[href*='wa.me']");
    if (!a || a.hasAttribute("data-photo")) return;
    window.track(a.href.startsWith("tel:") ? "call_tapped" : "text_tapped", { where: a.dataset.where || "" });
  });
})();
