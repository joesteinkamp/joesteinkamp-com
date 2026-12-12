// Generative theme engine — inlined into <head> by Base.astro so it runs before
// first paint (no flash). Every visit gets a theme driven by:
//   · sun cycle  — local time of day smoothly shifts the accent hue across 24h
//                  (warm coral/gold at dawn & dusk, crisp teal/blue at midday,
//                  deep violet/indigo at night), with subtle timezone nuance
//   · visit count — picks the theme family (curated sequence on visits 1–3)
//   · OS setting  — every family has a light and a dark mode. Dark if
//                  the OS is dark; if the OS is light, light by day and dark
//                  by night (local time).
// Hue and mode are recomputed on every page load and gently refreshed while a
// tab stays open. A "visit" (family choice) ends after 30 minutes without a
// page view. Nothing leaves the browser.
// Overrides for previews/screenshots: ?theme=<family>&hue=<0-360>&mode=light|dark&hour=<0-24>
(function () {
  var FAMILIES = {
    refined: { label: 'Refined', fonts: [] },
    editorial: { label: 'Editorial', fonts: ['Instrument+Serif:ital@0;1', 'Inter:wght@400;500;600'] },
    swiss: { label: 'Swiss', fonts: ['Inter+Tight:wght@400;500;600;700'] },
    terminal: { label: 'Terminal', fonts: [] },
    'neon-fun': { label: 'Neon Fun', fonts: [] },
  };
  // First visits get a fixed, curated sequence; after that it's generative.
  var SEQUENCE = ['refined', 'editorial', 'swiss'];
  var GOLDEN = 137.508;
  var IDLE_MS = 30 * 60 * 1000; // a visit ends after this long without a page view
  var TICK_MS = 60 * 1000; // check sun-cycle hue/mode once a minute while tab is open
  // 24h sun-cycle stops: [hour, unwrapped OKLCH hue°]
  // midnight indigo (275°) → dawn coral/gold (20°→75°) → midday crisp blue (235°)
  // → golden hour amber (75°) → sunset coral (30°) → twilight violet (325°) → midnight (275°)
  var SUN = [
    [0, 275],
    [3, 315],
    [5, 380],
    [7, 435],
    [9.5, 550],
    [12.5, 595],
    [15, 550],
    [17, 435],
    [19, 390],
    [21, 325],
    [24, 275],
  ];
  var darkMQ = null;
  try { darkMQ = window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) {}

  var q = new URLSearchParams(location.search);
  var forcedHour = q.has('hour') ? parseFloat(q.get('hour')) : NaN;

  function currentHour() {
    if (!isNaN(forcedHour)) return ((forcedHour % 24) + 24) % 24;
    var now = new Date();
    return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  }

  function sunHue(h) {
    for (var i = 0; i < SUN.length - 1; i++) {
      var a = SUN[i], b = SUN[i + 1];
      if (h >= a[0] && h <= b[0]) {
        var f = (h - a[0]) / (b[0] - a[0]);
        var deg = a[1] + (b[1] - a[1]) * f;
        return ((deg % 360) + 360) % 360;
      }
    }
    return 275;
  }

  function sunPhase(h) {
    if (h >= 5 && h < 8) return 'dawn';
    if (h >= 8 && h < 11) return 'morning';
    if (h >= 11 && h < 15) return 'midday';
    if (h >= 15 && h < 17) return 'afternoon';
    if (h >= 17 && h < 20) return 'dusk';
    if (h >= 20 && h < 22) return 'evening';
    return 'night';
  }

  // Mode is never stored: OS dark always wins; OS light goes dark at night.
  function modeFor() {
    if (darkMQ && darkMQ.matches) return 'dark';
    var h = currentHour();
    return h >= 7 && h < 19 ? 'light' : 'dark';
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
    var city = (tz.split('/').pop() || 'Somewhere').replace(/_/g, ' ');
    return { tz: tz, city: city };
  }

  var loc = place();

  function hueFor(t, h) {
    var base = sunHue(typeof h === 'number' ? h : currentHour());
    // Subtle ±8° timezone nuance + golden-angle jump when shuffled.
    var tz = t.tz || loc.tz;
    var jitter = tz ? ((hash(tz) % 17) - 8) : 0;
    var deg = base + jitter + (t.nonce || 0) * GOLDEN;
    return Math.round(((deg % 360) + 360) % 360);
  }

  function generate(visit, nonce, prev) {
    var seed = hash(loc.tz + '|' + visit + '|' + nonce);
    var names = Object.keys(FAMILIES);
    var family;
    if (!nonce && visit <= SEQUENCE.length) family = SEQUENCE[visit - 1];
    else {
      var pool = names.filter(function (n) { return n !== prev; });
      family = pool[seed % pool.length];
    }
    return { family: family, visit: visit, nonce: nonce, city: loc.city, tz: loc.tz };
  }

  function apply(t) {
    var root = document.documentElement;
    var h = currentHour();
    if (!t.forcedMode) t.mode = modeFor();
    if (!t.forcedHue) t.hue = hueFor(t, h);
    t.phase = sunPhase(h);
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
    for (var k in t) {
      if (k !== 'mode' && k !== 'forcedMode' && k !== 'hue' && k !== 'forcedHue' && k !== 'phase') {
        copy[k] = t[k];
      }
    }
    copy.seen = Date.now();
    set(ls, 'jsk:theme', JSON.stringify(copy));
  }

  var ls = store('localStorage');
  var current = null;
  var forced = q.get('theme');
  var forcedHue = q.has('hue') ? parseFloat(q.get('hue')) : NaN;
  var forcedMode = q.get('mode');
  var saved = null;
  try { saved = JSON.parse(get(ls, 'jsk:theme') || 'null'); } catch (e) {}
  var fresh = saved && FAMILIES[saved.family] && Date.now() - (saved.seen || 0) < IDLE_MS;
  var initial;

  if (forced && FAMILIES[forced]) {
    initial = generate(1, 0, null);
    initial.family = forced;
  } else if (fresh) {
    saved.city = loc.city;
    saved.tz = loc.tz;
    save(saved); // page view keeps the visit alive
    initial = saved;
  } else {
    var visit = (parseInt(get(ls, 'jsk:visits') || '0', 10) || 0) + 1;
    set(ls, 'jsk:visits', String(visit));
    initial = generate(visit, 0, get(ls, 'jsk:last'));
    set(ls, 'jsk:last', initial.family);
    save(initial);
  }

  if (!isNaN(forcedHue)) {
    initial.hue = Math.round(((forcedHue % 360) + 360) % 360);
    initial.forcedHue = true;
  }
  if (forcedMode === 'light' || forcedMode === 'dark') {
    initial.mode = forcedMode;
    initial.forcedMode = true;
  }
  apply(initial);

  // Follow OS light/dark changes live.
  if (darkMQ) {
    var onChange = function () { if (current) apply(current); };
    if (darkMQ.addEventListener) darkMQ.addEventListener('change', onChange);
    else if (darkMQ.addListener) darkMQ.addListener(onChange);
  }

  // Gently refresh hue, phase, and day/night mode while a tab stays open.
  function tick() {
    if (!current || !isNaN(forcedHour)) return;
    var h = currentHour();
    var nextHue = current.forcedHue ? current.hue : hueFor(current, h);
    var nextMode = current.forcedMode ? current.mode : modeFor();
    var nextPhase = sunPhase(h);
    if (nextHue !== current.hue || nextMode !== current.mode || nextPhase !== current.phase) {
      apply(current);
    }
  }
  setInterval(tick, TICK_MS);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) tick();
  });

  window.siteTheme = {
    families: FAMILIES,
    get current() { return current; },
    shuffle: function () {
      var t = generate(current.visit, (current.nonce || 0) + 1, current.family);
      save(t);
      set(ls, 'jsk:last', t.family);
      apply(t);
      return t;
    },
    // Switch to a chosen family, keeping this visit's hue offset. Lasts for the visit.
    pick: function (family) {
      if (!FAMILIES[family]) return current;
      var t = {};
      for (var k in current) {
        if (k !== 'mode' && k !== 'forcedMode' && k !== 'hue' && k !== 'forcedHue' && k !== 'phase') {
          t[k] = current[k];
        }
      }
      t.family = family;
      save(t);
      set(ls, 'jsk:last', family);
      apply(t);
      return t;
    },
    modeFor: modeFor,
    sunHue: sunHue,
  };
})();
