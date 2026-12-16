import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Card } from "../../src/types.js";
import { Hand } from "../../src/ui/Hand.js";

function labels(html: string): string[] {
	return [...html.matchAll(/aria-label="([^"]*)"/g)].map(
		(match) => match[1] ?? "",
	);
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
});
