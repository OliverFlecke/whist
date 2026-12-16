import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card } from "../../src/ui/Card.js";
import styles from "../../src/ui/Card.module.css";
import { CardBack } from "../../src/ui/CardBack.js";

describe("Card", () => {
	it("labels a face-up card with its full name", () => {
		const html = renderToStaticMarkup(
			<Card card={{ suit: "hearts", rank: 12 }} />,
		);
		expect(html).toContain('role="img"');
		expect(html).toContain('aria-label="Queen of hearts"');
	});

	it("shows the rank and suit glyph as text", () => {
		const html = renderToStaticMarkup(
			<Card card={{ suit: "spades", rank: 10 }} />,
		);
		expect(html).toContain(">10<");
		expect(html).toContain(">♠<");
	});
});

describe("Card colour", () => {
	it("colours hearts and diamonds red", () => {
		for (const suit of ["hearts", "diamonds"] as const) {
			const html = renderToStaticMarkup(<Card card={{ suit, rank: 9 }} />);
			expect(html).toContain(styles.red);
		}
	});

	it("leaves spades and clubs uncoloured", () => {
		for (const suit of ["spades", "clubs"] as const) {
			const html = renderToStaticMarkup(<Card card={{ suit, rank: 9 }} />);
			expect(html).not.toContain(styles.red);
		}
	});
});

describe("CardBack", () => {
	it("labels a face-down card", () => {
		const html = renderToStaticMarkup(<CardBack />);
		expect(html).toContain('role="img"');
		expect(html).toContain('aria-label="Face-down card"');
	});
});
