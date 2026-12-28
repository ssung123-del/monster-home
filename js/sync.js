/* 여러 기기의 기록을 구글 시트 하나로 맞춘다. 화면은 모른다. ES5. 테스트: node tools/test-sync.js
   merge: 마지막으로 맞췄을 때(base)와 견주어 이 기기(mine)와 시트(theirs)가 바꾼 것만 합친다.
   보상은 승인 기록에서 다시 계산하므로 같은 날을 둘이 승인해도 한 번만 들어간다. */
var Sync = (function () {
  var KIDS = ['k1', 'k2'], KEEP_APPROVALS = 20;
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function copyOf(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  /* 열쇠 순서와 상관없이 같은 내용이면 같은 글 */
  function canon(x) {
    if (Array.isArray(x)) { return '[' + x.map(canon).join(',') + ']'; }
    if (x && typeof x === 'object') { return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(x[k]); }).join(',') + '}'; }
    return x === undefined ? 'null' : JSON.stringify(x);
  }
  function same(a, b) { return canon(a) === canon(b); }
  function pick(b, m, t) { return same(m, b) ? t : same(t, b) ? m : t; } /* 둘 다 바꿨으면 먼저 저장된 쪽 */
  function keys() { var o = {}, i, k; for (i = 0; i < arguments.length; i++) { for (k in (arguments[i] || {})) { if (has(arguments[i], k)) { o[k] = 1; } } } return Object.keys(o); }

  function list3(b, m, t) {
    var B, M, T;
    if (same(m, b)) { return t; } if (same(t, b)) { return m; }
    B = b.map(canon); M = m.map(canon); T = t.map(canon);
    return t.filter(function (x, i) { return !(B.indexOf(T[i]) >= 0 && M.indexOf(T[i]) < 0); }).concat(m.filter(function (x, i) { return B.indexOf(M[i]) < 0 && T.indexOf(M[i]) < 0; }));
  }
  function recOf(s, id) { var p = id.split('|'); return s.days[p[1]] && s.days[p[1]][p[0]]; }
  function ledger(s) { var o = {}; s.approvals.forEach(function (a) { o[a.kid + '|' + a.date] = a; }); return o; }
  function apply(s, a, sign) {
    var k = s.kids[a.kid];
    s.goalDone += sign * a.done; k.shards += sign * a.shards;
    if (a.partner && k.monsters[a.partner]) { k.monsters[a.partner].count += sign; }
  }
  function mergeRec(b, m, t) {
    var c = {};
    if (!m) { return [t, 't']; } if (!t) { return [m, 'm']; }
    b = b || { partner: null, list: [], checks: {}, approved: false };
    if (same(m, b)) { return [t, 't']; } if (same(t, b)) { return [m, 'm']; }
    if (t.approved) { return [t, 't']; } if (m.approved) { return [m, 'm']; }
    keys(b.checks, m.checks, t.checks).forEach(function (k) { if (pick(!!b.checks[k], !!m.checks[k], !!t.checks[k])) { c[k] = true; } });
    return [{ partner: pick(b.partner, m.partner, t.partner), list: pick(b.list, m.list, t.list), checks: c, approved: false }, ''];
  }
  function mergeKid(b, m, t) {
    var o = { monsters: {} };
    if (!b.partner && m.partner && t.partner) { return t; }
    if (m.hatched > b.hatched && t.hatched > b.hatched) { /* 같은 알을 둘이 깨웠다: 먼저 저장된 몬스터만 남긴다 */
      m.shards += b.hatched ? 10 : 5; m.hatched--;
      Object.keys(m.monsters).forEach(function (id) { if (!has(b.monsters, id)) { delete m.monsters[id]; } });
      m.naming = b.naming; if (!has(m.monsters, m.partner)) { m.partner = b.partner; }
    }
    keys(m.monsters, t.monsters).forEach(function (id) {
      var x = m.monsters[id], y = t.monsters[id], z = b.monsters[id] || { name: '', count: 0, stage: 1, gold: false };
      o.monsters[id] = !x ? y : !y ? x : { name: pick(z.name, x.name, y.name), count: y.count + x.count - z.count, stage: Math.max(x.stage, y.stage), gold: x.gold || y.gold };
    });
    o.partner = pick(b.partner, m.partner, t.partner); o.naming = pick(b.naming, m.naming, t.naming);
    o.shards = t.shards + m.shards - b.shards; o.hatched = t.hatched + m.hatched - b.hatched;
    return o;
  }
  function merge(b, m, t) {
    var o, A, chosen = {}, retired = {}, side, epoch;
    if (!b) { return copyOf(t); }
    b = copyOf(b); m = copyOf(m); t = copyOf(t); epoch = b.epoch || '';
    if ((t.epoch || '') !== epoch) { return t; } if ((m.epoch || '') !== epoch) { return m; } /* 초기화와 복원 */
    A = { b: ledger(b), m: ledger(m), t: ledger(t) }; side = { b: b, m: m, t: t };
    /* 오래되어 승인 목록에서 빠진 것은 이미 굳은 보상으로 본다 */
    keys(A.b, A.m, A.t).forEach(function (id) {
      ['m', 't'].forEach(function (s) { var r = recOf(side[s], id); if (!A[s][id] && has(A.b, id) && (!r || r.approved)) { retired[id] = 1; } });
    });
    ['b', 'm', 't'].forEach(function (s) { side[s].approvals.forEach(function (a) { if (!retired[a.kid + '|' + a.date]) { apply(side[s], a, -1); } }); });
    if ((m.goalNo || 0) > (b.goalNo || 0) && (t.goalNo || 0) > (b.goalNo || 0)) { m.goalDone += b.settings.goal.target; m.goalNo--; }
    o = { version: 1, epoch: epoch, goalNo: (t.goalNo || 0) + (m.goalNo || 0) - (b.goalNo || 0), settings: { names: {}, pin: pick(b.settings.pin, m.settings.pin, t.settings.pin), goal: pick(b.settings.goal, m.settings.goal, t.settings.goal) },
      goalDone: t.goalDone + m.goalDone - b.goalDone, kids: {}, missions: list3(b.missions, m.missions, t.missions), events: list3(b.events, m.events, t.events), days: {}, approvals: [], prev: pick(b.prev, m.prev, t.prev) };
    keys(t.settings.names).forEach(function (k) { o.settings.names[k] = pick(b.settings.names[k], m.settings.names[k], t.settings.names[k]); });
    KIDS.forEach(function (k) { o.kids[k] = mergeKid(b.kids[k], m.kids[k], t.kids[k]); });
    keys(m.days, t.days).forEach(function (d) {
      if (has(b.days, d) && (!has(m.days, d) || !has(t.days, d))) { return; } /* 60일이 지나 지운 날 */
      o.days[d] = {};
      KIDS.forEach(function (k) { var r = mergeRec((b.days[d] || {})[k], (m.days[d] || {})[k], (t.days[d] || {})[k]); o.days[d][k] = r[0]; chosen[k + '|' + d] = r[1]; });
    });
    t.approvals.concat(m.approvals).forEach(function (a) {
      var id = a.kid + '|' + a.date, r = recOf(o, id), x;
      if (retired[id] || !r || !r.approved || !chosen[id]) { return; }
      x = A[chosen[id]][id]; if (!x) { return; }
      retired[id] = 1; o.approvals.push(x); apply(o, x, 1);
    });
    while (o.approvals.length > KEEP_APPROVALS) { o.approvals.shift(); }
    KIDS.forEach(function (k) { var ms = o.kids[k].monsters; Object.keys(ms).forEach(function (id) { ms[id].count = Math.max(0, ms[id].count); }); });
    return copyOf(o);
  }

  /* 아직 아무것도 정하지 않은 기록 */
  function blank(s) { return !s.missions.length && !s.events.length && !s.goalDone && !s.kids.k1.partner && !s.kids.k2.partner; }

  /* ---- 연결 코드: 배포 번호.열쇠 ---- */
  function parseCode(text) { var r = /([A-Za-z0-9_-]{30,})\.([a-z0-9]{32,})\s*$/.exec(String(text)); return r ? { id: r[1], key: r[2] } : null; }

  /* ---- 맞추기 ----
     o: load, save(메타) / beacon(나가면서 보내기, 답은 못 받는다) / get, apply(기록) / ready(지금 화면을 바꿔도 되는지) / paused / send(연결, 요청, 답) / changed */
  function create(o) {
    var meta = o.load(), busy = false, again = false, status = { error: '', at: 0 };
    function tell(err) { status.error = err || ''; if (!err) { status.at = Date.now(); } if (o.changed) { o.changed(); } }
    function done(err) { busy = false; tell(err); if (!err && again) { again = false; run(); } }
    function bodyId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
    function take(r, b) { /* 시트의 기록을 합친다 */
      var now = o.get();
      if (!o.ready()) { return false; }
      if (!b && blank(r.state)) { b = r.state; } /* 빈 시트가 이 기기의 기록을 지우지 않게 */
      o.apply(merge(b, now, r.state)); meta.base = r.state; meta.rev = r.rev; meta.pend = null; o.save(meta);
      again = !same(o.get(), meta.base); return true;
    }
    function request() {
      if (!meta.fresh && !meta.pend && !same(o.get(), meta.base)) { meta.pend = { id: bodyId(), state: copyOf(o.get()) }; o.save(meta); }
      return meta.pend ? { op: 'put', rev: meta.rev, id: meta.pend.id, state: meta.pend.state } : { op: 'get', rev: meta.rev };
    }
    function run() {
      var conf = meta;
      if (!meta || busy || o.paused()) { return; }
      busy = true; again = false;
      o.send(conf, request(), function (err, r) {
        if (meta !== conf) { busy = false; return; } /* 그사이 연결을 끊었다 */
        if (err || !r || r.error) { done(err || (r && r.error) || 'bad'); return; }
        if (r.ok) { meta.base = meta.pend.state; meta.rev = r.rev; meta.pend = null; o.save(meta); again = !same(o.get(), meta.base); }
        else if (r.state) { if (take(r, meta.fresh ? null : r.seen && meta.pend ? meta.pend.state : meta.base)) { if (meta.fresh) { delete meta.fresh; o.save(meta); } } }
        else if (!meta.pend && r.rev < meta.rev) { done('old'); return; }
        done('');
      });
    }
    return {
      run: run,
      /* 앱을 나가는 순간. 답을 못 받으니 보낸 것은 pend로 남고, 다음에 같은 번호로 다시 보내 확인한다 */
      flush: function () { var body; if (meta && !busy && !o.paused()) { body = request(); if (body.op === 'put') { o.beacon(meta, body); } } },
      on: function () { return !!meta; },
      conf: function () { return meta && { id: meta.id, key: meta.key }; },
      status: function () { return status; },
      waiting: function () { return !!meta && !meta.fresh && !same(o.get(), meta.base); },
      probe: function (conf, cb) { o.send(conf, { op: 'get', rev: 0 }, function (err, r) { err = err || (r ? r.error : 'bad'); cb(err || null, !err && !!r.state && !blank(r.state)); }); },
      connect: function (conf, cb) {
        this.probe(conf, function (err, some) {
          if (err) { cb(err); return; }
          meta = { id: conf.id, key: conf.key, rev: 0, base: null, pend: null }; if (some) { meta.fresh = true; }
          busy = false; o.save(meta); cb(null, some); run();
        });
      },
      disconnect: function () { meta = null; busy = false; status = { error: '', at: 0 }; o.save(null); }
    };
  }
  return { merge: merge, canon: canon, parseCode: parseCode, create: create };
}());
if (typeof module !== 'undefined') { module.exports = Sync; }
