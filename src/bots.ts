// Computer players behind one interface. A bot chooses from its own View only: its cards, its legal plays and the public table.
import { trickWinner } from "./engine.js";
import type { Card, Seat, View } from "./types.js";

export type BotLevel = "random" | "heuristic";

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

		// Leading: an ace of a plain suit is a sure winner; otherwise the lowest plain card.
		if (view.trick.length === 0) {
			const plain = legal.filter((c) => c.suit !== trump);
			const ace = plain.find((c) => c.rank === 14);
			return ace ?? lowest(plain.length > 0 ? plain : legal);
		}

		// Following: when the partner is winning, don't spend a card. Otherwise
		// take the cheapest card that wins, or the cheapest card if none does.
		if (trickWinner(view.trick, trump).seat === partnerOf(view.seat))
			return lowest(legal);
		const winners = legal.filter(
			(card) =>
				trickWinner([...view.trick, { seat: view.seat, card }], trump).seat ===
				view.seat,
		);
		return lowest(winners.length > 0 ? winners : legal);
	},
};

export const BOTS: Record<BotLevel, Bot> = { random, heuristic };

// The level games use until the player can choose one.
export const DEFAULT_BOT_LEVEL: BotLevel = "heuristic";
