import { DurableObject } from "cloudflare:workers";
import type { PresetName } from "../types.js";
import { decodeRoom, emptyRoom, encodeRoom, type Room } from "./room.js";

// Room state is read from SQLite on every call, not cached in a field, so it survives hibernation.
// Accepts WebSockets with the hibernation API. Messages are not handled until the protocol lands.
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
