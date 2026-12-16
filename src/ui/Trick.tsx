import { seatsFor } from "../layout.js";
import type { Play, Seat } from "../types.js";
import { Card } from "./Card.js";
import styles from "./Trick.module.css";

const POSITIONS = ["bottom", "left", "top", "right"] as const;

// Each table position shows the play of the seat that sits there, relative to the viewer.
export function Trick({
	plays,
	viewer,
}: {
	plays: readonly Play[];
	viewer: Seat;
}) {
	const seats = seatsFor(viewer);
	return (
		<div className={styles.trick}>
			{POSITIONS.map((position) => {
				const play = plays.find((p) => p.seat === seats[position]);
				return (
					<div
						key={position}
						data-position={position}
						className={`${styles.slot} ${styles[position]}`}
					>
						{play && <Card card={play.card} />}
					</div>
				);
			})}
		</div>
	);
}
