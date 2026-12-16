import styles from "./Card.module.css";

export function CardBack() {
	return (
		<div
			role="img"
			aria-label="Face-down card"
			className={`${styles.card} ${styles.back}`}
		/>
	);
}
