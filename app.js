/* lets-xiangqi 畫面：兩個人、一台裝置、一盤棋。 */
(function () {
  'use strict';

  var XQ = window.XQ;
  var STORE_KEY = 'lets-xiangqi:v1';

  var ICON = {
    undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="dots" cx="5" cy="12" r="2"/><circle class="dots" cx="12" cy="12" r="2"/><circle class="dots" cx="19" cy="12" r="2"/></svg>',
    first: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14"/><path d="M18 6l-7 6 7 6"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    last: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14"/><path d="M6 6l7 6-7 6"/></svg>',
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 11-2.3-5.6"/><path d="M20 4v5h-5"/></svg>',
    review: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10M4 12h10M4 18h6"/><path d="M16 14l5 3-5 3z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  /* ---------- 狀態 ---------- */

  var S = {
    game: new XQ.Game(),
    layout: 'face',
    sound: true,
    phase: 'play',
    sel: null,
    reviewAt: 0,
    msg: { r: null, b: null },
    cursor: { x: 4, y: 9 }
  };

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
    } catch (e) { /* 讀不到就開新的一盤 */ }
    if (S.game.status().over && S.phase === 'play') S.phase = 'over';
    if (S.phase === 'review' && !S.game.status().over) S.phase = 'play';
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        history: S.game.history(), layout: S.layout, sound: S.sound,
        phase: S.phase, reviewAt: S.reviewAt
      }));
    } catch (e) { /* 私密模式等情況下無法儲存，不影響對局 */ }
  }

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
      '<text x="2.5" y="5" font-size=".52" text-anchor="middle" dominant-baseline="central" class="river river--b">楚　河</text>' +
      '<text x="6.5" y="5" font-size=".52" text-anchor="middle" dominant-baseline="central">漢　界</text>';
    updateRiver();
  }
  function updateRiver() {
    var t = document.querySelector('.river--b');
    if (t) t.setAttribute('transform', S.layout === 'face' ? 'rotate(180 2.5 5)' : '');
  }

  /* ---------- 棋子 ---------- */

  /* 依歷史推算第 n 步時，每顆棋子的身分（用初始位置當 id），讓移動能做動畫。 */
  function idBoardAt(n) {
    var b = XQ.initialBoard().map(function (row, y) {
      return row.map(function (p, x) { return p ? { id: y + '-' + x, side: p.side, type: p.type } : null; });
    });
    var mv = S.game.moves;
    for (var i = 0; i < n; i++) {
      var m = mv[i];
      b[m.ty][m.tx] = b[m.fy][m.fx];
      b[m.fy][m.fx] = null;
    }
    return b;
  }

  var pieceEls = {};
  function renderPieces() {
    var layer = document.getElementById('pieces');
    var n = S.phase === 'review' ? S.reviewAt : S.game.moves.length;
    var b = idBoardAt(n);
    var seen = {};
    var st = S.phase === 'play' ? S.game.status() : null;
    var checkedKing = st && st.check ? S.game.turn : null;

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

    var marks = document.getElementById('marks');
    marks.innerHTML = '';
    if (S.phase === 'review' && S.reviewAt > 0) {
      var m = S.game.moves[S.reviewAt - 1];
      marks.innerHTML =
        '<div class="mark mark--from" style="--x:' + m.fx + ';--y:' + m.fy + '"></div>' +
        '<div class="mark mark--to" style="--x:' + m.tx + ';--y:' + m.ty + '"></div>';
    }
  }

  function nudge(x, y) {
    var b = idBoardAt(S.game.moves.length);
    var p = b[y] && b[y][x];
    var el = p && pieceEls[p.id];
    if (!el) return;
    el.classList.remove('is-nope');
    void el.offsetWidth;
    el.classList.add('is-nope');
  }

  /* ---------- 玩家卡片 ---------- */

  function capturedBy(side, n) {
    var out = [];
    S.game.moves.slice(0, n).forEach(function (m) {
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

  function cardHTML(side) {
    var name = XQ.SIDE_NAME[side];
    var oppName = XQ.SIDE_NAME[XQ.other(side)];
    var main = '', sub = '', subAlert = false, actions = '', tag = '';
    var moves = S.game.moves;
    var hasMoves = moves.length > 0;
    var undoBtn = '<button class="btn btn--quiet" type="button" data-action="undo"' + (hasMoves ? '' : ' disabled') +
      ' aria-label="悔棋，退回上一步">' + ICON.undo + '悔棋</button>';
    var menuBtn = '<button class="icon-btn" type="button" data-action="open-sheet" data-from="' + side + '" aria-label="設定與規則">' + ICON.more + '</button>';
    var trayN = S.phase === 'review' ? S.reviewAt : moves.length;

    if (S.phase === 'play') {
      var st = S.game.status();
      var active = S.game.turn === side;
      tag = menuBtn;
      if (active) {
        main = '輪到' + name;
        if (S.msg[side]) { sub = S.msg[side].text; subAlert = S.msg[side].alert; }
        else if (S.sel) sub = '拿起了「' + XQ.NAMES[side][S.game.board[S.sel.y][S.sel.x].type] + '」，點要放的位置';
        else if (st.check) { sub = '被將軍了！先解圍'; subAlert = true; }
        else sub = hasMoves ? '點一顆自己的棋子' : '紅方先走，點一顆紅色棋子';
      } else {
        main = '等' + oppName + '走';
        var lm = lastMoveOf(side);
        sub = lm ? '你剛走了 ' + lm.text : '你是' + name;
        if (S.msg[side]) sub = S.msg[side].text;
      }
      actions = undoBtn;
    } else if (S.phase === 'over') {
      var r = S.game.status();
      tag = menuBtn;
      if (!r.winner) { main = '和棋'; sub = '雙方都沒有能過河攻擊的子了'; }
      else if (r.winner === side) {
        main = name + '贏了！';
        sub = r.reason === 'mate' ? '將死' + oppName : oppName + '已經無棋可走';
      } else {
        main = name + '輸了';
        sub = r.reason === 'mate' ? '被將死了，再來一盤吧' : '沒有棋可以走了';
      }
      actions =
        '<button class="btn btn--primary btn--grow" type="button" data-action="new-game">' + ICON.again + '再來一盤</button>' +
        '<button class="btn btn--quiet btn--grow" type="button" data-action="start-review">' + ICON.review + '復盤</button>' +
        '<button class="btn btn--quiet btn--icon" type="button" data-action="undo" aria-label="悔棋，退回最後一步">' + ICON.undo + '</button>';
    } else {
      var N = moves.length, k = S.reviewAt;
      tag = '<button class="btn btn--quiet" type="button" data-action="end-review" style="min-height:48px;padding:0 16px">' + ICON.close + '離開</button>';
      main = k === 0 ? '復盤・開局' : '第 <span class="step-count">' + k + ' / ' + N + '</span> 步';
      sub = k === 0 ? '共 ' + N + ' 步，按「下一步」開始看' : XQ.SIDE_NAME[moves[k - 1].piece.side] + '　' + moves[k - 1].text;
      actions =
        '<div class="review-actions">' +
        '<button class="btn btn--quiet btn--icon" type="button" data-action="review-first"' + (k === 0 ? ' disabled' : '') + ' aria-label="回到開局">' + ICON.first + '</button>' +
        '<button class="btn btn--quiet" type="button" data-action="review-prev"' + (k === 0 ? ' disabled' : '') + '>' + ICON.prev + '上一步</button>' +
        '<button class="btn btn--primary" type="button" data-action="review-next"' + (k === N ? ' disabled' : '') + '>下一步' + ICON.next + '</button>' +
        '<button class="btn btn--quiet btn--icon" type="button" data-action="review-last"' + (k === N ? ' disabled' : '') + ' aria-label="跳到最後一步">' + ICON.last + '</button>' +
        '</div>';
    }

    var tray = capturedBy(side, trayN).map(function (p) {
      return '<span class="chip is-' + p.side + '" aria-hidden="true">' + XQ.NAMES[p.side][p.type] + '</span>';
    }).join('');
    var trayLabel = capturedBy(side, trayN).length ? '已吃掉 ' + capturedBy(side, trayN).length + ' 顆' : '還沒有吃到子';

    return '<div class="card">' +
      '<div class="status"><p class="status-main">' + main + '</p>' +
      '<p class="status-sub' + (subAlert ? ' is-alert' : '') + '">' + sub + '</p></div>' +
      '<div class="side-tag">' + tag + '</div>' +
      '<div class="tray" role="img" aria-label="' + name + trayLabel + '">' + tray + '</div>' +
      '<div class="actions' + (S.phase === 'over' ? ' actions--over' : '') + '">' + actions + '</div>' +
      '</div>';
  }

  var lastCardHTML = { r: '', b: '' };
  function renderSeats() {
    ['r', 'b'].forEach(function (side) {
      var seat = document.querySelector('.seat--' + side);
      var html = cardHTML(side);
      // 只在內容改變時重畫，保留按鈕焦點與卡片的轉場
      if (html !== lastCardHTML[side]) {
        var focused = document.activeElement && seat.contains(document.activeElement) ? document.activeElement.getAttribute('data-action') : null;
        seat.innerHTML = html;
        lastCardHTML[side] = html;
        if (focused) {
          var again = seat.querySelector('[data-action="' + focused + '"]:not(:disabled)');
          if (again) again.focus();
        }
      }
      var st = S.phase === 'over' ? S.game.status() : null;
      seat.classList.toggle('is-active', S.phase === 'play' && S.game.turn === side);
      seat.classList.toggle('is-winner', !!(st && st.winner === side));
    });
  }

  function render() {
    document.body.dataset.layout = S.layout;
    document.body.dataset.phase = S.phase;
    updateRiver();
    renderPieces();
    renderSeats();
    var c = document.getElementById('cursor');
    c.style.setProperty('--x', S.cursor.x);
    c.style.setProperty('--y', S.cursor.y);
  }

  function announce(text) {
    var live = document.getElementById('board-live');
    live.textContent = '';
    setTimeout(function () { live.textContent = text; }, 30);
  }

  /* ---------- 下棋 ---------- */

  var REASON = {
    'rule': '這顆棋子不能這樣走',
    'self-check': '這樣走會被將軍，換一步',
    'facing': '帥和將不能面對面'
  };

  function say(side, text, alert) {
    S.msg = { r: null, b: null };
    if (side) S.msg[side] = { text: text, alert: !!alert };
  }

  function tap(x, y) {
    if (S.phase !== 'play') return;
    var g = S.game, side = g.turn;
    var p = g.board[y][x];
    S.cursor = { x: x, y: y };

    if (p && p.side === side) {
      if (S.sel && S.sel.x === x && S.sel.y === y) { S.sel = null; say(null); announce('放下棋子'); }
      else { S.sel = { x: x, y: y }; say(null); announce('拿起' + XQ.NAMES[side][p.type]); }
      render();
      return;
    }
    if (!S.sel) {
      if (p) { say(side, '現在輪到' + XQ.SIDE_NAME[side] + '，點自己的棋子'); nudge(x, y); }
      render();
      return;
    }
    var res = g.play(S.sel.x, S.sel.y, x, y);
    if (!res.ok) {
      say(side, REASON[res.reason] || '這步不能走', true);
      nudge(S.sel.x, S.sel.y);
      announce(REASON[res.reason] || '這步不能走');
      render();
      return;
    }
    S.sel = null;
    say(null);
    knock(res.move.captured ? 1.4 : 1);
    var st = g.status();
    var text = XQ.SIDE_NAME[side] + '：' + res.move.text + '。';
    if (st.over) {
      S.phase = 'over';
      text += st.winner ? XQ.SIDE_NAME[st.winner] + '贏了。' : '和棋。';
    } else {
      text += st.check ? '將軍！' : '';
      text += '輪到' + XQ.SIDE_NAME[g.turn] + '。';
    }
    announce(text);
    save();
    render();
  }

  function undo() {
    var mv = S.game.undo();
    if (!mv) return;
    S.sel = null;
    S.phase = 'play';
    say(S.game.turn, '退回了一步：' + mv.text);
    announce('悔棋，退回' + mv.text + '。輪到' + XQ.SIDE_NAME[S.game.turn]);
    save();
    render();
  }

  function newGame() {
    S.game = new XQ.Game();
    S.sel = null; S.phase = 'play'; S.reviewAt = 0;
    say(null);
    announce('新的一盤，紅方先走');
    save();
    render();
  }

  function setReview(k) {
    var N = S.game.moves.length;
    k = Math.max(0, Math.min(N, k));
    if (k === S.reviewAt && S.phase === 'review') return;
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
    var cell = (r.width - 8) / 9;
    var x = Math.floor((e.clientX - r.left - 4) / cell);
    var y = Math.floor((e.clientY - r.top - 4) / cell);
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
      var p = S.game.board[S.cursor.y][S.cursor.x];
      var where = (S.game.turn === 'r' ? 9 - S.cursor.x : S.cursor.x + 1) + ' 路第 ' + (S.cursor.y + 1) + ' 行';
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
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && S.phase !== 'review') { e.preventDefault(); undo(); return; }
    if (S.phase !== 'review') return;
    var map = { ArrowLeft: -1, ArrowRight: 1 };
    if (e.key in map) { e.preventDefault(); setReview(S.reviewAt + map[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); setReview(0); }
    else if (e.key === 'End') { e.preventDefault(); setReview(S.game.moves.length); }
  });

  var sheet = document.getElementById('sheet');
  var actions = {
    'undo': undo,
    'new-game': newGame,
    'start-review': function () { S.phase = 'review'; S.reviewAt = 0; announce('復盤開始，共 ' + S.game.moves.length + ' 步'); save(); render(); },
    'end-review': function () { S.phase = 'over'; announce('離開復盤'); save(); render(); },
    'review-first': function () { setReview(0); },
    'review-prev': function () { setReview(S.reviewAt - 1); },
    'review-next': function () { setReview(S.reviewAt + 1); },
    'review-last': function () { setReview(S.game.moves.length); },
    'open-sheet': function (btn) {
      var flip = S.layout === 'face' && btn.getAttribute('data-from') === 'b';
      sheet.classList.toggle('is-flipped', flip);
      syncSheet();
      sheet.showModal();
    },
    'close-sheet': function () { sheet.close(); },
    'ask-restart': function () {
      document.getElementById('restart-confirm').hidden = false;
      document.querySelector('[data-action="ask-restart"]').hidden = true;
      document.querySelector('[data-action="cancel-restart"]').focus();
    },
    'cancel-restart': function () { resetConfirm(); document.querySelector('[data-action="ask-restart"]').focus(); },
    'restart': function () { resetConfirm(); sheet.close(); newGame(); }
  };

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    var fn = actions[btn.getAttribute('data-action')];
    if (fn) fn(btn);
  });

  function resetConfirm() {
    document.getElementById('restart-confirm').hidden = true;
    document.querySelector('[data-action="ask-restart"]').hidden = false;
  }

  function syncSheet() {
    document.querySelectorAll('input[name="layout"]').forEach(function (r) { r.checked = r.value === S.layout; });
    document.getElementById('sound-toggle').checked = S.sound;
    document.getElementById('sound-note').textContent = S.sound ? '開著，落子時會「叩」一聲' : '關著，安靜下棋';
    resetConfirm();
  }

  sheet.addEventListener('change', function (e) {
    if (e.target.name === 'layout') { S.layout = e.target.value; save(); render(); }
    if (e.target.id === 'sound-toggle') { S.sound = e.target.checked; save(); syncSheet(); if (S.sound) knock(1); }
  });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener('close', resetConfirm);

  /* ---------- 開始 ---------- */

  load();
  drawLines();
  render();
})();
