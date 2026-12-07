// Bits every page uses: call and text buttons from site-config.js, the phone action bar,
// the reviews block (only when real reviews are added), and cards sliding in.
(function () {
  const S = window.SITE || {};
  const smsNum = S.sms || S.phone;
  // <a data-call> and <a data-text> stay hidden until a number is set.
  document.querySelectorAll("[data-call]").forEach(a => { if (S.phone) { a.href = "tel:" + S.phone; a.hidden = false; } });
  document.querySelectorAll("[data-text]").forEach(a => { if (smsNum) { a.href = "sms:" + smsNum; a.hidden = false; } });
  document.querySelectorAll("[data-phone-text]").forEach(el => { if (S.phone) { el.textContent = S.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3"); el.hidden = false; } });

  // Phone action bar: hidden while the key check or a job form is on screen.
  const bar = document.getElementById("mobilebar");
  if (bar) {
    bar.classList.toggle("two", !!(S.phone || smsNum));
    const watch = document.querySelectorAll("[data-hidebar]");
    if ("IntersectionObserver" in window && watch.length) {
      const seen = new Set();
      const io = new IntersectionObserver(entries => {
        entries.forEach(en => en.isIntersecting ? seen.add(en.target) : seen.delete(en.target));
        bar.classList.toggle("show", seen.size === 0);
      });
      watch.forEach(el => io.observe(el));
      window.hideBarFor = el => io.observe(el);
    } else bar.classList.add("show");
  }

  // Reviews: drawn from site-config.js. Hidden while there are none.
  const rv = document.querySelector("[data-reviews]");
  if (rv && S.reviews && S.reviews.length) {
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const g = S.googleRating;
    rv.querySelector(".rv-rating").innerHTML = g ? `<a href="${esc(g.url || "#")}"><b>${g.rating}</b> ★ on Google · ${g.count} reviews</a>` : "";
    rv.querySelector(".rv-list").innerHTML = S.reviews.map(r =>
      `<figure class="rv"><div class="rv-stars" aria-label="${r.stars || 5} stars">${"★".repeat(r.stars || 5)}</div><blockquote>${esc(r.text)}</blockquote><figcaption>${esc(r.name)}</figcaption></figure>`).join("");
    rv.hidden = false;
  }

  // "Show all keys" on the model pages.
  document.querySelectorAll("[data-morecards]").forEach(b => b.addEventListener("click", () => {
    b.parentNode.querySelectorAll(".card[data-extra]").forEach(c => { c.hidden = false; c.classList.add("in"); });
    b.remove();
  }));

  // Result cards and page cards slide in once (skipped with reduce motion).
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    const hook = root => root.querySelectorAll(".reveal:not(.in)").forEach(el => io.observe(el));
    document.documentElement.classList.add("motion");
    hook(document);
    const res = document.getElementById("results");
    if (res) new MutationObserver(() => {
      res.querySelectorAll(".card:not(.reveal)").forEach((c, i) => { c.classList.add("reveal"); c.style.transitionDelay = Math.min(i, 6) * 60 + "ms"; });
      hook(res);
    }).observe(res, { childList: true });
  }
})();
