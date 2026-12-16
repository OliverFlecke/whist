import { describe, expect, it } from "vitest";
import { fixtureView } from "../../src/ui/fixture.js";

describe("fixtureView", () => {
	it("is seat 0's view", () => {
		expect(fixtureView().seat).toBe(0);
	});

	it("deals 13 cards to the viewer and 13 to each opponent", () => {
		const v = fixtureView();
		expect(v.you.cards).toHaveLength(13);
		expect(v.opponents.map((opponent) => opponent.count)).toEqual([13, 13, 13]);
		const total =
			v.you.cards.length +
			v.opponents.reduce((sum, opponent) => sum + opponent.count, 0);
		expect(total).toBe(52);
	});

	it("has a trump suit", () => {
		expect(fixtureView().trump).not.toBeNull();
	});
});
