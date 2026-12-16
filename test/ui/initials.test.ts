import { describe, expect, it } from "vitest";
import { initials } from "../../src/ui/initials.js";

describe("initials", () => {
	it("uses the first letter of the first two words", () => {
		expect(initials("Ada Lovelace")).toBe("AL");
		expect(initials("Alan Mathison Turing")).toBe("AM");
	});

	it("uses one letter for a single word and upper-cases it", () => {
		expect(initials("bot")).toBe("B");
	});

	it("ignores extra whitespace", () => {
		expect(initials("  ada   lovelace ")).toBe("AL");
	});

	it("is empty for a blank name", () => {
		expect(initials("   ")).toBe("");
	});
});
