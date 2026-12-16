// Room state: the preset, who holds each seat, and the engine game. No Cloudflare imports, so it runs under plain Vitest. GameRoom persists it.
import { dispatch, emptyGame, type Game, replay } from "../engine.js";
import { PRESETS, resolveConfig } from "../rules.js";
import type { Event, PresetName } from "../types.js";

export type Slot = {
	readonly token: string;
	readonly name: string;
	readonly isBot: boolean;
};

export type Room = {
	readonly preset: PresetName;
	readonly players: readonly (Slot | null)[]; // indexed by Seat
	readonly game: Game;
};

export function emptyRoom(preset: PresetName): Room {
	return {
		preset,
		players: [null, null, null, null],
		game: dispatch(emptyGame, {
			type: "startMatch",
			config: resolveConfig(preset),
		}),
	};
}

// Stores the events, not the derived state. decodeRoom rebuilds the state with replay().
export function encodeRoom(room: Room): string {
	return JSON.stringify({
		preset: room.preset,
		players: room.players,
		events: room.game.events,
	});
}

// Throws if the stored value does not have the shape encodeRoom writes.
export function decodeRoom(raw: string): Room {
	const data: unknown = JSON.parse(raw);
	if (!isRecord(data)) throw new Error("stored room is not an object");
	const { preset, players, events } = data;
	if (!isPresetName(preset))
		throw new Error("stored room has an unknown preset");
	if (
		!Array.isArray(players) ||
		players.length !== 4 ||
		!players.every(isSlotOrEmpty)
	)
		throw new Error("stored room has bad players");
	if (!Array.isArray(events) || !events.every(isEvent))
		throw new Error("stored room has bad events");
	return { preset, players, game: replay(events) };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null && !Array.isArray(v);
const isPresetName = (v: unknown): v is PresetName =>
	typeof v === "string" && Object.hasOwn(PRESETS, v);
const isSlot = (v: unknown): v is Slot =>
	isRecord(v) &&
	typeof v.token === "string" &&
	typeof v.name === "string" &&
	typeof v.isBot === "boolean";
const isSlotOrEmpty = (v: unknown): v is Slot | null => v === null || isSlot(v);
const EVENT_TYPES: readonly Event["type"][] = [
	"matchStarted",
	"handDealt",
	"cardPlayed",
	"handScored",
];
const isEvent = (v: unknown): v is Event =>
	isRecord(v) && EVENT_TYPES.some((type) => type === v.type);
