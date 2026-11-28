// 執行：node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const XQ = require('../engine.js');

test('開局紅方有 44 種走法', () => {
  const g = new XQ.Game();
  let n = 0;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) {
    const p = g.board[y][x];
    if (p && p.side === 'r') n += XQ.legalMovesFrom(g.board, x, y).length;
  }
  assert.strictEqual(n, 44);
});

test('記譜：炮二平五、馬８進７、俥一平二', () => {
  const g = new XQ.Game();
  assert.strictEqual(g.play(7, 7, 4, 7).move.text, '炮二平五');
  assert.strictEqual(g.play(1, 0, 2, 2).move.text, '馬２進３');
  assert.strictEqual(g.play(7, 9, 6, 7).move.text, '傌二進三');
  assert.strictEqual(g.play(7, 0, 6, 2).move.text, '馬８進７');
  assert.strictEqual(g.play(8, 9, 7, 9).move.text, '俥一平二');
  assert.strictEqual(g.play(8, 0, 8, 1).move.text, '車９進１');
});

test('蹩馬腿與塞象眼', () => {
  const g = new XQ.Game();
  // 紅傌 (1,9) 的腿 (1,8) 空著，可跳 (0,7)(2,7)
  assert.deepStrictEqual(XQ.legalMovesFrom(g.board, 1, 9).map(m => m.x + ',' + m.y).sort(), ['0,7', '2,7']);
  g.board[8][1] = { side: 'r', type: 'P' };
  assert.strictEqual(XQ.legalMovesFrom(g.board, 1, 9).length, 0);
});

test('允許守方送將／王見王，對手可直接吃掉將帥獲勝', () => {
  const g = new XQ.Game();
  const b = g.board;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) b[y][x] = null;
  b[0][4] = { side: 'b', type: 'K' };
  b[9][3] = { side: 'r', type: 'K' };
  // 紅方主動走成王見王，不攔阻
  assert.strictEqual(g.play(3, 9, 4, 9).ok, true);
  assert.strictEqual(g.status().over, false);
  // 黑方「將」可直接飛將吃掉紅「帥」獲勝
  assert.strictEqual(g.play(4, 0, 4, 9).ok, true);
  const s = g.status();
  assert.strictEqual(s.over, true);
  assert.strictEqual(s.winner, 'b');
  assert.strictEqual(s.reason, 'capture');
});

test('被將軍時若守方未解圍，對手下一步可直接吃將獲勝', () => {
  const g = new XQ.Game();
  const b = g.board;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) b[y][x] = null;
  b[0][4] = { side: 'b', type: 'K' };
  b[9][4] = { side: 'r', type: 'K' };
  b[5][4] = { side: 'b', type: 'R' };
  b[6][0] = { side: 'r', type: 'P' };
  g.turn = 'r';
  assert.strictEqual(g.status().check, true);
  // 紅方沒注意到被將軍，推了一步兵（不攔阻）
  assert.strictEqual(g.play(0, 6, 0, 5).ok, true);
  // 黑車直接吃掉紅帥
  assert.strictEqual(g.play(4, 5, 4, 9).ok, true);
  const s = g.status();
  assert.strictEqual(s.over, true);
  assert.strictEqual(s.winner, 'b');
  assert.strictEqual(s.reason, 'capture');
});

test('悔棋還原盤面與被吃的子', () => {
  const g = new XQ.Game();
  g.play(7, 7, 7, 0); // 炮打馬
  assert.strictEqual(g.board[0][7].type, 'C');
  g.undo();
  assert.strictEqual(g.board[0][7].type, 'N');
  assert.strictEqual(g.board[7][7].type, 'C');
  assert.strictEqual(g.turn, 'r');
});

test('將死判負', () => {
  const g = new XQ.Game();
  const b = g.board;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) b[y][x] = null;
  b[0][4] = { side: 'b', type: 'K' };
  b[9][3] = { side: 'r', type: 'K' };
  b[1][0] = { side: 'r', type: 'R' };
  b[0][8] = { side: 'r', type: 'R' };
  g.turn = 'b';
  const s = g.status();
  assert.strictEqual(s.over, true);
  assert.strictEqual(s.winner, 'r');
  assert.strictEqual(s.reason, 'mate');
});

test('由歷史重建與 boardAt', () => {
  const g = new XQ.Game();
  g.play(7, 7, 4, 7); g.play(1, 0, 2, 2);
  const h = new XQ.Game(g.history());
  assert.strictEqual(h.moves.length, 2);
  assert.strictEqual(g.boardAt(0)[7][7].type, 'C');
  assert.strictEqual(g.boardAt(1)[7][4].type, 'C');
});

test('不合法走法的白話原因', () => {
  const g = new XQ.Game();
  g.board[8][1] = { side: 'r', type: 'P' };
  assert.strictEqual(XQ.explain(g.board, 1, 9, 2, 7), '馬腳被擋住了，傌跳不過去');
  assert.strictEqual(XQ.explain(g.board, 4, 6, 4, 7), '兵不能後退');
  assert.strictEqual(XQ.explain(g.board, 4, 6, 5, 6), '兵過河以後才能橫著走');
  assert.strictEqual(XQ.explain(g.board, 4, 9, 4, 5), '帥只能在九宮裡走');
  assert.strictEqual(XQ.explain(g.board, 1, 7, 1, 2), '炮吃子時，中間要剛好隔一顆棋子');
  assert.strictEqual(XQ.explain(g.board, 0, 9, 1, 8), '那裡是自己的棋子');
});
