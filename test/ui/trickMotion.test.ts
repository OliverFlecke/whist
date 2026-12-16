import { describe, expect, it } from "vitest";
import type { Seat } from "../../src/types.js";
import { sweepPositionFor } from "../../src/ui/trickMotion.js";

type Position = "bottom" | "left" | "top" | "right";

// For each viewer, the table position of every winner seat (indexed by seat). Seats run clockwise, so the left of seat n is seat n + 1.
const POSITION_OF_WINNER: Record<Seat, readonly Position[]> = {
	0: ["bottom", "left", "top", "right"],
	1: ["right", "bottom", "left", "top"],
	2: ["top", "right", "bottom", "left"],
	3: ["left", "top", "right", "bottom"],
};

describe("sweepPositionFor", () => {
	for (const viewer of [0, 1, 2, 3] as const) {
		it(`places each winner's side for viewer ${viewer}`, () => {
			for (const winner of [0, 1, 2, 3] as const) {
				expect(sweepPositionFor(viewer, winner)).toBe(
					POSITION_OF_WINNER[viewer][winner],
				);
			}
		});
	}
});
