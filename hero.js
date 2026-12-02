// Hero: the exploded key.
// The still (images/hero/key-exploded.jpg) is cut into one layer per part (images/hero/<part>.webp).
// On load the parts start pressed together and float apart; scrolling spreads them a little more.
// Tapping a dot shows what that part does.
//
// To use a video instead (closed key, turns sideways, comes apart, ends on this same still):
// put the file in images/hero/ and set HERO_VIDEO to its path, e.g. "images/hero/key-explode.mp4".
// The video plays once, then the page rests on the still with its labels.
// It must be 16:9 and its last frame must match key-exploded.jpg.
const HERO_VIDEO = "";

(function () {
  const stage = document.getElementById("stage");
  if (!stage) return;
  const layersBox = document.getElementById("layers");
  const spotsBox = document.getElementById("spots");
  const infoName = document.getElementById("partinfo-name");
  const infoText = document.getElementById("partinfo-text");

  // Positions are % of the full 1672 x 941 image. cy is the part's vertical centre.
  const PARTS = [
    { id: "front-shell", left: 31.34, top: 0.744, width: 34.211, height: 20.191,
      name: "Front shell", dot: [47.5, 7], side: "right",
      text: "The outside of the key. Cracked or worn? A new shell costs far less than a new key: the board and chip move into it." },
    { id: "button-pad", left: 34.031, top: 22.317, width: 29.665, height: 13.709,
      name: "Button pad", dot: [58.3, 27], side: "right",
      text: "The rubber buttons. Torn or worn buttons are a common, cheap fix and need no programming." },
    { id: "circuit-board", left: 33.911, top: 37.194, width: 29.665, height: 13.603,
      name: "Circuit board and chip", dot: [47.2, 41.5], side: "right",
      text: "The remote and the transponder chip. This is the part that gets programmed to your car, and why the FCC ID and chip type matter." },
    { id: "battery", left: 42.943, top: 51.01, width: 12.022, height: 11.796,
      name: "Battery", dot: [49, 57], side: "right",
      text: "A coin cell, often a CR2032. A weak battery shows up as short range or a \"key not detected\" message. Usually a 2-minute fix." },
    { id: "blade", left: 34.031, top: 56.323, width: 29.366, height: 13.815,
      name: "Emergency blade", dot: [41, 65.6], side: "left",
      text: "The metal key hidden inside. It opens the door when the fob is dead, and gets cut to match your car's lock." },
    { id: "rear-shell", left: 31.34, top: 70.138, width: 33.971, height: 19.022,
      name: "Rear shell", dot: [42, 79], side: "left",
      text: "The back half of the case. It holds the battery and the emergency blade." },
    { id: "badge", left: 44.139, top: 89.692, width: 9.151, height: 9.564,
      name: "Badge", dot: [48.8, 94.5], side: "left",
      text: "The maker's logo. A replacement shell usually comes with a new one." }
  ];

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let spread = 0;        // 0 = parts pressed together, 1 = as in the still
  let scrollExtra = 0;   // extra spread from scrolling
  const els = [];

  layersBox.innerHTML = PARTS.map((p, i) =>
    `<div class="layer" data-part="${p.id}" style="left:${p.left}%;top:${p.top}%;width:${p.width}%;height:${p.height}%">` +
    `<img src="images/hero/${p.id}.webp?v=40" alt="" style="animation-delay:${-i * 0.7}s"></div>`).join("");
  spotsBox.innerHTML = PARTS.map(p =>
    `<button type="button" class="spot spot-${p.side}" data-part="${p.id}" style="left:${p.dot[0]}%;top:${p.dot[1]}%">` +
    `<span class="spot-dot"></span><span class="spot-label">${p.name}</span></button>`).join("");
  layersBox.querySelectorAll(".layer").forEach(el => els.push(el));

  // Each part moves toward (or away from) the middle of the key, by its distance from the middle.
  function place() {
    const s = spread + scrollExtra;
    PARTS.forEach((p, i) => {
      const cy = p.top + p.height / 2;
      const dy = (cy - 50) * (s - 1) * 0.9;                // % of the image height
      els[i].style.transform = `translateY(${(dy / p.height * 100).toFixed(2)}%)`;
    });
  }

  function select(id, quiet) {
    const p = PARTS.find(x => x.id === id);
    if (!p) return;
    infoName.textContent = p.name;
    infoText.textContent = p.text;
    stage.dataset.active = id;
    els.forEach(el => el.classList.toggle("dim", !quiet && el.dataset.part !== id));
    spotsBox.querySelectorAll(".spot").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.part === id)));
  }

  spotsBox.addEventListener("click", e => {
    const b = e.target.closest(".spot");
    if (!b) return;
    if (stage.dataset.active === b.dataset.part) {
      // Second tap on the same part clears the highlight.
      delete stage.dataset.active;
      els.forEach(el => el.classList.remove("dim"));
      b.setAttribute("aria-pressed", "false");
      return;
    }
    select(b.dataset.part);
  });

  function onScroll() {
    const r = stage.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    // 0 while the stage is fully in view, up to 0.25 as it scrolls away.
    const gone = Math.min(1, Math.max(0, -r.top / (r.height || 1)));
    scrollExtra = gone * 0.25;
    if (r.bottom > 0 && r.top < vh) place();
  }

  function explode() {
    stage.classList.add("ready");
    if (reduced) { spread = 1; place(); stage.classList.add("settled"); return; }
    spread = 0.35; place();
    // Next frame: let the transition carry each part out to its place.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      stage.classList.add("moving");
      spread = 1; place();
      setTimeout(() => stage.classList.add("settled"), 1400);
    }));
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  function whenLayersLoaded(cb) {
    const imgs = [...layersBox.querySelectorAll("img")];
    let left = imgs.length;
    const done = () => { if (--left === 0) cb(); };
    imgs.forEach(img => {
      if (img.complete && img.naturalWidth) done();
      else { img.addEventListener("load", done); img.addEventListener("error", () => { stage.classList.add("nolayers"); }); }
    });
  }

  function playVideo() {
    const v = document.createElement("video");
    v.className = "stage-video";
    v.src = HERO_VIDEO;
    v.muted = true; v.playsInline = true; v.autoplay = true; v.preload = "auto";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    v.poster = "images/hero/key-exploded.jpg";
    stage.querySelector(".stage-frame").appendChild(v);
    stage.classList.add("playing");
    const finish = () => {
      stage.classList.remove("playing");
      stage.classList.add("ready", "settled");
      spread = 1; place();
      v.remove();
      window.addEventListener("scroll", onScroll, { passive: true });
    };
    v.addEventListener("ended", finish);
    v.addEventListener("error", finish);
    const p = v.play();
    if (p && p.catch) p.catch(finish);
  }

  select("circuit-board", true);
  if (HERO_VIDEO && !reduced) playVideo();
  else whenLayersLoaded(explode);
})();
