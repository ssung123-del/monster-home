/* 규칙 계산. 화면과 저장을 전혀 모른다. ES5. 테스트: node tools/test.js */
var Rules = (function () {
  var IDS = ['bean', 'cloud', 'sock', 'hog', 'brush', 'moth'];
  var ROUTINES = { bean: '운동', cloud: '잠자리', sock: '정리', hog: '공부', brush: '양치', moth: '독서' };
  var SLOTS = ['아침', '낮', '저녁'];
  var KIDS = ['k1', 'k2'];
  var EVO = [10, 30, 60];
  var KEEP_DAYS = 60, BACKLOG_DAYS = 7, KEEP_APPROVALS = 20;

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
      version: 1, epoch: '', goalNo: 0, /* epoch: 초기화나 복원을 구별한다 */
      settings: { names: { dad: '아빠', mom: '엄마', k1: '첫째', k2: '둘째' }, pin: '0000', goal: { title: '보드게임 하는 밤', target: 50 } },
      goalDone: 0,
      kids: { k1: newKid(), k2: newKid() },
      missions: [], events: [], days: {}, approvals: [],
      prev: { missions: null, events: null }
    };
  }

  /* ---- 미션과 하루 기록 ---- */
  function keyOf(m) { return m.slot + '|' + m.title; }
  function forKid(m, kid) { return m.who === kid || m.who === 'both'; }
  function missionsFor(s, kid, date) {
    var wd = weekday(date), out = [], i, j, m;
    for (i = 0; i < SLOTS.length; i++) {
      for (j = 0; j < s.missions.length; j++) {
        m = s.missions[j];
        if (m.slot === SLOTS[i] && forKid(m, kid) && m.days.indexOf(wd) >= 0) { out.push({ slot: m.slot, title: m.title, routine: m.routine }); }
      }
    }
    return out;
  }
  /* 오늘 기록을 지금 미션과 짝꿍에 맞춘다. 날이 바뀌면 더 부르지 않으므로 마지막 모습이 남는다 */
  function syncDay(s, date) {
    var day = s.days[date] || (s.days[date] = {}), i, kid, rec, d, old = addDays(date, -KEEP_DAYS);
    for (i = 0; i < KIDS.length; i++) {
      kid = KIDS[i];
      rec = day[kid] || (day[kid] = { partner: null, list: [], checks: {}, approved: false });
      if (!rec.approved) { rec.list = missionsFor(s, kid, date); rec.partner = s.kids[kid].partner; }
    }
    for (d in s.days) { if (s.days.hasOwnProperty(d) && d < old) { delete s.days[d]; } }
  }
  function getRec(s, kid, date) { return (s.days[date] && s.days[date][kid]) || null; }
  function toggle(s, kid, date, key) {
    var rec = getRec(s, kid, date);
    if (!rec || rec.approved) { return false; }
    if (rec.checks[key]) { delete rec.checks[key]; } else { rec.checks[key] = true; }
    return true;
  }
  function doneCount(rec, checks) {
    var n = 0, i; checks = checks || rec.checks;
    for (i = 0; i < rec.list.length; i++) { if (checks[keyOf(rec.list[i])]) { n++; } }
    return n;
  }
  function need(total) { return total ? Math.max(1, Math.floor(total * 8 / 10)) : 0; }
  function backlog(s, kid, today) {
    var out = [], i, d, rec;
    for (i = BACKLOG_DAYS; i >= 1; i--) {
      d = addDays(today, -i); rec = getRec(s, kid, d);
      if (rec && !rec.approved && doneCount(rec) > 0) { out.push(d); }
    }
    return out;
  }
  function pendingGoal(s, today) {
    var n = 0, i, j, days, rec;
    for (i = 0; i < KIDS.length; i++) {
      days = backlog(s, KIDS[i], today).concat([today]);
      for (j = 0; j < days.length; j++) { rec = getRec(s, KIDS[i], days[j]); if (rec && !rec.approved) { n += doneCount(rec); } }
    }
    return n;
  }

  /* ---- 승인 ---- */
  /* 승인하면 무엇을 받는지 계산만 한다 */
  function preview(s, kid, date, checks) {
    var rec = getRec(s, kid, date), i, m, r, k = s.kids[kid];
    if (!rec || rec.approved || !rec.list.length) { return null; }
    r = { done: doneCount(rec, checks), total: rec.list.length, need: need(rec.list.length), partner: null, shards: 0 };
    r.success = r.done >= r.need;
    if (r.success && missing(k).length) { r.shards = 1; }
    for (i = 0; i < rec.list.length; i++) {
      m = rec.list[i];
      if (rec.partner && k.monsters[rec.partner] && m.routine === rec.partner && (checks || rec.checks)[keyOf(m)]) { r.partner = rec.partner; }
    }
    return r;
  }
  function approve(s, kid, date, checks) {
    var r = preview(s, kid, date, checks), rec = getRec(s, kid, date), k = s.kids[kid];
    if (!r) { return null; }
    s.approvals.push({ kid: kid, date: date, partner: r.partner, shards: r.shards, done: r.done, checks: rec.checks });
    if (s.approvals.length > KEEP_APPROVALS) { s.approvals.shift(); }
    if (checks) { rec.checks = checks; }
    rec.approved = true;
    k.shards += r.shards; s.goalDone += r.done;
    if (r.partner) { k.monsters[r.partner].count++; }
    return r;
  }
  /* 숫자만 되돌린다. 이미 본 진화와 깨어난 몬스터는 남는다. 조각은 음수(빚)가 될 수 있다 */
  function undoApproval(s) {
    var a = s.approvals.pop(), rec, k;
    if (!a) { return null; }
    k = s.kids[a.kid]; rec = getRec(s, a.kid, a.date);
    if (rec) { rec.approved = false; rec.checks = a.checks; }
    k.shards -= a.shards; s.goalDone -= a.done;
    if (a.partner && k.monsters[a.partner]) { k.monsters[a.partner].count = Math.max(0, k.monsters[a.partner].count - 1); }
    return a;
  }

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
  function partnerMissing(s, kid) {
    var p = s.kids[kid].partner;
    return !!p && !s.missions.some(function (m) { return forKid(m, kid) && m.routine === p; });
  }

  /* ---- 일정 ---- */
  function eventsFor(s, who, date, withShared) {
    var wd = weekday(date), kid = KIDS.indexOf(who) >= 0;
    return s.events.filter(function (e) {
      return (e.who === who || (kid && e.who === 'both') || (withShared && e.who === 'all')) && (e.date ? e.date === date : e.days.indexOf(wd) >= 0);
    }).sort(function (a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : 0; });
  }

  /* ---- 공동 목표 ---- */
  function goalReached(s) { return s.goalDone >= s.settings.goal.target; }
  function newGoal(s, title, target) {
    s.goalDone = Math.max(0, s.goalDone - s.settings.goal.target);
    s.settings.goal = { title: title, target: target }; s.goalNo = (s.goalNo || 0) + 1;
  }

  /* ---- 시험 도구 ---- */
  function reopenToday(s, kid, today) {
    var rec = getRec(s, kid, today);
    s.approvals = s.approvals.filter(function (a) { return !(a.kid === kid && a.date === today); });
    if (rec) { rec.approved = false; }
    syncDay(s, today);
  }
  function testEvo(s, kid, today) {
    var k = s.kids[kid], m = k.monsters[k.partner];
    if (!m || level(m) >= 3) { return false; }
    m.count = EVO[level(m)] - 1; reopenToday(s, kid, today); return true;
  }
  function testEgg(s, kid, today) {
    var k = s.kids[kid];
    if (!k.partner || !missing(k).length) { return false; }
    k.shards = eggCost(k) - 1; reopenToday(s, kid, today); return true;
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
      return ['k1', 'k2', 'both'].indexOf(m.who) >= 0 && SLOTS.indexOf(m.slot) >= 0 && typeof m.title === 'string' && m.title && cleanDays(m.days).length;
    }).map(function (m) { return { who: m.who, slot: m.slot, title: str(m.title), routine: routineOf(m.routine), days: cleanDays(m.days) }; });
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
  function normalize(x) {
    var s = newState(), n = obj(obj(x.settings).names), g = obj(obj(x.settings).goal), k, d, i;
    for (k in s.settings.names) { if (s.settings.names.hasOwnProperty(k)) { s.settings.names[k] = str(n[k], '', 10) || s.settings.names[k]; } }
    if (/^\d{4}$/.test(x.settings.pin) && typeof x.settings.pin === 'string') { s.settings.pin = x.settings.pin; }
    s.settings.goal = { title: str(g.title, '', 30) || s.settings.goal.title, target: Math.max(1, int(g.target, 50)) };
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
    });
    s.missions = cleanMissions(x.missions); s.events = cleanEvents(x.events);
    if (obj(x.prev).missions) { s.prev.missions = cleanMissions(x.prev.missions); }
    if (obj(x.prev).events) { s.prev.events = cleanEvents(x.prev.events); }
    for (d in obj(x.days)) {
      if (!isDate(d)) { continue; }
      s.days[d] = {};
      for (i = 0; i < KIDS.length; i++) {
        k = obj(obj(x.days[d])[KIDS[i]]);
        s.days[d][KIDS[i]] = {
          partner: routineOf(k.partner) || null, checks: cleanChecks(k.checks), approved: k.approved === true,
          list: arr(k.list).map(obj).filter(function (m) { return SLOTS.indexOf(m.slot) >= 0 && typeof m.title === 'string'; }).map(function (m) { return { slot: m.slot, title: str(m.title), routine: routineOf(m.routine) }; })
        };
      }
    }
    s.approvals = arr(x.approvals).map(obj).filter(function (a) { return KIDS.indexOf(a.kid) >= 0 && isDate(a.date); }).map(function (a) {
      return { kid: a.kid, date: a.date, partner: routineOf(a.partner) || null, shards: a.shards === 1 ? 1 : 0, done: Math.max(0, int(a.done, 0)), checks: cleanChecks(a.checks) };
    });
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
    keyOf: keyOf, missionsFor: missionsFor, syncDay: syncDay, getRec: getRec, toggle: toggle, doneCount: doneCount, need: need,
    backlog: backlog, pendingGoal: pendingGoal, preview: preview, approve: approve, undoApproval: undoApproval,
    pendingEvo: pendingEvo, finishEvo: finishEvo, progress: progress,
    choosePartner: choosePartner, setPartner: setPartner, missing: missing, eggCost: eggCost, eggReady: eggReady, hatch: hatch, partnerMissing: partnerMissing,
    eventsFor: eventsFor, goalReached: goalReached, newGoal: newGoal, testEvo: testEvo, testEgg: testEgg
  };
}());
if (typeof module !== 'undefined') { module.exports = Rules; }
