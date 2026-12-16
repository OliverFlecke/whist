import { type CSSProperties, useEffect, useState } from "react";
import { seatsFor } from "../layout.js";
import type { Seat } from "../types.js";
import styles from "./StartingPlayer.module.css";
import { needleAngle, PAUSE_MS, SPIN_MS } from "./starter.js";

// A full-screen spinner that lands on the player who leads the first trick, then calls onDone.
// Only rendered when motion is allowed; reduced-motion users skip it.
export function StartingPlayer({
	viewer,
	leader,
	onDone,
}: {
	viewer: Seat;
	leader: Seat;
	onDone: () => void;
}) {
	const [landed, setLanded] = useState(false);
	useEffect(() => {
		const land = setTimeout(() => setLanded(true), SPIN_MS);
		const done = setTimeout(onDone, SPIN_MS + PAUSE_MS);
		return () => {
			clearTimeout(land);
			clearTimeout(done);
		};
	}, [onDone]);

	const seats = seatsFor(viewer);
	const nameOf = (seat: Seat): string =>
		seat === viewer ? "You" : `Player ${seat + 1}`;
	const turn = 4 * 360 + needleAngle(viewer, leader);
	const result = leader === viewer ? "You start" : `${nameOf(leader)} starts`;
	return (
		<main className={styles.stage}>
			<div className={styles.disc}>
				<span className={`${styles.label} ${styles.top}`}>
					{nameOf(seats.top)}
				</span>
				<span className={`${styles.label} ${styles.right}`}>
					{nameOf(seats.right)}
				</span>
				<span className={`${styles.label} ${styles.bottom}`}>
					{nameOf(seats.bottom)}
				</span>
				<span className={`${styles.label} ${styles.left}`}>
					{nameOf(seats.left)}
				</span>
				<div
					className={styles.needle}
					style={{ "--turn": `${turn}deg` } as CSSProperties}
				/>
			</div>
			<p className={styles.result} role="status">
				{landed ? result : "Choosing who starts…"}
			</p>
		</main>
	);
}
