import { describe, expect, it } from "vitest";
import { chooseCard } from "../src/bot.js";
import {
	chooseTrump,
	dealHands,
	decide,
	dispatch,
	emptyGame,
	evolve,
	type Game,
	legalPlays,
	makeDeck,
	replay,
	shuffle,
	trickWinner,
	view,
} from "../src/engine.js";
import { checkConfig, PRESETS, resolveConfig } from "../src/rules.js";
import type {
	ActiveHand,
	Card,
	Event,
	Match,
	PresetName,
	Trick,
} from "../src/types.js";

// Throws instead of asserting: keeps tests free of non-null assertions.
function must<T>(value: T | null | undefined): T {
	if (value === null || value === undefined)
		throw new Error("expected a value");
	return value;
}
const stateOf = (g: Game): Match => must(g.state);
const handOf = (g: Game): ActiveHand => must(stateOf(g).hand);

// Deterministic rng so every test run plays the same matches.
function seeded(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 2 ** 32;
	};
}

const c = (suit: Card["suit"], rank: Card["rank"]): Card => ({ suit, rank });

function startGame(name: PresetName = "modern-short", dealer = 0): Game {
	return dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig(name),
		dealer: dealer as 0 | 1 | 2 | 3,
	});
}

// Deal and play with bots until the match has a winner.
function playToEnd(game: Game, rng: () => number): Game {
	let g = game;
	for (let guard = 0; guard < 100_000; guard++) {
		const m = g.state;
		if (!m) throw new Error("no match");
		if (m.winner !== null) return g;
		const hand = m.hand;
		if (!hand) {
			// No-target games end by hand once a few hands are played and the scores differ.
			if (
				m.config.target === null &&
				m.handsPlayed >= 4 &&
				m.points[0] !== m.points[1]
			)
				g = dispatch(g, { type: "endGame" });
			else g = dispatch(g, { type: "dealHand" }, rng);
			continue;
		}
		// Bidding: open at the minimum, then pass. Trump: the first suit.
		if (hand.phase === "bidding") {
			g =
				hand.bid === null
					? dispatch(g, { type: "bid", seat: hand.turn, tricks: 7 })
					: dispatch(g, { type: "pass", seat: hand.turn }, rng);
			continue;
		}
		if (hand.phase === "trump") {
			g = dispatch(g, { type: "chooseTrump", seat: hand.turn, suit: "spades" });
			continue;
		}
		const card = chooseCard(hand, hand.turn, rng);
		g = dispatch(g, { type: "playCard", seat: hand.turn, card }, rng);
	}
	throw new Error("match did not finish");
}

// Plays the next `count` cards of the current hand with bots.
function playCards(game: Game, count: number, rng: () => number): Game {
	let g = game;
	for (let i = 0; i < count; i++) {
		const hand = handOf(g);
		const card = chooseCard(hand, hand.turn, rng);
		g = dispatch(g, { type: "playCard", seat: hand.turn, card });
	}
	return g;
}

describe("deck and dealing", () => {
	it("deck has 52 unique cards", () => {
		const deck = makeDeck();
		expect(deck).toHaveLength(52);
		expect(new Set(deck.map((card) => card.suit + card.rank)).size).toBe(52);
	});

	it("deals 13 each, starting left of the dealer; dealer gets the last card", () => {
		const deck = makeDeck();
		const hands = dealHands(deck, 2);
		expect([0, 1, 2, 3].map((s) => hands[s as 0].length)).toEqual([
			13, 13, 13, 13,
		]);
		const last = must(deck.at(-1));
		expect(hands[2]).toContainEqual(last);
	});

	it("shuffle keeps every item", () => {
		const out = shuffle([1, 2, 3, 4, 5], seeded(7));
		expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
	});
});

describe("trump", () => {
	it("turned trump is the suit of the last card of the deck", () => {
		const deck = makeDeck();
		const config = resolveConfig("long");
		expect(chooseTrump(deck, config, 0)).toBe(must(deck.at(-1)).suit);
	});

	it("rotate trump follows hearts, clubs, diamonds, spades", () => {
		const config = resolveConfig("long", { trump: "rotate" });
		const deck = makeDeck();
		const suits = [0, 1, 2, 3].map((n) => chooseTrump(deck, config, n));
		expect(suits).toEqual(["hearts", "clubs", "diamonds", "spades"]);
	});
});

