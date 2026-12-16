import { describe, expect, it } from "vitest";
import { sideOf } from "../src/engine.js";
import { seatsFor } from "../src/layout.js";
import type { Seat } from "../src/types.js";

const SEATS: readonly Seat[] = [0, 1, 2, 3];

describe("seatsFor", () => {
	it("puts seat 0 at the bottom with 1 on the left, 2 on top, 3 on the right", () => {
		expect(seatsFor(0)).toEqual({ bottom: 0, left: 1, top: 2, right: 3 });
	});

	it("rotates clockwise from the viewer for seat 2", () => {
		expect(seatsFor(2)).toEqual({ bottom: 2, left: 3, top: 0, right: 1 });
	});

	it("covers all four seats exactly once for every viewer", () => {
		for (const viewer of SEATS) {
			const { bottom, left, top, right } = seatsFor(viewer);
			const seen = [bottom, left, top, right].sort((a, b) => a - b);
			expect(seen).toEqual([0, 1, 2, 3]);
		}
	});

	it("puts the partner (same side) on top for every viewer", () => {
		for (const viewer of SEATS) {
			const { top } = seatsFor(viewer);
			expect(top).not.toBe(viewer);
			expect(sideOf(top)).toBe(sideOf(viewer));
		}
	});
});
