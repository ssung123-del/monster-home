/* 여러 기기의 기록을 구글 시트 하나로 맞춘다. 화면은 모른다. ES5. 테스트: node tools/test-sync.js
   merge: 마지막으로 맞췄을 때(base)와 견주어 이 기기(mine)와 시트(theirs)가 바꾼 것만 합친다.
   보상은 하루 기록의 확인(ok)과 알 조각(shard)에서 다시 계산하므로 같은 일을 둘이 확인해도 한 번만 들어간다. */
var Sync = (function () {
  var R = typeof Rules !== 'undefined' ? Rules : require('./rules.js'), KIDS = R.KIDS;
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
  /* 살아 있는 날의 보상을 더하거나(1) 뺀다(-1) */
  function reward(s, dead, sign) {
    Object.keys(s.days).forEach(function (d) {
      if (dead[d]) { return; }
      KIDS.forEach(function (id) {
        var r = s.days[d][id], k = s.kids[id];
        if (r.shard) { k.shards += sign; }
        Object.keys(r.ok).forEach(function (key) { var p = r.ok[key]; s.goalDone += sign; if (p && k.monsters[p]) { k.monsters[p].count += sign; } });
      });
    });
  }
  /* 선물 상자는 먼저 연 것이 남고 지워지지 않는다. 상자를 모르는 옛 앱이 저장했어도 되살린다 */
  function mergeRec(b, m, t) { var o = mergeDay(b, m, t), x = (t && t.box) || (m && m.box) || (b && b.box); if (o && x) { o.box = x; } return o; }
  function mergeDay(b, m, t) {
    var c = {}, ok = {}, redo = {}, list, have = {};
    if (!m || !t) { return t || m; }
    b = b || { partner: null, list: [], checks: {}, ok: {}, redo: {}, shard: 0, approved: false };
    if (same(m, b)) { return t; } if (same(t, b)) { return m; }
    keys(b.ok, m.ok, t.ok).forEach(function (k) { var v = pick(b.ok[k], m.ok[k], t.ok[k]); if (v !== undefined) { ok[k] = v; } });
    keys(b.checks, m.checks, t.checks, ok).forEach(function (k) { if (has(ok, k) || pick(!!b.checks[k], !!m.checks[k], !!t.checks[k])) { c[k] = true; } });
    keys(b.redo, m.redo, t.redo).forEach(function (k) { if (!c[k] && pick(!!b.redo[k], !!m.redo[k], !!t.redo[k])) { redo[k] = true; } });
    list = pick(b.list, m.list, t.list).slice(); list.forEach(function (x) { have[R.keyOf(x)] = 1; });
    t.list.concat(m.list).forEach(function (x) { var k = R.keyOf(x); if (has(ok, k) && !have[k]) { have[k] = 1; list.push(x); } });
    return { partner: pick(b.partner, m.partner, t.partner), list: list, checks: c, ok: ok, redo: redo, shard: pick(b.shard, m.shard, t.shard), approved: false };
  }
  function mergeKid(b, m, t) {
    var o = mergeMonsters(b, m, t), c = {}, wear;
    if (b.items || m.items || t.items) { o.items = (t.items || []).concat(m.items || [], b.items || []).filter(function (x, i, a) { return a.indexOf(x) === i; }); }
    wear = !t.wear ? m.wear || b.wear : !m.wear ? t.wear : pick(b.wear, m.wear, t.wear); if (wear) { o.wear = wear; }
    if (b.coupons || m.coupons || t.coupons) { /* 연 것은 계속 연 것, 쓴 날은 바꾼 쪽. 부모가 거둔 선물은 아이가 그사이 열지 않았으면 사라진다 */
      o.coupons = coupons3(b.coupons || [], m.coupons || b.coupons || [], t.coupons || b.coupons || []);
    }
    return o;
  }
  function coupons3(b, m, t) {
    function index(l) { var o = {}; l.forEach(function (x) { o[R.giftKey(x)] = x; }); return o; }
    var B = index(b), M = index(m), T = index(t), out = [];
    keys(B, M, T).sort().forEach(function (k) {
      var x = B[k], y = M[k], z = T[k], o;
      if (x && (!y || !z)) { o = y || z; if (o && !same(o, x)) { out.push(o); } return; }
      o = copyOf(z || y); if (y && z) { o.o = y.o || z.o; o.u = pick(x ? x.u : '', y.u, z.u); } out.push(o);
    });
    return out;
  }
  function mergeMonsters(b, m, t) {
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
  /* 새로 고치지 않은 옛날 앱은 확인 기록을 모르고 지운다. 그 몫은 마지막으로 맞춘 기록에서 되살린다 */
  function heal(b, t) {
    Object.keys(b.days).forEach(function (d) {
      if (!t.days[d]) { return; }
      KIDS.forEach(function (id) {
        var x = b.days[d][id], y = t.days[d][id], have = {};
        if (!x || !y) { return; }
        y.list.forEach(function (i) { have[R.keyOf(i)] = 1; });
        x.list.forEach(function (i) { var k = R.keyOf(i); if (has(x.ok, k)) { y.checks[k] = true; if (!have[k]) { y.list.push(i); } } });
        y.ok = x.ok; y.redo = x.redo; y.shard = x.shard;
      });
    });
    return t;
  }
  function merge(b, m, t) {
    var o, dead = {}, epoch;
    if (!b) { return copyOf(t); }
    if (b.app === 2 && t.app !== 2) { t = heal(copyOf(b), copyOf(t)); }
    if (b.msgs && !t.msgs) { t = copyOf(t); t.msgs = b.msgs; } /* 한마디를 모르는 옛 앱이 저장했다 */
    if (b.settings.coupons && !t.settings.coupons) { t = copyOf(t); t.settings.coupons = b.settings.coupons; }
    if (b.settings.gifts && !t.settings.gifts) { t = copyOf(t); t.settings.gifts = b.settings.gifts; }
    b = R.normalize(b); m = R.normalize(m); t = R.normalize(t); epoch = b.epoch;
    if (t.epoch !== epoch) { return t; } if (m.epoch !== epoch) { return m; } /* 초기화와 복원 */
    /* 60일이 지나 한쪽이라도 지운 날의 보상은 굳은 것으로 본다 */
    Object.keys(b.days).forEach(function (d) { if (!has(m.days, d) || !has(t.days, d)) { dead[d] = 1; } });
    reward(b, dead, -1); reward(m, dead, -1); reward(t, dead, -1);
    if ((m.goalNo || 0) > (b.goalNo || 0) && (t.goalNo || 0) > (b.goalNo || 0)) { m.goalDone += b.settings.goal.target; m.goalNo--; }
    o = { version: 1, app: 2, epoch: epoch, goalNo: (t.goalNo || 0) + (m.goalNo || 0) - (b.goalNo || 0), settings: { names: {}, pin: pick(b.settings.pin, m.settings.pin, t.settings.pin), goal: pick(b.settings.goal, m.settings.goal, t.settings.goal) },
      goalDone: t.goalDone + m.goalDone - b.goalDone, kids: {}, missions: list3(b.missions, m.missions, t.missions), events: list3(b.events, m.events, t.events), days: {}, approvals: [], prev: pick(b.prev, m.prev, t.prev) };
    keys(t.settings.names).forEach(function (k) { o.settings.names[k] = pick(b.settings.names[k], m.settings.names[k], t.settings.names[k]); });
    if (m.settings.gifts || t.settings.gifts) { o.settings.gifts = pick(b.settings.gifts, m.settings.gifts, t.settings.gifts) || m.settings.gifts; }
    if (m.settings.coupons || t.settings.coupons) { o.settings.coupons = pick(b.settings.coupons, m.settings.coupons, t.settings.coupons) || m.settings.coupons; }
    KIDS.forEach(function (k) { o.kids[k] = mergeKid(b.kids[k], m.kids[k], t.kids[k]); });
    keys(m.days, t.days).forEach(function (d) {
      if (dead[d]) { return; }
      o.days[d] = {};
      KIDS.forEach(function (k) { o.days[d][k] = mergeRec((b.days[d] || {})[k], (m.days[d] || {})[k], (t.days[d] || {})[k]); });
    });
    if (m.msgs || t.msgs) { o.msgs = list3(b.msgs || [], m.msgs || [], t.msgs || []); }
    R.settle(o); reward(o, dead, 1);
    KIDS.forEach(function (k) { var ms = o.kids[k].monsters; Object.keys(ms).forEach(function (id) { ms[id].count = Math.max(0, ms[id].count); }); });
    return copyOf(o);
  }

  /* 아이들이 아직 시작하지 않은 기록. 할 일이나 일정만 먼저 등록해 둔 시트도 여기에 든다 */
  function young(s) { return !s.goalDone && !s.kids.k1.partner && !s.kids.k2.partner; }
  /* 그런 시트에 처음 연결하면 이 기기의 몬스터와 시트의 할 일을 함께 남긴다 */
  function join(mine, theirs) { var b = R.newState(), m = copyOf(mine); b.epoch = m.epoch = theirs.epoch || ''; return merge(b, m, theirs); }

  /* ---- 연결 코드: 배포 번호.열쇠 ---- */
  function parseCode(text) { var r = /([A-Za-z0-9_-]{30,})\.([a-z0-9]{32,})\s*$/.exec(String(text)); return r ? { id: r[1], key: r[2] } : null; }

  /* ---- 맞추기 ----
     o: load, save(메타) / beacon(나가면서 보내기, 답은 못 받는다) / get, apply(기록) / ready(지금 화면을 바꿔도 되는지) / paused / send(연결, 요청, 답) / changed */
  function create(o) {
    var meta = o.load(), busy = false, sentAt = 0, turn = 0, again = false, status = { error: '', at: 0 };
    function tell(err) { status.error = err || ''; if (!err) { status.at = Date.now(); } if (o.changed) { o.changed(); } }
    function done(err) { busy = false; tell(err); if (!err && again) { again = false; run(); } }
    function bodyId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
    function take(r, b) { /* 시트의 기록을 합친다 */
      var now = o.get();
      if (!o.ready()) { return false; }
      o.apply(!b && young(r.state) ? join(now, r.state) : merge(b, now, r.state)); meta.base = r.state; meta.rev = r.rev; meta.pend = null; o.save(meta);
      again = !same(o.get(), meta.base); return true;
    }
    function request() {
      if (!meta.fresh && !meta.pend && !same(o.get(), meta.base)) { meta.pend = { id: bodyId(), state: copyOf(o.get()) }; o.save(meta); }
      return meta.pend ? { op: 'put', rev: meta.rev, id: meta.pend.id, state: meta.pend.state } : { op: 'get', rev: meta.rev };
    }
    function run() {
      var conf = meta, my;
      if (!meta || o.paused() || (busy && Math.abs(Date.now() - sentAt) < 60000)) { return; } /* 기기가 잠들어 답이 사라졌으면 1분 뒤 다시 보낸다 */
      busy = true; sentAt = Date.now(); my = ++turn; again = false;
      o.send(conf, request(), function (err, r) {
        if (my !== turn) { return; } /* 포기한 요청의 늦은 답 */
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
      probe: function (conf, cb) { o.send(conf, { op: 'get', rev: 0 }, function (err, r) { err = err || (r ? r.error : 'bad'); cb(err || null, !err && !!r.state && !young(r.state)); }); },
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
