// Text for cards: accessible names and visible labels. Pure, no React.

import type { Card, Rank, Suit } from "../types.js";

const FACE_NAMES: Partial<Record<Rank, string>> = {
	11: "Jack",
	12: "Queen",
	13: "King",
	14: "Ace",
};

const FACE_SHORT: Partial<Record<Rank, string>> = {
	11: "J",
	12: "Q",
	13: "K",
	14: "A",
};

const SUIT_GLYPHS: Record<Suit, string> = {
	spades: "♠",
	hearts: "♥",
	diamonds: "♦",
	clubs: "♣",
};

// Full name for screen readers, e.g. "Queen of hearts" or "10 of spades".
export function cardName(card: Card): string {
	return `${FACE_NAMES[card.rank] ?? String(card.rank)} of ${card.suit}`;
}

// Short rank shown on the card face, e.g. "Q" or "10".
export function rankShort(rank: Rank): string {
	return FACE_SHORT[rank] ?? String(rank);
}

export function suitGlyph(suit: Suit): string {
	return SUIT_GLYPHS[suit];
}