describe("tricks", () => {
	it("trump beats led suit, led suit beats off-suit", () => {
		const trick: Trick = [
			{ seat: 0, card: c("hearts", 5) },
			{ seat: 1, card: c("hearts", 9) },
			{ seat: 2, card: c("spades", 14) },
			{ seat: 3, card: c("diamonds", 14) },
		];
		expect(trickWinner(trick, "clubs").seat).toBe(1);
		expect(trickWinner(trick, "spades").seat).toBe(2);
	});

	it("legalPlays: follow suit when able, otherwise any card", () => {
		const hands = dealHands(makeDeck(), 0);
		const hand = {
			hands,
			trump: "clubs" as const,
			honours: [0, 0] as const,
			turn: 1 as const,
			trick: [{ seat: 0 as const, card: must(hands[1][0]) }],
			lastTrick: null,
			tricks: [0, 0] as const,
			history: [],
			phase: "play" as const,
			bid: null,
			passed: [],
		};
		const led = must(hand.trick[0]).card.suit;
		const legal = legalPlays(hand, 2);
		if (hands[2].some((card) => card.suit === led)) {
			expect(legal.every((card) => card.suit === led)).toBe(true);
		} else {
			expect(legal).toEqual(hands[2]);
		}
	});

	it("records the last completed trick", () => {
		let g = startGame();
		g = dispatch(g, { type: "dealHand" }, seeded(3));
		for (let i = 0; i < 4; i++) {
			const hand = handOf(g);
			g = dispatch(g, {
				type: "playCard",
				seat: hand.turn,
				card: chooseCard(hand, hand.turn, seeded(i)),
			});
		}
		expect(handOf(g).trick).toEqual([]);
		expect(stateOf(g).lastTrick).toHaveLength(4);
	});
});

describe("commands are checked", () => {
	it("rejects a play out of turn", () => {
		const g = dispatch(startGame(), { type: "dealHand" }, seeded(1));
		const hand = handOf(g);
		const other = ((hand.turn + 1) % 4) as 0 | 1 | 2 | 3;
		const card = must(hand.hands[other][0]);
		expect(() =>
			decide(g.state, { type: "playCard", seat: other, card }),
		).toThrow("turn");
	});

	it("rejects a card the seat does not hold", () => {
		const g = dispatch(startGame(), { type: "dealHand" }, seeded(1));
		const hand = handOf(g);
		const stranger = must(
			hand.hands[((hand.turn + 1) % 4) as 0 | 1 | 2 | 3][0],
		);
		expect(() =>
			decide(g.state, { type: "playCard", seat: hand.turn, card: stranger }),
		).toThrow("not in hand");
	});

	it("rejects dealing while a hand is in progress", () => {
		const g = dispatch(startGame(), { type: "dealHand" }, seeded(1));
		expect(() => decide(g.state, { type: "dealHand" })).toThrow(
			"hand already in progress",
		);
	});

	it("rejects an invalid config", () => {
		expect(() =>
			resolveConfig("modern-short", { honours: "bogus" as "none" }),
		).toThrow();
		expect(() => resolveConfig("modern-short", { target: 0 })).toThrow();
		expect(() => checkConfig({ ...PRESETS.long, gamesToWin: 0 })).toThrow();
	});
});

describe("end of hand", () => {
	it("the 13th card emits handScored and leaves no hand in progress", () => {
		const almost = playCards(
			dispatch(startGame(), { type: "dealHand" }, seeded(8)),
			51,
			seeded(9),
		);
		expect(almost.events.at(-1)?.type).toBe("cardPlayed");
		const hand = handOf(almost);
		const card = chooseCard(hand, hand.turn, seeded(10));
		const g = dispatch(almost, { type: "playCard", seat: hand.turn, card });
		expect(g.events.slice(-2).map((e) => e.type)).toEqual([
			"cardPlayed",
			"handScored",
		]);
		expect(stateOf(g).hand).toBeNull();
	});

	it("dealHand is rejected during a hand and allowed after handScored", () => {
		const almost = playCards(
			dispatch(startGame(), { type: "dealHand" }, seeded(8)),
			51,
			seeded(9),
		);
		expect(() => decide(almost.state, { type: "dealHand" })).toThrow(
			"hand already in progress",
		);
		const hand = handOf(almost);
		const card = chooseCard(hand, hand.turn, seeded(10));
		const finished = dispatch(almost, {
			type: "playCard",
			seat: hand.turn,
			card,
		});
		const next = dispatch(finished, { type: "dealHand" }, seeded(11));
		expect(next.events.at(-1)?.type).toBe("handDealt");
		expect(stateOf(next).hand).not.toBeNull();
	});

	it("match.lastTrick is the 13th trick and survives the deal of the next hand", () => {
		const almost = playCards(
			dispatch(startGame(), { type: "dealHand" }, seeded(8)),
			51,
			seeded(9),
		);
		const hand = handOf(almost);
		const card = chooseCard(hand, hand.turn, seeded(10));
		const finished = dispatch(almost, {
			type: "playCard",
			seat: hand.turn,
			card,
		});
		expect(stateOf(finished).lastTrick).toHaveLength(4);
		expect(stateOf(finished).lastTrick).toContainEqual({
			seat: hand.turn,
			card,
		});
		const next = dispatch(finished, { type: "dealHand" }, seeded(11));
		expect(stateOf(next).lastTrick).toEqual(stateOf(finished).lastTrick);
	});
});

