import { describe, expect, it } from "vitest";
import { leftOf } from "../../src/engine.js";
import type { Seat } from "../../src/types.js";
import { dealerFor, needleAngle } from "../../src/ui/starter.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3];

describe("dealerFor", () => {
	it("puts the dealer on the leader's right, so the leader is the dealer's left", () => {
		for (const leader of SEATS) {
			expect(leftOf(dealerFor(leader))).toBe(leader);
		}
	});
});

describe("needleAngle", () => {
	it("points at the leader's place from each viewer's seat", () => {
		// From seat 0: top is 2, right is 3, bottom is 0, left is 1.
		expect(needleAngle(0, 0)).toBe(180);
		expect(needleAngle(0, 1)).toBe(270);
		expect(needleAngle(0, 2)).toBe(0);
		expect(needleAngle(0, 3)).toBe(90);
	});

	it("always gives the viewer's own seat at the bottom (180 degrees)", () => {
		for (const viewer of SEATS) {
			expect(needleAngle(viewer, viewer)).toBe(180);
		}
	});
});
