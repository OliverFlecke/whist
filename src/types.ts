// Card, table and event types. Everything else in the engine is built from these.
// All state is readonly: the engine never mutates, it returns new values.

export const SUITS = ["spades", "hearts", "diamonds", "clubs"] as const;
export type Suit = (typeof SUITS)[number];

// Numeric rank: 2–10 pip cards, 11 Jack, 12 Queen, 13 King, 14 Ace.
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
export type Rank = (typeof RANKS)[number];

export type Card = { readonly suit: Suit; readonly rank: Rank };
export type Deck = readonly Card[];

// Seats run clockwise: 0 → 1 → 2 → 3. Partners sit opposite (0 & 2, 1 & 3).
export type Seat = 0 | 1 | 2 | 3;
// Partnership: 0 = seats 0 & 2, 1 = seats 1 & 3.
export type Side = 0 | 1;

export type HonoursMode = "none" | "modern" | "british";
export type TrumpMode = "turned" | "rotate";
export type PresetName =
	"long" | "american-short" | "british-short" | "modern-short";

export type Config = {
	readonly target: number; // odd tricks (plus honour points) needed per game
	readonly honours: HonoursMode;
	readonly trump: TrumpMode;
	readonly gamesToWin: number; // games needed to win the rubber
	readonly stakes: boolean;
};

export type Play = { readonly seat: Seat; readonly card: Card };
export type Trick = readonly Play[];
export type Hands = Readonly<Record<Seat, readonly Card[]>>;

export type ActiveHand = {
	readonly hands: Hands; // indexed by Seat, cards still held
	readonly trump: Suit;
	readonly honours: readonly [number, number]; // indexed by Side
	readonly turn: Seat;
	readonly trick: Trick; // plays in the current trick
	readonly tricks: readonly [number, number]; // indexed by Side
	readonly history: readonly Trick[]; // completed tricks this hand, with the seat that played each card
};

export type Match = {
	readonly config: Config;
	readonly dealer: Seat; // dealer of the current (or next) hand
	readonly handsPlayed: number;
	readonly points: readonly [number, number]; // current game, by Side
	readonly gameTricks: readonly [number, number]; // current game, odd tricks by Side
	readonly gamesWon: readonly [number, number];
	readonly stakes: readonly [number, number];
	readonly winner: Side | null;
	readonly lastTrick: Trick | null; // the most recently completed trick, kept across hands
	readonly hand: ActiveHand | null; // null between hands
};

// Facts that happened. The state is always derivable from these.
export type Event =
	| {
			readonly type: "matchStarted";
			readonly config: Config;
			readonly dealer: Seat;
	  }
	| { readonly type: "handDealt"; readonly hands: Hands; readonly trump: Suit }
	| { readonly type: "cardPlayed"; readonly seat: Seat; readonly card: Card }
	| { readonly type: "handScored" };

// Requests from the outside. decide() checks them against the state and emits events.
export type Command =
	| {
			readonly type: "startMatch";
			readonly config: Config;
			readonly dealer?: Seat;
	  }
	| { readonly type: "dealHand" }
	| { readonly type: "playCard"; readonly seat: Seat; readonly card: Card };

// What one seat is allowed to see. Opponents' cards are never included.
export type View = {
	readonly seat: Seat;
	readonly dealer: Seat;
	readonly trump: Suit | null;
	readonly turn: Seat | null;
	readonly handsPlayed: number;
	readonly config: Config;
	readonly you: {
		readonly cards: readonly Card[];
		readonly legal: readonly Card[];
	};
	readonly opponents: readonly {
		readonly seat: Seat;
		readonly count: number;
	}[];
	readonly trick: Trick;
	readonly history: readonly Trick[]; // completed tricks this hand, with the seat that played each card
	readonly lastTrick: Trick | null;
	readonly tricks: readonly [number, number];
	readonly points: readonly [number, number];
	readonly gameTricks: readonly [number, number];
	readonly gamesWon: readonly [number, number];
	readonly stakes: readonly [number, number];
	readonly winner: Side | null;
	readonly handOver: boolean;
};
