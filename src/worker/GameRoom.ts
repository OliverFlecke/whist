import { DurableObject } from "cloudflare:workers";
import { view } from "../engine.js";
import type { PresetName } from "../types.js";
import { parseClientFrame, type ServerMessage } from "./protocol.js";
import {
	applyIntent,
	type Connection,
	decodeRoom,
	emptyRoom,
	encodeRoom,
	NO_CONNECTION,
	type Room,
	seatOf,
} from "./room.js";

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
	createRoom(preset: PresetName): void {
		if (!this.loadRoom()) this.saveRoom(emptyRoom(preset));
	}

	async fetch(request: Request): Promise<Response> {
		if (request.headers.get("Upgrade") !== "websocket") {
			return new Response("Expected websocket", { status: 426 });
		}
		const [client, server] = Object.values(new WebSocketPair());
		this.ctx.acceptWebSocket(server);
		return new Response(null, { status: 101, webSocket: client });
	}

	webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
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
		this.broadcastViews(result.room);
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
