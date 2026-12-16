import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
	PRESET_LABELS,
	PRESET_NAMES,
	presetSummary,
} from "../../src/ui/presetSummary.js";
import { Rules } from "../../src/ui/Rules.js";

describe("Rules", () => {
	const html = renderToStaticMarkup(<Rules />);

	it("describes every game mode with its label and summary", () => {
		for (const name of PRESET_NAMES) {
			expect(html).toContain(PRESET_LABELS[name]);
			expect(html).toContain(presetSummary(name));
		}
	});

	it("shows worked examples as expandable details", () => {
		expect(html).toContain("<details");
		expect(html).toContain("Highest trump wins");
	});
});

describe("Rules: family rules", () => {
	const html = renderToStaticMarkup(<Rules />);

	it("explains the bidding round, trump choice and scoring", () => {
		expect(html).toContain("Family rules");
		expect(html).toContain("cannot bid again");
		expect(html).toContain("bid winner chooses trump");
	});
});
