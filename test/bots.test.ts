import { describe, expect, it } from "vitest";
import { BOTS, type BotLevel } from "../src/bots.js";
import { dispatch, emptyGame, view } from "../src/engine.js";
import { resolveConfig } from "../src/rules.js";
import type { Card, Match, Seat, View } from "../src/types.js";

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
		const match = playHand("random", 3);
		const base = view(match, seat);
		return {
			...base,
			trump: "hearts",
			turn: seat,
			trick,
			played,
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
});
