// Generative theme engine — inlined into <head> by Base.astro so it runs before
// first paint (no flash). Every visit gets a theme generated from:
//   · geography  — the viewer's timezone/UTC offset picks the accent hue
//                  (west → warm, east → cool), jittered per timezone name
//   · visit count — rotates the hue by the golden angle and unlocks families
//   · OS setting  — families that support both modes follow the OS: dark if
//                  the OS is dark; if the OS is light, light by day and dark
//                  by night (local time). Re-evaluated on every page load and
//                  whenever the OS setting changes.
// A "visit" ends after 30 minutes without a page view: navigating between pages
// keeps the theme, coming back later generates a new one. Nothing leaves the browser.
// Overrides for previews/screenshots: ?theme=<family>&hue=<0-360>&mode=light|dark
(function () {
  var FAMILIES = {
    refined: { label: 'Refined', modes: ['dark'], fonts: [] },
    editorial: { label: 'Editorial', modes: ['light', 'dark'], fonts: ['Instrument+Serif:ital@0;1', 'Inter:wght@400;500;600'] },
    swiss: { label: 'Swiss', modes: ['light'], fonts: ['Inter+Tight:wght@400;500;600;700'] },
    terminal: { label: 'Terminal', modes: ['dark'], fonts: [] },
    'neon-fun': { label: 'Neon Fun', modes: ['dark'], fonts: [] },
  };
  // First visits get a fixed, curated sequence; after that it's generative.
  var SEQUENCE = ['refined', 'editorial', 'swiss'];
  var GOLDEN = 137.508;
  var IDLE_MS = 30 * 60 * 1000; // a visit ends after this long without a page view
  var darkMQ = null;
  try { darkMQ = window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) {}

  // Mode is never stored: OS dark always wins; OS light goes dark at night.
  function modeFor(family) {
    var modes = FAMILIES[family].modes;
    if (modes.length < 2) return modes[0];
    if (darkMQ && darkMQ.matches) return 'dark';
    var hour = new Date().getHours();
    return hour >= 7 && hour < 19 ? 'light' : 'dark';
  }

  function store(kind) {
    try { return window[kind]; } catch (e) { return null; }
  }
  function get(s, k) { try { return s && s.getItem(k); } catch (e) { return null; } }
  function set(s, k, v) { try { s && s.setItem(k, v); } catch (e) {} }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function place() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var offset = -new Date().getTimezoneOffset() / 60; // −12 … +14
    var city = (tz.split('/').pop() || 'Somewhere').replace(/_/g, ' ');
    return { tz: tz, offset: offset, city: city };
  }

  function generate(visit, nonce, prev) {
    var p = place();
    var seed = hash(p.tz + '|' + visit + '|' + nonce);
    var names = Object.keys(FAMILIES);
    var family;
    if (!nonce && visit <= SEQUENCE.length) family = SEQUENCE[visit - 1];
    else {
      var pool = names.filter(function (n) { return n !== prev; });
      family = pool[seed % pool.length];
    }
    var hue = ((p.offset + 12) / 26) * 360 + ((hash(p.tz) % 31) - 15) + (visit - 1 + nonce) * GOLDEN;
    return { family: family, hue: Math.round(((hue % 360) + 360) % 360), visit: visit, nonce: nonce, city: p.city };
  }

  function apply(t) {
    var root = document.documentElement;
    if (!t.forcedMode) t.mode = modeFor(t.family);
    root.dataset.theme = t.family;
    root.dataset.mode = t.mode;
    root.style.setProperty('--hue', t.hue);
    var fonts = FAMILIES[t.family].fonts;
    if (fonts.length) {
      var href = 'https://fonts.googleapis.com/css2?family=' + fonts.join('&family=') + '&display=swap';
      if (!document.querySelector('link[href="' + href + '"]')) {
        var l = document.createElement('link');
        l.rel = 'stylesheet'; l.href = href;
        document.head.appendChild(l);
      }
    }
    current = t;
    try { document.dispatchEvent(new CustomEvent('sitetheme', { detail: t })); } catch (e) {}
  }

  function save(t) {
    var copy = {};
    for (var k in t) if (k !== 'mode' && k !== 'forcedMode') copy[k] = t[k];
    copy.seen = Date.now();
    set(ls, 'jsk:theme', JSON.stringify(copy));
  }

  var ls = store('localStorage');
  var current = null;
  var q = new URLSearchParams(location.search);
  var forced = q.get('theme');
  var saved = null;
  try { saved = JSON.parse(get(ls, 'jsk:theme') || 'null'); } catch (e) {}
  var fresh = saved && FAMILIES[saved.family] && Date.now() - (saved.seen || 0) < IDLE_MS;

  if (forced && FAMILIES[forced]) {
    var f = generate(1, 0, null);
    f.family = forced;
    if (q.get('hue')) f.hue = +q.get('hue') % 360;
    var m = q.get('mode');
    if (FAMILIES[forced].modes.indexOf(m) >= 0) { f.mode = m; f.forcedMode = true; }
    apply(f);
  } else if (fresh) {
    save(saved); // page view keeps the visit alive
    apply(saved);
  } else {
    var visit = (parseInt(get(ls, 'jsk:visits') || '0', 10) || 0) + 1;
    set(ls, 'jsk:visits', String(visit));
    var t = generate(visit, 0, get(ls, 'jsk:last'));
    set(ls, 'jsk:last', t.family);
    save(t);
    apply(t);
  }

  // Follow OS light/dark changes live.
  if (darkMQ) {
    var onChange = function () { if (current) apply(current); };
    if (darkMQ.addEventListener) darkMQ.addEventListener('change', onChange);
    else if (darkMQ.addListener) darkMQ.addListener(onChange);
  }

  window.siteTheme = {
    families: FAMILIES,
    get current() { return current; },
    shuffle: function () {
      var t = generate(current.visit, current.nonce + 1, current.family);
      save(t);
      set(ls, 'jsk:last', t.family);
      apply(t);
      return t;
    },
    // Switch to a chosen family, keeping this visit's hue. Lasts for the visit.
    pick: function (family) {
      if (!FAMILIES[family]) return current;
      var t = {};
      for (var k in current) if (k !== 'mode' && k !== 'forcedMode') t[k] = current[k];
      t.family = family;
      save(t);
      set(ls, 'jsk:last', family);
      apply(t);
      return t;
    },
    modeFor: modeFor,
  };
})();
