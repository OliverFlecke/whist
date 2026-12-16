// Table layout relative to the viewer: the viewer always sits at the bottom.
// Seats run clockwise, so from the viewer the order is left, top, right.

import { leftOf } from "./engine.js";
import type { Seat } from "./types.js";

export function seatsFor(viewer: Seat): {
	bottom: Seat;
	left: Seat;
	top: Seat;
	right: Seat;
} {
	const left = leftOf(viewer);
	const top = leftOf(left);
	return { bottom: viewer, left, top, right: leftOf(top) };
}
