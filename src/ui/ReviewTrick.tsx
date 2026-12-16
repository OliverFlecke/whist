import { useState } from "react";
import type { View } from "../types.js";
import { Button } from "./Button.js";
import styles from "./ReviewTrick.module.css";
import { canReviewLastTrick } from "./reviewRule.js";
import { Trick } from "./Trick.js";

// A button that shows the last completed trick until the next trick starts.
export function ReviewTrick({ view }: { view: View }) {
	const [reviewing, setReviewing] = useState(false);
	if (view.lastTrick === null || !canReviewLastTrick(view)) return null;
	return (
		<>
			<Button
				className={styles.button}
				aria-expanded={reviewing}
				onClick={() => setReviewing(!reviewing)}
			>
				Last trick
			</Button>
			{reviewing && (
				<section className={styles.panel} aria-label="Last trick">
					<h2 className={styles.heading}>Last trick</h2>
					<Trick plays={view.lastTrick} viewer={view.seat} />
				</section>
			)}
		</>
	);
}
