/* 꾸미기: 선물 상자에서 나오는 모자, 안경, 목에 거는 것, 방에 두는 것. 화면도 기록도 모른다. ES5. 테스트: node tools/test.js */
var Deco = (function () {
  var PAL = { n: '#1f2d5c', w: '#ffffff', c: '#fff6df', r: '#d2423a', R: '#ec6a58', q: '#9c2430', y: '#ffd23f', Y: '#ffeb9c', o: '#dfa51f', O: '#a86d12', g: '#5cb86a', G: '#93dc98', e: '#2f7d4a', b: '#4f9be0', B: '#a9dcf7', u: '#2c5fa8', s: '#8a8fa8', S: '#d5d8e6', d: '#b87642', D: '#8a5230', t: '#dd9f62', T: '#f0c48c', p: '#e59ad0', P: '#f7c6e6', v: '#7d5fc4', V: '#b9a8f0', k: '#33364f', K: '#585d80' };
  /* 반쪽만 적으면 거울로 채운다: 'abc' 가운데가 c */
  function half(rows) { return rows.map(function (r) { return r + r.slice(0, -1).split('').reverse().join(''); }); }
  var ITEMS = [
    /* 모자: 맨 아랫줄이 머리에 얹힌다 */
    { id: 'cap', slot: 'h', name: '빨간 모자', rows: ['.....nnnnnn......', '...nnRRRRrrnn....', '..nRRRRrrrrrrn...', '.nRRwwwwrrrrrqn..', '.nRRwrrwrrrrrqn..', 'nRRrwwwwrrrrrqqn.', 'nRrrrrrrrrrrrqqn.', 'nqqqqqqqqqqqqqqnn', 'nRRRRRrrrrrrrrrrn', '.nnnnnnnnnnnnnnn.'] },
    { id: 'straw', slot: 'h', name: '밀짚모자', rows: half(['.......nnn', '.....nnYYY', '....nYYyYy', '....nYyyyy', '....nYyYyo', '....nrrrrr', '..nnnqqqqq', 'nnYYYyyYyy', 'nYyyYyyyoy', '.nnnnnnnnn']) },
    { id: 'beanie', slot: 'h', name: '털모자', rows: half(['.....nnn.', '....nwwSn'.slice(0, 9), '....nwSwS', '...nnnnSn', '..nbBbbBb', '.nbBbbBbb', '.nbbbbbbu', 'nwwnwwnww', 'nwSnwSnwS', 'nSSnSSnSS', '.nnnnnnnn']) },
    { id: 'party', slot: 'h', name: '고깔모자', rows: half(['......ny', '.....nyY', '......ny', '......np', '.....npP', '.....nbb', '....npPp', '....nppP', '...nbbbb', '...npPpp', '..npppPp', '..nbbbbb', '.nYYyYYy', '.nnnnnnn']) },
    { id: 'chef', slot: 'h', name: '요리사 모자', rows: half(['.....nnn.', '..nnnwwwn', '.nwwwnwww', 'nwwwwwwww', 'nwwwwwwww', 'nSwwwwwww', '.nSSwwwww', '..nnwSwwS', '...nwSwwS', '...nwwwww', '...nSSSSS', '...nnnnnn']) },
    { id: 'magic', slot: 'h', name: '마술사 모자', rows: half(['...nnnnnn', '...nKKkkk', '...nKkkkk', '...nKkkkk', '...nKkkkk', '...nKkkkk', '...nrrrrr', '...nqqqqq', 'nnnnkkkkk', 'nKKKKkkkk', '.nnnnnnnn']) },
    { id: 'ears', slot: 'h', name: '토끼 귀', rows: half(['..nnn...', '.nwwwn..', '.nwPwn..', '.nwPwn..', '.nwPwn..', '.nwPwn..', '.nwPPwn.', '..nwPwn.', '..nwPwn.', '..nnwwnn', '.npppppp', '.nnnnnnn']) },
    { id: 'flower', slot: 'h', name: '꽃 머리띠', rows: ['..nnn...nnn...nnn..', '.npPpn.nYyYn.nbBbn.', 'nPpyPpnywrwynBbyBbn', 'npyyypnyrrrynbyyybn', 'nPpyPpnywrwynBbyBbn', '.npPpn.nYyYn.nbBbn.', 'egnnnegGnnnGgennnge', '.eeegggeeeegggeeee.'] },
    { id: 'ribbon', slot: 'h', name: '분홍 리본', rows: half(['.nnn.....', 'nPPPnn...', 'nPpppPnnn', 'nPppppnPP', 'npppppnPp', 'nppppqnpp', 'nppqnnnnn', '.nnn.....']) },
    { id: 'sprout', slot: 'h', name: '새싹 머리핀', rows: half(['.nnn....', 'nGGGnn..', 'nGgggGn.', 'ngggggGn', '.neeggge', '..nnneeg', '.....nng', '......ng', '......ng', '.....nee']) },
    { id: 'crown', slot: 'h', gold: true, name: '황금 왕관', rows: half(['........r', 'n......nY', 'Yn....nYy', 'nYn..nYyy', 'nYynnYyyy', 'nYyyYyyyy', 'nYyyyyyyy', 'nyrryybby', 'nyrryybby', 'nooooOooo', 'nnnnnnnnn']) },
    { id: 'wizard', slot: 'h', gold: true, name: '마법사 모자', rows: ['............nnn...', '.........nnnVVn...', '.......nnVVVvn....', '......nVVvvvn.....', '.....nVVvyvvn.....', '.....nVvyYyvvn....', '....nVVvvyvvvn....', '....nVvvvvvyvvn...', '...nVyvvvvyYyvn...', '...nVvvvvvvyvvvn..', '...nyyyyyyyyyyyn..', '.nnnooooooooooonn.', 'nVVVvvvvvvvvvvvvvn', '.nnnnnnnnnnnnnnnn.'] },
    /* 안경: 눈 자리에 맞춰 그린다. f 테, i 알(없으면 눈이 보인다), l 반짝임 */
    { id: 'round', slot: 'e', name: '동그란 안경', lens: { f: ['n'] } },
    { id: 'sun', slot: 'e', name: '선글라스', lens: { f: ['n'], i: 'k', l: 'B' } },
    { id: 'swim', slot: 'e', name: '물안경', lens: { f: ['y', 'o'], i: 'b', l: 'w', eye: true } },
    { id: 'rain', slot: 'e', name: '무지개 안경', lens: { f: ['r', 'y', 'g', 'b', 'v'] } },
    { id: 'goldeye', slot: 'e', gold: true, name: '황금 안경', lens: { f: ['y', 'o'] } },
    /* 목에 거는 것: 가운데가 목 자리 */
    { id: 'bow', slot: 'n', name: '나비넥타이', rows: half(['.nnn....', 'nRRRnnnn', 'nRrrrnRr', 'nrrrrnrr', 'nrrqqnrq', 'nqqqnnnn', '.nnn....']) },
    { id: 'scarf', slot: 'n', name: '빨간 목도리', rows: ['.nnnnnnnnnnnnnnn.', 'nRRrcRRrcRRrcRRrn', 'nrrrcrrrcrrrcrrrn', '.nqqcqqqcqqqcqqn.', '..nnnnnnRRrnnnn..', '.......nrrrn.....', '.......ncccn.....', '.......nrrqn.....', '.......nnnnn.....'] },
    { id: 'bell', slot: 'n', name: '방울', rows: half(['nnnnnnn', 'nbbbbbb', '.nnnnyy', '...nYYy', '...nYyy', '...nkkk', '...nyyk', '....nnn']) },
    { id: 'lei', slot: 'n', name: '꽃목걸이', rows: ['.nn..........nn.', 'nppn........nbbn', 'npyPn......nBybn', '.nPynn....nnyBn.', '..nnYynnnnYynn..', '...nyrYppYrynn..', '....nnpyypnn....', '......nppn......', '.......nn.......'] },
    { id: 'medal', slot: 'n', gold: true, name: '금메달', rows: half(['.nbbn...', '..nbwn..', '...nbwnn', '....nnYY', '...nYYyy', '...nYyyw', '...nyyww', '...nyyyw', '...noyyw', '....nooo', '.....nnn']) },
    /* 방에 두는 것 */
    { id: 'ball', slot: 't', name: '줄무늬 공', rows: ['.....nnnnnn.....', '...nnwwwRRRnn...', '..nwwwwwRRRrrn..', '.nwwwwwwRRrrrrn.', '.nbwwwwRRrrrrrn.', 'nbbbwwwRRrrrryyn', 'nBbbbwwRrrryyyyn', 'nBbbbbwwyyyyyyyn', 'nBbbbbbwwyyyyyyn', 'nbbbbbggwwyyyyon', 'nbbbbggggwwyyoon', '.nbbgggggwwwwon.', '.nuggggggwwwwwn.', '..neggggewwwSn..', '...nneeeewSnn...', '.....nnnnnn.....'] },
    { id: 'plant', slot: 't', name: '꼬마 화분', rows: half(['...nn....', '..nGgn..n', '..nGggnnG', 'nnnngggnG', 'nGGgnggng', '.nGggnggg', '..nnggnge', '....nnege', '......nee', '..nnnnnnn', '..nTTtttt', '..ndddddd', '...nTtttt', '...nttttd', '...ntttdd', '....nnnnn']) },
    { id: 'bear', slot: 't', name: '곰 인형', rows: half(['.nnn.....', 'ntttnnnnn', 'ntPtttttt', 'nttTttttt', '.nttttttt', '.nttnnttt', '.nttnntcc', '.nttttccn', '..nttttcc', '.nnnttttt', 'nttndrrrr', 'ntttntrrq', '.nnttcccc', '..ntttccc', '.nttttttt', 'ntPPtnttt', 'ntPPtnnnn', '.nnnn....']) },
    { id: 'block', slot: 't', name: '쌓기 블록', rows: ['.....nnnnnnn.....', '.....nYYYYyn.....', '.....nYnnnyn.....', '.....nYnyyyn.....', '.....nynnyyn.....', '.....nynyyon.....', '.....nyyyoon.....', 'nnnnnnnnnnnnnnnnn', 'nRRRRRrnnBBBBBbnn', 'nRrnnrrnnBbnnbbnn', 'nRnrrnrnnBnbbnbnn', 'nRnnnnrnnBnnnbbnn', 'nRnrrnrnnBnbbnbnn', 'nrrrrrqnnbbbbbunn', 'nnnnnnnnnnnnnnnn.'] },
    { id: 'lamp', slot: 't', name: '별 조명', rows: half(['.......ny', '......nYY', '......nYy', '.nnnnnYyy', '.nYYYYyyy', '..nYyynyy', '...nyynyy', '...nyyyyo', '..nYyyyoo', '..nyyonno', '..nnnn..n', '........n', '........n', '.....nnnn', '....nvvvv', '....nnnnn']) },
    { id: 'car', slot: 't', name: '장난감 자동차', rows: ['.....nnnnnnnnn......', '....nBBBnBBBBBn.....', '...nBBBbnBBBBbbn....', '..nBBbbbnBBbbbbbn...', '.nnnnnnnnnnnnnnnnnn.', 'nRRRRRRRRRRRRRrrrrYn', 'nRrrrrrrrnrrrrrrrrYn', 'nrrrrrrrrrrrrrrrrrqn', 'nqnnnnqqqqqqqnnnnqqn', '.nkkkknnnnnnnkkkkn..', '.nkSSkn.....nkSSkn..', '.nkSSkn.....nkSSkn..', '..nnnn.......nnnn...'] },
    { id: 'tent', slot: 't', name: '꼬마 텐트', rows: half(['.............y', '............nr', '...........nRr', '..........nRrw', '.........nRrww', '........nRrwwn', '.......nRrwwnk', '......nRrwwnkk', '.....nRrwwnkkk', '....nRrwwnkkkk', '...nRrwwnkkkkk', '..nRrwwnkkkkkk', '.nRrwwnkkkkkkk', 'nRrwwnkkkkkkkk', 'nnnnnnnnnnnnnn']) },
    { id: 'books', slot: 't', name: '책 더미', rows: ['...nnnnnnnnnnn...', '..nYYYYYYYYYYyn..', '..nyyyyyyyyyyon..', '..nnnnnnnnnnnnn..', '.nnnnnnnnnnnnnnn.', 'nbBBBBBBBBBBBnwwn', 'nbbbbbbwwbbbbnSSn', 'nuuuuuuuuuuuunwwn', '.nnnnnnnnnnnnnnn.', '.nnnnnnnnnnnnnnn.', 'nwwnRRRRRRRRRRRrn', 'nSSnrrrccccrrrrrn', 'nwwnqqqqqqqqqqqqn', '.nnnnnnnnnnnnnnn.'] },
    { id: 'rocket', slot: 't', gold: true, name: '우주 로켓', rows: half(['.......n', '......nR', '.....nRr', '....nRrr', '....nnnn', '...nwwww', '...nwwnn', '...nwnBB', '...nwnBb', '...nwwnn', '...nwwww', '..nnwwww', '.nRnSwww', 'nRrnSwww', 'nrrnSSSS', 'nrnnnnnn', 'nn..nyyy', '.....noy', '......ny', '.......n']) },
    { id: 'trophy', slot: 't', gold: true, name: '황금 트로피', rows: half(['..nnnnnnn', 'nnnYYYYyy', 'nynYyyyyw', 'nynYyyyww', 'nynYyywww', 'nynYyyyww', '.nnYyyyyw', '..nnyyyyy', '....nyyyy', '.....nyyo', '......nyo', '......nyo', '.....nyoo', '....nnnnn', '...nddddd', '...ndYYYY', '...nDDDDD', '...nnnnnn']) }
  ];
  /* 눈으로 잰 자리. h [가운데, 모자가 얹히는 줄], e [왼눈, 오른눈, 높이, 알 반지름](외눈은 오른눈 없음), n [가운데, 높이] */
  var AT = {
    bean: [{ h: [15, 9], e: [16, null, 15, 7], n: [16, 26] }, { h: [18, 9], e: [19, null, 19, 8], n: [18, 31] }, { h: [27, 6], e: [28, null, 31, 9], n: [28, 48] }],
    cloud: [{ h: [16, 9], e: [11, 20, 16, 4], n: [16, 25] }, { h: [20, 9], e: [13, 26, 15, 4], n: [20, 24] }, { h: [30, 21], e: [19, 37, 31, 5], n: [28, 45] }],
    sock: [{ h: [12, 3], e: [9, 16, 13, 4], n: [13, 22] }, { h: [12, 5], e: [8, 15, 14, 4], n: [12, 24] }, { h: [28, 3], e: [22, 33, 15, 5], n: [28, 26] }],
    hog: [{ h: [15, 13], e: [11, 20, 21, 4], n: [16, 28] }, { h: [20, 18], e: [14, 25, 25, 4], n: [20, 35] }, { h: [28, 22], e: [20, 35, 37, 7], n: [28, 51] }],
    brush: [{ h: [16, 3], e: [10, 21, 16, 4], n: [16, 26] }, { h: [20, 3], e: [14, 25, 18, 4], n: [20, 31] }, { h: [22, 3], e: [17, 28, 24, 5], n: [23, 38] }],
    moth: [{ h: [16, 10], e: [12, 19, 14, 4], n: [16, 24] }, { h: [20, 12], e: [15, 24, 16, 4], n: [20, 26] }, { h: [28, 12], e: [22, 34, 20, 5], n: [28, 35] }]
  };
  function item(id) { return ITEMS.filter(function (x) { return x.id === id; })[0] || null; }
  function picture(x) { /* 혼자 보여 줄 그림 */
    var g;
    if (x.rows) { return { k: 2, rows: x.rows, pal: PAL }; }
    g = blank(21, 11); glasses(g, x.lens, [5, 15, 5, 4]); return { k: 2, rows: join(g), pal: PAL };
  }
  function blank(w, h) { var g = [], y, x; for (y = 0; y < h; y++) { g.push([]); for (x = 0; x < w; x++) { g[y].push('.'); } } return g; }
  function join(g) { return g.map(function (r) { return r.join(''); }); }
  function glasses(g, l, e, map) {
    var r = e[3], n = 0;
    function dot(x, y, c) { if (g[y] && x >= 0 && x < g[y].length) { g[y][x] = map ? map[c] : c; } }
    function lens(cx) {
      var x, y, a, b, edge;
      for (y = -r; y <= r; y++) { for (x = -r; x <= r; x++) {
        a = Math.abs(x); b = Math.abs(y); if (a + b > r * 1.5 + 0.5) { continue; }
        edge = a === r || b === r || a + b + 1 > r * 1.5 + 0.5;
        if (edge) { dot(cx + x, e[2] + y, l.f[Math.floor((x + r) * l.f.length / (2 * r + 1))]); }
        else if (l.i && !(l.eye && a + b < r)) { dot(cx + x, e[2] + y, x + y === -r + 1 || x + y === -r + 2 ? l.l : l.i); }
      } }
    }
    lens(e[0]); if (e[1] !== null) { lens(e[1]); for (n = e[0] + r; n <= e[1] - r; n++) { dot(n, e[2] - 1, l.f[0]); } }
  }
  /* 몬스터 그림에 모자, 안경, 목에 거는 것을 얹은 새 그림. 도안의 글자와 겹치지 않게 색 글자를 옮긴다 */
  var made = {};
  function dress(art, id, stage, wear) {
    var key = [id, stage, wear.h, wear.e, wear.n].join(), at = AT[id][stage - 1], hat = item(wear.h), eye = item(wear.e), neck = item(wear.n), map = {}, pal = {}, up, g, c, i = 0;
    if (!hat && !eye && !neck) { return art; }
    if (made[key]) { return made[key]; }
    for (c in art.pal) { if (art.pal.hasOwnProperty(c)) { pal[c] = art.pal[c]; } }
    for (c in PAL) { if (PAL.hasOwnProperty(c)) { map[c] = String.fromCharCode(0xE000 + i++); pal[map[c]] = PAL[c]; } }
    up = hat ? Math.max(0, hat.rows.length - 1 - at.h[1]) : 0; up += up % 2;
    g = blank(art.rows[0].length, up).concat(art.rows.map(function (r) { return r.split(''); }));
    function stamp(rows, cx, top) { rows.forEach(function (r, y) { var x, left = cx - Math.floor(r.length / 2); for (x = 0; x < r.length; x++) { if (r.charAt(x) !== '.' && g[top + y] && left + x >= 0 && left + x < g[0].length) { g[top + y][left + x] = map[r.charAt(x)]; } } }); }
    if (neck) { stamp(neck.rows, at.n[0], up + at.n[1] - Math.floor(neck.rows.length / 2)); }
    if (eye) { glasses(g, eye.lens, [at.e[0], at.e[1], at.e[2] + up, at.e[3]], map); }
    if (hat) { stamp(hat.rows, at.h[0], up + at.h[1] - hat.rows.length + 1); }
    return (made[key] = { k: art.k, rows: join(g), pal: pal, name: art.name });
  }
  /* 상자. 1 나무, 2 은, 3 금 */
  var TONE = [null, { D: '#6e3f22', d: '#a86a3a', t: '#cf9455', l: '#8a8fa8' }, { D: '#6b7290', d: '#aab0c8', t: '#e6e9f4', l: '#4f9be0' }, { D: '#a86d12', d: '#ecb92e', t: '#ffeb9c', l: '#d2423a' }];
  var SHUT = half(['..nnnnnnnnn', '.nttttttttt', 'ntdddddddtd', 'ntddddddddd', 'nddddddddDd', 'nDDDDDDDDnn', 'nnnnnnnnnnl', 'ntttttttnll', 'ntddddddnln', 'ntddddddnln', 'nddddddddnn', 'ndddddddddd', 'nDDDDDDDDDD', '.nnnnnnnnnn']);
  var OPEN = half(['..nnnnnnnnn', '.nttttttttt', 'ntddddddddd', 'nDDDDDDDDDD', 'nnnnnnnnnnn', 'nkkkYkkkkYk', 'nkYkkkYkkkk', 'nnnnnnnnnnn', 'ntttttttttt', 'ntddddddddd', 'nddddddddll', 'ndddddddddl', 'nDDDDDDDDDD', '.nnnnnnnnnn']);
  function chest(tier, open) { var p = TONE[tier || 1]; return { k: 2, rows: open ? OPEN : SHUT, pal: { n: PAL.n, k: PAL.k, Y: PAL.Y, D: p.D, d: p.d, t: p.t, l: p.l } }; }
  /* 아침에 와 있는 선물 꾸러미 */
  var GIFT = { k: 2, pal: PAL, rows: half(['....nnn..', '...nYYYn.', '...nYnyYn', '....nyyyn', '.nnnnnnyy', 'nRRRRRnYy', 'nRrrrrnyy', 'nrrrrqnyo', 'nnnnnnnnn', '.nRRRrnYy', '.nRrrrnyy', '.nRrrrnyy', '.nrrrrnyy', '.nrrrqnyo', '.nqqqqnoo', '.nnnnnnnn']) };
  function pool() { var o = { common: [], gold: [] }; ITEMS.forEach(function (x) { o[x.gold ? 'gold' : 'common'].push(x.id); }); return o; }
  return { ITEMS: ITEMS, AT: AT, item: item, picture: picture, dress: dress, chest: chest, GIFT: GIFT, pool: pool, TIERS: ['', '나무 상자', '은 상자', '금 상자'], SLOTS: [['h', '모자'], ['e', '안경'], ['n', '목에 거는 것'], ['t', '방에 두는 것']] };
}());
if (typeof module !== 'undefined') { module.exports = Deco; }
