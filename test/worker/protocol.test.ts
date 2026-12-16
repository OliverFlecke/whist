import { describe, expect, it } from "vitest";
import {
	parseClientFrame,
	parseClientMessage,
} from "../../src/worker/protocol.js";

const card = { suit: "hearts", rank: 14 };

describe("parseClientMessage: family rules", () => {
	it("accepts bids, passes, trump choices and ending the game", () => {
		expect(parseClientMessage({ type: "bid", tricks: 9 })).toEqual({
			type: "bid",
			tricks: 9,
		});
		expect(parseClientMessage({ type: "pass" })).toEqual({ type: "pass" });
		expect(parseClientMessage({ type: "endGame" })).toEqual({
			type: "endGame",
		});
		expect(parseClientMessage({ type: "chooseTrump", suit: "hearts" })).toEqual(
			{
				type: "chooseTrump",
				suit: "hearts",
			},
		);
	});

	it("rejects a non-integer bid and an unknown suit", () => {
		expect(parseClientMessage({ type: "bid", tricks: "9" })).toBeNull();
		expect(
			parseClientMessage({ type: "chooseTrump", suit: "stars" }),
		).toBeNull();
	});
});

describe("parseClientMessage", () => {
	it.each<[string, unknown]>([
		["join", { type: "join", name: "Ada", token: "t-ada" }],
		[
			"join with a 20-character name",
			{ type: "join", name: "a".repeat(20), token: "t" },
		],
		[
			"join with a 64-character token",
			{ type: "join", name: "Ada", token: "t".repeat(64) },
		],
		["play", { type: "play", card }],
		[
			"play with the lowest rank",
			{ type: "play", card: { suit: "clubs", rank: 2 } },
		],
		["next", { type: "next" }],
		["leave", { type: "leave" }],
		["start", { type: "start" }],
	])("accepts %s", (_, raw) => {
		expect(parseClientMessage(raw)).toEqual(raw);
	});

	it("returns only the known fields", () => {
		expect(parseClientMessage({ type: "play", card, extra: "x" })).toEqual({
			type: "play",
			card,
		});
	});

	it.each<[string, unknown]>([
		["null", null],
		["a string", "join"],
		["an array", [{ type: "start" }]],
		["no type", { name: "Ada" }],
		["an unknown type", { type: "kick" }],
		["join without a name", { type: "join", token: "t" }],
		["join with an empty name", { type: "join", name: "", token: "t" }],
		[
			"join with a 21-character name",
			{ type: "join", name: "a".repeat(21), token: "t" },
		],
		["join with a non-string name", { type: "join", name: 7, token: "t" }],
		["join without a token", { type: "join", name: "Ada" }],
		["join with an empty token", { type: "join", name: "Ada", token: "" }],
		[
			"join with a 65-character token",
			{ type: "join", name: "Ada", token: "t".repeat(65) },
		],
		["play without a card", { type: "play" }],
		[
			"play with an unknown suit",
			{ type: "play", card: { suit: "stars", rank: 14 } },
		],
		["play with rank 1", { type: "play", card: { suit: "hearts", rank: 1 } }],
		["play with rank 15", { type: "play", card: { suit: "hearts", rank: 15 } }],
		[
			"play with a string rank",
			{ type: "play", card: { suit: "hearts", rank: "14" } },
		],
	])("rejects %s", (_, raw) => {
		expect(parseClientMessage(raw)).toBeNull();
	});
});

describe("parseClientFrame", () => {
	it("parses JSON text into a message", () => {
		expect(parseClientFrame('{"type":"start"}')).toEqual({ type: "start" });
	});

	it("returns null for text that is not JSON", () => {
		expect(parseClientFrame("{type:start")).toBeNull();
	});
});
