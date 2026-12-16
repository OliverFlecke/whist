import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LiveRegion } from "../../src/ui/LiveRegion.js";

describe("LiveRegion", () => {
	it("is a polite status region", () => {
		const html = renderToStaticMarkup(
			<LiveRegion messages={["You played Ace of spades"]} />,
		);
		expect(html).toContain('role="status"');
		expect(html).toContain('aria-live="polite"');
	});

	it("renders only the latest message", () => {
		const html = renderToStaticMarkup(
			<LiveRegion messages={["Left played Two of clubs", "Hand over"]} />,
		);
		expect(html).toContain(">Hand over<");
		expect(html).not.toContain("Left played");
	});

	it("renders nothing to read when there are no messages", () => {
		const html = renderToStaticMarkup(<LiveRegion messages={[]} />);
		expect(html).toMatch(/><\/div>$/);
	});
});
