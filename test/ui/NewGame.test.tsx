import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PresetName } from "../../src/types.js";
import { NewGame } from "../../src/ui/NewGame.js";
import { presetSummary } from "../../src/ui/presetSummary.js";

const PRESETS: readonly PresetName[] = [
	"long",
	"american-short",
	"british-short",
	"modern-short",
	"family",
];

const html = renderToStaticMarkup(<NewGame onStart={() => {}} />);

describe("NewGame", () => {
	it("renders one radio input per preset in a shared preset group", () => {
		expect(html.match(/type="radio"/g)).toHaveLength(PRESETS.length);
		expect(html.match(/name="preset"/g)).toHaveLength(PRESETS.length);
		for (const name of PRESETS) {
			expect(html).toContain(`value="${name}"`);
		}
	});

	it("checks modern-short by default and no other preset", () => {
		const checked = html.match(/<input[^>]*checked[^>]*>/g) ?? [];
		expect(checked).toHaveLength(1);
		expect(checked[0]).toContain('value="modern-short"');
	});

	it("shows the one-sentence summary for each preset", () => {
		for (const name of PRESETS) {
			expect(html).toContain(presetSummary(name));
		}
	});
});
