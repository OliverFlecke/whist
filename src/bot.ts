// Computer player. v1 plays a random legal card; smarter play is out of scope.
import { legalPlays } from "./engine.js";
import type { ActiveHand, Card, Seat } from "./types.js";

export function chooseCard(
	hand: ActiveHand,
	seat: Seat,
	rng: () => number = Math.random,
): Card {
	const legal = legalPlays(hand, seat);
	const card = legal[Math.floor(rng() * legal.length)];
	if (!card) throw new Error("no legal play");
	return card;
}
