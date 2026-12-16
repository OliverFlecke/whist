import { describe, expect, it } from "vitest";
import { dispatch, legalPlays, makeDeck, view } from "../../src/engine.js";
import { PRESETS } from "../../src/rules.js";
import type { Card, Seat } from "../../src/types.js";
import type { ClientMessage } from "../../src/worker/protocol.js";
import {
	applyIntent,
	botStep,
	type Connection,
	decodeRoom,
	emptyRoom,
	encodeRoom,
	lobbyOf,
	NO_CONNECTION,
	type Outcome,
	type Room,
	seatOf,
} from "../../src/worker/room.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3];

// Throws instead of asserting: keeps tests free of non-null assertions.
function must<T>(value: T | null | undefined): T {
	if (value === null || value === undefined)
		throw new Error("expected a value");
	return value;
}

// A room with two seated players, a dealt hand, and five cards played.
function playedRoom(): Room {
	const rng = () => 0.5;
	const started = emptyRoom("modern-short");
	let game = dispatch(started.game, { type: "dealHand" }, rng);
	for (let i = 0; i < 5; i++) {
		const hand = must(game.state?.hand);
		const seat = hand.turn;
		const card = must(legalPlays(hand, seat)[0]);
		game = dispatch(game, { type: "playCard", seat, card }, rng);
	}
	return {
		...started,
		players: [
			{ token: "t-ada", name: "Ada", isBot: false },
			{ token: "t-bot", name: "Bot", isBot: true },
			null,
			null,
		],
		game,
	};
}

describe("emptyRoom", () => {
	it("seats nobody and starts a match with the preset's config", () => {
		const room = emptyRoom("british-short");
		expect(room.preset).toBe("british-short");
		expect(room.players).toEqual([null, null, null, null]);
		expect(room.game.events).toEqual([
			{ type: "matchStarted", config: PRESETS["british-short"], dealer: 0 },
		]);
		expect(room.game.state?.config).toEqual(PRESETS["british-short"]);
	});
});

describe("encodeRoom and decodeRoom", () => {
	it("keeps the bot level of each seat", () => {
		const bots = {
			0: "heuristic",
			1: "search",
			2: "cautious",
			3: "tracker",
		} as const;
		const room = emptyRoom("modern-short", bots);
		expect(decodeRoom(encodeRoom(room)).bots).toEqual(bots);
	});

	it("rebuilds the same game and per-seat views from the stored form", () => {
		const room = playedRoom();
		const decoded = decodeRoom(encodeRoom(room));
		expect(decoded.preset).toBe(room.preset);
		expect(decoded.players).toEqual(room.players);
		expect(decoded.game).toEqual(room.game);
		for (const seat of SEATS) {
			expect(view(must(decoded.game.state), seat)).toEqual(
				view(must(room.game.state), seat),
			);
		}
	});

	it("stores the preset, players and events, not the derived state", () => {
		const stored = JSON.parse(encodeRoom(playedRoom()));
		expect(Object.keys(stored)).toEqual([
			"preset",
			"bots",
			"players",
			"events",
		]);
	});

	it.each<
		[string, (stored: Record<string, unknown>) => Record<string, unknown>]
	>([
		["an unknown preset", (s) => ({ ...s, preset: "nope" })],
		[
			"a preset name inherited from Object",
			(s) => ({ ...s, preset: "toString" }),
		],
		["three seats", (s) => ({ ...s, players: [null, null, null] })],
		[
			"a slot without isBot",
			(s) => ({ ...s, players: [{ token: "t", name: "n" }, null, null, null] }),
		],
		["an unknown event type", (s) => ({ ...s, events: [{ type: "gone" }] })],
		["events that are not an array", (s) => ({ ...s, events: "events" })],
	])("rejects a stored room with %s", (_, change) => {
		const stored = JSON.parse(encodeRoom(playedRoom())) as Record<
			string,
			unknown
		>;
		expect(() => decodeRoom(JSON.stringify(change(stored)))).toThrow();
	});

	it("rejects stored text that is not an object", () => {
		expect(() => decodeRoom("[]")).toThrow();
	});
});

