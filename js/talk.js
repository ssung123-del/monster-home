/* 몬스터가 할 말. 화면을 모른다. ES5. 테스트: node tools/test.js
   lines(c)는 차례로 보여 줄 말의 목록이다. 다그치지 않고 "같이 하자"고 조른다. 잘 시간에는 재촉하지 않는다.
   c: now 'HH:MM', id 몬스터, total/done/ok 오늘 할 일 수, next 다음 미션 이름, soon {title, min}, msgs [{from, text}] 새것부터 */
var Talk = (function () {
  var HELLO = {
    '아침': ['좋은 아침! 잘 잤어?', '일어났구나! 오늘도 신나게 시작하자.'],
    '오전': ['안녕! 오늘은 어떤 하루야?', '기지개 한번 쭉 켜 볼까?'],
    '점심': ['점심 맛있게 먹었어?', '꼬르륵... 오늘 점심은 뭐야?'],
    '오후': ['왔구나! 기다리고 있었어.', '물 한 잔 마시고 하자.'],
    '저녁': ['좋은 저녁이야! 오늘 어땠어?', '저녁 먹었어? 나는 배가 빵빵해.'],
    '밤': ['하암... 이제 잘 준비를 하자.', '오늘 제일 좋았던 일은 뭐야?'],
    '잠': ['쿨쿨... 좋은 꿈 꿔.', '음냐음냐... 내일 또 놀자.']
  };
  var IDLE = {
    bean: ['영차, 영차! 나는 운동 중이야.', '쿵쿵! 나랑 같이 뛸래?'],
    cloud: ['둥실둥실, 기분 좋다.', '나를 안으면 폭신폭신해.'],
    sock: ['내 짝 양말 못 봤어?', '착착! 정리하면 기분 좋아.'],
    hog: ['연필 깎는 소리가 좋아.', '쓱쓱, 네 얼굴을 그리는 중이야.'],
    brush: ['보글보글! 거품 놀이 할래?', '씨익! 내 이 반짝이지?'],
    moth: ['팔랑팔랑, 책 냄새 좋다.', '재미있는 이야기 들려줘.']
  };
  function min(t) { return +t.slice(0, 2) * 60 + +t.slice(3); }
  function part(t) {
    var m = min(t);
    return m < 300 || m >= 1290 ? '잠' : m < 600 ? '아침' : m < 720 ? '오전' : m < 840 ? '점심' : m < 1050 ? '오후' : m < 1200 ? '저녁' : '밤';
  }
  function withI(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? '이' : '가'); }
  function said(m) { return withI(m.from) + ' 전해 달래. "' + m.text + '"'; }
  function nudges(c, p) {
    var left = c.total - c.done, q = '\'' + c.next + '\'';
    if (!c.total) { return p === '잠' ? [] : ['오늘은 할 일이 없네. 뭐 하고 놀까?']; }
    if (c.ok === c.total) { return ['오늘 할 일 끝! 네가 최고야.']; }
    if (!left) { return ['다 했다! 엄마 아빠 확인을 기다리자.']; }
    if (p === '잠') { return ['오늘은 푹 쉬고 내일 또 하자.']; }
    if (!c.next) { return ['오늘 일정도 잘 다녀와!']; }
    if (p === '저녁') { return ['서두르자! 아직 ' + left + '개 남았어.', '어서 어서! ' + q + ' 하고 놀자.']; }
    if (p === '밤') { return ['자기 전에 ' + q + ' 하자. 빨리빨리!', '조금만 더! ' + left + '개 남았어.']; }
    if (p === '아침' || p === '오전') { return [q + '부터 해 볼까?', '하나 끝낼 때마다 나도 쑥쑥 커!']; }
    return ['다음은 ' + q + '! 같이 하자.', left + '개 남았어. 하나만 더 해 볼까?'];
  }
  function lines(c) {
    var p = part(c.now), rest = [], n = nudges(c, p), out = [], ms = c.msgs || [], i;
    if (c.soon && p !== '잠') { rest.push('곧 \'' + c.soon.title + '\' 시간이야! ' + (c.soon.min ? c.soon.min + '분 남았어.' : '지금 출발!')); }
    rest.push(HELLO[p][0]); if (n[0]) { rest.push(n[0]); }
    if (p !== '잠') { rest.push(IDLE[c.id][0]); } if (n[1]) { rest.push(n[1]); }
    rest.push(HELLO[p][1]); if (p !== '잠') { rest.push(IDLE[c.id][1]); }
    for (i = 0; i < rest.length; i++) { if (ms.length && i % 2 === 0) { out.push(said(ms[(i / 2) % ms.length])); } out.push(rest[i]); }
    return out;
  }
  return { lines: lines, part: part };
}());
if (typeof module !== 'undefined') { module.exports = Talk; }
