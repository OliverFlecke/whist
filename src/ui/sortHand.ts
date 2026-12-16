import { type Card, SUITS } from "../types.js";

// Display order only: suits in SUITS order, then rank high to low. Returns a new array.
export function sortHand(cards: readonly Card[]): Card[] {
	return [...cards].sort(
		(a, b) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || b.rank - a.rank,
	);
}
