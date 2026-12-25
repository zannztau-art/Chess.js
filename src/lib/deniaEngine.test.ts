import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  DENIA_DIALOGS,
  detectPlayerBlunder,
  getBestDeniaMove,
  getDeniaDialog,
  type DeniaDialogEvent,
} from './deniaEngine';
import type { LanguageCode } from './i18n';

test('getBestDeniaMove returns a legal move from starting position', () => {
  const startFen = new Chess().fen();
  const res = getBestDeniaMove(startFen, { depth: 3, maxMs: 1200, maxNodes: 30000 });
  assert.ok(res);
  const g = new Chess(startFen);
  const played = g.move(res.move);
  assert.ok(played);
  assert.ok(res.nodes > 0);
});

test('getBestDeniaMove finds mate in 1 immediately', () => {
  // White queen on h5 and bishop on c4 can mate on f7
  const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
  const res = getBestDeniaMove(fen, { depth: 4, maxMs: 1000, maxNodes: 30000 });
  assert.ok(res);
  assert.equal(res.move.san, 'Qxf7#');
});

test('detectPlayerBlunder detects steep drop for white and black', () => {
  assert.equal(detectPlayerBlunder(50, -300, 'w'), true);
  assert.equal(detectPlayerBlunder(50, 0, 'w'), false);
  assert.equal(detectPlayerBlunder(-50, 350, 'b'), true);
  assert.equal(detectPlayerBlunder(-50, 20, 'b'), false);
});

test('Denia dialogs exist for all 6 languages and events', () => {
  const events: DeniaDialogEvent[] = [
    'start',
    'thinking',
    'blunder',
    'checkmate_denia',
    'checkmate_player',
    'draw',
  ];
  const langs: LanguageCode[] = ['id', 'en', 'es', 'ru', 'ja', 'zh'];
  for (const ev of events) {
    assert.ok(DENIA_DIALOGS[ev]);
    for (const lang of langs) {
      const text = getDeniaDialog(ev, lang);
      assert.ok(text.trim().length > 0, `Empty Denia dialog for ${ev}.${lang}`);
    }
  }
});
