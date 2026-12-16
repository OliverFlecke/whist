// The singleplayer game, saved so a refresh resumes it. Stores the event log and the bot levels; the state is rebuilt by replay.
import { type BotPlan, parseBotPlan } from "../bots.js";
import { replay, view } from "../engine.js";
import type { Event } from "../types.js";

const KEY = "whist:game";

export type SavedGame = {
	readonly events: readonly Event[];
	readonly bots: BotPlan;
};

// The saved game, if it rebuilds one the screen can show. Anything else returns null and the game starts fresh.
export function loadSavedGame(storage: Storage): SavedGame | null {
	try {
		const raw = storage.getItem(KEY);
		if (raw === null) return null;
		const parsed: unknown = JSON.parse(raw);
		if (typeof parsed !== "object" || parsed === null) return null;
		const { events, bots } = parsed as { events?: unknown; bots?: unknown };
		if (!Array.isArray(events) || events.length === 0) return null;
		const game = replay(events as Event[]);
		if (game.state !== null) view(game.state, 0);
		return { events: events as Event[], bots: parseBotPlan(bots) };
	} catch {
		return null;
	}
}

// An empty game removes the save. Storage can be full or disabled; the game still works without it.
export function saveGame(
	storage: Storage,
	events: readonly Event[],
	bots: BotPlan,
): void {
	try {
		if (events.length === 0) storage.removeItem(KEY);
		else storage.setItem(KEY, JSON.stringify({ events, bots }));
	} catch {
		// Not saved; the game carries on in memory.
	}
}
