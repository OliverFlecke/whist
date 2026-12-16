import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "../../src/ui/Button.js";

describe("Button", () => {
	it("is a button of type button by default", () => {
		expect(renderToStaticMarkup(<Button>Go</Button>)).toMatch(
			/^<button type="button"/,
		);
	});

	it("lets a caller set type=submit", () => {
		expect(renderToStaticMarkup(<Button type="submit">Go</Button>)).toMatch(
			/^<button type="submit"/,
		);
	});
});
