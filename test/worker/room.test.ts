import { describe, expect, it } from "vitest";
import { dispatch, legalPlays, view } from "../../src/engine.js";
import { PRESETS } from "../../src/rules.js";
import type { Seat } from "../../src/types.js";
import {
	decodeRoom,
	emptyRoom,
	encodeRoom,
	type Room,
} from "../../src/worker/room.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3];

// Throws instead of asserting: keeps tests free of non-null assertions.
function must<T>(value: T | null | undefined): T {
	if (value === null || value === undefined)
		throw new Error("expected a value");
	return value;
}

// A room with two seated players, a dealt hand, and five cards played.
function playedRoom(): Room {
	const rng = () => 0.5;
	const started = emptyRoom("modern-short");
	let game = dispatch(started.game, { type: "dealHand" }, rng);
	for (let i = 0; i < 5; i++) {
		const hand = must(game.state?.hand);
		const seat = hand.turn;
		const card = must(legalPlays(hand, seat)[0]);
		game = dispatch(game, { type: "playCard", seat, card }, rng);
	}
	return {
		...started,
		players: [
			{ token: "t-ada", name: "Ada", isBot: false },
			{ token: "t-bot", name: "Bot", isBot: true },
			null,
			null,
		],
		game,
	};
}

describe("emptyRoom", () => {
	it("seats nobody and starts a match with the preset's config", () => {
		const room = emptyRoom("british-short");
		expect(room.preset).toBe("british-short");
		expect(room.players).toEqual([null, null, null, null]);
		expect(room.game.events).toEqual([
			{ type: "matchStarted", config: PRESETS["british-short"], dealer: 0 },
		]);
		expect(room.game.state?.config).toEqual(PRESETS["british-short"]);
	});
});

describe("encodeRoom and decodeRoom", () => {
	it("rebuilds the same game and per-seat views from the stored form", () => {
		const room = playedRoom();
		const decoded = decodeRoom(encodeRoom(room));
		expect(decoded.preset).toBe(room.preset);
		expect(decoded.players).toEqual(room.players);
		expect(decoded.game).toEqual(room.game);
		for (const seat of SEATS) {
			expect(view(must(decoded.game.state), seat)).toEqual(
				view(must(room.game.state), seat),
			);
		}
	});

	it("stores the preset, players and events, not the derived state", () => {
		const stored = JSON.parse(encodeRoom(playedRoom()));
		expect(Object.keys(stored)).toEqual(["preset", "players", "events"]);
	});

	it.each<
		[string, (stored: Record<string, unknown>) => Record<string, unknown>]
	>([
		["an unknown preset", (s) => ({ ...s, preset: "nope" })],
		[
			"a preset name inherited from Object",
			(s) => ({ ...s, preset: "toString" }),
		],
		["three seats", (s) => ({ ...s, players: [null, null, null] })],
		[
			"a slot without isBot",
			(s) => ({ ...s, players: [{ token: "t", name: "n" }, null, null, null] }),
		],
		["an unknown event type", (s) => ({ ...s, events: [{ type: "gone" }] })],
		["events that are not an array", (s) => ({ ...s, events: "events" })],
	])("rejects a stored room with %s", (_, change) => {
		const stored = JSON.parse(encodeRoom(playedRoom())) as Record<
			string,
			unknown
		>;
		expect(() => decodeRoom(JSON.stringify(change(stored)))).toThrow();
	});

	it("rejects stored text that is not an object", () => {
		expect(() => decodeRoom("[]")).toThrow();
	});
});
