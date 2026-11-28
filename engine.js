/* lets-xiangqi 規則引擎：棋盤、合法走法、勝負判定與中文記譜。
 * 座標：x 0–8 由左至右（紅方視角），y 0–9 由上至下；黑方在上（y 0–2 為九宮），紅方在下。
 */
(function (root) {
  'use strict';

  var W = 9, H = 10;

  var NAMES = {
    r: { K: '帥', A: '仕', B: '相', N: '傌', R: '俥', C: '炮', P: '兵' },
    b: { K: '將', A: '士', B: '象', N: '馬', R: '車', C: '砲', P: '卒' }
  };
  var SIDE_NAME = { r: '紅方', b: '黑方' };
  var RED_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  var BLACK_NUM = ['', '１', '２', '３', '４', '５', '６', '７', '８', '９'];

  function other(side) { return side === 'r' ? 'b' : 'r'; }
  function inBoard(x, y) { return x >= 0 && x < W && y >= 0 && y < H; }
  function inPalace(side, x, y) {
    if (x < 3 || x > 5) return false;
    return side === 'r' ? y >= 7 && y <= 9 : y >= 0 && y <= 2;
  }
  function ownHalf(side, y) { return side === 'r' ? y >= 5 : y <= 4; }

  function initialBoard() {
    var b = [];
    for (var y = 0; y < H; y++) { b.push(new Array(W).fill(null)); }
    var back = ['R', 'N', 'B', 'A', 'K', 'A', 'B', 'N', 'R'];
    for (var x = 0; x < W; x++) {
      b[0][x] = { side: 'b', type: back[x] };
      b[9][x] = { side: 'r', type: back[x] };
    }
    b[2][1] = { side: 'b', type: 'C' }; b[2][7] = { side: 'b', type: 'C' };
    b[7][1] = { side: 'r', type: 'C' }; b[7][7] = { side: 'r', type: 'C' };
    for (x = 0; x < W; x += 2) {
      b[3][x] = { side: 'b', type: 'P' };
      b[6][x] = { side: 'r', type: 'P' };
    }
    return b;
  }

  function cloneBoard(b) { return b.map(function (row) { return row.slice(); }); }

  function findKing(b, side) {
    for (var y = 0; y < H; y++) for (var x = 3; x <= 5; x++) {
      var p = b[y][x];
      if (p && p.side === side && p.type === 'K') return { x: x, y: y };
    }
    return null;
  }

  /* 不考慮自身是否被將軍的「擬合法」落點。 */
  function pseudoMoves(b, x, y) {
    var p = b[y][x];
    if (!p) return [];
    var side = p.side, out = [];
    function add(tx, ty) {
      if (!inBoard(tx, ty)) return;
      var t = b[ty][tx];
      if (!t || t.side !== side) out.push({ x: tx, y: ty });
    }
    var dirs4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var i, d, tx, ty;
    switch (p.type) {
      case 'K':
        for (i = 0; i < 4; i++) {
          tx = x + dirs4[i][0]; ty = y + dirs4[i][1];
          if (inPalace(side, tx, ty)) add(tx, ty);
        }
        // 飛將：若與對方將／帥同路且中間無子，可直接吃掉對方將／帥
        var oppK = findKing(b, other(side));
        if (oppK && oppK.x === x) {
          var clear = true;
          for (var cy = Math.min(y, oppK.y) + 1; cy < Math.max(y, oppK.y); cy++) {
            if (b[cy][x]) { clear = false; break; }
          }
          if (clear) out.push({ x: oppK.x, y: oppK.y });
        }
        break;
      case 'A':
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (d) {
          if (inPalace(side, x + d[0], y + d[1])) add(x + d[0], y + d[1]);
        });
        break;
      case 'B':
        [[2, 2], [2, -2], [-2, 2], [-2, -2]].forEach(function (d) {
          var tx = x + d[0], ty = y + d[1];
          if (!inBoard(tx, ty) || !ownHalf(side, ty)) return;
          if (b[y + d[1] / 2][x + d[0] / 2]) return; // 塞象眼
          add(tx, ty);
        });
        break;
      case 'N':
        [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]].forEach(function (d) {
          var tx = x + d[0], ty = y + d[1];
          if (!inBoard(tx, ty)) return;
          var lx = Math.abs(d[0]) === 2 ? x + d[0] / 2 : x;
          var ly = Math.abs(d[1]) === 2 ? y + d[1] / 2 : y;
          if (b[ly][lx]) return; // 蹩馬腿
          add(tx, ty);
        });
        break;
      case 'R':
        for (i = 0; i < 4; i++) {
          d = dirs4[i]; tx = x + d[0]; ty = y + d[1];
          while (inBoard(tx, ty)) {
            if (!b[ty][tx]) { out.push({ x: tx, y: ty }); }
            else { if (b[ty][tx].side !== side) out.push({ x: tx, y: ty }); break; }
            tx += d[0]; ty += d[1];
          }
        }
        break;
      case 'C':
        for (i = 0; i < 4; i++) {
          d = dirs4[i]; tx = x + d[0]; ty = y + d[1];
          var jumped = false;
          while (inBoard(tx, ty)) {
            var t = b[ty][tx];
            if (!jumped) {
              if (!t) out.push({ x: tx, y: ty });
              else jumped = true;
            } else if (t) {
              if (t.side !== side) out.push({ x: tx, y: ty });
              break;
            }
            tx += d[0]; ty += d[1];
          }
        }
        break;
      case 'P':
        var fwd = side === 'r' ? -1 : 1;
        add(x, y + fwd);
        if (!ownHalf(side, y)) { add(x + 1, y); add(x - 1, y); }
        break;
    }
    return out;
  }

  function kingsFacing(b) {
    var rk = findKing(b, 'r'), bk = findKing(b, 'b');
    if (!rk || !bk || rk.x !== bk.x) return false;
    for (var y = bk.y + 1; y < rk.y; y++) if (b[y][rk.x]) return false;
    return true;
  }

  function inCheck(b, side) {
    var k = findKing(b, side);
    if (!k) return true;
    if (kingsFacing(b)) return true;
    var opp = other(side);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var p = b[y][x];
      if (!p || p.side !== opp) continue;
      var ms = pseudoMoves(b, x, y);
      for (var i = 0; i < ms.length; i++) if (ms[i].x === k.x && ms[i].y === k.y) return true;
    }
    return false;
  }

  /* 正在將 side 的那些棋子。 */
  function checkers(b, side) {
    var k = findKing(b, side), out = [];
    if (!k) return out;
    var opp = other(side);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var p = b[y][x];
      if (!p || p.side !== opp) continue;
      if (pseudoMoves(b, x, y).some(function (t) { return t.x === k.x && t.y === k.y; })) out.push({ x: x, y: y, piece: p });
    }
    return out;
  }

  function applyToBoard(b, m) {
    var nb = cloneBoard(b);
    nb[m.ty][m.tx] = nb[m.fy][m.fx];
    nb[m.fy][m.fx] = null;
    return nb;
  }

  /* 某顆棋子的可走落點（依棋子走法規則，不限制守方送將／沒應將）。 */
  function legalMovesFrom(b, x, y) {
    return pseudoMoves(b, x, y);
  }

  /* 某顆棋子能避免自身被將軍（或直接吃掉對方將／帥）的安全走法，用於判定將死／困斃。 */
  function safeMovesFrom(b, x, y) {
    var p = b[y][x];
    if (!p) return [];
    var opp = other(p.side);
    return pseudoMoves(b, x, y).filter(function (t) {
      var nb = applyToBoard(b, { fx: x, fy: y, tx: t.x, ty: t.y });
      return !findKing(nb, opp) || !inCheck(nb, p.side);
    });
  }

  function checkMove(b, side, fx, fy, tx, ty) {
    var p = b[fy][fx];
    if (!p || p.side !== side) return { ok: false, reason: 'not-yours' };
    var pseudo = pseudoMoves(b, fx, fy).some(function (t) { return t.x === tx && t.y === ty; });
    if (!pseudo) return { ok: false, reason: 'rule' };
    return { ok: true };
  }

  /* 不合法走法的白話原因，給長輩看的。 */
  function explain(b, fx, fy, tx, ty) {
    var p = b[fy][fx];
    var dx = tx - fx, dy = ty - fy, adx = Math.abs(dx), ady = Math.abs(dy);
    var name = NAMES[p.side][p.type];
    var t = b[ty][tx];
    if (t && t.side === p.side) return '那裡是自己的棋子';
    function pathBlocked() {
      var sx = Math.sign(dx), sy = Math.sign(dy), n = 0;
      for (var x = fx + sx, y = fy + sy; x !== tx || y !== ty; x += sx, y += sy) if (b[y][x]) n++;
      return n;
    }
    switch (p.type) {
      case 'K':
        if (!inPalace(p.side, tx, ty)) return name + '只能在九宮裡走';
        return name + '一次只能直走一格';
      case 'A':
        if (!inPalace(p.side, tx, ty)) return name + '只能在九宮裡走';
        return name + '一次只能斜走一格';
      case 'B':
        if (adx === 2 && ady === 2) {
          if (!ownHalf(p.side, ty)) return name + '不能過河';
          return '象眼被塞住了，' + name + '走不過去';
        }
        return name + '要走「田」字斜對角';
      case 'N':
        if ((adx === 1 && ady === 2) || (adx === 2 && ady === 1)) return '馬腳被擋住了，' + name + '跳不過去';
        return name + '要走「日」字';
      case 'R':
        if (dx && dy) return name + '只能走直線';
        return '中間有棋子擋住';
      case 'C':
        if (dx && dy) return name + '只能走直線';
        var n = pathBlocked();
        if (t) return n === 1 ? '這步不行' : name + '吃子時，中間要剛好隔一顆棋子';
        return '中間有棋子擋住，' + name + '不吃子時不能跳';
      case 'P':
        var fwd = p.side === 'r' ? -1 : 1;
        if (dy === -fwd) return name + '不能後退';
        if (dy === 0 && ownHalf(p.side, fy)) return name + '過河以後才能橫著走';
        return name + '一次只能走一格';
    }
    return '這步不能走';
  }

  function hasAnySafe(b, side) {
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var p = b[y][x];
      if (p && p.side === side && safeMovesFrom(b, x, y).length) return true;
    }
    return false;
  }

  function hasAttackers(b, side) {
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var p = b[y][x];
      if (p && p.side === side && 'RNCP'.indexOf(p.type) >= 0) return true;
    }
    return false;
  }

  /* 中文記譜，例如「炮二平五」「馬８進７」「前俥進一」。 */
  function notation(b, m) {
    var p = b[m.fy][m.fx];
    var side = p.side, name = NAMES[side][p.type];
    var nums = side === 'r' ? RED_NUM : BLACK_NUM;
    var fileOf = function (x) { return side === 'r' ? 9 - x : x + 1; };
    var forward = side === 'r' ? m.ty < m.fy : m.ty > m.fy;

    // 同一路上有同種棋子時，用前／中／後區分
    var same = [];
    for (var y = 0; y < H; y++) {
      var q = b[y][m.fx];
      if (q && q.side === side && q.type === p.type) same.push(y);
    }
    var head;
    if (same.length > 1 && 'AB'.indexOf(p.type) < 0) {
      same.sort(function (a, c) { return side === 'r' ? a - c : c - a; }); // 由前到後
      var idx = same.indexOf(m.fy);
      var labels = same.length === 2 ? ['前', '後'] : same.length === 3 ? ['前', '中', '後'] : null;
      head = labels ? labels[idx] + name : nums[idx + 1] + name;
    } else {
      head = name + nums[fileOf(m.fx)];
    }

    var action, target;
    if (m.fy === m.ty) {
      action = '平'; target = nums[fileOf(m.tx)];
    } else {
      action = forward ? '進' : '退';
      if ('NBA'.indexOf(p.type) >= 0) target = nums[fileOf(m.tx)];
      else target = nums[Math.abs(m.ty - m.fy)];
    }
    return head + action + target;
  }

  /* 對局狀態：由走法歷史重建，方便悔棋與復盤。 */
  function Game(history) {
    this.board = initialBoard();
    this.turn = 'r';
    this.moves = []; // { fx, fy, tx, ty, piece, captured, text }
    var self = this;
    (history || []).forEach(function (m) { self.play(m.fx, m.fy, m.tx, m.ty); });
  }

  Game.prototype.play = function (fx, fy, tx, ty) {
    var res = checkMove(this.board, this.turn, fx, fy, tx, ty);
    if (!res.ok) return res;
    var piece = this.board[fy][fx], captured = this.board[ty][tx];
    var mv = { fx: fx, fy: fy, tx: tx, ty: ty, piece: piece, captured: captured };
    mv.text = notation(this.board, mv);
    this.board = applyToBoard(this.board, mv);
    this.moves.push(mv);
    this.turn = other(this.turn);
    return { ok: true, move: mv };
  };

  Game.prototype.undo = function () {
    if (!this.moves.length) return null;
    var mv = this.moves.pop();
    this.board[mv.fy][mv.fx] = mv.piece;
    this.board[mv.ty][mv.tx] = mv.captured;
    this.turn = other(this.turn);
    return mv;
  };

  Game.prototype.status = function () {
    if (!findKing(this.board, 'r')) return { over: true, winner: 'b', reason: 'capture' };
    if (!findKing(this.board, 'b')) return { over: true, winner: 'r', reason: 'capture' };
    var side = this.turn;
    if (!hasAnySafe(this.board, side)) {
      return { over: true, winner: other(side), reason: inCheck(this.board, side) ? 'mate' : 'stalemate' };
    }
    if (!inCheck(this.board, side) && !hasAttackers(this.board, 'r') && !hasAttackers(this.board, 'b')) {
      return { over: true, winner: null, reason: 'material' };
    }
    return { over: false, check: inCheck(this.board, side) };
  };

  Game.prototype.history = function () {
    return this.moves.map(function (m) { return { fx: m.fx, fy: m.fy, tx: m.tx, ty: m.ty }; });
  };

  /* 第 n 步之後的盤面（n = 0 為開局）。 */
  Game.prototype.boardAt = function (n) {
    var g = new Game(this.history().slice(0, n));
    return g.board;
  };

  var api = {
    W: W, H: H, NAMES: NAMES, SIDE_NAME: SIDE_NAME,
    Game: Game, initialBoard: initialBoard, legalMovesFrom: legalMovesFrom,
    checkMove: checkMove, inCheck: inCheck, notation: notation, other: other, explain: explain, checkers: checkers, applyMove: applyToBoard
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XQ = api;
})(this);
