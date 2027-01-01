/* 필살기 동작. 방 안의 캔버스에 그린다. 기록은 건드리지 않는다. ES5. 한 칸은 화면의 4픽셀이다.
   진화할수록 조각이 많고 크고, 오래 이어진다. */
var Power = (function () {
  var KIND = {
    bean: { move: 'slam', color: ['#e8604c', '#ffb36b'] }, cloud: { move: 'rise', color: ['#ffd23f', '#b9a8f0'] }, sock: { move: 'spin', color: ['#5cb86a', '#fff6df'] },
    hog: { move: 'rays', color: ['#ffd23f', '#4f9be0'] }, brush: { move: 'rise', color: ['#5fd0c8', '#ffffff'] }, moth: { move: 'spin', color: ['#fff6df', '#e59ad0'] }
  };
  /* 진화 단계마다 외치는 이름 */
  var NAMES = {
    bean: ['콩알 박치기', '우당탕 돌주먹', '태산 대폭발'], cloud: ['포슬 별가루', '몽글 별바람', '초승달 별폭풍'], sock: ['양말 팽이', '짝짝 회오리', '서랍 대회전'],
    hog: ['연필 가시', '무지개 가시', '황금 펜촉 발사'], brush: ['거품 톡톡', '거품 파도', '반짝 거품 기사단'], moth: ['책장 바람', '이야기 회오리', '도서관 대폭풍']
  }, REST = 3600000;
  function nameOf(id, stage) { return NAMES[id][stage - 1]; }
  /* 한 시간에 한 번. 남은 분. 기기 시계를 뒤로 돌렸으면 바로 쓸 수 있다 */
  function rest(at, now) { return !at || at > now ? 0 : Math.ceil(Math.max(0, at + REST - now) / 60000); }
  var PAL = { n: '#1f2d5c', w: '#ffffff', c: '#fff6df', r: '#d2423a', R: '#ec6a58', y: '#ffd23f', Y: '#ffeb9c', o: '#dfa51f', g: '#5cb86a', G: '#93dc98', b: '#4f9be0', t: '#9be8e0', s: '#8a8fa8', S: '#b9bdd0', d: '#6f6a8c', D: '#8f89ad', L: '#b3adca', p: '#e59ad0', v: '#b9a8f0' };
  var ART = {
    bean: ['..nnn..', '.nSSsn.', 'nSSsssn', 'nSsssdn', 'nssssdn', '.nsddn.', '..nnn..'],
    cloud: ['...n...', '..nYn..', 'nnnYnnn', 'nYYYYyn', '.nYYyn.', 'nYynyyn', '.nn.nn.'],
    sock: ['nnnn...', 'nccn...', 'nGgn...', 'nccnnn.', 'nGggggn', 'ncccccn', '.nnnnn.'],
    hog: ['.........', 'nnnnnnn..', 'npYYYYcn.', 'npyyyyccn', 'npoooocn.', 'nnnnnnn..', '.........'],
    brush: ['..nnn..', '.nwttn.', 'nwttttn', 'nwttttn', 'nttttbn', '.nttbn.', '..nnn..'],
    moth: ['nnnnnnn', 'ncccncn', 'nsscnnn', 'ncccccn', 'nssscsn', 'ncccccn', 'nnnnnnn']
  };
  var cache = {}, CHARGE_MS = 800;
  function bake(name, k, flip) {
    var id = name + k + !!flip, rows = ART[name], w = rows[0].length, c, x, i, j, p;
    if (cache[id]) { return cache[id]; }
    c = document.createElement('canvas'); c.width = w * k; c.height = rows.length * k; x = c.getContext('2d');
    for (j = 0; j < rows.length; j++) { for (i = 0; i < w; i++) { p = PAL[rows[j].charAt(flip ? w - 1 - i : i)]; if (p) { x.fillStyle = p; x.fillRect(i * k, j * k, k, k); } } }
    return (cache[id] = c);
  }
  function move(id) { return KIND[id].move; }
  function waves(stage) { return stage; }
  function length(stage, mini) { return mini ? 900 : CHARGE_MS + stage * 700 + 700; }

  /* mini는 혼자 노는 작은 장난이다. o: id, stage, gold, mini, x, y(몸 가운데, 칸), r(몸 반폭), floor, onWave(몇 번째, 마지막인지), onEnd */
  function play(cv, o) {
    var W = cv.width, H = cv.height, x = cv.getContext('2d'), K = KIND[o.id], st = o.mini ? 1 : o.stage, CHARGE = o.mini ? 0 : CHARGE_MS, t0 = 0, prev = 0, wave = 0, bits = [], parts = [], rings = [], N = o.mini ? 5 : [8, 14, 20][st - 1];
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function tint(i) { return o.gold && i % 2 ? '#ffd23f' : K.color[i % 2]; }
    function bit(px, py, vx, vy, life, color, size) { if (bits.length < 180) { bits.push({ x: px, y: py, vx: vx, vy: vy, age: 0, life: life, color: color, size: size }); } }
    function fire(t, last) {
      var i, a, big = last && st > 1 ? 2 : 1, n = last ? N : Math.ceil(N * 0.7);
      for (i = 0; i < n; i++) {
        a = Math.PI * 2 * i / n;
        parts.push({ at: t, a: a, i: i, n: n, k: i % 3 ? 1 : big, life: rnd(700, 900) + st * 60, v: rnd(0.8, 1.2), side: i % 2 ? 1 : -1 });
        bit(o.x, K.move === 'slam' ? o.floor : o.y, Math.cos(a) * 0.05 * st, (K.move === 'slam' ? -Math.abs(Math.sin(a)) : Math.sin(a)) * 0.05 * st, rnd(300, 600), tint(i), i % 4 ? 1 : 2);
      }
      rings.push({ at: t, size: last ? 20 + st * 14 : 18 + st * 5 });
      if (o.onWave) { o.onWave(wave, last); }
    }
    /* 조각 하나가 p(0~1)에 있을 곳 */
    function spot(s, p) {
      var far = 12 + st * 7, e = o.r * 0.8, a; /* e: 몸 가장자리. 큰 몸에 가리지 않게 바깥에서 시작한다 */
      if (K.move === 'slam') { a = Math.cos(s.a); return [o.x + (a < 0 ? -1 : 1) * e * Math.min(1, p * 4) + a * far * 1.2 * p, o.floor - Math.sin(p * Math.PI) * (14 + st * 13) * s.v * (0.5 + Math.abs(Math.sin(s.a)) / 2)]; }
      if (K.move === 'rays') { return [o.x + s.side * (e + far * 1.3 * p * s.v), o.y - 14 + (s.i + 0.5) / s.n * 28 + (s.i / s.n - 0.5) * 26 * p]; }
      if (K.move === 'rise') { return [o.x + s.side * (e + (s.i / s.n) * (8 + st * 5)) * (1 - p * 0.25) + Math.sin(p * 7 + s.i) * 4, o.floor - p * (36 + st * 12) * s.v]; }
      a = s.a + p * Math.PI * 2.2; return [o.x + Math.cos(a) * (e + far * p), o.y + Math.sin(a) * (e * 0.8 + far * 0.7 * p)];
    }
    /* 진화한 몬스터 뒤로 천천히 도는 빛줄기 */
    function beams(t) {
      var on = Math.min(1, (t - CHARGE) / 200, (length(st) - 200 - t) / 300), n = st === 3 ? 12 : 8, i, d, a, far = (st === 3 ? 60 : 34) * on;
      if (st < 2 || on <= 0) { return; }
      x.globalAlpha = st === 3 ? 0.6 : 0.45;
      for (i = 0; i < n; i++) { a = Math.PI * 2 * i / n + Math.floor(t / 100) * 0.05; x.fillStyle = i % 2 ? '#ffeb9c' : o.gold ? '#ffd23f' : K.color[0]; for (d = 8; d < far; d += 2) { blot(a, d); } }
      x.globalAlpha = 1;
    }
    function blot(a, d) { var z = Math.max(2, Math.round(d / (st === 3 ? 7 : 9))); x.fillRect(Math.round((o.x + Math.cos(a) * d - z / 2) / 2) * 2, Math.round((o.y + Math.sin(a) * d - z / 2) / 2) * 2, z, z); }
    function ring(r, p) {
      var i, n = 24, a, d = r.size * p;
      x.fillStyle = tint(1);
      for (i = 0; i < n; i++) { a = Math.PI * 2 * i / n; x.fillRect(Math.round(o.x + Math.cos(a) * d), Math.round(K.move === 'slam' ? o.floor + Math.sin(a) * d * 0.18 : o.y + Math.sin(a) * d * 0.8), 2, p < 0.6 ? 2 : 1); }
    }
    function frame(now) {
      var t, dt, j, s, p, q, a, d, img;
      if (!document.body.contains(cv)) { return; } /* 화면이 새로 그려졌다 */
      if (!t0) { t0 = prev = now; }
      t = now - t0; dt = Math.min(50, now - prev); prev = now; x.clearRect(0, 0, W, H); beams(t);
      if (t < CHARGE && Math.random() < 0.4 + st * 0.2) { a = rnd(0, Math.PI * 2); d = 14 + st * 4; bit(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, -Math.cos(a) * d / 380, -Math.sin(a) * d / 380, 360, tint(Math.random() < 0.5 ? 0 : 1), st > 1 && Math.random() < 0.4 ? 2 : 1); }
      while (wave < waves(st) && t >= CHARGE + wave * 700) { wave++; fire(t, wave === waves(st)); }
      for (j = rings.length - 1; j >= 0; j--) { p = (t - rings[j].at) / 450; if (p >= 1) { rings.splice(j, 1); } else { ring(rings[j], p); } }
      for (j = parts.length - 1; j >= 0; j--) {
        s = parts[j]; p = (t - s.at) / s.life; if (p >= 1) { parts.splice(j, 1); continue; }
        q = spot(s, p); img = bake(o.id, p > 0.8 ? 1 : s.k, K.move === 'rays' && s.side < 0);
        x.drawImage(img, Math.round(q[0] - img.width / 2), Math.round(q[1] - img.height / 2));
        if (Math.random() < 0.25) { bit(q[0], q[1], 0, 0.01, 240, tint(s.i), 1); }
      }
      for (j = bits.length - 1; j >= 0; j--) {
        s = bits[j]; s.age += dt; if (s.age >= s.life) { bits.splice(j, 1); continue; }
        s.x += s.vx * dt; s.y += s.vy * dt; x.fillStyle = s.color; x.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
      }
      if (t < length(st, o.mini) || bits.length || parts.length) { window.requestAnimationFrame(frame); } else { x.clearRect(0, 0, W, H); if (o.onEnd) { o.onEnd(); } }
    }
    window.requestAnimationFrame(frame);
  }
  return { nameOf: nameOf, rest: rest, move: move, waves: waves, length: length, play: play };
}());
if (typeof module !== 'undefined') { module.exports = Power; }
