// Whist engine, event-sourced. No I/O, no mutation.
//
//   decide(state, command, rng) → Event[]   validates a request, emits facts
//   evolve(state, event)        → State      folds a fact into a new state
//   dispatch(game, command)     → Game       both, keeping the event log
//   replay(events)              → Game       rebuilds state from the log alone
//
// Shuffling is the only randomness, and it happens in decide(). The shuffled
// hands are stored in the handDealt event, so replay never needs an rng.

import { checkConfig } from "./rules.js";
import type {
	ActiveHand,
	Card,
	Command,
	Config,
	Deck,
	Event,
	Hands,
	Match,
	Play,
	Rank,
	Seat,
	Side,
	Suit,
	Trick,
	View,
} from "./types.js";
import { RANKS, SUITS } from "./types.js";

const SEATS = [0, 1, 2, 3] as const satisfies readonly Seat[];
const SIDES = [0, 1] as const satisfies readonly Side[];
const SIDE_OF = [0, 1, 0, 1] as const satisfies readonly Side[];
const LEFT_OF = [1, 2, 3, 0] as const satisfies readonly Seat[];
// whist-drive trump order: hearts, clubs, diamonds, spades, repeating.
const rotatedTrump = (handsPlayed: number): Suit => {
	switch (handsPlayed % 4) {
		case 0:
			return "hearts";
		case 1:
			return "clubs";
		case 2:
			return "diamonds";
		default:
			return "spades";
	}
};
const TOP_HONOURS: readonly Rank[] = [14, 13, 12, 11];

export const sideOf = (seat: Seat): Side => SIDE_OF[seat];
export const leftOf = (seat: Seat): Seat => LEFT_OF[seat];

const sameCard = (a: Card, b: Card): boolean =>
	a.suit === b.suit && a.rank === b.rank;
const forSides = <T>(f: (side: Side) => T): [T, T] => [f(0), f(1)];

export function makeDeck(): Deck {
	return SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank })));
}

export function shuffle<T>(
	items: readonly T[],
	rng: () => number = Math.random,
): T[] {
	const rest = [...items];
	const out: T[] = [];
	while (rest.length > 0) {
		const [next] = rest.splice(Math.floor(rng() * rest.length), 1);
		if (next !== undefined) out.push(next);
	}
	return out;
}

// Deal one card at a time from the dealer's left; the dealer gets the last card.
export function dealHands(deck: Deck, dealer: Seat): Hands {
	const hands: Record<Seat, Card[]> = { 0: [], 1: [], 2: [], 3: [] };
	let seat = leftOf(dealer);
	for (const card of deck) {
		hands[seat].push(card);
		seat = leftOf(seat);
	}
	return hands;
}

// The last card dealt is turned face up; its suit is trump.
// "rotate" ignores the card and follows a fixed suit order instead.
export function chooseTrump(
	deck: Deck,
	config: Config,
	handsPlayed: number,
): Suit {
	const turned = deck.at(-1);
	if (!turned) throw new Error("deck is empty");
	return config.trump === "turned" ? turned.suit : rotatedTrump(handsPlayed);
}

export function countHonours(hands: Hands, trump: Suit): [number, number] {
	return forSides((side) =>
		SEATS.filter((seat) => sideOf(seat) === side).reduce<number>(
			(n, seat) =>
				n +
				hands[seat].filter(
					(c) => c.suit === trump && TOP_HONOURS.includes(c.rank),
				).length,
			0,
		),
	);
}

// Follow suit if able; otherwise any card (discard or ruff).
export function legalPlays(hand: ActiveHand, seat: Seat): readonly Card[] {
	const cards = hand.hands[seat];
	const led = hand.trick[0]?.card.suit;
	if (led === undefined) return cards;
	const follow = cards.filter((c) => c.suit === led);
	return follow.length ? follow : cards;
}

