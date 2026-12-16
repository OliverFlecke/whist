// Computer players behind one interface. A bot chooses from its own View only: its cards, its legal plays and the public table.
import { trickWinner } from "./engine.js";
import { type Card, RANKS, type Seat, type Suit, type View } from "./types.js";

export type BotLevel = "random" | "heuristic" | "tracker";

export type Bot = {
	readonly level: BotLevel;
	readonly label: string;
	readonly choose: (view: View, rng: () => number) => Card;
};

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

// A card is a master when every higher card of its suit has been played or is held by this seat, so nothing can beat it.
function isMaster(card: Card, view: View): boolean {
	const known = [
		...view.played,
		...view.trick.map((p) => p.card),
		...view.you.cards,
	];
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
};

const heuristic: Bot = {
	level: "heuristic",
	label: "Heuristic",
	choose(view, rng) {
		const { legal } = view.you;
		const trump = view.trump;
		if (trump === null) return pick(legal, rng);
		return view.trick.length === 0
			? leadBlind(legal, trump)
			: follow(view, legal, trump);
	},
};

// Tracks the cards played this hand. Leads a master card, a card nothing outstanding can beat, before falling back to the heuristic.
const tracker: Bot = {
	level: "tracker",
	label: "Tracker",
	choose(view, rng) {
		const { legal } = view.you;
		const trump = view.trump;
		if (trump === null) return pick(legal, rng);
		if (view.trick.length > 0) return follow(view, legal, trump);
		const masters = legal.filter((c) => isMaster(c, view));
		const plainMaster = masters.find((c) => c.suit !== trump);
		return plainMaster ?? masters[0] ?? leadBlind(legal, trump);
	},
};

export const BOTS: Record<BotLevel, Bot> = { random, heuristic, tracker };

// The level games use until the player can choose one.
export const DEFAULT_BOT_LEVEL: BotLevel = "heuristic";
