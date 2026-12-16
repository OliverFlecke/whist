// The deal animation: a shuffle, then 52 cards flying out in the order the engine deals them.
import { leftOf } from "../engine.js";
import { seatsFor } from "../layout.js";
import type { Seat, View } from "../types.js";

export const SHUFFLE_MS = 900;
export const STAGGER_MS = 24;
export const FLIGHT_MS = 320;
export const DEAL_MS = 52 * STAGGER_MS + FLIGHT_MS;

// Engine dealHands: one card at a time from the dealer's left.
export function dealOrder(dealer: Seat): Seat[] {
	const order: Seat[] = [];
	let seat = leftOf(dealer);
	for (let i = 0; i < 52; i++) {
		order.push(seat);
		seat = leftOf(seat);
	}
	return order;
}

// Where a card flies to, as CSS offsets from the table centre.
export function flightFor(
	viewer: Seat,
	seat: Seat,
): { dx: string; dy: string } {
	const s = seatsFor(viewer);
	if (seat === s.bottom) return { dx: "0px", dy: "38vh" };
	if (seat === s.top) return { dx: "0px", dy: "-38vh" };
	if (seat === s.left) return { dx: "-40vw", dy: "0px" };
	return { dx: "40vw", dy: "0px" };
}

// The table while cards are in the air: no hands and no trump yet, so the real hands appear when the deal ends.
export function hideHands(v: View): View {
	return {
		...v,
		trump: null,
		you: { cards: [], legal: [] },
		opponents: v.opponents.map((o) => ({ ...o, count: 0 })),
	};
}
