import { DurableObject } from "cloudflare:workers";

// Stub until room state lands. Accepts WebSockets with the hibernation API and does nothing else yet.
export class GameRoom extends DurableObject {
	async fetch(request: Request): Promise<Response> {
		if (request.headers.get("Upgrade") !== "websocket") {
			return new Response("Expected websocket", { status: 426 });
		}
		const [client, server] = Object.values(new WebSocketPair());
		this.ctx.acceptWebSocket(server);
		return new Response(null, { status: 101, webSocket: client });
	}
}
