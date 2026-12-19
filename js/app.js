/* Taube TV - vanilla JS, ES5-compatible. No frameworks. */
(function () {
  'use strict';

  var CATS = [
    { id: 'az', icon: '🇦🇿', name: 'AZƏRBAYCAN', short: 'AZ' },
    { id: 'tr', icon: '🇹🇷', name: 'TÜRKİYƏ', short: 'TR' },
    { id: 'ru', icon: '🇷🇺', name: 'RUSİYA', short: 'RU' },
    { id: 'world', icon: '🌍', name: 'NATIONAL GEOGRAPHIC & DISCOVERY', short: 'Dünya' }
  ];
  var LS = { fav: 'ttv_fav', recent: 'ttv_recent' };

  var $ = function (id) { return document.getElementById(id); };
  var channels = [];
  var screen = 'home';
  var prevScreen = 'home';
  var current = null;
  var hls = null;
  var loadTimer = null;
  var osdTimer = null;
  var gridMode = null;

  /* ---------- storage ---------- */
  function load(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function isFav(id) { return load(LS.fav).indexOf(id) >= 0; }
  function toggleFav(id) {
    var f = load(LS.fav), i = f.indexOf(id);
    if (i >= 0) f.splice(i, 1); else f.push(id);
    save(LS.fav, f);
  }
  function pushRecent(id) {
    var r = load(LS.recent).filter(function (x) { return x !== id; });
    r.unshift(id);
    save(LS.recent, r.slice(0, 12));
  }
  function byId(id) { for (var i = 0; i < channels.length; i++) if (channels[i].id === id) return channels[i]; return null; }

  /* ---------- screens ---------- */
  function show(name) {
    ['home', 'grid', 'player'].forEach(function (s) { $(s).classList.toggle('hidden', s !== name); });
    prevScreen = screen; screen = name;
    if (name === 'home') focusFirst($('cards'));
  }
  function focusFirst(root) { var el = root.querySelector('.f'); if (el) el.focus(); }

  function buildHome() {
    var h = '';
    CATS.forEach(function (c) {
      var n = channels.filter(function (x) { return x.cat === c.id; }).length;
      h += '<div class="card f" tabindex="0" data-cat="' + c.id + '" data-c="' + c.id + '">' +
        '<div class="big">' + c.icon + '</div>' + c.name + '<small>' + n + ' kanal</small></div>';
    });
    $('cards').innerHTML = h;
  }

  function openGrid(title, list, mode) {
    gridMode = mode;
    $('gridTitle').textContent = title;
    $('gridCount').textContent = list.length + ' kanal';
    var h = '', lastSec = null;
    list = list.map(function (c, i) { return [c, i]; }).sort(function (a, b) {
      var d = (RANK[a[0].status] || 0) - (RANK[b[0].status] || 0); return d || a[1] - b[1];
    }).map(function (x) { return x[0]; });
    if (!list.length) h = '<p class="st" style="grid-column:1/-1">Burada hələ heç nə yoxdur.</p>';
    list.forEach(function (c) {
      if (c.section && c.section !== lastSec) { h += '<div class="sec">' + esc(c.section) + '</div>'; lastSec = c.section; }
      var st = statusOf(c);
      h += '<div class="chan f" tabindex="0" data-id="' + c.id + '">' +
        '<div class="logo">' + logoHtml(c) + '</div><div class="n">' + esc(c.name) + (isFav(c.id) ? ' ★' : '') +
        '</div><div class="st ' + st.cls + '">' + st.txt + '</div></div>';
    });
    $('chanGrid').innerHTML = h;
    var t = '';
    CATS.forEach(function (c) { t += '<button class="btn f tab' + (c.id === mode ? ' active' : '') + '" data-cat="' + c.id + '">' + c.icon + ' ' + c.short + '</button>'; });
    $('tabs').innerHTML = t;
    show('grid');
    focusFirst($('chanGrid'));
  }

  var RANK = { VERIFIED: 0, PAGE: 1, UNAVAILABLE: 2 };
  function statusOf(c) {
    var s = RANK[c.status] === undefined ? 'UNAVAILABLE' : c.status;
    return { cls: s, txt: '<span class="badge ' + s + '">' + s + '</span>' };
  }
  function logoHtml(c) {
    if (c.logo) return '<img loading="lazy" alt="" src="' + esc(c.logo) + '" onerror="this.parentNode.textContent=\'' + esc(initials(c.name)) + '\'">';
    return esc(initials(c.name));
  }
  function initials(n) { return n.replace(/[^A-Za-zА-Яа-яƏəİıÖöÜüÇçŞşĞğ0-9 ]/g, '').split(' ').slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }

  /* ---------- player ---------- */
  function destroyPlayer() {
    clearTimeout(loadTimer);
    var v = $('video');
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    try { v.pause(); } catch (e) {}
    v.onplaying = v.onerror = v.onwaiting = v.onstalled = null;
    v.removeAttribute('src');
    try { v.load(); } catch (e) {}
  }

  function play(c) {
    destroyPlayer();
    current = c;
    pushRecent(c.id);
    var directPage = !c.live && c.status === 'PAGE' && c.page && !c.yt;
    if (directPage && getMode() !== 'frame') return gotoExternal(c.page);
    show('player');
    $('osdName').textContent = c.name;
    updFavBtn();
    showOsd();
    $('error').classList.add('hidden');
    $('loader').classList.add('hidden');
    hideFrame();
    if (c.live) return playHls(c);
    if (directPage) { $('pagebox').classList.add('hidden'); return openFrame(c.page); }
    showPageBox(c);
  }

  function enterFs() {
    var el = $('player'), d = document, req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (d.fullscreenElement || d.webkitFullscreenElement || !req) return;
    try { var p = req.call(el); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }

  function playHls(c) {
    enterFs();
    $('pagebox').classList.add('hidden');
    $('loader').classList.remove('hidden');
    var v = $('video');
    v.onplaying = function () { clearTimeout(loadTimer); $('loader').classList.add('hidden'); $('error').classList.add('hidden'); };
    v.onerror = function () { fail('Video xətası (codec/CORS/şəbəkə).'); };
    loadTimer = setTimeout(function () { fail('Yayım 15 saniyə ərzində açılmadı.'); }, 15000);
    var native = v.canPlayType('application/vnd.apple.mpegurl');
    if (native) {
      v.src = c.live;
      safePlay(v);
    } else if (window.Hls && window.Hls.isSupported()) {
      hls = new window.Hls({ maxBufferLength: 20, maxMaxBufferLength: 30, backBufferLength: 10, enableWorker: true });
      hls.on(window.Hls.Events.ERROR, function (e, d) { if (d.fatal) fail('HLS xətası: ' + d.details); });
      hls.loadSource(c.live);
      hls.attachMedia(v);
      hls.on(window.Hls.Events.MANIFEST_PARSED, function () { safePlay(v); });
    } else {
      fail('Bu brauzer HLS dəstəkləmir.');
    }
  }

  /* PAGE / UNAVAILABLE: no verified direct stream */
  function showPageBox(c) {
    $('pbName').textContent = c.name;
    var msg = c.note || '';
    if (c.status === 'PAGE') msg = 'Birbaşa stream təsdiqlənməyib. ' + msg;
    $('pbMsg').textContent = msg;
    $('bGo').classList.toggle('hidden', !c.page);
    $('bFrame').classList.toggle('hidden', !c.page);
    $('bAlt').classList.toggle('hidden', !c.alt);
    $('bYt').classList.toggle('hidden', !c.yt);
    $('bSite').classList.toggle('hidden', !c.site);
    $('pagebox').classList.remove('hidden');
    $('osd').classList.add('off');
    var b = $('pagebox').querySelector('.f:not(.hidden)'); if (b) b.focus();
  }
  function hideFrame() {
    var f = $('frame'); f.classList.add('hidden');
    try { f.src = 'about:blank'; } catch (e) {}
    $('osd').classList.remove('pin');
  }
  /* Open mode: tab (new tab, closing it returns here), same (full navigation), frame (iframe with Geri bar) */
  var MODES = ['tab', 'same', 'frame'];
  var MODE_TXT = { tab: 'Yeni tab', same: 'Eyni səhifə', frame: 'Pəncərə (iframe)' };
  function getMode() { try { var m = localStorage.getItem('ttv_mode'); if (MODES.indexOf(m) >= 0) return m; } catch (e) {} return 'tab'; }
  function setModeBtn() { var b = $('modeBtn'); if (b) b.textContent = '⚙ Açılış: ' + MODE_TXT[getMode()]; }
  function cycleMode() { var i = (MODES.indexOf(getMode()) + 1) % MODES.length; try { localStorage.setItem('ttv_mode', MODES[i]); } catch (e) {} setModeBtn(); }
  function gotoExternal(url) {
    var m = getMode();
    if (m === 'frame' && screen === 'player') return openFrame(url);
    try { sessionStorage.setItem('ttv_ret', JSON.stringify({ id: current && current.id })); } catch (e) {}
    if (m === 'tab') {
      var w = null;
      try { w = window.open(url, '_blank'); } catch (e) {}
      if (w) return;
    }
    window.location.href = url;
  }
  /* iframe mode (experimental): many sites send X-Frame-Options and refuse to load. */
  function openFrame(url) {
    var f = $('frame');
    $('pagebox').classList.add('hidden');
    f.classList.remove('hidden');
    f.src = url;
    var o = $('osd'); o.classList.remove('off'); o.classList.add('pin');
    var b = $('osd').querySelector('[data-act=back]'); if (b) b.focus();
  }

  function safePlay(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  function fail(msg) {
    clearTimeout(loadTimer);
    $('loader').classList.add('hidden');
    $('errMsg').textContent = msg;
    $('pageBtn').classList.toggle('hidden', !(current && current.page));
    $('error').classList.remove('hidden');
    var b = $('error').querySelector('.f'); if (b) b.focus();
  }

  function showOsd() {
    $('osd').classList.remove('off');
    clearTimeout(osdTimer);
    osdTimer = setTimeout(function () {
      if (!$('error').classList.contains('hidden') || $('osd').classList.contains('pin') || !$('pagebox').classList.contains('hidden')) return;
      $('osd').classList.add('off');
    }, 5000);
  }

  function updFavBtn() { $('favBtn').textContent = current && isFav(current.id) ? '★' : '☆'; }

  function toggleFs() {
    var el = $('player'), d = document;
    var inFs = d.fullscreenElement || d.webkitFullscreenElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    var ex = d.exitFullscreen || d.webkitExitFullscreen;
    try {
      if (!inFs && req) { var p = req.call(el); if (p && p.catch) p.catch(function () {}); }
      else if (inFs && ex) ex.call(d);
    } catch (e) {}
    /* Fallback: #player is already position:absolute inset:0 = full viewport. */
  }

  function leavePlayer() {
    destroyPlayer();
    $('loader').classList.add('hidden');
    $('error').classList.add('hidden');
    $('pagebox').classList.add('hidden');
    hideFrame();
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (e) {}
    current = null;
    if (prevScreen === 'grid') show('grid'); else show('home');
    if (screen === 'grid') focusFirst($('chanGrid'));
  }

  /* ---------- actions ---------- */
  function onAct(a) {
    if (a === 'back') { goBack(); }
    else if (a === 'retry' && current) play(current);
    else if (a === 'fav' && current) { toggleFav(current.id); updFavBtn(); }
    else if (a === 'fs') toggleFs();
    else if (a === 'openpage' && current && current.page) gotoExternal(current.page);
    else if (a === 'gopage' && current && current.page) gotoExternal(current.page);
    else if (a === 'iframe' && current && current.page) openFrame(current.page);
    else if (a === 'mode') cycleMode();
    else if (a === 'goyt' && current && current.yt) gotoExternal(current.yt);
    else if (a === 'goalt' && current && current.alt) gotoExternal(current.alt);
    else if (a === 'gosite' && current && current.site) gotoExternal(current.site);
    else if (a === 'favs') openGrid('★ Favoritlər', load(LS.fav).map(byId).filter(Boolean), 'favs');
    else if (a === 'recent') openGrid('⟲ Son baxılan', load(LS.recent).map(byId).filter(Boolean), 'recent');
    else if (a === 'search') {
      var q = window.prompt('Kanal axtar:', '');
      if (q) {
        q = q.toLowerCase();
        openGrid('Axtarış: ' + q, channels.filter(function (c) { return c.name.toLowerCase().indexOf(q) >= 0; }), 'search');
      }
    }
  }

  function goBack() {
    if (screen === 'player') leavePlayer();
    else if (screen === 'grid') show('home');
  }

  function activate(el) {
    if (!el) return;
    if (el.getAttribute('data-act')) onAct(el.getAttribute('data-act'));
    else if (el.getAttribute('data-cat')) {
      var id = el.getAttribute('data-cat'), cat = CATS.filter(function (c) { return c.id === id; })[0];
      var list = channels.filter(function (c) { return c.cat === id; });
      var fromTab = el.classList.contains('tab');
      openGrid(cat.icon + ' ' + cat.name, list, id);
      if (fromTab) { var nt = $('tabs').querySelector('[data-cat="' + id + '"]'); if (nt) nt.focus(); }
    } else if (el.getAttribute('data-id')) {
      var c = byId(el.getAttribute('data-id'));
      if (c) play(c);
    }
  }

  /* ---------- spatial D-pad navigation ---------- */
  function move(dir) {
    var root = screen === 'home' ? $('home') : screen === 'grid' ? $('grid') : visiblePlayerRoot();
    var els = Array.prototype.slice.call(root.querySelectorAll('.f')).filter(function (e) { return e.offsetParent !== null; });
    var cur = document.activeElement;
    if (els.indexOf(cur) < 0) { if (els[0]) els[0].focus(); return; }
    var r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, best = null, bs = 1e12;
    els.forEach(function (e) {
      if (e === cur) return;
      var b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, dx = x - cx, dy = y - cy, ok, prim, sec;
      if (dir === 'L') { ok = dx < -2; prim = -dx; sec = Math.abs(dy); }
      else if (dir === 'R') { ok = dx > 2; prim = dx; sec = Math.abs(dy); }
      else if (dir === 'U') { ok = dy < -2; prim = -dy; sec = Math.abs(dx); }
      else { ok = dy > 2; prim = dy; sec = Math.abs(dx); }
      if (!ok) return;
      var s = prim + sec * 2.5;
      if (s < bs) { bs = s; best = e; }
    });
    if (best) { best.focus(); if (best.scrollIntoView) best.scrollIntoView({ block: 'nearest' }); }
  }
  function visiblePlayerRoot() { if (!$('pagebox').classList.contains('hidden')) return $('pagebox'); return $('error').classList.contains('hidden') ? $('osd') : $('player'); }

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode, key = e.key;
    var back = k === 4 || k === 8 || k === 27 || k === 461 || k === 10009 || key === 'Escape' || key === 'GoBack' || key === 'BrowserBack';
    if (back) { e.preventDefault(); goBack(); return; }
    if (screen === 'player') showOsd();
    if (k === 37 || key === 'ArrowLeft') { e.preventDefault(); move('L'); }
    else if (k === 39 || key === 'ArrowRight') { e.preventDefault(); move('R'); }
    else if (k === 38 || key === 'ArrowUp') { e.preventDefault(); move('U'); }
    else if (k === 40 || key === 'ArrowDown') { e.preventDefault(); move('D'); }
    else if (k === 13 || k === 23 || key === 'Enter') { e.preventDefault(); activate(document.activeElement); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target; while (t && t !== document && !t.classList.contains('f')) t = t.parentNode;
    if (t && t.classList) activate(t);
  });

  /* ---------- clock + boot ---------- */
  function tick() { var d = new Date(); $('clock').textContent = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  setInterval(tick, 30000); tick();

  function boot() {
    var x = new XMLHttpRequest();
    x.open('GET', 'data/channels.json?v=' + Date.now());
    x.timeout = 10000;
    x.onload = function () {
      try { channels = JSON.parse(x.responseText).channels; } catch (e) { channels = []; }
      buildHome(); setModeBtn(); show('home'); restoreReturn();
    };
    x.onerror = x.ontimeout = function () { channels = []; buildHome(); show('home'); };
    x.send();
  }

  /* hls.js is loaded lazily, only when native HLS is unavailable */
  (function () {
    var v = document.createElement('video');
    if (!v.canPlayType('application/vnd.apple.mpegurl')) {
      var s = document.createElement('script'); s.src = 'js/vendor/hls.light.min.js'; document.head.appendChild(s);
    }
  })();

  function restoreReturn() {
    var r = null;
    try { r = JSON.parse(sessionStorage.getItem('ttv_ret')); sessionStorage.removeItem('ttv_ret'); } catch (e) {}
    var c = r && r.id ? byId(r.id) : null;
    if (c) { var list = channels.filter(function (x) { return x.cat === c.cat; }); openGrid(c.name, list, c.cat); }
  }
  /* bfcache / back from external site */
  window.addEventListener('pageshow', function (e) { if (e.persisted) { destroyPlayer(); show('home'); } });

  boot();
})();
