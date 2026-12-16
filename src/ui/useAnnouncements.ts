// The messages for the latest change to the view. Compares each view with the one before it.
// Runs in an effect because the screens build a new View object on every render.
import { useEffect, useRef, useState } from "react";
import type { View } from "../types.js";
import { announcements } from "./announce.js";

export function useAnnouncements(view: View | null): string[] {
	const previous = useRef<View | null>(null);
	const [messages, setMessages] = useState<string[]>([]);
	useEffect(() => {
		if (view === null) return;
		const changes = announcements(previous.current, view);
		previous.current = view;
		// Keep the last batch on screen when nothing changed, so the region is not cleared.
		if (changes.length > 0) setMessages(changes);
	}, [view]);
	return messages;
}
