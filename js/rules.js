/* 규칙 계산. 화면과 저장을 전혀 모른다. ES5. 테스트: node tools/test.js */
var Rules = (function () {
  var IDS = ['bean', 'cloud', 'sock', 'hog', 'brush', 'moth'];
  var ROUTINES = { bean: '운동', cloud: '잠자리', sock: '정리', hog: '공부', brush: '양치', moth: '독서' };
  var SLOTS = ['아침', '낮', '저녁'];
  var KIDS = ['k1', 'k2'];
  var EVO = [50, 150, 300]; /* 확인받은 일의 수. 하루 다섯 개면 열흘, 한 달, 두 달 */
  var KEEP_DAYS = 60, LATE_DAYS = 7;

  /* ---- 날짜: 'YYYY-MM-DD', 항상 기기 현지 시간 ---- */
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function toDate(key) { var p = key.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function addDays(key, n) { var d = toDate(key); d.setDate(d.getDate() + n); return dateKey(d); }
  function weekday(key) { return toDate(key).getDay(); }
  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && dateKey(toDate(s)) === s; }

  /* ---- 상태 ---- */
  function newKid() { return { partner: null, monsters: {}, shards: 0, hatched: 0, naming: null }; }
  function newMonster(name) { return { name: name || '', count: 0, stage: 1, gold: false }; }
  function newState() {
    return {
      version: 1, app: 2, epoch: '', goalNo: 0, /* app: 하나씩 확인하는 앱이 저장했다는 표시. epoch: 초기화나 복원을 구별한다 */
      settings: { names: { dad: '아빠', mom: '엄마', k1: '첫째', k2: '둘째' }, pin: '0000', goal: { title: '보드게임 하는 밤', target: 50 } },
      goalDone: 0,
      kids: { k1: newKid(), k2: newKid() },
      missions: [], events: [], days: {}, approvals: [], /* approvals: 예전 형식 자리. 시트 스크립트가 찾는다 */
      prev: { missions: null, events: null }
    };
  }

  /* ---- 미션과 하루 기록 ----
     미션은 days(요일 반복), date(그날 하루), from~due(그날까지) 가운데 하나를 갖는다.
     하루 기록: list 그날 할 일 / checks 했다고 누른 것 / ok 부모가 확인한 것(값은 그때 자란 몬스터) / redo 다시 해 볼 것 / shard 그날 받은 알 조각 */
  function keyOf(m) { return m.slot + '|' + m.title; }
  function timeOf(m) { return /^일정/.test(m.slot) ? m.slot.slice(3) : ''; }
  function isEvent(m) { return /^일정/.test(m.slot); }
  function forKid(m, kid) { return m.who === kid || m.who === 'both'; }
  function newRec() { return { partner: null, list: [], checks: {}, ok: {}, redo: {}, shard: 0, approved: false }; }
  function getRec(s, kid, date) { return (s.days[date] && s.days[date][kid]) || null; }
  function find(rec, key) { var i; for (i = 0; rec && i < rec.list.length; i++) { if (keyOf(rec.list[i]) === key) { return rec.list[i]; } } return null; }
  /* 기한이 있는 일을 앞선 날에 이미 했는지 */
  function didBefore(s, kid, m, date) {
    var d, rec, x;
    for (d in s.days) { if (s.days.hasOwnProperty(d) && d < date && d >= m.from) { rec = s.days[d][kid]; x = find(rec, keyOf(m)); if (x && x.due === m.due && rec.checks[keyOf(m)]) { return true; } } }
    return false;
  }
  function falls(s, kid, m, date) {
    if (m.date) { return m.date === date; }
    if (m.due) { return m.from <= date && date <= addDays(m.due, LATE_DAYS) && !didBefore(s, kid, m, date); }
    return m.days.indexOf(weekday(date)) >= 0;
  }
  function missionsFor(s, kid, date) {
    var out = [], seen = {}, i, j, m, x;
    function add(it) { if (!seen[keyOf(it)]) { seen[keyOf(it)] = 1; out.push(it); } }
    eventsFor(s, kid, date, false).forEach(function (e) { add({ slot: '일정' + (e.time ? ' ' + e.time : ''), title: e.title, routine: '' }); });
    for (i = 0; i < SLOTS.length; i++) {
      for (j = 0; j < s.missions.length; j++) {
        m = s.missions[j];
        if (m.slot === SLOTS[i] && forKid(m, kid) && falls(s, kid, m, date)) { x = { slot: m.slot, title: m.title, routine: m.routine }; if (m.due) { x.due = m.due; } add(x); }
      }
    }
    return out;
  }
  /* 오늘 기록을 지금 미션과 짝꿍에 맞춘다. 날이 바뀌면 더 부르지 않으므로 마지막 모습이 남는다 */
  function syncDay(s, date) {
    var day = s.days[date] || (s.days[date] = {}), d, old = addDays(date, -KEEP_DAYS);
    KIDS.forEach(function (kid) {
      var rec = day[kid] || (day[kid] = newRec()), list = missionsFor(s, kid, date), has = {};
      list.forEach(function (m) { has[keyOf(m)] = 1; });
      rec.list = list.concat(rec.list.filter(function (m) { return !has[keyOf(m)] && rec.ok.hasOwnProperty(keyOf(m)); }));
      rec.partner = s.kids[kid].partner; stamp(rec);
    });
    for (d in s.days) { if (s.days.hasOwnProperty(d) && d < old) { delete s.days[d]; } }
  }
  function doneCount(rec) { return rec.list.filter(function (m) { return rec.checks[keyOf(m)]; }).length; }
  function okCount(rec) { return Object.keys(rec.ok).length; }
  function stamp(rec) { var n = doneCount(rec); rec.approved = n > 0 && okCount(rec) >= n; } /* 시트의 읽는 표가 쓴다 */
  /* 알 조각을 받는 수: 10개 중 8개, 많아도 7개. 7개 기준은 정한 날부터라 지난 날의 결과는 바뀌지 않는다 */
  var SEVEN = '2027-01-02';
  function need(total, date) { var n = total ? Math.max(1, Math.floor(total * 8 / 10)) : 0; return date >= SEVEN ? Math.min(7, n) : n; }
  /* 기한이 남은 일은 아직 안 해도 그날의 성공에 넣지 않는다 */
  function needOf(rec, date) { return need(rec.list.filter(function (m) { return !m.due || m.due === date || rec.checks[keyOf(m)]; }).length, date); }
  function status(s, kid, date) {
    var rec = getRec(s, kid, date), done = doneCount(rec), ok = okCount(rec);
    return { total: rec.list.length, done: done, ok: ok, waiting: done - ok, need: needOf(rec, date) };
  }
  function toggle(s, kid, date, key) {
    var rec = getRec(s, kid, date);
    if (!rec || rec.ok.hasOwnProperty(key)) { return false; }
    if (rec.checks[key]) { delete rec.checks[key]; } else { rec.checks[key] = true; delete rec.redo[key]; }
    stamp(rec); return true;
  }

  /* ---- 부모 확인: 하나씩 ---- */
  function waiting(s) {
    var out = [];
    Object.keys(s.days).sort().forEach(function (d) {
      KIDS.forEach(function (kid) {
        var rec = s.days[d][kid];
        if (rec) { rec.list.forEach(function (m) { var k = keyOf(m); if (rec.checks[k] && !rec.ok.hasOwnProperty(k)) { out.push({ kid: kid, date: d, key: k, item: m }); } }); }
      });
    });
    return out;
  }
  function earned(rec, date) { var n = needOf(rec, date); return n > 0 && okCount(rec) >= n; }
  function accept(s, kid, date, key) {
    var rec = getRec(s, kid, date), k = s.kids[kid], p, shard;
    if (!find(rec, key) || !rec.checks[key] || rec.ok.hasOwnProperty(key)) { return null; }
    p = rec.partner && k.monsters[rec.partner] ? rec.partner : '';
    rec.ok[key] = p; s.goalDone++; if (p) { k.monsters[p].count++; }
    shard = !rec.shard && missing(k).length > 0 && earned(rec, date);
    if (shard) { rec.shard = 1; k.shards++; }
    stamp(rec); return { shard: shard, partner: p };
  }
  /* 숫자만 되돌린다. 이미 본 진화와 깨어난 몬스터는 남는다. 조각은 음수(빚)가 될 수 있다 */
  function cancel(s, kid, date, key) {
    var rec = getRec(s, kid, date), k = s.kids[kid], p;
    if (!rec || !rec.ok.hasOwnProperty(key)) { return false; }
    p = rec.ok[key]; delete rec.ok[key]; s.goalDone--; if (p && k.monsters[p]) { k.monsters[p].count--; }
    if (rec.shard && !earned(rec, date)) { rec.shard = 0; k.shards--; }
    stamp(rec); return true;
  }
  /* 다시 해 보자. 지난 날의 일은 다시 할 수 없으니 체크만 풀리고, 기한이 있는 일은 오늘 다시 나온다 */
  function sendBack(s, kid, date, key, today) {
    var rec = getRec(s, kid, date), m = find(rec, key);
    if (!m || !rec.checks[key] || rec.ok.hasOwnProperty(key)) { return false; }
    delete rec.checks[key];
    if (date === today) { rec.redo[key] = true; } else if (m.due) { syncDay(s, today); if (find(getRec(s, kid, today), key)) { getRec(s, kid, today).redo[key] = true; } }
    stamp(rec); return true;
  }
  /* 합친 뒤: 두 기기의 확인을 더해 성공한 날에 알 조각을 표시한다 */
  function settle(s) { Object.keys(s.days).forEach(function (d) { KIDS.forEach(function (kid) { var r = s.days[d][kid]; if (r) { if (!r.shard && missing(s.kids[kid]).length && earned(r, d)) { r.shard = 1; } stamp(r); } }); }); }

  /* ---- 진화 ---- */
  function level(m) { return m.gold ? 3 : m.stage - 1; } /* 이미 본 단계: 0,1,2, 황금 3 */
  function pendingEvo(m) {
    var l = level(m);
    if (l >= 3 || m.count < EVO[l]) { return null; }
    return l === 2 ? 'gold' : m.stage + 1;
  }
  function finishEvo(m) { var p = pendingEvo(m); if (p === 'gold') { m.gold = true; } else if (p) { m.stage = p; } return p; }
  function progress(m) {
    var l = level(m);
    if (l >= 3) { return { next: null, left: 0, from: EVO[2], ratio: 1 }; }
    var from = l ? EVO[l - 1] : 0;
    return { next: EVO[l], left: Math.max(0, EVO[l] - m.count), from: from, ratio: Math.max(0, Math.min(1, (m.count - from) / (EVO[l] - from))) };
  }

  /* ---- 짝꿍과 알 ---- */
  function choosePartner(s, kid, id, name, today) {
    var k = s.kids[kid];
    if (k.partner || IDS.indexOf(id) < 0) { return false; }
    k.monsters[id] = newMonster(name); k.partner = id; syncDay(s, today); return true;
  }
  function setPartner(s, kid, id, today) {
    if (!s.kids[kid].monsters[id]) { return false; }
    s.kids[kid].partner = id; syncDay(s, today); return true;
  }
  function missing(k) { return IDS.filter(function (id) { return !k.monsters[id]; }); }
  function eggCost(k) { return k.hatched ? 10 : 5; }
  function eggReady(k) { return !!k.partner && missing(k).length > 0 && k.shards >= eggCost(k); }
  function hatch(k, random) {
    var list = missing(k), id;
    if (!eggReady(k)) { return null; }
    id = list[Math.floor(random() * list.length)];
    k.shards -= eggCost(k); k.hatched++; k.monsters[id] = newMonster(''); k.naming = id;
    return id;
  }

  /* ---- 오늘의 선물 상자: 그날 한 만큼 다음 날 아침에 온다. 1 나무, 2 은(6개), 3 금(8개) ----
     할 일이 6개보다 적은 날은 다 하면 은이다. 금은 늘 8개부터
     하루 기록의 box {t 상자, i 꾸미기}, 아이의 items 모은 꾸미기, wear 지금 한 꾸미기(t는 방에 둔 것 세 개까지) */
  function boxTier(s, kid, date) { var r = getRec(s, kid, date), n = r ? doneCount(r) : 0, g = giftSet(s); return !n ? 0 : n >= g.gold ? 3 : n >= Math.min(date === '2027-01-01' ? 5 : g.silver, r.list.length) ? 2 : 1; } /* 첫날은 5개도 은 */
  /* 상자가 한 단계 좋아지려면 몇 개를 더 해야 하는지. 더 좋아질 수 없으면 0 */
  function boxMore(s, kid, date) { var r = getRec(s, kid, date), t = boxTier(s, kid, date), all = r ? r.list.length : 0, n = r ? doneCount(r) : 0, g = giftSet(s); return t === 3 ? 0 : t === 2 ? (all >= g.gold ? g.gold - n : 0) : Math.min(g.silver, all) - n; }
  /* 부모가 정하는 것(settings.gifts): silver, gold 상자의 기준, rate 꾸미기가 나오는 정도, week 한 주의 쿠폰 수 */
  var RATES = [[5, 15, 30], [10, 30, 50], [30, 60, 90], [100, 100, 100]];
  function giftSet(s) { return s.settings.gifts || { silver: 6, gold: 8, rate: 1, week: 1 }; }
  function cleanGifts(v) { var g = obj(v), a = Math.min(29, Math.max(2, int(g.silver, 6))); return { silver: a, gold: Math.min(30, Math.max(a + 1, int(g.gold, 8))), rate: Math.min(3, Math.max(0, int(g.rate, 1))), week: Math.min(2, Math.max(0, int(g.week, 1))) }; }
  /* 꾸미기는 정한 확률로 나온다. 아이의 첫 상자에서는 꼭 나온다. 금 상자에서 나오면 절반은 금 상자에만 있는 것 */
  function openBox(s, kid, date, pool, random) {
    var t = boxTier(s, kid, date), r = getRec(s, kid, date), k = s.kids[kid], have = k.items || [], l = [];
    function fresh(x) { return have.indexOf(x) < 0 && !(k.coupons || []).some(function (c) { return c.i === x && !c.o; }); } /* 부모가 보내 아직 안 연 것도 뺀다 */
    if (!t || r.box) { return null; }
    if (!have.length || random() * 100 < RATES[giftSet(s).rate][t - 1]) {
      if (t === 3 && random() < 0.5) { l = pool.gold.filter(fresh); }
      if (!l.length) { l = pool.common.filter(fresh); }
      if (!l.length && t === 3) { l = pool.gold.filter(fresh); }
    }
    r.box = { t: t, i: l.length ? l[Math.floor(random() * l.length)] : '' };
    if (r.box.i) { k.items = have.concat(r.box.i); }
    return r.box;
  }
  function wearing(k) { return k.wear || { h: '', e: '', n: '', t: [] }; }
  function putOn(k, slot, id) {
    var w = JSON.parse(JSON.stringify(wearing(k)));
    if ((k.items || []).indexOf(id) < 0) { return false; }
    if (slot === 't') { w.t = w.t.indexOf(id) >= 0 ? w.t.filter(function (x) { return x !== id; }) : w.t.concat(id).slice(-3); } else { w[slot] = w[slot] === id ? '' : id; }
    k.wear = w; return true;
  }

  /* ---- 아침 선물(쿠폰): 한 주(월~일)에 한 번, 전날 은 상자 이상이면 자고 일어난 아침에 와 있다 ----
     배달할 날과 쿠폰은 주와 아이로 정해지므로 두 기기가 따로 배달해도 같다. coupons [{d 온 날, t 쿠폰, o 열었는지, u 쓴 날}] */
  function seed(text) { var h = 7, i; for (i = 0; i < text.length; i++) { h = (h * 31 + text.charCodeAt(i)) % 1000003; } return h; }
  function monday(date) { return addDays(date, -((weekday(date) + 6) % 7)); }
  function giftDays(s, kid, date) { var mon = monday(date), h = seed(s.epoch + kid + mon), w = giftSet(s).week; return !w ? [] : w === 1 ? [addDays(mon, h % 6)] : [addDays(mon, h % 3), addDays(mon, 3 + Math.floor(h / 3) % 3)]; }
  /* 부모가 아직 정하지 않았으면 처음 목록. 비워서 저장하면([]) 오지 않는다 */
  function couponList(s) { return s.settings.coupons || ['유튜브 20분', '편의점 가서 과자 사기']; }
  var FIRST = { '2027-01-02': { k1: '유튜브 20분', k2: '편의점 가서 과자 사기' } }; /* 첫 아침의 깜짝 선물 */
  function deliver(s, kid, date) {
    var k = s.kids[kid], list = couponList(s), got = k.coupons || [], auto = got.filter(function (c) { return !c.p && c.d <= date; }), n, i;
    n = auto.filter(function (c) { return c.d >= monday(date); }).length;
    if (!k.partner || auto.some(function (c) { return c.d === date; })) { return false; }
    if (FIRST[date] && !n) { k.coupons = got.concat({ d: date, t: FIRST[date][kid], o: false, u: '' }); return true; }
    if (!list.length || n >= giftDays(s, kid, date).filter(function (d) { return d <= date; }).length || boxTier(s, kid, addDays(date, -1)) < 2) { return false; }
    i = seed(kid + date) % list.length; if (auto.length && list[i] === auto[auto.length - 1].t) { i = (i + 1) % list.length; }
    k.coupons = got.concat({ d: date, t: list[i], o: false, u: '' }); return true;
  }

  /* 부모가 직접 보내는 선물(p). i가 있으면 꾸미기. date 아침에 도착한다. 같은 날 같은 선물은 한 번 */
  function giftKey(c) { return c.d + '|' + (c.p ? 'p|' + (c.i || c.t) : ''); }
  function sendGift(s, kid, date, title, item) {
    var k = s.kids[kid], c = { d: date, t: cleanTitles([title])[0], o: false, u: '', p: true };
    if (!c.t) { return false; } if (item) { c.i = item; }
    if ((k.coupons || []).some(function (x) { return giftKey(x) === giftKey(c); }) || (item && ((k.items || []).indexOf(item) >= 0 || (k.coupons || []).some(function (x) { return x.i === item; })))) { return false; }
    k.coupons = (k.coupons || []).concat(c); return true;
  }
  function takeGift(s, kid, key, date) {
    var k = s.kids[kid], c = (k.coupons || []).filter(function (x) { return giftKey(x) === key && !x.o; })[0];
    if (!c) { return null; }
    c.o = true; if (c.i) { c.u = date; if ((k.items || []).indexOf(c.i) < 0) { k.items = (k.items || []).concat(c.i); } }
    return c;
  }
  function dropGift(s, kid, key) { var k = s.kids[kid], n = (k.coupons || []).length; k.coupons = (k.coupons || []).filter(function (x) { return x.o || !x.p || giftKey(x) !== key; }); return k.coupons.length < n; }

  /* ---- 일정 ---- */
  function eventsFor(s, who, date, withShared) {
    var wd = weekday(date), kid = KIDS.indexOf(who) >= 0;
    return s.events.filter(function (e) {
      return (e.who === who || (kid && e.who === 'both') || (withShared && e.who === 'all')) && (e.date ? e.date === date : e.days.indexOf(wd) >= 0);
    }).sort(function (a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : 0; });
  }

  /* ---- 부모의 한마디: 몬스터가 그날 하루 전한다. 한 번이라도 쓴 뒤에는 비어도 []로 남긴다(옛 앱이 지운 것과 구별) ---- */
  var MSG_MAX = 40;
  function cleanMsgs(v) {
    return arr(v).map(obj).filter(function (m) { return ['k1', 'k2', 'both'].indexOf(m.who) >= 0 && ['dad', 'mom'].indexOf(m.from) >= 0 && typeof m.text === 'string' && m.text && isDate(m.date) && /^\d\d:\d\d$/.test(m.time); })
      .map(function (m) { return { who: m.who, from: m.from, text: str(m.text, '', MSG_MAX), date: m.date, time: m.time }; });
  }
  function addMsg(s, who, from, text, date, time) {
    text = String(text).replace(/\s+/g, ' ').trim().slice(0, MSG_MAX);
    if (!text) { return false; }
    s.msgs = (s.msgs || []).filter(function (m) { return m.date >= date; }).slice(-9).concat([{ who: who, from: from, text: text, date: date, time: time }]);
    return true;
  }
  function msgsFor(s, kid, date) { return (s.msgs || []).filter(function (m) { return m.date === date && (m.who === kid || m.who === 'both'); }).reverse().slice(0, 3); }

  /* ---- 공동 목표 ---- */
  function goalReached(s) { return s.goalDone >= s.settings.goal.target; }
  function newGoal(s, title, target) {
    s.goalDone = Math.max(0, s.goalDone - s.settings.goal.target);
    s.settings.goal = { title: title, target: target }; s.goalNo = (s.goalNo || 0) + 1;
  }

  /* ---- 백업 읽기: 모르는 값은 버리고 빠진 값은 채운다 ---- */
  function int(v, d) { return typeof v === 'number' && isFinite(v) ? Math.floor(v) : d; }
  function str(v, d, max) { return typeof v === 'string' ? v.slice(0, max || 60) : d; }
  function obj(v) { return v && typeof v === 'object' ? v : {}; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function routineOf(v) { return ROUTINES.hasOwnProperty(v) ? v : ''; }
  function cleanDays(v) { return arr(v).filter(function (d, i, a) { return d === Math.floor(d) && d >= 0 && d <= 6 && a.indexOf(d) === i; }); }
  function cleanMissions(v) {
    return arr(v).map(obj).filter(function (m) {
      return ['k1', 'k2', 'both'].indexOf(m.who) >= 0 && SLOTS.indexOf(m.slot) >= 0 && typeof m.title === 'string' && m.title && (isDate(m.date) || (isDate(m.due) && isDate(m.from)) || cleanDays(m.days).length);
    }).map(function (m) {
      var o = { who: m.who, slot: m.slot, title: str(m.title), routine: routineOf(m.routine) };
      if (isDate(m.date)) { o.date = m.date; } else if (isDate(m.due) && isDate(m.from)) { o.from = m.from; o.due = m.due; } else { o.days = cleanDays(m.days); }
      return o;
    });
  }
  function cleanEvents(v) {
    return arr(v).map(obj).filter(function (e) {
      return ['dad', 'mom', 'k1', 'k2', 'both', 'all'].indexOf(e.who) >= 0 && typeof e.title === 'string' && e.title && /^(\d\d:\d\d)?$/.test(e.time) && (isDate(e.date) || cleanDays(e.days).length);
    }).map(function (e) {
      var o = { who: e.who, time: e.time, title: str(e.title) };
      if (isDate(e.date)) { o.date = e.date; } else { o.days = cleanDays(e.days); }
      return o;
    });
  }
  function cleanChecks(v) { var o = {}, k; v = obj(v); for (k in v) { if (v.hasOwnProperty(k) && v[k] === true) { o[k] = true; } } return o; }
  function cleanIds(v) { return arr(v).filter(function (x, i, a) { return typeof x === 'string' && /^[a-z]{2,12}$/.test(x) && a.indexOf(x) === i; }); }
  function cleanWear(v) { var w = obj(v); function one(x) { return cleanIds([x])[0] || ''; } return { h: one(w.h), e: one(w.e), n: one(w.n), t: cleanIds(w.t).slice(-3) }; }
  function cleanCoupons(v) { return arr(v).map(obj).filter(function (c, i, a) { return isDate(c.d) && typeof c.t === 'string' && c.t; }).map(function (c) { var o = { d: c.d, t: str(c.t, '', 20), o: c.o === true, u: isDate(c.u) ? c.u : '' }; if (c.p === true) { o.p = true; if (cleanIds([c.i])[0]) { o.i = c.i; } } return o; }); }
  function cleanTitles(v) { return arr(v).filter(function (x) { return typeof x === 'string'; }).map(function (x) { return x.replace(/\s+/g, ' ').trim().slice(0, 20); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 12); }
  function cleanRec(x, old) {
    var r = newRec(), v = obj(x), ok = obj(v.ok), first = old && old.partner;
    r.partner = routineOf(v.partner) || null; r.checks = cleanChecks(v.checks); r.redo = cleanChecks(v.redo); r.shard = v.shard === 1 ? 1 : 0;
    r.list = arr(v.list).map(obj).filter(function (m) { return (SLOTS.indexOf(m.slot) >= 0 || /^일정( \d\d:\d\d)?$/.test(m.slot)) && typeof m.title === 'string'; }).map(function (m) { var o = { slot: m.slot, title: str(m.title), routine: routineOf(m.routine) }; if (isDate(m.due)) { o.due = m.due; } return o; });
    r.list.forEach(function (m) {
      var k = keyOf(m);
      if (!r.checks[k]) { return; }
      if (ok.hasOwnProperty(k)) { r.ok[k] = routineOf(ok[k]); }
      else if (v.approved === true && !v.ok) { r.ok[k] = first ? routineOf(first) : ''; first = null; } /* 하루치를 한 번에 승인하던 때의 기록 */
    });
    if (v.approved === true && !v.ok) { r.shard = old ? (old.shards === 1 ? 1 : 0) : okCount(r) >= need(r.list.length) && r.list.length ? 1 : 0; }
    if (v.box && [1, 2, 3].indexOf(v.box.t) >= 0) { r.box = { t: v.box.t, i: cleanIds([v.box.i])[0] || '' }; }
    stamp(r); return r;
  }
  function normalize(x) {
    var s = newState(), n = obj(obj(x.settings).names), g = obj(obj(x.settings).goal), k, d, i;
    for (k in s.settings.names) { if (s.settings.names.hasOwnProperty(k)) { s.settings.names[k] = str(n[k], '', 10) || s.settings.names[k]; } }
    if (/^\d{4}$/.test(x.settings.pin) && typeof x.settings.pin === 'string') { s.settings.pin = x.settings.pin; }
    s.settings.goal = { title: str(g.title, '', 30) || s.settings.goal.title, target: Math.max(1, int(g.target, 50)) };
    if (x.settings.gifts) { s.settings.gifts = cleanGifts(x.settings.gifts); }
    if (Array.isArray(x.settings.coupons)) { s.settings.coupons = cleanTitles(x.settings.coupons); }
    s.goalDone = int(x.goalDone, 0); s.epoch = str(x.epoch, '', 20); s.goalNo = int(x.goalNo, 0);
    KIDS.forEach(function (kid) {
      var a = obj(obj(x.kids)[kid]), b = s.kids[kid], ms = obj(a.monsters);
      IDS.forEach(function (id) {
        var m = ms[id];
        if (!m || typeof m !== 'object') { return; }
        b.monsters[id] = { name: str(m.name, '', 10), count: Math.max(0, int(m.count, 0)), stage: Math.min(3, Math.max(1, int(m.stage, 1))), gold: m.gold === true };
      });
      b.partner = b.monsters.hasOwnProperty(a.partner) ? a.partner : (Object.keys(b.monsters)[0] || null);
      b.naming = b.monsters.hasOwnProperty(a.naming) ? a.naming : null;
      b.shards = int(a.shards, 0); b.hatched = Math.max(0, int(a.hatched, 0));
      if (Array.isArray(a.items)) { b.items = cleanIds(a.items); } if (a.wear) { b.wear = cleanWear(a.wear); } if (Array.isArray(a.coupons)) { b.coupons = cleanCoupons(a.coupons); }
    });
    s.missions = cleanMissions(x.missions); s.events = cleanEvents(x.events);
    if (Array.isArray(x.msgs)) { s.msgs = cleanMsgs(x.msgs); }
    if (obj(x.prev).missions) { s.prev.missions = cleanMissions(x.prev.missions); }
    if (obj(x.prev).events) { s.prev.events = cleanEvents(x.prev.events); }
    for (d in obj(x.days)) {
      if (!isDate(d)) { continue; }
      s.days[d] = {};
      for (i = 0; i < KIDS.length; i++) {
        k = KIDS[i];
        s.days[d][k] = cleanRec(obj(x.days[d])[k], arr(x.approvals).map(obj).filter(function (a) { return a.kid === k && a.date === d; })[0]);
      }
    }
    return s;
  }
  function parseBackup(text) {
    var x;
    try { x = JSON.parse(String(text).trim()); } catch (e) { return { error: '백업 글이 아니거나 일부가 잘렸어요. 처음부터 끝까지 다시 붙여 넣어 주세요.' }; }
    if (!x || typeof x !== 'object' || x.version !== 1 || !x.settings || !x.kids || !x.missions) { return { error: '우리 집 몬스터에서 만든 백업이 아니에요.' }; }
    return { state: normalize(x) };
  }

  return {
    IDS: IDS, ROUTINES: ROUTINES, SLOTS: SLOTS, KIDS: KIDS,
    dateKey: dateKey, toDate: toDate, addDays: addDays, weekday: weekday, isDate: isDate,
    newState: newState, newMonster: newMonster, normalize: normalize, parseBackup: parseBackup,
    keyOf: keyOf, timeOf: timeOf, isEvent: isEvent, missionsFor: missionsFor, syncDay: syncDay, getRec: getRec, toggle: toggle, doneCount: doneCount, need: need, status: status,
    waiting: waiting, accept: accept, cancel: cancel, sendBack: sendBack, settle: settle,
    pendingEvo: pendingEvo, finishEvo: finishEvo, progress: progress,
    choosePartner: choosePartner, setPartner: setPartner, missing: missing, eggCost: eggCost, eggReady: eggReady, hatch: hatch,
    boxTier: boxTier, boxMore: boxMore, openBox: openBox, wearing: wearing, putOn: putOn, RATES: RATES, giftSet: giftSet, cleanGifts: cleanGifts, giftDays: giftDays, giftKey: giftKey, sendGift: sendGift, takeGift: takeGift, dropGift: dropGift, couponList: couponList, deliver: deliver, cleanTitles: cleanTitles,
    eventsFor: eventsFor, addMsg: addMsg, msgsFor: msgsFor, goalReached: goalReached, newGoal: newGoal
  };
}());
if (typeof module !== 'undefined') { module.exports = Rules; }
