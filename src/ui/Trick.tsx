import { seatsFor } from "../layout.js";
import type { Play, Seat } from "../types.js";
import { Card } from "./Card.js";
import styles from "./Trick.module.css";
import { sweepPositionFor } from "./trickMotion.js";

const POSITIONS = ["bottom", "left", "top", "right"] as const;

// Each table position shows the play of the seat that sits there, relative to the viewer.
// `winner` is passed only for a complete trick: the whole trick then sweeps toward the winner's position.
export function Trick({
	plays,
	viewer,
	winner,
}: {
	plays: readonly Play[];
	viewer: Seat;
	winner?: Seat;
}) {
	const seats = seatsFor(viewer);
	const sweep =
		winner === undefined
			? ""
			: ` ${styles[`sweep-${sweepPositionFor(viewer, winner)}`]}`;
	return (
		<div className={`${styles.trick}${sweep}`}>
			{POSITIONS.map((position) => {
				const play = plays.find((p) => p.seat === seats[position]);
				const entering = play === undefined ? "" : ` ${styles.played}`;
				return (
					<div
						key={position}
						data-position={position}
						className={`${styles.slot} ${styles[position]}${entering}`}
					>
						{play && <Card card={play.card} />}
					</div>
				);
			})}
		</div>
	);
}
