import { describe, expect, it } from "vitest";
import { DEFAULT_BOT_PLAN } from "../../src/bots.js";
import { legalPlays } from "../../src/engine.js";
import {
	type GameAction,
	type GameState,
	gameReducer,
	initialGameState,
} from "../../src/ui/gameReducer.js";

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

function started(rng: () => number = seeded(1)): GameState {
	return gameReducer(initialGameState(), {
		type: "start",
		preset: "modern-short",
		rng,
	});
}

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

const handScored = (s: GameState): boolean =>
	s.game.events.some((e) => e.type === "handScored");

it("starts the match with the chosen dealer", () => {
	const s = gameReducer(initialGameState(), {
		type: "start",
		preset: "modern-short",
		rng: seeded(1),
		dealer: 2,
	});
	expect(must(s.game.state).dealer).toBe(2);
});

describe("gameReducer", () => {
	it("starts a match and deals a hand with no error", () => {
		const s = started();
		expect(s.error).toBeNull();
		expect(must(s.game.state).hand).not.toBeNull();
		expect(s.game.events.map((e) => e.type)).toEqual([
			"matchStarted",
			"handDealt",
		]);
	});

	it("rejects a play out of turn and leaves the game unchanged", () => {
		const s = started();
		const hand = must(must(s.game.state).hand);
		expect(hand.turn).not.toBe(s.viewer);
		const card = must(hand.hands[s.viewer][0]);

		const next = gameReducer(s, { type: "play", card });
		expect(next.error).toMatch(/not seat 0's turn/);
		expect(next.game).toBe(s.game);
	});

	it("plays bots on botTick and ignores botTick on the viewer's turn", () => {
		const rng = seeded(2);
		let s = started(rng);
		expect(must(s.game.state).hand?.turn).toBe(1);
		s = gameReducer(s, tick(rng));
		expect(must(s.game.state).hand?.turn).toBe(2);
		s = gameReducer(s, tick(rng));
		s = gameReducer(s, tick(rng));
		expect(must(s.game.state).hand?.turn).toBe(0);

		expect(gameReducer(s, tick(rng))).toBe(s);

		const card = must(legalPlays(must(must(s.game.state).hand), 0)[0]);
		const played = gameReducer(s, { type: "play", card });
		expect(played.error).toBeNull();
		expect(must(played.game.state).lastTrick).toHaveLength(4);
	});

	it("plays a full hand with bots and shows the completed trick", () => {
		const rng = seeded(3);
		const s = playUntil(started(rng), rng, handScored);
		expect(must(s.game.state).hand).toBeNull();
		expect(s.error).toBeNull();
		expect(s.shownTrick).not.toBeNull();
		expect(s.shownTrick).toBe(must(s.game.state).lastTrick);
	});

	it("clears shownTrick on resetTrick", () => {
		const rng = seeded(4);
		const s = playUntil(started(rng), rng, (x) => x.shownTrick !== null);
		const cleared = gameReducer(s, { type: "resetTrick" });
		expect(cleared.shownTrick).toBeNull();
		expect(cleared.game).toBe(s.game);
	});

	it("returns to the empty state on reset", () => {
		const s = started();
		const reset = gameReducer(s, { type: "reset" });
		expect(reset).toEqual(initialGameState());
		expect(reset.game.state).toBeNull();
	});

	it("deals the next hand once the previous one has ended", () => {
		const rng = seeded(5);
		const ended = playUntil(started(rng), rng, handScored);
		const next = gameReducer(ended, { type: "nextHand", rng });
		expect(next.error).toBeNull();
		expect(must(next.game.state).hand).not.toBeNull();
		expect(must(next.game.state).handsPlayed).toBe(1);
	});

	it("reports an error when nextHand is sent during a hand", () => {
		const s = started();
		const next = gameReducer(s, { type: "nextHand", rng: seeded(6) });
		expect(next.error).toBe("hand already in progress");
		expect(next.game).toBe(s.game);
	});

	it("plays a full match with the viewer and bots to a winner", () => {
		const rng = seeded(7);
		const s = playUntil(
			started(rng),
			rng,
			(x) => must(x.game.state).winner !== null,
		);
		expect(must(s.game.state).winner).not.toBeNull();
		expect(s.error).toBeNull();
	});
});

describe("restore", () => {
	it("rebuilds the saved game from its events", () => {
		const s = started();
		const saved = s.game.events;
		const restored = gameReducer(initialGameState(), {
			type: "restore",
			events: saved,
			bots: DEFAULT_BOT_PLAN,
		});
		expect(restored.game.events).toEqual(saved);
		expect(must(restored.game.state).dealer).toBe(must(s.game.state).dealer);
		expect(must(restored.game.state).hand).not.toBeNull();
	});
});

describe("bot plan", () => {
	it("keeps the chosen level for each seat", () => {
		const bots = { ...DEFAULT_BOT_PLAN, 1: "cautious" as const };
		const s = gameReducer(initialGameState(), {
			type: "start",
			preset: "modern-short",
			rng: seeded(1),
			bots,
		});
		expect(s.bots).toEqual(bots);
	});
});
