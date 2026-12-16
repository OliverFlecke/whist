import { describe, expect, it } from "vitest";
import {
	initialMultiplayerState,
	type MultiplayerAction,
	type MultiplayerState,
	multiplayerReducer,
	nextDelay,
	parseServerFrame,
	parseServerMessage,
	waitingFor,
} from "../../src/multiplayer/reducer.js";
import { fixtureView } from "../../src/ui/fixture.js";
import type { Lobby } from "../../src/worker/protocol.js";

const view = fixtureView();
const seat2View = { ...fixtureView(), seat: 2 as const };
const lobby = {
	seats: [
		{ name: "Ada", isBot: false, connected: true },
		null,
		{ name: "Bot", isBot: true, connected: false },
		null,
	],
	host: 0 as const,
	started: false,
	endable: false,
};

function run(
	state: MultiplayerState,
	...actions: MultiplayerAction[]
): MultiplayerState {
	return actions.reduce(multiplayerReducer, state);
}

describe("multiplayerReducer", () => {
	it("starts connecting with no view, error or seat", () => {
		expect(initialMultiplayerState()).toEqual({
			status: "connecting",
			view: null,
			error: null,
			seat: null,
			lobby: null,
		});
	});

	it("marks the socket open on opened", () => {
		expect(run(initialMultiplayerState(), { type: "opened" }).status).toBe(
			"open",
		);
	});

	it("marks the socket closed on closed and keeps the last view and seat", () => {
		const state = run(
			initialMultiplayerState(),
			{ type: "opened" },
			{ type: "message", message: { type: "view", view } },
			{ type: "closed" },
		);
		expect(state.status).toBe("closed");
		expect(state.view).toBe(view);
		expect(state.seat).toBe(0);
	});

	it("stores a view, takes the seat from it and clears the error", () => {
		const state = run(
			initialMultiplayerState(),
			{ type: "message", message: { type: "error", message: "invalid move" } },
			{ type: "message", message: { type: "view", view: seat2View } },
		);
		expect(state.view).toBe(seat2View);
		expect(state.seat).toBe(2);
		expect(state.error).toBeNull();
	});

	it("stores a lobby and keeps the view and seat", () => {
		const state = run(
			initialMultiplayerState(),
			{ type: "message", message: { type: "view", view } },
			{ type: "message", message: { type: "lobby", lobby } },
		);
		expect(state.lobby).toBe(lobby);
		expect(state.view).toBe(view);
		expect(state.seat).toBe(0);
	});

	it("stores an error and keeps the last view", () => {
		const state = run(
			initialMultiplayerState(),
			{ type: "message", message: { type: "view", view } },
			{ type: "message", message: { type: "error", message: "not your turn" } },
		);
		expect(state.error).toBe("not your turn");
		expect(state.view).toBe(view);
		expect(state.seat).toBe(0);
	});
});

describe("parseServerMessage", () => {
	it.each<[string, unknown]>([
		["a view frame", { type: "view", view }],
		["an error frame", { type: "error", message: "room not found" }],
		["a lobby frame", { type: "lobby", lobby }],
		[
			"a lobby frame with a started match",
			{ type: "lobby", lobby: { ...lobby, host: null, started: true } },
		],
	])("accepts %s", (_, raw) => {
		expect(parseServerMessage(raw)).toEqual(raw);
	});

	it.each<[string, unknown]>([
		["an unknown type", { type: "joined", playerId: "x" }],
		["a state frame", { type: "state", room: {} }],
		["a view frame without a view", { type: "view" }],
		["a view frame whose view is null", { type: "view", view: null }],
		["a view frame whose view is an array", { type: "view", view: [] }],
		["an error frame without a message", { type: "error" }],
		["an error frame with a non-string message", { type: "error", message: 3 }],
		["a lobby frame without a lobby", { type: "lobby" }],
		[
			"a lobby frame with three seats",
			{ type: "lobby", lobby: { ...lobby, seats: [null, null, null] } },
		],
		[
			"a lobby seat without isBot",
			{
				type: "lobby",
				lobby: {
					...lobby,
					seats: [{ name: "Ada", connected: true }, null, null, null],
				},
			},
		],
		[
			"a lobby seat without connected",
			{
				type: "lobby",
				lobby: {
					...lobby,
					seats: [{ name: "Ada", isBot: false }, null, null, null],
				},
			},
		],
		[
			"a lobby with a host out of range",
			{ type: "lobby", lobby: { ...lobby, host: 4 } },
		],
		[
			"a lobby without a started flag",
			{ type: "lobby", lobby: { seats: lobby.seats, host: 0 } },
		],
		["null", null],
		["a string", "view"],
		["a number", 42],
		["an array", []],
		["undefined", undefined],
	])("rejects %s", (_, raw) => {
		expect(parseServerMessage(raw)).toBeNull();
	});
});

describe("parseServerFrame", () => {
	it("parses a JSON view frame", () => {
		expect(
			parseServerFrame(JSON.stringify({ type: "error", message: "bad" })),
		).toEqual({ type: "error", message: "bad" });
	});

	it("returns null for text that is not JSON", () => {
		expect(parseServerFrame("{not json")).toBeNull();
	});

	it("returns null for binary or other non-string frames", () => {
		expect(parseServerFrame(new ArrayBuffer(4))).toBeNull();
		expect(parseServerFrame(undefined)).toBeNull();
	});
});

describe("nextDelay", () => {
	it.each([
		[0, 500],
		[1, 1000],
		[2, 2000],
		[3, 4000],
		[4, 8000],
		[5, 8000],
		[50, 8000],
	])("returns the delay for attempt %i as %i ms", (attempt, ms) => {
		expect(nextDelay(attempt)).toBe(ms);
	});
});

describe("waitingFor", () => {
	const seatedLobby = (seats: Lobby["seats"]): Lobby => ({
		seats,
		host: 0,
		started: true,
		endable: false,
	});
	const ada = { name: "Ada", isBot: false, connected: false };

	it("returns the name of a disconnected human on turn", () => {
		const lobby = seatedLobby([ada, null, null, null]);
		expect(waitingFor(lobby, 0)).toBe("Ada");
	});

	it("returns null for a connected human on turn", () => {
		const lobby = seatedLobby([{ ...ada, connected: true }, null, null, null]);
		expect(waitingFor(lobby, 0)).toBeNull();
	});

	it("returns null for a bot on turn", () => {
		const bot = { name: "Bot", isBot: true, connected: false };
		expect(waitingFor(seatedLobby([null, bot, null, null]), 1)).toBeNull();
	});

	it("returns null when no one is on turn", () => {
		expect(waitingFor(seatedLobby([ada, null, null, null]), null)).toBeNull();
	});

	it("looks only at the seat on turn, not at other disconnected humans", () => {
		const bo = { name: "Bo", isBot: false, connected: true };
		expect(waitingFor(seatedLobby([ada, null, bo, null]), 2)).toBeNull();
	});

	it("uses 'player' when the disconnected human has no name", () => {
		const lobby = seatedLobby([{ ...ada, name: "" }, null, null, null]);
		expect(waitingFor(lobby, 0)).toBe("player");
	});
});
