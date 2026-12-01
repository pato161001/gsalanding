/* GraySpark — live Google rating.
   Fills the home page's Google box (rating, review count, link to the listing)
   from the Places API (New) when the box comes near the screen. The review
   cards themselves stay hand-picked in index.html.

   Setup: put a browser API key below (restricted in Google Cloud to the site's
   domains and to "Places API (New)"). The place ID is looked up once on first
   use and remembered in the browser; set PLACE_ID to skip that lookup.
   With no key, or if Google doesn't answer, the numbers already in the page stay.

   Markup it fills:  [data-g-score]  [data-g-count]  a[data-g-link] */
(function () {
  "use strict";

  var API_KEY = "";      // ← Google Maps Platform API key (browser key)
  var PLACE_ID = "";     // optional, e.g. "ChIJ…"; looked up from QUERY when empty
  var QUERY = "Gray Spark Audio & Sound Engineering Academy, Baner, Pune";

  if (!API_KEY) return;
  var BASE = "https://places.googleapis.com/v1/";

  function store(k, v) { try { v === undefined ? (v = sessionStorage.getItem(k)) : sessionStorage.setItem(k, v); } catch (e) { return null; } return v; }
  function remember(k, v) { try { v === undefined ? (v = localStorage.getItem(k)) : localStorage.setItem(k, v); } catch (e) { return null; } return v; }

  function api(path, opts) {
    opts = opts || {};
    var headers = { "X-Goog-Api-Key": API_KEY, "X-Goog-FieldMask": opts.mask };
    if (opts.body) headers["Content-Type"] = "application/json";
    return fetch(BASE + path, { method: opts.body ? "POST" : "GET", headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
      .then(function (r) { if (!r.ok) throw new Error("Places API " + r.status); return r.json(); });
  }

  function placeId() {
    var id = PLACE_ID || remember("gs-place-id");
    if (id) return Promise.resolve(id);
    return api("places:searchText", { mask: "places.id", body: { textQuery: QUERY, maxResultCount: 1 } })
      .then(function (d) { var p = d.places && d.places[0]; if (!p) throw new Error("place not found"); remember("gs-place-id", p.id); return p.id; });
  }

  var data = null;
  function apply() {
    if (!data) return;
    document.querySelectorAll("[data-g-score]").forEach(function (el) { var v = data.rating.toFixed(1); if (el.textContent !== v) el.textContent = v; });
    document.querySelectorAll("[data-g-count]").forEach(function (el) { var v = data.count.toLocaleString("en-IN"); if (el.textContent !== v) el.textContent = v; });
    if (data.uri) document.querySelectorAll("a[data-g-link]").forEach(function (a) { if (a.getAttribute("href") !== data.uri) a.setAttribute("href", data.uri); });
  }

  function load() {
    var cached = store("gs-google-rating");   // one lookup per visit, not per page view
    if (cached) { try { data = JSON.parse(cached); apply(); return; } catch (e) {} }
    placeId()
      .then(function (id) { return api("places/" + encodeURIComponent(id), { mask: "rating,userRatingCount,googleMapsUri" }); })
      .then(function (p) {
        if (typeof p.rating !== "number" || typeof p.userRatingCount !== "number") return;
        data = { rating: p.rating, count: p.userRatingCount, uri: p.googleMapsUri || "" };
        store("gs-google-rating", JSON.stringify(data));
        apply();
      })
      .catch(function (e) { if (window.console) console.warn("[gs] Google rating not updated:", e.message); });
  }

  function start() {
    var box = document.querySelector("[data-g-score]");
    if (!box) return false;
    // ask Google only when the box is about to be seen
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); }
    }, { rootMargin: "100% 0px" });
    io.observe(box);
    return true;
  }

  // the page renders after this script loads, and may re-render: wait for the
  // box, and re-apply the live numbers if the page redraws them
  new MutationObserver(function () { if (!started) started = start(); apply(); })
    .observe(document.documentElement, { childList: true, subtree: true });
  var started = false;
})();