export function trickWinner(trick: Trick, trump: Suit): Play {
	const [first, ...rest] = trick;
	if (!first) throw new Error("empty trick");
	const led = first.card.suit;
	const strength = ({ card }: Play) =>
		(card.suit === trump ? 100 : card.suit === led ? 50 : 0) + card.rank;
	return rest.reduce(
		(best, p) => (strength(p) > strength(best) ? p : best),
		first,
	);
}

// ---- decide: check a command against the state, emit the event it causes ----

export function decide(
	match: Match | null,
	command: Command,
	rng: () => number = Math.random,
): Event[] {
	switch (command.type) {
		case "startMatch": {
			if (match) throw new Error("match already started");
			checkConfig(command.config);
			return [
				{
					type: "matchStarted",
					config: command.config,
					dealer: command.dealer ?? 0,
				},
			];
		}
		case "dealHand": {
			if (!match) throw new Error("no match");
			if (match.winner !== null) throw new Error("match is over");
			if (match.hand) throw new Error("hand already in progress");
			const deck = shuffle(makeDeck(), rng);
			return [
				{
					type: "handDealt",
					hands: dealHands(deck, match.dealer),
					trump: chooseTrump(deck, match.config, match.handsPlayed),
				},
			];
		}
		case "playCard": {
			const hand = match?.hand;
			if (!hand) throw new Error("no hand in progress");
			if (command.seat !== hand.turn)
				throw new Error(`not seat ${command.seat}'s turn`);
			const card = hand.hands[command.seat].find((c) =>
				sameCard(c, command.card),
			);
			if (!card) throw new Error("card not in hand");
			if (!legalPlays(hand, command.seat).includes(card))
				throw new Error("must follow suit");
			const played: Event = { type: "cardPlayed", seat: command.seat, card };
			// Still holding one card means the card being played is the last of the hand.
			const cardsHeld = SEATS.reduce<number>(
				(n, s) => n + hand.hands[s].length,
				0,
			);
			return cardsHeld === 1 ? [played, { type: "handScored" }] : [played];
		}
	}
}

// ---- evolve: fold one event into a new state. Never mutates its inputs. ----

export function evolve(match: Match | null, event: Event): Match {
	switch (event.type) {
		case "matchStarted":
			return {
				config: event.config,
				dealer: event.dealer,
				handsPlayed: 0,
				points: [0, 0],
				gameTricks: [0, 0],
				gamesWon: [0, 0],
				stakes: [0, 0],
				winner: null,
				lastTrick: null,
				hand: null,
			};
		case "handDealt": {
			if (!match) throw new Error("no match");
			const hand: ActiveHand = {
				hands: event.hands,
				trump: event.trump,
				honours: countHonours(event.hands, event.trump),
				turn: leftOf(match.dealer),
				trick: [],
				tricks: [0, 0],
				played: [],
			};
			return { ...match, hand };
		}
		case "cardPlayed": {
			const hand = match?.hand;
			if (!match || !hand) throw new Error("no hand in progress");
			return takeTurn(match, hand, event.seat, event.card);
		}
		case "handScored": {
			const hand = match?.hand;
			if (!match || !hand) throw new Error("no hand in progress");
			return finishHand(match, hand);
		}
	}
}

function takeTurn(
	match: Match,
	hand: ActiveHand,
	seat: Seat,
	card: Card,
): Match {
	const hands: Hands = {
		...hand.hands,
		[seat]: hand.hands[seat].filter((c) => !sameCard(c, card)),
	};
	const trick = [...hand.trick, { seat, card }];
	if (trick.length < 4) {
		return {
			...match,
			hand: { ...hand, hands, trick, turn: leftOf(seat) },
		};
	}

	const winner = trickWinner(trick, hand.trump);
	const tricks = forSides(
		(side) => hand.tricks[side] + (sideOf(winner.seat) === side ? 1 : 0),
	);
	return {
		...match,
		lastTrick: trick,
		hand: {
			...hand,
			hands,
			trick: [],
			tricks,
			played: [...hand.played, ...trick.map((p) => p.card)],
			turn: winner.seat,
		},
	};
}

