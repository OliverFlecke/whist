import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { View } from "../../src/types.js";
import { Bidding } from "../../src/ui/Bidding.js";

const base: View = {
	seat: 0,
	dealer: 3,
	trump: null,
	phase: "bidding",
	bid: null,
	passed: [],
	turn: 0,
	lastTrick: null,
	trick: [],
	tricks: [0, 0],
	points: [0, 0],
	gameTricks: [0, 0],
	handOver: false,
	handsPlayed: 0,
	winner: null,
	gamesWon: [0, 0],
	you: { cards: [], legal: [] },
	hands: [],
	history: [],
} as unknown as View;

const noop = () => {};
const render = (v: View) =>
	renderToStaticMarkup(
		<Bidding view={v} onBid={noop} onPass={noop} onTrump={noop} />,
	);

describe("Bidding", () => {
	it("offers a bid and a pass on your turn", () => {
		const html = render(base);
		expect(html).toContain("Bid");
		expect(html).toContain("Pass");
		expect(html).toContain("<select");
	});

	it("shows only the waiting text when another seat is bidding", () => {
		const html = render({ ...base, turn: 2 });
		expect(html).toContain("Waiting for Across");
		expect(html).not.toContain("<select");
	});

	it("offers trump suits to the bid winner", () => {
		const html = render({
			...base,
			phase: "trump",
			turn: 0,
			bid: { seat: 0, tricks: 8 },
		});
		expect(html).toContain("Choose trump");
		expect(html).toContain("spades");
	});

	it("renders nothing during play", () => {
		expect(render({ ...base, phase: "play" })).toBe("");
	});
});
