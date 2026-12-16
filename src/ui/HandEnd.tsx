import { sideOf } from "../engine.js";
import type { Side, View } from "../types.js";
import styles from "./HandEnd.module.css";
import { sideLabel } from "./ScorePanel.js";

const SIDES: readonly Side[] = [0, 1];

// Shown over the table once a hand or the whole match has ended. Nothing shows mid-hand.
export function HandEnd({
	view,
	onNextHand,
	onNewGame,
}: {
	view: View;
	onNextHand: () => void;
	onNewGame: () => void;
}) {
	const yourSide = sideOf(view.seat);
	if (view.winner !== null) {
		return (
			<section className={styles.panel}>
				<h2 className={styles.heading}>Match over</h2>
				<p>
					{view.winner === yourSide
						? "You & partner win the match"
						: "Opponents win the match"}
				</p>
				<button type="button" className={styles.button} onClick={onNewGame}>
					New game
				</button>
			</section>
		);
	}
	if (!view.handOver || view.handsPlayed === 0) return null;
	return (
		<section className={styles.panel}>
			<h2 className={styles.heading}>Hand over</h2>
			<ul className={styles.scores}>
				{SIDES.map((side) => (
					<li key={side}>
						{`${sideLabel(yourSide, side)}: ${view.points[side]}`}
					</li>
				))}
			</ul>
			<button type="button" className={styles.button} onClick={onNextHand}>
				Next hand
			</button>
		</section>
	);
}
