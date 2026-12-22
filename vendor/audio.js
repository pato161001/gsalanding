/* GraySpark — sample player.
   One shared <audio> element drives every sample on the page, so only one plays
   at a time. Markup it looks for (rendered by the page's own template):

     <div data-audio-item data-src="../assets/audio/x.mp3" data-dur="71">
       <button data-audio>…</button>              play / pause
       <div data-audio-wave><span>…</span>…</div> waveform bars; click to seek
       <span data-audio-time></span>              "0:12 / 1:11"
     </div>

   State lives here, not in the page, and is re-applied to the DOM whenever the
   page re-renders (e.g. after a filter change), so it survives re-renders.
   No dependencies. */
(function () {
  "use strict";

  var css =
    "[data-audio-wave]{cursor:pointer;}" +
    "[data-audio-wave]>span{background:color-mix(in srgb, var(--fg) 24%, transparent);transition:background .15s;}" +
    "[data-audio-wave]>span.on{background:var(--accent);}" +
    "[data-audio-item][data-playing] [data-audio]{background:var(--accent)!important;color:var(--accent-fg)!important;}" +
    "[data-audio] svg{display:block;}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  var PLAY = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z" fill="currentColor"/></svg>';
  var PAUSE = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="1.5" width="3.2" height="11" fill="currentColor"/><rect x="8.3" y="1.5" width="3.2" height="11" fill="currentColor"/></svg>';

  var audio = new Audio();
  audio.preload = "none";
  var current = null; // src of the loaded sample
  var failed = {};

  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  function items(src) {
    var all = document.querySelectorAll("[data-audio-item]");
    if (!src) return all;
    return [].filter.call(all, function (el) { return el.getAttribute("data-src") === src; });
  }

  function paint(el) {
    var src = el.getAttribute("data-src");
    var mine = src === current;
    var playing = mine && !audio.paused && !audio.ended;
    var total = (mine && isFinite(audio.duration) && audio.duration) || +el.getAttribute("data-dur") || 0;
    var t = mine ? audio.currentTime : 0;
    var frac = total ? t / total : 0;

    if (playing) el.setAttribute("data-playing", ""); else el.removeAttribute("data-playing");
    var btn = el.querySelector("[data-audio]");
    if (btn) {
      var want = playing ? "pause" : "play";
      if (btn.getAttribute("data-icon") !== want) {
        btn.innerHTML = playing ? PAUSE : PLAY;
        btn.setAttribute("data-icon", want);
      }
      btn.setAttribute("aria-label", (playing ? "Pause " : "Play ") + (el.getAttribute("data-label") || "sample"));
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
    }
    var bars = el.querySelectorAll("[data-audio-wave] > span");
    var lit = Math.round(frac * bars.length);
    for (var i = 0; i < bars.length; i++) bars[i].classList.toggle("on", mine && i < lit);
    var time = el.querySelector("[data-audio-time]");
    var label = failed[src] ? "unavailable" : (mine && t > 0 ? fmt(t) + " / " : "") + fmt(total);
    if (time && time.textContent !== label) time.textContent = label; // only touch the DOM on change
  }

  function paintAll() { [].forEach.call(items(), paint); }

  function load(src) {
    if (current === src) return;
    current = src;
    audio.src = src;
  }

  function play(src, frac) {
    load(src);
    var go = function () {
      if (frac != null && isFinite(audio.duration)) audio.currentTime = frac * audio.duration;
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    };
    if (frac != null && !isFinite(audio.duration)) audio.addEventListener("loadedmetadata", go, { once: true });
    go();
    paintAll();
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-audio]");
    var wave = !btn && e.target.closest && e.target.closest("[data-audio-wave]");
    var item = (btn || wave) && (btn || wave).closest("[data-audio-item]");
    if (!item) return;
    e.preventDefault();
    var src = item.getAttribute("data-src");
    if (btn) {
      if (src === current && !audio.paused) audio.pause();
      else play(src);
    } else {
      var r = wave.getBoundingClientRect();
      play(src, Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
    }
  });

  ["play", "pause", "ended", "timeupdate", "loadedmetadata", "seeked"].forEach(function (ev) {
    audio.addEventListener(ev, function () { if (current) [].forEach.call(items(current), paint); });
  });
  audio.addEventListener("ended", function () { audio.currentTime = 0; paintAll(); });
  audio.addEventListener("error", function () { if (current) { failed[current] = true; paintAll(); } });

  // The page renders after this script loads and re-renders on interaction:
  // repaint whenever new sample markup appears.
  var queued = false;
  new MutationObserver(function (muts) {
    if (queued) return;
    for (var i = 0; i < muts.length; i++) {
      if (muts[i].addedNodes.length) {
        queued = true;
        requestAnimationFrame(function () { queued = false; paintAll(); });
        return;
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
