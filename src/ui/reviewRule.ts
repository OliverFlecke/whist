import type { View } from "../types.js";

// RULES 4.7: the last trick can be reviewed until the next trick's first card is played.
export function canReviewLastTrick(view: View): boolean {
	return view.lastTrick !== null && view.trick.length === 0;
}
