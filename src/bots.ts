// Computer players behind one interface. A bot chooses from its own View only: its cards, its legal plays and the public table.
import {
	evolve,
	MAX_BID,
	MIN_BID,
	makeDeck,
	sideOf,
	trickWinner,
	view as viewOf,
} from "./engine.js";
import {
	type Card,
	type Command,
	type Hands,
	type Match,
	RANKS,
	type Seat,
	type Side,
	SUITS,
	type Suit,
	type View,
} from "./types.js";

export type BotLevel =
	"random" | "heuristic" | "tracker" | "search" | "aggressive" | "cautious";

export type Bot = {
	readonly level: BotLevel;
	readonly label: string;
	readonly choose: (view: View, rng: () => number) => Card; // the card to play
	readonly bid: (view: View, rng: () => number) => number | null; // family rules: tricks to bid, or null to pass
	readonly suit: (view: View, rng: () => number) => Suit; // family rules: trump, if this seat wins the bid
};

// Family rules bidding: a rough count of this hand's tricks, plus 2 for the partner.
const estimateTricks = (cards: readonly Card[]): number => {
	const count = (test: (c: Card) => boolean) => cards.filter(test).length;
	const longest = Math.max(
		...SUITS.map((s) => cards.filter((c) => c.suit === s).length),
	);
	return (
		count((c) => c.rank === 14) +
		count((c) => c.rank === 13) +
		Math.max(0, longest - 4) +
		2
	);
};

// Bid the estimate when it beats the current bid. Otherwise pass.
const heuristicBid = (view: View): number | null => {
	const high = view.bid?.tricks ?? MIN_BID - 1;
	const want = Math.min(MAX_BID, estimateTricks(view.you.cards));
	return want >= MIN_BID && want > high ? want : null;
};

// Trump is the suit this seat holds the most of.
const heuristicSuit = (view: View): Suit =>
	SUITS.reduce((best, s) =>
		view.you.cards.filter((c) => c.suit === s).length >
		view.you.cards.filter((c) => c.suit === best).length
			? s
			: best,
	);

// The command a bot makes on its turn, whatever the phase of the hand.
export function botCommand(
	match: Match,
	seat: Seat,
	bot: Bot,
	rng: () => number,
): Command {
	const hand = match.hand;
	if (!hand) throw new Error("no hand in progress");
	const v = viewOf(match, seat);
	if (hand.phase === "bidding") {
		const tricks = bot.bid(v, rng);
		return tricks === null
			? { type: "pass", seat }
			: { type: "bid", seat, tricks };
	}
	if (hand.phase === "trump")
		return { type: "chooseTrump", seat, suit: bot.suit(v, rng) };
	return { type: "playCard", seat, card: bot.choose(v, rng) };
}

const lowest = (cards: readonly Card[]): Card =>
	cards.reduce((a, b) => (b.rank < a.rank ? b : a));

const pick = (cards: readonly Card[], rng: () => number): Card => {
	const card = cards[Math.floor(rng() * cards.length)];
	if (!card) throw new Error("no legal play");
	return card;
};

// Partners sit opposite each other.
const partnerOf = (seat: Seat): Seat => ((seat + 2) % 4) as Seat;

// Leading with no knowledge of the table: an ace of a plain suit is a sure winner; otherwise the lowest plain card.
function leadBlind(legal: readonly Card[], trump: Suit): Card {
	const plain = legal.filter((c) => c.suit !== trump);
	const ace = plain.find((c) => c.rank === 14);
	return ace ?? lowest(plain.length > 0 ? plain : legal);
}

// Following: when the partner is winning, don't spend a card. Otherwise take the cheapest card that wins, or the cheapest card if none does.
function follow(view: View, legal: readonly Card[], trump: Suit): Card {
	if (trickWinner(view.trick, trump).seat === partnerOf(view.seat))
		return lowest(legal);
	const winners = legal.filter(
		(card) =>
			trickWinner([...view.trick, { seat: view.seat, card }], trump).seat ===
			view.seat,
	);
	return lowest(winners.length > 0 ? winners : legal);
}

const playedCards = (view: View): Card[] => [
	...view.history.flatMap((t) => t.map((p) => p.card)),
	...view.trick.map((p) => p.card),
];

// A seat is void in a suit once it has played another suit to a trick led in that suit.
export function knownVoids(view: View): { seat: Seat; suit: Suit }[] {
	const voids: { seat: Seat; suit: Suit }[] = [];
	for (const trick of [...view.history, view.trick]) {
		const led = trick[0]?.card.suit;
		if (led === undefined) continue;
		for (const play of trick.slice(1))
			if (play.card.suit !== led) voids.push({ seat: play.seat, suit: led });
	}
	return voids;
}

