import { seatsFor } from "../layout.js";
import type { Card, Seat as SeatIndex, View } from "../types.js";
import { ScorePanel } from "./ScorePanel.js";
import { Seat } from "./Seat.js";
import styles from "./Table.module.css";
import { Trick } from "./Trick.js";
import { TrumpIndicator } from "./TrumpIndicator.js";

// The viewer sits at the bottom and sees its own cards; opponents show only card backs.
// onPlay makes the viewer's legal cards clickable. winner is the seat that took the trick on the table, set once it is complete.
export function Table({
	view,
	names,
	onPlay,
	winner,
}: {
	view: View;
	names?: readonly [string, string, string, string];
	onPlay?: (card: Card) => void;
	winner?: SeatIndex;
}) {
	const seats = seatsFor(view.seat);
	const nameOf = (seat: SeatIndex): string =>
		names?.[seat] ?? (seat === view.seat ? "You" : `Player ${seat + 1}`);
	const cardsHeldBy = (seat: SeatIndex): number =>
		view.opponents.find((opponent) => opponent.seat === seat)?.count ?? 0;
	return (
		<div className={styles.table}>
			<div className={styles.header}>
				<TrumpIndicator trump={view.trump} />
			</div>
			<div className={styles.top}>
				<Seat
					name={nameOf(seats.top)}
					position="top"
					isTurn={view.turn === seats.top}
					backs={cardsHeldBy(seats.top)}
				/>
			</div>
			<div className={styles.left}>
				<Seat
					name={nameOf(seats.left)}
					position="left"
					isTurn={view.turn === seats.left}
					backs={cardsHeldBy(seats.left)}
				/>
			</div>
			<div className={styles.right}>
				<Seat
					name={nameOf(seats.right)}
					position="right"
					isTurn={view.turn === seats.right}
					backs={cardsHeldBy(seats.right)}
				/>
			</div>
			<div className={styles.bottom}>
				<Seat
					name={nameOf(seats.bottom)}
					position="bottom"
					isTurn={view.turn === seats.bottom}
					hand={view.you.cards}
					legal={view.you.legal}
					// Cards are only playable in the play phase; during bidding they stay fully visible.
					onPlay={view.phase === "play" ? onPlay : undefined}
				/>
			</div>
			<div className={styles.center}>
				<Trick plays={view.trick} viewer={view.seat} winner={winner} />
			</div>
			<div className={styles.score}>
				<ScorePanel view={view} />
			</div>
		</div>
	);
}
