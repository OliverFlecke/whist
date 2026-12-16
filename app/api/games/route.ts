import { exports } from "cloudflare:workers";
import { parseBotPlan } from "../../../src/bots.js";
import { PRESETS } from "../../../src/rules.js";
import type { PresetName } from "../../../src/types.js";
import { newRoomCode } from "../../../src/worker/roomCode.js";

const isPreset = (name: unknown): name is PresetName =>
	typeof name === "string" && Object.hasOwn(PRESETS, name);

export async function POST(request: Request) {
	const body: unknown = await request.json().catch(() => null);
	const preset =
		typeof body === "object" && body !== null && "preset" in body
			? body.preset
			: null;
	if (!isPreset(preset))
		return Response.json({ error: "invalid_preset" }, { status: 400 });
	const bots = parseBotPlan(
		typeof body === "object" && body !== null && "bots" in body
			? body.bots
			: null,
	);
	const code = newRoomCode();
	await exports.GameRoom.get(exports.GameRoom.idFromName(code)).createRoom(
		preset,
		bots,
	);
	return Response.json({ code }, { status: 201 });
}
