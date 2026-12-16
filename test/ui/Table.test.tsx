import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { chooseCard } from "../../src/bot.js";
import { dispatch, emptyGame, type Game, view } from "../../src/engine.js";
import { resolveConfig } from "../../src/rules.js";
import type { PresetName, Seat, View } from "../../src/types.js";
import { cardName, suitGlyph } from "../../src/ui/cardText.js";
import { sortHand } from "../../src/ui/sortHand.js";
import { Table } from "../../src/ui/Table.js";

// Throws instead of asserting: keeps tests free of non-null assertions.
function must<T>(value: T | null | undefined): T {
	if (value === null || value === undefined)
		throw new Error("expected a value");
	return value;
}

const rng = () => 0.5;
const FACE_DOWN = "Face-down card";

function startedGame(preset: PresetName = "modern-short"): Game {
	return dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig(preset),
		dealer: 0,
	});
}

// Dealer is seat 0, so seat 1 has the first turn.
function dealtView(seat: Seat): View {
	const game = dispatch(startedGame(), { type: "dealHand" }, rng);
	return view(must(game.state), seat);
}

// Seat 1 leads and plays once, so it holds 12 cards while seats 2 and 3 hold 13.
function leadPlayedView(seat: Seat): View {
	const game = dispatch(startedGame(), { type: "dealHand" }, rng);
	const hand = must(must(game.state).hand);
	const card = chooseCard(hand, hand.turn, rng);
	const played = dispatch(game, { type: "playCard", seat: hand.turn, card });
	return view(must(played.state), seat);
}

// "long" has no honours and a target of 10, so one hand never ends the game
// and its points stay on the table.
function playedHandView(seat: Seat): View {
	let game = dispatch(startedGame("long"), { type: "dealHand" }, rng);
	while (must(game.state).hand !== null) {
		const hand = must(must(game.state).hand);
		const card = chooseCard(hand, hand.turn, rng);
		game = dispatch(game, { type: "playCard", seat: hand.turn, card });
	}
	return view(must(game.state), seat);
}

// The markup of one seat: from its data-position attribute up to the next one.
function seatMarkup(html: string, position: string): string {
	const start = html.indexOf(`data-position="${position}"`);
	if (start === -1) throw new Error(`no seat at ${position}`);
	const next = html.indexOf("data-position=", start + 1);
	return html.slice(start, next === -1 ? undefined : next);
}

// The score row for one side: from its data-side attribute to the end of the row.
function sideRow(html: string, side: 0 | 1): string {
	const start = html.indexOf(`data-side="${side}"`);
	if (start === -1) throw new Error(`no score row for side ${side}`);
	return html.slice(start, html.indexOf("</tr>", start));
}

// Each opening <button> tag in a markup fragment.
function buttons(markup: string): string[] {
	return [...markup.matchAll(/<button[^>]*>/g)].map((match) => match[0]);
}

function labels(markup: string): string[] {
	return [...markup.matchAll(/aria-label="([^"]*)"/g)].map(
		(match) => match[1] ?? "",
	);
}

