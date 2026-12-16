import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Play, Seat } from "../../src/types.js";
import { Trick } from "../../src/ui/Trick.js";

const POSITIONS = ["bottom", "left", "top", "right"] as const;

// The markup of one slot: from its data-position attribute up to the next slot.
function slotMarkup(html: string, position: string): string {
	const start = html.indexOf(`data-position="${position}"`);
	if (start === -1) throw new Error(`no slot for ${position}`);
	const next = html.indexOf('data-position="', start + 1);
	return html.slice(start, next === -1 ? undefined : next);
}

describe("Trick", () => {
	it("puts a seat's play in the slot for that seat's position from the viewer", () => {
		// Viewer 0: seat 2 sits on top, seat 0 at the bottom.
		const plays: Play[] = [
			{ seat: 2, card: { suit: "hearts", rank: 12 } },
			{ seat: 0, card: { suit: "spades", rank: 10 } },
		];
		const html = renderToStaticMarkup(<Trick plays={plays} viewer={0} />);
		expect(slotMarkup(html, "top")).toContain('aria-label="Queen of hearts"');
		expect(slotMarkup(html, "bottom")).toContain('aria-label="10 of spades"');
		expect(slotMarkup(html, "left")).not.toContain("aria-label");
		expect(slotMarkup(html, "right")).not.toContain("aria-label");
	});

	it("rotates the positions for a different viewer", () => {
		// Viewer 2: seat 0 is on top, seat 3 is on the left.
		const plays: Play[] = [{ seat: 0, card: { suit: "clubs", rank: 14 } }];
		const html = renderToStaticMarkup(<Trick plays={plays} viewer={2} />);
		expect(slotMarkup(html, "top")).toContain('aria-label="Ace of clubs"');
		expect(slotMarkup(html, "left")).not.toContain("aria-label");
	});

	it("renders an empty slot for every seat that has not played", () => {
		const html = renderToStaticMarkup(<Trick plays={[]} viewer={1} />);
		for (const position of POSITIONS) {
			expect(slotMarkup(html, position)).not.toContain("aria-label");
		}
	});

	it("marks only the slots that have a play, for the entry animation", () => {
		const plays: Play[] = [{ seat: 3, card: { suit: "clubs", rank: 9 } }];
		const html = renderToStaticMarkup(<Trick plays={plays} viewer={0} />);
		// Viewer 0: seat 3 is on the right.
		expect(slotMarkup(html, "right")).toContain("played");
		expect(slotMarkup(html, "bottom")).not.toContain("played");
		expect(slotMarkup(html, "left")).not.toContain("played");
		expect(slotMarkup(html, "top")).not.toContain("played");
	});

	it("sweeps the trick toward the winner's position once it is complete", () => {
		const plays: Play[] = [
			{ seat: 0, card: { suit: "hearts", rank: 2 } },
			{ seat: 1, card: { suit: "hearts", rank: 3 } },
			{ seat: 2, card: { suit: "hearts", rank: 4 } },
			{ seat: 3, card: { suit: "spades", rank: 14 } },
		];
		// Viewer 0: seat 3 is on the right.
		const html = renderToStaticMarkup(
			<Trick plays={plays} viewer={0} winner={3} />,
		);
		expect(html.slice(0, html.indexOf(">"))).toContain("sweep-right");
		expect(html.slice(0, html.indexOf(">"))).not.toContain("sweep-top");
	});

	it("does not sweep without a winner", () => {
		const html = renderToStaticMarkup(<Trick plays={[]} viewer={0} />);
		expect(html.slice(0, html.indexOf(">"))).not.toContain("sweep-");
	});

	it("renders one slot per table position for every viewer", () => {
		const viewers: Seat[] = [0, 1, 2, 3];
		for (const viewer of viewers) {
			const html = renderToStaticMarkup(<Trick plays={[]} viewer={viewer} />);
			const count = html.split("data-position=").length - 1;
			expect(count).toBe(4);
		}
	});
});
