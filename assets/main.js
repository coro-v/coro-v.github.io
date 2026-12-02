// CORO-V project page. Minimal: video pickers and BibTeX copy. No dependencies.
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Each player has one <video>; thumbnails swap its source. The video plays only
  // while it is on screen (never under reduced motion), so at most one or two
  // videos decode at any time.
  document.querySelectorAll('.player').forEach(function (pl) {
    var v = pl.querySelector('video.main');
    var thumbs = pl.querySelectorAll('.thumb');
    var onScreen = false;
    function play() { if (onScreen && !reduce) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } }
    var count = pl.querySelector('.pcount'), cur = 0;
    function pick(i) {
      cur = (i + thumbs.length) % thumbs.length;
      var t = thumbs[cur];
      thumbs.forEach(function (o) { o.classList.toggle('on', o === t); o.setAttribute('aria-pressed', o === t ? 'true' : 'false'); });
      if (count) count.textContent = (cur + 1) + ' / ' + thumbs.length;
      var row = t.parentNode; if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
      v.poster = t.dataset.poster;
      v.src = t.dataset.src;
      onScreen = true; play();
    }
    thumbs.forEach(function (t, i) { t.addEventListener('click', function () { pick(i); }); });
    var pv = pl.querySelector('.pnav.prev'), nx = pl.querySelector('.pnav.next');
    if (pv) pv.addEventListener('click', function () { pick(cur - 1); });
    if (nx) nx.addEventListener('click', function () { pick(cur + 1); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        onScreen = e[0].isIntersecting;
        if (onScreen) play(); else v.pause();
      }, { threshold: 0.3 }).observe(v);
    }
  });

  var copyBtn = document.querySelector('.copy, .btn-copy');
  if (copyBtn && navigator.clipboard) {
    copyBtn.addEventListener('click', function () {
      navigator.clipboard.writeText((document.getElementById('bibtex') || document.querySelector('pre code')).textContent).then(function () {
        var lbl = copyBtn.textContent; copyBtn.textContent = 'BibTex Copied!';
        setTimeout(function () { copyBtn.textContent = lbl; }, 1200);
      }, function () {});
    });
  }
})();

// In-the-wild reel: endless carousel. The active clip is always centred with
// clips on both sides (cards are rotated in the DOM after each slide, so there
// is never an empty edge). Advances every 5 s; arrows, dots, a click on a
// neighbour, swipe and arrow keys choose a clip; the round button pauses.
// Only the active clip plays; its neighbours preload.
(function () {
  'use strict';
  var wrap = document.querySelector('.reel-wrap');
  if (!wrap) return;
  var track = wrap.querySelector('.reel-track');
  var cards = Array.prototype.slice.call(track.children);   // logical order
  var n = cards.length, MID = Math.floor(n / 2);
  var dotsBox = wrap.querySelector('.reel-dots');
  var tog = wrap.querySelector('.toggle');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MS = 5000, active = 0, timer = 0, onScreen = true, paused = reduce, busy = false;

  var dots = cards.map(function (_, k) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', 'Video ' + (k + 1));
    b.addEventListener('click', function () { go(k); });
    dotsBox.appendChild(b); return b;
  });

  function step() { var c = cards[0]; return c.offsetWidth + (parseFloat(getComputedStyle(track).columnGap) || 0); }
  function base() { return wrap.clientWidth / 2 - cards[0].offsetWidth / 2 - MID * step(); }
  function setX(x, anim) {
    track.style.transition = anim && !reduce ? '' : 'none';
    track.style.transform = 'translate3d(' + x + 'px,0,0)';
    if (!anim || reduce) void track.offsetWidth;
  }
  // Put card `a` at DOM slot MID, with the others following in logical order (wrapping).
  function arrange(a) {
    var start = (a - MID + n) % n;
    for (var k = 0; k < n; k++) track.appendChild(cards[(start + k) % n]);
  }
  function load(k) { var v = cards[k].querySelector('video'); if (!v.getAttribute('src')) v.src = v.dataset.src; return v; }
  function mark() {
    cards.forEach(function (c, k) { c.classList.toggle('on', k === active); if (k !== active) c.querySelector('video').pause(); });
    dots.forEach(function (d, k) { d.classList.toggle('on', k === active); d.setAttribute('aria-selected', k === active ? 'true' : 'false'); });
    var v = load(active);
    if (!paused && onScreen) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    [active + 1, active - 1].forEach(function (k) { load((k + n) % n).preload = 'auto'; });
  }
  function go(k) {
    k = ((k % n) + n) % n;
    if (k === active || busy) { schedule(); return; }
    var d = (k - active + n) % n; if (d > n / 2) d -= n;   // shortest direction
    busy = true;
    active = k; mark();
    setX(base() - d * step(), true);                        // slide
    var done = function () {
      track.removeEventListener('transitionend', done);
      arrange(active); setX(base(), false);                 // re-centre without motion
      busy = false; schedule();
    };
    if (reduce) done(); else { track.addEventListener('transitionend', done); setTimeout(function () { if (busy) done(); }, 900); }
  }
  function schedule() {
    clearTimeout(timer);
    if (!paused && onScreen && !document.hidden) timer = setTimeout(function () { go(active + 1); }, MS);
  }
  function setPaused(p) {
    paused = p;
    tog.setAttribute('aria-pressed', p ? 'true' : 'false'); tog.setAttribute('aria-label', p ? 'Play' : 'Pause');
    var v = cards[active].querySelector('video');
    if (p) v.pause(); else { var q = v.play(); if (q && q.catch) q.catch(function () {}); }
    schedule();
  }

  tog.addEventListener('click', function () { setPaused(!paused); });
  wrap.querySelectorAll('.prev').forEach(function (b) { b.addEventListener('click', function () { go(active - 1); }); });
  wrap.querySelectorAll('.next').forEach(function (b) { b.addEventListener('click', function () { go(active + 1); }); });
  cards.forEach(function (c, k) { c.addEventListener('click', function () { if (k !== active) go(k); }); });
  wrap.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') go(active + 1);
    if (e.key === 'ArrowLeft') go(active - 1);
  });
  var sx = null;
  track.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend', function (e) {
    if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
  }, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      onScreen = e[0].isIntersecting;
      var v = cards[active].querySelector('video');
      if (onScreen && !paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
      schedule();
    }, { threshold: 0.3 }).observe(wrap);
  }
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('resize', function () { setX(base(), false); });

  arrange(0); setX(base(), false); mark(); setPaused(paused);
})();
