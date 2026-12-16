import { sideOf } from "../engine.js";
import type { Side, View } from "../types.js";
import styles from "./ScorePanel.module.css";

const SIDES: readonly Side[] = [0, 1];

// One row per side: points, odd tricks this game, games won, and tricks in this hand.
export function ScorePanel({ view }: { view: View }) {
	const yourSide = sideOf(view.seat);
	return (
		<table className={styles.panel}>
			<caption className={styles.caption}>Score</caption>
			<thead>
				<tr>
					<th scope="col">Side</th>
					<th scope="col">Points</th>
					<th scope="col">Odd tricks</th>
					<th scope="col">Games</th>
					<th scope="col">Hand tricks</th>
				</tr>
			</thead>
			<tbody>
				{SIDES.map((side) => (
					<tr key={side} data-side={side}>
						<th scope="row">
							{side === yourSide ? "You & partner" : "Opponents"}
						</th>
						<td>{view.points[side]}</td>
						<td>{view.gameTricks[side]}</td>
						<td>{view.gamesWon[side]}</td>
						<td>{view.tricks[side]}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
