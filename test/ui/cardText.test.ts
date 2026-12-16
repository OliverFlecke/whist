import { describe, expect, it } from "vitest";
import { cardName, rankShort, suitGlyph } from "../../src/ui/cardText.js";

describe("cardName", () => {
	it("names face cards in full", () => {
		expect(cardName({ suit: "hearts", rank: 12 })).toBe("Queen of hearts");
		expect(cardName({ suit: "clubs", rank: 11 })).toBe("Jack of clubs");
		expect(cardName({ suit: "diamonds", rank: 13 })).toBe("King of diamonds");
		expect(cardName({ suit: "spades", rank: 14 })).toBe("Ace of spades");
	});

	it("names pip cards by number", () => {
		expect(cardName({ suit: "spades", rank: 10 })).toBe("10 of spades");
		expect(cardName({ suit: "clubs", rank: 2 })).toBe("2 of clubs");
	});
});

describe("rankShort", () => {
	it("abbreviates face cards to one letter and keeps pip numbers", () => {
		expect(rankShort(11)).toBe("J");
		expect(rankShort(12)).toBe("Q");
		expect(rankShort(13)).toBe("K");
		expect(rankShort(14)).toBe("A");
		expect(rankShort(10)).toBe("10");
	});
});

describe("suitGlyph", () => {
	it("returns the glyph for each suit", () => {
		expect(suitGlyph("spades")).toBe("♠");
		expect(suitGlyph("hearts")).toBe("♥");
		expect(suitGlyph("diamonds")).toBe("♦");
		expect(suitGlyph("clubs")).toBe("♣");
	});
});
