import { afterEach, describe, expect, it, vi } from "vitest";
import { isRoomCode, newRoomCode } from "../../src/worker/roomCode.js";

const ROOM_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

afterEach(() => {
	vi.restoreAllMocks();
});

describe("newRoomCode", () => {
	it("returns 4 characters from the room alphabet", () => {
		for (let i = 0; i < 200; i++) {
			expect(newRoomCode()).toMatch(ROOM_CODE_PATTERN);
		}
	});

	it("varies between calls", () => {
		const codes = new Set(Array.from({ length: 100 }, () => newRoomCode()));
		expect(codes.size).toBeGreaterThan(95);
	});

	it("skips random bytes that would bias the alphabet", () => {
		// 255 is above the unbiased limit (248), so it is rejected. The next bytes map to B, C, D, E.
		const bytes = [255, 1, 2, 3, 4];
		vi.spyOn(crypto, "getRandomValues").mockImplementation(((
			array: Uint8Array,
		) => {
			for (let i = 0; i < array.length; i++) array[i] = bytes.shift() ?? 0;
			return array;
		}) as typeof crypto.getRandomValues);
		expect(newRoomCode()).toBe("BCDE");
	});
});

describe("isRoomCode", () => {
	it.each(["ABCD", "2345", "XY7K"])("accepts %s", (code) => {
		expect(isRoomCode(code)).toBe(true);
	});

	it.each([
		["too short", "ABC"],
		["too long", "ABCDE"],
		["empty", ""],
		["lowercase", "abcd"],
		["ambiguous 1", "ABC1"],
		["ambiguous 0", "ABC0"],
		["ambiguous I", "ABCI"],
		["ambiguous L", "ABCL"],
		["ambiguous O", "ABCO"],
		["space", "AB CD"],
		["punctuation", "AB-D"],
	])("rejects %s", (_, code) => {
		expect(isRoomCode(code)).toBe(false);
	});
});
