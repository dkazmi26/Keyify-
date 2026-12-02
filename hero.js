// Hero video: the key comes apart when the page opens, holds, then closes up showing its back.
// The hold is part of the video file. A Replay button appears after it finishes. With "reduce motion" on, it shows the
// taken-apart still instead of playing.
(function () {
  const video = document.getElementById("keyvideo");
  const replay = document.getElementById("replay");
  if (!video) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduced) {
    video.removeAttribute("src");
    video.poster = "images/hero/key-open.jpg?v=43";
    video.load();
    return;
  }

  function play() {
    replay.hidden = true;
    video.currentTime = 0;
    const p = video.play();
    // If the phone blocks autoplay, offer the button instead.
    if (p && p.catch) p.catch(() => { replay.hidden = false; replay.textContent = "Play"; });
  }

  video.addEventListener("ended", () => { replay.textContent = "Replay"; replay.hidden = false; });
  replay.addEventListener("click", play);
  video.addEventListener("click", () => { if (video.ended || video.paused) play(); });

  // Start when the video is on screen (it is, on load, for almost everyone).
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); setTimeout(play, 400); }
    }, { threshold: 0.5 });
    io.observe(video);
  } else {
    setTimeout(play, 400);
  }
})();
