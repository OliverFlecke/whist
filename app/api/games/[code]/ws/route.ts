import { exports } from "cloudflare:workers";
import { isRoomCode } from "../../../../../src/worker/roomCode.js";

export async function GET(
	request: Request,
	{ params }: { params: Promise<{ code: string }> },
) {
	const code = (await params).code.toUpperCase();
	if (!isRoomCode(code)) {
		return Response.json({ error: "invalid_code" }, { status: 400 });
	}
	// vinext passes route handlers a wrapper, not a native Request, which the Durable Object stub rejects. Forward a native one.
	const upgrade = new Request(request.url, { headers: request.headers });
	return exports.GameRoom.get(exports.GameRoom.idFromName(code)).fetch(upgrade);
}