// First six tricks score nothing; each trick beyond six is an odd trick.
function finishHand(match: Match, hand: ActiveHand): Match {
	const { config } = match;
	const honourValue = (n: number): number => {
		if (config.honours === "modern") return n >= 4 ? 4 : n === 3 ? 2 : 0;
		if (config.honours === "british") return n >= 4 ? 2 : n === 3 ? 1 : 0;
		return 0;
	};
	const odd = forSides((side) => Math.max(0, hand.tricks[side] - 6));
	const points = forSides(
		(side) => match.points[side] + odd[side] + honourValue(hand.honours[side]),
	);
	const scored: Match = {
		...match,
		hand: null,
		handsPlayed: match.handsPlayed + 1,
		dealer: leftOf(match.dealer),
		gameTricks: forSides((side) => match.gameTricks[side] + odd[side]),
		points,
	};
	const reached = SIDES.filter((side) => points[side] >= config.target);
	if (reached.length === 0) return scored;
	const best = reached.reduce((a, b) => (points[b] > points[a] ? b : a));
	return endGame(scored, best);
}

function endGame(match: Match, winner: Side): Match {
	const { config } = match;
	const loser: Side = winner === 0 ? 1 : 0;
	const gamesWon = forSides(
		(side) => match.gamesWon[side] + (side === winner ? 1 : 0),
	);
	let stakes = match.stakes;
	if (config.stakes) {
		const lt = match.gameTricks[loser];
		const gameBonus = lt === 0 ? 3 : lt <= 2 ? 2 : 1; // triple / double / single game
		const rubber = gamesWon[winner] >= config.gamesToWin;
		stakes = forSides(
			(side) =>
				match.stakes[side] +
				(side === winner ? gameBonus + (rubber ? 2 : 0) : 0), // rubber bonus
		);
	}
	return {
		...match,
		gamesWon,
		stakes,
		points: [0, 0],
		gameTricks: [0, 0],
		winner: gamesWon[winner] >= config.gamesToWin ? winner : null,
	};
}

// ---- games: the state plus the log that produced it ----

export type Game = {
	readonly events: readonly Event[];
	readonly state: Match | null;
};

export const emptyGame: Game = { events: [], state: null };

export function dispatch(
	game: Game,
	command: Command,
	rng?: () => number,
): Game {
	const events = decide(game.state, command, rng);
	return {
		events: [...game.events, ...events],
		state: events.reduce<Match | null>(
			(state, event) => evolve(state, event),
			game.state,
		),
	};
}

export function replay(events: readonly Event[]): Game {
	return events.reduce<Game>(
		(game, event) => ({
			events: [...game.events, event],
			state: evolve(game.state, event),
		}),
		emptyGame,
	);
}

// ---- view: what one seat is allowed to see ----

export function view(match: Match, seat: Seat): View {
	const hand = match.hand;
	return {
		seat,
		dealer: match.dealer,
		trump: hand?.trump ?? null,
		turn: hand?.turn ?? null,
		handsPlayed: match.handsPlayed,
		config: match.config,
		you: {
			cards: hand?.hands[seat] ?? [],
			legal: hand !== null && hand.turn === seat ? legalPlays(hand, seat) : [],
		},
		opponents: SEATS.filter((s) => s !== seat).map((s) => ({
			seat: s,
			count: hand?.hands[s].length ?? 0,
		})),
		trick: hand?.trick ?? [],
		played: hand?.played ?? [],
		lastTrick: match.lastTrick,
		tricks: hand?.tricks ?? [0, 0],
		points: match.points,
		gameTricks: match.gameTricks,
		gamesWon: match.gamesWon,
		stakes: match.stakes,
		winner: match.winner,
		handOver: hand === null,
	};
}
