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
	Bid,
	Card,
	Command,
	Config,
	Deck,
	Event,
	Hands,
	Match,
	Phase,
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

// Family rules bids: 7 is the least a player can bid, and 13 (every trick) is the most.
export const MIN_BID = 7;
export const MAX_BID = 13;

// The next seat, clockwise, that has not passed.
const nextActive = (from: Seat, passed: readonly Seat[]): Seat => {
	let seat = leftOf(from);
	while (passed.includes(seat)) seat = leftOf(seat);
	return seat;
};

function freshHand(hands: Hands, trump: Suit | null, dealer: Seat): ActiveHand {
	return {
		hands,
		trump,
		phase: trump === null ? "bidding" : "play",
		bid: null,
		passed: [],
		honours: trump === null ? [0, 0] : countHonours(hands, trump),
		turn: leftOf(dealer),
		trick: [],
		tricks: [0, 0],
		history: [],
	};
}

const handInPhase = (match: Match | null, phase: Phase): ActiveHand => {
	const hand = match?.hand;
	if (!hand) throw new Error("no hand in progress");
	if (hand.phase !== phase) throw new Error(`hand is not in ${phase}`);
	return hand;
};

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
					trump: match.config.bidding
						? null
						: chooseTrump(deck, match.config, match.handsPlayed),
				},
			];
		}
		case "bid": {
			const hand = handInPhase(match, "bidding");
			if (command.seat !== hand.turn)
				throw new Error(`not seat ${command.seat}'s turn`);
			if (
				!Number.isInteger(command.tricks) ||
				command.tricks < MIN_BID ||
				command.tricks > MAX_BID
			)
				throw new Error(`a bid is ${MIN_BID} to ${MAX_BID} tricks`);
			if (hand.bid && command.tricks <= hand.bid.tricks)
				throw new Error(`a bid must beat ${hand.bid.tricks}`);
			return [{ type: "bid", seat: command.seat, tricks: command.tricks }];
		}
		case "pass": {
			const hand = handInPhase(match, "bidding");
			if (command.seat !== hand.turn)
				throw new Error(`not seat ${command.seat}'s turn`);
			return [{ type: "passed", seat: command.seat }];
		}
		case "chooseTrump": {
			const hand = handInPhase(match, "trump");
			if (command.seat !== hand.turn)
				throw new Error(`not seat ${command.seat}'s turn`);
			return [{ type: "trumpChosen", seat: command.seat, suit: command.suit }];
		}
		case "endGame": {
			if (!match) throw new Error("no match");
			if (match.hand) throw new Error("finish the hand first");
			if (match.winner !== null) throw new Error("match is over");
			if (match.config.target !== null)
				throw new Error("this game ends on points");
			const [a, b] = match.points;
			if (a === b) throw new Error("scores are tied; play another hand");
			return [{ type: "gameEnded", winner: a > b ? 0 : 1 }];
		}
		case "playCard": {
			const hand = handInPhase(match, "play");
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
			return {
				...match,
				hand: freshHand(event.hands, event.trump, match.dealer),
			};
		}
		case "bid": {
			const hand = match?.hand;
			if (!match || !hand) throw new Error("no hand in progress");
			return {
				...match,
				hand: {
					...hand,
					bid: { seat: event.seat, tricks: event.tricks },
					turn: nextActive(event.seat, hand.passed),
				},
			};
		}
		case "passed": {
			const hand = match?.hand;
			if (!match || !hand) throw new Error("no hand in progress");
			const passed = [...hand.passed, event.seat];
			const stillIn = SEATS.filter((s) => !passed.includes(s));
			const winner = stillIn[0];
			// All but one have passed: that seat wins the bid. An unbid bid is the minimum.
			if (stillIn.length === 1 && winner !== undefined)
				return {
					...match,
					hand: {
						...hand,
						passed,
						bid: hand.bid ?? { seat: winner, tricks: MIN_BID },
						phase: "trump",
						turn: winner,
					},
				};
			return {
				...match,
				hand: { ...hand, passed, turn: nextActive(event.seat, passed) },
			};
		}
		case "trumpChosen": {
			const hand = match?.hand;
			if (!match || !hand) throw new Error("no hand in progress");
			return {
				...match,
				hand: {
					...hand,
					trump: event.suit,
					phase: "play",
					honours: countHonours(hand.hands, event.suit),
					turn: leftOf(match.dealer),
				},
			};
		}
		case "gameEnded": {
			if (!match) throw new Error("no match");
			return endGame(match, event.winner);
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
	if (hand.trump === null) throw new Error("trump not chosen");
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
			history: [...hand.history, trick],
			turn: winner.seat,
		},
	};
}

// Family rules: the bid's points come from the bid, and the other side takes the points when the bid fails.
function finishBid(match: Match, hand: ActiveHand, bid: Bid): Match {
	const bidSide = sideOf(bid.seat);
	const other: Side = bidSide === 0 ? 1 : 0;
	const taken = hand.tricks[bidSide];
	const bidPoints = (bid.tricks - 6) * 2; // 2 per trick above six: 7 is 2, 8 is 4
	const points: [number, number] = [match.points[0], match.points[1]];
	if (taken >= bid.tricks) points[bidSide] += bidPoints + (taken - bid.tricks);
	else points[other] += bidPoints + (bid.tricks - taken);
	return {
		...match,
		hand: null,
		handsPlayed: match.handsPlayed + 1,
		dealer: leftOf(match.dealer),
		points,
	};
}

// First six tricks score nothing; each trick beyond six is an odd trick.
function finishHand(match: Match, hand: ActiveHand): Match {
	const { config } = match;
	if (hand.bid) return finishBid(match, hand, hand.bid);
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
	// No target: the points keep building until the game is ended by hand.
	if (config.target === null) return scored;
	const target = config.target;
	const reached = SIDES.filter((side) => points[side] >= target);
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
		// A game with no target keeps its final points on the screen.
		points: config.target === null ? match.points : [0, 0],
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
		phase: hand?.phase ?? null,
		bid: hand?.bid ?? null,
		passed: hand?.passed ?? [],
		turn: hand?.turn ?? null,
		handsPlayed: match.handsPlayed,
		config: match.config,
		you: {
			cards: hand?.hands[seat] ?? [],
			legal:
				hand !== null && hand.phase === "play" && hand.turn === seat
					? legalPlays(hand, seat)
					: [],
		},
		opponents: SEATS.filter((s) => s !== seat).map((s) => ({
			seat: s,
			count: hand?.hands[s].length ?? 0,
		})),
		trick: hand?.trick ?? [],
		history: hand?.history ?? [],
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
