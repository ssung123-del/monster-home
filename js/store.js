/* 저장 담당. 화면과 규칙은 이 파일의 load/save만 부른다. ES5.
   2차에서 구글 시트로 바꿀 때는 이 파일만 고친다. 그래서 load는 결과를 콜백으로 준다. */
var Store = (function () {
  var PREFIX = 'monster-home:';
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
    /* 시험 도구를 쓰기 직전 상태 */
    loadTest: function () { return read('before-test'); },
    saveTest: function (state) { return write('before-test', state); }
  };
}());
