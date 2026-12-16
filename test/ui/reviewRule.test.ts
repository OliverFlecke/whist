import { describe, expect, it } from "vitest";
import {
	dispatch,
	emptyGame,
	type Game,
	legalPlays,
	view,
} from "../../src/engine.js";
import { resolveConfig } from "../../src/rules.js";
import type { View } from "../../src/types.js";
import { canReviewLastTrick } from "../../src/ui/reviewRule.js";

// Throws instead of asserting: keeps tests free of non-null assertions.
function must<T>(value: T | null | undefined): T {
	if (value === null || value === undefined)
		throw new Error("expected a value");
	return value;
}

// Deterministic rng so every test run deals the same hands.
function seeded(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 2 ** 32;
	};
}

// A match with its first hand dealt and no card played.
function dealt(): Game {
	const started = dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig("modern-short"),
	});
	return dispatch(started, { type: "dealHand" }, seeded(1));
}

// The player whose turn it is plays its first legal card.
function playOne(game: Game): Game {
	const hand = must(must(game.state).hand);
	const card = must(legalPlays(hand, hand.turn)[0]);
	return dispatch(game, { type: "playCard", seat: hand.turn, card });
}

function viewOf(game: Game): View {
	return view(must(game.state), 0);
}

describe("canReviewLastTrick", () => {
	it("is false before any trick has been completed", () => {
		const v = viewOf(dealt());
		expect(v.lastTrick).toBeNull();
		expect(canReviewLastTrick(v)).toBe(false);
	});

	it("is true once a trick is complete and the next one has not started", () => {
		let game = dealt();
		for (let i = 0; i < 4; i++) game = playOne(game);
		const v = viewOf(game);
		expect(must(v.lastTrick)).toHaveLength(4);
		expect(v.trick).toHaveLength(0);
		expect(canReviewLastTrick(v)).toBe(true);
	});

	it("is false once the first card of the next trick is played", () => {
		let game = dealt();
		for (let i = 0; i < 5; i++) game = playOne(game);
		const v = viewOf(game);
		expect(v.trick).toHaveLength(1);
		expect(canReviewLastTrick(v)).toBe(false);
	});
});
