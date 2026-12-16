"use client";

import { useCallback, useEffect, useReducer, useState } from "react";
import type { BotPlan } from "../bots.js";
import { trickWinner, view } from "../engine.js";
import type { PresetName, Seat, Suit } from "../types.js";
import { Bidding } from "./Bidding.js";
import { DealAnimation } from "./DealAnimation.js";
import { hideHands } from "./dealing.js";
import styles from "./GameScreen.module.css";
import { gameReducer, initialGameState } from "./gameReducer.js";
import { HandEnd } from "./HandEnd.js";
import { LiveRegion } from "./LiveRegion.js";
import { prefersReducedMotion } from "./motion.js";
import { NewGame } from "./NewGame.js";
import { ReviewTrick } from "./ReviewTrick.js";
import { canReviewLastTrick } from "./reviewRule.js";
import { StartingPlayer } from "./StartingPlayer.js";
import { loadSavedGame, saveGame } from "./savedGame.js";
import { dealerFor, randomSeat } from "./starter.js";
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
	// Restore the saved game after mount, not during render, so server and client render the same first frame.
	// The save waits for ready, so the empty first state never overwrites what was stored.
	const [ready, setReady] = useState(false);
	useEffect(() => {
		const saved = loadSavedGame(window.localStorage);
		if (saved)
			dispatch({ type: "restore", events: saved.events, bots: saved.bots });
		setReady(true);
	}, []);
	useEffect(() => {
		if (ready) saveGame(window.localStorage, state.game.events, state.bots);
	}, [ready, state.game.events, state.bots]);
	// The deal animation runs over the table; the bots wait until the cards have landed.
	const [dealing, setDealing] = useState(false);
	const finishDealing = useCallback(() => setDealing(false), []);
	useGameLoop(state, dispatch, dealing);

	// The starter is picked first. With motion allowed, the spinner shows it before the match starts.
	const [pending, setPending] = useState<{
		preset: PresetName;
		leader: Seat;
		bots: BotPlan;
	} | null>(null);
	const startMatch = useCallback(
		(preset: PresetName, leader: Seat, bots: BotPlan) =>
			dispatch({
				type: "start",
				preset,
				rng: Math.random,
				dealer: dealerFor(leader),
				bots,
			}),
		[],
	);
	const startGame = (preset: PresetName, bots: BotPlan) => {
		const leader = randomSeat();
		if (prefersReducedMotion()) startMatch(preset, leader, bots);
		else setPending({ preset, leader, bots });
	};
	const finishSpinner = useCallback(() => {
		if (pending !== null) {
			startMatch(pending.preset, pending.leader, pending.bots);
			setPending(null);
			setDealing(true);
		}
	}, [pending, startMatch]);
	const error = state.error === null ? null : <p role="alert">{state.error}</p>;

	const match = state.game.state;
	const v = match === null ? null : view(match, state.viewer);
	// The view drops the trump when the hand ends, but the last trick still needs it to find its winner.
	const [lastTrump, setLastTrump] = useState<Suit | null>(null);
	if (v?.trump && v.trump !== lastTrump) setLastTrump(v.trump);
	const messages = useAnnouncements(v);
	if (!ready) return null;
	if (pending !== null) {
		return (
			<StartingPlayer
				viewer={state.viewer}
				leader={pending.leader}
				onDone={finishSpinner}
			/>
		);
	}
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
				view={{ ...(dealing ? hideHands(v) : v), trick: shown ?? v.trick }}
				winner={winner}
				onPlay={(card) => dispatch({ type: "play", card })}
			/>
			{dealing && (
				<DealAnimation
					viewer={state.viewer}
					dealer={v.dealer}
					onDone={finishDealing}
				/>
			)}
			<Bidding
				view={v}
				onBid={(tricks) => dispatch({ type: "bid", tricks })}
				onPass={() => dispatch({ type: "pass" })}
				onTrump={(suit) => dispatch({ type: "chooseTrump", suit })}
			/>
			<HandEnd
				view={v}
				onNextHand={() => dispatch({ type: "nextHand", rng: Math.random })}
				onNewGame={() => dispatch({ type: "reset" })}
				// Family rules have no target: the game can end by hand, but not on a tie.
				onEndGame={
					match !== null &&
					match.config.target === null &&
					match.points[0] !== match.points[1]
						? () => dispatch({ type: "endGame" })
						: undefined
				}
			/>
			{/* Mounted only while reviewable, so its open state resets when the next trick starts. */}
			{canReviewLastTrick(v) && <ReviewTrick view={v} />}
			{v.winner === null && (
				<button
					type="button"
					className={styles.leave}
					onClick={() => {
						if (!window.confirm("Leave this game? Its progress will be lost."))
							return;
						setDealing(false);
						dispatch({ type: "reset" });
					}}
				>
					New game
				</button>
			)}
			<a className={styles.rules} href="/rules">
				Rules
			</a>
			<LiveRegion messages={messages} />
			{error}
		</>
	);
}
