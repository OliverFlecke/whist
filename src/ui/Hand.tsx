import type { CSSProperties } from "react";
import type { Card as PlayingCard } from "../types.js";
import { Card } from "./Card.js";
import styles from "./Hand.module.css";
import { sortHand } from "./sortHand.js";

// The fan angle is computed in CSS from --index and --count.
// With onPlay, each card is a button: only cards in `legal` are enabled.
export function Hand({
	cards,
	legal = [],
	onPlay,
}: {
	cards: readonly PlayingCard[];
	legal?: readonly PlayingCard[];
	onPlay?: (card: PlayingCard) => void;
}) {
	return (
		<div className={styles.hand}>
			{sortHand(cards).map((card, index) => {
				const isLegal = legal.some(
					(c) => c.suit === card.suit && c.rank === card.rank,
				);
				const whyIllegal =
					legal.length === 0 ? "Not your turn" : "You must follow suit";
				return (
					<div
						key={`${card.suit}-${card.rank}`}
						className={styles.slot}
						style={
							{ "--index": index, "--count": cards.length } as CSSProperties
						}
					>
						{onPlay ? (
							<button
								type="button"
								className={styles.play}
								disabled={!isLegal}
								title={isLegal ? undefined : whyIllegal}
								onClick={() => onPlay(card)}
							>
								<Card card={card} />
							</button>
						) : (
							<Card card={card} />
						)}
					</div>
				);
			})}
		</div>
	);
}
