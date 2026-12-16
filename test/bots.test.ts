import { describe, expect, it } from "vitest";
import {
	BOTS,
	type BotLevel,
	botCommand,
	knownVoids,
	parseBotPlan,
	sampleHands,
} from "../src/bots.js";
import { dispatch, emptyGame, view } from "../src/engine.js";
import { resolveConfig } from "../src/rules.js";
import type { Card, Match, Seat, View } from "../src/types.js";

function must<T>(value: T | null | undefined): T {
	if (value == null) throw new Error("expected a value");
	return value;
}

const seeded = (seed: number) => () => {
	seed = (seed * 16807) % 2147483647;
	return (seed - 1) / 2147483646;
};

// Plays one whole hand with the given level in every seat; each bot sees only its own view.
function playHand(level: BotLevel, seed: number): Match {
	const bot = BOTS[level];
	const rng = seeded(seed);
	let game = dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig("modern-short"),
		dealer: 0,
	});
	game = dispatch(game, { type: "dealHand" }, rng);
	for (let i = 0; i < 52; i++) {
		const match = game.state;
		const turn = match?.hand?.turn;
		if (!match || turn === undefined) break;
		const card = bot.choose(view(match, turn), rng);
		game = dispatch(game, { type: "playCard", seat: turn, card });
	}
	const match = game.state;
	if (!match) throw new Error("no match");
	return match;
}

