// Singleplayer state: the engine game plus what the UI needs on top. Pure; rng comes in with the action.
import { BOTS, type BotPlan, botCommand, DEFAULT_BOT_PLAN } from "../bots.js";
import { dispatch, emptyGame, type Game, replay } from "../engine.js";
import { resolveConfig } from "../rules.js";
import type { Card, Event, PresetName, Seat, Suit, Trick } from "../types.js";

export type GameState = {
	readonly game: Game;
	readonly viewer: Seat;
	readonly shownTrick: Trick | null; // last completed trick, kept until the UI sends resetTrick
	readonly bots: BotPlan; // the level each bot seat plays
	readonly error: string | null;
};

export type GameAction =
	| {
			type: "start";
			preset: PresetName;
			rng: () => number;
			dealer?: Seat;
			bots?: BotPlan;
	  }
	| { type: "play"; card: Card }
	| { type: "bid"; tricks: number }
	| { type: "pass" }
	| { type: "chooseTrump"; suit: Suit }
	| { type: "endGame" }
	| { type: "botTick"; rng: () => number }
	| { type: "nextHand"; rng: () => number }
	| { type: "resetTrick" }
	| { type: "reset" }
	| { type: "restore"; events: readonly Event[]; bots: BotPlan };

export function initialGameState(): GameState {
	return {
		game: emptyGame,
		viewer: 0,
		shownTrick: null,
		bots: DEFAULT_BOT_PLAN,
		error: null,
	};
}

// Runs one engine step. An engine error becomes state.error and leaves the game untouched.
function runEngine(state: GameState, step: (game: Game) => Game): GameState {
	let game: Game;
	try {
		game = step(state.game);
	} catch (e) {
		return { ...state, error: e instanceof Error ? e.message : String(e) };
	}
	// evolve() builds a new lastTrick array only when a trick completes.
	const before = state.game.state?.lastTrick;
	const after = game.state?.lastTrick;
	return {
		...state,
		game,
		error: null,
		shownTrick: after && after !== before ? after : state.shownTrick,
	};
}

export function gameReducer(state: GameState, action: GameAction): GameState {
	switch (action.type) {
		case "start":
			return runEngine(
				{ ...state, shownTrick: null, bots: action.bots ?? DEFAULT_BOT_PLAN },
				() =>
					dispatch(
						dispatch(emptyGame, {
							type: "startMatch",
							config: resolveConfig(action.preset),
							dealer: action.dealer,
						}),
						{ type: "dealHand" },
						action.rng,
					),
			);
		case "play":
			return runEngine(state, (game) =>
				dispatch(game, {
					type: "playCard",
					seat: state.viewer,
					card: action.card,
				}),
			);
		case "bid":
			return runEngine(state, (game) =>
				dispatch(game, {
					type: "bid",
					seat: state.viewer,
					tricks: action.tricks,
				}),
			);
		case "pass":
			return runEngine(state, (game) =>
				dispatch(game, { type: "pass", seat: state.viewer }),
			);
		case "chooseTrump":
			return runEngine(state, (game) =>
				dispatch(game, {
					type: "chooseTrump",
					seat: state.viewer,
					suit: action.suit,
				}),
			);
		case "endGame":
			return runEngine(state, (game) => dispatch(game, { type: "endGame" }));
		case "botTick": {
			const match = state.game.state;
			const hand = match?.hand;
			if (!match || !hand || match.winner !== null) return state;
			if (hand.turn === state.viewer) return state;
			const command = botCommand(
				match,
				hand.turn,
				BOTS[state.bots[hand.turn]],
				action.rng,
			);
			return runEngine(state, (game) => dispatch(game, command, action.rng));
		}
		case "nextHand":
			return runEngine(state, (game) =>
				dispatch(game, { type: "dealHand" }, action.rng),
			);
		case "restore":
			// The events come from savedGame.loadSavedGame, which checks they replay to a viewable game.
			return {
				...initialGameState(),
				game: replay(action.events),
				bots: action.bots,
			};
		case "resetTrick":
			return { ...state, shownTrick: null };
		case "reset":
			return initialGameState();
	}
}
