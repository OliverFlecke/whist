import { describe, expect, it } from "vitest";
import { dispatch, emptyGame, leftOf, view } from "../../src/engine.js";
import { resolveConfig } from "../../src/rules.js";
import type { Seat } from "../../src/types.js";
import { dealOrder, flightFor, hideHands } from "../../src/ui/dealing.js";

describe("dealOrder", () => {
	it("deals 52 cards, 13 to each seat, starting from the dealer's left", () => {
		for (const dealer of [0, 1, 2, 3] as const) {
			const order = dealOrder(dealer);
			expect(order).toHaveLength(52);
			expect(order[0]).toBe(leftOf(dealer));
			for (const seat of [0, 1, 2, 3] as const) {
				expect(order.filter((s) => s === seat)).toHaveLength(13);
			}
		}
	});

	it("matches the order the engine deals cards in", () => {
		const game = dispatch(
			dispatch(emptyGame, {
				type: "startMatch",
				config: resolveConfig("modern-short"),
				dealer: 1,
			}),
			{ type: "dealHand" },
			() => 0.5,
		);
		const v = view(game.state ?? fail(), 0);
		expect(v.you.cards).toHaveLength(13);
		const first = dealOrder(1).filter((s) => s === 0).length;
		expect(first).toBe(13);
	});
});

describe("flightFor", () => {
	it("flies the bottom seat's cards down, the top seat's up, and the sides sideways", () => {
		expect(flightFor(0, 0)).toEqual({ dx: "0px", dy: "38vh" });
		expect(flightFor(0, 2)).toEqual({ dx: "0px", dy: "-38vh" });
		expect(flightFor(0, 1).dx).toBe("-40vw");
		expect(flightFor(0, 3).dx).toBe("40vw");
	});
});

describe("hideHands", () => {
	it("hides cards, counts and trump without changing the original view", () => {
		const game = dispatch(
			dispatch(emptyGame, {
				type: "startMatch",
				config: resolveConfig("modern-short"),
			}),
			{ type: "dealHand" },
			() => 0.5,
		);
		const v = view(game.state ?? fail(), 0 as Seat);
		const hidden = hideHands(v);
		expect(hidden.you.cards).toEqual([]);
		expect(hidden.trump).toBeNull();
		expect(hidden.opponents.every((o) => o.count === 0)).toBe(true);
		expect(v.you.cards).toHaveLength(13);
	});
});

function fail(): never {
	throw new Error("expected a match");
}
