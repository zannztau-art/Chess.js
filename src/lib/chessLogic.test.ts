import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  detectOpening,
  evaluateBoard,
  explainInvalidCode,
  formatEvalLabel,
  getBestAiMove,
  isHumanTurnForMode,
  pairHistoryMoves,
  resolveSmartMove,
} from './chessLogic';
import { parseBotJson } from './chatbotApi';

test('opening detection recognizes Caro-Kann Defense main line', () => {
  assert.equal(detectOpening(['e4', 'c6']), 'Caro-Kann Defense');
  assert.equal(detectOpening(['e4', 'c6', 'd4', 'd5']), 'Caro-Kann Defense (Main Line)');
  assert.equal(detectOpening(['a3']), '');
});

test('c6 is rejected for White first move with Caro-Kann explanation', () => {
  const game = new Chess();
  assert.equal(resolveSmartMove(game, 'c6'), null);
  const msg = explainInvalidCode(game, 'c6');
  assert.match(msg, /Caro-Kann/);
});

test('resolveSmartMove handles SAN, UCI, and numeric castling', () => {
  const game = new Chess();
  const m1 = resolveSmartMove(game, 'e2-e4');
  assert.ok(m1);
  assert.equal(m1.san, 'e4');
  const m2 = resolveSmartMove(game, 'c6');
  assert.ok(m2);
  assert.equal(m2.san, 'c6');

  const castleGame = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const castle = resolveSmartMove(castleGame, '0-0');
  assert.ok(castle);
  assert.equal(castle.san, 'O-O');
});

test('evaluation and local AI return valid numeric score and legal move', () => {
  const game = new Chess();
  assert.equal(evaluateBoard(game), 0);
  assert.equal(formatEvalLabel(0), '+0.0');
  assert.equal(formatEvalLabel(99999), '+M');
  assert.equal(formatEvalLabel(-99999), '-M');

  const ai = getBestAiMove(game.fen(), 1);
  assert.ok(ai);
  assert.ok(ai.move.san.length > 0);
});

test('pairHistoryMoves groups moves into numbered rows', () => {
  const rows = pairHistoryMoves(['e4', 'c6', 'd4']);
  assert.deepEqual(rows, [
    { num: 1, white: 'e4', black: 'c6' },
    { num: 2, white: 'd4', black: '' },
  ]);
});

test('parseBotJson handles fenced JSON and plain text fallback', () => {
  const fenced = '```json\n{"action":"reset","moves":["1. e4","c6"],"reply":"Demo dimulai."}\n```';
  const parsed = parseBotJson(fenced);
  assert.equal(parsed.action, 'reset');
  assert.deepEqual(parsed.moves, ['e4', 'c6']);
  assert.equal(parsed.reply, 'Demo dimulai.');

  const plain = parseBotJson('Halo, silakan jalankan e4.');
  assert.equal(plain.action, 'none');
  assert.deepEqual(plain.moves, []);
  assert.equal(plain.reply, 'Halo, silakan jalankan e4.');
});

test('isHumanTurnForMode disables human input for both sides in ai-vs-ai mode', () => {
  assert.equal(isHumanTurnForMode('ai-vs-ai', 'w'), false);
  assert.equal(isHumanTurnForMode('ai-vs-ai', 'b'), false);
  assert.equal(isHumanTurnForMode('sandbox', 'w'), true);
  assert.equal(isHumanTurnForMode('ai-black', 'w'), true);
  assert.equal(isHumanTurnForMode('ai-black', 'b'), false);
});