// A card is a master when every higher card of its suit has been played or is held by this seat, so nothing can beat it.
function isMaster(card: Card, view: View): boolean {
	const known = [...playedCards(view), ...view.you.cards];
	return RANKS.every(
		(rank) =>
			rank <= card.rank ||
			known.some((c) => c.suit === card.suit && c.rank === rank),
	);
}

const random: Bot = {
	level: "random",
	label: "Random",
	choose: (view, rng) => pick(view.you.legal, rng),
	bid(view, rng) {
		const low = (view.bid?.tricks ?? MIN_BID - 1) + 1;
		if (low > MAX_BID || rng() < 0.5) return null;
		return low + Math.floor(rng() * (MAX_BID - low + 1));
	},
	suit: (_view, rng) => {
		const suit = SUITS[Math.floor(rng() * SUITS.length)];
		if (!suit) throw new Error("no suit");
		return suit;
	},
};

const heuristic: Bot = {
	level: "heuristic",
	label: "Heuristic",
	bid: heuristicBid,
	suit: heuristicSuit,
	choose(view, rng) {
		const { legal } = view.you;
		const trump = view.trump;
		if (trump === null) return pick(legal, rng);
		return view.trick.length === 0
			? leadBlind(legal, trump)
			: follow(view, legal, trump);
	},
};

// How a tracker-style bot leads. Following is the same for every style.
type LeadStyle = { trumpsFirst: boolean; masters: boolean };

// Tracks the cards played this hand. Leads a master card, a card nothing outstanding can beat, before falling back to the heuristic.
function tracker(level: BotLevel, label: string, style: LeadStyle): Bot {
	return {
		level,
		label,
		bid: heuristicBid,
		suit: heuristicSuit,
		choose(view, rng) {
			const { legal } = view.you;
			const trump = view.trump;
			if (trump === null) return pick(legal, rng);
			if (view.trick.length > 0) return follow(view, legal, trump);
			if (!style.masters) return lowest(legal);
			const masters = legal.filter((c) => isMaster(c, view));
			const plainMaster = masters.find((c) => c.suit !== trump);
			const trumpMaster = masters.find((c) => c.suit === trump);
			const first = style.trumpsFirst ? trumpMaster : plainMaster;
			const second = style.trumpsFirst ? plainMaster : trumpMaster;
			return first ?? second ?? leadBlind(legal, trump);
		},
	};
}

const trackerBot = tracker("tracker", "Tracker", {
	trumpsFirst: false,
	masters: true,
});
// Draws trumps early with a master trump, so the opponents can't ruff.
const aggressive = tracker("aggressive", "Aggressive", {
	trumpsFirst: true,
	masters: true,
});
// Never spends a high card on the lead; leads its lowest card.
const cautious = tracker("cautious", "Cautious", {
	trumpsFirst: false,
	masters: false,
});

// Samples the hidden hands that fit what this seat has seen, plays each legal card out against them, and keeps the card with the best average tricks margin.
// shortcut: no void inference, so sampled hands can break the follow-suit rule the opponents actually followed; add void tracking to upgrade.
const SAMPLES = 20;

const sameCard = (a: Card, b: Card) => a.suit === b.suit && a.rank === b.rank;

// Deals the unseen cards to the other seats in the counts this seat can see, never giving a seat a suit it is known to be void in.
// Cards that fit the fewest seats are placed first, so the flexible cards fill what is left.
const DEAL_ATTEMPTS = 100;
export function sampleHands(view: View, rng: () => number): Hands {
	const known = [...playedCards(view), ...view.you.cards];
	const unseen = makeDeck().filter((c) => !known.some((k) => sameCard(k, c)));
	const voids = knownVoids(view);
	const fits = (card: Card, seat: Seat) =>
		!voids.some((v) => v.seat === seat && v.suit === card.suit);
	for (let attempt = 0; attempt < DEAL_ATTEMPTS; attempt++) {
		const hands = dealOnce(view, shuffled(unseen, rng), fits, rng);
		if (hands) return hands;
	}
	// shortcut: if no deal fits the voids in DEAL_ATTEMPTS tries, falls back to a plain deal. Not expected in practice; a longer search upgrades it.
	return (
		dealOnce(view, shuffled(unseen, rng), () => true, rng) ?? emptyHands(view)
	);
}

