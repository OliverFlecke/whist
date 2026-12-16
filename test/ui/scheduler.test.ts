import { describe, expect, it } from "vitest";
import { legalPlays } from "../../src/engine.js";
import {
	type GameAction,
	type GameState,
	gameReducer,
	initialGameState,
} from "../../src/ui/gameReducer.js";
import { nextAutoAction } from "../../src/ui/scheduler.js";

// Throws instead of asserting: keeps tests free of non-null assertions.
function must<T>(value: T | null | undefined): T {
	if (value === null || value === undefined)
		throw new Error("expected a value");
	return value;
}

// Deterministic rng so every test run plays the same matches.
function seeded(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 2 ** 32;
	};
}

const tick = (rng: () => number): GameAction => ({ type: "botTick", rng });

function started(rng: () => number): GameState {
	return gameReducer(initialGameState(), {
		type: "start",
		preset: "modern-short",
		rng,
	});
}

const turnOf = (s: GameState): number | undefined => s.game.state?.hand?.turn;

// The viewer plays its first legal card on its turn; bots act on botTick;
// a new hand is dealt when none is in progress.
function step(state: GameState, rng: () => number): GameState {
	const hand = state.game.state?.hand;
	if (!hand) return gameReducer(state, { type: "nextHand", rng });
	if (hand.turn !== state.viewer) return gameReducer(state, tick(rng));
	const card = must(legalPlays(hand, hand.turn)[0]);
	return gameReducer(state, { type: "play", card });
}

// Steps until done holds. The bound stops a broken reducer from hanging the suite.
function playUntil(
	state: GameState,
	rng: () => number,
	done: (s: GameState) => boolean,
): GameState {
	let s = state;
	for (let guard = 0; guard < 10_000 && !done(s); guard++) s = step(s, rng);
	if (!done(s)) throw new Error("condition never reached");
	return s;
}

describe("nextAutoAction", () => {
	it("pauses on a shown trick for 1000 ms, even when a bot is to play", () => {
		const rng = seeded(4);
		const s = playUntil(
			started(rng),
			rng,
			(x) =>
				x.shownTrick !== null &&
				turnOf(x) !== undefined &&
				turnOf(x) !== x.viewer,
		);
		expect(must(s.game.state).hand?.turn).not.toBe(s.viewer);
		expect(nextAutoAction(s)).toEqual({ type: "resetTrick", delayMs: 1000 });
	});

	it("asks for a botTick after 600 ms on a bot's turn", () => {
		const s = started(seeded(2));
		expect(must(s.game.state).hand?.turn).toBe(1);
		expect(s.shownTrick).toBeNull();
		expect(nextAutoAction(s)).toEqual({ type: "botTick", delayMs: 600 });
	});

	it("returns null on the viewer's turn", () => {
		const rng = seeded(2);
		let s = started(rng);
		s = gameReducer(s, tick(rng));
		s = gameReducer(s, tick(rng));
		s = gameReducer(s, tick(rng));
		expect(must(s.game.state).hand?.turn).toBe(s.viewer);
		expect(s.shownTrick).toBeNull();
		expect(nextAutoAction(s)).toBeNull();
	});

	it("returns null when no hand is in progress", () => {
		expect(nextAutoAction(initialGameState())).toBeNull();
	});

	it("returns null once the match has a winner", () => {
		const rng = seeded(7);
		const ended = playUntil(
			started(rng),
			rng,
			(x) => must(x.game.state).winner !== null,
		);
		const cleared = gameReducer(ended, { type: "resetTrick" });
		expect(must(cleared.game.state).winner).not.toBeNull();
		expect(nextAutoAction(cleared)).toBeNull();
	});
});
