import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  detectViralTrapToRefute,
  formatOpeningContextForAi,
  matchOpeningFromHistory,
  OPENING_BOOK,
  pickRandomDeniaOpening,
} from './openingBook';
import { classifyFromCpLoss } from './moveClassifier';
import { pickRandomPlaystyle, shouldSwitchPlaystyle } from './deniaEngine';

describe('openingBook', () => {
  it('contains 200+ unique valid chess openings', () => {
    assert.ok(OPENING_BOOK.length >= 200, `Expected >= 200 openings, got ${OPENING_BOOK.length}`);
    const ids = new Set<string>();
    for (const entry of OPENING_BOOK) {
      assert.ok(!ids.has(entry.id), `Duplicate opening ID: ${entry.id}`);
      ids.add(entry.id);
      const g = new Chess();
      for (const san of entry.moves) {
        const mv = g.move(san);
        assert.ok(mv, `Illegal SAN "${san}" in opening ${entry.id}`);
      }
    }
  });

  it('matches known openings and viral traps and builds AI context', () => {
    const sicilian = matchOpeningFromHistory(['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4']);
    assert.ok(sicilian !== null);
    assert.ok(sicilian.name.length > 0);

    const ctx = formatOpeningContextForAi(['e4', 'e5', 'Qh5']);
    assert.ok(ctx && ctx.length > 10);

    const trap = detectViralTrapToRefute(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4']);
    assert.ok(trap !== null || detectViralTrapToRefute(['e4', 'e5', 'Qh5']) !== null);

    const deniaOp = pickRandomDeniaOpening('b');
    assert.ok(deniaOp.moves.length >= 1);
  });
});

describe('moveClassifier', () => {
  it('classifies all 9 quality tiers accurately', () => {
    assert.equal(classifyFromCpLoss({ cpLoss: 0, isBook: true }).quality, 'book');
    assert.equal(classifyFromCpLoss({ cpLoss: 10, isSacrifice: true }).quality, 'brilliant');
    assert.equal(classifyFromCpLoss({ cpLoss: 12, secondBestGapCp: 200 }).quality, 'great');
    assert.equal(classifyFromCpLoss({ cpLoss: 5 }).quality, 'best');
    assert.equal(classifyFromCpLoss({ cpLoss: 20 }).quality, 'excellent');
    assert.equal(classifyFromCpLoss({ cpLoss: 45 }).quality, 'good');
    assert.equal(classifyFromCpLoss({ cpLoss: 90 }).quality, 'inaccuracy');
    assert.equal(classifyFromCpLoss({ cpLoss: 180 }).quality, 'mistake');
    assert.equal(classifyFromCpLoss({ cpLoss: 310 }).quality, 'blunder');
    assert.equal(classifyFromCpLoss({ cpLoss: 0, allowsForcedMate: true }).quality, 'blunder');
  });
});

describe('deniaEngine playstyles', () => {
  it('switches playstyle dynamically under swings or intervals', () => {
    const p = pickRandomPlaystyle();
    assert.ok(['BERSERKER', 'FORTRESS', 'ASSASSIN', 'ABYSS'].includes(p));
    assert.equal(shouldSwitchPlaystyle(6, 0, -250, 'w'), 'ASSASSIN');
    assert.equal(shouldSwitchPlaystyle(6, 0, 300, 'w'), 'ABYSS');
    assert.ok(shouldSwitchPlaystyle(12, 0, 0, 'w') !== null);
    assert.equal(shouldSwitchPlaystyle(2, 0, 0, 'w'), null);
  });
});
