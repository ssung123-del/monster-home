/* 일괄 입력 해석. 화면을 모른다. ES5. 테스트: node tools/test.js */
var Bulk = (function () {
  var R = typeof Rules !== 'undefined' ? Rules : require('./rules.js');
  var DAY = '일월화수목금토';
  var WHO_M = { k1: '첫째', k2: '둘째', both: '둘 다' };
  var WHO_E = { dad: '아빠', mom: '엄마', k1: '첫째', k2: '둘째', both: '둘 다', all: '온 가족' };
  var GUESS = [
    ['brush', /양치|이\s*닦|칫솔|치실|가글/],
    ['moth', /독서|책.*읽|읽기|동화|그림책|도서관/],
    ['sock', /정리|청소|치우|개기|빨래|설거지|책가방|가방\s*(싸|챙)|분리수거/],
    ['bean', /운동|줄넘기|축구|농구|야구|태권도|수영|자전거|산책|스트레칭|체조|달리기|걷기/],
    ['hog', /공부|숙제|문제집|수학|영어|국어|한글|한자|받아쓰기|학습|일기|복습|예습/],
    ['cloud', /잠|취침|눕기|이불/]
  ];
  function squash(s) { return s.replace(/\s+/g, ''); }

  /* 탭이 있으면 탭으로만, 없으면 쉼표로 나눈다. 엑셀의 큰따옴표도 푼다 */
  function split(line) {
    var sep = line.indexOf('\t') >= 0 ? '\t' : ',', out = [], cur = '', q = false, i, c;
    if (sep === ',') { line = line.replace(/，/g, ','); }
    for (i = 0; i < line.length; i++) {
      c = line.charAt(i);
      if (q) { if (c === '"') { if (line.charAt(i + 1) === '"') { cur += '"'; i++; } else { q = false; } } else { cur += c; } }
      else if (c === '"' && !cur.trim() && line.indexOf('"', i + 1) > 0) { q = true; cur = ''; }
      else if (c === sep) { out.push(cur.trim()); cur = ''; }
      else { cur += c; }
    }
    out.push(cur.trim());
    return { f: out, tab: sep === '\t' };
  }

  function days(s) {
    var out = {}, m, i, a, b, list = [];
    s = squash(s).replace(/[,·\/]/g, '').replace(/요일/g, '');
    if (!s) { return null; }
    s = s.replace(/매일/g, DAY).replace(/평일/g, '월화수목금').replace(/주말/g, '토일');
    m = /^([일월화수목금토])[~\-]([일월화수목금토])$/.exec(s);
    if (m) { a = DAY.indexOf(m[1]); b = DAY.indexOf(m[2]); for (i = a; ; i = (i + 1) % 7) { out[i] = 1; if (i === b) { break; } } }
    else { for (i = 0; i < s.length; i++) { a = DAY.indexOf(s.charAt(i)); if (a < 0) { return null; } out[a] = 1; } }
    for (i = 0; i < 7; i++) { if (out[i]) { list.push(i); } }
    return list;
  }
  function dayText(list) {
    var k = list.join('');
    if (k === '0123456') { return '매일'; } if (k === '12345') { return '평일'; } if (k === '06') { return '주말'; }
    return [1, 2, 3, 4, 5, 6, 0].filter(function (d) { return list.indexOf(d) >= 0; }).map(function (d) { return DAY.charAt(d); }).join('');
  }

  function make(y, m, d) { var k = y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d; return R.isDate(k) ? k : null; }
  function date(s, today) {
    var m, y, k, i, t = squash(s).replace(/\([^)]*\)$/, '').replace(/[월화수목금토일]요일$/, '');
    if (t === '오늘') { return today; } if (t === '내일') { return R.addDays(today, 1); }
    if ((m = /^(\d{4})[-.\/년](\d{1,2})[-.\/월](\d{1,2})[.일]?$/.exec(t))) { return make(+m[1], +m[2], +m[3]); }
    if ((m = /^(\d{1,2})[-](Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/i.exec(t))) { m = [0, 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()) / 3 + 1, m[1]]; }
    else { m = /^(\d{1,2})[\/.\-월](\d{1,2})[.일]?$/.exec(t); }
    if (!m) { return null; }
    /* 연도가 없으면 앞으로 다가올 날짜 */
    y = +today.slice(0, 4);
    for (i = 0; i <= 8; i++) { k = make(y + i, +m[1], +m[2]); if (k && k >= today) { return k; } }
    return null;
  }
  /* 그날까지: "1/2까지", "금요일까지". 요일은 오늘부터 처음 오는 그 요일 */
  function until(s, today) {
    var m = /^(.*[^\s])\s*까지$/.exec(s.trim()), d, i, k;
    if (!m) { return null; }
    d = days(m[1]);
    if (d && d.length === 1) { for (i = 0; i < 7; i++) { k = R.addDays(today, i); if (R.weekday(k) === d[0]) { return k; } } }
    return date(m[1], today);
  }
  function time(s) {
    var t = squash(s).toLowerCase(), pm = null, m, h, n;
    if (/^오전|am$/.test(t)) { pm = false; } if (/^오후|pm$/.test(t)) { pm = true; }
    t = t.replace(/^(오전|오후)|(am|pm)$/g, '');
    m = /^(\d{1,2}):(\d\d)(:\d\d)?$/.exec(t) || /^(\d{1,2})시(?:(\d{1,2})분)?$/.exec(t);
    if (!m) { return null; }
    h = +m[1]; n = +(m[2] || 0);
    if (pm !== null) { if (h < 1 || h > 12) { if (!(pm && h > 12)) { return null; } } else { h = h % 12 + (pm ? 12 : 0); } }
    if (h > 23 || n > 59) { return null; }
    return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n;
  }
  function guess(title) { var i; for (i = 0; i < GUESS.length; i++) { if (GUESS[i][1].test(title)) { return GUESS[i][0]; } } return ''; }

  function who(s, table, names) {
    var t = squash(s), k;
    for (k in table) { if (table.hasOwnProperty(k) && squash(table[k]) === t) { return k; } }
    for (k in names) { if (table[k] && squash(names[k]) === t) { return k; } }
    if (/^(모두|가족|온가족|전체|다같이)$/.test(t)) { return table.all ? 'all' : t === '모두' ? 'both' : null; }
    return null;
  }
  function slot(s) { var t = squash(s); return { '오전': '아침', '점심': '낮', '오후': '낮', '밤': '저녁' }[t] || (R.SLOTS.indexOf(t) >= 0 ? t : null); }
  function routine(s) { var t = squash(s), k; if (t === '없음') { return ''; } for (k in R.ROUTINES) { if (R.ROUTINES[k] === t) { return k; } } return null; }
  /* 끝에서부터 요일로 읽히는 칸을 모은다: "월, 수" */
  function popDays(f, min) { var a = []; while (f.length > min && days(f[f.length - 1])) { a.unshift(f.pop()); } return a.join(''); }

  function mission(f, tab, o) {
    var w = who(f[0], WHO_M, o.names), sl, title, rt, dy, notes = [], tail, item;
    if (!w) { return { error: '대상 \"' + f[0] + '\", 처음 보는 말이에요. 첫째, 둘째, 둘 다 중에서 써 주세요.' }; }
    if (f.length < 3) { return { error: '칸이 모자라요. 대상, 시간대, 미션 이름, 루틴, 요일 또는 날짜 순서예요.' }; }
    sl = slot(f[1]); if (!sl) { return { error: '시간대 \"' + f[1] + '\", 처음 보는 말이에요. 아침, 낮, 저녁 중에서 써 주세요.' }; }
    if (tab) { while (f.length > 5 && !f[f.length - 1]) { f.pop(); } }
    if (!tab && f.length > 5) {
      dy = popDays(f, 4) || f.pop();
      if (!days(dy) && !date(dy, o.today) && !until(dy, o.today)) { return { error: '요일 \"' + dy + '\", 처음 보는 말이에요. 미션 이름에 쉼표가 있으면 엑셀에서 붙여 넣어 주세요.' }; }
      rt = f.pop(); title = f.slice(2).join(', ');
    } else if (f.length > 5) { return { error: '칸이 너무 많아요. 다섯 칸만 써 주세요.' }; }
    else { title = f[2]; rt = f[3] || ''; dy = f[4] || ''; }
    if (!title) { return { error: '미션 이름이 비어 있어요.' }; }
    if (title.length > 40) { return { error: '미션 이름이 너무 길어요. 40자까지 쓸 수 있어요.' }; }
    if (rt) { tail = routine(rt); if (tail === null) { return { error: '루틴 \"' + rt + '\", 처음 보는 말이에요. 운동, 잠자리, 정리, 공부, 양치, 독서, 없음 중에서 써 주세요.' }; } rt = tail; }
    else { rt = guess(title); notes.push(rt ? '미션 이름을 보고 루틴을 추정했어요: ' + R.ROUTINES[rt] : '루틴 없음으로 넣어요'); }
    item = { who: w, slot: sl, title: title, routine: rt };
    if (!dy) { item.days = [0, 1, 2, 3, 4, 5, 6]; notes.push('요일이 비어 매일로 넣어요'); }
    else if ((tail = days(dy))) { item.days = tail; }
    else if ((tail = until(dy, o.today))) { item.from = o.today; item.due = tail; if (tail < o.today) { notes.push('이미 지난 날짜예요'); } }
    else if ((tail = date(dy, o.today))) { item.date = tail; if (tail < o.today) { notes.push('이미 지난 날짜예요'); } }
    else { return { error: '요일 \"' + dy + '\", 처음 보는 말이에요. 매일, 평일, 월수금, 1/5, 1/5까지처럼 써 주세요.' }; }
    return { item: item, notes: notes };
  }
  function event(f, tab, o) {
    var w = who(f[0], WHO_E, o.names), t, title, when, d, item, notes = [];
    if (!w) { return { error: '대상 \"' + f[0] + '\", 처음 보는 말이에요. 아빠, 엄마, 첫째, 둘째, 둘 다, 온 가족 중에서 써 주세요.' }; }
    if (f.length < 4) { return { error: '칸이 모자라요. 대상, 시각, 내용, 날짜 또는 요일 순서예요.' }; }
    if (/^(종일|하루종일|)$/.test(squash(f[1]))) { t = ''; } else { t = time(f[1]); if (t === null) { return { error: '시각 \"' + f[1] + '\", 처음 보는 말이에요. 19:00처럼 써 주세요.' }; } }
    if (tab) { while (f.length > 4 && !f[f.length - 1]) { f.pop(); } }
    if (!tab && f.length > 4) { when = popDays(f, 3) || f.pop(); title = f.slice(2).join(', '); }
    else if (f.length > 4) { return { error: '칸이 너무 많아요. 네 칸만 써 주세요.' }; }
    else { title = f[2]; when = f[3]; }
    if (!title) { return { error: '내용이 비어 있어요.' }; }
    if (title.length > 40) { return { error: '내용이 너무 길어요. 40자까지 쓸 수 있어요.' }; }
    if (!when) { return { error: '날짜나 요일이 비어 있어요. 1/5 또는 월수처럼 써 주세요.' }; }
    item = { who: w, time: t, title: title };
    if ((d = days(when))) { item.days = d; }
    else if ((d = date(when, o.today))) { item.date = d; if (d < o.today) { notes.push('이미 지난 날짜예요'); } }
    else { return { error: '날짜 \"' + when + '\", 처음 보는 말이에요. 1/5 또는 월수처럼 써 주세요.' }; }
    return { item: item, notes: notes };
  }

  function overlap(a, b) { return a.some(function (x) { return b.indexOf(x) >= 0; }); }
  function clash(a, b) {
    return a.slot === b.slot && a.title === b.title && (a.who === b.who || a.who === 'both' || b.who === 'both') &&
      (a.days && b.days ? overlap(a.days, b.days) : a.date ? a.date === b.date : !!a.due && a.due === b.due);
  }
  function sameEvent(a, b) { return a.who === b.who && a.time === b.time && a.title === b.title && (a.date ? a.date === b.date : !b.date && overlap(a.days, b.days)); }

  function parse(text, o, fn, same) {
    var out = [];
    String(text).split(/\r\n|\r|\n/).forEach(function (raw, i) {
      var s, r, j;
      if (!raw.trim()) { return; }
      s = split(raw);
      if (squash(s.f[0]) === '대상') { return; }
      if (!s.f.join('')) { return; }
      r = fn(s.f, s.tab, o); r.line = i + 1; r.raw = raw; r.notes = r.notes || [];
      for (j = 0; r.item && j < out.length; j++) {
        if (out[j].item && same(out[j].item, r.item)) { r.error = out[j].line + '번째 줄과 겹쳐요. 한 줄만 남겨 주세요.'; delete r.item; }
      }
      out.push(r);
    });
    return out;
  }
  function join(f) { return f.join(f.join('').indexOf(',') >= 0 || f.join('').indexOf('"') >= 0 ? '\t' : ', '); }
  function whenText(e) { return e.date ? e.date : e.due ? e.due + '까지' : dayText(e.days); }

  return {
    days: days, dayText: dayText, date: date, time: time, guess: guess, clash: clash, sameEvent: sameEvent, whenText: whenText,
    parseMissions: function (t, o) { return parse(t, o, mission, clash); },
    parseEvents: function (t, o) { return parse(t, o, event, sameEvent); },
    formatMissions: function (l) { return l.map(function (m) { return join([WHO_M[m.who], m.slot, m.title, R.ROUTINES[m.routine] || '없음', whenText(m)]); }).join('\n'); },
    formatEvents: function (l) { return l.map(function (e) { return join([WHO_E[e.who], e.time || '종일', e.title, whenText(e)]); }).join('\n'); }
  };
}());
if (typeof module !== 'undefined') { module.exports = Bulk; }
