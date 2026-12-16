import styles from "./LiveRegion.module.css";

// Speaks only the latest message. Visually hidden: the table shows the same changes.
export function LiveRegion({ messages }: { messages: readonly string[] }) {
	return (
		<div role="status" aria-live="polite" className={styles.liveRegion}>
			{messages.at(-1) ?? ""}
		</div>
	);
}