const shuffled = <T>(items: readonly T[], rng: () => number): T[] => {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[out[i], out[j]] = [out[j] as T, out[i] as T];
	}
	return out;
};

function emptyHands(view: View): Record<Seat, Card[]> {
	return { 0: [], 1: [], 2: [], 3: [], [view.seat]: [...view.you.cards] };
}

// One constrained deal, or null when a card has no seat left that can take it.
function dealOnce(
	view: View,
	pool: readonly Card[],
	fits: (card: Card, seat: Seat) => boolean,
	rng: () => number,
): Record<Seat, Card[]> | null {
	const seats = view.opponents.map((o) => o.seat);
	const capacity = new Map(view.opponents.map((o) => [o.seat, o.count]));
	const options = (card: Card) =>
		seats.filter((seat) => (capacity.get(seat) ?? 0) > 0 && fits(card, seat));
	const order = [...pool].sort(
		(a, b) =>
			seats.filter((s) => fits(a, s)).length -
			seats.filter((s) => fits(b, s)).length,
	);
	const hands = emptyHands(view);
	for (const card of order) {
		const choices = options(card);
		const seat = choices[Math.floor(rng() * choices.length)];
		if (seat === undefined) return null;
		hands[seat].push(card);
		capacity.set(seat, (capacity.get(seat) ?? 0) - 1);
	}
	return hands;
}

function matchFrom(view: View, hands: Hands): Match {
	return {
		config: view.config,
		dealer: view.dealer,
		handsPlayed: view.handsPlayed,
		points: view.points,
		gameTricks: view.gameTricks,
		gamesWon: view.gamesWon,
		stakes: view.stakes,
		winner: null,
		lastTrick: view.lastTrick,
		hand: {
			hands,
			trump: view.trump as Suit,
			phase: "play",
			bid: null,
			passed: [],
			honours: [0, 0],
			turn: view.turn as Seat,
			trick: view.trick,
			tricks: view.tricks,
			history: view.history,
		},
	};
}

// Plays the rest of the hand with the heuristic for every seat.
function rollout(match: Match, rng: () => number): Match {
	let m = match;
	while (m.hand && m.hand.hands[m.hand.turn].length > 0) {
		const turn = m.hand.turn;
		const card = heuristic.choose(viewOf(m, turn), rng);
		m = evolve(m, { type: "cardPlayed", seat: turn, card });
	}
	return m;
}

const search: Bot = {
	level: "search",
	label: "Search",
	bid: heuristicBid,
	suit: heuristicSuit,
	choose(view, rng) {
		const { legal } = view.you;
		const trump = view.trump;
		if (trump === null || legal.length === 1) return pick(legal, rng);
		const side: Side = sideOf(view.seat);
		let best = legal[0] as Card;
		let bestScore = -Infinity;
		for (const card of legal) {
			let total = 0;
			for (let i = 0; i < SAMPLES; i++) {
				const start = evolve(matchFrom(view, sampleHands(view, rng)), {
					type: "cardPlayed",
					seat: view.seat,
					card,
				});
				const end = rollout(start, rng).hand;
				if (end) total += end.tricks[side] - end.tricks[side === 0 ? 1 : 0];
			}
			if (total > bestScore) {
				bestScore = total;
				best = card;
			}
		}
		return best;
	},
};

export const BOTS: Record<BotLevel, Bot> = {
	random,
	heuristic,
	tracker: trackerBot,
	search,
	aggressive,
	cautious,
};

// The level games use until the player can choose one.
export const DEFAULT_BOT_LEVEL: BotLevel = "heuristic";

// The bot level for each seat. Only seats played by bots are read.
export type BotPlan = Readonly<Record<Seat, BotLevel>>;
export const DEFAULT_BOT_PLAN: BotPlan = {
	0: DEFAULT_BOT_LEVEL,
	1: DEFAULT_BOT_LEVEL,
	2: DEFAULT_BOT_LEVEL,
	3: DEFAULT_BOT_LEVEL,
};

export const isBotLevel = (v: unknown): v is BotLevel =>
	typeof v === "string" && Object.hasOwn(BOTS, v);

// Reads a stored or submitted plan. Any seat without a known level keeps the default.
export function parseBotPlan(v: unknown): BotPlan {
	const plan: Record<Seat, BotLevel> = { ...DEFAULT_BOT_PLAN };
	if (typeof v !== "object" || v === null) return plan;
	for (const seat of [0, 1, 2, 3] as const) {
		const level = (v as Record<string, unknown>)[seat];
		if (isBotLevel(level)) plan[seat] = level;
	}
	return plan;
}
