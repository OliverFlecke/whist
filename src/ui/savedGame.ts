// The singleplayer game, saved so a refresh resumes it. Stores the event log; the state is rebuilt by replay.
import { replay, view } from "../engine.js";
import type { Event } from "../types.js";

const KEY = "whist:game";

// The saved events, if they rebuild a game the screen can show. Anything else returns null and the game starts fresh.
export function loadSavedEvents(storage: Storage): readonly Event[] | null {
	try {
		const raw = storage.getItem(KEY);
		if (raw === null) return null;
		const events: unknown = JSON.parse(raw);
		if (!Array.isArray(events) || events.length === 0) return null;
		const game = replay(events as Event[]);
		if (game.state !== null) view(game.state, 0);
		return events as Event[];
	} catch {
		return null;
	}
}

// An empty game removes the save. Storage can be full or disabled; the game still works without it.
export function saveEvents(storage: Storage, events: readonly Event[]): void {
	try {
		if (events.length === 0) storage.removeItem(KEY);
		else storage.setItem(KEY, JSON.stringify(events));
	} catch {
		// Not saved; the game carries on in memory.
	}
}