describe("Table", () => {
	it("seats each player once, at its position from the viewer", () => {
		const html = renderToStaticMarkup(<Table view={dealtView(0)} />);
		expect(html.split("data-turn=").length - 1).toBe(4);
		expect(seatMarkup(html, "bottom")).toContain(">You<");
		expect(seatMarkup(html, "left")).toContain(">Player 2<");
		expect(seatMarkup(html, "top")).toContain(">Player 3<");
		expect(seatMarkup(html, "right")).toContain(">Player 4<");
	});

	it("places the seats relative to another viewer", () => {
		const html = renderToStaticMarkup(<Table view={dealtView(2)} />);
		// From seat 2: left is seat 3, top is seat 0, right is seat 1.
		expect(seatMarkup(html, "bottom")).toContain(">You<");
		expect(seatMarkup(html, "left")).toContain(">Player 4<");
		expect(seatMarkup(html, "top")).toContain(">Player 1<");
		expect(seatMarkup(html, "right")).toContain(">Player 2<");
	});

	it("marks the seat whose turn it is", () => {
		const html = renderToStaticMarkup(<Table view={dealtView(0)} />);
		expect(seatMarkup(html, "left")).toContain('data-turn="true"');
		expect(seatMarkup(html, "bottom")).toContain('data-turn="false"');
	});

	it("uses the given names by seat", () => {
		const html = renderToStaticMarkup(
			<Table view={dealtView(0)} names={["Ada", "Bo", "Cy", "Di"]} />,
		);
		expect(seatMarkup(html, "bottom")).toContain(">Ada<");
		expect(seatMarkup(html, "left")).toContain(">Bo<");
		expect(seatMarkup(html, "top")).toContain(">Cy<");
		expect(seatMarkup(html, "right")).toContain(">Di<");
	});

	it("shows the viewer's own cards by label and only backs for opponents", () => {
		const v = dealtView(0);
		const html = renderToStaticMarkup(<Table view={v} />);
		expect(labels(seatMarkup(html, "bottom"))).toEqual(
			sortHand(v.you.cards).map((card) => cardName(card)),
		);
		for (const position of ["left", "top", "right"]) {
			expect(labels(seatMarkup(html, position))).toEqual(
				Array.from({ length: 13 }, () => FACE_DOWN),
			);
		}
	});

	it("places each opponent's backs at that opponent's seat", () => {
		const v = leadPlayedView(0);
		expect(v.opponents.map((opponent) => opponent.count)).toEqual([12, 13, 13]);
		const html = renderToStaticMarkup(<Table view={v} />);
		expect(labels(seatMarkup(html, "left"))).toHaveLength(12);
		expect(labels(seatMarkup(html, "top"))).toHaveLength(13);
		expect(labels(seatMarkup(html, "right"))).toHaveLength(13);
	});

	it("shows the trump suit", () => {
		const v = dealtView(0);
		const html = renderToStaticMarkup(<Table view={v} />);
		expect(html).toContain(
			`Trump: ${suitGlyph(must(v.trump))} ${must(v.trump)}`,
		);
	});

	it("shows no trump between hands", () => {
		const v = view(must(startedGame().state), 0);
		const html = renderToStaticMarkup(<Table view={v} />);
		expect(html).toContain("No trump");
	});

	it("renders no buttons without onPlay", () => {
		const html = renderToStaticMarkup(<Table view={dealtView(1)} />);
		expect(buttons(html)).toEqual([]);
	});

	it("makes every card clickable on the viewer's turn", () => {
		// Dealer is seat 0, so seat 1 leads: the viewer at seat 1 may play any card.
		const v = dealtView(1);
		const html = renderToStaticMarkup(<Table view={v} onPlay={() => {}} />);
		const cards = buttons(seatMarkup(html, "bottom"));
		expect(cards).toHaveLength(13);
		for (const button of cards) {
			expect(button).not.toContain("disabled");
		}
	});

	it("disables every card with 'Not your turn' off the viewer's turn", () => {
		const html = renderToStaticMarkup(
			<Table view={dealtView(0)} onPlay={() => {}} />,
		);
		const cards = buttons(seatMarkup(html, "bottom"));
		expect(cards).toHaveLength(13);
		for (const button of cards) {
			expect(button).toContain("disabled");
			expect(button).toContain('title="Not your turn"');
		}
	});

	it("enables only the cards in view.you.legal", () => {
		// The deal gives seat 2 no card of the led suit, so every card is legal there.
		// A restricted set is set by hand to check that Table passes view.you.legal through.
		const dealt = leadPlayedView(2);
		const v = {
			...dealt,
			you: { ...dealt.you, legal: dealt.you.cards.slice(0, 2) },
		};
		const html = renderToStaticMarkup(<Table view={v} onPlay={() => {}} />);
		const cards = buttons(seatMarkup(html, "bottom"));
		expect(cards.filter((button) => !button.includes("disabled"))).toHaveLength(
			v.you.legal.length,
		);
		for (const button of cards.filter((b) => b.includes("disabled"))) {
			expect(button).toContain('title="You must follow suit"');
		}
	});

	it("renders no buttons for opponents, even with onPlay", () => {
		const html = renderToStaticMarkup(
			<Table view={leadPlayedView(0)} onPlay={() => {}} />,
		);
		for (const position of ["left", "top", "right"]) {
			expect(buttons(seatMarkup(html, position))).toEqual([]);
		}
	});

	it("shows the points of both sides", () => {
		const v = playedHandView(0);
		expect(v.points[0] + v.points[1]).toBeGreaterThan(0);
		const html = renderToStaticMarkup(<Table view={v} />);
		expect(sideRow(html, 0)).toContain("You &amp; partner");
		expect(sideRow(html, 0)).toContain(`<td>${v.points[0]}</td>`);
		expect(sideRow(html, 1)).toContain("Opponents");
		expect(sideRow(html, 1)).toContain(`<td>${v.points[1]}</td>`);
	});
});
