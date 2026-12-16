// Messages between a client and a GameRoom socket. No Cloudflare imports, so it runs under plain Vitest.
import { type Card, RANKS, type Seat, SUITS, type View } from "../types.js";

export type ClientMessage =
	| { readonly type: "join"; readonly name: string; readonly token: string }
	| { readonly type: "play"; readonly card: Card }
	| { readonly type: "next" }
	| { readonly type: "leave" }
	| { readonly type: "start" };

// Who holds each seat, by name, bot flag and whether a live socket holds it. Sent to every socket, so it must never carry a token. Bots have no socket, so connected is false for them.
export type LobbySeat = {
	readonly name: string;
	readonly isBot: boolean;
	readonly connected: boolean;
};
export type Lobby = {
	readonly seats: readonly (LobbySeat | null)[]; // indexed by Seat
	readonly host: Seat | null;
	readonly started: boolean; // true once a hand has been dealt
};

export type ServerMessage =
	| { readonly type: "view"; readonly view: View }
	| { readonly type: "lobby"; readonly lobby: Lobby }
	| { readonly type: "error"; readonly message: string };

const NAME_MAX = 20;
const TOKEN_MAX = 64;

// Validates the shape of untrusted input. Returns a fresh message holding only the known fields, or null.
export function parseClientMessage(raw: unknown): ClientMessage | null {
	if (!isRecord(raw)) return null;
	const { type } = raw;
	if (type === "join") {
		const { name, token } = raw;
		return isBoundedText(name, NAME_MAX) && isBoundedText(token, TOKEN_MAX)
			? { type: "join", name, token }
			: null;
	}
	if (type === "play") {
		const card = parseCard(raw.card);
		return card ? { type: "play", card } : null;
	}
	if (type === "next" || type === "leave" || type === "start") return { type };
	return null;
}

// A frame is JSON text. Anything that does not parse is null.
export function parseClientFrame(frame: string): ClientMessage | null {
	try {
		return parseClientMessage(JSON.parse(frame));
	} catch {
		return null;
	}
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null && !Array.isArray(v);

// Length counts characters, not UTF-16 code units, so an emoji is one character.
const isBoundedText = (v: unknown, max: number): v is string =>
	typeof v === "string" && [...v].length >= 1 && [...v].length <= max;

function parseCard(v: unknown): Card | null {
	if (!isRecord(v)) return null;
	const suit = SUITS.find((s) => s === v.suit);
	const rank = RANKS.find((r) => r === v.rank);
	return suit && rank ? { suit, rank } : null;
}
