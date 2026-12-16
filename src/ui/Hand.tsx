import type { CSSProperties } from "react";
import type { Card as PlayingCard } from "../types.js";
import { Card } from "./Card.js";
import styles from "./Hand.module.css";

// The fan angle is computed in CSS from --index and --count.
export function Hand({ cards }: { cards: readonly PlayingCard[] }) {
	return (
		<div className={styles.hand}>
			{cards.map((card, index) => (
				<div
					key={`${card.suit}-${card.rank}`}
					className={styles.slot}
					style={{ "--index": index, "--count": cards.length } as CSSProperties}
				>
					<Card card={card} />
				</div>
			))}
		</div>
	);
}
