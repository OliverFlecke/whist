import { describe, expect, it } from "vitest";
import { dispatch, emptyGame } from "../../src/engine.js";
import { resolveConfig } from "../../src/rules.js";
import type { Event } from "../../src/types.js";
import { loadSavedEvents, saveEvents } from "../../src/ui/savedGame.js";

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
	it("round-trips the events", () => {
		const storage = memoryStorage();
		saveEvents(storage, gameEvents);
		expect(loadSavedEvents(storage)).toEqual(gameEvents);
	});

	it("returns null when nothing is saved", () => {
		expect(loadSavedEvents(memoryStorage())).toBeNull();
	});

	it("ignores data that is not a playable game", () => {
		const storage = memoryStorage();
		storage.setItem("whist:game", "not json");
		expect(loadSavedEvents(storage)).toBeNull();
		storage.setItem("whist:game", JSON.stringify([{ type: "nonsense" }]));
		expect(loadSavedEvents(storage)).toBeNull();
		storage.setItem("whist:game", "[]");
		expect(loadSavedEvents(storage)).toBeNull();
	});

	it("removes the save when the game is empty", () => {
		const storage = memoryStorage();
		saveEvents(storage, gameEvents);
		saveEvents(storage, []);
		expect(storage.getItem("whist:game")).toBeNull();
	});
});
