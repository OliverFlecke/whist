"use client";

import { useReducer } from "react";
import { view } from "../engine.js";
import type { PresetName } from "../types.js";
import { gameReducer, initialGameState } from "./gameReducer.js";
import { HandEnd } from "./HandEnd.js";
import { LiveRegion } from "./LiveRegion.js";
import { NewGame } from "./NewGame.js";
import { ReviewTrick } from "./ReviewTrick.js";
import { canReviewLastTrick } from "./reviewRule.js";
import { Table } from "./Table.js";
import { useAnnouncements } from "./useAnnouncements.js";
import { useGameLoop } from "./useGameLoop.js";

// The singleplayer game: one viewer against three bots, driven by the reducer and the bot loop.
export function GameScreen() {
	const [state, dispatch] = useReducer(
		gameReducer,
		undefined,
		initialGameState,
	);
	useGameLoop(state, dispatch);

	const startGame = (preset: PresetName) =>
		dispatch({ type: "start", preset, rng: Math.random });
	const error = state.error === null ? null : <p role="alert">{state.error}</p>;

	const match = state.game.state;
	const v = match === null ? null : view(match, state.viewer);
	const messages = useAnnouncements(v);
	if (v === null) {
		return (
			<main>
				<NewGame onStart={startGame} />
				{error}
			</main>
		);
	}

	return (
		<>
			<Table
				view={{ ...v, trick: state.shownTrick ?? v.trick }}
				onPlay={(card) => dispatch({ type: "play", card })}
			/>
			<HandEnd
				view={v}
				onNextHand={() => dispatch({ type: "nextHand", rng: Math.random })}
				onNewGame={() => dispatch({ type: "reset" })}
			/>
			{/* Mounted only while reviewable, so its open state resets when the next trick starts. */}
			{canReviewLastTrick(v) && <ReviewTrick view={v} />}
			<LiveRegion messages={messages} />
			{error}
		</>
	);
}
