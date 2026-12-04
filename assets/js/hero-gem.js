/* F1-gem (3 Dec 2026): the words and buttons of F1, set three ways. Everything else is F1's page as it is.
   gem  = Gemini's hierarchy: a small role line above one big name, a smaller hook, a shadowed solid button and a glass one.
   gemb = a mono kicker, the name, one sentence, a scannable credentials line.
   gemc = the name over a hairline and a three-part spec row (role · since · shipped), one sentence.
   His words; for gemb and gemc he gave free rein on punctuation, order and grouping (3 Dec). Runs after _land.js on _land-f.html?f=gem|gemb|gemc.
   Round 2 (3 Dec, his notes): b and c keep their words but take gem's buttons; F1-gem's words at 90% (?ts=80 for 80%, ?ts=100 as before);
   ?cta=1…8 "view my work" that admits it scrolls down; works/about leave the nav while the picture is on screen (they are the hero's two buttons);
   ?tod=1…4 a time-of-day control beside "contact" (0 = the old clock button). */
(function () {
  'use strict';
  var H = document.documentElement, m = /\bld-f(gem[bc]?)\b/.exec(H.className); if (!m) { return; }
  var V = m[1], Q = LDQ(), inner = document.querySelector('#top .hero__inner'); if (!inner) { return; }
  var h1 = inner.querySelector('.hero__title'), role = inner.querySelector('.ld-role'), lede = inner.querySelector('.hero__lede'), acts = inner.querySelector('.hero__actions');
  var go = acts.querySelector('.btn--light'), about = acts.querySelector('.btn--glass'), arrow = go.querySelector('[aria-hidden]');
  if (arrow) { arrow.className = 'g-arrow'; }
  var el = function (tag, cls, html) { var e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };

  /* ---------- the words ---------- */
  if (V === 'gem') {
    role.innerHTML = '<b>product designer</b> <span class="g-sep" aria-hidden="true">/</span> designing flows, breaking code, <span data-gust>touching grass</span>';
    h1.before(role);
  }
  if (V === 'gemb') {
    role.remove();
    h1.before(el('p', 'g-kick', 'product designer <span class="g-dot" aria-hidden="true"></span> since 2021'));
    lede.replaceWith(el('div', 'g-copy',
      '<p class="g-line">Designing flows, breaking code, touching grass.</p>' +
      '<p class="g-cred"><span>0-to-1 launches</span><span>tricky interaction problems</span><span>systems at 10M+ users</span></p>'));
  }
  if (V === 'gemc') {
    role.remove();
    h1.after(el('dl', 'g-spec',
      '<div><dt>role</dt><dd>product designer</dd></div>' +
      '<div><dt>chasing delight</dt><dd>since 2021</dd></div>' +
      '<div><dt>shipped</dt><dd>0-to-1, and to 10M+ users</dd></div>'));
    lede.replaceWith(el('p', 'g-line', 'Designing flows, breaking code, touching grass.'));
  }

  /* the name's size: F1-gem at 90% by default (his ask: the name, 80 or 90%); ?ts=80 / 100. Only the name scales. */
  var ts = Q.has('ts') ? +Q.get('ts') : V === 'gem' ? 90 : 100; if (!(ts >= 60 && ts <= 120)) { ts = 100; }
  H.style.setProperty('--g-ts', ts / 100); H.classList.add('g-ts' + ts);
  if (Q.get('all') === '1') { H.style.setProperty('--g-ta', ts / 100); H.classList.add('g-all'); }   // ?all=1: every line scales with the name (the first take, kept to compare)   // the name only; g-ts90 / g-ts80 carry the type settings that go with a smaller name (_land-gem.css)

  /* ---------- "view my work" goes down the page, so its arrow says down (about me opens a page: its arrow stays sideways) ---------- */
  var cta = Q.get('cta'), works = document.getElementById('works');
  var down = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v9M4.5 8.5 8 12l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (/^[1-8]$/.test(cta || '')) {
    H.classList.add('g-cta', 'g-cta' + cta);
    var n = new Set([].map.call(document.querySelectorAll('#works a.card__link'), function (a) { return a.getAttribute('href'); })).size || 6;
    if (cta === '1') { arrow.innerHTML = down; }                                                                     // a down arrow that bobs now and then
    if (cta === '2') { go.innerHTML = 'view my work <span class="g-count">' + (n < 10 ? '0' : '') + n + '</span><span class="g-arrow" aria-hidden="true">' + down + '</span>'; }   // how many are waiting below
    if (cta === '3') {                                                                                                // a line runs from the button to the fold
      arrow.innerHTML = down; var guide = el('span', 'g-guide', '<i></i>'); go.append(guide);
      var fitG = function () { var r = go.getBoundingClientRect(), hr = document.getElementById('top').getBoundingClientRect(); guide.style.height = Math.max(40, hr.bottom - r.bottom - 64) + 'px'; };
      fitG(); addEventListener('resize', fitG); (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitG);
    }
    if (cta === '4') { arrow.innerHTML = '<svg class="g-wheel" viewBox="0 0 16 22" aria-hidden="true"><rect x="2.5" y="1.5" width="11" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><rect class="g-wheel__dot" x="7" y="5" width="2" height="4" rx="1" fill="currentColor"/></svg>'; }  // a scroll wheel
    /* round 2 (his note: more options) */
    var names = [].map.call(document.querySelectorAll('#works a.card__link'), function (a) { var t = a.querySelector('.card__name'); return t && t.firstChild ? t.firstChild.textContent.trim() : ''; }).filter(Boolean);
    if (cta === '5') {                       // the first three works peek out of the button as small cards, and fan out on hover
      go.innerHTML = '<span class="g-fan" aria-hidden="true"><i style="background-image:url(assets/img/cards/nao-900.webp)"></i><i style="background-image:url(assets/img/cards/up-alert-900.webp)"></i><i style="background-image:url(assets/img/cards/trophee-900.webp)"></i></span>view my work <span class="g-arrow" aria-hidden="true">' + down + '</span>';
    }
    if (cta === '6') {                       // the button names what's below, one work at a time
      go.innerHTML = '<span class="g-roll"><span class="g-roll__k">view my work</span><span class="g-roll__w" aria-hidden="true">' + names.map(function (n) { return '<b>' + n + '</b>'; }).join('') + '</span></span><span class="g-arrow" aria-hidden="true">' + down + '</span>';
      go.setAttribute('aria-label', 'view my work'); var ri = 0, rb = go.querySelectorAll('.g-roll__w b'); if (rb.length) { rb[0].classList.add('on'); }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && rb.length > 1) { setInterval(function () { rb[ri].classList.remove('on'); ri = (ri + 1) % rb.length; rb[ri].classList.add('on'); }, 2200); }
    }
    if (cta === '7') {                       // the arrow leads: a round down-arrow, then the words
      go.innerHTML = '<span class="g-lead" aria-hidden="true">' + down + '</span>view my work';
    }
    if (cta === '8') {                       // no arrow at all: the works peek in at the bottom of the screen, which says "scroll" by itself
      arrow.remove(); H.classList.add('g-peek');
    }
  }
  if (works) { go.addEventListener('click', function (e) { e.preventDefault(); works.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); }

  /* ---------- the nav: works and about wait until the picture has gone (the hero has them as its two buttons) ---------- */
  H.classList.add('g-navafter');

  /* ---------- time of day, beside "contact": the page has a clock, and says so ---------- */
  var tod = Q.has('tod') ? Q.get('tod') : '1', S = window.LDsky, links = document.querySelector('.nav__links');
  /* ?tod=7: the old time pill (Hero asset creation), bottom left; ?scr=1: the scroll notifier, bottom right (4 Dec) */
  if (tod === '7') { H.classList.add('g-pill'); }
  if (Q.get('scr') === '1') { H.classList.add('g-scr'); }
  if (S && links && /^[1-6]$/.test(tod)) {
    H.classList.add('g-tod', 'g-tod' + tod);
    var NAMES = S.NAMES, HOURS = S.HOURS, box = el('div', 'g-sky', ''), contact = links.querySelector('a[href="#contact"]');
    if (tod === '5' || tod === '6') { document.getElementById('top').append(box); }   // 5 lives in the hero: lined up with contact, it scrolls away with the picture
    else if ((tod === '3' || tod === '4') && contact) { links.insertBefore(box, contact); } else { links.append(box); }   // 3 and 4 sit left of contact, so contact keeps the right edge
    var sun = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.5 1.5M14.2 14.2l1.5 1.5M15.7 4.3l-1.5 1.5M5.8 14.2l-1.5 1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    var moon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 12.6A6.5 6.5 0 0 1 7.4 4.5 6.5 6.5 0 1 0 15.5 12.6z" fill="currentColor"/></svg>';
    var icon = function (s) { return s === 'night' || s === 'dusk' ? moon : sun; };
    var clockTxt = function () { var d = new Date(), h = d.getHours(), mm = d.getMinutes(); return (h % 12 || 12) + ':' + (mm < 10 ? '0' : '') + mm + (h < 12 ? ' am' : ' pm'); };
    if (tod === '1') {                       // a pill with the hour's name that opens a small menu (Gemini's idea)
      box.innerHTML = '<button type="button" class="g-sky__btn" aria-expanded="false" aria-haspopup="true"><span class="g-sky__ic"></span><span class="g-sky__name"></span><span class="g-sky__live" title="following your clock"></span><svg class="g-sky__chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 4 5 6.5 7.5 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>' +
        '<div class="g-sky__menu" role="menu" hidden><p>the sky follows your clock</p>' + ['auto'].concat(NAMES).map(function (k) { return '<button type="button" role="menuitemradio" data-k="' + k + '">' + (k === 'auto' ? 'your time' : k) + '</button>'; }).join('') + '</div>';
      var btn = box.querySelector('.g-sky__btn'), menu = box.querySelector('.g-sky__menu');
      var open = function (o) { menu.hidden = !o; btn.setAttribute('aria-expanded', o); };
      btn.onclick = function (e) { e.stopPropagation(); open(menu.hidden); };
      menu.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) { return; } S.set(b.dataset.k === 'auto' ? null : HOURS[NAMES.indexOf(b.dataset.k)]); open(false); };
      document.addEventListener('click', function (e) { if (!box.contains(e.target)) { open(false); } });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { open(false); } });
    }
    if (tod === '2') {                       // five swatches of the five skies; the one showing is ringed
      box.innerHTML = '<span class="g-sky__name"></span><span class="g-sky__sw" role="group" aria-label="Time of day">' + NAMES.map(function (k) { return '<button type="button" data-k="' + k + '" class="g-sw g-sw--' + k + '" title="' + k + '" aria-label="' + k + '"></button>'; }).join('') + '</span>';
      box.onclick = function (e) { var b = e.target.closest('[data-k]'); if (b) { S.set(b.getAttribute('aria-pressed') === 'true' && !S.auto() ? null : HOURS[NAMES.indexOf(b.dataset.k)]); } };
    }
    var fmtH = function (h) { h = ((h % 24) + 24) % 24; var a = Math.floor(h), mm = Math.floor((h - a) * 60); return (a % 12 || 12) + ':' + (mm < 10 ? '0' : '') + mm + (a < 12 ? ' am' : ' pm'); };
    if (tod === '3') {                       // the sun path: sun by day, moon by night, where the hour is; click for the next part of the day
      box.innerHTML = '<button type="button" class="g-sky__arc" title="The sky follows your clock. Click for the next part of the day."><svg viewBox="0 0 46 24" aria-hidden="true"><path d="M4 21a19 19 0 0 1 38 0" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="1.4 2.6" opacity=".55"/><line x1="1" y1="21.5" x2="45" y2="21.5" stroke="currentColor" stroke-width="1.1" opacity=".5"/>' +
        '<g class="g-sky__body"><circle class="g-sky__sun" r="3.2" fill="currentColor"/><path class="g-sky__moon" d="M2.6 1.6A3.4 3.4 0 1 1 -1.6 -2.6 2.6 2.6 0 0 0 2.6 1.6z" fill="currentColor"/></g></svg>' +
        '<span class="g-sky__txt"><span class="g-sky__name"></span><span class="g-sky__time"></span></span></button>';
      box.querySelector('button').onclick = function () { var i = NAMES.indexOf(S.state()); S.set(HOURS[(i + 1) % 5]); };
    }
    if (tod === '4') {                       // a day strip: the 24 hours as a thin band of the sky's colours; click or drag along it to set the hour
      box.innerHTML = '<span class="g-sky__name"></span><span class="g-strip" role="slider" tabindex="0" aria-label="Time of day" aria-valuemin="0" aria-valuemax="24"><i class="g-strip__mark"></i></span><span class="g-sky__time"></span>';
      var strip = box.querySelector('.g-strip'), at = function (e) { var r = strip.getBoundingClientRect(); return Math.max(0, Math.min(23.99, (e.clientX - r.left) / r.width * 24)); }, drag = false;
      strip.addEventListener('pointerdown', function (e) { drag = true; strip.setPointerCapture(e.pointerId); S.set(at(e)); sync(); e.stopPropagation(); });
      strip.addEventListener('pointermove', function (e) { if (drag) { S.set(at(e)); sync(); } });
      strip.addEventListener('pointerup', function () { drag = false; });
      strip.addEventListener('dblclick', function () { S.set(null); sync(); });
      strip.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 0.5 : e.key === 'ArrowLeft' ? -0.5 : 0; if (d) { S.set((S.hour() + d + 24) % 24); sync(); e.preventDefault(); } if (e.key === 'Home') { S.set(null); sync(); } });
    }
    if (tod === '6') {                       // option 3, fixed (4 Dec): the sun path + the sky's name, opening a dropdown of the five skies; no made-up times
      var sw6 = { dawn: 'linear-gradient(#4d73a1,#ffc7b3)', day: 'linear-gradient(#5b93c9,#f3eadb)', golden: 'linear-gradient(#4d99b3,#fccc8a)', dusk: 'linear-gradient(#262b63,#fa8a6b)', night: 'linear-gradient(#050b21,#1d2a4d)' };
      box.className = 'g-sky g-sky5 g-sky6';
      box.innerHTML = '<button type="button" class="g-sky5__btn g-sky6__btn" aria-expanded="false" aria-haspopup="true"><svg viewBox="0 0 46 24" aria-hidden="true"><path d="M4 21a19 19 0 0 1 38 0" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="1.4 2.6" opacity=".6"/><line x1="1" y1="21.5" x2="45" y2="21.5" stroke="currentColor" stroke-width="1.2" opacity=".55"/><g class="g-sky__body"><circle class="g-sky__sun" r="3.2" fill="currentColor"/><path class="g-sky__moon" d="M2.6 1.6A3.4 3.4 0 1 1 -1.6 -2.6 2.6 2.6 0 0 0 2.6 1.6z" fill="currentColor"/></g></svg>' +
        '<span class="g-sky5__name g-sky__name"></span><svg class="g-sky5__chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 4 5 6.5 7.5 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>' +
        '<div class="g-sky5__menu" role="menu" hidden><p>the sky changes with the time of day</p>' +
        NAMES.map(function (k) { return '<button type="button" role="menuitemradio" data-k="' + k + '"><i style="background:' + sw6[k] + '"></i>' + k + '</button>'; }).join('') +
        '<button type="button" role="menuitemradio" data-k="auto" class="g-sky5__auto"><i></i>your time <span class="g-sky__time"></span></button></div>';
      var b6 = box.querySelector('.g-sky6__btn'), m6 = box.querySelector('.g-sky5__menu');
      var open6 = function (o) { m6.hidden = !o; b6.setAttribute('aria-expanded', o); box.classList.toggle('is-open', o); };
      b6.onclick = function (e) { e.stopPropagation(); open6(m6.hidden); };
      m6.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) { return; } S.set(b.dataset.k === 'auto' ? null : HOURS[NAMES.indexOf(b.dataset.k)]); open6(false); sync(); };
      document.addEventListener('click', function (e) { if (!box.contains(e.target)) { open6(false); } });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { open6(false); } });
      box.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      var place6 = function () {                                    // level with contact, same height, 10px to its left; shown only once placed (no jump)
        if (!contact) { return; } var c = contact.getBoundingClientRect(), hr = document.getElementById('top').getBoundingClientRect();
        if (!c.width) { return; } box.style.top = c.top + 'px'; box.style.right = Math.round(hr.right - c.left + 10) + 'px'; b6.style.height = c.height + 'px'; box.classList.add('is-placed');
      };
      place6(); addEventListener('resize', place6); (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () { place6(); });
    }
    if (tod === '5') {                       // the fixed version (3 Dec): a twin of the contact button, sun/moon crossfade, a menu of the five skies
      var sw = { dawn: 'linear-gradient(#4d73a1,#ffc7b3)', day: 'linear-gradient(#2bb0b0,#8fd3d0)', golden: 'linear-gradient(#4d99b3,#fccc8a)', dusk: 'linear-gradient(#262b63,#fa8a6b)', night: 'linear-gradient(#050b21,#1d2a4d)' };
      box.className = 'g-sky g-sky5';
      box.innerHTML = '<button type="button" class="g-sky5__btn" aria-expanded="false" aria-haspopup="true"><span class="g-sky5__ic" aria-hidden="true">' + sun + moon + '</span><span class="g-sky5__name g-sky__name"></span><svg class="g-sky5__chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 4 5 6.5 7.5 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>' +
        '<div class="g-sky5__menu" role="menu" hidden><p>the sky changes with the time of day</p>' +
        NAMES.map(function (k) { return '<button type="button" role="menuitemradio" data-k="' + k + '"><i style="background:' + sw[k] + '"></i>' + k + '</button>'; }).join('') +
        '<button type="button" role="menuitemradio" data-k="auto" class="g-sky5__auto"><i></i>your time <span class="g-sky__time"></span></button></div>';
      var b5 = box.querySelector('.g-sky5__btn'), m5 = box.querySelector('.g-sky5__menu');
      var open5 = function (o) { m5.hidden = !o; b5.setAttribute('aria-expanded', o); box.classList.toggle('is-open', o); };
      b5.onclick = function (e) { e.stopPropagation(); open5(m5.hidden); };
      m5.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) { return; } S.set(b.dataset.k === 'auto' ? null : HOURS[NAMES.indexOf(b.dataset.k)]); open5(false); sync(); };
      document.addEventListener('click', function (e) { if (!box.contains(e.target)) { open5(false); } });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { open5(false); } });
      box.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      var place5 = function () {                                   // same row, same height as contact, a fixed gap to its left
        if (!contact) { return; } var c = contact.getBoundingClientRect(), hr = document.getElementById('top').getBoundingClientRect();
        box.style.top = c.top + 'px'; box.style.right = Math.round(hr.right - c.left + 10) + 'px'; b5.style.height = c.height + 'px';
      };
      place5(); addEventListener('resize', place5); (document.fonts ? document.fonts.ready : Promise.resolve()).then(place5);
    }
    var sync = function () {
      var s = H.getAttribute('data-sky'), auto = S.auto();
      box.querySelectorAll('.g-sky__name').forEach(function (e) { e.textContent = s; });
      box.querySelectorAll('.g-sky__ic').forEach(function (e) { e.innerHTML = icon(s); });
      box.classList.toggle('is-moon', s === 'night' || s === 'dusk');
      var b5n = box.querySelector('.g-sky5__btn'); if (b5n) { b5n.setAttribute('aria-label', 'Time of day: ' + s + (auto ? ', following your clock' : '') + (tod === '6' ? '. Click for the next part of the day' : '. Change it')); }
      box.classList.toggle('is-auto', auto);
      box.querySelectorAll('[data-k]').forEach(function (b) { b.setAttribute(b.getAttribute('role') === 'menuitemradio' ? 'aria-checked' : 'aria-pressed', b.dataset.k === 'auto' ? auto : (!auto || b.closest('.g-sky__sw')) && b.dataset.k === s); });
      var t = box.querySelector('.g-sky__time'); if (t) { t.textContent = tod === '5' || tod === '6' ? clockTxt() : tod === '1' || tod === '2' ? (auto ? clockTxt() : 'preview') : (auto ? clockTxt() : fmtH(S.hour())); }
      var body = box.querySelector('.g-sky__body'); if (body) { var hh = S.hour(), nt = s === 'night', k2 = nt ? (((hh - 19) % 24 + 24) % 24) / 10 : (hh - 5) / 15, a2 = Math.PI * (1 - Math.max(0.04, Math.min(0.96, k2))); body.style.transform = 'translate(' + (23 + 19 * Math.cos(a2)).toFixed(2) + 'px,' + (21 - 19 * Math.sin(a2)).toFixed(2) + 'px)'; box.classList.toggle('is-night', nt); }
      var mk = box.querySelector('.g-strip__mark'); if (mk) { var h4 = ((S.hour() % 24) + 24) % 24; mk.style.left = (h4 / 24 * 100).toFixed(2) + '%'; mk.parentNode.setAttribute('aria-valuenow', h4.toFixed(1)); mk.parentNode.setAttribute('aria-valuetext', fmtH(h4) + ', ' + s); }
      var dot = box.querySelector('.g-sky__dot'); if (dot) { var h = S.hour(), a = Math.PI * (1 - Math.max(0, Math.min(1, (((h - 5) % 24 + 24) % 24) / 16))); dot.setAttribute('cx', (22 + 19 * Math.cos(a)).toFixed(1)); dot.setAttribute('cy', (20 - 19 * Math.sin(a)).toFixed(1)); }
    };
    new MutationObserver(sync).observe(H, { attributes: true, attributeFilter: ['data-sky'] }); sync(); setInterval(sync, 30000);
  }
  /* ---------- 4 Dec, his three ideas (CSS at the end of _land-gem.css) ----------
     ?open=calm  the scenery first (a soft blurred copy is there from the first paint), the painting comes into focus over it,
                 then the words come in, one after another; the slow version once per visit, later visits show the words at once
     ?navh=1     no nav while the picture is on screen; it comes in, frosted, once the page has left the picture
     ?par=1      scrolling: the name sinks into the horizon by the sun, the other lines move off at their own pace, the picture lags behind */
  var firstIn = [inner.querySelector('.ld-role, .g-kick'), h1, inner.querySelector('.hero__lede, .g-copy, .g-line'), inner.querySelector('.g-spec'), acts, document.querySelector('#top .ld-chip'), document.querySelector('#top .hero__scroll')];
  var delays = ['.45s', '.6s', '.85s', '.9s', '1.05s', '1.6s', '1.7s'];
  firstIn.forEach(function (e, i) { if (e) { e.classList.add('g-in'); e.style.setProperty('--cd', delays[i]); } });
  if (H.classList.contains('ld-calm1')) {
    var wordsIn = function () { H.classList.add('g-words'); };
    if (H.classList.contains('ld-ready')) { wordsIn(); } else {
      var mo = new MutationObserver(function () { if (H.classList.contains('ld-ready')) { mo.disconnect(); wordsIn(); } }); mo.observe(H, { attributes: true, attributeFilter: ['class'] });
      setTimeout(wordsIn, 3500);   // the painting is slow or failed: the words come anyway
    }
    try { sessionStorage.setItem('ld-calm', '1'); } catch (e) {}
  }
  if (Q.get('type') === '2') { H.classList.add('g-type2'); } if (Q.get('type') === '3') { H.classList.add('g-type3'); }   // 3: type 1 sizes, still nothing moves (4 Dec, his pick for now)   // one set of type shapes for every sky (4 Dec; CSS at the end of _land-gem.css)
  if (Q.get('navh') === '1') {
    H.classList.add('g-navh'); var heroEl = document.getElementById('top'), navQ = 0;
    var navCheck = function () { navQ = 0; var b = heroEl.getBoundingClientRect().bottom; H.classList.toggle('g-navin', b < innerHeight * 0.45); };
    addEventListener('scroll', function () { if (!navQ) { navQ = requestAnimationFrame(navCheck); } }, { passive: true }); navCheck();
  }
  if (/^[123]$/.test(Q.get('par') || '')) {
    H.classList.add('g-par', 'g-par' + Q.get('par'));   // 1 the name into the horizon, 2 subtle, 3 the picture only
    [[inner.querySelector('.ld-role, .g-kick'), 'role'], [h1, 'name'], [inner.querySelector('.hero__lede, .g-copy, .g-line'), 'lede'], [inner.querySelector('.g-spec'), 'lede'], [acts, 'acts']].forEach(function (p) {
      if (!p[0]) { return; } var w = el('div', 'g-px g-px--' + p[1], ''); p[0].before(w); w.append(p[0]);
    });
  }
  /* while the sky changes (4 Dec, his note: the black-to-white and white-to-black text was buggy): for 1.1 s every colour, weight and
     spacing on the hero eases together; before, the name's weight and spacing and the buttons' colours snapped at the switch */
  var skyT = 0; new MutationObserver(function () { H.classList.add('g-skyx'); clearTimeout(skyT); skyT = setTimeout(function () { H.classList.remove('g-skyx'); }, 1100); }).observe(H, { attributes: true, attributeFilter: ['data-sky'] });
  H.classList.add('g-on');   // everything is in place: show it (see _land-gem.css)
})();

