/* Experience Prompting page: media slots, interactive demo (single / multi reference), bibtex copy. */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- lazy videos
   * A watched video is loaded (from data-lazy) and played once it is within NEAR of the viewport, and paused when it leaves
   * or its tab is hidden. Without IntersectionObserver everything loads right away. */
  var NEAR = { rootMargin: '400px 0px' }, hasIO = 'IntersectionObserver' in window;
  function playLazy(v) {
    if (v.dataset.lazy) { v.src = v.dataset.lazy; v.removeAttribute('data-lazy'); }
    if (v.getAttribute('src')) { var p = v.play(); if (p) p.catch(function () { }); }
  }
  var nearVideos = hasIO && new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) playLazy(e.target); else e.target.pause(); });
  }, NEAR);
  function watch(v) { if (nearVideos) nearVideos.observe(v); else playLazy(v); }
  /* run fn once, when the element first comes near the viewport */
  function whenNear(node, fn) {
    if (!hasIO) { fn(); return; }
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(); } }, NEAR);
    io.observe(node);
  }

  /* ---------------------------------------------------------------- media slots
   * <div class="media" data-src="x.jpg"> becomes an <img>; data-src="x.mp4" becomes an autoplaying, muted, looping <video>.
   * To replace a figure by a video, only change data-src. Slots in a hidden tab are filled when the tab is first opened. */
  function fillMedia(el) {
    if (el.firstChild) return;
    var src = el.dataset.src, alt = el.dataset.alt || '';
    if (/\.(mp4|webm)$/i.test(src)) {
      var v = document.createElement('video');
      v.dataset.lazy = src; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('aria-label', alt);
      el.appendChild(v);
      watch(v);
    } else {
      var img = document.createElement('img');
      img.alt = alt; img.decoding = 'async';
      // reserve the figure's space so nothing jumps while images load
      if (el.dataset.w) { img.width = +el.dataset.w; img.height = +el.dataset.h; }
      if (!el.dataset.eager) img.loading = 'lazy';
      img.src = src;
      el.appendChild(img);
    }
  }
  document.querySelectorAll('.media[data-src]').forEach(function (el) { if (!el.closest('[hidden]')) fillMedia(el); });

  var DEMOS = window.DEMOS, $ = function (id) { return document.getElementById(id); };
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4.2 4.2L19 7.5"/></svg>';
  var el = function (tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };

  /* ---------------------------------------------------------------- shared helpers */
  function iconButton(item) {
    var b = el('button', 'icon-btn');
    b.type = 'button'; b.title = item.name; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', item.name);
    b.innerHTML = '<span class="pic"><img alt="" loading="lazy" src="' + item.icon + '"><span class="lbl">' + item.name + '</span></span><span class="badge">' + CHECK + '</span>';
    return b;
  }

  function loopVideo(src, poster) {
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    if (poster) v.poster = poster;
    v.dataset.lazy = src;
    watch(v);
    return v;
  }

  /* reference cards: a row of looping clips; the selected one is in full colour, the others greyed out */
  function buildRefs(box, refs, onPick) {
    box.innerHTML = '';
    var cards = refs.map(function (r, k) {
      var c = el('button', 'ref-card is-off');
      c.type = 'button'; c.setAttribute('aria-label', 'Reference: ' + r.label); c.setAttribute('aria-pressed', 'false');
      c.appendChild(loopVideo(r.ref));
      c.appendChild(el('span', 'tag', r.label));
      c.addEventListener('click', function () { onPick(k); });
      box.appendChild(c);
      return c;
    });
    return {
      mark: function (k) {
        cards.forEach(function (c, i) {
          c.classList.toggle('is-on', i === k); c.classList.toggle('is-off', i !== k);
          c.setAttribute('aria-pressed', String(i === k));
        });
      }
    };
  }

  /* show a generated clip: the poster is the query frame, and every clip of a scene starts from it, so switching
   * references never flashes */
  function playTarget(video, src, poster) {
    if (video.dataset.src === src) return;
    video.dataset.src = src; video.poster = poster;
    video.src = src; video.load();
    var p = video.play(); if (p) p.catch(function () { });
  }

  var warmed = {};
  function prefetch(urls) {
    urls.forEach(function (u) {
      if (!u || warmed[u]) return;
      warmed[u] = true;
      var l = document.createElement('link'); l.rel = 'prefetch'; l.href = u; document.head.appendChild(l);
    });
  }

  /* ---------------------------------------------------------------- tabs */
  /* one tab per name: ids are prefix + 'tab-' + name and prefix + 'panel-' + name; returns the function that opens tab i */
  function makeTabs(prefix, names, onShow) {
    var tabs = names.map(function (n) { return $(prefix + 'tab-' + n); }), panels = names.map(function (n) { return $(prefix + 'panel-' + n); });
    function show(i) {
      if (onShow) onShow(names[i]);
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.classList.toggle('is-active', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
        if (on) panels[k].querySelectorAll('.media[data-src]').forEach(fillMedia);
      });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); });
      t.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], k = (i + d + tabs.length) % tabs.length; if (d) { tabs[k].focus(); show(k); } });
    });
    return show;
  }
  var multiReady = null;  // the demo's multi-reference tab is built the first time it is opened
  makeTabs('', ['single', 'multi'], function (name) { if (name === 'multi' && multiReady) { var init = multiReady; multiReady = null; init(); } });
  makeTabs('cmp-', ['single', 'multi']);

  /* ================================================================ robot planning flow chart (Figure 4)
   * One panel per test case, drawn from this table. bars: [colour, property] of plans A and B; seeds: for every seed, did the
   * CNN label the predicted future of A / B as collapsed; pick: the plan that was executed. With two seeds the first one tied. */
  (function robot() {
    var CASES = [  // the first case is the one in the paper
      { bars: [['pink', 'soft'], ['yellow', 'firm']], seeds: [[1, 0]], pick: 'b' },
      { bars: [['pink', 'firm'], ['orange', 'soft']], seeds: [[0, 1]], pick: 'a' },
      { bars: [['pink', 'soft'], ['orange', 'firm']], seeds: [[1, 1], [1, 0]], pick: 'b' },
      { bars: [['orange', 'firm'], ['green', 'soft']], seeds: [[0, 1]], pick: 'a' },
      { bars: [['orange', 'soft'], ['white', 'firm']], seeds: [[1, 0]], pick: 'b' }
    ];
    // arrow colour, its darker flash, and the colour of the word in the prompt, (if different) of the verdict
    var COLORS = {
      pink: ['#b0329f', '#7d1a70', '#e0559f', '#b0329f'], yellow: ['#e0a11e', '#b06f00', '#d08f00', '#b57800'], orange: ['#ea7431', '#b84a0e', '#e8702a'],
      green: ['#2f9a5c', '#14693a', '#23884d'], white: ['#929bab', '#5e6879', '#7c8595'], trunk: ['#5b6579', '#1f2735'], tie: ['#4a90d9', '#1f5fa6']
    };
    var V = 'static/videos/robot/', W = 17, EP0 = 34, EP1 = 46, FU0 = 51.7, FU1 = 72.7, CN0 = 78.1, CN1 = 84.1, RE = 89.6;  // x positions, the chart is 100 wide
    var IDM0 = 55.2, IDM1 = 69.2, EX0 = 75.4, EXW = 23.5, FH = (FU1 - FU0) * 480 / 832, MID = (EP0 + EP1) / 2;
    var f = function (x) { return String(+x.toFixed(3)); };
    var at = function (x, y, w, h) { return ' style="--x:' + f(x) + ';--y:' + f(y) + ';--w:' + f(w) + (h ? ';--h:' + f(h) : '') + '"'; };

    /* outline of a straight arrow from (0, 0) to (len, 0), same shape as the teaser arrows */
    function outline(len) {
      var s = len - 2, b = len - 2.3;
      return 'M0 -.33 L' + f(s) + ' -.33 Q' + f(s - .06) + ' -.7 ' + f(b) + ' -1.1 L' + f(len) + ' 0 L' + f(b) + ' 1.1 Q' + f(s - .06) + ' .7 ' + f(s) + ' .33 L0 .33 A.33 .33 0 0 1 0 -.33Z';
    }
    /* a drawing: collects gradients and shapes; every flash is a soft band that sweeps through its shape once per cycle */
    function Drawing(id, dur) {
      var defs = [], body = [], bands = {}, n = 0;
      function band(color, peak) {
        var key = color + peak;
        if (!bands[key]) {
          bands[key] = id + 'c' + (n++);
          var s = '';
          for (var i = 0; i <= 10; i++) s += '<stop offset="' + i / 10 + '" stop-color="' + color + '" stop-opacity="' + f(peak * Math.pow(Math.sin(Math.PI * i / 10), 2)) + '"/>';
          defs.push('<linearGradient id="' + bands[key] + '" gradientUnits="userSpaceOnUse">' + s + '</linearGradient>');
        }
        return bands[key];
      }
      function sweep(base, len, t0, t1, w) {
        var g = id + 'g' + (n++), a = f(-w - 1.5) + ' 0', b = f(len + .5) + ' 0';
        defs.push('<linearGradient id="' + g + '" href="#' + base + '" x1="0" y1="0" x2="' + f(w) + '" y2="0" gradientTransform="translate(' + a + ')"><animateTransform attributeName="gradientTransform" type="translate" values="' +
          [a, a, b, b].join(';') + '" keyTimes="0;' + f(t0 / dur) + ';' + f(t1 / dur) + ';1" calcMode="spline" keySplines="0 0 1 1;.35 .05 .45 .95;0 0 1 1" dur="' + dur + 's" repeatCount="indefinite"/></linearGradient>');
        return 'url(#' + g + ')';
      }
      this.arrow = function (x, y, rot, len, color, t0) {
        var c = COLORS[color], d = outline(len), w = Math.max(2.6, Math.min(5, len * .8)), t1 = t0 + .75 + len * .02;
        body.push('<g transform="translate(' + f(x) + ' ' + f(y) + ') rotate(' + rot + ')"><path d="' + d + '" fill="' + c[0] + '"/><g class="flow-in"><path d="' + d + '" fill="' + sweep(band(c[1], .75), len, t0, t1, w * 1.5) +
          '"/><path d="' + d + '" fill="' + sweep(band('#fff', .8), len, t0 + .1, t1 + .1, w) + '"/></g></g>');
      };
      /* three inputs merge and split to two models; x grows along every branch, so one horizontal sweep follows all of them */
      this.trunk = function (ys, yOut, H, t0) {
        var jx = 24.4, kx = 25.8, tx = EP0 - .5, len = tx - W, c = COLORS.trunk, ym = ys[1];
        var d = ys.map(function (y) { return 'M' + (W + .5) + ' ' + f(y) + ' C' + (W + 4) + ' ' + f(y) + ' ' + f(jx - 3.4) + ' ' + f(ym) + ' ' + jx + ' ' + f(ym); }).join(' ') + ' H' + kx +
          yOut.map(function (y) { return ' M' + kx + ' ' + f(ym) + ' C' + f(kx + 3) + ' ' + f(ym) + ' ' + f(tx - 5.2) + ' ' + f(y) + ' ' + f(tx - 2) + ' ' + f(y); }).join('');
        var heads = yOut.map(function (y) { return 'M' + f(tx - 2.3) + ' ' + f(y - 1.1) + ' L' + tx + ' ' + f(y) + ' L' + f(tx - 2.3) + ' ' + f(y + 1.1) + ' Q' + f(tx - 2.02) + ' ' + f(y + .6) + ' ' + f(tx - 2) + ' ' + f(y) + ' Q' + f(tx - 2.02) + ' ' + f(y - .6) + ' ' + f(tx - 2.3) + ' ' + f(y - 1.1) + 'Z'; }).join(' ');
        var shape = function (k) { return '<path d="' + d + '" fill="none" stroke="' + k + '" stroke-width=".66" stroke-linecap="round" stroke-linejoin="round"/><path d="' + heads + '" fill="' + k + '"/>'; };
        var rect = function (fill) { return '<rect x="0" y="0" width="20" height="' + f(H) + '" fill="' + fill + '"/>'; };
        defs.push('<mask id="' + id + 'm" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="' + f(H) + '">' + shape('#fff') + '</mask>');
        body.push(shape(c[0]) + '<g class="flow-in" mask="url(#' + id + 'm)"><g transform="translate(' + W + ' 0)">' + rect(sweep(band(c[1], .75), len, t0, t0 + 1.3, 7)) + rect(sweep(band('#fff', .8), len, t0 + .1, t0 + 1.4, 5)) + '</g></g>');
      };
      /* both verdicts join on the right and curve down to the middle of the next chart (bottom edge H); -x + y grows all the way,
       * so one diagonal sweep follows the whole shape */
      this.tie = function (ya, yb, H, t0) {
        var x0 = 95.4, x1 = 98.4, ym = H - 6.5, c = COLORS.tie, yt = H - .4, len = (x1 - 50 + yt - ya) / Math.SQRT2;
        var d = [ya, yb].map(function (y) { return 'M' + x0 + ' ' + f(y) + ' C' + f(x0 + 2) + ' ' + f(y) + ' ' + x1 + ' ' + f(y + 1) + ' ' + x1 + ' ' + f(y + 3.6); }).join(' ') +
          ' M' + x1 + ' ' + f(ya + 3.6) + ' V' + f(yb + 5) + ' C' + x1 + ' ' + f(ym - 2) + ' 91 ' + f(ym) + ' 80 ' + f(ym) + ' H60 C53 ' + f(ym) + ' 50 ' + f(ym + 1) + ' 50 ' + f(yt - 2);
        var head = 'M48.9 ' + f(yt - 2.3) + ' L50 ' + f(yt) + ' L51.1 ' + f(yt - 2.3) + ' Q50.6 ' + f(yt - 2.02) + ' 50 ' + f(yt - 2) + ' Q49.4 ' + f(yt - 2.02) + ' 48.9 ' + f(yt - 2.3) + 'Z';
        var shape = function (k) { return '<path d="' + d + '" fill="none" stroke="' + k + '" stroke-width=".66" stroke-linecap="round" stroke-linejoin="round"/><path d="' + head + '" fill="' + k + '"/>'; };
        var rect = function (fill) { return '<rect x="0" y="-60" width="' + f(len) + '" height="120" fill="' + fill + '"/>'; };
        defs.push('<mask id="' + id + 't" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="' + f(H) + '">' + shape('#fff') + '</mask>');
        body.push(shape(c[0]) + '<g class="flow-in" mask="url(#' + id + 't)"><g transform="translate(' + x1 + ' ' + f(ya) + ') rotate(135)">' + rect(sweep(band(c[1], .75), len, t0, t0 + 1.6, 13)) + rect(sweep(band('#fff', .85), len, t0 + .1, t0 + 1.7, 9)) + '</g></g>');
      };
      this.html = function (cls, w, h) { return '<svg class="' + cls + '" viewBox="0 0 ' + f(w) + ' ' + f(h) + '" aria-hidden="true"><defs>' + defs.join('') + '</defs>' + body.join('') + '</svg>'; };
    }

    var DOWN = '<svg class="rp-down" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 3 V22 M5 16 L12 24 L19 16"/></svg>';
    function face(sad) {
      return '<svg class="rp-face" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#ffd04a" stroke="#e0a11e" stroke-width="2"/><g fill="none" stroke="#4a3510" stroke-width="2.6" stroke-linecap="round">' +
        (sad ? '<path d="M16.5 34 Q24 26.5 31.5 34"/><path d="M11.5 15.5 L18 13 M36.5 15.5 L30 13"/>' : '<path d="M14.5 28 Q24 39 33.5 28"/>') +
        '</g><circle cx="17" cy="20.5" r="2.7" fill="#4a3510"/><circle cx="31" cy="20.5" r="2.7" fill="#4a3510"/></svg>';
    }
    function slot(cls, pos, src, alt, pill, label) {
      return '<figure class="' + cls + '"' + pos + '><div class="media" data-src="' + src + '" data-w="832" data-h="480" data-alt="' + alt + '"></div><figcaption class="f-pill ' + pill + '">' + label + '</figcaption></figure>';
    }

    /* the flow chart of one seed; `pick` is the plan that gets executed, or null when the two plans tied. t0: start in the cycle */
    function round(c, k, j, pick, t0, dur) {
      // when plan A is executed, its execution branch is drawn above the plans instead of below
      var ya = pick === 'a' ? 20.8 : 15, yb = ya + 18, ym = ya + 9, H = pick ? 55 : 59;
      var dr = new Drawing('rp' + k + '-' + j, dur), col = [c.bars[0][0], c.bars[1][0]], ys = [ym - 13.9, ym, ym + 13.9], i = W * 480 / 832 / 2;
      dr.trunk(ys, [ya, yb], H, t0 + .05);
      dr.arrow(MID, ya - 8.5, 90, 4.2, col[0], t0 + .5);
      dr.arrow(MID, yb + 8.5, -90, 4.2, col[1], t0 + .5);
      [ya, yb].forEach(function (y, n) {
        dr.arrow(EP1 + .6, y, 0, FU0 - EP1 - 1.2, col[n], t0 + 1.15);
        dr.arrow(FU1 + .6, y, 0, CN0 - FU1 - 1.2, col[n], t0 + 1.85);
        dr.arrow(CN1 + .6, y, 0, RE - CN1 - 1.2, col[n], t0 + 2.5);
      });
      var idmY = pick === 'a' ? 3.3 : yb + 13.8, exY = pick === 'a' ? 0 : yb + 8, pc = pick && col[pick === 'a' ? 0 : 1];
      if (pick === 'a') dr.arrow((FU0 + FU1) / 2, ya - FH / 2 - .6, -90, ya - FH / 2 - .6 - idmY - 6.9, pc, t0 + 3.2);
      if (pick === 'b') dr.arrow((FU0 + FU1) / 2, yb + 8.2, 90, 5.3, pc, t0 + 3.2);
      if (pick) dr.arrow(IDM1 + .6, idmY + 3.3, 0, EX0 - IDM1 - 1.2, pc, t0 + 3.8);

      if (!pick) dr.tie(ya, yb, H, t0 + 3.3);

      var html = dr.html('rp-arrows', 100, H);
      html += slot('rp-in', at(0, ys[0] - i, W), 'static/images/robot/planning_case' + k + '.jpg', 'Initial observation: two supports, a ' + col[0] + ' bar and a ' + col[1] + ' bar', 'pill-query', 'Initial Observation');
      c.bars.forEach(function (b, n) {
        html += slot('rp-in', at(0, ys[n + 1] - i, W), V + 'experience_' + b[0] + '_' + b[1] + '.mp4', 'Prior experience: the robot lifts the ' + b[0] + ' bar, which ' + (b[1] === 'soft' ? 'bends' : 'stays straight'), 'pill-exp', 'Prior Experience ' + (n + 1));
      });
      c.bars.forEach(function (b, n) {
        var y = n ? yb : ya, sad = c.seeds[j][n], s = COLORS[b[0]];
        html += '<div class="rp-plan" style="--c:' + s[0] + ';--c-ink:' + s[2] + ';--c-res:' + (s[3] || s[2]) + '">' +
          '<p class="rp-prompt' + (n ? '' : ' is-above') + '"' + at(MID - 9.5, n ? yb + 8.9 : ya - 9.15, 19) + '><b>Prompt ' + 'AB'[n] + ':</b> A robot picks up the <b class="word">' + b[0] + '</b> bar and places it across the two supports.</p>' + DOWN +
          '<div class="rp-box rp-ep"' + at(EP0, y - 3.8, EP1 - EP0, 7.6) + '>Experience Prompting</div>' + DOWN +
          slot('rp-fut', at(FU0, y - FH / 2, FU1 - FU0), V + 'case' + k + '/' + 'ab'[n] + (c.seeds.length > 1 ? '_sample' + (j + 1) : '') + '.mp4', 'Predicted future: the ' + b[0] + ' bar ' + (sad ? 'does not form a bridge' : 'rests across the supports'), 'pill-fut', 'Predicted Future') + DOWN +
          '<div class="rp-box rp-cnn"' + at(CN0, y - 2.7, CN1 - CN0, 5.4) + '>CNN</div>' + DOWN +
          '<div class="rp-res"' + at(RE - 1.2, y - 2.1, 8) + '>' + face(sad) + '<b>Bridge<br>' + (sad ? 'Collapsed' : 'Built') + '</b></div></div>';
      });
      if (pick) html += '<div class="rp-exec-part" style="--c:' + COLORS[pc][0] + '">' + DOWN + '<div class="rp-box rp-idm"' + at(IDM0, idmY, IDM1 - IDM0, 6.6) + '>Inverse Dynamics<br>Model</div>' + DOWN +
        slot('rp-exec', at(EX0, exY, EXW), V + 'case' + k + '/execution_2x.mp4', 'Real robot execution at double speed: the robot places the ' + pc + ' bar across the two supports', 'rp-pill-exec', 'Real Robot Execution').replace('</figure>', '<span class="rp-speed">2&times;</span></figure>') + '</div>';
      if (!pick) html += '<p class="rp-tie-text"' + at(56, yb + 15.8, 30) + '>Tied. Regenerate with a new seed.</p>';
      return '<div class="rp" style="--H:' + H + '">' + html + '</div>';
    }

    function build(panel, k) {
      var c = CASES[k - 1], two = c.seeds.length > 1, dur = two ? 10 : 5;
      var html = '';
      c.seeds.forEach(function (s, j) {
        var last = j === c.seeds.length - 1;
        if (two) html += '<p class="rp-seed">' + ['First', 'Second'][j] + ' seed</p>';
        html += round(c, k, j, last ? c.pick : null, j * 4.9, dur);
        if (!last) {  // narrow screens only: a straight arrow between the two charts
          var dr = new Drawing('rp' + k + '-t', dur);
          dr.arrow(1.2, .3, 90, 5, 'tie', 3.4);
          html += '<div class="rp-tie">' + dr.html('rp-tie-arrow', 2.4, 5.6) + '<p>Tied. Regenerate with a new seed.</p></div>';
        }
      });
      panel.innerHTML = html;
    }
    var bar = $('rb-tabs'), names = CASES.map(function (_, i) { return String(i + 1); });
    names.forEach(function (n) {
      var b = el('button', 'seg-btn', 'Case ' + n);
      b.type = 'button'; b.id = 'rb-tab-' + n; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'rb-panel-' + n);
      bar.appendChild(b);
      var p = el('div', 'rp-panel'); p.id = 'rb-panel-' + n; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); p.hidden = true;
      $('rb-panels').appendChild(p);
    });
    var showCase = makeTabs('rb-', names, function (n) {
      var p = $('rb-panel-' + n);
      if (!p.firstChild) build(p, +n);
      p.querySelectorAll('svg').forEach(function (s) { if (s.setCurrentTime) s.setCurrentTime(0); });  // restart the flow, all seeds in step
    });
    showCase(0);
  })();

  /* ================================================================ single reference */
  (function single() {
    var items = DEMOS.single, grid = $('s-icons'), video = $('s-video'), cap = $('s-cap'), samples = $('s-samples'), refsBox = $('s-refs');
    var cur = -1, buttons = [], refUI = null;

    function showSample(k, n) {
      var it = items[cur], r = it.refs[k];
      playTarget(video, r.outputs[n], it.start);
      Array.prototype.forEach.call(samples.children, function (b, i) { b.classList.toggle('is-on', i === n); });
    }
    function pickRef(k) {
      var it = items[cur], r = it.refs[k];
      refUI.mark(k);
      samples.innerHTML = '';
      if (r.outputs.length > 1) r.outputs.forEach(function (t, n) {
        var b = el('button', 'sample', 'Sample ' + (n + 1)); b.type = 'button';
        b.addEventListener('click', function () { showSample(k, n); });
        samples.appendChild(b);
      });
      prefetch(r.outputs);
      showSample(k, 0);
    }
    function pickObject(i) {
      if (i === cur) return;
      if (cur >= 0) { buttons[cur].classList.remove('sel'); buttons[cur].setAttribute('aria-pressed', 'false'); }
      cur = i;
      var it = items[i];
      cap.innerHTML = 'Prompt: &ldquo;' + it.prompt + '&rdquo;';
      buttons[i].classList.add('sel'); buttons[i].setAttribute('aria-pressed', 'true');
      $('s-ref-hint').textContent = it.refs.length > 1 ? 'Choose the reference video that shows its physical property.' : 'The reference video that shows its physical property.';
      refUI = buildRefs(refsBox, it.refs, pickRef);
      prefetch(it.refs.map(function (r) { return r.outputs[0]; }));
      pickRef(0);
    }
    items.forEach(function (it, i) {
      var b = iconButton({ name: it.name, icon: it.start }); b.addEventListener('click', function () { pickObject(i); });
      buttons.push(b); grid.appendChild(b);
    });
    watch(video);
    whenNear($('demo'), function () { pickObject(0); });  // do not load the demo's clips until the reader gets there
  })();

  /* ================================================================ multi reference */
  multiReady = (function multi() {
    var scenes = DEMOS.multi.scenes, ids = Object.keys(scenes), objs = {}, grid = $('m-scenes');
    var video = $('m-video'), cap = $('m-cap'), sideBox = [$('m-left'), $('m-right')];
    var cur = -1, refSel = [0, 0], buttons = [];
    DEMOS.multi.objects.forEach(function (o) { objs[o.id] = o; });
    /* the two objects of a scene, in the order of its combo keys: left side first */
    function pair(i) { return scenes[ids[i]].objects.map(function (id) { return objs[id]; }); }

    function paintSide(k, o) {
      var box = sideBox[k], refs = el('div', 'refs');
      box.innerHTML = '';
      box.appendChild(el('div', 'side-head', '<img alt="" src="' + o.icon + '"><span>' + o.name + '</span>'));
      box.appendChild(refs);
      var ui = buildRefs(refs, o.refs, function (r) { refSel[k] = r; ui.mark(r); paintTarget(); });
      ui.mark(refSel[k]);
    }

    function paintTarget() {
      var scene = scenes[ids[cur]], key = pair(cur).map(function (o, k) { return o.refs[refSel[k]].id; }).join('|');
      cap.innerHTML = 'Prompt: &ldquo;' + scene.prompt + '&rdquo;';
      playTarget(video, scene.combos[key].video, scene.start);
      prefetch(Object.keys(scene.combos).map(function (c) { return scene.combos[c].video; }));
    }

    function pickScene(i) {
      if (i === cur) return;
      if (cur >= 0) { buttons[cur].classList.remove('sel'); buttons[cur].setAttribute('aria-pressed', 'false'); }
      cur = i; refSel = [0, 0];
      buttons[i].classList.add('sel'); buttons[i].setAttribute('aria-pressed', 'true');
      pair(i).forEach(function (o, k) { paintSide(k, o); });
      paintTarget();
    }

    ids.forEach(function (id, i) {
      var b = iconButton({ name: pair(i).map(function (o) { return o.name; }).join(' + '), icon: scenes[id].start });
      b.addEventListener('click', function () { pickScene(i); });
      buttons.push(b); grid.appendChild(b);
    });
    watch(video);
    return function () { pickScene(0); };  // start with one scene so a generated clip plays right away
  })();

  /* ---------------------------------------------------------------- bibtex */
  var copy = $('copy-bib');
  if (copy) copy.addEventListener('click', function () {
    var t = $('bib').textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 1600); },
      function () { var r = document.createRange(); r.selectNodeContents($('bib')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  });
})();
