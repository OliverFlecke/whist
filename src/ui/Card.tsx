import type { Card as PlayingCard } from "../types.js";
import styles from "./Card.module.css";
import { cardName, rankShort, suitGlyph } from "./cardText.js";

export function Card({ card }: { card: PlayingCard }) {
	const isRed = card.suit === "hearts" || card.suit === "diamonds";
	return (
		<div
			role="img"
			aria-label={cardName(card)}
			className={isRed ? `${styles.card} ${styles.red}` : styles.card}
		>
			<span className={styles.rank}>{rankShort(card.rank)}</span>
			<span className={styles.suit}>{suitGlyph(card.suit)}</span>
		</div>
	);
}
