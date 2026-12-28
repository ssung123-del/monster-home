/* 저장 담당. 화면과 규칙은 이 파일의 load/save만 부른다. ES5.
   기록은 늘 이 기기에 먼저 저장하고, 연결했으면 Sync가 구글 시트와 맞춘다. */
var Store = (function () {
  /* 부모 앱은 따로 저장한다. 아이패드에서 부모 앱 주소를 열어도 연결되어 있지 않다 */
  var PREFIX = document.body.getAttribute('data-role') === 'parent' ? 'monster-home-parent:' : 'monster-home:';
  function read(name) {
    try { var t = window.localStorage.getItem(PREFIX + name); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  function write(name, value) {
    try {
      if (value === null) { window.localStorage.removeItem(PREFIX + name); } else { window.localStorage.setItem(PREFIX + name, JSON.stringify(value)); }
      return true;
    } catch (e) { return false; }
  }
  return {
    load: function (done) { done(read('state')); },
    save: function (state) { return write('state', state); },
    /* 입력 중이던 글: 이 기기에만 둔다 */
    loadDrafts: function () { return read('drafts') || {}; },
    saveDrafts: function (d) { return write('drafts', d); },
    /* 구글 시트 연결 정보: 이 기기에만 둔다 */
    loadSync: function () { return read('sync'); },
    saveSync: function (m) { return write('sync', m); },
    /* 요청 하나를 보낸다. text/plain이라야 사전 확인 요청 없이 간다 */
    send: function (conf, body, done) {
      var x = new XMLHttpRequest(), over = false, k, b = { key: conf.key };
      function end(err, r) { if (!over) { over = true; done(err, r); } }
      for (k in body) { if (body.hasOwnProperty(k)) { b[k] = body[k]; } }
      x.open('POST', 'https://script.google.com/macros/s/' + conf.id + '/exec'); x.timeout = 30000;
      x.setRequestHeader('Content-Type', 'text/plain;charset=utf-8');
      x.onload = function () { var r; try { r = JSON.parse(x.responseText); } catch (e) { end('page'); return; } end(null, r); };
      x.onerror = x.ontimeout = x.onabort = function () { end('net'); };
      x.send(JSON.stringify(b));
    },
    beacon: function (conf, body) {
      var k, b = { key: conf.key }; for (k in body) { if (body.hasOwnProperty(k)) { b[k] = body[k]; } }
      try { navigator.sendBeacon('https://script.google.com/macros/s/' + conf.id + '/exec', JSON.stringify(b)); } catch (e) { /* 다음에 열 때 보낸다 */ }
    },
    /* 시험 도구를 쓰기 직전 상태 */
    loadTest: function () { return read('before-test'); },
    saveTest: function (state) { return write('before-test', state); }
  };
}());
