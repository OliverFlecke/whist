// Runs the scheduler's next action as one timer. Every state change re-runs the effect; cleanup clears the previous timer.
import { useEffect } from "react";
import type { GameAction, GameState } from "./gameReducer.js";
import { nextAutoAction } from "./scheduler.js";

export function useGameLoop(
	state: GameState,
	dispatch: (action: GameAction) => void,
): void {
	useEffect(() => {
		const auto = nextAutoAction(state);
		if (!auto) return;
		const timer = setTimeout(
			() =>
				dispatch(
					auto.type === "resetTrick"
						? { type: "resetTrick" }
						: { type: "botTick", rng: Math.random },
				),
			auto.delayMs,
		);
		return () => clearTimeout(timer);
	}, [state, dispatch]);
}
