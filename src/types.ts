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
	"long" | "american-short" | "british-short" | "modern-short" | "family";

export type Config = {
	readonly target: number | null; // odd tricks (plus honour points) needed per game; null means no target, ended by hand
	readonly bidding: boolean; // family rules: players bid for tricks, the winner picks trump, and points come from the bid
	readonly honours: HonoursMode;
	readonly trump: TrumpMode;
	readonly gamesToWin: number; // games needed to win the rubber
	readonly stakes: boolean;
};

export type Play = { readonly seat: Seat; readonly card: Card };
export type Trick = readonly Play[];
export type Hands = Readonly<Record<Seat, readonly Card[]>>;

// A bid: the seat that made it and how many tricks it expects its side to take.
export type Bid = { readonly seat: Seat; readonly tricks: number };
// bidding: players bid or pass. trump: the bid winner picks the suit. play: the tricks.
export type Phase = "bidding" | "trump" | "play";

export type ActiveHand = {
	readonly hands: Hands; // indexed by Seat, cards still held
	readonly trump: Suit | null; // null until the bid winner picks it
	readonly phase: Phase;
	readonly bid: Bid | null; // the highest bid so far; the contract once bidding is over
	readonly passed: readonly Seat[]; // seats that have passed in bidding; they cannot re-enter
	readonly honours: readonly [number, number]; // indexed by Side
	readonly turn: Seat; // whose action it is: bidder, trump chooser or card player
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
	| {
			readonly type: "handDealt";
			readonly hands: Hands;
			readonly trump: Suit | null;
	  }
	| { readonly type: "bid"; readonly seat: Seat; readonly tricks: number }
	| { readonly type: "passed"; readonly seat: Seat }
	| { readonly type: "trumpChosen"; readonly seat: Seat; readonly suit: Suit }
	| { readonly type: "cardPlayed"; readonly seat: Seat; readonly card: Card }
	| { readonly type: "handScored" }
	| { readonly type: "gameEnded"; readonly winner: Side };

// Requests from the outside. decide() checks them against the state and emits events.
export type Command =
	| {
			readonly type: "startMatch";
			readonly config: Config;
			readonly dealer?: Seat;
	  }
	| { readonly type: "dealHand" }
	| { readonly type: "bid"; readonly seat: Seat; readonly tricks: number }
	| { readonly type: "pass"; readonly seat: Seat }
	| { readonly type: "chooseTrump"; readonly seat: Seat; readonly suit: Suit }
	| { readonly type: "playCard"; readonly seat: Seat; readonly card: Card }
	| { readonly type: "endGame" };

// What one seat is allowed to see. Opponents' cards are never included.
export type View = {
	readonly seat: Seat;
	readonly dealer: Seat;
	readonly trump: Suit | null;
	readonly phase: Phase | null; // null between hands
	readonly bid: Bid | null;
	readonly passed: readonly Seat[];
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
