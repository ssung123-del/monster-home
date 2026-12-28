/* 낮과 밤. 저녁이 되거나 기기가 다크 모드면 html에 night를 붙인다. 화면이 하얗게 번쩍이지 않게 맨 먼저 부른다. ES5 */
var Mood = (function () {
  var DUSK = 19, DAWN = 7, SKY = { day: '#a9dcf7', night: '#161b46' }; /* 저녁 7시, 아침 7시 */
  function night(now, dark) { var h = now.getHours(); return dark || h >= DUSK || h < DAWN; }
  function on() { return document.documentElement.className === 'night'; }
  function apply() {
    var q = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)'), is = night(new Date(), !!q && q.matches), meta;
    if (is === on()) { return; }
    document.documentElement.className = is ? 'night' : '';
    meta = document.querySelector('meta[name="theme-color"]'); if (meta) { meta.setAttribute('content', is ? SKY.night : SKY.day); }
  }
  return { night: night, on: on, apply: apply };
}());
if (typeof module !== 'undefined') { module.exports = Mood; } else { Mood.apply(); }
