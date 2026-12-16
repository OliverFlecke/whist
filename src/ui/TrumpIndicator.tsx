import type { Suit } from "../types.js";
import { suitGlyph } from "./cardText.js";
import styles from "./Table.module.css";

// The turned trump is public, so the table shows it as text for the whole hand.
export function TrumpIndicator({ trump }: { trump: Suit | null }) {
	return (
		<div className={styles.trump}>
			{trump === null ? "No trump" : `Trump: ${suitGlyph(trump)} ${trump}`}
		</div>
	);
}
