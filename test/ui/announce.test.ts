import { describe, expect, it } from "vitest";
import { chooseCard } from "../../src/bot.js";
import {
	dispatch,
	emptyGame,
	type Game,
	trickWinner,
	view,
} from "../../src/engine.js";
import { resolveConfig } from "../../src/rules.js";
import type { PresetName, Seat, View } from "../../src/types.js";
import { announcements } from "../../src/ui/announce.js";
import { cardName } from "../../src/ui/cardText.js";

// Throws instead of asserting: keeps tests free of non-null assertions.
function must<T>(value: T | null | undefined): T {
	if (value === null || value === undefined)
		throw new Error("expected a value");
	return value;
}

// Deterministic rng so every test run plays the same hands.
function seeded(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 2 ** 32;
	};
}

// Dealer is seat 0, so seat 1 leads the first trick.
function dealtGame(preset: PresetName, rng: () => number): Game {
	const started = dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig(preset),
		dealer: 0,
	});
	return dispatch(started, { type: "dealHand" }, rng);
}

// Plays the turn seat's card, picked at random from its legal plays.
function playTurn(game: Game, rng: () => number): Game {
	const hand = must(must(game.state).hand);
	const card = chooseCard(hand, hand.turn, rng);
	return dispatch(game, { type: "playCard", seat: hand.turn, card });
}

type Step = { readonly before: View; readonly after: View };

// Plays every card of the first hand and records the viewer's view around each play.
function playFirstHand(seat: Seat, seed: number): Step[] {
	const rng = seeded(seed);
	let game = dealtGame("long", rng);
	const steps: Step[] = [];
	while (must(game.state).hand !== null) {
		const before = view(must(game.state), seat);
		game = playTurn(game, rng);
		steps.push({ before, after: view(must(game.state), seat) });
	}
	return steps;
}

// Viewer 0 sits at the bottom, so Left is seat 1, Across is seat 2 and Right is seat 3.
const NAME_FOR_VIEWER_0: Record<Seat, string> = {
	0: "You",
	1: "Left",
	2: "Across",
	3: "Right",
};

describe("announcements", () => {
	it("announces nothing for the first view", () => {
		const game = dealtGame("modern-short", seeded(1));
		expect(announcements(null, view(must(game.state), 1))).toEqual([]);
	});

	it("announces nothing when nothing changed", () => {
		const game = dealtGame("modern-short", seeded(1));
		const v = view(must(game.state), 1);
		expect(announcements(v, v)).toEqual([]);
		expect(announcements(v, view(must(game.state), 1))).toEqual([]);
	});

	it("announces the viewer's own card as You played", () => {
		const rng = seeded(2);
		const game = dealtGame("modern-short", rng);
		const hand = must(must(game.state).hand);
		// Seat 1 leads, so viewer 1 plays first and the trick is not complete.
		const card = chooseCard(hand, 1, rng);
		const before = view(must(game.state), 1);
		const after = view(
			must(dispatch(game, { type: "playCard", seat: 1, card }).state),
			1,
		);
		expect(announcements(before, after)).toEqual([
			`You played ${cardName(card)}`,
		]);
	});

	it("names the other seats by table position", () => {
		const rng = seeded(3);
		const lead = dealtGame("modern-short", rng);
		const leadHand = must(must(lead.state).hand);
		const afterLead = dispatch(lead, {
			type: "playCard",
			seat: 1,
			card: chooseCard(leadHand, 1, rng),
		});
		// Viewer 1 has Left = seat 2, so seat 2's play is announced as "Left".
		const before = view(must(afterLead.state), 1);
		const next = playTurn(afterLead, rng);
		const after = view(must(next.state), 1);
		const play = must(after.trick.find((p) => p.seat === 2));
		expect(announcements(before, after)).toEqual([
			`Left played ${cardName(play.card)}`,
		]);
	});

	it("announces the winner when a trick completes", () => {
		const steps = playFirstHand(0, 4);
		const completing = must(
			steps.find((s) => s.after.lastTrick !== s.before.lastTrick),
		);
		const trick = must(completing.after.lastTrick);
		const winner = trickWinner(trick, must(completing.before.trump));
		const messages = announcements(completing.before, completing.after);
		expect(messages).toContain(
			`${NAME_FOR_VIEWER_0[winner.seat]} won the trick`,
		);
	});

	it("announces Hand over once, and not again on an identical view", () => {
		const steps = playFirstHand(0, 5);
		const messages = steps.flatMap((s) => announcements(s.before, s.after));
		expect(messages.filter((m) => m === "Hand over")).toHaveLength(1);
		expect(messages.at(-1)).toBe("Hand over");

		const final = must(steps.at(-1)).after;
		expect(announcements(final, { ...final })).toEqual([]);
	});

	it("announces each play and each trick exactly once across a hand", () => {
		const messages = playFirstHand(0, 6).flatMap((s) =>
			announcements(s.before, s.after),
		);
		expect(messages.filter((m) => m.includes(" played "))).toHaveLength(52);
		expect(messages.filter((m) => m.endsWith(" won the trick"))).toHaveLength(
			13,
		);
	});
});
