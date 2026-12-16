"use client";

import { useReducer, useState } from "react";
import { trickWinner, view } from "../engine.js";
import type { PresetName, Suit } from "../types.js";
import styles from "./GameScreen.module.css";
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
	// The view drops the trump when the hand ends, but the last trick still needs it to find its winner.
	const [lastTrump, setLastTrump] = useState<Suit | null>(null);
	if (v?.trump && v.trump !== lastTrump) setLastTrump(v.trump);
	const messages = useAnnouncements(v);
	if (v === null) {
		return (
			<main>
				<NewGame onStart={startGame} />
				{error}
			</main>
		);
	}

	const shown = state.shownTrick;
	const winner =
		shown === null || lastTrump === null
			? undefined
			: trickWinner(shown, lastTrump).seat;
	return (
		<>
			<Table
				view={{ ...v, trick: shown ?? v.trick }}
				winner={winner}
				onPlay={(card) => dispatch({ type: "play", card })}
			/>
			<HandEnd
				view={v}
				onNextHand={() => dispatch({ type: "nextHand", rng: Math.random })}
				onNewGame={() => dispatch({ type: "reset" })}
			/>
			{/* Mounted only while reviewable, so its open state resets when the next trick starts. */}
			{canReviewLastTrick(v) && <ReviewTrick view={v} />}
			<a className={styles.rules} href="/rules">
				Rules
			</a>
			<LiveRegion messages={messages} />
			{error}
		</>
	);
}
