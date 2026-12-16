import { DurableObject } from "cloudflare:workers";
import type { BotPlan } from "../bots.js";
import { view } from "../engine.js";
import type { PresetName, Seat } from "../types.js";
import { parseClientFrame, type ServerMessage } from "./protocol.js";
import {
	applyIntent,
	botStep,
	type Connection,
	decodeRoom,
	emptyRoom,
	encodeRoom,
	isBotTurn,
	lobbyOf,
	NO_CONNECTION,
	type Room,
	seatOf,
} from "./room.js";

// Pause before each bot move, so clients see the previous move first.
const BOT_DELAY_MS = 600;

// Room state is read from SQLite on every call, not cached in a field, so it survives hibernation.
// Accepts WebSockets with the hibernation API. Each text frame is a ClientMessage; applyIntent decides what it does.
export class GameRoom extends DurableObject {
	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		ctx.storage.sql.exec(
			"CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)",
		);
	}

	// Creates the room only if none exists yet.
	createRoom(preset: PresetName, bots: BotPlan): void {
		if (!this.loadRoom()) this.saveRoom(emptyRoom(preset, bots));
	}

	async fetch(request: Request): Promise<Response> {
		if (request.headers.get("Upgrade") !== "websocket") {
			return new Response("Expected websocket", { status: 426 });
		}
		const [client, server] = Object.values(new WebSocketPair());
		this.ctx.acceptWebSocket(server);
		return new Response(null, { status: 101, webSocket: client });
	}

	async webSocketMessage(
		ws: WebSocket,
		message: string | ArrayBuffer,
	): Promise<void> {
		const intent =
			typeof message === "string" ? parseClientFrame(message) : null;
		if (!intent) {
			this.send(ws, { type: "error", message: "invalid message" });
			return;
		}
		const room = this.loadRoom();
		if (!room) {
			this.send(ws, { type: "error", message: "room not found" });
			return;
		}
		const result = applyIntent(room, readConnection(ws), intent);
		if ("error" in result) {
			this.send(ws, { type: "error", message: result.error });
			return;
		}
		this.saveRoom(result.room);
		ws.serializeAttachment(result.connection);
		this.broadcastLobby(result.room);
		this.broadcastViews(result.room);
		await this.scheduleBotTurn(result.room);
	}

	// A closed socket frees nothing: its seat stays reserved by the slot's token, and a reconnect with that token reclaims it. Only the lobby changes, to show the seat as disconnected.
	async webSocketClose(ws: WebSocket): Promise<void> {
		const room = this.loadRoom();
		if (room) this.broadcastLobby(room, ws);
	}

	// One bot move per alarm. Each alarm plays a single card, broadcasts it, then schedules the next if a bot is still on turn.
	async alarm(): Promise<void> {
		const room = this.loadRoom();
		if (!room) return;
		const next = botStep(room, Math.random);
		if (!next) return;
		this.saveRoom(next);
		this.broadcastLobby(next);
		this.broadcastViews(next);
		await this.scheduleBotTurn(next);
	}

	// setAlarm replaces any alarm already set, so there is at most one pending bot move.
	private async scheduleBotTurn(room: Room): Promise<void> {
		if (isBotTurn(room)) {
			await this.ctx.storage.setAlarm(Date.now() + BOT_DELAY_MS);
		}
	}

	// leaving is a socket that is closing: it gets no message and holds no seat.
	private broadcastLobby(room: Room, leaving?: WebSocket): void {
		const sockets = this.ctx.getWebSockets().filter((s) => s !== leaving);
		const message: ServerMessage = {
			type: "lobby",
			lobby: lobbyOf(room, seatsHeldBy(room, sockets)),
		};
		for (const socket of sockets) this.send(socket, message);
	}

	private broadcastViews(room: Room): void {
		const match = room.game.state;
		if (!match) throw new Error("room has no match");
		for (const socket of this.ctx.getWebSockets()) {
			const seat = seatOf(room, readConnection(socket));
			if (seat !== null) {
				this.send(socket, { type: "view", view: view(match, seat) });
			}
		}
	}

	private send(ws: WebSocket, message: ServerMessage): void {
		ws.send(JSON.stringify(message));
	}

	private loadRoom(): Room | null {
		const [row] = this.ctx.storage.sql
			.exec<{ data: string }>("SELECT data FROM room WHERE id = 1")
			.toArray();
		return row ? decodeRoom(row.data) : null;
	}

	private saveRoom(room: Room): void {
		this.ctx.storage.sql.exec(
			"INSERT OR REPLACE INTO room (id, data) VALUES (1, ?)",
			encodeRoom(room),
		);
	}
}

// Null attachment means the socket has not joined yet.
const readConnection = (ws: WebSocket): Connection =>
	(ws.deserializeAttachment() as Connection | null) ?? NO_CONNECTION;

// The seats that a live socket holds. A socket holds a seat only while its token still matches the slot.
const seatsHeldBy = (room: Room, sockets: readonly WebSocket[]): Set<Seat> => {
	const seats = new Set<Seat>();
	for (const socket of sockets) {
		const seat = seatOf(room, readConnection(socket));
		if (seat !== null) seats.add(seat);
	}
	return seats;
};
