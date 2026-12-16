// Table positions for the trick animations. Pure, no React.
import { seatsFor } from "../layout.js";
import type { Seat } from "../types.js";

// The table position of the seat that won the trick. The completed trick sweeps toward it.
export function sweepPositionFor(
	viewer: Seat,
	winner: Seat,
): "bottom" | "left" | "top" | "right" {
	const seats = seatsFor(viewer);
	if (winner === seats.bottom) return "bottom";
	if (winner === seats.left) return "left";
	if (winner === seats.top) return "top";
	return "right";
}