describe("immutability", () => {
	it("dispatch never changes the previous game", () => {
		const before = startGame();
		const snapshot = JSON.stringify(before);
		const after = dispatch(before, { type: "dealHand" }, seeded(9));
		expect(JSON.stringify(before)).toBe(snapshot);
		expect(after).not.toBe(before);
		expect(after.events).toHaveLength(2);
	});

	it("evolve does not mutate the match it is given", () => {
		const g = dispatch(startGame(), { type: "dealHand" }, seeded(2));
		const match = g.state as Match;
		const snapshot = JSON.stringify(match);
		const hand = must(match.hand);
		const card = chooseCard(hand, hand.turn, seeded(4));
		evolve(match, { type: "cardPlayed", seat: hand.turn, card });
		expect(JSON.stringify(match)).toBe(snapshot);
	});
});

describe("event sourcing", () => {
	it("replaying the event log rebuilds the same state", () => {
		const game = playToEnd(startGame("british-short", 1), seeded(11));
		const rebuilt = replay(game.events);
		expect(rebuilt.state).toEqual(game.state);
	});

	it("the log survives a JSON round trip", () => {
		const game = playToEnd(startGame("long"), seeded(12));
		const stored: Event[] = JSON.parse(JSON.stringify(game.events));
		expect(replay(stored).state).toEqual(game.state);
	});

	it("handDealt stores the shuffled hands, so replay needs no rng", () => {
		const g = dispatch(startGame(), { type: "dealHand" }, seeded(5));
		const dealt = must(g.events.at(-1));
		expect(dealt.type).toBe("handDealt");
		expect(replay(g.events).state).toEqual(g.state);
	});
});

describe("projection", () => {
	it("a seat sees its own cards and only the count of others'", () => {
		const g = dispatch(startGame(), { type: "dealHand" }, seeded(6));
		const match = stateOf(g);
		const v = view(match, 0);
		expect(v.you.cards).toEqual(must(match.hand).hands[0]);
		expect(v.opponents.map((o) => o.count)).toEqual([13, 13, 13]);
		const json = JSON.stringify(v);
		for (const seat of [1, 2, 3] as const) {
			for (const card of must(match.hand).hands[seat]) {
				expect(json).not.toContain(JSON.stringify(card));
			}
		}
	});

	it("legal cards are only offered to the seat whose turn it is", () => {
		const g = dispatch(startGame(), { type: "dealHand" }, seeded(6));
		const turn = handOf(g).turn;
		const other = ((turn + 1) % 4) as 0 | 1 | 2 | 3;
		expect(view(stateOf(g), turn).you.legal.length).toBeGreaterThan(0);
		expect(view(stateOf(g), other).you.legal).toEqual([]);
	});
});

describe("scoring", () => {
	it("honours are counted per side from the dealt hands", () => {
		const hands = dealHands(makeDeck(), 0);
		const trump = "spades" as const;
		// Seat 0 (side 0) holds the four top spades.
		const topSpades: Card[] = [
			c(trump, 14),
			c(trump, 13),
			c(trump, 12),
			c(trump, 11),
		];
		const noTopTrump = (cards: readonly Card[]) =>
			cards.filter((card) => !(card.suit === trump && card.rank >= 11));
		const dealt = {
			0: topSpades,
			1: noTopTrump(hands[1]),
			2: noTopTrump(hands[2]),
			3: noTopTrump(hands[3]),
		};
		const start = evolve(null, {
			type: "matchStarted",
			config: resolveConfig("modern-short"),
			dealer: 0,
		});
		const m = evolve(start, { type: "handDealt", hands: dealt, trump });
		expect(must(m.hand).honours).toEqual([4, 0]);
	});

	it("every preset plays a full match to a winner", () => {
		for (const name of Object.keys(PRESETS) as PresetName[]) {
			const g = playToEnd(startGame(name), seeded(21));
			const m = stateOf(g);
			expect(m.winner, name).not.toBeNull();
			expect(m.gamesWon[must(m.winner)], name).toBeGreaterThanOrEqual(
				resolveConfig(name).gamesToWin,
			);
		}
	});

	it("stakes: game and rubber bonuses are awarded", () => {
		const g = playToEnd(startGame("british-short"), seeded(31));
		const cfg = resolveConfig("british-short", { stakes: true });
		const m = replay([
			{ type: "matchStarted", config: cfg, dealer: 0 } as Event,
			...g.events.slice(1),
		]).state as Match;
		const total = m.stakes[0] + m.stakes[1];
		expect(total).toBeGreaterThanOrEqual(3); // one game plus the rubber bonus
	});

	it("a finished match rejects further deals", () => {
		const g = playToEnd(startGame("long"), seeded(41));
		expect(() => decide(g.state, { type: "dealHand" })).toThrow(
			"match is over",
		);
	});
});
