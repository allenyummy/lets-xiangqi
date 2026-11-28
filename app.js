/* lets-xiangqi 畫面：兩個人、一台裝置、一盤棋。 */
(function () {
  'use strict';

  var XQ = window.XQ;
  var STORE_KEY = 'lets-xiangqi:v1';

  var ICON = {
    undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4v16"/><path d="M5 5h11l-2.5 4.5L16 14H5"/></svg>',
    mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    first: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14"/><path d="M18 6l-7 6 7 6"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    last: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14"/><path d="M6 6l7 6-7 6"/></svg>',
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 11-2.3-5.6"/><path d="M20 4v5h-5"/></svg>',
    review: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10M4 12h10M4 18h6"/><path d="M16 14l5 3-5 3z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    draft: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4.5-1 10-10a2.1 2.1 0 00-3-3l-10 10z"/><path d="M14 7l3 3"/></svg>',
    yes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    help: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.2-1.5 2.3"/><path d="M12 17h.01"/></svg>'
  };

  /* ---------- 狀態 ---------- */

  var S = {
    game: new XQ.Game(),
    layout: 'face',
    sound: true,
    phase: 'play',        // play | over | review
    sel: null,
    reviewAt: 0,
    msg: { r: null, b: null },
    cursor: { x: 4, y: 9 },
    undoAsk: null,        // { by: 'r'|'b', plies: 1|2 } 悔棋請求，等對方同意
    draft: null,          // { by, game, start } 試走中，不會算進棋局
    resigned: null,       // 'r' | 'b' | null 主動認輸的一方
    confirmNew: null,     // 終局按「再來一盤」後，等這一方確認
    confirmDraftEnd: null,// 結束已有步數的試走前，等這一方確認
    sheetFrom: 'r'        // 哪一方打開設定面板
  };

  function gameStatus() {
    if (S.resigned) return { over: true, winner: XQ.other(S.resigned), reason: 'resign' };
    return S.game.status();
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      S.game = new XQ.Game(d.history || []);
      S.layout = d.layout === 'side' ? 'side' : 'face';
      S.sound = d.sound !== false;
      S.phase = d.phase === 'review' ? 'review' : 'play';
      S.reviewAt = Math.min(d.reviewAt || 0, S.game.moves.length);
      S.resigned = (d.resigned === 'r' || d.resigned === 'b') ? d.resigned : null;
      if (d.undoAsk && (d.undoAsk.by === 'r' || d.undoAsk.by === 'b')) S.undoAsk = { by: d.undoAsk.by, plies: d.undoAsk.plies === 2 ? 2 : 1 };
      if (d.draft && (d.draft.by === 'r' || d.draft.by === 'b')) {
        var dg = new XQ.Game(S.game.history());
        (d.draft.moves || []).forEach(function (m) { dg.play(m.fx, m.fy, m.tx, m.ty); });
        S.draft = { by: d.draft.by, game: dg, start: S.game.moves.length };
      }
    } catch (e) { /* 讀不到就開新的一盤 */ }
    if (gameStatus().over && S.phase === 'play') S.phase = 'over';
    if (S.phase === 'review' && !gameStatus().over) S.phase = 'play';
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        history: S.game.history(), layout: S.layout, sound: S.sound,
        phase: S.phase, reviewAt: S.reviewAt, undoAsk: S.undoAsk,
        resigned: S.resigned,
        draft: S.draft ? { by: S.draft.by, moves: S.draft.game.history().slice(S.draft.start) } : null
      }));
    } catch (e) { /* 私密模式等情況下無法儲存，不影響對局 */ }
  }

  /* 目前畫在棋盤上的是哪一盤：試走時是試走的那盤。 */
  function shownGame() { return S.draft ? S.draft.game : S.game; }

  /* ---------- 聲音：以 Web Audio 合成的落子聲 ---------- */

  var audio = null;
  function ctx() {
    if (!audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio = new AC();
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }
  function knock(strength) {
    if (!S.sound) return;
    var a = ctx(); if (!a) return;
    var t = a.currentTime;
    var len = Math.floor(a.sampleRate * .05);
    var buf = a.createBuffer(1, len, a.sampleRate), data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    var src = a.createBufferSource(); src.buffer = buf;
    var bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.2;
    var g = a.createGain(); g.gain.value = .55 * strength;
    src.connect(bp).connect(g).connect(a.destination); src.start(t);
    var o = a.createOscillator(), og = a.createGain();
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(110, t + .08);
    og.gain.setValueAtTime(.35 * strength, t); og.gain.exponentialRampToValueAtTime(.001, t + .1);
    o.connect(og).connect(a.destination); o.start(t); o.stop(t + .12);
  }
  function winChime() {
    if (!S.sound) return;
    var a = ctx(); if (!a) return;
    var t = a.currentTime;
    [523.25, 659.25, 783.99].forEach(function (freq, idx) {
      var o = a.createOscillator(), g = a.createGain();
      var start = t + idx * .11;
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(.001, start);
      g.gain.linearRampToValueAtTime(.16, start + .02);
      g.gain.exponentialRampToValueAtTime(.001, start + .42);
      o.connect(g).connect(a.destination);
      o.start(start); o.stop(start + .45);
    });
  }

  /* ---------- 棋盤線 ---------- */

  function drawLines() {
    var svg = document.getElementById('board-lines');
    svg.setAttribute('viewBox', '0 0 9 10');
    var p = [];
    for (var y = 0; y < 10; y++) p.push('M.5 ' + (y + .5) + 'H8.5');
    for (var x = 1; x < 8; x++) p.push('M' + (x + .5) + ' .5V4.5M' + (x + .5) + ' 5.5V9.5');
    p.push('M3.5 .5L5.5 2.5M5.5 .5L3.5 2.5M3.5 7.5L5.5 9.5M5.5 7.5L3.5 9.5');
    var posts = [];
    [[1, 2], [7, 2], [1, 7], [7, 7], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3], [0, 6], [2, 6], [4, 6], [6, 6], [8, 6]].forEach(function (pt) {
      var cx = pt[0] + .5, cy = pt[1] + .5, g = .09, l = .2;
      [-1, 1].forEach(function (sx) {
        if ((sx < 0 && pt[0] === 0) || (sx > 0 && pt[0] === 8)) return;
        [-1, 1].forEach(function (sy) {
          var ax = cx + sx * g, ay = cy + sy * g;
          posts.push('M' + (ax + sx * l) + ' ' + ay + 'H' + ax + 'V' + (ay + sy * l));
        });
      });
    });
    svg.innerHTML =
      '<path class="grid" d="' + p.join('') + '"/>' +
      '<path class="post" d="' + posts.join('') + '"/>' +
      '<path class="frame" d="M.5 .5H8.5V9.5H.5Z"/>' +
      '<text x="0" y="0" font-size="52" text-anchor="middle" dominant-baseline="central" class="river river--b">楚　河</text>' +
      '<text x="0" y="0" font-size="52" text-anchor="middle" dominant-baseline="central" class="river">漢　界</text>';
    updateRiver();
  }
  function updateRiver() {
    var t = document.querySelectorAll('.river');
    if (!t.length) return;
    t[0].setAttribute('transform', S.layout === 'face' ? 'translate(2.5 5) rotate(180) scale(.01)' : 'translate(2.5 5) scale(.01)');
    t[1].setAttribute('transform', 'translate(6.5 5) scale(.01)');
    t[0].textContent = S.draft ? '試走中' : '楚　河';
    t[1].textContent = S.draft ? '不算數' : '漢　界';
  }

  /* ---------- 棋子 ---------- */

  /* 依走法推算第 n 步時每顆棋子的身分（用初始位置當 id），讓移動能做動畫。 */
  function idBoardAt(moves, n) {
    var b = XQ.initialBoard().map(function (row, y) {
      return row.map(function (p, x) { return p ? { id: y + '-' + x, side: p.side, type: p.type } : null; });
    });
    for (var i = 0; i < n; i++) {
      var m = moves[i];
      b[m.ty][m.tx] = b[m.fy][m.fx];
      b[m.fy][m.fx] = null;
    }
    return b;
  }

  function shownIdBoard() {
    if (S.phase === 'review') return idBoardAt(S.game.moves, S.reviewAt);
    var g = shownGame();
    return idBoardAt(g.moves, g.moves.length);
  }

  var pieceEls = {};
  function renderPieces() {
    var layer = document.getElementById('pieces');
    var b = shownIdBoard();
    var seen = {};
    var g = shownGame();
    var checkedKing = null;
    if (S.phase === 'play' || S.phase === 'over') {
      var st = g.status();
      if ((st.over && st.reason === 'mate') || st.check) checkedKing = g.turn;
    }

    for (var y = 0; y < 10; y++) for (var x = 0; x < 9; x++) {
      var p = b[y][x];
      if (!p) continue;
      seen[p.id] = true;
      var el = pieceEls[p.id];
      if (!el) {
        el = document.createElement('div');
        el.className = 'piece is-' + p.side;
        el.innerHTML = '<span class="glyph">' + XQ.NAMES[p.side][p.type] + '</span>';
        layer.appendChild(el);
        pieceEls[p.id] = el;
      }
      el.classList.remove('is-captured');
      el.style.setProperty('--x', x);
      el.style.setProperty('--y', y);
      el.classList.toggle('is-selected', !!(S.sel && S.sel.x === x && S.sel.y === y));
      el.classList.toggle('is-in-check', p.type === 'K' && p.side === checkedKing);
    }
    Object.keys(pieceEls).forEach(function (id) {
      if (seen[id]) return;
      var el = pieceEls[id];
      delete pieceEls[id];
      el.classList.add('is-captured');
      setTimeout(function () { el.remove(); }, 240);
    });

    // 標出「這一步」：復盤時的當下這步、終局或對局中的最新一步、試走時的最新一步
    var marks = document.getElementById('marks');
    var m = null;
    if (S.phase === 'review' && S.reviewAt > 0) m = S.game.moves[S.reviewAt - 1];
    else if (S.phase === 'over' && S.game.moves.length) m = S.game.moves[S.game.moves.length - 1];
    else if (S.draft && S.draft.game.moves.length > S.draft.start) m = S.draft.game.moves[S.draft.game.moves.length - 1];
    else if (S.phase === 'play' && !S.draft && S.game.moves.length) m = S.game.moves[S.game.moves.length - 1];
    marks.innerHTML = m ?
      '<div class="mark mark--from" style="--x:' + m.fx + ';--y:' + m.fy + '"></div>' +
      '<div class="mark mark--to" style="--x:' + m.tx + ';--y:' + m.ty + '"></div>' : '';
    renderTrail();
  }

  var checkBannerTimer = null;
  function flashCheck(checkedSide) {
    var banner = document.getElementById('check-banner');
    if (!banner) return;
    clearTimeout(checkBannerTimer);
    banner.classList.remove('is-show', 'is-for-b');
    banner.classList.toggle('is-for-b', checkedSide === 'b');
    void banner.offsetWidth;
    banner.classList.add('is-show');
    checkBannerTimer = setTimeout(function () { banner.classList.remove('is-show'); }, 1500);
  }

  var winBannerTimer = null;
  function clearWinBanner() {
    clearTimeout(winBannerTimer);
    var banner = document.getElementById('win-banner');
    if (banner) banner.classList.remove('is-show', 'is-r', 'is-b', 'is-draw', 'is-for-b');
  }
  function flashWin(st) {
    var banner = document.getElementById('win-banner');
    if (!banner) return;
    clearWinBanner();
    var titleEl = document.getElementById('win-title');
    var subEl = document.getElementById('win-sub');
    if (!st.winner) {
      titleEl.textContent = '雙方和棋';
      subEl.textContent = '無子可攻';
      banner.classList.add('is-draw');
    } else {
      var winName = XQ.SIDE_NAME[st.winner];
      var loseSide = XQ.other(st.winner), loseName = XQ.SIDE_NAME[loseSide];
      titleEl.textContent = winName + '獲勝';
      if (st.reason === 'resign') subEl.textContent = loseName + '認輸了';
      else if (st.reason === 'capture') subEl.textContent = '吃掉' + loseName + '的' + XQ.NAMES[loseSide].K;
      else if (st.reason === 'mate') subEl.textContent = '將死' + loseName;
      else subEl.textContent = loseName + '無棋可走';
      banner.classList.add('is-' + st.winner);
      banner.classList.toggle('is-for-b', st.winner === 'b');
    }
    void banner.offsetWidth;
    banner.classList.add('is-show');
    winBannerTimer = setTimeout(clearWinBanner, 2400);
  }

  /* 試走的痕跡：每一步一條箭頭、起點虛線圈、落點編號 */
  function renderTrail() {
    var trail = document.getElementById('trail');
    var svg = document.getElementById('trail-lines');
    if (!S.draft || S.draft.game.moves.length <= S.draft.start) { trail.innerHTML = ''; svg.innerHTML = ''; return; }
    var dm = S.draft.game.moves.slice(S.draft.start);
    var lines = '', badges = {}, order = [];
    dm.forEach(function (mv, i) {
      var x1 = mv.fx + .5, y1 = mv.fy + .5, x2 = mv.tx + .5, y2 = mv.ty + .5;
      var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy);
      var ux = dx / len, uy = dy / len, a = .3, b = Math.min(.47, len - a);
      var side = mv.piece.side, last = i === dm.length - 1;
      lines += '<circle class="trail-from is-' + side + '" cx="' + x1 + '" cy="' + y1 + '" r=".34"/>';
      if (len - a - b > .02) lines += '<line class="trail-line is-' + side + (last ? ' is-last' : '') + '" x1="' + (x1 + ux * a) + '" y1="' + (y1 + uy * a) +
        '" x2="' + (x2 - ux * b) + '" y2="' + (y2 - uy * b) + '" marker-end="url(#trail-head-' + side + ')"/>';
      var k = mv.tx + ',' + mv.ty;
      if (!badges[k]) { badges[k] = { x: mv.tx, y: mv.ty, n: [], side: side }; order.push(k); }
      badges[k].n.push(i + 1); badges[k].side = side;
    });
    svg.innerHTML = '<defs>' + ['r', 'b'].map(function (sd) {
      return '<marker id="trail-head-' + sd + '" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">' +
        '<path class="trail-head is-' + sd + '" d="M0 0L10 5L0 10z"/></marker>';
    }).join('') + '</defs>' + lines;
    var flip = S.layout === 'face' && S.draft.by === 'b';
    trail.innerHTML = order.map(function (k) {
      var bd = badges[k], n = bd.n.join('·');
      return '<span class="trail-badge is-' + bd.side + (flip ? ' is-flipped' : '') + (n.length > 2 ? ' is-wide' : '') +
        '" style="--x:' + bd.x + ';--y:' + bd.y + '">' + n + '</span>';
    }).join('');
  }

  function nudge(x, y) {
    var b = shownIdBoard();
    var p = b[y] && b[y][x];
    var el = p && pieceEls[p.id];
    if (!el) return;
    el.classList.remove('is-nope');
    void el.offsetWidth;
    el.classList.add('is-nope');
  }

  /* ---------- 玩家卡片 ---------- */

  function capturedBy(side, moves, n) {
    var out = [];
    moves.slice(0, n).forEach(function (m) {
      if (m.captured && m.piece.side === side) out.push(m.captured);
    });
    return out;
  }

  function lastMoveOf(side) {
    for (var i = S.game.moves.length - 1; i >= 0; i--) {
      if (S.game.moves[i].piece.side === side) return S.game.moves[i];
    }
    return null;
  }

  function btn(action, label, opts) {
    opts = opts || {};
    return '<button class="btn ' + (opts.cls || 'btn--quiet') + '" type="button" data-action="' + action + '"' +
      (opts.disabled ? ' disabled' : '') + (opts.aria ? ' aria-label="' + opts.aria + '"' : '') + '>' +
      (opts.icon ? ICON[opts.icon] : '') + label + (opts.iconAfter ? ICON[opts.iconAfter] : '') + '</button>';
  }

  /* 誰可以提出悔棋：剛下完的一方（收回自己那一步）；終局時（非認輸）由輸的一方提出，收回自己最後一步。 */
  function undoPliesFor(side) {
    var mv = S.game.moves, n = mv.length;
    if (!n) return 0;
    if (S.phase === 'over') {
      if (S.resigned) return 0;
      var st = gameStatus();
      if (st.winner && st.winner !== side && n >= 2) return 2;
      if (!st.winner && mv[n - 1].piece.side === side) return 1;
      return 0;
    }
    return mv[n - 1].piece.side === side ? 1 : 0;
  }

  function undoText(plies) {
    var mv = S.game.moves;
    return mv.slice(mv.length - plies).map(function (m) { return m.text; }).join('、');
  }

  function trayMax(side) {
    var seat = document.querySelector('.seat--' + side);
    if (!seat) return 7;
    if (seat.clientHeight <= 214) return Math.max(3, Math.min(8, Math.floor((seat.clientWidth - 40) * 0.42 / 25)));
    return Math.max(4, Math.min(15, Math.floor((seat.clientWidth - 40) / 31)));
  }

  function cardHTML(side) {
    var name = XQ.SIDE_NAME[side];
    var opp = XQ.other(side), oppName = XQ.SIDE_NAME[opp];
    var main = '', sub = '', subAlert = false, actions = '', actionsCls = '', tag = '';
    var moves = S.game.moves;
    var muteBadge = S.sound ? '' : ICON.mute.replace('<svg ', '<svg class="mute-ico" ');
    var settings = '<button class="icon-btn" type="button" data-action="open-sheet" data-from="' + side + '" aria-label="設定與走法說明' + (S.sound ? '' : '（目前靜音）') + '">' +
      ICON.gear + '<span>設定</span>' + muteBadge + '</button>';
    var draftBtn = '<button class="icon-btn" type="button" data-action="draft-start" aria-label="試走：推敲之後的變化，不會算進棋局">' + ICON.draft + '<span>試走</span></button>';
    var trayMoves = moves, trayN = moves.length;

    if (S.draft) {
      var dg = S.draft.game, k = dg.moves.length - S.draft.start;
      trayMoves = dg.moves; trayN = dg.moves.length;
      tag = settings;
      if (S.draft.by === side) {
        if (S.confirmDraftEnd === side) {
          main = '回到實際棋局？';
          sub = '剛才試的 ' + k + ' 步會清掉，不會算進棋局';
          actions = btn('draft-end-cancel', '繼續試走', { cls: 'btn--primary' }) + btn('draft-end', '回到棋局', { cls: 'btn--danger' });
        } else {
          var dst = dg.status();
          main = '試走中';
          if (S.msg[side]) { sub = S.msg[side].text; subAlert = S.msg[side].alert; }
          else if (dst.over) sub = '試到這裡：' + (dst.winner ? XQ.SIDE_NAME[dst.winner] + '會贏' : '和棋');
          else if (S.sel) sub = '幫' + XQ.SIDE_NAME[dg.turn] + '試一步：點要放的位置';
          else if (!k) sub = '兩邊都能動，隨意試，不會算進棋局';
          else sub = '試了 ' + k + ' 步，換' + XQ.SIDE_NAME[dg.turn];
          actions = btn('draft-back', '退一步', { icon: 'undo', disabled: !k }) +
            btn(k >= 2 ? 'draft-end-ask' : 'draft-end', '回到棋局', { cls: 'btn--primary' });
        }
      } else if (S.confirmDraftEnd === side) {
        main = '結束對方試走？';
        sub = '剛才試的 ' + k + ' 步會清掉，回到實際棋局';
        actions = btn('draft-end-cancel', '先不要', { cls: 'btn--primary' }) + btn('draft-end', '結束試走', { cls: 'btn--danger' });
      } else {
        main = XQ.SIDE_NAME[S.draft.by] + '在試走';
        sub = '棋局停在第 ' + S.draft.start + ' 步，試走不算數';
        actions = btn(k > 0 ? 'draft-end-ask' : 'draft-end', '結束試走');
      }
    } else if (S.undoAsk) {
      var ask = S.undoAsk;
      tag = settings;
      if (ask.by === side) {
        main = '等' + oppName + '同意';
        sub = '想收回：' + undoText(ask.plies);
        actions = btn('undo-cancel', '不悔了');
      } else {
        main = oppName + '想悔棋';
        sub = '讓他收回 ' + undoText(ask.plies) + ' 嗎？';
        actions = btn('undo-yes', '同意', { cls: 'btn--primary', icon: 'yes' }) + btn('undo-no', '不同意');
      }
    } else if (S.phase === 'play') {
      var st = S.game.status();
      var active = S.game.turn === side;
      tag = (moves.length ? draftBtn : '') + settings;
      if (active) {
        main = '輪到' + name;
        var lm = moves[moves.length - 1];
        var selName = S.sel ? XQ.NAMES[side][S.game.board[S.sel.y][S.sel.x].type] : '';
        var pick = selName ? '拿起「' + selName + '」，點要放的位置' : '';
        if (S.msg[side]) { sub = S.msg[side].text; subAlert = S.msg[side].alert; }
        else if (st.check) {
          var ck = XQ.checkers(S.game.board, side).map(function (c) { return XQ.NAMES[c.piece.side][c.piece.type]; });
          sub = '被' + oppName + '的' + (ck.join('、') || '將') + '將軍了！' + (selName ? '拿起「' + selName + '」，先解圍' : '先解圍');
          subAlert = true;
        }
        else if (pick) sub = pick;
        else if (lm) sub = oppName + '剛走 ' + lm.text;
        else sub = '紅方先走，點一顆紅棋';
        if (S.msg[side] && S.msg[side].help) actions = btn('open-rules', '看走法', { icon: 'help' });
      } else {
        main = '等' + oppName + '走';
        sub = S.msg[side] ? S.msg[side].text : (moves.length ? '' : '不會走？點「設定」看規則');
        if (undoPliesFor(side)) actions = btn('undo-ask', '悔棋', { icon: 'undo', aria: '悔棋：請' + oppName + '同意收回 ' + undoText(1) });
      }
    } else if (S.phase === 'over') {
      var r = gameStatus();
      var last = moves[moves.length - 1];
      tag = settings;
      if (S.confirmNew === side) {
        main = '再來一盤？';
        sub = '這盤會清掉，也不能復盤了';
        actions = btn('new-cancel', '先不要', { cls: 'btn--primary' }) + btn('new-game', '清掉重來', { cls: 'btn--danger' });
      } else {
        if (!r.winner) { main = '和棋'; sub = '雙方都沒有能過河攻擊的子了'; }
        else if (r.winner === side) {
          main = name + '贏了！';
          if (r.reason === 'resign') sub = oppName + '認輸了';
          else if (r.reason === 'capture') sub = '用 ' + last.text + ' 吃掉' + oppName + '的' + XQ.NAMES[opp].K;
          else sub = r.reason === 'mate' ? '用 ' + last.text + ' 將死' + oppName : oppName + '已經無棋可走';
        } else {
          main = r.reason === 'resign' ? name + '認輸了' : name + '輸了';
          if (r.reason === 'resign') sub = oppName + '獲勝';
          else if (r.reason === 'capture') sub = XQ.NAMES[side].K + '被 ' + last.text + ' 吃掉了';
          else sub = r.reason === 'mate' ? '被 ' + last.text + ' 將死' : '沒有棋可以走了';
        }
        actionsCls = ' actions--over';
        actions = (moves.length ? btn('start-review', '復盤', { cls: 'btn--primary', icon: 'review' }) : '') +
          btn('new-ask', '再來一盤', { cls: moves.length ? 'btn--quiet' : 'btn--primary', icon: 'again' });
        if (undoPliesFor(side)) actions += btn('undo-ask', '悔棋', { icon: 'undo', aria: '悔棋：請' + oppName + '同意收回 ' + undoText(undoPliesFor(side)) });
      }
    } else {
      var N = moves.length, i = S.reviewAt;
      tag = btn('end-review', '離開', { icon: 'close', cls: 'btn--quiet btn--small' });
      main = i === 0 ? '復盤・開局' : '第 <span class="step-count">' + i + ' / ' + N + '</span> 步';
      sub = i === 0 ? '共 ' + N + ' 步，按「下一步」開始看' : XQ.SIDE_NAME[moves[i - 1].piece.side] + '　' + moves[i - 1].text;
      actionsCls = ' actions--review';
      actions =
        btn('review-first', '', { icon: 'first', disabled: i === 0, aria: '回到開局' }) +
        btn('review-prev', '上一步', { icon: 'prev', disabled: i === 0 }) +
        btn('review-next', '下一步', { iconAfter: 'next', cls: 'btn--primary', disabled: i === N }) +
        btn('review-last', '', { icon: 'last', disabled: i === N, aria: '跳到最後一步' }) +
        '<input class="scrub" type="range" min="0" max="' + N + '" value="' + i + '" data-action="review-scrub" aria-label="拖曳跳到第幾步">';
      trayN = i;
    }

    var caps = capturedBy(side, trayMoves, trayN);
    var max = trayMax(side);
    var shown = caps.slice(0, caps.length > max ? max - 1 : max);
    var tray = shown.map(function (p) {
      return '<span class="chip is-' + p.side + '">' + XQ.NAMES[p.side][p.type] + '</span>';
    }).join('') + (caps.length > shown.length ? '<span class="chip chip--more">+' + (caps.length - shown.length) + '</span>' : '');
    var trayLabel = caps.length ? name + '吃掉了' + caps.map(function (p) { return XQ.NAMES[p.side][p.type]; }).join('、') : name + '還沒有吃到子';

    var neutral = !!(S.undoAsk || S.confirmNew === side || S.confirmDraftEnd === side || (S.draft && S.draft.by !== side));
    return '<div class="card' + (S.draft && S.draft.by === side ? ' is-drafting' : '') + (neutral ? ' is-neutral' : '') + '">' +
      '<p class="status-main">' + main + '</p>' +
      '<div class="side-tag">' + tag + '</div>' +
      '<p class="status-sub' + (subAlert ? ' is-alert' : '') + '">' + (sub || '') + '</p>' +
      '<div class="tray" role="img" aria-label="' + trayLabel + '">' + (tray || '<span class="tray-empty">還沒有吃到子</span>') + '</div>' +
      '<div class="actions' + actionsCls + '"' + (actionsCls === ' actions--review' ? ' role="group" aria-label="' + name + '復盤控制"' : '') + '>' + actions + '</div>' +
      '</div>';
  }

  var lastCardHTML = { r: '', b: '' };
  function renderSeats() {
    ['r', 'b'].forEach(function (side) {
      var seat = document.querySelector('.seat--' + side);
      var html = cardHTML(side);
      var dragging = (S.scrubSeat === seat) || (document.activeElement && document.activeElement.classList.contains('scrub') && seat.contains(document.activeElement));
      if (dragging && html !== lastCardHTML[side]) {
        // 正在拖曳復盤滑桿：只換文字，不要把滑桿換掉
        var tmp = document.createElement('div'); tmp.innerHTML = html;
        ['.status-main', '.status-sub', '.tray'].forEach(function (q) { seat.querySelector(q).innerHTML = tmp.querySelector(q).innerHTML; });
        ['review-first', 'review-prev', 'review-next', 'review-last'].forEach(function (a) {
          seat.querySelector('[data-action="' + a + '"]').disabled = tmp.querySelector('[data-action="' + a + '"]').disabled;
        });
        lastCardHTML[side] = '';
      } else if (html !== lastCardHTML[side]) {
        // 只在內容改變時重畫，保留按鈕焦點
        var focused = document.activeElement && seat.contains(document.activeElement) ? document.activeElement.getAttribute('data-action') : null;
        seat.innerHTML = html;
        lastCardHTML[side] = html;
        if (focused) {
          var again = seat.querySelector('[data-action="' + focused + '"]:not(:disabled)');
          if (again) again.focus();
        }
      }
      var st = S.phase === 'over' ? gameStatus() : null;
      var active;
      if (S.draft) active = S.draft.by === side;
      else if (S.undoAsk) active = S.undoAsk.by !== side;
      else active = S.phase !== 'play' || S.game.turn === side;
      seat.classList.toggle('is-active', active);
      seat.classList.toggle('is-winner', !!(st && st.winner === side));
    });
  }

  function render() {
    document.body.dataset.layout = S.layout;
    document.body.dataset.phase = S.phase;
    document.body.classList.toggle('is-drafting', !!S.draft);
    document.body.dataset.drafter = S.draft ? S.draft.by : '';
    updateRiver();
    renderPieces();
    renderSeats();
    var boardEl = document.getElementById('board');
    if (S.phase === 'play') {
      boardEl.setAttribute('tabindex', '0');
      boardEl.setAttribute('aria-label', '象棋棋盤。用方向鍵移動游標，按 Enter 拿起或放下棋子。');
    } else if (S.phase === 'review') {
      boardEl.setAttribute('tabindex', '-1');
      boardEl.setAttribute('aria-label', '象棋棋盤（復盤中）。用左右方向鍵或卡片按鈕切換步數。');
    } else {
      boardEl.setAttribute('tabindex', '-1');
      boardEl.setAttribute('aria-label', '象棋棋盤（對局已結束）。');
    }
    var c = document.getElementById('cursor');
    c.style.setProperty('--x', S.cursor.x);
    c.style.setProperty('--y', S.cursor.y);
  }

  function announce(text) {
    var live = document.getElementById('board-live');
    live.textContent = '';
    setTimeout(function () { live.textContent = text; }, 30);
  }

  /* ---------- 下棋與試走 ---------- */

  function reasonText(g, res, fx, fy, tx, ty) {
    return XQ.explain(g.board, fx, fy, tx, ty);
  }

  function say(side, text, alert, help) {
    S.msg = { r: null, b: null };
    if (side) S.msg[side] = { text: text, alert: !!alert, help: !!help };
  }

  function tap(x, y) {
    if (S.phase !== 'play' || S.undoAsk) return;
    var g = shownGame(), side = g.turn;
    var speaker = S.draft ? S.draft.by : side;
    if (S.draft && g.status().over) return;
    var p = g.board[y][x];
    S.cursor = { x: x, y: y };

    if (p && p.side === side) {
      if (S.sel && S.sel.x === x && S.sel.y === y) { S.sel = null; say(null); announce('放下棋子'); }
      else { S.sel = { x: x, y: y }; say(null); announce('拿起' + XQ.NAMES[side][p.type]); }
      render();
      return;
    }
    if (!S.sel) {
      if (p) {
        if (S.draft) say(S.draft.by, '試走中，輪到' + XQ.SIDE_NAME[side] + '，點' + XQ.SIDE_NAME[side] + '的棋子');
        else say(p.side, '現在輪到' + XQ.SIDE_NAME[side] + '，等對方走完');
        nudge(x, y);
      } else {
        say(null);
      }
      render();
      return;
    }
    var from = S.sel;
    var res = g.play(from.x, from.y, x, y);
    if (!res.ok) {
      var why = reasonText(g, res, from.x, from.y, x, y);
      say(speaker, why, true, res.reason === 'rule');
      nudge(from.x, from.y);
      announce(why);
      render();
      return;
    }
    S.sel = null;
    say(null);
    var st = g.status();
    knock(st.check || res.move.captured ? 1.45 : 1);
    if (!st.over && st.check) flashCheck(g.turn);
    var text = (S.draft ? '試走，' : '') + XQ.SIDE_NAME[side] + '：' + res.move.text + '。';
    if (st.over) {
      if (!S.draft) {
        S.phase = 'over';
        flashWin(st);
        if (st.winner) winChime();
      }
      text += st.winner ? XQ.SIDE_NAME[st.winner] + '贏了。' : '和棋。';
    } else {
      text += (st.check ? '將軍！' : '') + '輪到' + XQ.SIDE_NAME[g.turn] + '。';
    }
    announce(text);
    save();
    render();
  }

  function applyUndo(plies) {
    var undone = [];
    for (var i = 0; i < plies; i++) { var mv = S.game.undo(); if (mv) undone.unshift(mv.text); }
    S.sel = null; S.phase = 'play'; S.undoAsk = null; S.resigned = null;
    clearWinBanner();
    say(S.game.turn, '收回了：' + undone.join('、'));
    announce('悔棋，收回' + undone.join('、') + '。輪到' + XQ.SIDE_NAME[S.game.turn]);
    save();
    render();
  }

  function applyResign(side) {
    S.resigned = side;
    S.sel = null;
    S.undoAsk = null;
    S.draft = null;
    S.confirmDraftEnd = null;
    S.phase = 'over';
    say(null);
    flashWin({ over: true, winner: XQ.other(side), reason: 'resign' });
    winChime();
    announce(XQ.SIDE_NAME[side] + '認輸，' + XQ.SIDE_NAME[XQ.other(side)] + '贏了。');
    save();
    render();
  }

  function newGame() {
    S.game = new XQ.Game();
    S.sel = null; S.phase = 'play'; S.reviewAt = 0; S.undoAsk = null; S.draft = null;
    S.resigned = null; S.confirmNew = null; S.confirmDraftEnd = null;
    S.cursor = { x: 4, y: 9 };
    clearWinBanner();
    say(null);
    announce('新的一盤，紅方先走');
    save();
    render();
  }

  function setReview(k) {
    var N = S.game.moves.length;
    k = Math.max(0, Math.min(N, k));
    if (k === S.reviewAt) return;
    var forward = k > S.reviewAt;
    S.reviewAt = k;
    if (forward) knock(.8);
    announce(k === 0 ? '開局' : '第 ' + k + ' 步，' + XQ.SIDE_NAME[S.game.moves[k - 1].piece.side] + S.game.moves[k - 1].text);
    save();
    render();
  }

  /* ---------- 事件 ---------- */

  var board = document.getElementById('board');

  function cellFromEvent(e) {
    var r = board.getBoundingClientRect();
    var pad = parseFloat(getComputedStyle(board).paddingLeft) || 0;
    var cell = (r.width - 2 * pad) / 9;
    var x = Math.floor((e.clientX - r.left - pad) / cell);
    var y = Math.floor((e.clientY - r.top - pad) / cell);
    if (x < 0 || x > 8 || y < 0 || y > 9) return null;
    return { x: x, y: y };
  }

  board.addEventListener('click', function (e) {
    var c = cellFromEvent(e);
    if (c) tap(c.x, c.y);
  });

  board.addEventListener('keydown', function (e) {
    var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d && S.phase === 'play') {
      e.preventDefault();
      S.cursor = { x: Math.max(0, Math.min(8, S.cursor.x + d[0])), y: Math.max(0, Math.min(9, S.cursor.y + d[1])) };
      var g = shownGame();
      var p = g.board[S.cursor.y][S.cursor.x];
      var where = (g.turn === 'r' ? 9 - S.cursor.x : S.cursor.x + 1) + ' 路第 ' + (S.cursor.y + 1) + ' 行';
      announce(p ? XQ.SIDE_NAME[p.side] + XQ.NAMES[p.side][p.type] + '，' + where : where + '，空的');
      render();
    } else if ((e.key === 'Enter' || e.key === ' ') && S.phase === 'play') {
      e.preventDefault();
      tap(S.cursor.x, S.cursor.y);
    } else if (e.key === 'Escape' && S.sel) {
      S.sel = null; say(null); render();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (document.getElementById('sheet').open) return;
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target.matches && e.target.matches('input'))) return;
    var key = e.key.toLowerCase();
    if (key === 'escape') {
      if (S.undoAsk) { actions['undo-cancel'](); return; }
      if (S.confirmNew) { actions['new-cancel'](); return; }
      if (S.confirmDraftEnd) { actions['draft-end-cancel'](); return; }
      if (S.draft && !S.sel) { actions['draft-end'](); return; }
    }
    if ((S.phase === 'play' || S.phase === 'over') && !S.undoAsk && !S.draft && key === 'u') {
      var who = ['r', 'b'].filter(function (s) { return undoPliesFor(s); })[0];
      if (who) { S.undoAsk = { by: who, plies: undoPliesFor(who) }; announce(XQ.SIDE_NAME[who] + '想悔棋'); save(); render(); }
      return;
    }
    if (S.phase === 'play' && !S.undoAsk && key === 't') {
      if (S.draft) actions['draft-end'](); else if (S.game.moves.length) actions['draft-start']();
      return;
    }
    if (S.phase !== 'review') return;
    var map = { ArrowLeft: -1, ArrowRight: 1 };
    if (e.key in map) { e.preventDefault(); setReview(S.reviewAt + map[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); setReview(0); }
    else if (e.key === 'End') { e.preventDefault(); setReview(S.game.moves.length); }
  });

  var sheet = document.getElementById('sheet');
  function scrollSheetToCenter(el) {
    if (!el) return;
    var top = 0, cur = el;
    while (cur && cur !== sheet && sheet.contains(cur)) {
      top += cur.offsetTop;
      cur = cur.offsetParent;
    }
    sheet.scrollTop = Math.max(0, top - (sheet.clientHeight - el.offsetHeight) / 2);
  }
  function openSheet(from, rules) {
    S.sheetFrom = from === 'b' ? 'b' : 'r';
    var flip = S.layout === 'face' && S.sheetFrom === 'b';
    sheet.classList.toggle('is-flipped', flip);
    syncSheet();
    resetConfirm();
    var details = sheet.querySelector('.rules');
    details.open = !!rules;
    sheet.querySelectorAll('.rules [data-piece]').forEach(function (row) {
      row.classList.toggle('is-focus', !!rules && row.getAttribute('data-piece') === rules);
    });
    sheet.showModal();
    if (rules) {
      var row = sheet.querySelector('.rules .is-focus');
      var target = row || details.querySelector('summary');
      details.querySelector('summary').focus({ preventScroll: true });
      requestAnimationFrame(function () { scrollSheetToCenter(target); });
    }
  }

  var actions = {
    'undo-ask': function (b) {
      var side = b.closest('.seat').getAttribute('data-side');
      S.undoAsk = { by: side, plies: undoPliesFor(side) };
      S.sel = null; say(null);
      announce(XQ.SIDE_NAME[side] + '想悔棋，等' + XQ.SIDE_NAME[XQ.other(side)] + '同意');
      save(); render();
    },
    'undo-yes': function () { applyUndo(S.undoAsk.plies); },
    'undo-no': function () { var by = S.undoAsk.by; S.undoAsk = null; say(by, XQ.SIDE_NAME[XQ.other(by)] + '不同意悔棋'); announce('不同意悔棋'); save(); render(); },
    'undo-cancel': function () { S.undoAsk = null; say(null); save(); render(); },
    'draft-start': function (b) {
      var side = b ? b.closest('.seat').getAttribute('data-side') : S.game.turn;
      S.draft = { by: side, game: new XQ.Game(S.game.history()), start: S.game.moves.length };
      S.sel = null; S.confirmDraftEnd = null; say(null);
      announce(XQ.SIDE_NAME[side] + '開始試走，試走不會算進棋局');
      save(); render();
    },
    'draft-back': function () {
      if (S.draft.game.moves.length > S.draft.start) S.draft.game.undo();
      S.sel = null; say(null); save(); render();
    },
    'draft-end-ask': function (b) {
      S.confirmDraftEnd = b.closest('.seat').getAttribute('data-side');
      announce('確定要結束對方的試走嗎？');
      render();
    },
    'draft-end-cancel': function () { S.confirmDraftEnd = null; render(); },
    'draft-end': function () { S.draft = null; S.confirmDraftEnd = null; S.sel = null; say(null); announce('回到實際棋局'); save(); render(); },
    'new-ask': function (b) { S.confirmNew = b.closest('.seat').getAttribute('data-side'); announce('確定要清掉這盤，再來一盤嗎？'); render(); },
    'new-cancel': function () { S.confirmNew = null; render(); },
    'new-game': newGame,
    'start-review': function () { clearWinBanner(); S.phase = 'review'; S.reviewAt = 0; announce('復盤開始，共 ' + S.game.moves.length + ' 步'); save(); render(); },
    'end-review': function () { S.phase = 'over'; announce('離開復盤'); save(); render(); },
    'review-first': function () { setReview(0); },
    'review-last': function () { setReview(S.game.moves.length); },
    'review-prev': function () { setReview(S.reviewAt - 1); },
    'review-next': function () { setReview(S.reviewAt + 1); },
    'open-sheet': function (b) { openSheet(b.getAttribute('data-from'), false); },
    'open-rules': function (b) {
      var side = b.closest('.seat').getAttribute('data-side');
      var g = shownGame(), sel = S.sel && g.board[S.sel.y][S.sel.x];
      openSheet(side, sel ? sel.type : 'all');
    },
    'close-sheet': function () { sheet.close(); },
    'sheet-ask-resign': function () {
      document.getElementById('sheet-resign-confirm').hidden = false;
      document.getElementById('sheet-resign-btn').hidden = true;
      document.querySelector('[data-action="sheet-cancel-resign"]').focus();
    },
    'sheet-cancel-resign': function () { resetConfirm(); document.getElementById('sheet-resign-btn').focus(); },
    'sheet-resign': function () { resetConfirm(); sheet.close(); applyResign(S.sheetFrom); },
    'ask-restart': function () {
      document.getElementById('restart-confirm').hidden = false;
      document.querySelector('[data-action="ask-restart"]').hidden = true;
      document.querySelector('[data-action="cancel-restart"]').focus();
    },
    'cancel-restart': function () { resetConfirm(); document.querySelector('[data-action="ask-restart"]').focus(); },
    'restart': function () { resetConfirm(); sheet.close(); newGame(); }
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    var fn = actions[b.getAttribute('data-action')];
    if (fn) fn(b);
  });

  function resetConfirm() {
    document.getElementById('restart-confirm').hidden = true;
    document.querySelector('[data-action="ask-restart"]').hidden = false;
    document.getElementById('sheet-resign-confirm').hidden = true;
    document.getElementById('sheet-resign-btn').hidden = false;
  }

  function syncSheet() {
    document.querySelectorAll('input[name="layout"]').forEach(function (r) { r.checked = r.value === S.layout; });
    document.getElementById('sound-toggle').checked = S.sound;
    document.getElementById('sound-note').textContent = S.sound ? '開著，落子時會「叩」一聲' : '關著，安靜下棋';
    var canResign = S.phase === 'play' && !S.draft && S.game.moves.length > 0;
    document.getElementById('sheet-resign-wrap').hidden = !canResign;
    if (canResign) {
      var who = XQ.SIDE_NAME[S.sheetFrom];
      document.getElementById('sheet-resign-btn').textContent = who + '認輸';
      document.getElementById('sheet-resign-msg').textContent = who + '確定要認輸嗎？認輸後這盤就結束，但還可以復盤。';
    }
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { lastCardHTML = { r: '', b: '' }; renderSeats(); }, 120);
  });

  // 拖曳復盤滑桿時記住是哪個座位，重畫時不要把滑桿換掉
  document.addEventListener('pointerdown', function (e) {
    if (e.target.matches && e.target.matches('.scrub')) S.scrubSeat = e.target.closest('.seat');
  }, true);
  ['pointerup', 'pointercancel'].forEach(function (t) {
    document.addEventListener(t, function () {
      if (!S.scrubSeat) return;
      S.scrubSeat = null;
      setTimeout(render, 0);
    }, true);
  });

  document.addEventListener('input', function (e) {
    if (!e.target.matches || !e.target.matches('.scrub')) return;
    setReview(+e.target.value);
    document.querySelectorAll('.scrub').forEach(function (r) { if (r !== e.target) r.value = e.target.value; });
  });

  sheet.addEventListener('change', function (e) {
    if (e.target.name === 'layout') {
      S.layout = e.target.value;
      sheet.classList.toggle('is-flipped', S.layout === 'face' && S.sheetFrom === 'b');
      save(); render();
    }
    if (e.target.id === 'sound-toggle') { S.sound = e.target.checked; save(); syncSheet(); render(); if (S.sound) knock(1); }
  });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener('close', resetConfirm);

  /* ---------- 開始 ---------- */

  load();
  drawLines();
  render();
})();
