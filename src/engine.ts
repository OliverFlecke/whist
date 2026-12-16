// Whist engine: pure state, no I/O. Seats run clockwise; partnerships are seats {0,2} and {1,3}.
import { resolveConfig } from './rules.js';
import { RANKS, SUITS } from './types.js';
import type { ActiveHand, Card, Config, Deck, Match, Play, Rank, Seat, Side, Suit, Trick } from './types.js';

const SEATS: readonly Seat[] = [0, 1, 2, 3];
const SIDES: readonly Side[] = [0, 1];
const SIDE_OF = [0, 1, 0, 1] as const satisfies readonly Side[];
const LEFT_OF = [1, 2, 3, 0] as const satisfies readonly Seat[];
const ROTATION: readonly Suit[] = ['hearts', 'clubs', 'diamonds', 'spades']; // whist-drive trump order
const TOP_HONOURS: readonly Rank[] = [14, 13, 12, 11];

export const sideOf = (seat: Seat): Side => SIDE_OF[seat];
export const leftOf = (seat: Seat): Seat => LEFT_OF[seat];

export function makeDeck(): Deck {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank })));
}

export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function newMatch(config: Config = resolveConfig(), dealer: Seat = 0): Match {
  return {
    config,
    dealer,
    handsPlayed: 0,
    points: [0, 0],
    gameTricks: [0, 0],
    gamesWon: [0, 0],
    stakes: [0, 0],
    winner: null,
    hand: null,
  };
}

// Deal 13 each, one card at a time from the dealer's left; the dealer gets the last card.
export function deal(match: Match, rng: () => number = Math.random): ActiveHand {
  if (match.winner !== null) throw new Error('match is over');
  if (match.hand) throw new Error('hand already in progress');
  const deck = shuffle(makeDeck(), rng);
  const hands: ActiveHand['hands'] = [[], [], [], []];
  let seat = leftOf(match.dealer);
  for (const card of deck) {
    hands[seat].push(card);
    seat = leftOf(seat);
  }
  const turned = deck[deck.length - 1];
  if (!turned) throw new Error('deck is empty');
  const trump = match.config.trump === 'turned' ? turned.suit : ROTATION[match.handsPlayed % 4]!;
  const honours: [number, number] = [0, 0];
  for (const seat of SEATS) {
    honours[sideOf(seat)] += hands[seat].filter((c) => c.suit === trump && TOP_HONOURS.includes(c.rank)).length;
  }
  match.hand = { hands, trump, honours, turn: leftOf(match.dealer), trick: [], tricks: [0, 0], done: false };
  return match.hand;
}

// Follow suit if able; otherwise any card (discard or ruff).
export function legalPlays(hand: ActiveHand, seat: Seat): readonly Card[] {
  const cards = hand.hands[seat];
  const led = hand.trick[0]?.card.suit;
  if (led === undefined) return cards;
  const follow = cards.filter((c) => c.suit === led);
  return follow.length ? follow : cards;
}

export function trickWinner(trick: Trick, trump: Suit): Play {
  const first = trick[0];
  if (!first) throw new Error('empty trick');
  const led = first.card.suit;
  const strength = ({ card }: Play) => (card.suit === trump ? 100 : card.suit === led ? 50 : 0) + card.rank;
  return trick.reduce((best, p) => (strength(p) > strength(best) ? p : best), first);
}

// Plays one card. Taking the 13th trick scores the hand and advances the match.
export function play(match: Match, seat: Seat, card: Card): Match {
  const hand = match.hand;
  if (!hand) throw new Error('no hand in progress');
  if (seat !== hand.turn) throw new Error(`not seat ${seat}'s turn`);
  const owned = hand.hands[seat].find((c) => c.suit === card.suit && c.rank === card.rank);
  if (!owned) throw new Error('card not in hand');
  if (!legalPlays(hand, seat).includes(owned)) throw new Error('must follow suit');
  hand.hands[seat].splice(hand.hands[seat].indexOf(owned), 1);
  hand.trick.push({ seat, card: owned });
  hand.turn = leftOf(seat);
  if (hand.trick.length === 4) {
    const winner = trickWinner(hand.trick, hand.trump);
    hand.tricks[sideOf(winner.seat)]++;
    hand.trick = [];
    hand.turn = winner.seat;
    if (hand.hands.every((h) => h.length === 0)) {
      hand.done = true;
      endHand(match, hand);
    }
  }
  return match;
}

// First six tricks score nothing; each trick beyond six is an odd trick.
function endHand(match: Match, hand: ActiveHand): void {
  const { config } = match;
  const honourValue = (n: number): number => {
    if (config.honours === 'modern') return n >= 4 ? 4 : n === 3 ? 2 : 0;
    if (config.honours === 'british') return n >= 4 ? 2 : n === 3 ? 1 : 0;
    return 0;
  };
  for (const s of SIDES) {
    const odd = Math.max(0, hand.tricks[s] - 6);
    match.gameTricks[s] += odd;
    match.points[s] += odd + honourValue(hand.honours[s]);
  }
  match.handsPlayed++;
  match.dealer = leftOf(match.dealer);
  match.hand = null;
  const reached = SIDES.filter((s) => match.points[s] >= config.target);
  if (reached.length) {
    endGame(match, reached.reduce((a, b) => (match.points[b] > match.points[a] ? b : a)));
  }
}

function endGame(match: Match, winner: Side): void {
  const { config } = match;
  const loser: Side = winner === 0 ? 1 : 0;
  match.gamesWon[winner]++;
  if (config.stakes) {
    const lt = match.gameTricks[loser];
    match.stakes[winner] += lt === 0 ? 3 : lt <= 2 ? 2 : 1; // triple / double / single game
  }
  match.points = [0, 0];
  match.gameTricks = [0, 0];
  if (match.gamesWon[winner] >= config.gamesToWin) {
    match.winner = winner;
    if (config.stakes) match.stakes[winner] += 2; // rubber bonus
  }
}
