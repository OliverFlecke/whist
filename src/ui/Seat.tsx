import type { CSSProperties } from "react";
import type { Card as PlayingCard } from "../types.js";
import { CardBack } from "./CardBack.js";
import { Hand } from "./Hand.js";
import { initials } from "./initials.js";
import styles from "./Seat.module.css";

export function Seat({
	name,
	position,
	isTurn,
	hand,
	legal,
	onPlay,
	backs,
}: {
	name: string;
	position: "bottom" | "left" | "top" | "right";
	isTurn: boolean;
	hand?: readonly PlayingCard[];
	legal?: readonly PlayingCard[];
	onPlay?: (card: PlayingCard) => void;
	backs?: number;
}) {
	return (
		<div
			data-position={position}
			data-turn={isTurn ? "true" : "false"}
			className={isTurn ? `${styles.seat} ${styles.turn}` : styles.seat}
		>
			<div className={styles.nameplate}>
				<span className={styles.avatar} aria-hidden="true">
					{initials(name)}
				</span>
				<span className={styles.name}>{name}</span>
			</div>
			{hand !== undefined ? (
				<Hand cards={hand} legal={legal} onPlay={onPlay} />
			) : (
				<div className={styles.backs}>
					{Array.from({ length: backs ?? 0 }, (_, index) => (
						<div
							// biome-ignore lint/suspicious/noArrayIndexKey: backs are identical and only change length at the end
							key={index}
							className={styles.slot}
							style={{ "--index": index, "--count": backs } as CSSProperties}
						>
							<CardBack />
						</div>
					))}
				</div>
			)}
		</div>
	);
}
