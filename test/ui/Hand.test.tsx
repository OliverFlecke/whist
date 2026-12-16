import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Card } from "../../src/types.js";
import { Hand } from "../../src/ui/Hand.js";

function labels(html: string): string[] {
	return [...html.matchAll(/aria-label="([^"]*)"/g)].map(
		(match) => match[1] ?? "",
	);
}

// Each opening <button> tag, so attributes can be read per card.
function buttons(html: string): string[] {
	return [...html.matchAll(/<button[^>]*>/g)].map((match) => match[0]);
}

function titleOf(button: string): string | undefined {
	return button.match(/title="([^"]*)"/)?.[1];
}

describe("Hand", () => {
	it("renders exactly the cards it is given", () => {
		const cards: Card[] = [
			{ suit: "hearts", rank: 12 },
			{ suit: "clubs", rank: 2 },
			{ suit: "spades", rank: 14 },
		];
		const html = renderToStaticMarkup(<Hand cards={cards} />);
		expect(labels(html)).toEqual([
			"Queen of hearts",
			"2 of clubs",
			"Ace of spades",
		]);
	});

	it("renders no cards for an empty hand", () => {
		expect(labels(renderToStaticMarkup(<Hand cards={[]} />))).toEqual([]);
	});

	it("renders no buttons without onPlay", () => {
		const cards: Card[] = [{ suit: "hearts", rank: 12 }];
		const legal: Card[] = [{ suit: "hearts", rank: 12 }];
		const html = renderToStaticMarkup(<Hand cards={cards} legal={legal} />);
		expect(buttons(html)).toEqual([]);
	});

	it("enables only the legal cards and explains the others", () => {
		const cards: Card[] = [
			{ suit: "hearts", rank: 12 },
			{ suit: "clubs", rank: 2 },
			{ suit: "spades", rank: 14 },
		];
		// Separate objects: legal is matched by suit and rank, not identity.
		const legal: Card[] = [{ suit: "hearts", rank: 12 }];
		const html = renderToStaticMarkup(
			<Hand cards={cards} legal={legal} onPlay={() => {}} />,
		);
		const [first, second, third] = buttons(html);
		expect(buttons(html)).toHaveLength(3);
		expect(first).not.toContain("disabled");
		expect(titleOf(first ?? "")).toBeUndefined();
		expect(second).toContain("disabled");
		expect(titleOf(second ?? "")).toBe("You must follow suit");
		expect(third).toContain("disabled");
		expect(titleOf(third ?? "")).toBe("You must follow suit");
	});

	it("says it is not your turn when no card is legal", () => {
		const cards: Card[] = [
			{ suit: "hearts", rank: 12 },
			{ suit: "clubs", rank: 2 },
		];
		const html = renderToStaticMarkup(
			<Hand cards={cards} legal={[]} onPlay={() => {}} />,
		);
		for (const button of buttons(html)) {
			expect(button).toContain("disabled");
			expect(titleOf(button)).toBe("Not your turn");
		}
	});
});
