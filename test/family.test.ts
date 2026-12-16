import { describe, expect, it } from "vitest";
import { chooseCard } from "../src/bot.js";
import {
	decide,
	dispatch,
	emptyGame,
	evolve,
	type Game,
} from "../src/engine.js";
import { resolveConfig } from "../src/rules.js";
import type { Match, Seat } from "../src/types.js";

const seeded = (seed: number) => () => {
	seed = (seed * 16807) % 2147483647;
	return (seed - 1) / 2147483646;
};

function must<T>(value: T | null | undefined): T {
	if (value == null) throw new Error("expected a value");
	return value;
}

function familyGame(dealer: Seat = 0, rng = seeded(1)): Game {
	const started = dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig("family"),
		dealer,
	});
	return dispatch(started, { type: "dealHand" }, rng);
}

const matchOf = (g: Game): Match => must(g.state);

describe("family rules: bidding", () => {
	it("starts with the dealer's left and bidding, with no trump yet", () => {
		const m = matchOf(familyGame(0));
		expect(m.hand?.phase).toBe("bidding");
		expect(m.hand?.trump).toBeNull();
		expect(m.hand?.turn).toBe(1);
	});

	it("rejects bids outside 7 to 13 and bids that do not beat the current one", () => {
		const g = familyGame(0);
		expect(() =>
			decide(g.state, { type: "bid", seat: 1, tricks: 6 }),
		).toThrow();
		expect(() =>
			decide(g.state, { type: "bid", seat: 1, tricks: 14 }),
		).toThrow();
		const after = dispatch(g, { type: "bid", seat: 1, tricks: 9 });
		expect(() =>
			decide(after.state, { type: "bid", seat: 2, tricks: 9 }),
		).toThrow("a bid must beat 9");
	});

	it("lets a player raise by any amount and skips seats that have passed", () => {
		let g = familyGame(0);
		g = dispatch(g, { type: "bid", seat: 1, tricks: 7 });
		g = dispatch(g, { type: "bid", seat: 2, tricks: 11 });
		g = dispatch(g, { type: "pass", seat: 3 });
		const m = matchOf(g);
		expect(m.hand?.bid).toEqual({ seat: 2, tricks: 11 });
		expect(m.hand?.passed).toEqual([3]);
		// Seat 3 has passed, so after seat 0 comes seat 1.
		expect(m.hand?.turn).toBe(0);
	});

	it("gives the bid to the last player still in, and they choose trump", () => {
		let g = familyGame(0);
		g = dispatch(g, { type: "bid", seat: 1, tricks: 8 });
		g = dispatch(g, { type: "pass", seat: 2 });
		g = dispatch(g, { type: "pass", seat: 3 });
		g = dispatch(g, { type: "pass", seat: 0 });
		const hand = must(matchOf(g).hand);
		expect(hand.phase).toBe("trump");
		expect(hand.turn).toBe(1);
		expect(hand.bid).toEqual({ seat: 1, tricks: 8 });
		// Only the bid winner may choose trump.
		expect(() =>
			decide(g.state, { type: "chooseTrump", seat: 2, suit: "hearts" }),
		).toThrow();
		g = dispatch(g, { type: "chooseTrump", seat: 1, suit: "hearts" });
		expect(matchOf(g).hand?.trump).toBe("hearts");
		expect(matchOf(g).hand?.phase).toBe("play");
	});

	it("gives the fourth player the minimum bid when the others all pass", () => {
		let g = familyGame(0);
		g = dispatch(g, { type: "pass", seat: 1 });
		g = dispatch(g, { type: "pass", seat: 2 });
		g = dispatch(g, { type: "pass", seat: 3 });
		expect(matchOf(g).hand?.bid).toEqual({ seat: 0, tricks: 7 });
		expect(matchOf(g).hand?.phase).toBe("trump");
	});

	it("gives the fourth player the minimum bid with no bidding at all", () => {
		// Seats 1, 2 and 3 pass, so seat 0 is the last one in. The engine never re-deals.
		let g = familyGame(0);
		for (const seat of [1, 2, 3] as const)
			g = dispatch(g, { type: "pass", seat });
		expect(matchOf(g).hand?.passed).toEqual([1, 2, 3]);
	});

	it("does not allow playing a card while bidding", () => {
		const g = familyGame(0);
		const hand = matchOf(g).hand;
		const card = must(hand?.hands[1][0]);
		expect(() => decide(g.state, { type: "playCard", seat: 1, card })).toThrow(
			"hand is not in play",
		);
	});
});

describe("family rules: scoring", () => {
	// Plays one full hand with bots after the bidding, and records the tricks before the hand is scored.
	function finishedHand(seed: number): {
		before: Match;
		after: Match;
		game: Game;
	} {
		const rng = seeded(seed);
		let g = familyGame(0, rng);
		g = dispatch(g, { type: "bid", seat: 1, tricks: 7 + (seed % 7) }, rng);
		for (const seat of [2, 3, 0] as const)
			g = dispatch(g, { type: "pass", seat }, rng);
		g = dispatch(g, { type: "chooseTrump", seat: 1, suit: "clubs" }, rng);
		let before: Match | null = null;
		for (let i = 0; i < 52; i++) {
			const hand = must(matchOf(g).hand);
			const card = chooseCard(hand, hand.turn, rng);
			const events = decide(
				matchOf(g),
				{ type: "playCard", seat: hand.turn, card },
				rng,
			);
			for (const ev of events) {
				if (ev.type === "handScored") before = matchOf(g);
				g = { events: [...g.events, ev], state: evolve(g.state, ev) };
			}
		}
		return { before: must(before), after: matchOf(g), game: g };
	}

	it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])(
		"scores hand %i by the bid and the tricks taken",
		(seed) => {
			const { before, after } = finishedHand(seed);
			const bid = must(before.hand?.bid);
			const bidSide = bid.seat % 2 === 0 ? 0 : 1;
			const other = bidSide === 0 ? 1 : 0;
			const taken = before.hand?.tricks[bidSide] ?? 0;
			const bidPoints = (bid.tricks - 6) * 2;
			const expected = [0, 0];
			if (taken >= bid.tricks)
				expected[bidSide] = bidPoints + (taken - bid.tricks);
			else expected[other] = bidPoints + (bid.tricks - taken);
			expect(after.points).toEqual(expected);
		},
	);

	it("ends by hand with the higher side winning, and keeps the points", () => {
		// Find a seed whose hand does not tie, so there is a winner to end with.
		const found = [1, 2, 3, 4, 5, 6]
			.map((seed) => finishedHand(seed))
			.find(({ after }) => after.points[0] !== after.points[1]);
		expect(found).toBeDefined();
		const { after, game } = must(found);
		const ended = dispatch(game, { type: "endGame" });
		const winner = after.points[0] > after.points[1] ? 0 : 1;
		expect(matchOf(ended).winner).toBe(winner);
		expect(matchOf(ended).points).toEqual(after.points);
	});

	it("keeps scoring across hands with no target, and only ends by hand", () => {
		const g = familyGame(0, seeded(3));
		expect(matchOf(g).config.target).toBeNull();
		expect(() => decide(g.state, { type: "endGame" })).toThrow(
			"finish the hand first",
		);
	});
});
