// Client room state and the pure helpers around the socket. No DOM or WebSocket here, so it runs under plain Vitest.
import type { Seat, View } from "../types.js";
import type { Lobby, ServerMessage } from "../worker/protocol.js";

export type MultiplayerState = {
	readonly status: "connecting" | "open" | "closed";
	readonly view: View | null; // last view from the server, kept across reconnects
	readonly error: string | null;
	readonly seat: Seat | null;
	readonly lobby: Lobby | null; // last lobby from the server
};

export type MultiplayerAction =
	| { type: "opened" }
	| { type: "closed" }
	| { type: "message"; message: ServerMessage };

export function initialMultiplayerState(): MultiplayerState {
	return {
		status: "connecting",
		view: null,
		error: null,
		seat: null,
		lobby: null,
	};
}

export function multiplayerReducer(
	state: MultiplayerState,
	action: MultiplayerAction,
): MultiplayerState {
	switch (action.type) {
		case "opened":
			return { ...state, status: "open" };
		case "closed":
			return { ...state, status: "closed" };
		case "message": {
			const { message } = action;
			switch (message.type) {
				case "view":
					return {
						...state,
						view: message.view,
						seat: message.view.seat,
						error: null,
					};
				case "lobby":
					return { ...state, lobby: message.lobby, error: null };
				case "error":
					return { ...state, error: message.message };
			}
		}
	}
}

// The name for the "Waiting for" line: the player on turn, when that player is a human whose socket is gone. Null when no one is on turn (hand over), the turn seat is empty, a bot, or connected.
export function waitingFor(lobby: Lobby, turn: Seat | null): string | null {
	if (turn === null) return null;
	const seat = lobby.seats[turn];
	if (!seat || seat.isBot || seat.connected) return null;
	return seat.name || "player";
}

// Validates a decoded server frame. Only the frame shape is checked: the view's contents are trusted, since the server built them.
export function parseServerMessage(raw: unknown): ServerMessage | null {
	if (!isRecord(raw)) return null;
	if (raw.type === "view" && isRecord(raw.view)) {
		return { type: "view", view: raw.view as View };
	}
	if (raw.type === "lobby" && isLobby(raw.lobby)) {
		return { type: "lobby", lobby: raw.lobby };
	}
	if (raw.type === "error" && typeof raw.message === "string") {
		return { type: "error", message: raw.message };
	}
	return null;
}

// A socket frame is JSON text. Anything that is not a JSON-encoded server message is null.
export function parseServerFrame(frame: unknown): ServerMessage | null {
	if (typeof frame !== "string") return null;
	try {
		return parseServerMessage(JSON.parse(frame));
	} catch {
		return null;
	}
}

const RECONNECT_BASE_MS = 500;
const RECONNECT_CAP_MS = 8000;

// Delay before reconnect attempt `attempt` (0 for the first retry after a drop): 500 ms, doubling, capped at 8 s.
export function nextDelay(attempt: number): number {
	return Math.min(RECONNECT_CAP_MS, RECONNECT_BASE_MS * 2 ** attempt);
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null && !Array.isArray(v);

const HOST_VALUES: readonly unknown[] = [null, 0, 1, 2, 3];
const isLobbySeat = (v: unknown): boolean =>
	v === null ||
	(isRecord(v) &&
		typeof v.name === "string" &&
		typeof v.isBot === "boolean" &&
		typeof v.connected === "boolean");
const isLobby = (v: unknown): v is Lobby =>
	isRecord(v) &&
	Array.isArray(v.seats) &&
	v.seats.length === 4 &&
	v.seats.every(isLobbySeat) &&
	HOST_VALUES.includes(v.host) &&
	typeof v.started === "boolean";
