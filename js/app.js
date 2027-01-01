/* Taube TV - single-screen UI. Vanilla JS, no frameworks. */
(function () {
  'use strict';

  var CATS = [
    { id: 'fav', icon: '★', name: 'SEVİMLİLƏR' },
    { id: 'az', icon: '🇦🇿', name: 'AZƏRBAYCAN' },
    { id: 'tr', icon: '🇹🇷', name: 'TÜRKİYƏ' },
    { id: 'ru', icon: '🇷🇺', name: 'RUSİYA' },
    { id: 'world', icon: '🌍', name: 'NATIONAL GEOGRAPHIC & DISCOVERY' }
  ];
  var RANK = { VERIFIED: 0, PAGE: 1, UNAVAILABLE: 2 };
  var LS_LAST = 'ttv_last', LS_FAV = 'ttv_favs';

  var $ = function (id) { return document.getElementById(id); };
  var all = [];           // all channels from channels.json
  var favs = [];          // favorite channel ids (localStorage)
  var health = {};        // data/health.json results by channel id
  var list = [];          // flat, ordered: [{ch, cat}]
  var secStarts = [];     // item index where each section starts
  var cur = -1;
  var hls = null, stallTimer = null, loadTimer = null, frameTimer = null, toastTimer = null;
  var menuOpen = false;

  var VER = 'v38';
  var lastChoose = 0, lastChooseIdx = -1;
  function dbg(t) { var d = document.getElementById('dbg'); if (d) d.textContent = VER + ' | ' + t; }
  window.onerror = function (m, src, ln, col) { dbg('XƏTA: ' + m + ' @' + String(src || '').split('/').pop() + ':' + ln + ':' + col); return false; };
  function choose(i) {
    var now = new Date().getTime();
    if (i === lastChooseIdx && now - lastChoose < 600) return;   /* click + key + mouseup of one press: take the first */
    lastChoose = now; lastChooseIdx = i;
    closeMenu();
    try { select(i); } catch (err) { toast('Xəta: ' + err.message, 8000); dbg('XƏTA select: ' + err.message); }
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function isFav(id) { return favs.indexOf(id) >= 0; }
  function loadFavs() { try { favs = JSON.parse(lsGet(LS_FAV) || '[]') || []; } catch (e) { favs = []; } if (!(favs instanceof Array)) favs = []; }
  function saveFavs() { lsSet(LS_FAV, JSON.stringify(favs)); }
  function isDown(c) { var h = health[c.id]; return !!(h && h.fails >= 2); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }

  /* ---------- data ---------- */
  function buildList(channels) {
    list = []; secStarts = [];
    CATS.forEach(function (cat) {
      var items = channels.map(function (c, i) { return [c, i]; }).filter(function (x) { return cat.id === 'fav' ? isFav(x[0].id) : x[0].cat === cat.id; });
      if (cat.id === 'fav') {   /* favorites keep the order in which they were added */
        items.sort(function (a, b) { return favs.indexOf(a[0].id) - favs.indexOf(b[0].id); });
        items.forEach(function (x) { list.push({ ch: x[0], cat: cat }); });
        if (items.length) secStarts.push(list.length - items.length);
        return;
      }
      var secOrder = [];
      items.forEach(function (x) { var k = x[0].section || ''; if (secOrder.indexOf(k) < 0) secOrder.push(k); });
      items.sort(function (a, b) {
        var so = secOrder.indexOf(a[0].section || '') - secOrder.indexOf(b[0].section || '');
        if (so) return so;
        var d = (RANK[a[0].status] === undefined ? 2 : RANK[a[0].status]) - (RANK[b[0].status] === undefined ? 2 : RANK[b[0].status]);
        return d || a[1] - b[1];
      });
      if (!items.length) return;
      secStarts.push(list.length);
      items.forEach(function (x) { list.push({ ch: x[0], cat: cat }); });
    });
  }

  function kind(c) { return c.live ? 'hls' : (c.page ? 'page' : 'none'); }
  function kindTxt(c) { return c.live ? 'HLS' : (c.page ? 'Səhifə' : 'Yoxdur'); }

  function renderMenu() {
    var h = '', last = null, lastSub = null;
    list.forEach(function (it, i) {
      if (it.cat.id !== last) { h += '<div class="sec">' + it.cat.icon + ' ' + it.cat.name + '</div>'; last = it.cat.id; lastSub = null; }
      var sub = it.cat.id === 'fav' ? '' : (it.ch.section || '');
      if (sub && sub !== lastSub) h += '<div class="sub">' + esc(sub) + '</div>';
      lastSub = sub;
      var down = isDown(it.ch);
      var fv = isFav(it.ch.id);
      h += '<div class="rw"><button class="item f' + (down ? ' down' : '') + '" data-i="' + i + '"><span class="nm">' + esc(it.ch.name) + '</span><span class="tg ' + (down ? 'off' : kind(it.ch)) + '">' + (down ? 'Offline?' : kindTxt(it.ch)) + '</span></button>' +
           '<button class="fv f' + (fv ? ' on' : '') + '" data-fav="' + i + '" tabindex="-1" title="' + (fv ? 'Sevimlilərdən çıxar' : 'Sevimlilərə əlavə et') + '">' + (fv ? '★' : '☆') + '</button></div>';
    });
    $('panel').innerHTML = '<div class="hint">Sevimli: sağ ▶ ilə ☆-ə keçin, OK basın (və ya sarı düymə). Bölmələr arası keçid: CH+ / CH−</div>' + (h || '<p>Kanal yoxdur.</p>');
  }

  /* ---------- auto-hide: after 15 s the channel name slides away, only the clock stays ---------- */
  var idleTimer = null, IDLE_MS = 15000;
  function showPanel() {
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (menuOpen) { showPanel(); return; }
      document.body.classList.add('idle');
    }, IDLE_MS);
  }

  /* ---------- bar / menu / toast ---------- */
  function infoVisible() { return !$('info').classList.contains('hidden'); }
  function showBar() {}   /* bar is permanent */

  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, ms || 4000);
  }

  function openMenu() {
    menuOpen = true;
    $('menu').classList.remove('hidden');
    var items = $('panel').querySelectorAll('.item');
    var el = items[cur >= 0 ? cur : 0];
    if (el) { el.focus(); if (el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }
  }
  function closeMenu() {
    menuOpen = false;
    showPanel();
    $('menu').classList.add('hidden');
    $('chBtn').focus();
  }

  /* ---------- playback ---------- */
  function stop() {
    clearTimeout(loadTimer); clearTimeout(frameTimer); clearInterval(stallTimer);
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    var v = $('video');
    try { v.pause(); } catch (e) {}
    v.onplaying = v.onerror = null;
    v.removeAttribute('src');
    try { v.load(); } catch (e) {}
    v.classList.add('hidden');
    var st = $('stage');
    while (st.firstChild) {
      var f = st.firstChild;
      try { f.onload = null; f.src = 'about:blank'; } catch (e) {}
      st.removeChild(f);
    }
    $('loader').classList.add('hidden');
    $('info').classList.add('hidden');
  }

  function select(i, keep) {
    if (i < 0 || i >= list.length) return;
    cur = i;
    showPanel();
    var c = list[i].ch;
    if (!keep) { c._i = 0; c._nat = false; c._st = 0; }   /* explicit choice: start from the main link again */
    lsSet(LS_LAST, c.id);
    stop();
    $('chName').textContent = c.name;
    var tg = $('tag'); tg.textContent = kindTxt(c); tg.className = 'tag ' + kind(c);
    $('ytBtn').classList.toggle('hidden', !c.yt);
    var items = $('panel').querySelectorAll('.item');
    for (var k = 0; k < items.length; k++) items[k].classList.toggle('cur', k === i);

    if (c.live) playHls(c);
    else if (c.page) playFrame(c);
    else showInfo(c);
    $('chBtn').focus();
  }
  function step(d) {
    if (!list.length) return;
    var inFav = cur >= 0 && list[cur].cat.id === 'fav', n = cur, guard = list.length;
    do { n = (n + d + list.length) % list.length; guard--; } while (guard > 0 && (list[n].cat.id === 'fav') !== inFav);
    if (guard <= 0 && (list[n].cat.id === 'fav') !== inFav) return;
    select(n);
    toast(list[n].ch.name, 1800);
  }

  function playFrame(c) {
    var f = document.createElement('iframe');
    f.setAttribute('allow', 'autoplay; fullscreen; encrypted-media');
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('tabindex', '-1');
    /* sandbox without allow-top-navigation: embedded site cannot replace our UI (frame-busting). ATV is exempt (works as-is). */
    if (!c.nosandbox) f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation');
    $('loader').classList.remove('hidden');
    f.onload = function () {
      clearTimeout(frameTimer);
      $('loader').classList.add('hidden');
      try { window.focus(); $('chBtn').focus(); } catch (e) {}   /* keep remote keys in our UI */
      toast('Səhifədəki «Canlı» düyməsini seçin', 5000);
    };
    frameTimer = setTimeout(function () {
      $('loader').classList.add('hidden');
      toast('Səhifə cavab vermir. Başqa kanal seçin.', 8000);
    }, 12000);
    $('stage').appendChild(f);
    f.src = c.page;
  }

  function srcs(c) { return [c.live].concat(c.live2 ? (c.live2 instanceof Array ? c.live2 : [c.live2]) : []); }
  function hasNext(c) { return (c._i || 0) + 1 < srcs(c).length; }
  function nextSrc(c, why) {
    c._i = (c._i || 0) + 1; c._nat = false; c._st = 0;
    toast(why + ' Ehtiyat linkə keçilir (' + (c._i + 1) + '/' + srcs(c).length + ')…', 3500);
    var k = cur; setTimeout(function () { if (k === cur) select(k, true); }, 300);
  }

  function playHls(c) {
    var url = srcs(c)[c._i || 0];
    var v = $('video');
    v.classList.remove('hidden');
    $('loader').classList.remove('hidden');
    v.onplaying = function () { clearTimeout(loadTimer); $('loader').classList.add('hidden'); };
    /* stall watchdog: if playback position does not advance for ~3 s, rebuild the player from scratch */
    var lastT = -1, stuck = 0;
    clearInterval(stallTimer);
    stallTimer = setInterval(function () {
      if (v.classList.contains('hidden') || v.currentTime === 0) return;   /* not started yet: loadTimer handles it */
      if (v.currentTime === lastT) {
        if (++stuck >= 3) {
          stuck = 0; clearInterval(stallTimer);
          c._st = (c._st || 0) + 1;
          if (c._st >= 2 && hasNext(c)) { nextSrc(c, 'Yayım təkrar donur.'); return; }
          toast('Yayım donub, yenidən qoşulur…', 3000);
          var k = cur; setTimeout(function () { if (k === cur) select(k, true); }, 200);
        }
      } else { stuck = 0; lastT = v.currentTime; }
    }, 1000);
    v.onerror = function () { fail(c, 'Video xətası (codec/CORS/şəbəkə).'); };
    loadTimer = setTimeout(function () { fail(c, 'Yayım 15 saniyə ərzində açılmadı.'); }, 15000);
    var nativeOk = !!v.canPlayType('application/vnd.apple.mpegurl');
    function playNative() { v.src = url; safePlay(v); }
    function playJs() {
      /* hls.js lets us cap the rendition: this TV's hardware decoder fails on 1080p H.264 (MediaCodec error 4003) */
      var maxH = c.maxh || 720;
      hls = new window.Hls({ maxBufferLength: 20, maxMaxBufferLength: 30, backBufferLength: 10 });
      hls.on(window.Hls.Events.ERROR, function (e, d) {
        if (!d.fatal) return;
        if (nativeOk && !c._nat) { c._nat = true; try { hls.destroy(); } catch (x) {} hls = null; playNative(); return; }
        fail(c, 'HLS xətası: ' + d.details);
      });
      hls.on(window.Hls.Events.MANIFEST_PARSED, function (ev, data) {
        var lv = data.levels || [], best = -1, i;
        for (i = 0; i < lv.length; i++) { if (lv[i].height && lv[i].height <= maxH && (best < 0 || lv[i].bitrate > lv[best].bitrate)) best = i; }
        if (best < 0) { best = 0; for (i = 1; i < lv.length; i++) { if (lv[i].height && lv[i].height < (lv[best].height || 99999)) best = i; } }
        if (lv.length > 1) { hls.autoLevelCapping = best; hls.startLevel = best; hls.currentLevel = best; }
        safePlay(v);
      });
      hls.loadSource(url);
      hls.attachMedia(v);
    }
    function go(tries) {
      if (window.Hls && window.Hls.isSupported() && !c.native) return playJs();
      if (!window.Hls && hlsLoading && tries < 12) return setTimeout(function () { go(tries + 1); }, 250);
      if (nativeOk) return playNative();
      fail(c, 'Bu brauzer HLS dəstəkləmir.');
    }
    go(0);
  }
  function safePlay(v) {
    var p = v.play();
    if (p && p.catch) p.catch(function () { try { v.muted = true; v.play(); toast('Səs avtomatik söndürüldü, pultdan səsi açın', 4000); } catch (e) {} });
  }

  function fail(c, msg) {
    var keepIdx = cur;
    stop();
    if (keepIdx !== cur) return;
    if (c.live && hasNext(c)) { nextSrc(c, msg); return; }
    c._i = 0;
    showInfo(c, msg, true);
  }

  function showInfo(c, msg, retry) {
    $('infoTitle').textContent = c.name;
    $('infoMsg').textContent = msg || c.note || 'Bu kanal üçün etibarlı yayım mənbəyi yoxdur.';
    var h = '';
    if (retry) h += '<button class="btn f" data-act="retry">↻ Yenidən cəhd</button>';
    if (c.alt) h += '<button class="btn f" data-act="alt">▶ Rəsmi pulsuz məzmun</button>';
    if (c.page) h += '<button class="btn f" data-act="open">↗ Rəsmi səhifəni aç</button>';
    h += '<button class="btn f" data-act="menu">☰ Başqa kanal</button>';
    $('infoBtns').innerHTML = h;
    $('info').classList.remove('hidden');
  }

  /* ---------- favorites ---------- */
  function toggleFav(id, fromIdx, onStar) {
    if (!id) return;
    var was = isFav(id), curId = cur >= 0 ? list[cur].ch.id : null;
    var curFav = cur >= 0 && list[cur].cat.id === 'fav', wasInFavSec = fromIdx >= 0 && list[fromIdx] && list[fromIdx].cat.id === 'fav';
    if (was) favs.splice(favs.indexOf(id), 1); else favs.push(id);
    saveFavs();
    buildList(all); renderMenu();
    /* keep the playing channel selected (same copy if it still exists) */
    var idx = -1, any = -1;
    list.forEach(function (it, i) { if (it.ch.id === curId) { any = i; if ((it.cat.id === 'fav') === curFav) idx = i; } });
    cur = idx >= 0 ? idx : any;
    var items = menuItems(), k;
    for (k = 0; k < items.length; k++) items[k].classList.toggle('cur', k === cur);
    toast(was ? 'Sevimlilərdən çıxarıldı' : '★ Sevimlilərə əlavə edildi', 1800);
    if (menuOpen) {   /* keep the focus where the user was */
      var f = -1;
      if (wasInFavSec && was && favs.length) f = Math.min(fromIdx, favs.length - 1);
      else list.forEach(function (it, i) { if (f < 0 && it.ch.id === id && it.cat.id !== 'fav') f = i; });
      var its = menuItems(), tg = its[f];
      if (tg && onStar && tg.nextSibling) tg = tg.nextSibling;
      if (tg) { tg.focus(); if (tg.scrollIntoView) tg.scrollIntoView({ block: 'center' }); }
    }
  }

  /* ---------- actions ---------- */
  function openUrl(url) {
    if (!url) return;
    var w = null;
    try { w = window.open(url, '_blank'); } catch (e) {}
    if (!w) window.location.href = url;
  }
  /* "Tam ekran" = our own frame: video fills the screen, the control pill stays in the corner. */
  /* Baku time = UTC+4 (no DST), computed from UTC so it does not depend on the TV's own timezone setting */
  function startClock() {
    function two(n) { return (n < 10 ? '0' : '') + n; }
    function tick() {
      var d = new Date(Date.now() + 4 * 3600 * 1000);
      $('clock').textContent = two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + ':' + two(d.getUTCSeconds());
    }
    tick(); setInterval(tick, 1000);
  }
  function setLayout(compact) {
    document.body.classList.toggle('compact', !!compact);
    lsSet('ttv_layout', compact ? 'compact' : 'strip');
  }
  function toggleLayout() { setLayout(!document.body.classList.contains('compact')); }

  function act(a) {
    var c = cur >= 0 ? list[cur].ch : null;
    if (a === 'menu') openMenu();
    else if (a === 'prev') step(-1);
    else if (a === 'next') step(1);
    else if (a === 'fs') toggleLayout();
    else if (a === 'open' && c) openUrl(c.page);
    else if (a === 'yt' && c) openUrl(c.yt);
    else if (a === 'alt' && c) openUrl(c.alt);
    else if (a === 'retry' && cur >= 0) select(cur);
  }

  /* ---------- keyboard / remote ---------- */
  function focusables() {
    var out = [];
    var roots = [$('bar'), $('info')];
    roots.forEach(function (r) {
      if (r.classList.contains('hidden')) return;
      Array.prototype.forEach.call(r.querySelectorAll('.f'), function (e) { if (!e.classList.contains('hidden')) out.push(e); });
    });
    return out;
  }
  function move(dir) {
    var els = focusables(), c = document.activeElement;
    if (els.indexOf(c) < 0) { if (els[0]) els[0].focus(); return; }
    var r = c.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, best = null, bs = 1e12;
    els.forEach(function (e) {
      if (e === c) return;
      var b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy, ok, p, s;
      if (dir === 'L') { ok = dx < -2; p = -dx; s = Math.abs(dy); }
      else if (dir === 'R') { ok = dx > 2; p = dx; s = Math.abs(dy); }
      else if (dir === 'U') { ok = dy < -2; p = -dy; s = Math.abs(dx); }
      else { ok = dy > 2; p = dy; s = Math.abs(dx); }
      if (!ok) return;
      var sc = p + s * 2.5;
      if (sc < bs) { bs = sc; best = e; }
    });
    if (best) best.focus();
  }
  function menuItems() { return Array.prototype.slice.call($('panel').querySelectorAll('.item')); }
  function activeIdx() {   /* index of the focused row; the star button counts as its row */
    var a = document.activeElement, i = menuItems().indexOf(a);
    if (i < 0 && a && a.getAttribute && a.getAttribute('data-fav') !== null) i = parseInt(a.getAttribute('data-fav'), 10);
    return i;
  }
  function stepMenu(d) {
    var items = menuItems(), i = activeIdx();
    if (i < 0) i = cur >= 0 ? cur : 0; else i += d;
    i = Math.max(0, Math.min(items.length - 1, i));
    if (items[i]) { items[i].focus(); if (items[i].scrollIntoView) items[i].scrollIntoView({ block: 'center' }); }
  }
  function jumpSection(d) {
    var items = menuItems(), i = activeIdx();
    if (i < 0) i = 0;
    var t = i, k;
    if (d > 0) { for (k = 0; k < secStarts.length; k++) if (secStarts[k] > i) { t = secStarts[k]; break; } }
    else { for (k = secStarts.length - 1; k >= 0; k--) if (secStarts[k] < i) { t = secStarts[k]; break; } }
    if (items[t]) { items[t].focus(); if (items[t].scrollIntoView) items[t].scrollIntoView({ block: 'center' }); }
  }

  var lastOkAt = 0;
  function handleOk() {
    var now = new Date().getTime();
    if (now - lastOkAt < 400) return;            /* keydown + keyup (or repeats) of one press: first wins */
    lastOkAt = now;
    var a = document.activeElement;
    if (menuOpen) {
      if (a && a.getAttribute && a.getAttribute('data-fav') !== null) { var fi = parseInt(a.getAttribute('data-fav'), 10); toggleFav(list[fi].ch.id, fi, true); return; }
      var i = menuItems().indexOf(a);
      if (i < 0) i = hoverIdx >= 0 ? hoverIdx : (cur >= 0 ? cur : 0);
      choose(i);
    } else if (a && a.getAttribute && a.getAttribute('data-act')) {
      act(a.getAttribute('data-act'));
    } else {
      $('chBtn').focus();
    }
  }

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode, key = e.key;
    dbg('key ' + k + ' ' + key);
    showPanel();
    var back = k === 4 || k === 8 || k === 27 || k === 461 || k === 10009 || key === 'Escape' || key === 'GoBack' || key === 'BrowserBack';
    var up = k === 38 || key === 'ArrowUp', down = k === 40 || key === 'ArrowDown';
    var left = k === 37 || key === 'ArrowLeft', right = k === 39 || key === 'ArrowRight';
    var ok = k === 13 || k === 23 || key === 'Enter';
    var yellow = k === 405 || key === 'ColorF2Yellow' || key === 'f' || key === 'F';
    var chUp = k === 33 || k === 427 || key === 'ChannelUp' || key === 'PageUp';
    var chDn = k === 34 || k === 428 || key === 'ChannelDown' || key === 'PageDown';

    if (yellow) {
      e.preventDefault();
      if (menuOpen) { var mi = activeIdx(); if (mi >= 0) toggleFav(list[mi].ch.id, mi, document.activeElement.getAttribute('data-fav') !== null); }
      else if (cur >= 0) toggleFav(list[cur].ch.id, -1);
      return;
    }
    if (menuOpen) {
      if (back) { e.preventDefault(); closeMenu(); }
      else if (up) { e.preventDefault(); stepMenu(-1); }
      else if (down) { e.preventDefault(); stepMenu(1); }
      else if (chUp) { e.preventDefault(); jumpSection(-1); }
      else if (chDn) { e.preventDefault(); jumpSection(1); }
      else if (right) { e.preventDefault(); var ac = document.activeElement; if (ac && ac.classList.contains('item') && ac.nextSibling) ac.nextSibling.focus(); }
      else if (left) { e.preventDefault(); var ad = document.activeElement; if (ad && ad.classList.contains('fv') && ad.previousSibling) ad.previousSibling.focus(); }
      else if (ok) { e.preventDefault(); handleOk(); }
      return;
    }
    if (chUp) { e.preventDefault(); step(-1); return; }
    if (chDn) { e.preventDefault(); step(1); return; }
    if (back) return;                            /* browser handles BACK (exit) */
    var a = document.activeElement;
    if (!(a && a.classList && a.classList.contains('f'))) {
      if (up || down || left || right || ok) { e.preventDefault(); $('chBtn').focus(); }   /* focus was lost: take it back */
      return;
    }
    if (up || down || left || right) { e.preventDefault(); move(up ? 'U' : down ? 'D' : left ? 'L' : 'R'); }
    else if (ok) { e.preventDefault(); handleOk(); }
  });

  document.addEventListener('keyup', function (e) {
    /* some TV browsers deliver OK only as keyup */
    if (e.keyCode === 13 || e.keyCode === 23 || e.key === 'Enter') handleOk();
  });

  /* An embedded page may grab the remote's focus. Take it back so the bar always answers. */
  setInterval(function () {
    var a = document.activeElement;
    if (a && a.tagName === 'IFRAME') { try { window.focus(); $('chBtn').focus(); } catch (e) {} }
  }, 1500);

  var hoverIdx = -1;
  function itemOf(t) {
    while (t && t !== document && t.nodeType === 1) {
      if (t.getAttribute('data-i') !== null) return t;
      t = t.parentNode;
    }
    return null;
  }
  document.addEventListener('mouseover', function (e) {
    if (e.target && e.target.id === 'clock') showPanel();
    var it = itemOf(e.target);
    if (it && menuOpen) { hoverIdx = parseInt(it.getAttribute('data-i'), 10); if (document.activeElement !== it) it.focus(); }
  });
  document.addEventListener('mouseup', function (e) {
    dbg('mouseup ' + (e.target && e.target.tagName));
    var it = itemOf(e.target);
    if (it && menuOpen) choose(parseInt(it.getAttribute('data-i'), 10));
  });
  document.addEventListener('click', function (e) {
    var t = e.target;
    dbg('click ' + (t && t.tagName));
    if (t && t.id === 'menu') { closeMenu(); return; }
    if (t && t.id === 'clock') { showPanel(); return; }
    if (t && t.getAttribute && t.getAttribute('data-fav') !== null) { var fi = parseInt(t.getAttribute('data-fav'), 10); toggleFav(list[fi].ch.id, fi, true); return; }
    var it = itemOf(t);
    if (it) { choose(parseInt(it.getAttribute('data-i'), 10)); return; }
    while (t && t !== document && t.nodeType === 1) {
      if (t.getAttribute('data-act')) { act(t.getAttribute('data-act')); return; }
      t = t.parentNode;
    }
  });

  /* ---------- boot ---------- */
  function start(channels) {
    all = channels; loadFavs();
    buildList(channels);
    renderMenu();
    setLayout(true); startClock();
    var m = /[?&]src=([^&]+)/.exec(location.search);   /* test only: ?src=<encoded .m3u8>, nothing is stored */
    if (m) {
      try {
        var u = decodeURIComponent(m[1]);
        if (/^https:\/\//.test(u)) { $('chName').textContent = 'Test yayımı'; playHls({ name: 'Test yayımı', live: u, id: 'test' }); $('chBtn').focus(); return; }
      } catch (e) {}
    }
    var last = lsGet(LS_LAST), idx = -1;
    list.forEach(function (it, i) { if (it.ch.id === last) idx = i; });
    if (idx >= 0) { select(idx); $('chBtn').focus(); }
    else if (list.length) openMenu();
    else showInfo({ name: 'Taube TV', note: '' }, 'Kanal siyahısı yüklənmədi. Səhifəni yeniləyin.');
  }

  function boot() {
    var x = new XMLHttpRequest();
    x.open('GET', 'data/channels.json?v=' + Date.now());
    x.timeout = 10000;
    x.onload = function () {
      var ch = [];
      try { ch = JSON.parse(x.responseText).channels || []; } catch (e) {}
      start(ch);
    };
    x.onerror = x.ontimeout = function () { start([]); };
    x.send();
  }
  /* daily stream check result (written by GitHub Actions); optional, failures are ignored */
  function loadHealth() {
    var h = new XMLHttpRequest();
    h.open('GET', 'data/health.json?v=' + Date.now()); h.timeout = 8000;
    h.onload = function () {
      try { health = JSON.parse(h.responseText).results || {}; } catch (e) { return; }
      if (!list.length) return;
      var ai = menuItems().indexOf(document.activeElement);
      renderMenu();
      var its = menuItems(), k;
      for (k = 0; k < its.length; k++) its[k].classList.toggle('cur', k === cur);
      if (menuOpen) { var t = its[ai >= 0 ? ai : (cur >= 0 ? cur : 0)]; if (t) t.focus(); }
    };
    h.send();
  }

  /* hls.js is always loaded (resolution cap); native HLS stays as fallback */
  var hlsLoading = true;
  (function () {
    var s = document.createElement('script'); s.src = 'js/vendor/hls.light.min.js';
    s.onload = s.onerror = function () { hlsLoading = false; };
    document.head.appendChild(s);
  })();

  showPanel();
  boot();
  loadHealth();
})();
