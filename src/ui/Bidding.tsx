// Family rules: the bidding round and the trump choice, shown over the table while the hand is not in play.
import { useState } from "react";
import { MAX_BID, MIN_BID } from "../engine.js";
import type { Seat, Suit, View } from "../types.js";
import { Button } from "./Button.js";
import { suitGlyph } from "./cardText.js";
import styles from "./HandEnd.module.css";

const SUITS: readonly Suit[] = ["spades", "hearts", "diamonds", "clubs"];
// Seats relative to the viewer: left is the next seat clockwise, then across, then right.
const RELATIVE = ["You", "Left", "Across", "Right"] as const;
const nameOf = (seat: Seat, viewer: Seat): string =>
	RELATIVE[(seat - viewer + 4) % 4] ?? "";

export function Bidding({
	view,
	onBid,
	onPass,
	onTrump,
}: {
	view: View;
	onBid: (tricks: number) => void;
	onPass: () => void;
	onTrump: (suit: Suit) => void;
}) {
	const [tricks, setTricks] = useState<number>(MIN_BID);
	if (view.phase === null || view.phase === "play") return null;
	// Bidding and trump always have a turn; the fallback only narrows the type.
	const turn = view.turn ?? view.seat;
	const yours = turn === view.seat;
	const bid = view.bid;
	const current = bid
		? `${nameOf(bid.seat, view.seat)} bid ${bid.tricks}`
		: "No bid yet";
	const passed = view.passed.length
		? ` Passed: ${view.passed.map((s) => nameOf(s, view.seat)).join(", ")}.`
		: "";

	if (view.phase === "trump") {
		if (!yours)
			return (
				<section className={styles.panel}>
					<p>{`${current}. ${nameOf(turn, view.seat)} is choosing trump.`}</p>
				</section>
			);
		return (
			<section className={styles.panel}>
				<h2 className={styles.heading}>Choose trump</h2>
				<p>{`You won the bid at ${bid?.tricks ?? MIN_BID}.`}</p>
				<div>
					{SUITS.map((suit) => (
						<Button key={suit} onClick={() => onTrump(suit)}>
							{`${suitGlyph(suit)} ${suit}`}
						</Button>
					))}
				</div>
			</section>
		);
	}

	// Bidding: a raise must beat the current bid, so the choice starts one above it.
	const low = (bid?.tricks ?? MIN_BID - 1) + 1;
	const choice = Math.max(tricks, low);
	return (
		<section className={styles.panel}>
			<h2 className={styles.heading}>Bidding</h2>
			<p>{`${current}.${passed}`}</p>
			{!yours && <p>{`Waiting for ${nameOf(turn, view.seat)}.`}</p>}
			{yours && low <= MAX_BID && (
				<div>
					<label>
						Tricks{" "}
						<select
							value={choice}
							onChange={(e) => setTricks(Number(e.target.value))}
						>
							{Array.from({ length: MAX_BID - low + 1 }, (_, i) => low + i).map(
								(n) => (
									<option key={n} value={n}>
										{n}
									</option>
								),
							)}
						</select>
					</label>{" "}
					<Button onClick={() => onBid(choice)}>Bid</Button>{" "}
					<Button variant="secondary" onClick={onPass}>
						Pass
					</Button>
				</div>
			)}
			{yours && low > MAX_BID && (
				<Button variant="secondary" onClick={onPass}>
					Pass
				</Button>
			)}
		</section>
	);
}
