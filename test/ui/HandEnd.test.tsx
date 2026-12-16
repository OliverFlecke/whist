import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { chooseCard } from "../../src/bot.js";
import {
	dispatch,
	emptyGame,
	type Game,
	sideOf,
	view,
} from "../../src/engine.js";
import { resolveConfig } from "../../src/rules.js";
import type { PresetName, Seat, View } from "../../src/types.js";
import { HandEnd } from "../../src/ui/HandEnd.js";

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

const rng = () => 0.5;
const noop = () => {};

function startedGame(preset: PresetName = "modern-short"): Game {
	return dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig(preset),
		dealer: 0,
	});
}

// Seat 1 has the first turn, so a dealt hand is mid-hand.
function dealtView(seat: Seat): View {
	const game = dispatch(startedGame(), { type: "dealHand" }, rng);
	return view(must(game.state), seat);
}

// Plays bots until the hand is scored. "long" never ends the match in one hand.
function playedHandView(seat: Seat): View {
	let game = dispatch(startedGame("long"), { type: "dealHand" }, rng);
	while (must(game.state).hand !== null) {
		const hand = must(must(game.state).hand);
		const card = chooseCard(hand, hand.turn, rng);
		game = dispatch(game, { type: "playCard", seat: hand.turn, card });
	}
	return view(must(game.state), seat);
}

// Plays bots through hands until the match has a winner. The bound stops a broken engine from hanging the suite.
function matchOverView(seat: Seat): View {
	const next = seeded(7);
	let game = dispatch(startedGame("british-short"), { type: "dealHand" }, next);
	for (
		let guard = 0;
		guard < 10_000 && must(game.state).winner === null;
		guard++
	) {
		const hand = must(game.state).hand;
		if (hand === null) {
			game = dispatch(game, { type: "dealHand" }, next);
			continue;
		}
		const card = chooseCard(hand, hand.turn, next);
		game = dispatch(game, { type: "playCard", seat: hand.turn, card });
	}
	if (must(game.state).winner === null) throw new Error("match never ended");
	return view(must(game.state), seat);
}

describe("HandEnd", () => {
	it("renders nothing while a hand is in progress", () => {
		const html = renderToStaticMarkup(
			<HandEnd view={dealtView(0)} onNextHand={noop} onNewGame={noop} />,
		);
		expect(html).toBe("");
	});

	it("offers the next hand with both sides' points once a hand ends", () => {
		const v = playedHandView(0);
		expect(v.handOver).toBe(true);
		expect(v.handsPlayed).toBe(1);
		expect(v.winner).toBeNull();
		const html = renderToStaticMarkup(
			<HandEnd view={v} onNextHand={noop} onNewGame={noop} />,
		);
		expect(html).toContain("Hand over");
		expect(html).toContain(">Next hand</button>");
		expect(html).not.toContain("New game");
		expect(html).not.toContain("Match over");
		expect(html).toContain(`You &amp; partner: ${v.points[0]}`);
		expect(html).toContain(`Opponents: ${v.points[1]}`);
	});

	it("shows the winner and a New game button when the match is over", () => {
		const v = matchOverView(0);
		const html = renderToStaticMarkup(
			<HandEnd view={v} onNextHand={noop} onNewGame={noop} />,
		);
		expect(html).toContain("Match over");
		expect(html).toContain(">New game</button>");
		expect(html).not.toContain("Next hand");
		const winnerText =
			must(v.winner) === sideOf(0)
				? "You &amp; partner win the match"
				: "Opponents win the match";
		expect(html).toContain(winnerText);
	});

	it("names the winner from each viewer's side", () => {
		// Seats 0 and 2 share a side and seats 1 and 3 share the other, so seats 0 and 1 see opposite results.
		const winner = must(matchOverView(0).winner);
		const expected = (seat: Seat) =>
			winner === sideOf(seat)
				? "You &amp; partner win the match"
				: "Opponents win the match";
		const html = (seat: Seat) =>
			renderToStaticMarkup(
				<HandEnd
					view={matchOverView(seat)}
					onNextHand={noop}
					onNewGame={noop}
				/>,
			);
		expect(expected(0)).not.toBe(expected(1));
		expect(html(0)).toContain(expected(0));
		expect(html(1)).toContain(expected(1));
	});
});
