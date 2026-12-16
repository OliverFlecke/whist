import { describe, expect, it } from "vitest";
import type { Card } from "../../src/types.js";
import { sortHand } from "../../src/ui/sortHand.js";

const c = (suit: Card["suit"], rank: Card["rank"]): Card => ({ suit, rank });

describe("sortHand", () => {
	it("orders by suit, then by rank high to low", () => {
		const hand = [
			c("clubs", 2),
			c("hearts", 10),
			c("spades", 3),
			c("hearts", 14),
			c("spades", 12),
		];
		expect(sortHand(hand)).toEqual([
			c("spades", 12),
			c("spades", 3),
			c("hearts", 14),
			c("hearts", 10),
			c("clubs", 2),
		]);
	});

	it("does not mutate its input", () => {
		const hand = [c("clubs", 2), c("spades", 14)];
		sortHand(hand);
		expect(hand).toEqual([c("clubs", 2), c("spades", 14)]);
	});
});
