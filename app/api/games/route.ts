import { newRoomCode } from "../../../src/worker/roomCode.js";

export function POST() {
	return Response.json({ code: newRoomCode() }, { status: 201 });
}
