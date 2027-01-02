/* 화면. 계산은 Rules, 입력 해석은 Bulk, 저장은 Store가 맡는다. ES5.
   index.html은 아이들이 쓰는 아이패드, parent.html(body data-role="parent")은 부모 휴대폰이다. */
(function () {
  var R = Rules, PARENT = document.body.getAttribute('data-role') === 'parent', HOME = PARENT ? 'admin' : 'home', IDLE_MS = 3 * 60 * 1000;
  var WEEK = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var SAY = {
    bean: ['영차! 힘이 솟는다!', '쿵쿵! 멋지다!', '나도 같이 뛸래!', '으라차차!'],
    cloud: ['몽실몽실 기분 좋아.', '오늘 밤 꿈이 포근하겠다.', '둥실, 잘했어.', '하암, 뿌듯해.'],
    sock: ['착! 제자리!', '깔끔해서 신난다!', '짝짝, 잘했어!', '폴짝! 하나 끝!'],
    hog: ['쓱쓱, 하나 완성!', '척척박사 되겠는걸?', '별표 하나 그려 줄게.', '집중하는 모습 최고!'],
    brush: ['반짝반짝!', '보글보글, 상쾌해!', '치카치카 신난다!', '빛이 난다, 빛이 나!'],
    moth: ['다음 이야기가 궁금해!', '팔랑! 한 장 넘어갔다.', '오늘 이야기도 멋져.', '책갈피 꽂아 둘게.']
  };
  var EXAMPLE = {
    missions: '둘 다, 아침, 아침 먹고 양치하기, 양치, 매일\n둘 다, 낮, 책 20분 읽기, 독서, 매일\n첫째, 낮, 숙제하기, 공부, 평일\n둘째, 낮, 줄넘기 50번, 운동, 월수금\n둘 다, 저녁, 내 방 정리, 정리, 화목토일\n첫째, 낮, 독후감 쓰기, 독서, 금요일까지',
    events: '아빠, 19:00, 회의, 1/5\n첫째, 16:00, 축구, 월수\n온 가족, 종일, 할머니 댁, 1/10'
  };
  var state, drafts, today, ui = { view: HOME }, last = Date.now(), timers = [], shownMinute = '', saveFailed = false, toastTimer = null, sync = null, syncTimer = null, lastSync = 0, SYNC_MS = 30000;
  var app = document.getElementById('app'), modalBox = document.getElementById('modal'), toastBox = document.getElementById('toast');

  /* ---------------- 도우미 ---------------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function el(id) { return document.getElementById(id); }
  function species(id) { var i; for (i = 0; i < MONSTERS.length; i++) { if (MONSTERS[i].id === id) { return MONSTERS[i]; } } return null; }
  function nameOf(who) { return who === 'all' ? '온 가족' : who === 'both' ? '둘 다' : state.settings.names[who]; }
  function nick(id, m) { return m.name || species(id).stages[m.stage - 1].name; }
  /* 받침에 맞는 조사: 거품치카로, 태산콩으로 */
  function withRo(w) { var j = (w.charCodeAt(w.length - 1) - 0xAC00) % 28; return w + (j === 0 || j === 8 ? '로' : '으로'); }
  function narrow() { return window.innerWidth < 700; }
  function tall() { return window.innerHeight >= 730 && window.innerWidth > 900; }
  function still() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
  function copyOf(x) { return JSON.parse(JSON.stringify(x)); }
  function dateText(key) { var d = R.toDate(key); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEK[d.getDay()]; }
  function clockText(d) { var h = d.getHours(), m = d.getMinutes(); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m; }
  /* 그림의 k는 도안 한 칸이 몇 픽셀인지다. 크기는 도안 칸 기준이라 해상도가 올라가도 그대로다 */
  function sized(art, opt, scale) {
    var k = art.k || 1;
    return monsterSvg(art, opt || {}).replace('<svg ', '<svg width="' + (art.rows[0].length / k + 2) * scale + '" height="' + (art.rows.length / k + 2) * scale + '" ');
  }
  function sprite(id, stage, scale, opt) { return sized(species(id).stages[stage - 1], opt, scale); }
  function foot(cells, scale, svg) { return '<span class="foot" style="width:' + (cells + 2) * scale + 'px">' + svg + '</span>'; }
  function cells(id, stage) { var s = species(id).stages[stage - 1]; return s.rows.length / s.k; }
  function monster(id, m, scale) { return sprite(id, m.stage, scale, { gold: m.gold ? '#ffc21a' : null, label: nick(id, m) }); }
  function pix(p, scale, opt) { return sized(p, opt, scale); }
  function btn(act, label, o) {
    o = o || {};
    return '<button type="button" class="btn ' + (o.cls || '') + '" data-act="' + act + '"' + (o.a !== undefined ? ' data-a="' + esc(o.a) + '"' : '') + (o.b !== undefined ? ' data-b="' + esc(o.b) + '"' : '') +
      (o.off ? ' disabled' : '') + (o.attr || '') + '>' + label + '</button>';
  }
  function save() {
    var ok = Store.save(state);
    if (ok === saveFailed) { saveFailed = !ok; }
    if (sync && sync.on()) { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 400); }
    return ok;
  }
  function saveDraft(k, v) { if (v === null || (v === '' && k.indexOf('set:') !== 0)) { delete drafts[k]; } /* 설정 칸은 비운 것도 기억한다 */ else { drafts[k] = v; } Store.saveDrafts(drafts); }
  function draft(k, d) { return drafts.hasOwnProperty(k) ? drafts[k] : d; }
  function toast(t) {
    toastBox.textContent = t; toastBox.className = 'on';
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { toastBox.className = ''; }, 3500);
  }
  function roof() {
    return '<div class="roof" aria-hidden="true"><i></i><b></b><i></i></div>';
  }
  function bar(ratio, extra, label) {
    var a = Math.max(0, Math.min(100, ratio * 100)), b = Math.max(0, Math.min(100 - a, (extra || 0) * 100));
    return '<span class="bar" role="img" aria-label="' + esc(label) + '"><i style="width:' + a + '%"></i><i class="wait" style="width:' + b + '%"></i></span>';
  }
  function eventList(list, showWho) {
    var now = new Date(), t = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
    return '<ul class="events">' + list.map(function (e) {
      return '<li' + (e.time && e.time < t ? ' class="past"' : '') + '><b>' + (e.time || '종일') + '</b><span>' + (showWho && e.who === 'all' ? '온 가족 ' : '') + esc(e.title) + '</span></li>';
    }).join('') + '</ul>';
  }

  /* ---------------- 화면 이동 ---------------- */
  function clearTimers() { while (timers.length) { clearTimeout(timers.pop()); } }
  function go(view, o) {
    var k; if (VISIT) { visitEnd(false); } clearTimers(); closeModal(); toastBox.className = '';
    ui = { view: view };
    for (k in o || {}) { if (o.hasOwnProperty(k)) { ui[k] = o[k]; } }
    render(); window.scrollTo(0, 0);
  }
  /* 아이 화면을 열기 전에 기다리던 장면(이름 짓기, 진화)을 먼저 보여 준다 */
  function openKid(kid, say) {
    var k = state.kids[kid], ids, i;
    if (!k.partner) { go('choose', { kid: kid }); return; }
    if (k.naming) { go('name', { kid: kid }); return; }
    ids = [k.partner].concat(Object.keys(k.monsters));
    for (i = 0; i < ids.length; i++) { if (R.pendingEvo(k.monsters[ids[i]])) { go('evo', { kid: kid, id: ids[i] }); return; } }
    go('kid', { kid: kid, say: say });
  }
  function render() {
    var a = document.activeElement, key = a && a.getAttribute && a.getAttribute('data-act') ? [a.getAttribute('data-act'), a.getAttribute('data-a'), a.getAttribute('data-b')].join('~') : null, all, i, b, list;
    list = app.querySelector('.admin .wardrobe'); i = list && ui.view === 'admin' ? list.scrollTop : 0;
    app.className = 'v-' + ui.view;
    app.innerHTML = (saveFailed ? '<p class="alarm" role="alert">지금은 저장이 되지 않아요. 사파리의 개인정보 보호 모드를 끄고 다시 열어 주세요.</p>' : '') + VIEWS[ui.view]();
    if (i && (list = app.querySelector('.admin .wardrobe'))) { list.scrollTop = i; }
    if (AFTER[ui.view]) { AFTER[ui.view](); }
    if (key) {
      all = app.querySelectorAll('[data-act]');
      for (i = 0; i < all.length; i++) { b = all[i]; if ([b.getAttribute('data-act'), b.getAttribute('data-a'), b.getAttribute('data-b')].join('~') === key) { try { b.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } break; } }
    }
  }
  function top(title, right) { return '<header class="top">' + btn('home', '홈으로') + '<h1>' + title + '</h1><div class="right">' + (right || '') + '</div></header>'; }

  /* ---------------- 묻는 창 ---------------- */
  var modalBack = null;
  function openModal(m) {
    modalBack = document.activeElement; ui.modal = m;
    modalBox.innerHTML = '<div class="shade"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="mt"><h2 id="mt">' + m.title + '</h2>' + (m.art || '') + (m.body ? '<p>' + m.body + '</p>' : '') +
      '<div class="row">' + btn('modal-no', m.no || '그만두기') + btn('modal-yes', m.yes, { cls: m.danger ? 'danger' : 'main' }) + '</div></div></div>';
    modalBox.querySelector('[data-act="modal-no"]').focus();
  }
  function closeModal() { ui.modal = null; modalBox.innerHTML = ''; if (modalBack && modalBack.focus && document.body.contains(modalBack)) { modalBack.focus(); } modalBack = null; }

  var VIEWS = {}, AFTER = {}, ACT = {};

  /* ---------------- 살아 있는 몬스터: 걷고, 뛰고, 두리번거리고, 말한다 ---------------- */
  var SHOW_MS = 300000, LIFE = { k1: { at: {}, turn: 0, act: 0, talk: 0 }, k2: { at: {}, turn: 1, act: 0, talk: 0 } }, heard = null, heardAt = 0, TALK_MS = 10000;
  function hhmm() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function asleep() { return Talk.part(hhmm()) === '잠'; }
  function mins(t) { return +t.slice(0, 2) * 60 + +t.slice(3); }
  /* 다음 할 일: 40분 안에 시작하는 일정, 남은 미션, 남은 일정 순서 */
  function upNext(rec) {
    var now = mins(hhmm()), soon = null, mission = null, event = null;
    rec.list.forEach(function (x) {
      var left;
      if (rec.checks[R.keyOf(x)]) { return; }
      if (!R.isEvent(x)) { mission = mission || x; return; }
      event = event || x; left = R.timeOf(x) ? mins(R.timeOf(x)) - now : -1;
      if (left >= 0 && left <= 40 && !soon) { soon = x; }
    });
    return soon || mission || event;
  }
  function speech(kid) {
    if (!(LIFE[kid].line && Date.now() < LIFE[kid].line.until) && LIFE[kid].turn % 2 === 0 && presents(kid).length) { return hhmm() < '12:00' ? '자고 일어났더니 선물이 와 있어!' : '어? 선물이 와 있어!'; }
    var rec = R.getRec(state, kid, today), now = hhmm(), next = '', soon = null, i, x, left, l;
    if (LIFE[kid].line && Date.now() < LIFE[kid].line.until) { return LIFE[kid].line.text; }
    for (i = 0; i < rec.list.length; i++) {
      x = rec.list[i]; if (rec.checks[R.keyOf(x)]) { continue; }
      if (!R.isEvent(x)) { next = next || x.title; }
      else if (R.timeOf(x)) { left = mins(R.timeOf(x)) - mins(now); if (left >= 0 && left <= 40 && !soon) { soon = { title: x.title, min: left }; } }
    }
    l = Talk.lines({ now: now, id: state.kids[kid].partner, total: rec.list.length, done: R.doneCount(rec), ok: Object.keys(rec.ok).length, next: next, soon: soon, msgs: R.msgsFor(state, kid, today).map(function (m) { return { from: nameOf(m.from), text: m.text }; }) });
    return l[LIFE[kid].turn % l.length];
  }
  /* ---- 한방의 식구들 ----
     main 짝꿍, friend 알에서 나온 다른 몬스터, baby 짝꿍을 따라다니는 꼬물이, guest 옆방에서 놀러 온 짝꿍.
     at[key]는 방에서 선 자리: f 0(왼쪽 끝)~1(오른쪽 끝), -1과 2는 방 밖이다. 화면을 새로 그려도 그 자리에서 잇는다 */
  function crew(kid) {
    var k = state.kids[kid], own, friends, out = [], big = ui.view === 'kid', n = narrow(), i, id, o;
    function add(key, role, id, m, scale, low) { out.push({ key: key, role: role, id: id, m: m, scale: scale, low: low }); }
    function mainScale(st) { return big ? (n ? 4 : [6, 6, 5][st - 1]) : n ? [4, 4, 3][st - 1] : [5, 5, 4][st - 1]; }
    own = R.IDS.filter(function (x) { return k.monsters[x]; }); friends = own.filter(function (x) { return x !== k.partner; });
    friends.forEach(function (x, j) { add('f-' + x, 'friend', x, k.monsters[x], n ? 3 : [4, 4, 3][k.monsters[x].stage - 1], 40 - j % 3 * 8); });
    for (i = friends.length; i < 5; i++) { id = own[i % own.length]; add('b-' + i, 'baby', id, { name: '', stage: 1, gold: false }, n ? 2.5 : 3, 36 - i % 4 * 8); }
    if (VISIT && VISIT.phase && VISIT.to === kid) { o = state.kids[VISIT.from]; add('g', 'guest', o.partner, o.monsters[o.partner], mainScale(o.monsters[o.partner].stage), 8); }
    if (!(VISIT && VISIT.phase && VISIT.from === kid)) { add('p', 'main', k.partner, k.monsters[k.partner], mainScale(k.monsters[k.partner].stage), 4); }
    return out.sort(function (a, b) { return b.low - a.low; });
  }
  function crowd(kid, throb) {
    var big = ui.view === 'kid', tag = big ? 'button' : 'span', p = LIFE[kid], zz = '<span class="zz" aria-hidden="true"><i>z</i><i>z</i></span>';
    return '<canvas class="pw" id="pw2-' + kid + '" aria-hidden="true"></canvas><canvas class="pw" id="pw-' + kid + '" aria-hidden="true"></canvas><span class="crowd' + (throb ? ' throb' : '') + '">' + crew(kid).map(function (a, i) {
      var at = p.at[a.key] || (p.at[a.key] = { f: a.key === 'p' ? 0.4 : ((i * 2 + 1) / 12 + Math.random() * 0.1), flip: Math.random() < 0.5 }), name = a.role === 'baby' ? '꼬물이' : nick(a.id, a.m);
      return '<' + tag + (big ? ' type="button" data-act="poke" data-a="' + a.key + '" aria-label="' + esc(name) + ' 쓰다듬기"' : '') + ' class="walk ' + a.role + (asleep() ? ' sleep' : '') + '" id="w-' + kid + '-' + a.key + '" style="bottom:' + a.low + 'px">' +
        foot(cells(a.id, a.m.stage), a.scale, '<span class="face' + (at.flip ? ' flip' : '') + '">' + sized(a.role === 'main' || a.role === 'guest' ? dressed(a.role === 'guest' ? VISIT.from : kid, a.id, a.m) : species(a.id).stages[a.m.stage - 1], { gold: a.m.gold ? '#ffc21a' : null, label: big ? null : name }, a.scale) + '</span>') + (asleep() && a.role !== 'baby' ? zz : '') + '</' + tag + '>';
    }).join('') + '</span>';
  }
  function dressed(kid, id, m) { return Deco.dress(species(id).stages[m.stage - 1], id, m.stage, R.wearing(state.kids[kid])); }
  /* 방에 둔 꾸미기 세 개와, 열 수 있는 상자나 아침 선물 */
  function things(kid) {
    var big = ui.view === 'kid', s = narrow() ? 3 : 4, l = presents(kid);
    return '<span class="toys" aria-hidden="true">' + R.wearing(state.kids[kid]).t.map(function (id, i) { var x = Deco.item(id); return x ? '<span class="toy t' + i + '">' + pix(Deco.picture(x), s + 2) + '</span>' : ''; }).join('') + '</span>' + l.map(function (act, i) {
      return '<' + (big ? 'button type="button" data-act="' + act + '" data-a="' + kid + '" aria-label="' + (act === 'gift' ? '쿠폰 선물 열기' : '선물 상자 열기') + '"' : 'span') + ' class="present throb' + (i ? ' second' : '') + '">' + pix(act === 'gift' ? Deco.GIFT : Deco.chest(R.boxTier(state, kid, boxDay())), s + (act === 'gift' ? 0 : 1)) + '</' + (big ? 'button' : 'span') + '>';
    }).join('');
  }
  function walker(kid, key) { return el('w-' + kid + '-' + key); }
  function keysOf(kid, role) { return crew(kid).filter(function (a) { return !role || a.role === role; }).map(function (a) { return a.key; }); }
  /* 선 자리를 픽셀로. 카드나 말풍선이 바닥까지 내려온 낮은 화면에서는 그 왼쪽에서만 논다 */
  function xOf(kid, w, f) {
    var room = el('room-' + kid), lim = room.clientWidth, need;
    if (f < 0) { return -w.offsetWidth - 8; } if (f > 1) { return lim + 8; }
    need = parseInt(w.style.bottom, 10) + w.offsetHeight * 0.6;
    [room.querySelector('.card'), el('say-' + kid)].forEach(function (b) { if (b && b.offsetLeft > 110 && room.clientHeight - b.offsetTop - b.offsetHeight < need) { lim = Math.min(lim, b.offsetLeft - 4); } });
    return Math.max(0, Math.round(f * (lim - w.offsetWidth) / 4) * 4);
  }
  function face(w, at) { w.querySelector('.face').className = 'face' + (at.flip ? ' flip' : ''); }
  function put(w, x) { w.style.webkitTransition = w.style.transition = 'none'; w.style.webkitTransform = w.style.transform = 'translateX(' + x + 'px)'; w._x = x; }
  /* 말풍선 꼬리가 말하는 몬스터를 가리킨다 */
  function tail(kid) {
    var p = LIFE[kid], b = el('say-' + kid), w = walker(kid, (p.line && p.line.key) || 'p') || walker(kid, 'g');
    if (b && w) { b.style.setProperty('--tail', Math.max(20, Math.min(b.offsetWidth - 28, Math.round((w._x + w.offsetWidth / 2 - b.offsetLeft) / 4) * 4)) + 'px'); }
  }
  function place() {
    R.KIDS.forEach(function (kid) {
      if (!el('room-' + kid) || !state.kids[kid].partner) { return; }
      keysOf(kid).forEach(function (key) { var w = walker(kid, key); if (w) { put(w, xOf(kid, w, LIFE[kid].at[key].f)); } });
      tail(kid);
    });
    guestDraw();
  }
  AFTER.home = AFTER.kid = place;
  /* 걸어간다. pace는 8픽셀에 걸리는 밀리초. 걸린 시간을 돌려준다 */
  function walkTo(kid, key, f, pace, done) {
    var w = walker(kid, key), at = LIFE[kid].at[key], to, n;
    if (!w) { return 0; }
    to = xOf(kid, w, f); n = Math.max(1, Math.round(Math.abs(to - w._x) / 8)); at.f = f;
    if (still()) { put(w, to); tail(kid); if (done) { done(); } return 0; }
    if (to !== w._x) { at.flip = to < w._x; face(w, at); }
    w.classList.remove('hop'); w.classList.add('going'); void w.offsetWidth;
    w.style.webkitTransition = w.style.transition = 'transform ' + (n * pace / 1000).toFixed(2) + 's steps(' + n + ')'; w.style.webkitTransform = w.style.transform = 'translateX(' + to + 'px)'; w._x = to;
    if (key === ((LIFE[kid].line && LIFE[kid].line.key) || 'p')) { tail(kid); }
    w._go = (w._go || 0) + 1; var go = w._go;
    setTimeout(function () { if (w._go !== go || !document.body.contains(w)) { return; } w.classList.remove('going'); if (done) { done(); } }, n * pace);
    return n * pace;
  }
  function pose(w, cls, ms) {
    if (!w || still()) { return; }
    w.classList.remove('hop', 'tickle', 'spin'); void w.offsetWidth; w.classList.add(cls); setTimeout(function () { w.classList.remove(cls); }, ms || 600);
  }
  function hop(kid, key) { pose(walker(kid, key || 'p'), 'hop'); }
  function hopAll(kid, not) { keysOf(kid).forEach(function (key, i) { if (key !== not) { setTimeout(function () { hop(kid, key); }, i * 90); } }); }
  function speak(kid) { var b = el('say-' + kid); if (b) { b.classList.remove('shout', 'dream'); b.textContent = speech(kid); b.removeAttribute('role'); if (LIFE[kid].line && LIFE[kid].line.cls) { b.classList.add(LIFE[kid].line.cls); } tail(kid); } }
  /* 잠깐 하는 말. 끝나면 하던 말로 돌아간다. key는 말하는 몬스터 */
  function tell(kid, text, ms, key, cls) { LIFE[kid].line = { text: text, until: Date.now() + ms, key: key, cls: cls }; if (ui.view === 'kid') { ui.say = heard = null; } speak(kid); }
  function any(list) { return list[Math.floor(Math.random() * list.length)]; }

  /* 아무나 하나가 움직인다: 걷기, 뛰기, 작은 장난, 꼬물이들이 짝꿍 따라가기 */
  function wander(kid) {
    var p = LIFE[kid], r = Math.random(), busy = Date.now() < (p.busy || 0), keys, key, at, babies, f;
    if (still()) { return; }
    keys = keysOf(kid).filter(function (x) { return !(x === 'g' || (x === 'p' && (busy || (VISIT && (VISIT.from === kid || VISIT.to === kid))))); });
    if (!keys.length) { return; }
    key = Math.random() < 0.3 && keys.indexOf('p') >= 0 ? 'p' : any(keys); at = p.at[key];
    if (r < 0.12) { hop(kid, key); return; }
    if (r < 0.3) { if (!busy) { unleash(kid, true, key); } return; }
    if (r < 0.38) { at.flip = !at.flip; face(walker(kid, key), at); return; }
    if (r < 0.5 && keys.indexOf('p') >= 0) { /* 줄줄이 따라가기 */
      babies = keysOf(kid, 'baby'); f = p.at.p.f < 0.5 ? 0.85 : 0.15; walkTo(kid, 'p', f, 140);
      babies.forEach(function (b, i) { setTimeout(function () { if (Date.now() >= (p.busy || 0)) { walkTo(kid, b, Math.max(0, Math.min(1, f + (f > 0.5 ? -1 : 1) * (i + 1) * 0.15)), 120); } }, 500 + i * 250); });
      return;
    }
    f = at.f + (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.5); if (f < 0 || f > 1) { f = Math.random(); }
    walkTo(kid, key, f, key.charAt(0) === 'b' ? 90 : 140);
  }
  /* 1초마다 불린다. 새 한마디가 오면 바로 말한다 */
  function live() {
    var now = Date.now();
    if (PARENT || document.hidden || ui.modal || (ui.view !== 'home' && ui.view !== 'kid')) { return; }
    if (ui.view === 'kid') {
      powerTick();
      if (ui.say !== heard) { heard = ui.say; heardAt = now; }
      if (ui.say && now - heardAt > 8000) { ui.say = heard = null; LIFE[ui.kid].talk = now + TALK_MS; speak(ui.kid); }
    }
    visitTick(now); guestTick(now); presentTick();
    R.KIDS.forEach(function (kid, i) {
      var p = LIFE[kid], m, key, stars;
      if (!state.kids[kid].partner || (ui.view === 'kid' && ui.kid !== kid)) { return; }
      m = R.msgsFor(state, kid, today)[0]; key = m ? m.date + m.time + m.from + m.text : '';
      if (key !== p.msg) { if (key && p.msg !== undefined) { p.turn = 0; p.talk = now + TALK_MS * 2; p.line = null; ui.say = null; speak(kid); hop(kid); } p.msg = key; }
      if (!p.talk || p.talk > now + 60000) { /* 처음이거나 기기의 시계가 바뀌었다 */ p.talk = now + TALK_MS + i * TALK_MS / 2; p.act = now + 2000 + i * 1000; }
      if (p.line && (now >= p.line.until || p.line.until > now + 60000)) { p.line = null; p.turn++; p.talk = now + TALK_MS; if (!ui.say) { speak(kid); } }
      if (now >= p.talk && !ui.say && !p.line) { p.turn++; p.talk = now + TALK_MS; speak(kid); }
      /* 홈에서는 5분마다 필살기를 보여 준다. 짝꿍과 다른 몬스터가 돌아가며 쓴다. 두 아이는 2분 반씩 엇갈린다. 자는 밤에는 쉰다 */
      if (!p.show || p.show > now + SHOW_MS) { p.show = now + SHOW_MS / 5 + i * SHOW_MS / 2; }
      if (VISIT && p.show < now + 5000) { p.show = now + 5000; }
      if (ui.view === 'home' && now >= p.show && now >= (p.busy || 0)) { p.show = now + SHOW_MS; if (!asleep()) { stars = ['p'].concat(keysOf(kid, 'friend')); p.star = ((p.star === undefined ? -1 : p.star) + 1) % stars.length; unleash(kid, false, stars[p.star]); return; } }
      if (now >= p.act) { p.act = now + 1500 + Math.random() * 2500; if (!asleep()) { wander(kid); } }
    });
  }

  /* ---- 쓰다듬기: 머리, 배, 여러 번 누르기가 다 다르다. 자는 밤에는 잠꼬대를 한다 ---- */
  var lastY = 0;
  function hearts(w) {
    var i, s;
    if (still()) { return; }
    for (i = 0; i < 3; i++) { s = document.createElement('span'); s.className = 'heart'; s.style.left = 15 + i * 28 + '%'; s.style.animationDelay = s.style.webkitAnimationDelay = i * 0.15 + 's'; s.innerHTML = pix(Fun.HEART, 3); w.appendChild(s); setTimeout(drop(s), 1400); }
  }
  function drop(n) { return function () { if (n.parentNode) { n.parentNode.removeChild(n); } }; }
  function dreamLine(kid) {
    var late = new Date().getHours() >= 12, l = R.missionsFor(state, kid, late ? R.addDays(today, 1) : today), ev = l.filter(R.isEvent)[0], mi = l.filter(function (x) { return !R.isEvent(x); })[0];
    return Fun.dream(ev ? { title: ev.title, time: R.timeOf(ev) } : null, mi, late ? '내일' : '오늘');
  }
  ACT.poke = function (key) {
    var kid = ui.kid, p = LIFE[kid], w = walker(kid, key), now = Date.now(), r, at;
    if (!w || now < (p.busy || 0)) { return; }
    if (asleep()) { tell(kid, dreamLine(kid), 7000, key, 'dream'); return; }
    if (key !== 'p') {
      tell(kid, any(key.charAt(0) === 'b' ? Fun.PET.baby : Fun.PET.friend), 3000, key); hop(kid, key); hearts(w);
      at = p.at[key]; if (key.charAt(0) === 'b') { setTimeout(function () { if (document.body.contains(w) && Date.now() >= (p.busy || 0)) { walkTo(kid, key, at.f < 0.5 ? 0.95 : 0.05, 60); } }, 700); }
      return;
    }
    p.pets = (p.pets || []).filter(function (t) { return now - t < 2500 && t <= now; }).concat(now); p.act = now + 3000;
    if (p.pets.length >= 4) { p.pets = []; tell(kid, Fun.PET.spin, 3500); pose(w, 'spin', 1200); return; }
    r = w.getBoundingClientRect();
    if (lastY && lastY > r.top + r.height * 0.55) { tell(kid, any(Fun.PET.belly), 3000); pose(w, 'tickle', 700); } else { tell(kid, any(Fun.PET.head), 3000); hop(kid); hearts(w); }
  };

  /* ---- 간식: 할 일을 체크하면 떨어지고, 짝꿍이 달려가 먹는다. 같은 일은 하루에 한 번. 상은 아니고 먹는 모습뿐이다 ---- */
  function firstBite(kid, key) {
    var s = drafts.snack && drafts.snack.d === today ? drafts.snack : { d: today, k: {} }, id = kid + key;
    if (s.k[id]) { return false; }
    s.k[id] = 1; saveDraft('snack', s); return true;
  }
  function feed(kid, food, last) {
    var room = el('room-' + kid), w = walker(kid, 'p'), p = LIFE[kid], s, x, side, max, size = food.art.rows[0].length * 3 + 6, go, eat;
    if (!room || !w) { return; }
    function done() { drop(s)(); if (!document.body.contains(w)) { return; } w.classList.remove('munch'); p.busy = p.full = 0; if (!last) { tell(kid, '냠냠, ' + food.name + ' 맛있다!', 5000); } if (!asleep()) { hopAll(kid); } }
    s = document.createElement('span'); s.className = 'snack'; s.style.width = size + 'px'; s.innerHTML = pix(food.art, 3);
    max = room.clientWidth; side = w._x + w.offsetWidth / 2 < max / 2 ? 1 : -1;
    if (still() || asleep()) { side = w._x + w.offsetWidth + size < max ? 1 : -1; x = side > 0 ? w._x + w.offsetWidth - 12 : w._x - size + 12; }
    else { x = side > 0 ? Math.min(max - size - 8, w._x + w.offsetWidth + 60) : Math.max(8, w._x - 60 - size); }
    s.style.left = Math.round(x / 4) * 4 + 'px'; room.appendChild(s);
    p.busy = p.full = Date.now() + 4500; p.act = Date.now() + 5000;
    eat = function () { if (!document.body.contains(s)) { return; } w.classList.add('munch'); [0.66, 0.33].forEach(function (q, i) { setTimeout(function () { s.style.width = Math.round(size * q) + 'px'; }, 300 * (i + 1)); }); setTimeout(done, 1000); };
    if (still()) { setTimeout(done, 1500); return; }
    setTimeout(function () {
      var span, f;
      if (!document.body.contains(s)) { return; }
      if (asleep()) { eat(); return; }
      span = Math.max(1, xOf(kid, w, 1)); f = (side > 0 ? x - w.offsetWidth + 16 : x + size - 16) / span;
      walkTo(kid, 'p', Math.max(0, Math.min(1, f)), 55, eat);
      keysOf(kid).forEach(function (key, i) { if (key !== 'p') { setTimeout(function () { if (document.body.contains(s)) { walkTo(kid, key, Math.max(0, Math.min(1, x / max + (i - 2) * 0.13)), 60); } }, 100 + i * 120); } });
    }, 600);
  }

  /* ---- 옆방 놀러 가기: 홈에서 한 시간에 한 번쯤, 30초. 두 짝꿍이 번갈아 간다 ---- */
  var VISIT = null, nextVisit = 0, trips = 0, VISIT_MS = 3600000;
  function visitEnd(back) {
    var v = VISIT, p = LIFE[v.from], out = v.from === 'k1' ? 2 : -1;
    VISIT = null; delete LIFE[v.to].at.g; p.at.p = { f: back ? out : 0.5, flip: false }; LIFE.k1.line = LIFE.k2.line = null;
    if (!back) { return; }
    render(); walkTo(v.from, 'p', 0.5, 90); tell(v.from, '다녀왔어! 재미있었다.', 5000);
  }
  function visitTick(now) {
    var v = VISIT, t, from, to, left, h;
    if (!nextVisit || nextVisit > now + VISIT_MS) { nextVisit = now + 480000; }
    if (!v) {
      if (now < nextVisit || ui.view !== 'home' || narrow() || still() || asleep() || performing() || GUEST || !R.KIDS.every(function (kid) { var k = state.kids[kid]; return k.partner && !k.naming && now >= (LIFE[kid].busy || 0); })) { return; }
      nextVisit = now + VISIT_MS; from = trips % 2 ? 'k2' : 'k1'; trips++;
      VISIT = { from: from, to: from === 'k1' ? 'k2' : 'k1', t: now, phase: 0, said: 0 };
      tell(from, '옆방에 놀러 가 볼까?', 6000); walkTo(from, 'p', from === 'k1' ? 2 : -1, 80); return;
    }
    t = now - v.t; from = v.from; to = v.to; left = from === 'k1';
    if (t < 0 || t > 45000) { visitEnd(false); render(); return; }
    if (v.phase === 0 && t >= 6000) {
      h = state.kids[to]; v.phase = 1; v.lines = Fun.chat(trips - 1, nick(state.kids[from].partner, state.kids[from].monsters[state.kids[from].partner]), nick(h.partner, h.monsters[h.partner]));
      LIFE[to].at.g = { f: left ? -1 : 2, flip: !left }; LIFE[from].line = { text: '(옆방에 놀러 갔어요)', until: now + 29000 }; render();
      walkTo(to, 'p', left ? 0.7 : 0.3, 90, function () { var at = LIFE[to].at.p; at.flip = left; face(walker(to, 'p'), at); });
      walkTo(to, 'g', left ? 0.32 : 0.68, 90);
    } else if (v.phase === 1 && v.said < 4 && t >= 11000 + v.said * 4000) {
      h = v.said % 2 ? 'p' : 'g'; tell(to, v.lines[v.said], 3900, h); hop(to, h); if (v.said === 3) { hopAll(to, h); } v.said++;
    } else if (v.phase === 1 && t >= 27000) { v.phase = 2; tell(to, '또 놀러 와!', 4000, 'p'); hop(to); walkTo(to, 'g', left ? -1 : 2, 80); }
    else if (v.phase === 2 && t >= 33000) { visitEnd(true); }
  }

  /* ---- 창밖 손님: 10~15분에 한 번, 25초 머문다. 누르면 손님 도감에 남는다(이 기기에만) ---- */
  var GUEST = null, nextGuest = 0, GUEST_MS = 25000;
  function metGuests() { return drafts.guests || {}; }
  function guestDraw() {
    R.KIDS.forEach(function (kid) {
      var b = el('pane-' + kid), on = GUEST && GUEST.kid === kid, g;
      if (!b) { return; }
      b.className = 'pane' + (on ? ' on' : ''); if (!on) { b.innerHTML = ''; return; }
      g = Fun.guest(GUEST.id); b.innerHTML = '<span class="glass"><span class="' + g.way + (GUEST.hit ? ' hit' : '') + '" style="animation-delay:-' + ((Date.now() - GUEST.t) / 1000).toFixed(1) + 's">' + pix(g.art, 4) + '</span></span>';
    });
  }
  function guestTick(now) {
    var kids, kid;
    if (GUEST) { if (now >= GUEST.until || now < GUEST.t) { GUEST = null; guestDraw(); } return; }
    if (!nextGuest || nextGuest > now + 900000) { nextGuest = now + 120000; }
    if (now < nextGuest || asleep() || performing() || VISIT) { return; }
    kids = (ui.view === 'kid' ? [ui.kid] : R.KIDS).filter(function (k) { var b = el('pane-' + k); return b && b.offsetWidth; });
    if (!kids.length) { return; }
    kid = any(kids); nextGuest = now + 600000 + Math.random() * 300000;
    GUEST = { id: any(Fun.guestPool(Mood.on(), new Date().getMonth() + 1, metGuests())), kid: kid, t: now, until: now + GUEST_MS };
    guestDraw(); if (!ui.say) { tell(kid, '어? 창밖에 누가 왔어! 눌러 볼까?', 7000); hop(kid); }
  }
  ACT.guest = function (kid) {
    var g, met;
    if (!GUEST || GUEST.kid !== kid) { if (ui.view === 'home') { openKid(kid); } else if (Date.now() >= (LIFE[kid].busy || 0)) { tell(kid, asleep() ? '쿨쿨... 창밖도 조용해...' : '지금은 아무도 없네. 누가 또 놀러 올까?', 4000); } return; }
    if (GUEST.hit) { return; }
    g = Fun.guest(GUEST.id); met = copyOf(metGuests()); met[g.id] = (met[g.id] || 0) + 1; saveDraft('guests', met);
    GUEST.hit = true; GUEST.until = Date.now() + 2500; el('pane-' + kid).querySelector('.' + g.way).classList.add('hit');
    tell(kid, met[g.id] === 1 ? Fun.isIt(g.name) + ' 손님 도감에 남겨 둘게.' : Fun.withI(g.name) + ' 또 놀러 왔네!', 5000); hopAll(kid);
  };
  function guestBook() {
    var met = metGuests(), n = Fun.GUESTS.filter(function (g) { return met[g.id]; }).length;
    return '<section class="panel guests"><h2>창밖 손님 <small>' + Fun.GUESTS.length + ' 가운데 ' + n + '</small></h2><p>가끔 창밖으로 지나가요. 그때 창문을 눌러 보세요.</p><ul>' + Fun.GUESTS.map(function (g) {
      return '<li>' + sized(g.art, met[g.id] ? { label: g.name } : { shadow: Mood.on() ? '#59659f' : '#c9bb97', label: '아직 못 만난 손님' }, 4) + '<b>' + (met[g.id] ? g.name : '?') + '</b><span>' + (met[g.id] ? met[g.id] + '번 만남' : g.night ? '밤에 와요' : g.months ? '겨울에 와요' : '낮에 와요') + '</span></li>';
    }).join('') + '</ul></section>';
  }

  /* ---- 아침에 오는 것: 어제 한 만큼의 선물 상자(날마다)와 쿠폰 선물(한 주에 한 번) ---- */
  var MORNING = '05:00', BOX_FROM = '2027-01-01'; /* 이날 한 일부터 상자가 온다 */
  function boxDay() { return R.addDays(today, -1); }
  function newGift(kid) { return (state.kids[kid].coupons || []).filter(function (c) { return !c.o && (c.d < today || (c.d === today && hhmm() >= MORNING)); })[0]; }
  function boxOpen(kid) { var d = boxDay(), r = R.getRec(state, kid, d); return d >= BOX_FROM && !!r && !r.box && hhmm() >= MORNING && R.boxTier(state, kid, d) > 0; }
  function presents(kid) { var l = []; if (state.kids[kid].partner) { if (boxOpen(kid)) { l.push('box'); } if (newGift(kid)) { l.push('gift'); } } return l; }
  /* 아침 5시와 낮 12시 사이에 배달한다. */
  function presentTick() {
    var t = hhmm(), came = [], sig;
    if (performing() || VISIT) { return; }
    if (t >= MORNING && (t < '12:00' || today === '2027-01-02')) { R.KIDS.forEach(function (kid) { if (R.deliver(state, kid, today)) { came.push(kid); } }); }
    sig = R.KIDS.map(function (kid) { return presents(kid).join('+'); }).join(); if (came.length) { save(); }
    if (came.length || (ui.ready !== undefined && ui.ready !== sig)) { render(); }
    ui.ready = sig;
  }
  function boxPanel(kid) {
    var n = R.boxTier(state, kid, today), more = R.boxMore(state, kid, today), open = boxOpen(kid), y = open ? R.boxTier(state, kid, boxDay()) : n, text;
    if (open) { text = '<b>' + Deco.TIERS[y] + '</b>어제 한 만큼 왔어요'; }
    else if (!R.getRec(state, kid, today).list.length) { text = '<b>내일 아침 선물</b>할 일이 있는 날에 와요'; }
    else if (!n) { text = '<b>내일 아침 선물</b>하나만 해도 와요'; }
    else { text = '<small>내일 아침 선물</small><b>' + Deco.TIERS[n] + '</b>' + (more ? more + '개 더 하면 ' + Deco.TIERS[n + 1] : '자고 일어나면 와 있어요'); }
    return '<section class="shards gifts">' + pix(Deco.chest(y), 4) + '<p>' + text + '</p>' + (open ? btn('box', '상자 열기', { a: kid, cls: 'main' }) : btn('deco', '꾸미기', { a: kid })) + '</section>';
  }
  function couponBox(kid) {
    var l = (state.kids[kid].coupons || []).filter(function (c) { return c.o && !c.u; });
    return l.length ? '<section class="panel coupons"><h2>내 쿠폰 <small>' + l.length + '장</small></h2><ul>' + l.map(function (c) { return '<li>' + esc(c.t) + '</li>'; }).join('') + '</ul><p>쓰고 싶을 때 엄마 아빠에게 말해요.</p></section>' : '';
  }
  ACT.box = function (kid) { if (boxOpen(kid)) { go('box', { kid: kid }); } };
  VIEWS.box = function () {
    var b = ui.got, x = b && Deco.item(b.i), n = b ? b.t : R.boxTier(state, ui.kid, boxDay()), s = narrow() ? 12 : 16;
    if (!b) { return '<div class="stage night"><h1>' + Deco.TIERS[n] + '가 와 있어요!</h1><button type="button" class="egg chest throb" data-act="unbox" aria-label="상자 열기">' + pix(Deco.chest(n), s) + '</button><p>상자를 눌러 보세요</p>' + btn('kid', '나중에 할래요', { a: ui.kid }) + '</div>'; }
    return '<div class="stage night"><h1>' + (x ? x.name + (x.gold ? '! 금 상자에만 있는 거예요' : '!') : n > 1 ? '간식이 가득! 간식 파티예요' : '맛있는 간식이에요!') + '</h1><div class="hero hop chest plate">' + (x ? pix(Deco.picture(x), s) : pix(n > 1 ? Fun.CAKE.art : treat().art, s / 2)) + '</div><p>' + (!x ? '몬스터들이 기다리고 있어요' : n > 1 ? '몬스터들과 간식 파티도 열려요' : '방에 가서 꾸며 봐요') + '</p>' + (x ? btn('box-on', x.slot === 't' ? '방에 놓기' : '바로 해 보기', { cls: 'main' }) : '') + btn('box-ok', x ? '나중에 꾸밀래요' : '같이 먹자!', { cls: x ? '' : 'main' }) + '</div>';
  };
  function treat() { return Fun.SNACKS[R.weekday(today) % Fun.SNACKS.length]; }
  ACT.unbox = function () { var b = ui.got || !boxOpen(ui.kid) ? null : R.openBox(state, ui.kid, boxDay(), Deco.pool(), Math.random); if (!b) { openKid(ui.kid); return; } ui.got = b; save(); render(); };
  function wears(kid, x) { var w = R.wearing(state.kids[kid]); return x.slot === 't' ? w.t.indexOf(x.id) >= 0 : w[x.slot] === x.id; }
  function boxDone(on) {
    var b = ui.got, kid = ui.kid, x = Deco.item(b.i);
    if (on && x && !wears(kid, x)) { R.putOn(state.kids[kid], x.slot, x.id); save(); }
    openKid(kid, on ? (x.slot === 't' ? '우아, 내 방이 멋져졌어!' : '어때? 잘 어울려?') : '고마워! 어제도 멋졌어.'); if (b.t > 1) { party(kid); } else if (!x) { feed(kid, treat(), false); }
  }
  ACT['box-on'] = function () { if (ui.got) { boxDone(true); } };
  ACT['box-ok'] = function () { if (ui.got) { boxDone(false); } };
  /* 간식 파티: 여섯 마리가 간식을 하나씩 먹는다 */
  function party(kid) {
    var room = ui.view === 'kid' && el('room-' + kid), p = LIFE[kid];
    if (!room) { return; }
    p.busy = p.full = Date.now() + 4500; p.act = Date.now() + 5500;
    keysOf(kid).forEach(function (key, i) {
      var w = walker(kid, key), food = Fun.SNACKS[(i + R.weekday(today)) % Fun.SNACKS.length], s = document.createElement('span');
      s.className = 'snack'; s.style.width = '39px'; s.innerHTML = pix(food.art, 3); s.style.animationDelay = s.style.webkitAnimationDelay = i * 0.15 + 's';
      s.style.left = Math.max(0, Math.min(room.clientWidth - 42, w._x + w.offsetWidth - 14)) + 'px'; s.style.bottom = w.style.bottom; room.appendChild(s);
      setTimeout(function () { if (document.body.contains(w) && !still()) { w.classList.add('munch'); } }, 900 + i * 150);
      setTimeout(function () { drop(s)(); w.classList.remove('munch'); if (document.body.contains(w)) { hop(kid, key); } }, 3000 + i * 200);
    });
  }
  ACT.gift = function (kid) { if (newGift(kid)) { go('gift', { kid: kid }); } };
  VIEWS.gift = function () {
    var s = narrow() ? 12 : 16, x, note;
    if (!ui.got) { return '<div class="stage night"><h1>' + (hhmm() < '12:00' ? '자고 일어났더니 선물이 와 있어요!' : '깜짝 선물이 왔어요!') + '</h1><button type="button" class="egg chest throb" data-act="ungift" aria-label="선물 열기">' + pix(Deco.GIFT, s) + '</button><p>선물을 눌러 보세요</p>' + btn('kid', '나중에 할래요', { a: ui.kid }) + '</div>'; }
    x = ui.got.i && Deco.item(ui.got.i); note = ui.got.p ? '엄마 아빠가 보낸 선물이에요. ' : '';
    if (x) { return '<div class="stage night"><h1>' + x.name + '!</h1><div class="hero hop chest plate">' + pix(Deco.picture(x), s) + '</div><p>' + note + '꾸미기 화면에서 언제든 꾸밀 수 있어요.</p>' + btn('gift-on', x.slot === 't' ? '방에 놓기' : '바로 해 보기', { cls: 'main' }) + btn('gift-ok', '나중에 꾸밀래요') + '</div>'; }
    return '<div class="stage night"><h1>쿠폰이 나왔어요!</h1><div class="ticket hop"><small>' + esc(nameOf(ui.kid)) + '의 쿠폰</small><b>' + esc(ui.got.t) + '</b></div><p>' + note + '쓰고 싶을 때 엄마 아빠에게 말해요. 꾸미기 화면에 모아 둘게요.</p>' + btn('gift-ok', '신난다!', { cls: 'main' }) + '</div>';
  };
  ACT.ungift = function () { var c = ui.got ? null : newGift(ui.kid); if (!c) { openKid(ui.kid); return; } ui.got = R.takeGift(state, ui.kid, R.giftKey(c), today); save(); render(); };
  ACT['gift-on'] = function () { var x = ui.got && Deco.item(ui.got.i); if (x && !wears(ui.kid, x)) { R.putOn(state.kids[ui.kid], x.slot, x.id); save(); } openKid(ui.kid, '어때? 멋지지?'); hopAll(ui.kid); };
  ACT['gift-ok'] = function () { openKid(ui.kid, ui.got && ui.got.p ? '고맙다고 꼭 말하자!' : '산타가 다녀갔나 봐!'); hopAll(ui.kid); };

  /* ---- 꾸미기 방 ---- */
  VIEWS.deco = function () {
    var k = state.kids[ui.kid], w = R.wearing(k), have = k.items || [], m = k.monsters[k.partner];
    return top('꾸미기', btn('kid', '내 방', { a: ui.kid })) + '<main class="two decos"><section class="left"><div class="wall big w-' + k.partner + '"><span class="toys">' + w.t.map(function (id, i) { var x = Deco.item(id); return x ? '<span class="toy t' + i + '">' + pix(Deco.picture(x), narrow() ? 5 : 6) + '</span>' : ''; }).join('') + '</span><span class="stand">' + foot(cells(k.partner, m.stage), narrow() ? 4 : 6, sized(dressed(ui.kid, k.partner, m), { gold: m.gold ? '#ffc21a' : null, label: nick(k.partner, m) }, narrow() ? 4 : 6)) + '</span></div>' + couponBox(ui.kid) + '</section><section class="right-col"><div class="panel"><h2>모은 꾸미기 <small>' + Deco.ITEMS.length + '개 중 ' + have.length + '개</small></h2><p>눌러서 입히고, 다시 누르면 벗어요. 방에는 세 개까지 둘 수 있어요.</p>' + Deco.SLOTS.map(function (s) {
      return '<h3>' + s[1] + '</h3><ul class="wardrobe">' + Deco.ITEMS.filter(function (x) { return x.slot === s[0]; }).map(function (x) {
        var got = have.indexOf(x.id) >= 0, on = s[0] === 't' ? w.t.indexOf(x.id) >= 0 : w[s[0]] === x.id, name = got ? x.name : x.gold ? '금 상자' : '?';
        return '<li><button type="button" class="wear' + (on ? ' on' : '') + '" data-act="wear" data-a="' + x.id + '" aria-pressed="' + on + '"' + (got ? '' : ' disabled aria-label="아직 못 모은 꾸미기"') + '><span class="pic">' + pix(Deco.picture(x), 6, got ? {} : { shadow: Mood.on() ? '#59659f' : '#d9c9a3' }) + '</span><b>' + name + '</b></button></li>';
      }).join('') + '</ul>';
    }).join('') + '</div></section></main>';
  };
  ACT.deco = function (kid) { go('deco', { kid: kid }); };
  ACT.wear = function (id) { var x = Deco.item(id); if (x && R.putOn(state.kids[ui.kid], x.slot, id)) { save(); render(); } };

  /* 새해 장식(tools/newyear.py). 설날(2월 7일)이 지나면 저절로 사라진다 */
  function festive() { return today >= '2026-12-31' && today <= '2027-02-07' ? '<span class="ny ny-flags" aria-hidden="true"></span><span class="ny ny-scroll" aria-hidden="true"></span><span class="ny ny-pouch" aria-hidden="true"></span>' : ''; }

  /* ---------------- 1. 홈 ---------------- */
  function pane(kid) { return '<span class="pane" id="pane-' + kid + '" data-act="guest" data-a="' + kid + '"></span>'; }
  function kidCard(kid) {
    var k = state.kids[kid], rec = R.getRec(state, kid, today), m = k.partner && k.monsters[k.partner], done, total, next = upNext(rec), i, line, alertText = '', note = '', pips = '';
    if (!m) {
      return '<button type="button" class="kidroom" data-act="kid" data-a="' + kid + '"><span class="wall w-hog">' + festive() + '<span class="sign">' + esc(nameOf(kid)) + '</span><span class="stand">' + foot(PIXELS.egg[0].rows[0].length / 2, narrow() ? 4 : 7, pix(PIXELS.egg[0], narrow() ? 4 : 7)) + '</span><span class="card"><b>첫 짝꿍을 골라요</b><span class="next">눌러서 몬스터를 만나 보세요</span></span></span></button>';
    }
    done = R.doneCount(rec); total = rec.list.length;
    for (i = 0; i < total; i++) { pips += '<i' + (i < done ? ' class="on"' : '') + '></i>'; }
    if (!total) { line = '오늘은 미션이 없어요'; }
    else if (!next) { line = rec.approved ? '모두 확인받았어요!' : '다 했어요! 확인을 기다려요'; }
    else { line = '<em>다음</em> ' + (R.timeOf(next) ? R.timeOf(next) + ' ' : '') + esc(next.title); }
    if (k.naming) { alertText = '이름을 지어 주세요'; }
    else if (Object.keys(k.monsters).some(function (id) { return R.pendingEvo(k.monsters[id]); })) { alertText = '두근두근, 변하려고 해요'; }
    else if (R.eggReady(k)) { alertText = '알이 깨어나려고 해요'; }
    if (!alertText && presents(kid).length) { note = hhmm() < '12:00' ? '아침 선물 도착!' : '선물 도착!'; }
    return '<button type="button" class="kidroom" data-act="kid" data-a="' + kid + '"><span class="wall w-' + k.partner + '" id="room-' + kid + '">' + festive() + pane(kid) + '<span class="sign">' + esc(nameOf(kid)) + '</span>' + things(kid) + crowd(kid, alertText) +
      '<span class="card"><b>' + esc(nick(k.partner, m)) + '</b>' + (total ? '<span class="pips" aria-hidden="true">' + pips + '</span><span class="count">' + total + '개 중 ' + done + '개</span>' : '') + '<span class="next">' + line + '</span>' + (alertText || note ? '<span class="alert">' + (alertText || note) + '</span>' : '') + '</span><span class="say' + (m.stage > 1 || R.wearing(k).h ? ' up' : '') + '" id="say-' + kid + '">' + esc(speech(kid)) + '</span></span></button>';
  }
  /* 방 바로 아래에 그 아이의 오늘 일정. 아빠와 엄마 일정은 부모 앱에서만 본다 */
  function dayNote(kid) {
    var l = R.eventsFor(state, kid, today, false);
    return '<section class="living"><div class="note"><h2>' + esc(nameOf(kid)) + ' 일정</h2>' + (l.length ? eventList(l) : '<p class="none">오늘은 일정이 없어요</p>') + '</div></section>';
  }
  VIEWS.home = function () {
    var g = state.settings.goal, wait = R.waiting(state).length, got = Math.max(0, state.goalDone), all = R.eventsFor(state, 'all', today, false), reached = R.goalReached(state);
    shownMinute = clockText(new Date());
    return (sync.on() ? '' : '<div class="strip"><p>아직 부모 앱과 연결되지 않았어요. 연결해야 엄마 아빠가 확인해 줄 수 있어요.</p>' + btn('connect', '연결하기') + '</div>') + (Store.loadTest() ? '<div class="strip"><p>시험 중이에요. 지금 기록은 연습용이에요.</p>' + btn('test-back', '시험 전으로 되돌리기') + '</div>' : '') +
      (window.navigator.standalone === false && !drafts.hint ? '<div class="hint"><p>공유 버튼에서 "홈 화면에 추가"를 누르고, 홈 화면의 아이콘으로 열어 시작하세요. 여기에 쌓은 기록은 홈 화면 앱으로 옮겨지지 않아요.</p>' + btn('hint', '알겠어요') + '</div>' : '') + '<header class="sky"><div class="now"><b>' + shownMinute + '</b><span>' + dateText(today) + '</span></div>' +
      '<section class="goal' + (reached ? ' reached' : '') + '"><h2>' + (reached ? '우리가 해냈어요! ' : '가족 목표: ') + esc(g.title) + '</h2>' + bar(got / g.target, wait / g.target, g.target + '개 중 ' + got + '개') + '<p><b>' + got + ' / ' + g.target + '</b>' + (wait ? '<span class="key"></span>확인 기다리는 중 ' + wait : '') + '</p></section>' + (sync.on() ? refreshBtn() : '') + '</header>' + roof() + '<main class="house"><div class="rooms' + (all.length ? '' : ' roomy') + '">' + R.KIDS.map(function (kid) { return kidCard(kid) + dayNote(kid); }).join('') +
      (all.length ? '<section class="living whole"><div class="note wide"><h2>온 가족</h2>' + eventList(all) + '</div></section>' : '') + '</div></main><div class="ground"></div>';
  };
  ACT.home = function () { go(HOME); };
  ACT.kid = function (a) { openKid(a); };
  ACT.connect = function () { go('admin'); };
  ACT.hint = function () { saveDraft('hint', '1'); render(); };

  /* ---------------- 2. 첫 몬스터 고르기 ---------------- */
  VIEWS.choose = function () {
    return top(esc(nameOf(ui.kid)) + '의 첫 짝꿍') + '<p class="lead">마음에 드는 몬스터를 골라 주세요. 미션을 하고 확인받을 때마다 함께 자라요.</p><div class="six">' + R.IDS.map(function (id) {
      var s = species(id);
      return '<button type="button" class="pick" data-act="pick" data-a="' + id + '"><span class="wall w-' + id + '"><span class="sign">' + s.routine + '</span><span class="stand">' + foot(16, 6, sprite(id, 1, 6)) + '</span></span><span class="cap"><b>' + s.stages[0].name + '</b><span>' + s.stages[0].desc + '</span></span></button>';
    }).join('') + '</div>';
  };
  ACT.pick = function (id) {
    var s = species(id);
    openModal({ title: s.stages[0].name + ', 나의 첫 짝꿍!', art: '<div class="art">' + sprite(id, 1, 6) + '</div>', body: s.stages[0].desc + '<br>이 친구와 시작할까요?', no: '더 볼래요', yes: '좋아요', act: function () {
      R.choosePartner(state, ui.kid, id, '', today); state.kids[ui.kid].naming = id; save(); openKid(ui.kid);
    } });
  };

  /* ---------------- 이름 짓기 ---------------- */
  VIEWS.name = function () {
    var id = state.kids[ui.kid].naming, base = species(id).stages[state.kids[ui.kid].monsters[id].stage - 1];
    return '<div class="stage"><h1>' + base.name + '</h1><div class="hero hop">' + foot(16, narrow() ? 8 : 10, sprite(id, 1, narrow() ? 8 : 10)) + '</div><p>' + base.desc + '</p><label for="nm">이름을 지어 주세요</label><input id="nm" type="text" maxlength="10" autocomplete="off" data-draft="name:' + ui.kid + '" placeholder="' + base.name + '" value="' + esc(draft('name:' + ui.kid, '')) + '">' + btn('name-ok', '이 이름으로 할래요', { cls: 'main' }) + '</div>';
  };
  ACT['name-ok'] = function () {
    var k = state.kids[ui.kid], id = k.naming;
    k.monsters[id].name = el('nm').value.replace(/\s+/g, ' ').trim().slice(0, 10); k.naming = null;
    saveDraft('name:' + ui.kid, null); save(); openKid(ui.kid, '반가워! 앞으로 잘 부탁해.');
  };

  /* ---------------- 3. 아이 화면 ---------------- */
  function shardBox(kid) {
    var k = state.kids[kid], cost = R.eggCost(k), have = Math.max(0, Math.min(cost, k.shards)), i, out = '';
    if (!R.missing(k).length) { return '<section class="shards"><p><b>몬스터를 모두 모았어요</b></p></section>'; }
    if (R.eggReady(k)) { return '<section class="shards ready"><span class="throb">' + pix(PIXELS.egg[0], 3) + '</span><p><b>알이 완성됐어요</b></p>' + btn('egg', '알 깨우기', { a: kid, cls: 'main' }) + '</section>'; }
    for (i = 0; i < cost; i++) { out += '<i>' + pix(PIXELS.shard, 2, i < have ? {} : { shadow: Mood.on() ? '#59659f' : '#d9c9a3' }) + '</i>'; }
    return '<section class="shards"><p><b>알 조각</b> ' + have + ' / ' + cost + (k.shards < 0 ? '<br><small>다음 조각 ' + (-k.shards) + '개는 먼저 깨어난 알에 채워요</small>' : '') + '</p><div class="pieces" aria-hidden="true">' + out + '</div></section>';
  }
  function when(x) { return x.due ? (x.due < today ? '기한 지남' : x.due === today ? '오늘까지' : dateText(x.due) + '까지') : ''; }
  /* 일정도 시각에 따라 아침, 낮, 저녁에 함께 넣는다 */
  function partOf(x) { var t = R.timeOf(x); return !R.isEvent(x) ? x.slot : !t ? '하루 종일' : t < '12:00' ? '아침' : t < '18:00' ? '낮' : '저녁'; }
  VIEWS.kid = function () {
    var kid = ui.kid, k = state.kids[kid], m = k.monsters[k.partner], rec = R.getRec(state, kid, today), st = R.status(state, kid, today), pr = R.progress(m), ev = R.eventsFor(state, 'all', today, false), slots = '', msg;
    ['하루 종일'].concat(R.SLOTS).forEach(function (sl) {
      var l = rec.list.filter(function (x) { return partOf(x) === sl; }), n = l.filter(function (x) { return rec.checks[R.keyOf(x)]; }).length;
      if (!l.length) { return; }
      slots += '<h3 class="part' + (n === l.length ? ' full' : '') + '">' + sl + ' <small>' + (n === l.length ? '다 했어요!' : l.length + '개 중 ' + n + '개') + '</small></h3><ul class="missions">' + l.map(function (x) {
        var key = R.keyOf(x), on = !!rec.checks[key], ok = rec.ok.hasOwnProperty(key), sub = (R.timeOf(x) ? '<b class="at">' + R.timeOf(x) + '</b> ' : ''), tag = '';
        if (ok) { tag = '<span class="tag mine">확인!</span>'; } else if (on) { tag = '<span class="tag">기다림</span>'; }
        return '<li><button type="button" class="mission' + (on ? ' on' : '') + (ok ? ' ok' : '') + '" data-act="check" data-a="' + esc(key) + '" aria-pressed="' + on + '"' + (ok ? ' disabled' : '') + '><span class="in"><span class="box">' + (on ? pix(PIXELS.check, 2) : '') + '</span><span class="t">' + sub + esc(x.title) + (x.due && !on ? '<small class="due">' + when(x) + '</small>' : '') + (rec.redo[key] && !on ? '<small class="due again">다시 해 보자</small>' : '') + '</span>' + tag + '</span></button></li>';
      }).join('') + '</ul>';
    });
    if (!st.total) { msg = '오늘은 미션이 없어요. 푹 쉬어요.'; }
    else if (st.ok === st.total) { msg = '모두 확인받았어요. 정말 멋져요!'; }
    else if (st.done === st.total) { msg = '오늘 미션을 다 했어요! 확인을 기다려요.'; }
    else if (st.need && st.done >= st.need) { msg = '오늘은 성공! 남은 것도 할 수 있으면 해 봐요.'; }
    else if (st.need) { msg = (st.need - st.done) + '개만 더 하면 오늘은 성공이에요.'; }
    else { msg = '기한이 넉넉한 미션이에요. 할 수 있을 때 해 봐요.'; }
    return top(esc(nameOf(kid)) + '의 방', btn('book', '도감', { a: kid })) + '<main class="two"><section class="left"><div class="wall big w-' + k.partner + '" id="room-' + kid + '">' + festive() + pane(kid).replace('<span', '<button type="button" aria-label="창밖 보기"').replace('</span>', '</button>') + '<p class="bubble" id="say-' + kid + '"' + (ui.say ? ' role="status"' : '') + '>' + esc(ui.say || speech(kid)) + '</p>' + things(kid) + crowd(kid) + '</div>' + powerBtn(kid) + boxPanel(kid) +
      '<div class="panel"><h2>' + esc(nick(k.partner, m)) + (m.name ? ' <small>' + species(k.partner).stages[m.stage - 1].name + '</small>' : '') + '</h2>' +
      (pr.next === null ? '<p>황금 테두리까지 다 자랐어요. 확인 ' + m.count + '번!</p>' : bar(pr.ratio, 0, '확인 ' + m.count + '번') + '<p>확인 <b>' + pr.left + '번</b> 더 받으면 ' + (m.stage === 3 ? '황금 테두리가 생겨요' : '진화해요') + '</p>') + '</div>' +
      shardBox(kid) + (ev.length ? '<div class="panel"><h2>온 가족 일정</h2>' + eventList(ev) + '</div>' : '') + '</section>' +
      '<section class="right-col"><div class="panel list"><h2>오늘 할 일' + (st.total ? ' <small>' + st.total + '개 중 ' + st.done + '개</small>' : '') + '</h2><p class="msg">' + msg + '</p>' + slots + '</div></section></main>';
  };
  /* 필살기: 기를 모았다가 터뜨린다. 단계만큼 이어서 터진다(js/power.js). mini는 혼자 노는 작은 장난 */
  function unleash(kid, mini, key) {
    var a = crew(kid).filter(function (x) { return x.key === (key || 'p'); })[0], c = el((mini ? 'pw2-' : 'pw-') + kid), w = walker(kid, key || 'p'), p = LIFE[kid], now = Date.now(), box, A, b, name;
    if (!a || !c || !w || now < (p.busy || 0) || (mini && (still() || now < (p.mini || 0)))) { return; }
    box = c.parentNode; A = c.getBoundingClientRect(); b = w.querySelector('.face').getBoundingClientRect(); name = Power.nameOf(a.id, a.m.stage);
    if (mini) { p.mini = now + Power.length(1, true) + 700; } else { p.busy = now + Power.length(a.m.stage) + 200; p.act = p.busy + 2000; }
    function act(cls) { w.classList.remove('hop', 'going', 'tickle', 'spin', 'pw-charge', 'pw-slam', 'pw-spin', 'pw-rays', 'pw-rise'); void w.offsetWidth; if (cls) { w.classList.add(cls); } }
    c.width = Math.ceil(A.width / 4); c.height = Math.ceil(A.height / 4);
    function shout(t, cls) { var q = el('say-' + kid); if (q) { q.classList.remove('dream'); q.textContent = t; q.classList[cls ? 'add' : 'remove']('shout'); } }
    if (!mini) { ui.say = heard = null; p.line = { text: name + '!', until: p.busy, key: a.key }; p.full = p.busy; p.talk = p.busy + 2500; tail(kid); if (still()) { shout(name + '!', true); return; } act('pw-charge'); shout('흐으읍...'); }
    Power.play(c, { id: a.id, stage: a.m.stage, gold: a.m.gold, mini: mini, x: (b.left - A.left + b.width / 2) / 4, y: (b.top - A.top + b.height / 2) / 4, r: b.width / 8, floor: (b.bottom - A.top) / 4 - 2,
      onWave: function (n, end) { act('pw-' + Power.move(a.id)); if (!mini && n === 1) { shout(name + '!', true); } if (!mini && end) { hopAll(kid, a.key); } if (!mini && a.m.stage > 1 && end) { box.classList.remove('quake'); void box.offsetWidth; box.classList.add('quake'); } },
      onEnd: function () { act(''); if (mini) { return; } box.classList.remove('quake'); keysOf(kid, 'baby').slice(0, 2).forEach(function (x, i) { setTimeout(function () { unleash(kid, true, x); }, 700 + i * 1800); }); } }); /* 꼬물이들이 따라 해 본다 */
  }
  /* 필살기를 쓰는 동안에는 화면을 새로 그리지 않는다 */
  function performing() { var now = Date.now(); return R.KIDS.some(function (kid) { var f = LIFE[kid].full || 0; return now < f && f < now + 10000; }); }
  function powerLabel(kid) { var n = Power.rest(drafts['pw:' + kid], Date.now()); return n ? n + '분 뒤에 또!' : '필살기!'; }
  function powerBtn(kid) { return btn('power', powerLabel(kid), { a: kid, cls: 'main pw-go', off: !!Power.rest(drafts['pw:' + kid], Date.now()) }); }
  ACT.power = function (kid) {
    var now = Date.now();
    if (Power.rest(drafts['pw:' + kid], now) || now < (LIFE[kid].busy || 0)) { return; }
    unleash(kid, false, 'p'); saveDraft('pw:' + kid, now); powerTick();
  };
  function powerTick() { var b = app.querySelector('.pw-go'), t; if (b) { t = powerLabel(ui.kid); if (b.textContent !== t) { b.textContent = t; b.disabled = t !== '필살기!'; } } }
  var tapped = { key: '', at: 0 }; /* 빠르게 두 번 눌러 체크가 바로 풀리지 않게 */
  ACT.check = function (key) {
    if (tapped.key === ui.kid + key && Math.abs(Date.now() - tapped.at) < 500) { return; } tapped = { key: ui.kid + key, at: Date.now() };
    var kid = ui.kid, k = state.kids[kid], rec = R.getRec(state, kid, today), lines, on, item, all;
    if (!R.toggle(state, kid, today, key)) { return; }
    save();
    on = rec.checks[key]; lines = SAY[k.partner]; all = on && R.doneCount(rec) === rec.list.length; LIFE[kid].line = null; LIFE[kid].busy = LIFE[kid].full = 0;
    if (!on) { ui.say = '괜찮아, 할 때 다시 눌러 줘.'; }
    else if (all) { ui.say = '우아, 오늘 미션을 다 했어!'; }
    else { do { lines = SAY[k.partner][Math.floor(Math.random() * 4)]; } while (lines === ui.say); ui.say = lines; }
    render();
    if (!on) { return; }
    item = rec.list.filter(function (x) { return R.keyOf(x) === key; })[0];
    if (firstBite(kid, key)) { feed(kid, all ? Fun.CAKE : Fun.snackFor(item), all); } else { hop(kid); }
  };

  /* ---------------- 4. 진화 ---------------- */
  VIEWS.evo = function () {
    var m = state.kids[ui.kid].monsters[ui.id];
    return '<div class="stage night"><h1 id="evo-t">어? ' + esc(nick(ui.id, m)) + '의 모습이...</h1><div class="hero" id="evo"></div><p id="evo-p">&nbsp;</p><div id="evo-b" class="hold"></div></div>';
  };
  AFTER.evo = function () {
    var id = ui.id, m = state.kids[ui.kid].monsters[id], to = R.pendingEvo(m), from = m.stage, s = narrow() ? 7 : 10, n = 0, old = nick(id, m), box = el('evo');
    if (!to) { openKid(ui.kid); return; }
    var stage = to === 'gold' ? 3 : to;
    function shadow(st, gold) { box.innerHTML = sprite(id, st, s, { shadow: '#8fa4e8', gold: gold ? '#ffc21a' : null }); }
    function reveal() {
      R.finishEvo(m); save();
      box.innerHTML = monster(id, m, s); if (!still()) { box.classList.add('hop'); }
      el('evo-t').textContent = to === 'gold' ? '황금 테두리가 생겼어요!' : withRo(species(id).stages[stage - 1].name) + ' 진화했어요!';
      el('evo-p').textContent = to === 'gold' ? old + ', 확인을 ' + m.count + '번이나 받았어요.' : species(id).stages[stage - 1].desc;
      el('evo-b').innerHTML = btn('evo-ok', '정말 멋져!', { cls: 'main' }); el('evo-b').firstChild.focus();
    }
    /* 한 번 바뀌는 데 0.4초: 1초에 3번을 넘지 않는다 */
    function blink() { if (n >= 10) { reveal(); return; } if (to === 'gold') { shadow(3, n % 2 === 1); } else { shadow(n % 2 ? stage : from); } n++; later(blink, 400); }
    if (still()) { reveal(); } else { box.innerHTML = monster(id, m, s); later(blink, 1200); }
  };
  ACT['evo-ok'] = function () { openKid(ui.kid, '나 이만큼 자랐어!'); };

  /* ---------------- 5. 알 부화 ---------------- */
  VIEWS.egg = function () {
    var n = ui.taps || 0;
    return '<div class="stage night"><h1>' + ['알을 톡톡 두드려 보세요', '톡! 금이 갔어요', '한 번만 더!'][n] + '</h1><button type="button" class="egg" data-act="tap" aria-label="알 두드리기, ' + (3 - n) + '번 남았어요">' + pix(PIXELS.egg[n], narrow() ? 9 : 14) + '</button><p>' + (3 - n) + '번 남았어요</p>' + btn('kid', '나중에 할래요', { a: ui.kid }) + '</div>';
  };
  ACT.egg = function (kid) { if (R.eggReady(state.kids[kid])) { go('egg', { kid: kid, taps: 0 }); } };
  ACT.tap = function () {
    ui.taps = (ui.taps || 0) + 1;
    if (ui.taps >= 3) { R.hatch(state.kids[ui.kid], Math.random); save(); openKid(ui.kid); return; }
    render(); app.querySelector('.egg').classList.add('shake');
  };

  /* ---------------- 6. 도감 ---------------- */
  VIEWS.book = function () {
    var k = state.kids[ui.kid];
    return top(esc(nameOf(ui.kid)) + '의 도감', btn('kid', '내 방', { a: ui.kid })) + '<div class="six book">' + R.IDS.map(function (id) {
      var s = species(id), m = k.monsters[id];
      return '<section class="entry"><div class="wall w-' + id + '"><span class="sign">' + s.routine + '</span><div class="trio">' + [1, 2, 3].map(function (n) {
        var seen = m && n <= m.stage;
        return '<span>' + sprite(id, n, 3, seen ? { label: s.stages[n - 1].name, gold: m.gold && n === 3 ? '#ffc21a' : null } : { shadow: '#3a4675', label: '아직 못 본 모습' }) + '</span>';
      }).join('') + '</div></div><div class="cap"><b>' + (m ? esc(nick(id, m)) : '아직 못 만났어요') + '</b><span>' + (m ? (m.name ? s.stages[m.stage - 1].name + ', ' : '') + '확인 ' + m.count + '번' : '알에서 나올 수 있어요') + '</span>' +
        (m ? (k.partner === id ? '<span class="now-p">지금 짝꿍</span>' : btn('partner', '짝꿍으로', { a: id })) : '') + '</div></section>';
    }).join('') + '</div>' + guestBook();
  };
  ACT.book = function (kid) { go('book', { kid: kid }); };
  ACT.partner = function (id) { go('pin', { kid: ui.kid, id: id }); };

  /* ---------------- 비밀번호 ---------------- */
  VIEWS.pin = function () {
    var i, dots = '', keys = '', t = ui.typed || '';
    for (i = 0; i < 4; i++) { dots += '<i' + (i < t.length ? ' class="on"' : '') + '></i>'; }
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].forEach(function (d) { keys += d === '' ? '<span></span>' : btn('key', d === 'x' ? '지움' : d, { a: d }); });
    return top('짝꿍 바꾸기') + '<div class="pin"><p>부모 비밀번호 네 자리를 눌러 주세요.</p><div class="dots" role="img" aria-label="' + t.length + '자리 입력">' + dots + '</div><p class="err" role="alert">' + (ui.err || '') + '</p><div class="keys">' + keys + '</div>' + '<p>비밀번호는 부모 앱의 설정에서 바꿀 수 있어요.</p>' + '</div>';
  };
  function unlock() {
    R.setPartner(state, ui.kid, ui.id, today); save(); openKid(ui.kid, '다시 만나서 반가워!');
  }
  ACT.key = function (d) {
    ui.err = ''; ui.typed = d === 'x' ? (ui.typed || '').slice(0, -1) : ((ui.typed || '') + d).slice(0, 4);
    if (ui.typed.length === 4) { if (ui.typed === state.settings.pin) { unlock(); return; } ui.typed = ''; ui.err = '비밀번호가 달라요. 다시 눌러 주세요.'; }
    render();
  };
  /* ---------------- 7. 부모 화면 ---------------- */
  var TABS = [['ok', '확인'], ['missions', '미션'], ['events', '일정'], ['talk', '한마디'], ['gift', '선물'], ['set', '설정']];
  VIEWS.admin = function () {
    var n = R.waiting(state).length, tab = ui.tab || TABS[0][0];
    if (!PARENT) { return top('부모 앱과 연결하기') + '<main class="admin first">' + syncPanel() + '</main>'; } /* 아이 앱에는 연결 칸만 있다 */
    if (!sync.on()) { return '<header class="top solo"><h1>우리 집 몬스터 부모 앱</h1></header><main class="admin first">' + syncPanel() + '</main>'; }
    ui.tab = tab;
    return '<header class="top solo"><h1>우리 집 몬스터 부모 앱</h1></header>' +
      '<nav class="tabs">' + TABS.map(function (t) { return btn('tab', t[1] + (t[0] === 'ok' && n ? ' ' + n : ''), { a: t[0], cls: tab === t[0] ? 'cur' : '', attr: tab === t[0] ? ' aria-current="page"' : '' }); }).join('') + '</nav><main class="admin">' + PANES[tab]() + '</main>';
  };
  ACT.tab = function (t) { go('admin', { tab: t }); };

  /* ---- 확인: 하나씩. just는 방금 한 일이라 한 번에 취소할 수 있다 ---- */
  var PANES = {}, just = null, lastOk = 0;
  function recOf(j) { return R.getRec(state, j.kid, j.date); }
  function dayName(d) { return d === today ? '오늘' : d === R.addDays(today, -1) ? '어제' : dateText(d); }
  function askRow(w) {
    var can = w.date === today || w.item.due, a = w.kid + '|' + w.date, sub = [dayName(w.date), R.isEvent(w.item) ? ('일정 ' + R.timeOf(w.item)).trim() : w.item.slot];
    if (w.item.due) { sub.push(when(w.item)); }
    return '<li class="ask tight"><p><b>' + esc(w.item.title) + '</b><span>' + sub.join(', ') + '</span></p><div class="pair2">' + btn('back', can ? '다시' : '안 함', { a: a, b: w.key, attr: ' aria-label="' + esc(w.item.title) + ', ' + (can ? '다시 해 보자' : '안 함') + '"' }) + btn('ok', '확인', { a: a, b: w.key, cls: 'main', attr: ' aria-label="' + esc(w.item.title) + ' 확인"' }) + '</div></li>';
  }
  function foldBtn(id, label) { return btn('fold', label + '<span class="fold-go">' + (ui[id] ? '접기' : '보기') + '</span>', { a: id, cls: 'fold', attr: ' aria-expanded="' + !!ui[id] + '"' }); }
  ACT.fold = function (id) { ui[id] = !ui[id]; render(); };
  PANES.ok = function () {
    var all = R.waiting(state), out = '<div class="line"><p id="sync-line" role="status">' + syncLine() + '</p>' + refreshBtn() + '</div>';
    if (just && (just.ok ? !recOf(just) || !recOf(just).ok.hasOwnProperty(just.key) : !recOf(just) || recOf(just).checks[just.key])) { just = null; }
    if (just) { out += '<div class="strip"><p>' + (just.ok ? '방금 확인: ' : '방금 돌려보냄: ') + esc(nameOf(just.kid)) + ', ' + esc(just.title) + '</p>' + btn('undo', '취소') + '</div>'; }
    return out + '<div class="cols">' + R.KIDS.map(function (kid) {
      var mine = all.filter(function (w) { return w.kid === kid; }), rec = R.getRec(state, kid, today), st = R.status(state, kid, today), oks = rec.list.filter(function (x) { return rec.ok.hasOwnProperty(R.keyOf(x)); }), left = rec.list.filter(function (x) { return !rec.checks[R.keyOf(x)]; });
      return '<section class="panel"><h2>' + esc(nameOf(kid)) + ' <small>' + (st.total ? '오늘 ' + st.total + '개 중 ' + st.done + '개 했어요' : '오늘은 미션이 없어요') + '</small></h2>' +
        (mine.length ? '<ul class="asks">' + mine.map(askRow).join('') + '</ul>' : '<p class="empty">기다리는 일이 없어요.</p>') +
        (left.length ? '<h3>아직 안 한 일 <small>' + left.length + '개</small></h3><ul class="chips">' + left.map(function (x) { return '<li>' + esc(x.title) + (rec.redo[R.keyOf(x)] ? ' <em>다시 하는 중</em>' : '') + '</li>'; }).join('') + '</ul>' : '') +
        (oks.length ? foldBtn('ok-' + kid, '오늘 확인한 일 ' + oks.length + '개') + (!ui['ok-' + kid] ? '' : '<ul class="items">' + oks.map(function (x) { return '<li><span class="what">' + esc(x.title) + '</span>' + btn('cancel', '취소', { a: kid + '|' + today, b: R.keyOf(x), attr: ' aria-label="' + esc(x.title) + ' 확인 취소"' }) + '</li>'; }).join('') + '</ul>') : '') + '</section>';
    }).join('') + '</div>';
  };
  /* 누르면 줄이 당겨 올라오므로, 두 번 누름이 다음 일까지 확인하지 않게 잠깐 쉰다 */
  function quick() { var t = Date.now(), q = t - lastOk < 450; if (!q) { lastOk = t; } return q; }
  function titleOf(p, key) { var i, l = R.getRec(state, p[0], p[1]).list; for (i = 0; i < l.length; i++) { if (R.keyOf(l[i]) === key) { return l[i].title; } } return ''; }
  ACT.ok = function (a, key) {
    var p = a.split('|'), r;
    if (quick()) { return; }
    r = R.accept(state, p[0], p[1], key); if (!r) { render(); return; }
    just = { ok: true, kid: p[0], date: p[1], key: key, title: titleOf(p, key) }; save(); render();
    if (r.shard) { toast(nameOf(p[0]) + ', 성공한 날이에요. 알 조각 1개를 받았어요.'); }
  };
  ACT.back = function (a, key) {
    var p = a.split('|');
    if (quick()) { return; }
    if (!R.sendBack(state, p[0], p[1], key, today)) { render(); return; }
    just = { ok: false, kid: p[0], date: p[1], key: key, title: titleOf(p, key) }; save(); render();
  };
  ACT.cancel = function (a, key) { var p = a.split('|'); if (R.cancel(state, p[0], p[1], key)) { just = null; save(); render(); toast('확인을 취소했어요. 다시 기다리는 일이 됐어요.'); } };
  ACT.undo = function () {
    if (!just) { return; }
    if (just.ok) { R.cancel(state, just.kid, just.date, just.key); } else { R.toggle(state, just.kid, just.date, just.key); R.syncDay(state, today); }
    just = null; save(); render();
  };

  /* 미션과 일정은 같은 틀을 쓴다 */
  var KIND = {
    missions: { word: '미션', cols: '대상, 시간대, 미션 이름, 루틴, 요일 또는 날짜', help: '대상은 첫째, 둘째, 둘 다. 시간대는 아침, 낮, 저녁. 루틴은 운동, 잠자리, 정리, 공부, 양치, 독서, 없음. 요일은 매일, 평일, 월수금처럼. 하루만이면 1/5, 그날까지면 1/5까지나 금요일까지로 써요.', parse: Bulk.parseMissions, format: Bulk.formatMissions, same: Bulk.clash,
      text: function (m) { return '<b>' + esc(m.title) + '</b><span>' + esc(nameOf(m.who)) + ', ' + m.slot + ', ' + (R.ROUTINES[m.routine] || '루틴 없음') + ', ' + (m.days ? Bulk.dayText(m.days) : dateText(m.date || m.due) + (m.due ? '까지' : '')) + ((m.date || m.due || today) < today ? ' (지남)' : '') + '</span>'; } },
    events: { word: '일정', cols: '대상, 시각, 내용, 날짜 또는 요일', help: '대상은 아빠, 엄마, 첫째, 둘째, 둘 다, 온 가족. 시각은 19:00처럼, 하루 종일이면 종일. 날짜는 1/5, 매주 반복이면 월수처럼 써요.', parse: Bulk.parseEvents, format: Bulk.formatEvents, same: Bulk.sameEvent,
      text: function (e) { return '<b>' + esc(e.title) + '</b><span>' + esc(nameOf(e.who)) + ', ' + (e.time || '종일') + ', ' + (e.date ? e.date.slice(0, 4) + '년 ' + dateText(e.date) : '매주 ' + Bulk.dayText(e.days)) + (e.date && e.date < today ? ' (지남)' : '') + '</span>'; } }
  };
  /* 사람마다 묶고, 미션은 시간대 순서, 일정은 매주 반복 다음에 날짜 순서. 지난 것은 접어 둔다 */
  function endOf(x) { return x.date || x.due || ''; }
  function rank(x) { return (endOf(x) || '0') + '|' + (x.slot ? R.SLOTS.indexOf(x.slot) : x.time || ''); }
  function brief(x) {
    var d = x.days ? Bulk.dayText(x.days) : (+endOf(x).slice(5, 7)) + '/' + (+endOf(x).slice(8)) + ' ' + WEEK[R.weekday(endOf(x))].charAt(0) + (x.due ? '까지' : '');
    return '<b>' + esc(x.title) + '</b> <span>' + (x.slot || x.time || '종일') + ', ' + d + '</span>';
  }
  function grouped(kind) {
    var all = state[kind].map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { var p = rank(a.x), q = rank(b.x); return p < q ? -1 : p > q ? 1 : a.i - b.i; });
    function old(r) { return !!endOf(r.x) && endOf(r.x) < today; }
    function rows(l, who) { return '<ul class="items slim">' + l.map(function (r) { return '<li><span class="what">' + (who ? esc(nameOf(r.x.who)) + ' ' : '') + brief(r.x) + '</span>' + btn('del', '삭제', { a: kind, b: Sync.canon(r.x), attr: ' aria-label="' + esc(r.x.title) + ' 삭제"' }) + '</li>'; }).join('') + '</ul>'; }
    var gone = all.filter(old);
    return ['k1', 'k2', 'both', 'all', 'dad', 'mom'].map(function (w) {
      var l = all.filter(function (r) { return r.x.who === w && !old(r); });
      return l.length ? '<h3>' + esc(nameOf(w)) + ' <small>' + l.length + '개</small></h3>' + rows(l) : '';
    }).join('') + (gone.length ? foldBtn('gone', '지난 것 ' + gone.length + '개') + (ui.gone ? rows(gone, true) : '') : '');
  }
  function bulkPane(kind) {
    var K = KIND[kind], list = state[kind];
    return '<div class="cols wide-left"><section class="panel"><h2>한꺼번에 넣기</h2><p id="bh">한 줄에 하나씩 써요. <b>' + K.cols + '</b></p>' + foldBtn('help', '쓰는 법') + (ui.help ? '<p>' + K.help + ' 엑셀이나 구글 시트에서 복사해 붙여도 돼요.</p>' : '') + '<textarea id="bulk" rows="' + (draft('bulk:' + kind, '') ? 8 : 4) + '" aria-label="' + K.word + ' 한꺼번에 넣기" aria-describedby="bh" data-draft="bulk:' + kind + '" autocapitalize="off" autocorrect="off" spellcheck="false">' + esc(draft('bulk:' + kind, '')) + '</textarea>' +
      '<div class="row">' + btn('bulk-load', '현재 목록 불러오기', { a: kind, off: !list.length }) + btn('bulk-ex', '예시 넣기', { a: kind }) + btn('bulk-pv', '미리보기', { a: kind, cls: 'main' }) + '</div><div id="pv">' + (ui.pv ? previewHtml(kind) : '') + '</div></section>' +
      '<section class="panel"><h2>지금 ' + K.word + ' <small>' + list.length + '개</small></h2>' + (state.prev[kind] ? '<div class="row">' + btn('bulk-undo', '방금 바꾼 것 되돌리기', { a: kind }) + '</div>' : '') + (list.length ? grouped(kind) : '<p>아직 없어요. 왼쪽 칸에 써 넣거나 "예시 넣기"로 시작해 보세요.</p>') + '</section></div>';
  }
  function previewHtml(kind) {
    var K = KIND[kind], good = ui.pv.filter(function (r) { return r.item; }), bad = ui.pv.length - good.length, fresh = good.filter(function (r) { return !r.dup; }).length;
    if (!ui.pv.length) { return '<p class="warn">넣을 내용이 없어요. 한 줄 이상 써 주세요.</p>'; }
    return '<h3>미리보기 <small>' + good.length + '개 좋아요' + (bad ? ', ' + bad + '줄은 고쳐야 해요' : '') + '</small></h3><ul class="items pv">' + ui.pv.map(function (r) {
      return r.item ? '<li><span class="what">' + K.text(r.item) + (r.notes.length || r.dup ? '<em>' + r.notes.concat(r.dup ? ['이미 있어서 추가할 때는 건너뛰어요'] : []).join('. ') + '</em>' : '') + '</span></li>' : '<li class="bad"><span class="what"><b>' + r.line + '번째 줄: ' + esc(r.raw) + '</b><span>' + esc(r.error) + '</span></span></li>';
    }).join('') + '</ul>' + (bad ? '<p>"추가하기"는 맞는 줄만 넣고, 고칠 줄은 입력칸에 남겨요. "전체 바꾸기"는 모두 고친 뒤에 할 수 있어요.</p>' : '') +
      '<div class="row">' + btn('bulk-add', '추가하기', { a: kind, cls: 'main', off: !fresh }) + btn('bulk-all', '전체 바꾸기', { a: kind, off: !!bad || !good.length }) + '</div>';
  }
  PANES.missions = function () { return bulkPane('missions'); };
  PANES.events = function () { return bulkPane('events'); };
  function changeList(kind, list) { state.prev[kind] = state[kind]; state[kind] = list; R.syncDay(state, today); save(); }
  function setBulk(kind, text) { saveDraft('bulk:' + kind, text); ui.pv = null; render(); }
  ACT['bulk-load'] = function (kind) {
    var t = KIND[kind].format(state[kind]);
    function put() { setBulk(kind, t); }
    if (el('bulk').value.trim() && el('bulk').value.trim() !== t) { openModal({ title: '입력칸의 글을 바꿀까요?', body: '지금 쓰던 글이 사라지고 현재 목록이 들어와요.', yes: '바꾸기', act: put }); } else { put(); }
  };
  ACT['bulk-ex'] = function (kind) { var v = el('bulk').value.replace(/\s+$/, ''); setBulk(kind, (v ? v + '\n' : '') + EXAMPLE[kind]); };
  ACT['bulk-pv'] = function (kind) {
    var K = KIND[kind];
    ui.pv = K.parse(el('bulk').value, { today: today, names: state.settings.names });
    ui.pv.forEach(function (r) { r.dup = !!r.item && state[kind].some(function (x) { return K.same(x, r.item); }); });
    el('pv').innerHTML = previewHtml(kind);
    el('pv').scrollIntoView(false);
  };
  ACT['bulk-add'] = function (kind) {
    var add = ui.pv.filter(function (r) { return r.item && !r.dup; }).map(function (r) { return r.item; }), rest = ui.pv.filter(function (r) { return !r.item; }).map(function (r) { return r.raw; });
    changeList(kind, state[kind].concat(add)); setBulk(kind, rest.join('\n')); toast(add.length + '개를 추가했어요.' + (rest.length ? ' ' + rest.length + '줄은 고쳐 주세요.' : ''));
  };
  ACT['bulk-all'] = function (kind) {
    var list = ui.pv.map(function (r) { return r.item; }), W = KIND[kind].word;
    openModal({ title: W + ' 전체를 바꿀까요?', body: '지금 있는 ' + state[kind].length + '개를 지우고 ' + list.length + '개로 바꿔요.' + (kind === 'missions' ? ' 대상, 시간대, 이름이 같은 미션은 오늘 체크가 남아요.' : ''), yes: '전체 바꾸기', act: function () { changeList(kind, list); setBulk(kind, null); toast(W + ' 전체를 바꿨어요.'); } });
  };
  ACT['bulk-undo'] = function (kind) { state[kind] = state.prev[kind]; state.prev[kind] = null; R.syncDay(state, today); save(); render(); toast('되돌렸어요.'); };
  /* 순서가 아니라 내용으로 찾는다. 글을 쓰는 동안 다른 기기에서 목록이 바뀌었을 수 있다 */
  ACT.del = function (kind, key) { var i = state[kind].map(Sync.canon).indexOf(key), t; if (i < 0) { render(); return; } t = state[kind][i].title; changeList(kind, state[kind].filter(function (x, j) { return j !== i; })); render(); toast('"' + t + '" 삭제. 위의 버튼으로 되돌릴 수 있어요.'); };

  function field(id, label, value, attr) { return '<label for="' + id + '">' + label + '</label><input id="' + id + '" type="text" autocomplete="off" data-draft="set:' + id + '" value="' + esc(draft('set:' + id, value)) + '"' + (attr || '') + '>'; }
  /* ---- 기기 함께 쓰기 ---- */
  var SYNC_ERR = {
    net: '인터넷에 연결되지 않았어요. 기록은 이 기기에 남아 있고, 연결되면 저절로 맞춰요.', key: '연결 주소가 맞지 않아요. 시트의 연결 주소를 다시 확인해 주세요.',
    page: '구글 시트가 답하지 않아요. 배포할 때 액세스 권한을 "모든 사용자"로 했는지 확인해 주세요.', busy: '다른 기기가 저장하는 중이에요. 잠시 뒤 다시 맞춰요.',
    old: '시트의 기록이 이 기기보다 오래됐어요. 연결을 끊고 다시 연결해 주세요.', big: '기록이 너무 커서 저장하지 못했어요.', bad: '시트가 기록을 읽지 못했어요. 잠시 뒤 다시 해 주세요.'
  };
  function shared() { return sync.on() ? ' 함께 쓰는 다른 기기도 똑같이 바뀌어요.' : ''; }
  function syncLine() {
    var st = sync.status();
    if (Store.loadTest()) { return '시험 중에는 맞추기를 쉬어요.'; }
    if (st.error) { return SYNC_ERR[st.error] || SYNC_ERR.bad; }
    if (!st.at) { return '맞추는 중이에요.'; }
    return (sync.waiting() ? '보낼 기록이 있어요. ' : '모두 맞췄어요. ') + '마지막 ' + clockText(new Date(st.at));
  }
  function syncPanel() {
    if (!sync.on()) {
      return '<div class="panel"><h2>' + (PARENT ? '아이패드와 연결하기' : '부모 앱과 연결하기') + '</h2><p>' + (PARENT ? '연결하면 아이들이 한 일이 여기로 와요.' : '연결하면 부모 앱에서 한 일을 확인할 수 있어요.') + '</p><label for="code">시트의 연결 주소를 붙여 넣어 주세요</label><input id="code" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" value="' + esc(ui.code || '') + '"><p class="err" id="code-err" role="alert"></p>' + btn('link', '연결하기', { cls: 'main' }) + '</div>';
    }
    return '<div class="panel"><h2>기기 함께 쓰기</h2><p id="sync-line" role="status">' + syncLine() + '</p><div class="row">' + btn('sync', '지금 맞추기', { cls: 'main' }) + btn('unlink', '연결 끊기') + '</div></div>';
  }
  function safe() { return !ui.modal && !performing() && ['home', 'choose', 'kid', 'book', 'deco', 'admin'].indexOf(ui.view) >= 0 && Date.now() - last > 700; }
  /* 새로 고침: 시트와 바로 맞추고, 새 판이 올라왔으면 새로 연다 */
  var asked = false;
  function refreshBtn() { return btn('refresh', asked ? '맞추는 중' : '새로 고침', { off: asked }); }
  function relabel() { var b = document.querySelector('[data-act="refresh"]'); if (b) { b.textContent = asked ? '맞추는 중' : '새로 고침'; b.disabled = asked; } }
  ACT.refresh = function () {
    if (Store.loadTest()) { toast(syncLine()); return; }
    asked = true; relabel(); setTimeout(syncNow, 800);
  };
  function syncNow() { lastSync = Date.now(); sync.run(); }
  function startSync() {
    sync = Sync.create({
      load: Store.loadSync, save: Store.saveSync, send: Store.send, beacon: Store.beacon, ready: function () { var ok = safe(); if (!ok) { lastSync = Date.now() - SYNC_MS + 3000; } return ok; }, /* 만지는 중이면 3초 뒤에 다시 받는다 */
      paused: function () { return !!Store.loadTest(); },
      get: function () { return state; },
      apply: function (s) {
        var old = state, before = Sync.canon(state), a = document.activeElement, typing = a && /^(INPUT|TEXTAREA)$/.test(a.tagName);
        state = R.normalize(s); R.syncDay(state, today); Store.save(state);
        if (Sync.canon(state) === before) { return; }
        if (ui.view === 'choose' && state.kids[ui.kid].partner) { go('home'); return; }
        if (ui.view === 'deco' && !state.kids[ui.kid].partner) { go('home'); return; }
        if (ui.view === 'kid') { cheer(old); return; }
        if (!typing) { render(); }
      },
      changed: function () {
        var l = el('sync-line'), e = sync.status().error; if (l) { l.textContent = syncLine(); }
        if (asked) { asked = false; relabel(); toast(e ? syncLine() : '새로 맞췄어요. 앱은 ' + buildText() + ' 판이에요.'); if (!e) { fresh(true); } }
      }
    });
  }
  /* 아이가 방을 보고 있을 때 확인이 도착했다 */
  function cheer(old) {
    var kid = ui.kid, a = R.getRec(old, kid, today), b = R.getRec(state, kid, today), n = Object.keys(b.ok).length - (a ? Object.keys(a.ok).length : 0), k = state.kids[kid], grew = k.partner && k.monsters[k.partner].count > ((old.kids[kid].monsters[k.partner] || {}).count || 0);
    if (!k.partner || k.naming || Object.keys(k.monsters).some(function (id) { return R.pendingEvo(k.monsters[id]); })) { openKid(kid); return; }
    if (n > 0 || grew) { ui.say = '확인받았어! 나 쑥쑥 크고 있어.'; } else if (Object.keys(b.redo).length > (a ? Object.keys(a.redo).length : 0)) { ui.say = '하나만 다시 해 볼까? 같이 하자!'; }
    render(); if (grew) { hop(kid); }
  }
  function link(conf) {
    function fail(e) { if (el('code-err')) { el('code-err').textContent = SYNC_ERR[e] || SYNC_ERR.bad; } else { toast(SYNC_ERR[e] || SYNC_ERR.bad); } }
    function join() { sync.connect(conf, function (e) { if (e) { fail(e); return; } ui.code = ''; if (!PARENT && ui.view === 'admin') { go('home'); } else if (ui.view === 'admin' || ui.view === 'home') { render(); } toast('연결했어요. 이제 기록이 저절로 맞춰져요.'); }); }
    var used = state.missions.length || state.events.length || state.kids.k1.partner || state.kids.k2.partner;
    toast('연결을 확인하고 있어요.');
    sync.probe(conf, function (e, some) {
      if (e) { fail(e); return; }
      if (some && used) { openModal({ title: '시트의 기록을 가져올까요?', body: '시트에 이미 기록이 있어요. 가져오면 이 기기에 있던 기록은 사라져요.', no: '그만두기', yes: '가져오기', danger: true, act: join }); } else { join(); }
    });
  }
  ACT.link = function () {
    var c = Sync.parseCode(el('code').value); ui.code = el('code').value;
    if (!c) { el('code-err').textContent = '연결 주소가 아니에요. 시트의 "연결 주소" 칸을 통째로 복사해 주세요.'; return; }
    el('code-err').textContent = ''; link(c);
  };
  ACT.sync = function () { if (el('sync-line')) { el('sync-line').textContent = '맞추는 중이에요.'; } setTimeout(syncNow, 800); };
  ACT.unlink = function () { openModal({ title: '연결을 끊을까요?', body: '이 기기의 기록은 그대로 남고, 앞으로는 다른 기기와 맞추지 않아요.', yes: '연결 끊기', act: function () { sync.disconnect(); render(); toast('연결을 끊었어요.'); } }); };

  function backupPanel() { return '<div class="panel"><h2>백업</h2><p>모든 기록을 글로 복사해요. 메모 앱이나 나에게 보내는 메시지에 붙여 두세요. 이름과 비밀번호도 들어 있으니 공개된 곳에는 올리지 마세요.</p>' + btn('backup', '백업 복사하기', { cls: 'main' }) + '<textarea id="backup" class="off" rows="4" readonly aria-label="백업 글"></textarea></div>'; }
  /* ---- 한마디: 몬스터가 아이에게 오늘 하루 전한다 ---- */
  var QUICK = ['오늘도 많이 사랑해!', '학교 잘 다녀와!', '조금만 더 힘내자!', '이제 저녁 먹자!', '오늘 정말 멋졌어!', '양치하고 잘 준비하자.'];
  function seg(act, list, cur) { return '<div class="seg">' + list.map(function (x) { return btn(act, esc(nameOf(x)), { a: x, cls: x === cur ? 'cur' : '', attr: ' aria-pressed="' + (x === cur) + '"' }); }).join('') + '</div>'; }
  PANES.talk = function () {
    var list = (state.msgs || []).filter(function (m) { return m.date === today; }).slice().reverse();
    return '<div class="cols"><section><div class="panel"><h2>몬스터에게 부탁하기</h2><p>몬스터가 말풍선으로 오늘 하루 전해 줘요.</p><h3>누구에게</h3>' + seg('msg-who', ['k1', 'k2', 'both'], draft('msgWho', 'both')) + '<h3>누가</h3>' + seg('msg-from', ['mom', 'dad'], draft('msgFrom', 'mom')) +
      '<label for="msg">한마디</label><input id="msg" type="text" maxlength="40" autocomplete="off" data-draft="msg" placeholder="40자까지" value="' + esc(draft('msg', '')) + '"><p class="err" id="msg-err" role="alert"></p><div class="row quick">' + QUICK.map(function (q) { return btn('msg-fill', q, { a: q }); }).join('') + '</div>' + btn('msg-send', '보내기', { cls: 'main big' }) + '</div></section>' +
      '<section><div class="panel"><h2>오늘 보낸 한마디</h2>' + (list.length ? '<ul class="items">' + list.map(function (m) { return '<li><div class="what"><b>' + esc(m.text) + '</b><span>' + esc(nameOf(m.from)) + ', ' + esc(nameOf(m.who)) + '에게, ' + m.time + '</span></div>' + btn('msg-del', '지우기', { a: Sync.canon(m), attr: ' aria-label="' + esc(m.text) + ' 지우기"' }) + '</li>'; }).join('') + '</ul>' : '<p class="empty">아직 보낸 말이 없어요.</p>') + '</div></section></div>';
  };
  ACT['msg-who'] = function (a) { saveDraft('msgWho', a); render(); };
  ACT['msg-from'] = function (a) { saveDraft('msgFrom', a); render(); };
  ACT['msg-fill'] = function (a) { saveDraft('msg', a); render(); };
  ACT['msg-send'] = function () {
    if (!R.addMsg(state, draft('msgWho', 'both'), draft('msgFrom', 'mom'), el('msg').value, today, hhmm())) { el('msg-err').textContent = '전할 말을 써 주세요.'; return; }
    saveDraft('msg', null); save(); render(); toast('보냈어요. 곧 몬스터가 전해 줄 거예요.');
  };
  ACT['msg-del'] = function (a) { state.msgs = state.msgs.filter(function (m) { return Sync.canon(m) !== a; }); save(); render(); toast('지웠어요.'); };

  /* ---- 선물: 직접 보내기, 오늘과 내일 아침, 쿠폰, 나오는 규칙 ---- */
  function choose(act, list, cur) { return '<div class="seg">' + list.map(function (x) { return btn(act, x[1], { a: x[0], cls: String(x[0]) === String(cur) ? 'cur' : '', attr: ' aria-pressed="' + (String(x[0]) === String(cur)) + '"' }); }).join('') + '</div>'; }
  function coupons(kid) { return state.kids[kid].coupons || []; }
  function toWhom() { var w = draft('giftWho', 'both'); return w === 'both' ? R.KIDS : [w]; }
  function kidGifts(kid) {
    var r = R.getRec(state, kid, boxDay()), t = R.boxTier(state, kid, boxDay()), n = R.boxTier(state, kid, today), more = R.boxMore(state, kid, today), have = state.kids[kid].items || [], x, out;
    x = r && r.box && Deco.item(r.box.i);
    out = '<li><div class="what"><b>오늘 아침</b><span>' + (!r || !(r.box || t) || boxDay() < BOX_FROM ? '상자가 없어요' : Deco.TIERS[r.box ? r.box.t : t] + (r.box ? ', ' + (x ? x.name + ' 나옴' : '간식 나옴') : ', 아직 안 열었어요')) + '</span></div></li>' +
      '<li><div class="what"><b>내일 아침</b><span>' + (n ? '지금은 ' + Deco.TIERS[n] + (more ? ', ' + more + '개 더 하면 ' + Deco.TIERS[n + 1] : '') : '아직 한 일이 없어요') + '</span></div></li>';
    coupons(kid).filter(function (c) { return c.p && !c.o; }).forEach(function (c) { out += '<li><div class="what"><b>보낸 선물: ' + esc(c.t) + '</b><span>' + (c.d > today ? '내일 아침 도착' : '도착함, 아직 안 열었어요') + '</span></div>' + btn('gift-drop', '거두기', { a: kid, b: R.giftKey(c), attr: ' aria-label="' + esc(c.t) + ' 거두기"' }) + '</li>'; });
    return '<div class="panel"><h2>' + esc(nameOf(kid)) + ' <small>꾸미기 ' + Deco.ITEMS.length + '개 중 ' + have.length + '개</small></h2><ul class="items">' + out + '</ul>' + (have.length ? foldBtn('have-' + kid, '모은 꾸미기') + (ui['have-' + kid] ? '<ul class="chips">' + have.map(function (id) { var d = Deco.item(id); return d ? '<li>' + d.name + '</li>' : ''; }).join('') + '</ul>' : '') : '') + '</div>';
  }
  function couponAsk() {
    var out = '', used = [];
    R.KIDS.forEach(function (kid) { coupons(kid).forEach(function (c) {
      var row = '<li><div class="what"><b>' + esc(c.t) + '</b><span>' + esc(nameOf(kid)) + ', ' + dateText(c.d) + (c.o ? '' : ', 아직 안 열었어요') + '</span></div>' + (c.o ? btn('coupon', c.u ? '되돌리기' : '썼어요', { a: kid, b: R.giftKey(c), cls: c.u ? '' : 'main', attr: ' aria-label="' + esc(nameOf(kid)) + ' ' + esc(c.t) + (c.u ? ' 되돌리기"' : ' 썼어요"') }) : '') + '</li>';
      if (c.i || (c.p && !c.o)) { return; }
      if (!c.u) { out += row; } else if (c.u >= R.addDays(today, -7)) { used.push(row); }
    }); });
    return '<div class="panel"><h2>아이들 쿠폰</h2>' + (out ? '<p>약속을 들어준 뒤에 눌러 주세요.</p><ul class="items">' + out + '</ul>' : '<p class="empty">남은 쿠폰이 없어요.</p>') + (used.length ? foldBtn('used', '최근에 쓴 쿠폰 ' + used.length + '장') + (ui.used ? '<ul class="items">' + used.join('') + '</ul>' : '') : '') + '</div>';
  }
  PANES.gift = function () {
    var g = R.giftSet(state), what = draft('giftWhat', 'c'), list = R.couponList(state), id = draft('giftItem', ''), rate = R.RATES[g.rate], free;
    free = Deco.ITEMS.filter(function (x) { return toWhom().every(function (kid) { return (state.kids[kid].items || []).indexOf(x.id) < 0 && !coupons(kid).some(function (c) { return c.i === x.id; }); }); });
    return '<div class="cols"><section>' +
      '<div class="panel"><h2>선물 보내기</h2><h3>누구에게</h3>' + seg('gift-who', ['k1', 'k2', 'both'], draft('giftWho', 'both')) + '<h3>무엇을</h3>' + choose('gift-what', [['c', '쿠폰'], ['i', '꾸미기']], what) +
        (what === 'c' ? '<label for="gift-t">쿠폰에 쓸 말</label><input id="gift-t" type="text" maxlength="20" autocomplete="off" data-draft="giftT" placeholder="20자까지" value="' + esc(draft('giftT', '')) + '"><div class="row quick">' + list.map(function (t) { return btn('gift-fill', esc(t), { a: t }); }).join('') + '</div>'
          : free.length ? '<ul class="wardrobe">' + free.map(function (x) { return '<li><button type="button" class="wear' + (x.id === id ? ' on' : '') + '" data-act="gift-item" data-a="' + x.id + '" aria-pressed="' + (x.id === id) + '"><span class="pic">' + pix(Deco.picture(x), 5) + '</span><b>' + x.name + '</b></button></li>'; }).join('') + '</ul>' : '<p class="empty">줄 수 있는 꾸미기가 없어요. 모두 모았어요.</p>') +
        '<h3>언제</h3>' + choose('gift-when', [['m', '내일 아침'], ['n', '지금 바로']], draft('giftWhen', 'm')) + '<p class="err" id="gift-err" role="alert"></p>' + btn('gift-send', '보내기', { cls: 'main big' }) + '</div>' +
      couponAsk() + '</section><section>' + R.KIDS.map(kidGifts).join('') +
      '<div class="panel"><h2>상자 기준</h2><p>그날 한 일의 수로 다음 날 아침 상자가 정해져요. 할 일이 은 상자 기준보다 적은 날은 다 하면 은 상자예요.</p><div class="pair"><div>' + field('silver', '은 상자', g.silver, ' maxlength="2" inputmode="numeric"') + '</div><div>' + field('gold', '금 상자', g.gold, ' maxlength="2" inputmode="numeric"') + '</div></div><p class="err" id="tier-err" role="alert"></p>' + btn('save-tier', '기준 저장', { cls: 'main' }) + '</div>' +
      '<div class="panel"><h2>꾸미기가 나오는 정도</h2>' + choose('gift-rate', [[0, '가끔'], [1, '보통'], [2, '자주'], [3, '매번']], g.rate) + '<p>나무 상자 ' + rate[0] + '%, 은 상자 ' + rate[1] + '%, 금 상자 ' + rate[2] + '%. 안 나온 날은 간식이 나와요. 첫 상자에서는 꼭 나오고, 한 번 나온 것은 다시 나오지 않아요.</p></div>' +
      '<div class="panel"><h2>저절로 오는 쿠폰</h2>' + choose('gift-week', [[0, '안 줌'], [1, '주 1번'], [2, '주 2번']], g.week) + '<p>아이마다 아무 날 아침에나 와요. 전날 은 상자 이상을 받을 만큼 했을 때만 와요.</p><label for="coupons">쿠폰 목록, 한 줄에 하나씩</label><textarea id="coupons" rows="5" data-draft="set:coupons">' + esc(draft('set:coupons', list.join('\n'))) + '</textarea>' + btn('save-coupons', '목록 저장', { cls: 'main' }) + '</div></section></div>';
  };
  ACT['gift-who'] = function (a) { saveDraft('giftWho', a); render(); };
  ACT['gift-what'] = function (a) { saveDraft('giftWhat', a); render(); };
  ACT['gift-when'] = function (a) { saveDraft('giftWhen', a); render(); };
  ACT['gift-fill'] = function (a) { saveDraft('giftT', a); render(); };
  ACT['gift-item'] = function (a) { saveDraft('giftItem', a); render(); };
  ACT['gift-send'] = function () {
    var item = draft('giftWhat', 'c') === 'i' ? Deco.item(draft('giftItem', '')) : null, now = draft('giftWhen', 'm') === 'n', text, sent;
    if (quick()) { return; }
    if (draft('giftWhat', 'c') === 'i' && !item) { el('gift-err').textContent = '보낼 꾸미기를 골라 주세요.'; return; }
    text = item ? item.name : el('gift-t').value; if (!text.trim()) { el('gift-err').textContent = '쿠폰에 쓸 말을 써 주세요.'; return; }
    sent = toWhom().filter(function (kid) { return R.sendGift(state, kid, now ? today : R.addDays(today, 1), text, item ? item.id : ''); });
    if (!sent.length) { el('gift-err').textContent = '이미 보냈거나 가지고 있어요.'; return; }
    saveDraft('giftT', null); saveDraft('giftItem', null); save(); render();
    toast(sent.map(nameOf).join(', ') + '에게 보냈어요. ' + (now ? (hhmm() >= MORNING ? '곧 아이패드에 나타나요.' : '아침 5시에 나타나요.') : '내일 아침에 도착해요.'));
  };
  ACT['gift-drop'] = function (kid, key) { var ok = R.dropGift(state, kid, key); save(); render(); toast(ok ? '보낸 선물을 거뒀어요.' : '아이가 벌써 열었어요.'); };
  ACT.coupon = function (kid, key) { var c = coupons(kid).filter(function (x) { return R.giftKey(x) === key; })[0]; if (!c || quick()) { return; } c.u = c.u ? '' : today; save(); render(); toast(c.u ? '쓴 쿠폰으로 옮겼어요.' : '다시 쓸 수 있는 쿠폰이 됐어요.'); };
  function setGifts(k, v) { var g = copyOf(R.giftSet(state)); g[k] = v; state.settings.gifts = R.cleanGifts(g); save(); render(); }
  ACT['gift-rate'] = function (a) { setGifts('rate', +a); };
  ACT['gift-week'] = function (a) { setGifts('week', +a); };
  ACT['save-tier'] = function () {
    var a = el('silver').value.trim(), b = el('gold').value.trim(), g;
    if (!/^\d+$/.test(a) || !/^\d+$/.test(b) || +a < 2 || +b > 30 || +b <= +a) { el('tier-err').textContent = '은 상자는 2개부터, 금 상자는 은 상자보다 많게 30개까지 써 주세요.'; return; }
    g = copyOf(R.giftSet(state)); g.silver = +a; g.gold = +b; state.settings.gifts = R.cleanGifts(g); dropSet(['silver', 'gold']); save(); render(); toast('상자 기준을 저장했어요.');
  };
  ACT['save-coupons'] = function () { state.settings.coupons = R.cleanTitles(el('coupons').value.split('\n')); dropSet(['coupons']); save(); render(); toast(state.settings.coupons.length ? '쿠폰 ' + state.settings.coupons.length + '가지를 저장했어요.' : '목록을 비웠어요. 쿠폰이 저절로 오지 않아요.'); };

  PANES.set = function () {
    var n = state.settings.names, g = state.settings.goal;
    return '<div class="cols"><section><div class="panel"><h2>이름</h2><div class="pair"><div>' + field('dad', '아빠', n.dad, ' maxlength="10"') + '</div><div>' + field('mom', '엄마', n.mom, ' maxlength="10"') + '</div><div>' + field('k1', '첫째', n.k1, ' maxlength="10"') + '</div><div>' + field('k2', '둘째', n.k2, ' maxlength="10"') + '</div></div>' + btn('save-names', '이름 저장', { cls: 'main' }) + '</div>' +
      '<div class="panel"><h2>공동 목표</h2>' + (R.goalReached(state) ? '<p class="warn">목표를 채웠어요! 약속을 함께 즐긴 뒤 새 목표를 시작하세요. 넘친 ' + (state.goalDone - g.target) + '개는 이어져요.</p>' : '<p>지금 ' + Math.max(0, state.goalDone) + ' / ' + g.target + '개</p>') + field('goal', '무엇을 할까요', g.title, ' maxlength="30"') + field('target', '모을 미션 수', g.target, ' maxlength="3" inputmode="numeric"') + '<p class="err" id="goal-err" role="alert"></p>' + (R.goalReached(state) ? btn('new-goal', '새 목표 시작', { cls: 'main' }) : btn('save-goal', '목표 저장', { cls: 'main' })) + '</div>' +
      '<div class="panel"><h2>아이패드 비밀번호</h2><p>아이패드에서 짝꿍을 바꿀 때 써요.</p><label for="p1">새 비밀번호 네 자리</label><input id="p1" type="tel" maxlength="4" autocomplete="off"><label for="p2">한 번 더</label><input id="p2" type="tel" maxlength="4" autocomplete="off"><p class="err" id="pin-err" role="alert"></p>' + btn('save-pin', '비밀번호 바꾸기', { cls: 'main' }) + '</div></section>' +
      '<section>' + syncPanel() + backupPanel() +
      '<div class="panel"><h2>복원</h2><label for="restore">백업 글을 붙여 넣어 주세요</label><textarea id="restore" rows="4" data-draft="restore">' + esc(draft('restore', '')) + '</textarea><p class="err" id="re-err" role="alert"></p>' + btn('restore', '복원하기') + '</div>' +
      '<div class="panel"><h2>초기화</h2><p>몬스터, 미션, 일정, 설정을 모두 지워요. 먼저 백업해 두세요.</p>' + btn('reset', '모두 지우기', { cls: 'danger' }) + '</div></section></div>';
  };
  function dropSet(keys) { keys.forEach(function (k) { delete drafts['set:' + k]; }); Store.saveDrafts(drafts); }
  ACT['save-names'] = function () {
    ['dad', 'mom', 'k1', 'k2'].forEach(function (k) { state.settings.names[k] = el(k).value.trim() || R.newState().settings.names[k]; });
    dropSet(['dad', 'mom', 'k1', 'k2']); save(); render(); toast('이름을 저장했어요.');
  };
  function readGoal() {
    var t = el('goal').value.trim(), n = el('target').value.trim();
    if (!t) { el('goal-err').textContent = '무엇을 할지 써 주세요.'; return null; }
    if (!/^\d+$/.test(n) || +n < 1) { el('goal-err').textContent = '미션 수는 1부터 999까지 숫자로 써 주세요.'; return null; }
    return { title: t, target: +n };
  }
  ACT['save-goal'] = function () { var g = readGoal(); if (!g) { return; } state.settings.goal = g; dropSet(['goal', 'target']); save(); render(); toast('목표를 저장했어요.'); };
  ACT['new-goal'] = function () { var g = readGoal(); if (!g) { return; } R.newGoal(state, g.title, g.target); dropSet(['goal', 'target']); save(); render(); toast('새 목표를 시작했어요.'); };
  ACT['save-pin'] = function () {
    var a = el('p1').value, b = el('p2').value;
    if (!/^\d{4}$/.test(a)) { el('pin-err').textContent = '숫자 네 자리로 써 주세요.'; return; }
    if (a !== b) { el('pin-err').textContent = '두 번호가 달라요.'; return; }
    state.settings.pin = a; save(); render(); toast('비밀번호를 바꿨어요.');
  };
  ACT.backup = function () {
    var t = el('backup'), ok = false, r, s;
    t.value = JSON.stringify(state); t.className = '';
    /* iOS 12: 읽기 전용을 풀고 범위를 직접 골라야 복사된다 */
    t.readOnly = false; t.contentEditable = 'true'; t.focus();
    r = document.createRange(); r.selectNodeContents(t); s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    t.setSelectionRange(0, t.value.length);
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    t.contentEditable = 'false'; t.readOnly = true;
    toast(ok ? '백업을 복사했어요. 메모 앱에 붙여 두세요.' : '자동 복사가 안 돼요. 아래 글을 길게 눌러 모두 선택한 뒤 복사해 주세요.');
  };
  function replaceWhole(s) { s.epoch = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); replaceState(s); } /* 다른 기기도 통째로 바뀐다 */
  function replaceState(s) { state = s; R.syncDay(state, today); save(); }
  ACT.restore = function () {
    var r = R.parseBackup(el('restore').value);
    if (r.error) { el('re-err').textContent = r.error; return; }
    openModal({ title: '이 백업으로 바꿀까요?', body: '지금 기록은 사라지고 백업의 기록이 들어와요. 미션 ' + r.state.missions.length + '개, 일정 ' + r.state.events.length + '개가 들어 있어요.' + shared(), yes: '복원하기', danger: true, act: function () { replaceWhole(r.state); drafts = {}; Store.saveDrafts(drafts); Store.saveTest(null); go(HOME); toast('백업을 복원했어요.'); } });
  };
  ACT.reset = function () {
    openModal({ title: '정말 모두 지울까요?', body: '두 아이의 몬스터와 모든 기록이 사라져요. 백업이 없으면 되돌릴 수 없어요.' + shared(), yes: '모두 지우기', danger: true, act: function () { replaceWhole(R.newState()); drafts = {}; Store.saveDrafts(drafts); Store.saveTest(null); go(HOME); toast('처음 상태로 돌아왔어요.'); } });
  };

  ACT['test-back'] = function () { replaceState(R.normalize(Store.loadTest())); Store.saveTest(null); render(); toast('시험 전 기록으로 돌아왔어요.'); };

  ACT['modal-no'] = closeModal;
  ACT['modal-yes'] = function () { var f = ui.modal.act; closeModal(); f(); };

  /* ---------------- 시계, 자정, 3분 쉼 ---------------- */
  function checkDay() {
    var t = R.dateKey(new Date()), old;
    if (t === today) { return false; }
    today = t; old = R.addDays(today, -30);
    state.events = state.events.filter(function (e) { return !e.date || e.date >= old; });
    state.missions = state.missions.filter(function (m) { return !(m.date || m.due) || (m.date || m.due) >= old; });
    R.syncDay(state, today); save(); return true;
  }
  /* tapping: 누르는 순간에는 시계 때문에 화면을 다시 그리지 않는다. 그리면 누름이 사라진다 */
  function tick(tapping) {
    var changed = checkDay();
    Mood.apply();
    if (sync.on() && !document.hidden && Math.abs(Date.now() - lastSync) > (sync.waiting() && !sync.status().error ? 3000 : SYNC_MS)) { syncNow(); }
    if (!document.hidden && Math.abs(Date.now() - lastBuild) > FRESH_MS) { fresh(); }
    if (!PARENT && Date.now() - last > IDLE_MS && ui.view !== 'home') { last = Date.now(); go('home'); return; }
    if (changed && ['evo', 'egg', 'name', 'pin', 'box', 'gift'].indexOf(ui.view) < 0) { if (ui.modal) { closeModal(); } render(); }
    else if (tapping !== true && !ui.modal && ui.view === 'home' && !performing() && shownMinute !== clockText(new Date())) { render(); }
  }
  /* 새 판이 올라왔으면 새로 연다: 앱을 열 때, 다시 볼 때, 켜 둔 동안 10분마다, 새로 고침을 누를 때.
     홈 화면 앱은 옛 화면을 기억해 두고 쓰므로 주소에 판 번호를 붙여 새 화면을 받는다 */
  var BUILD = document.querySelector('meta[name="build"]').getAttribute('content'), lastBuild = 0, FRESH_MS = 600000;
  function fresh(asking) {
    var x = new XMLHttpRequest(), at = last;
    lastBuild = Date.now(); x.open('GET', window.location.pathname + '?t=' + lastBuild);
    x.onload = function () {
      var m = /name="build" content="([^"]+)"/.exec(x.responseText), a = document.activeElement, typing = a && /^(INPUT|TEXTAREA)$/.test(a.tagName);
      if (x.status !== 200 || !m || m[1] === BUILD || window.location.search.indexOf('b=' + m[1]) >= 0) { return; }
      if (ui.modal || ui.view !== HOME || typing || saveFailed || (!asking && last !== at)) { lastBuild = Date.now() - FRESH_MS + 60000; return; } /* 쓰는 중이면 1분 뒤 다시 본다 */
      window.location.replace(window.location.pathname + '?b=' + m[1] + window.location.hash);
    };
    x.send();
  }
  function buildText() { var m = /^\d{4}(\d\d)(\d\d)(\d\d)(\d\d)/.exec(BUILD); return m ? +m[1] + '월 ' + +m[2] + '일 ' + m[3] + ':' + m[4] : '시험'; }
  function touch() { last = Date.now(); }

  document.addEventListener('click', function (e) {
    var n = e.target, f;
    lastY = e.clientY;
    tick(true); /* 잠들었다 깨어난 직후의 누름은 새 화면 기준으로 */
    touch();
    if (!document.body.contains(n)) { return; }
    while (n && n !== document) {
      if (n.getAttribute && n.getAttribute('data-act')) {
        if (n.disabled) { return; }
        f = ACT[n.getAttribute('data-act')];
        if (f) { f(n.getAttribute('data-a'), n.getAttribute('data-b')); }
        return;
      }
      n = n.parentNode;
    }
  });
  document.addEventListener('input', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-draft');
    touch();
    if (k) { saveDraft(k, e.target.value); }
    if (e.target.id === 'bulk' && ui.pv) { ui.pv = null; el('pv').innerHTML = ''; }
  });
  document.addEventListener('keydown', function (e) {
    touch();
    if (ui.modal) {
      if (e.keyCode === 27) { closeModal(); }
      if (e.keyCode === 9) { var b = modalBox.querySelectorAll('button'); e.preventDefault(); (document.activeElement === b[0] ? b[1] : b[0]).focus(); }
      return;
    }
    if (ui.view === 'pin' && /^\d$/.test(e.key)) { ACT.key(e.key); }
    if (e.keyCode === 13 && e.target.id === 'nm' && !e.isComposing) { ACT['name-ok'](); }
  });
  document.addEventListener('touchstart', touch, { passive: true });
  window.addEventListener('scroll', touch, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (sync) { sync.flush(); } } else { lastSync = 0; lastBuild = 0; tick(); } });
  window.addEventListener('pagehide', function () { if (sync) { sync.flush(); } });
  window.addEventListener('pageshow', function () { if (state) { tick(); } });
  var shape = narrow() + '' + tall();
  window.addEventListener('resize', function () { if (narrow() + '' + tall() !== shape) { shape = narrow() + '' + tall(); if (['evo', 'name', 'admin', 'pin'].indexOf(ui.view) < 0) { render(); return; } } if (ui.view === 'home' || ui.view === 'kid') { place(); } });

  Store.load(function (saved) {
    state = saved && saved.version === 1 ? R.normalize(saved) : R.newState();
    drafts = Store.loadDrafts(); today = R.dateKey(new Date()); startSync();
    R.syncDay(state, today); save(); render(); setInterval(function () { tick(); live(); }, 1000);
    /* 연결 주소로 열었으면 바로 연결한다. 홈 화면에 추가한 아이콘도 이 주소를 기억한다 */
    var c = Sync.parseCode(window.location.hash);
    if (c && !sync.on()) { link(c); }
  });
}());
