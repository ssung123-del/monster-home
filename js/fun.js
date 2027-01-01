/* 재미 요소의 그림과 말: 간식, 창밖 손님, 잠꼬대, 옆방 인사. 화면도 기록도 모른다. ES5. 테스트: node tools/test.js */
var Fun = (function () {
  var PAL = { n: '#1f2d5c', w: '#ffffff', c: '#fff6df', r: '#d2423a', R: '#ec6a58', y: '#ffd23f', Y: '#ffeb9c', o: '#dfa51f', g: '#5cb86a', G: '#93dc98', b: '#4f9be0', B: '#a9dcf7', s: '#8a8fa8', S: '#d5d8e6', d: '#b87642', D: '#8a5230', t: '#dd9f62', p: '#e59ad0', P: '#f7c6e6', v: '#b9a8f0', k: '#3a3f5c' };
  function art(rows) { return { rows: rows, pal: PAL }; }
  var HEART = art(['.nn.nn.', 'nRRnRrn', 'nRrrrrn', 'nrrrrrn', '.nrrrn.', '..nrn..', '...n...']);
  /* 할 일마다 다른 간식. 위에서부터 먼저 맞는 것을 준다 */
  var SNACKS = [
    { id: 'star', name: '별사탕', words: /큐티|성경|필사|예배|말씀|기도|찬양/, art: art(['.....n.....', '....nYn....', '....nYn....', 'nnnnYYynnnn', 'nYYYYyyyyon', '.nYYyyyyon.', '..nYyyyon..', '..nYyyyyn..', '.nYyonyyon.', '.nyon.nyon.', '.nnn...nnn.']) },
    { id: 'rice', name: '주먹밥', words: /줄넘기|운동|농구|축구|태권도|수영|달리기|체조/, routine: 'bean', art: art(['....nnn....', '...nwwwn...', '..nwwwwwn..', '..nwwwwcn..', '.nwwwwwwcn.', '.nwwkkkwcn.', 'nwwwkkkwwcn', 'nwwwkkkwwcn', 'nccckkkcccn', '.nnnnnnnnn.']) },
    { id: 'letter', name: '글자 과자', words: /책|독서|도서관|일기/, routine: 'moth', art: art(['.nnnnnnnnn.', 'ntttttttttn', 'ntDDDDtDttn', 'ntttDttDttn', 'ntttDttDDtn', 'nttDtttDttn', 'ntDttttDttn', 'ntttttttddn', 'nddddddddDn', '.nnnnnnnnn.']) },
    { id: 'donut', name: '도넛', words: /피아노|바이올린|음악|미술|그림/, art: art(['...nnnnn...', '.nnPPPPpnn.', '.nPPyPPppn.', 'nPPPPPbpppn', 'nPbPnnnPppn', 'nPPPn.npypn', 'npPynnnpppn', 'ntppppbpptn', '.ntttttttn.', '..nnnnnnn..']) },
    { id: 'apple', name: '사과', words: /양치|세수|샤워/, routine: 'brush', art: art(['.....nn....', '....nDngg..', '..nnnDnngn.', '.nRRnnnrrn.', 'nRwRRrrrrrn', 'nRwRrrrrrrn', 'nRRrrrrrrrn', 'nRrrrrrrrrn', '.nrrrrrrrn.', '..nrrnrrn..', '...nn.nn...']) },
    { id: 'berry', name: '딸기', words: /정리|청소|설거지|빨래/, routine: 'sock', art: art(['....ngn....', '..nngGgnn..', '.ngGgggGgn.', 'nRRgrgrgrrn', 'nRrYrrrYrrn', 'nRrrrYrrrrn', '.nrYrrrYrn.', '.nrrrrrrrn.', '..nrrYrrn..', '...nrrrn...', '....nnn....']) },
    { id: 'milk', name: '우유', words: /잠|일어나/, routine: 'cloud', art: art(['...nnnnn...', '..nbbbbbn..', '.nnnnnnnnn.', '.nwwwwwwSn.', '.nwwwwwwSn.', '.nbbbbbbbn.', '.nbwbwbwbn.', '.nbbbbbbbn.', '.nwwwwwwSn.', '.nwwwwwwSn.', '.nnnnnnnnn.']) },
    { id: 'choco', name: '초콜릿', words: /숙제|공부|수학|영어|한자|문제|학습|교재|오답|잽스/, routine: 'hog', art: art(['.nnnnnnnnn.', 'nddDddDddDn', 'ndDDdDDdDDn', 'nDDDDDDDDDn', 'nddDddDddDn', 'ndDDdDDdDDn', 'nrrrrrrrrrn', 'nrRyyyyyrrn', 'nrrrrrrrrrn', '.nnnnnnnnn.']) },
    { id: 'cookie', name: '쿠키', words: /./, art: art(['...nnnnn...', '.nnttttdnn.', '.ntDttttdn.', 'nttttDtttdn', 'ntttttttDdn', 'ntDttttttdn', 'nttttDttddn', '.ntttttddn.', '.nnddDddnn.', '...nnnnn...']) }
  ];
  /* 오늘 할 일을 다 한 날의 간식 */
  var CAKE = { id: 'cake', name: '케이크', art: art(['.....r.....', '.....y.....', '....nwn....', '..nnnbnnn..', '.nwwwwwwwn.', 'nwwrwwwrwwn', 'nwPwwPwwPwn', 'nPPPPPPPPpn', 'nttttttttdn', 'nYYYYYYYYyn', 'nttttttttdn', '.nnnnnnnnn.']) };
  function snackFor(x) {
    var i, t = String(x.title || '');
    for (i = 0; i < SNACKS.length - 1; i++) { if (SNACKS[i].words.test(t)) { return SNACKS[i]; } }
    for (i = 0; i < SNACKS.length - 1; i++) { if (x.routine && SNACKS[i].routine === x.routine) { return SNACKS[i]; } }
    return SNACKS[SNACKS.length - 1];
  }

  /* 창밖 손님. way: peek 아래에서 고개를 내민다, cross 하늘을 지나간다. months: 오는 달(없으면 늘) */
  var GUESTS = [
    { id: 'cat', name: '고양이', way: 'peek', art: art(['.nn......nn.', 'ntPn....nPtn', 'nttnnnnnnttn', 'nttDttttDttn', 'nttttDDttttn', 'ntnnttttnntn', 'ntynttttnytn', 'nttttPPttttn', 'ncctnttntccn', '.ncccnncccn.', '..nccccccn..', '.nttccccttn.', 'nttttccttttn']) },
    { id: 'bird', name: '참새', way: 'peek', art: art(['...nnnnn....', '..nDDDDDn...', '.nDDDDDDDn..', '.nDnwccwnDn.', '.ncnnccnncn.', '.nccyyycccn.', '.ncccyccccn.', 'nDncccccccnn', 'nDDnccccnDDn', '.nDDccccDDn.', '..nnccccnn..', '...nnnnnn...', '....o..o....']) },
    { id: 'balloon', name: '풍선', way: 'cross', art: art(['...nnnnn...', '..nRRrrrn..', '.nRwRrrrrn.', '.nRwRrrrrn.', '.nRRrrrrrn.', '.nRrrrrrrn.', '..nrrrrrn..', '...nrrrn...', '....nrn....', '....nrn....', '.....n.....', '.....s.....', '....s......', '.....s.....']) },
    { id: 'kite', name: '연', way: 'cross', art: art(['.....n.....', '....nRn....', '...nRrYn...', '..nRrrYYn..', '.nRrrrYYYn.', 'nnnnnnnnnnn', '.nbbbbgggn.', '..nbbbggn..', '...nbbgn...', '....nbn....', '.....n.....', '....ppn....', '.....n.....', '.....npp...']) },
    { id: 'snowman', name: '눈사람', way: 'peek', months: [12, 1, 2], art: art(['...nnnnn....', '...nkkkn....', '.nnnrrrnnn..', '...nwwwSn...', '..nwnwnwSn..', '..nwwyywSn..', '..nwwwwwSn..', '.nnrrrrrrnn.', '..nnrrnnnn..', '.nwwwrwwwSn.', 'nwwwwnwwwwSn', 'nwwwwwwwwwSn', 'nwwwwnwwwwSn']) },
    { id: 'owl', name: '부엉이', way: 'peek', night: true, art: art(['.nn......nn.', '.nDnnnnnnDn.', '.nDDDDDDDDn.', 'nDccccccccDn', 'nDcyyccyycDn', 'nDcynccnycDn', 'nDcyyooyycDn', 'nDDccooccDDn', 'nDtDttttDtDn', 'nDttDttDttDn', 'nDDttttttDDn', '.nDDttttDDn.', '..nnonnonn..']) },
    { id: 'star', name: '별똥별', way: 'cross', night: true, art: art(['..........Y.', '........YY..', '......nYn...', '......nYn...', '..nnnnYYynnn', '..nYYYYyyyon', '...nYYyyyon.', '.Y..nYyyon..', 'Y..nYyyyyn..', '..Y.nyonnon.', '.Y..nnn..nn.', 'Y...........']) },
    { id: 'rabbit', name: '달토끼', way: 'peek', night: true, art: art(['..nnn..nnn..', '..nwPnnPwn..', '..nwPnnPwn..', '..nwPnnPwn..', '..nwwnnwwn..', '.nwwwwwwwwn.', 'nwwwwwwwwwSn', 'nwwnwwwwnwSn', 'nwPwwPPwwPSn', 'nwwwwnnwwwSn', '.nwwwwwwwSn.', 'nYYYwwwwYYYn', 'nyyyynnyyyyn']) }
  ];
  function guest(id) { return GUESTS.filter(function (g) { return g.id === id; })[0] || null; }
  /* 지금 올 수 있는 손님. 아직 못 만난 손님이 두 배로 자주 온다 */
  function guestPool(night, month, met) {
    var out = [];
    GUESTS.forEach(function (g) { if (!g.night !== !night || (g.months && g.months.indexOf(month) < 0)) { return; } out.push(g.id); if (!met[g.id]) { out.push(g.id); } });
    return out;
  }
  function jong(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 > 0; }
  function isIt(w) { return w + (jong(w) ? '이다!' : '다!'); }
  function withI(w) { return w + (jong(w) ? '이' : '가'); }

  /* 잠꼬대. 첫 일정이 있으면 일정을, 없으면 첫 할 일을 말한다. day: 내일, 자정이 지났으면 오늘 */
  function dream(event, mission, day) {
    if (event) { return '음냐음냐... ' + day + (event.time ? ' ' + event.time + '에' : '은') + ' \'' + event.title + '\' 같이 가자...'; }
    if (mission) { return '쿨쿨... ' + day + '은 \'' + mission.title + '\'부터 할 거야...'; }
    return '음냐... ' + day + '은 실컷 놀아야지...';
  }

  /* 옆방 인사. 손님, 주인, 손님, 주인 순서 */
  function chat(n, guestName, hostName) {
    return [
      ['똑똑! 놀러 왔어!', '어서 와, ' + guestName + '!', '우리 같이 폴짝폴짝 뛰자!', '좋아! 하나, 둘, 셋!'],
      ['안녕, ' + hostName + '! 뭐 하고 있었어?', '숨바꼭질! 너도 할래?', '좋아! 꼭꼭 숨어라!', '찾았다! 히히.'],
      ['어디서 간식 냄새가 나는데?', '헤헤, 들켰다!', '네 방 정말 아늑하다.', '다음엔 내가 놀러 갈게!']
    ][n % 3];
  }
  var PET = { head: ['헤헤, 기분 좋다.', '더 쓰다듬어 줘!', '네 손 따뜻하다.'], belly: ['아하하! 간지러워!', '히히, 거기 내 배야!', '꺄르르! 그만, 그만!'], baby: ['뿅!', '나 잡아 봐라!', '꼬물꼬물!', '헤헤!'], friend: ['나도 불렀어?', '안녕! 나도 여기 있어.', '같이 놀자!'], spin: '빙글빙글... 어질어질해!' };
  return { HEART: HEART, SNACKS: SNACKS, CAKE: CAKE, snackFor: snackFor, GUESTS: GUESTS, guest: guest, guestPool: guestPool, isIt: isIt, withI: withI, dream: dream, chat: chat, PET: PET };
}());
if (typeof module !== 'undefined') { module.exports = Fun; }