/* site build (4 Dec, round 3; his note: what matters is how light the site is to run and scroll, not the picture's frame rate).
   Measured on his laptop (1280x720 at 1.5x): at 2 MP the painting alone kept the whole page at 35 fps with constant stutters; the old
   self-tuning started at 3 MP and stepped down, rebuilding the picture three times in the first seconds (the 200-400 ms hitches).
   Now: 30 frames a second, nothing drawn while scrolling or when the picture is mostly off screen (kit.js), and the picture starts
   light (1.2 MP, painterly enough to scale up). Only on sharp screens (2x and up, i.e. Retina Macs) does it try a sharper budget,
   once the page is settled; at the first sign of stutter it goes back to the last smooth budget and stays there. */
(function () {
  addEventListener('scroll', function () { window.__ldScroll = performance.now(); }, { passive: true });
  if ((window.devicePixelRatio || 1) < 2) { return; }
  var steps = [2.0e6, 2.8e6], i = 0, good = 1.2e6;
  function settled() { var c = window.LDctl; return c && c.opts && document.documentElement.classList.contains('ld-ready') && !document.hidden && scrollY < innerHeight * 0.3 && !(window.__ldScroll && performance.now() - window.__ldScroll < 1500); }
  function next() {
    if (i >= steps.length) { return; }
    if (!settled()) { setTimeout(next, 1500); return; }
    var c = window.LDctl; c.opts.maxPixels = steps[i]; c.resize();
    var slow = 0, n = 0, prev = 0, t0 = 0;
    function f(t) {
      if (!t0) { t0 = prev = t; requestAnimationFrame(f); return; }
      if (t - prev > 24) { slow++; } prev = t; n++;
      if (t - t0 < 2500) { requestAnimationFrame(f); return; }
      if (slow > 3 || document.hidden) { c.opts.maxPixels = good; c.resize(); return; }   // too much for this machine: back, and stay
      good = steps[i]; i++; setTimeout(next, 800);
    }
    setTimeout(function () { requestAnimationFrame(f); }, 300);
  }
  setTimeout(next, 4000);
})();
