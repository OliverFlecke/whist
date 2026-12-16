// Room state: the preset, who holds each seat, and the engine game. No Cloudflare imports, so it runs under plain Vitest. GameRoom persists it.
import {
	BOTS,
	type BotPlan,
	botCommand,
	DEFAULT_BOT_PLAN,
	parseBotPlan,
} from "../bots.js";
import { dispatch, emptyGame, type Game, replay } from "../engine.js";
import { PRESETS, resolveConfig } from "../rules.js";
import type { Command, Event, Match, PresetName, Seat } from "../types.js";
import type { ClientMessage, Lobby } from "./protocol.js";

export type Slot = {
	readonly token: string;
	readonly name: string;
	readonly isBot: boolean;
};

export type Room = {
	readonly preset: PresetName;
	readonly bots: BotPlan; // the level each bot seat plays
	readonly players: readonly (Slot | null)[]; // indexed by Seat
	readonly game: Game;
};

export function emptyRoom(
	preset: PresetName,
	bots: BotPlan = DEFAULT_BOT_PLAN,
): Room {
	return {
		preset,
		bots,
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
		bots: room.bots,
		players: room.players,
		events: room.game.events,
	});
}

// Throws if the stored value does not have the shape encodeRoom writes.
export function decodeRoom(raw: string): Room {
	const data: unknown = JSON.parse(raw);
	if (!isRecord(data)) throw new Error("stored room is not an object");
	const { preset, players, events, bots } = data;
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
	return { preset, bots: parseBotPlan(bots), players, game: replay(events) };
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

// What a socket carries across hibernation: the token it joined with and the seat it took.
export type Connection = {
	readonly token: string | null;
	readonly seat: Seat | null;
};
export const NO_CONNECTION: Connection = { token: null, seat: null };

const SEATS: readonly Seat[] = [0, 1, 2, 3];

// A bot seat has an empty token. parseClientMessage rejects empty tokens, so no socket can match a bot seat.
const BOT: Slot = { token: "", name: "Bot", isBot: true };

// A seat counts only while its slot still holds the connection's token. A seat freed by leave, or taken by someone else, is not this connection's.
export function seatOf(room: Room, connection: Connection): Seat | null {
	const { token, seat } = connection;
	if (token === null || seat === null) return null;
	return room.players[seat]?.token === token ? seat : null;
}

export type Outcome =
	| { readonly room: Room; readonly connection: Connection }
	| { readonly error: string };

const NOT_SEATED: Outcome = { error: "join the room first" };

// Applies one client intent. Pure: returns the new room and connection, or the error for the sender. On error nothing changes.
export function applyIntent(
	room: Room,
	connection: Connection,
	intent: ClientMessage,
	rng: () => number = Math.random,
): Outcome {
	const seat = seatOf(room, connection);
	switch (intent.type) {
		case "join":
			return seat === null ? join(room, intent) : { error: "already joined" };
		case "start":
			return seat === null || seat !== hostOf(room)
				? { error: "only the host can start" }
				: startWithBots(room, connection, rng);
		case "next":
			return seat === null
				? NOT_SEATED
				: step(room, connection, { type: "dealHand" }, rng);
		case "play":
			return seat === null
				? NOT_SEATED
				: step(
						room,
						connection,
						{ type: "playCard", seat, card: intent.card },
						rng,
					);
		case "bid":
			return seat === null
				? NOT_SEATED
				: step(
						room,
						connection,
						{ type: "bid", seat, tricks: intent.tricks },
						rng,
					);
		case "pass":
			return seat === null
				? NOT_SEATED
				: step(room, connection, { type: "pass", seat }, rng);
		case "chooseTrump":
			return seat === null
				? NOT_SEATED
				: step(
						room,
						connection,
						{ type: "chooseTrump", seat, suit: intent.suit },
						rng,
					);
		case "endGame":
			return seat === null
				? NOT_SEATED
				: step(room, connection, { type: "endGame" }, rng);
		case "leave":
			return seat === null
				? NOT_SEATED
				: {
						room: { ...room, players: withSeat(room.players, seat, null) },
						connection: { token: connection.token, seat: null },
					};
	}
}

// The host is the seat of the lowest occupied slot.
const hostOf = (room: Room): Seat | undefined =>
	SEATS.find((s) => room.players[s]);

// Family rules have no target, so the game ends by hand, but never on a tie.
const endable = (m: Match | null): boolean =>
	m !== null &&
	m.hand === null &&
	m.winner === null &&
	m.config.target === null &&
	m.points[0] !== m.points[1];

// What every socket may see before the match starts. Names, bot flags and connection only, never tokens. connectedSeats are the seats a live socket holds.
export function lobbyOf(room: Room, connectedSeats: ReadonlySet<Seat>): Lobby {
	return {
		seats: SEATS.map((seat) => {
			const p = room.players[seat];
			return p
				? { name: p.name, isBot: p.isBot, connected: connectedSeats.has(seat) }
				: null;
		}),
		host: hostOf(room) ?? null,
		started: room.game.events.some((e) => e.type === "handDealt"),
		endable: endable(room.game.state),
	};
}

// A token keeps its seat, even after start. Otherwise it takes an empty seat. A bot seat is not empty, so a new token is refused rather than taking it.
function join(
	room: Room,
	{ name, token }: Extract<ClientMessage, { type: "join" }>,
): Outcome {
	const held = SEATS.find((s) => room.players[s]?.token === token);
	const seat = held ?? SEATS.find((s) => !room.players[s]);
	if (seat === undefined) return { error: "room is full" };
	const slot: Slot = { token, name, isBot: false };
	return {
		room: { ...room, players: withSeat(room.players, seat, slot) },
		connection: { token, seat },
	};
}

// Fills every empty seat with a bot, then deals. Needs at least one human seated.
function startWithBots(
	room: Room,
	connection: Connection,
	rng: () => number,
): Outcome {
	if (!room.players.some((p) => p !== null && !p.isBot))
		return { error: "need at least one player" };
	const players = room.players.map((p) => p ?? BOT);
	return step({ ...room, players }, connection, { type: "dealHand" }, rng);
}

// The engine throws on a rejected command. Turn that into an error so the caller saves nothing.
function step(
	room: Room,
	connection: Connection,
	command: Command,
	rng: () => number,
): Outcome {
	try {
		return {
			room: { ...room, game: dispatch(room.game, command, rng) },
			connection,
		};
	} catch (err) {
		return { error: err instanceof Error ? err.message : "invalid move" };
	}
}

const withSeat = (
	players: Room["players"],
	seat: Seat,
	slot: Slot | null,
): Room["players"] => players.map((p, i) => (i === seat ? slot : p));

// True when the engine is waiting on a bot: a hand in progress, no winner, and a bot seat to play.
export function isBotTurn(room: Room): boolean {
	const match = room.game.state;
	return (
		match !== null &&
		match.winner === null &&
		match.hand !== null &&
		room.players[match.hand.turn]?.isBot === true
	);
}

// Plays the bot on turn one card. Null when no bot is on turn, or when the engine refuses the play; the room is unchanged then.
export function botStep(room: Room, rng: () => number): Room | null {
	const match = room.game.state;
	const hand = match?.hand;
	if (!match || !hand || !isBotTurn(room)) return null;
	try {
		const command = botCommand(
			match,
			hand.turn,
			BOTS[room.bots[hand.turn]],
			rng,
		);
		return {
			...room,
			game: dispatch(room.game, command, rng),
		};
	} catch {
		return null;
	}
}
