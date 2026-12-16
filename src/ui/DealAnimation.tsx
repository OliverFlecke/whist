import { type CSSProperties, useEffect, useState } from "react";
import type { Seat } from "../types.js";
import { CardBack } from "./CardBack.js";
import styles from "./DealAnimation.module.css";
import {
	DEAL_MS,
	dealOrder,
	flightFor,
	SHUFFLE_MS,
	STAGGER_MS,
} from "./dealing.js";

// Shuffle the deck, then fly the cards to their seats. Calls onDone when the last card lands.
// Only rendered when motion is allowed; reduced-motion users skip it.
export function DealAnimation({
	viewer,
	dealer,
	onDone,
}: {
	viewer: Seat;
	dealer: Seat;
	onDone: () => void;
}) {
	const [dealing, setDealing] = useState(false);
	useEffect(() => {
		const deal = setTimeout(() => setDealing(true), SHUFFLE_MS);
		const done = setTimeout(onDone, SHUFFLE_MS + DEAL_MS);
		return () => {
			clearTimeout(deal);
			clearTimeout(done);
		};
	}, [onDone]);

	return (
		<div className={styles.overlay} aria-hidden="true">
			{dealing ? (
				dealOrder(dealer).map((seat, index) => {
					const { dx, dy } = flightFor(viewer, seat);
					const style = {
						"--dx": dx,
						"--dy": dy,
						"--delay": `${index * STAGGER_MS}ms`,
					} as CSSProperties;
					return (
						// biome-ignore lint/suspicious/noArrayIndexKey: the cards are a fixed list of 52 and never reorder
						<div key={index} className={styles.flight} style={style}>
							<CardBack />
						</div>
					);
				})
			) : (
				<div className={styles.deck}>
					{[0, 1, 2].map((layer) => (
						<div
							key={layer}
							className={styles.layer}
							style={{ "--layer": layer } as CSSProperties}
						>
							<CardBack />
						</div>
					))}
				</div>
			)}
		</div>
	);
}
