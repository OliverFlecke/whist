// Decides the next automatic UI action from the state alone. The timer lives in useGameLoop.
import type { GameState } from "./gameReducer.js";

export const BOT_DELAY_MS = 600;
export const TRICK_PAUSE_MS = 1000;

export function nextAutoAction(
	state: GameState,
): { type: "botTick" | "resetTrick"; delayMs: number } | null {
	if (state.shownTrick !== null)
		return { type: "resetTrick", delayMs: TRICK_PAUSE_MS };
	const match = state.game.state;
	const hand = match?.hand;
	if (!match || !hand || match.winner !== null) return null;
	if (hand.turn === state.viewer) return null;
	return { type: "botTick", delayMs: BOT_DELAY_MS };
}