// Seeded (mulberry32), so every shuffle in these tests repeats exactly.
function seededRng(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// Throws on an error outcome so tests can read the new room without narrowing.
function ok(outcome: Outcome): Extract<Outcome, { room: Room }> {
	if ("error" in outcome) throw new Error(outcome.error);
	return outcome;
}

function errorOf(outcome: Outcome): string {
	if (!("error" in outcome)) throw new Error("expected an error");
	return outcome.error;
}

// Four humans in seats 0–3. Seat n holds token t<n>.
function fullRoom(): Room {
	return {
		...emptyRoom("modern-short"),
		players: SEATS.map((seat) => ({
			token: `t${seat}`,
			name: `P${seat}`,
			isBot: false,
		})),
	};
}

// One human in seat 0 (token t0), seats 1–3 empty.
function oneHumanRoom(): Room {
	return {
		...emptyRoom("modern-short"),
		players: [{ token: "t0", name: "P0", isBot: false }, null, null, null],
	};
}

const BOT_SLOT = { token: "", name: "Bot", isBot: true };

const connectionOf = (seat: Seat): Connection => ({ token: `t${seat}`, seat });

// Starts the match with the host (seat 0) and returns the room with a hand dealt.
function startedRoom(rng: () => number): Room {
	return ok(applyIntent(fullRoom(), connectionOf(0), { type: "start" }, rng))
		.room;
}

// Plays every card of the current hand, each seat playing its first legal card.
function playOutHand(room: Room, rng: () => number): Room {
	let current = room;
	while (current.game.state?.hand) {
		const hand = current.game.state.hand;
		const card = must(legalPlays(hand, hand.turn)[0]);
		current = ok(
			applyIntent(
				current,
				connectionOf(hand.turn),
				{ type: "play", card },
				rng,
			),
		).room;
	}
	return current;
}

describe("seatOf", () => {
	it("returns the seat while the slot still holds the token", () => {
		expect(seatOf(fullRoom(), connectionOf(2))).toBe(2);
	});

	it("returns null once the slot is empty or holds another token", () => {
		const left = { ...fullRoom(), players: [null, null, null, null] as const };
		expect(seatOf(left, connectionOf(2))).toBeNull();
		expect(seatOf(fullRoom(), { token: "t-old", seat: 0 })).toBeNull();
	});

	it("returns null for a connection that has not joined", () => {
		expect(seatOf(fullRoom(), NO_CONNECTION)).toBeNull();
	});
});

describe("applyIntent: join", () => {
	it("seats a new token in the first empty seat", () => {
		const first = ok(
			applyIntent(emptyRoom("modern-short"), NO_CONNECTION, {
				type: "join",
				name: "Ada",
				token: "t-ada",
			}),
		);
		expect(first.connection).toEqual({ token: "t-ada", seat: 0 });
		expect(first.room.players).toEqual([
			{ token: "t-ada", name: "Ada", isBot: false },
			null,
			null,
			null,
		]);

		const second = ok(
			applyIntent(first.room, NO_CONNECTION, {
				type: "join",
				name: "Bo",
				token: "t-bo",
			}),
		);
		expect(second.connection).toEqual({ token: "t-bo", seat: 1 });
	});

	it("gives a token back the seat it already holds", () => {
		const room: Room = {
			...emptyRoom("modern-short"),
			players: [
				null,
				{ token: "t-bo", name: "Bo", isBot: false },
				{ token: "t-ada", name: "Ada", isBot: false },
				null,
			],
		};
		const back = ok(
			applyIntent(room, NO_CONNECTION, {
				type: "join",
				name: "Ada again",
				token: "t-ada",
			}),
		);
		expect(back.connection).toEqual({ token: "t-ada", seat: 2 });
		expect(back.room.players[0]).toBeNull();
		expect(back.room.players[2]).toEqual({
			token: "t-ada",
			name: "Ada again",
			isBot: false,
		});
	});

	it("refuses a new token when all four seats are taken", () => {
		expect(
			errorOf(
				applyIntent(fullRoom(), NO_CONNECTION, {
					type: "join",
					name: "Eve",
					token: "t-eve",
				}),
			),
		).toBe("room is full");
	});

	it("refuses a join from a socket that already has a seat", () => {
		expect(
			errorOf(
				applyIntent(fullRoom(), connectionOf(0), {
					type: "join",
					name: "P0",
					token: "t0",
				}),
			),
		).toBe("already joined");
	});

	it("treats a seat taken by another token as no seat, so the socket can join again", () => {
		const room: Room = {
			...fullRoom(),
			players: [
				{ token: "t0", name: "P0", isBot: false },
				{ token: "t1", name: "P1", isBot: false },
				{ token: "t2", name: "P2", isBot: false },
				null,
			],
		};
		// This socket last held seat 0 as t-old. Seat 0 now belongs to t0, so the socket has no seat.
		const joined = ok(
			applyIntent(
				room,
				{ token: "t-old", seat: 0 },
				{
					type: "join",
					name: "Old",
					token: "t-old",
				},
			),
		);
		expect(joined.connection).toEqual({ token: "t-old", seat: 3 });
	});
});

describe("applyIntent: play", () => {
	it("refuses a play from a seat that is not on turn", () => {
		const room = startedRoom(seededRng(1));
		const turn = must(room.game.state?.hand?.turn);
		const notTurn = ((turn + 2) % 4) as Seat;
		const card = must(room.game.state?.hand?.hands[notTurn][0]);
		expect(
			errorOf(
				applyIntent(
					room,
					connectionOf(notTurn),
					{ type: "play", card },
					seededRng(1),
				),
			),
		).toMatch(/turn/);
	});

	it("applies a legal play", () => {
		const rng = seededRng(2);
		const room = startedRoom(rng);
		const hand = must(room.game.state?.hand);
		const card = must(legalPlays(hand, hand.turn)[0]);
		const after = ok(
			applyIntent(room, connectionOf(hand.turn), { type: "play", card }, rng),
		).room;
		const next = must(after.game.state?.hand);
		expect(next.trick).toEqual([{ seat: hand.turn, card }]);
		expect(next.turn).toBe((hand.turn + 1) % 4);
		expect(after.game.events.at(-1)).toEqual({
			type: "cardPlayed",
			seat: hand.turn,
			card,
		});
	});

	it("refuses a card not in the hand and leaves the room unchanged", () => {
		const rng = seededRng(3);
		const room = startedRoom(rng);
		const hand = must(room.game.state?.hand);
		const notHeld = must(
			makeDeck().find(
				(c: Card) =>
					!hand.hands[hand.turn].some(
						(h) => h.suit === c.suit && h.rank === c.rank,
					),
			),
		);
		const eventsBefore = room.game.events.length;
		expect(
			errorOf(
				applyIntent(
					room,
					connectionOf(hand.turn),
					{ type: "play", card: notHeld },
					rng,
				),
			),
		).toBe("card not in hand");
		expect(room.game.events).toHaveLength(eventsBefore);
	});
});

describe("applyIntent: start", () => {
	it("refuses start from a seat that is not the host", () => {
		expect(
			errorOf(applyIntent(fullRoom(), connectionOf(1), { type: "start" })),
		).toBe("only the host can start");
	});

	it("refuses start from a socket with no seat", () => {
		expect(
			errorOf(applyIntent(fullRoom(), NO_CONNECTION, { type: "start" })),
		).toBe("only the host can start");
	});

	it("makes the lowest occupied seat the host", () => {
		const room: Room = {
			...emptyRoom("modern-short"),
			players: [
				null,
				{ token: "t1", name: "P1", isBot: false },
				{ token: "t2", name: "P2", isBot: false },
				null,
			],
		};
		expect(errorOf(applyIntent(room, connectionOf(2), { type: "start" }))).toBe(
			"only the host can start",
		);
		const started = ok(
			applyIntent(room, connectionOf(1), { type: "start" }, seededRng(4)),
		).room;
		expect(started.game.state?.hand).not.toBeNull();
	});

	it("lets the host start, dealing a hand to the first seat's left", () => {
		const started = startedRoom(seededRng(5));
		const hand = must(started.game.state?.hand);
		expect(started.game.events.at(-1)?.type).toBe("handDealt");
		expect(hand.turn).toBe(1);
		expect(Object.values(hand.hands).map((h) => h.length)).toEqual([
			13, 13, 13, 13,
		]);
	});

	it("fills the empty seats with bots and deals a full hand", () => {
		const started = ok(
			applyIntent(
				oneHumanRoom(),
				connectionOf(0),
				{ type: "start" },
				seededRng(13),
			),
		).room;
		expect(started.players).toEqual([
			{ token: "t0", name: "P0", isBot: false },
			BOT_SLOT,
			BOT_SLOT,
			BOT_SLOT,
		]);
		const hands = Object.values(must(started.game.state?.hand).hands);
		expect(hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
		expect(new Set(hands.flat().map((c) => `${c.suit}${c.rank}`)).size).toBe(
			52,
		);
	});

	it("refuses start when no human is seated", () => {
		// Not reachable from a real socket: the host must hold a seat, and no socket holds a bot seat. A forged connection with the bot's empty token reaches the guard.
		const bots: Room = {
			...emptyRoom("modern-short"),
			players: [BOT_SLOT, BOT_SLOT, BOT_SLOT, BOT_SLOT],
		};
		expect(
			errorOf(applyIntent(bots, { token: "", seat: 0 }, { type: "start" })),
		).toBe("need at least one player");
	});

	it("refuses start while a hand is in progress", () => {
		const rng = seededRng(6);
		const started = startedRoom(rng);
		expect(
			errorOf(applyIntent(started, connectionOf(0), { type: "start" }, rng)),
		).toBe("hand already in progress");
	});
});

describe("applyIntent: rejoin after start", () => {
	it("gives a seated token its seat back beside the bots", () => {
		const room: Room = {
			...emptyRoom("modern-short"),
			players: [
				{ token: "t0", name: "P0", isBot: false },
				null,
				{ token: "t2", name: "P2", isBot: false },
				null,
			],
		};
		const started = ok(
			applyIntent(room, connectionOf(0), { type: "start" }, seededRng(14)),
		).room;
		const back = ok(
			applyIntent(started, NO_CONNECTION, {
				type: "join",
				name: "Cy",
				token: "t2",
			}),
		);
		expect(back.connection).toEqual({ token: "t2", seat: 2 });
		expect(back.room.players).toEqual([
			{ token: "t0", name: "P0", isBot: false },
			BOT_SLOT,
			{ token: "t2", name: "Cy", isBot: false },
			BOT_SLOT,
		]);
	});

	it("refuses a new token when only bot seats are left", () => {
		const started = ok(
			applyIntent(
				oneHumanRoom(),
				connectionOf(0),
				{ type: "start" },
				seededRng(15),
			),
		).room;
		expect(
			errorOf(
				applyIntent(started, NO_CONNECTION, {
					type: "join",
					name: "Eve",
					token: "t-eve",
				}),
			),
		).toBe("room is full");
	});
});

describe("applyIntent: next", () => {
	it("refuses next while the hand is still in progress", () => {
		const rng = seededRng(7);
		const started = startedRoom(rng);
		expect(
			errorOf(applyIntent(started, connectionOf(1), { type: "next" }, rng)),
		).toBe("hand already in progress");
	});

	it("deals the next hand once the last one is over", () => {
		const rng = seededRng(8);
		const finished = playOutHand(startedRoom(rng), rng);
		expect(finished.game.state?.hand).toBeNull();
		const dealt = ok(
			applyIntent(finished, connectionOf(3), { type: "next" }, rng),
		).room;
		expect(dealt.game.state?.hand).not.toBeNull();
		expect(dealt.game.state?.handsPlayed).toBe(1);
	});
});

describe("applyIntent: leave", () => {
	it("clears the seat and leaves the engine state alone", () => {
		const room = startedRoom(seededRng(9));
		const left = ok(applyIntent(room, connectionOf(2), { type: "leave" }));
		expect(left.room.players[2]).toBeNull();
		expect(left.room.game).toEqual(room.game);
		expect(left.connection).toEqual({ token: "t2", seat: null });
	});

	it("stops a socket that left from acting on the seat", () => {
		const rng = seededRng(10);
		const room = startedRoom(rng);
		const left = ok(applyIntent(room, connectionOf(1), { type: "leave" })).room;
		const hand = must(left.game.state?.hand);
		const card = must(hand.hands[1][0]);
		expect(
			errorOf(applyIntent(left, connectionOf(1), { type: "play", card }, rng)),
		).toBe("join the room first");
	});
});

describe("botStep", () => {
	it("returns null when a human is on turn", () => {
		const room = startedRoom(seededRng(20));
		expect(must(room.game.state?.hand).turn).toBe(1);
		expect(botStep(room, seededRng(21))).toBeNull();
	});

	it("plays one bot card and passes the turn to the next seat", () => {
		const rng = seededRng(22);
		const room = ok(
			applyIntent(oneHumanRoom(), connectionOf(0), { type: "start" }, rng),
		).room;
		const before = must(room.game.state?.hand);
		expect(before.turn).toBe(1);

		const after = must(botStep(room, rng));
		const played = must(after.game.events.at(-1));
		if (played.type !== "cardPlayed") throw new Error("expected a card played");
		expect(played.seat).toBe(1);
		expect(legalPlays(before, 1)).toContainEqual(played.card);

		const seen = view(must(after.game.state), 0);
		expect(seen.trick).toEqual([{ seat: 1, card: played.card }]);
		expect(seen.turn).toBe(2);
	});

	it("completes a hand with one human and three bots, given only the human's moves", () => {
		const rng = seededRng(23);
		let room = ok(
			applyIntent(oneHumanRoom(), connectionOf(0), { type: "start" }, rng),
		).room;
		// Bots move only through botStep. The human is asked for a card only when botStep has nothing to play.
		for (let step = 0; step < 200; step++) {
			const afterBot = botStep(room, rng);
			if (afterBot) {
				room = afterBot;
				continue;
			}
			const hand = room.game.state?.hand;
			if (!hand) break;
			expect(hand.turn).toBe(0);
			const card = must(legalPlays(hand, 0)[0]);
			room = ok(
				applyIntent(room, connectionOf(0), { type: "play", card }, rng),
			).room;
		}

		expect(room.game.state?.hand).toBeNull();
		expect(
			room.game.events.filter((e) => e.type === "handScored"),
		).toHaveLength(1);
		expect(
			room.game.events.filter((e) => e.type === "cardPlayed" && e.seat === 0),
		).toHaveLength(13);
	});
});

describe("applyIntent: no seat", () => {
	it.each<[string, ClientMessage]>([
		["play", { type: "play", card: { suit: "spades", rank: 2 } }],
		["next", { type: "next" }],
		["leave", { type: "leave" }],
	])("refuses %s from a socket with no seat", (_, intent) => {
		expect(errorOf(applyIntent(fullRoom(), NO_CONNECTION, intent))).toBe(
			"join the room first",
		);
	});
});

describe("lobbyOf", () => {
	it("lists each seat's name, bot flag and connection, and the host as the lowest occupied seat", () => {
		const room: Room = {
			...emptyRoom("modern-short"),
			players: [
				null,
				{ token: "t-ada", name: "Ada", isBot: false },
				{ token: "", name: "Bot", isBot: true },
				null,
			],
		};
		expect(lobbyOf(room, new Set<Seat>([1]))).toEqual({
			seats: [
				null,
				{ name: "Ada", isBot: false, connected: true },
				{ name: "Bot", isBot: true, connected: false },
				null,
			],
			host: 1,
			started: false,
			endable: false,
		});
	});

	it("reports connected per seat from the passed set, so a seat with no socket is disconnected", () => {
		const room: Room = {
			...emptyRoom("modern-short"),
			players: [
				{ token: "t0", name: "P0", isBot: false },
				null,
				{ token: "t2", name: "P2", isBot: false },
				null,
			],
		};
		const seats = lobbyOf(room, new Set<Seat>([2])).seats;
		expect(seats[0]).toEqual({ name: "P0", isBot: false, connected: false });
		expect(seats[2]).toEqual({ name: "P2", isBot: false, connected: true });
	});

	it("has no host and no seats in an empty room", () => {
		expect(lobbyOf(emptyRoom("modern-short"), new Set())).toEqual({
			seats: [null, null, null, null],
			host: null,
			started: false,
			endable: false,
		});
	});

	it("reports started once a hand has been dealt", () => {
		expect(lobbyOf(playedRoom(), new Set()).started).toBe(true);
	});

	it("never includes a token", () => {
		const json = JSON.stringify(lobbyOf(playedRoom(), new Set<Seat>([0, 1])));
		expect(json).not.toContain("t-ada");
		expect(json).not.toContain("t-bot");
		expect(json).not.toContain("token");
	});
});

describe("family rules intents", () => {
	// Four humans, so no bot moves between intents.
	const familyRoom = (): Room => ({
		...emptyRoom("family"),
		players: fullRoom().players,
	});

	it("lets only the seat whose turn it is bid, and refuses a bad bid", () => {
		const started = ok(
			applyIntent(
				familyRoom(),
				connectionOf(0),
				{ type: "start" },
				seededRng(3),
			),
		).room;
		const turn = must(started.game.state?.hand).turn;
		const other = ((turn + 2) % 4) as Seat;
		expect(
			errorOf(
				applyIntent(started, connectionOf(other), { type: "bid", tricks: 7 }),
			),
		).toContain("not seat");
		expect(
			errorOf(
				applyIntent(started, connectionOf(turn), { type: "bid", tricks: 6 }),
			),
		).toContain("7 to 13");
		const bid = ok(
			applyIntent(started, connectionOf(turn), { type: "bid", tricks: 8 }),
		).room;
		expect(must(bid.game.state?.hand).bid).toEqual({ seat: turn, tricks: 8 });
		// Ending the game during bidding is refused.
		expect(
			errorOf(applyIntent(started, connectionOf(turn), { type: "endGame" })),
		).toContain("finish the hand first");
	});
});
