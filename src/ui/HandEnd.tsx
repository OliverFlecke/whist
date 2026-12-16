import { sideOf } from "../engine.js";
import type { Side, View } from "../types.js";
import { Button } from "./Button.js";
import styles from "./HandEnd.module.css";
import { sideLabel } from "./ScorePanel.js";

const SIDES: readonly Side[] = [0, 1];

// Shown over the table once a hand or the whole match has ended. Nothing shows mid-hand.
export function HandEnd({
	view,
	onNextHand,
	onNewGame,
	onEndGame,
}: {
	view: View;
	onNextHand: () => void;
	onNewGame: () => void;
	onEndGame?: () => void; // family rules only: ends the game with the current scores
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
				<Button onClick={onNewGame}>New game</Button>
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
			<Button onClick={onNextHand}>Next hand</Button>
			{onEndGame && (
				<Button variant="secondary" onClick={onEndGame}>
					End game
				</Button>
			)}
		</section>
	);
}
