import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, resolveConfig } from '../src/rules.js';
import { deal, legalPlays, makeDeck, newMatch, play, shuffle, trickWinner } from '../src/engine.js';
import type { Card, Match, PresetName, Trick } from '../src/types.js';

// Always play the first legal card, with a fixed rng for shuffles.
function playOut(match: Match, rng: () => number = () => 0.5): Match {
  let guard = 0;
  while (match.winner === null && guard++ < 10000) {
    deal(match, rng);
    while (match.hand && !match.hand.done) {
      const seat = match.hand.turn;
      const card = legalPlays(match.hand, seat)[0];
      if (!card) throw new Error('no legal play');
      play(match, seat, card);
    }
  }
  return match;
}

const c = (suit: Card['suit'], rank: Card['rank']): Card => ({ suit, rank });

test('deck has 52 unique cards and deal gives 13 each', () => {
  const deck = makeDeck();
  assert.equal(deck.length, 52);
  assert.equal(new Set(deck.map((card) => card.suit + card.rank)).size, 52);
  const hand = deal(newMatch(), () => 0.3);
  assert.deepEqual(hand.hands.map((h) => h.length), [13, 13, 13, 13]);
  assert.equal(shuffle([1, 2, 3, 4], () => 0.9).length, 4);
});

test('turned trump is the suit of the last card dealt (to the dealer)', () => {
  const m = newMatch(resolveConfig('long'), 2);
  const hand = deal(m, () => 0.1);
  assert.equal(hand.trump, hand.hands[2].at(-1)?.suit);
});

test('rotate trump follows hearts, clubs, diamonds, spades', () => {
  const m = newMatch(resolveConfig('long', { trump: 'rotate' }));
  const suits = [];
  for (let i = 0; i < 4; i++) {
    suits.push(deal(m, () => 0.4).trump);
    m.hand = null;
    m.handsPlayed++;
  }
  assert.deepEqual(suits, ['hearts', 'clubs', 'diamonds', 'spades']);
});

test('trick winner: trump beats led suit, led suit beats off-suit', () => {
  const t: Trick = [
    { seat: 0, card: c('hearts', 5) },
    { seat: 1, card: c('hearts', 9) },
    { seat: 2, card: c('spades', 14) },
    { seat: 3, card: c('diamonds', 14) },
  ];
  assert.equal(trickWinner(t, 'clubs').seat, 1);
  assert.equal(trickWinner(t, 'spades').seat, 2);
});

test('must follow suit when able', () => {
  const m = newMatch();
  const hand = deal(m, () => 0.2);
  const led = hand.hands[hand.turn][0];
  if (!led) throw new Error('empty hand');
  play(m, hand.turn, led);
  const next = hand.turn;
  const legal = legalPlays(hand, next);
  if (hand.hands[next].some((card) => card.suit === led.suit)) {
    assert.ok(legal.every((card) => card.suit === led.suit));
  } else {
    assert.equal(legal.length, hand.hands[next].length);
  }
});

test('every preset plays a full match to a winner', () => {
  for (const name of Object.keys(PRESETS) as PresetName[]) {
    const config = resolveConfig(name);
    const m = playOut(newMatch(config));
    assert.notEqual(m.winner, null, name);
    assert.ok((m.winner !== null && m.gamesWon[m.winner] >= config.gamesToWin), name);
  }
});

test('stakes: game and rubber bonuses are awarded', () => {
  const m = playOut(newMatch(resolveConfig('british-short', { stakes: true })));
  const total = m.stakes[0] + m.stakes[1];
  assert.ok(total >= 2 + 1, `stakes total ${total}`); // at least one game and the rubber bonus
});

test('invalid config is rejected', () => {
  assert.throws(() => resolveConfig('modern-short', { honours: 'bogus' as 'none' }));
  assert.throws(() => resolveConfig('modern-short', { target: 0 }));
  assert.throws(() => resolveConfig('nope' as PresetName));
});
