import { describe, expect, it } from "vitest";
import { PRESETS } from "../../src/rules.js";
import { presetSummary } from "../../src/ui/presetSummary.js";

describe("presetSummary", () => {
	it("gives the odd-trick target and a single game for long whist", () => {
		expect(presetSummary("long")).toBe(
			"First to 10 odd tricks, no honours, single game.",
		);
	});

	it("uses points and best of three for modern honours", () => {
		expect(presetSummary("modern-short")).toBe(
			"First to 5 points, with modern honours, best of three games.",
		);
	});

	it("names British honours and best of three for british-short", () => {
		expect(presetSummary("british-short")).toBe(
			"First to 5 points, with British honours, best of three games.",
		);
	});

	it("is one sentence for every preset", () => {
		for (const name of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) {
			const text = presetSummary(name);
			expect(text).not.toContain("\n");
			expect(text.match(/\./g)).toHaveLength(1);
		}
	});
});
