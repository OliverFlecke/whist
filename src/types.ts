// Card and table types. Everything else in the engine is built from these.

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export type Suit = (typeof SUITS)[number];

// Numeric rank: 2–10 pip cards, 11 Jack, 12 Queen, 13 King, 14 Ace.
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export type Card = { readonly suit: Suit; readonly rank: Rank };
export type Deck = readonly Card[];

// Seats run clockwise: 0 → 1 → 2 → 3. Partners sit opposite (0 & 2, 1 & 3).
export type Seat = 0 | 1 | 2 | 3;
// Partnership: 0 = seats 0 & 2, 1 = seats 1 & 3.
export type Side = 0 | 1;

export type HonoursMode = 'none' | 'modern' | 'british';
export type TrumpMode = 'turned' | 'rotate';
export type PresetName = 'long' | 'american-short' | 'british-short' | 'modern-short';

export type Config = {
  readonly target: number; // odd tricks (plus honour points/bonus) needed per game
  readonly honours: HonoursMode;
  readonly trump: TrumpMode;
  readonly gamesToWin: number; // games needed to win the rubber
  readonly stakes: boolean;
};

export type Play = { readonly seat: Seat; readonly card: Card };
export type Trick = Play[];

export type ActiveHand = {
  hands: [Card[], Card[], Card[], Card[]]; // indexed by Seat
  trump: Suit;
  honours: [number, number]; // indexed by Side
  turn: Seat;
  trick: Trick;
  tricks: [number, number]; // indexed by Side
  done: boolean;
};

export type Match = {
  config: Config;
  dealer: Seat;
  handsPlayed: number;
  points: [number, number]; // current game, by Side
  gameTricks: [number, number]; // current game, odd tricks by Side
  gamesWon: [number, number];
  stakes: [number, number];
  winner: Side | null;
  hand: ActiveHand | null;
};
