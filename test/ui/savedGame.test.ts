import { describe, expect, it } from "vitest";
import { DEFAULT_BOT_PLAN } from "../../src/bots.js";
import { dispatch, emptyGame } from "../../src/engine.js";
import { resolveConfig } from "../../src/rules.js";
import type { Event } from "../../src/types.js";
import { loadSavedGame, saveGame } from "../../src/ui/savedGame.js";

// A Map-backed stand-in for localStorage.
function memoryStorage(): Storage {
	const data = new Map<string, string>();
	return {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => void data.set(key, value),
		removeItem: (key: string) => void data.delete(key),
	} as unknown as Storage;
}

const gameEvents: readonly Event[] = dispatch(
	dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig("modern-short"),
		dealer: 0,
	}),
	{ type: "dealHand" },
	() => 0.5,
).events;

describe("saved game", () => {
	it("round-trips the events and the bot levels", () => {
		const storage = memoryStorage();
		const bots = { ...DEFAULT_BOT_PLAN, 2: "search" as const };
		saveGame(storage, gameEvents, bots);
		expect(loadSavedGame(storage)).toEqual({ events: gameEvents, bots });
	});

	it("returns null when nothing is saved", () => {
		expect(loadSavedGame(memoryStorage())).toBeNull();
	});

	it("ignores data that is not a playable game", () => {
		const storage = memoryStorage();
		storage.setItem("whist:game", "not json");
		expect(loadSavedGame(storage)).toBeNull();
		storage.setItem(
			"whist:game",
			JSON.stringify({ events: [{ type: "nonsense" }] }),
		);
		expect(loadSavedGame(storage)).toBeNull();
		storage.setItem("whist:game", JSON.stringify({ events: [] }));
		expect(loadSavedGame(storage)).toBeNull();
	});

	it("falls back to the default level for an unknown bot", () => {
		const storage = memoryStorage();
		saveGame(storage, gameEvents, DEFAULT_BOT_PLAN);
		const raw = JSON.parse(storage.getItem("whist:game") ?? "{}");
		raw.bots = { 1: "not-a-bot", 3: "tracker" };
		storage.setItem("whist:game", JSON.stringify(raw));
		expect(loadSavedGame(storage)?.bots).toEqual({
			...DEFAULT_BOT_PLAN,
			3: "tracker",
		});
	});

	it("removes the save when the game is empty", () => {
		const storage = memoryStorage();
		saveGame(storage, gameEvents, DEFAULT_BOT_PLAN);
		saveGame(storage, [], DEFAULT_BOT_PLAN);
		expect(storage.getItem("whist:game")).toBeNull();
	});
});
