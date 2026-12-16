// Who leads the first trick is chosen at random. The dealer sits to the leader's right, so the lead is the dealer's left.
import { seatsFor } from "../layout.js";
import type { Seat } from "../types.js";

export const SPIN_MS = 2400;
export const PAUSE_MS = 700;

export const randomSeat = (rng: () => number = Math.random): Seat =>
	Math.floor(rng() * 4) as Seat;

export function dealerFor(leader: Seat): Seat {
	return ((leader + 3) % 4) as Seat;
}

// Degrees clockwise from straight up, for the spinner's needle to point at the leader's place on the table.
export function needleAngle(viewer: Seat, leader: Seat): number {
	const seats = seatsFor(viewer);
	if (leader === seats.top) return 0;
	if (leader === seats.right) return 90;
	if (leader === seats.bottom) return 180;
	return 270;
}