describe("bots", () => {
	it.each([
		"random",
		"heuristic",
		"tracker",
		"aggressive",
		"cautious",
	] as const)("%s plays a full hand with only legal cards", (level) => {
		const match = playHand(level, 7);
		expect(match.handsPlayed).toBe(1);
	});

	it("search plays a full hand with only legal cards", () => {
		// Kept to one hand: each decision runs many sampled rollouts.
		const match = playHand("search", 7);
		expect(match.handsPlayed).toBe(1);
	});

	// Builds a view for one bot's turn from a real deal, replacing the table.
	function turnView(
		seat: Seat,
		trick: View["trick"],
		legal: Card[],
		played: Card[] = [],
	): View {
		// Each card is its own single-play trick, so no voids are implied.
		const match = playHand("random", 3);
		const base = view(match, seat);
		return {
			...base,
			trump: "hearts",
			turn: seat,
			trick,
			history: played.map((card) => [{ seat: 0 as const, card }]),
			you: { cards: legal, legal },
		};
	}

	it("heuristic keeps a card when its partner is already winning", () => {
		// Seat 3 is last to play. Seat 1 (its partner) leads the winning K♥ over the 2♥.
		const v = turnView(
			3,
			[
				{ seat: 0, card: { suit: "hearts", rank: 2 } },
				{ seat: 1, card: { suit: "hearts", rank: 13 } },
			],
			[
				{ suit: "hearts", rank: 14 },
				{ suit: "hearts", rank: 4 },
			],
		);
		expect(BOTS.heuristic.choose(v, seeded(1))).toEqual({
			suit: "hearts",
			rank: 4,
		});
	});

	it("heuristic wins the trick with its cheapest winning card", () => {
		// Opponent seat 0 leads the 5♥; the bot at seat 1 can win with the 9♥ or the K♥.
		const v = turnView(
			1,
			[{ seat: 0, card: { suit: "hearts", rank: 5 } }],
			[
				{ suit: "hearts", rank: 13 },
				{ suit: "hearts", rank: 9 },
			],
		);
		expect(BOTS.heuristic.choose(v, seeded(1))).toEqual({
			suit: "hearts",
			rank: 9,
		});
	});

	it("tracker leads a master card that nothing outstanding can beat", () => {
		// The A♣ is already played, so the K♣ can't be beaten. The heuristic would lead the 4♦.
		const legal: Card[] = [
			{ suit: "clubs", rank: 13 },
			{ suit: "diamonds", rank: 4 },
		];
		const v = turnView(0, [], legal, [{ suit: "clubs", rank: 14 }]);
		expect(BOTS.tracker.choose(v, seeded(1))).toEqual({
			suit: "clubs",
			rank: 13,
		});
		expect(BOTS.heuristic.choose(v, seeded(1))).toEqual({
			suit: "diamonds",
			rank: 4,
		});
	});

	it("aggressive leads a master trump before a master plain card", () => {
		// The A♥ (trump) and A♣ are both played, so the K♥ and K♣ are masters.
		const legal: Card[] = [
			{ suit: "hearts", rank: 13 },
			{ suit: "clubs", rank: 13 },
		];
		const played: Card[] = [
			{ suit: "hearts", rank: 14 },
			{ suit: "clubs", rank: 14 },
		];
		const v = turnView(0, [], legal, played);
		expect(BOTS.aggressive.choose(v, seeded(1))).toEqual({
			suit: "hearts",
			rank: 13,
		});
		expect(BOTS.tracker.choose(v, seeded(1))).toEqual({
			suit: "clubs",
			rank: 13,
		});
	});

	it("cautious leads its lowest card even when it holds a master", () => {
		const legal: Card[] = [
			{ suit: "clubs", rank: 13 },
			{ suit: "diamonds", rank: 4 },
		];
		const v = turnView(0, [], legal, [{ suit: "clubs", rank: 14 }]);
		expect(BOTS.cautious.choose(v, seeded(1))).toEqual({
			suit: "diamonds",
			rank: 4,
		});
	});

	it("finds a void when a seat plays off-suit to a led suit", () => {
		const v = turnView(
			3,
			[
				{ seat: 0, card: { suit: "hearts", rank: 5 } },
				{ seat: 1, card: { suit: "spades", rank: 9 } },
			],
			[{ suit: "hearts", rank: 2 }],
		);
		expect(knownVoids(v)).toEqual([{ seat: 1, suit: "hearts" }]);
	});

	it("samples hidden hands that respect every known void", () => {
		// Play part of a real hand so there are plays to infer voids from.
		const rng = seeded(11);
		let game = dispatch(emptyGame, {
			type: "startMatch",
			config: resolveConfig("modern-short"),
			dealer: 0,
		});
		game = dispatch(game, { type: "dealHand" }, rng);
		for (let i = 0; i < 20; i++) {
			const match = must(game.state);
			const turn = must(match.hand).turn;
			const card = BOTS.random.choose(view(match, turn), rng);
			game = dispatch(game, { type: "playCard", seat: turn, card });
		}
		const match = must(game.state);
		const seat = must(match.hand).turn;
		const v = view(match, seat);
		const voids = knownVoids(v);
		expect(voids.length).toBeGreaterThan(0);
		for (let i = 0; i < 30; i++) {
			const hands = sampleHands(v, rng);
			for (const opp of v.opponents)
				expect(hands[opp.seat]).toHaveLength(opp.count);
			for (const { seat: s, suit } of voids)
				expect(hands[s].some((c) => c.suit === suit)).toBe(false);
		}
	});

	it("parseBotPlan keeps known levels and defaults the rest", () => {
		expect(parseBotPlan({ 1: "search", 2: "bogus", 3: 7 })).toEqual({
			0: "heuristic",
			1: "search",
			2: "heuristic",
			3: "heuristic",
		});
		expect(parseBotPlan(null)[1]).toBe("heuristic");
	});

	// Family rules: bids and trump choices from a hand the bot is given.
	function biddingView(cards: Card[], bid: number | null = null): View {
		const match = dispatch(
			dispatch(emptyGame, {
				type: "startMatch",
				config: resolveConfig("family"),
				dealer: 0,
			}),
			{ type: "dealHand" },
			seeded(5),
		).state as Match;
		return {
			...view(match, 1),
			you: { cards, legal: [] },
			bid: bid === null ? null : { seat: 2, tricks: bid },
		};
	}

	it("heuristic bids on a strong hand and passes on a weak one", () => {
		const strong: Card[] = [
			{ suit: "spades", rank: 14 },
			{ suit: "spades", rank: 13 },
			{ suit: "hearts", rank: 14 },
			{ suit: "hearts", rank: 13 },
			{ suit: "clubs", rank: 14 },
			{ suit: "clubs", rank: 13 },
			{ suit: "diamonds", rank: 14 },
			{ suit: "diamonds", rank: 13 },
		];
		const bid = BOTS.heuristic.bid(biddingView(strong), seeded(1));
		expect(bid).toBeGreaterThanOrEqual(7);
		const weak: Card[] = [
			{ suit: "clubs", rank: 2 },
			{ suit: "hearts", rank: 3 },
		];
		expect(BOTS.heuristic.bid(biddingView(weak), seeded(1))).toBeNull();
	});

	it("heuristic passes rather than bid lower than the current bid", () => {
		// Eight top cards estimate 10 tricks: it bids over a bid of 9, and passes over 10 or more.
		const strong: Card[] = [
			{ suit: "spades", rank: 14 },
			{ suit: "spades", rank: 13 },
			{ suit: "hearts", rank: 14 },
			{ suit: "hearts", rank: 13 },
			{ suit: "clubs", rank: 14 },
			{ suit: "clubs", rank: 13 },
			{ suit: "diamonds", rank: 14 },
			{ suit: "diamonds", rank: 13 },
		];
		expect(BOTS.heuristic.bid(biddingView(strong, 9), seeded(1))).toBe(10);
		expect(BOTS.heuristic.bid(biddingView(strong, 10), seeded(1))).toBeNull();
	});

	it("heuristic picks the suit it holds most of as trump", () => {
		const cards: Card[] = [
			{ suit: "hearts", rank: 2 },
			{ suit: "hearts", rank: 3 },
			{ suit: "hearts", rank: 4 },
			{ suit: "spades", rank: 14 },
		];
		expect(BOTS.heuristic.suit(biddingView(cards), seeded(1))).toBe("hearts");
	});

	it("a family match played by bots at mixed levels ends by hand with a winner", () => {
		const levels: BotLevel[] = ["heuristic", "tracker", "random", "cautious"];
		const rng = seeded(77);
		let game = dispatch(emptyGame, {
			type: "startMatch",
			config: resolveConfig("family"),
			dealer: 0,
		});
		for (let guard = 0; guard < 20_000; guard++) {
			const m = must(game.state);
			if (m.winner !== null) break;
			if (!m.hand) {
				// Family games end by hand once several hands are played and the scores differ.
				const ready = m.handsPlayed >= 4 && m.points[0] !== m.points[1];
				game = dispatch(
					game,
					ready ? { type: "endGame" } : { type: "dealHand" },
					rng,
				);
				continue;
			}
			const seat = m.hand.turn;
			const bot = BOTS[levels[seat] ?? "heuristic"];
			game = dispatch(game, botCommand(m, seat, bot, rng), rng);
		}
		const m = must(game.state);
		expect(m.winner).not.toBeNull();
		expect(m.points[0] !== m.points[1]).toBe(true);
	});
});
