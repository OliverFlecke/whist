// What a screen reader should hear about a change between two views of the same seat. Pure, no React.

import { trickWinner } from "../engine.js";
import { seatsFor } from "../layout.js";
import type { Play, Seat, Trick, View } from "../types.js";
import { cardName } from "./cardText.js";

// "You" for the viewer, otherwise the table position: Left, Across or Right.
function seatName(viewer: Seat, seat: Seat): string {
	const seats = seatsFor(viewer);
	if (seat === seats.bottom) return "You";
	if (seat === seats.left) return "Left";
	if (seat === seats.top) return "Across";
	return "Right";
}

const samePlay = (a: Play, b: Play): boolean =>
	a.seat === b.seat &&
	a.card.suit === b.card.suit &&
	a.card.rank === b.card.rank;

// How many plays of `before` are still at the start of `now`: all of them if `now` continues the same trick, otherwise none.
function alreadySeen(before: Trick, now: Trick): number {
	if (before.length > now.length) return 0;
	const continues = before.every((play, i) => {
		const other = now[i];
		return other !== undefined && samePlay(play, other);
	});
	return continues ? before.length : 0;
}

const sameTrick = (a: Trick, b: Trick): boolean =>
	a.length === b.length && alreadySeen(a, b) === a.length;

// The trick that completed since `previous`, if any. A changed lastTrick means a new trick completed.
function completedSince(previous: View, next: View): Trick | null {
	const last = next.lastTrick;
	if (last === null) return null;
	const before = previous.lastTrick;
	return before !== null && sameTrick(before, last) ? null : last;
}

const playedMessage = (viewer: Seat, play: Play): string =>
	`${seatName(viewer, play.seat)} played ${cardName(play.card)}`;

// Messages for what changed from `previous` to `next`, in the order they happened.
// A null `previous` means nothing is known yet, so nothing is announced.
export function announcements(previous: View | null, next: View): string[] {
	if (previous === null) return [];
	const messages: string[] = [];

	const completed = completedSince(previous, next);
	if (completed !== null) {
		const unseen = completed.slice(alreadySeen(previous.trick, completed));
		for (const play of unseen) messages.push(playedMessage(next.seat, play));
		// The hand's trump is gone from the view once the hand ends, so fall back to the previous view.
		const trump = next.trump ?? previous.trump;
		if (trump !== null) {
			const winner = trickWinner(completed, trump);
			messages.push(`${seatName(next.seat, winner.seat)} won the trick`);
		}
	}

	// A completed trick means next.trick belongs to a new trick, so all of its plays are unseen.
	const unseenNow =
		completed === null
			? next.trick.slice(alreadySeen(previous.trick, next.trick))
			: next.trick;
	for (const play of unseenNow) messages.push(playedMessage(next.seat, play));

	if (!previous.handOver && next.handOver) messages.push("Hand over");
	return messages;
}
