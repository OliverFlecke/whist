import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Card } from "../../src/types.js";
import { Seat } from "../../src/ui/Seat.js";
import styles from "../../src/ui/Seat.module.css";

function labels(html: string): string[] {
	return [...html.matchAll(/aria-label="([^"]*)"/g)].map(
		(match) => match[1] ?? "",
	);
}

describe("Seat", () => {
	it("shows the name and its initials", () => {
		const html = renderToStaticMarkup(
			<Seat name="Ada Lovelace" position="bottom" isTurn={false} />,
		);
		expect(html).toContain(">AL<");
		expect(html).toContain(">Ada Lovelace<");
	});

	it("marks the seat whose turn it is", () => {
		const turn = renderToStaticMarkup(
			<Seat name="bot" position="top" isTurn={true} />,
		);
		expect(turn).toContain('data-turn="true"');
		expect(turn).toContain(styles.turn);

		const notTurn = renderToStaticMarkup(
			<Seat name="bot" position="top" isTurn={false} />,
		);
		expect(notTurn).toContain('data-turn="false"');
		expect(notTurn).not.toContain(styles.turn);
	});

	it("renders only the given cards when it has a hand", () => {
		const hand: Card[] = [
			{ suit: "hearts", rank: 12 },
			{ suit: "clubs", rank: 2 },
		];
		const html = renderToStaticMarkup(
			<Seat name="you" position="bottom" isTurn={false} hand={hand} />,
		);
		expect(labels(html)).toEqual(["Queen of hearts", "2 of clubs"]);
	});

	it("renders one face-down card per back and no faces", () => {
		const html = renderToStaticMarkup(
			<Seat name="bot" position="left" isTurn={false} backs={3} />,
		);
		expect(labels(html)).toEqual([
			"Face-down card",
			"Face-down card",
			"Face-down card",
		]);
	});

	it("sets the position on the root element", () => {
		const html = renderToStaticMarkup(
			<Seat name="bot" position="right" isTurn={false} backs={0} />,
		);
		expect(html).toMatch(/^<div[^>]*data-position="right"/);
	});
});
