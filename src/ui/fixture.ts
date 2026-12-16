// A fixed table for the static UI: a real first hand dealt by the engine.
import { dispatch, emptyGame, view } from "../engine.js";
import { resolveConfig } from "../rules.js";
import type { View } from "../types.js";

// Throws instead of asserting: keeps the fixture free of non-null assertions.
function must<T>(value: T | null): T {
	if (value === null) throw new Error("expected a value");
	return value;
}

// Seat 0's view of a fixed deal. The rng is constant, so the shuffle is the same every time.
export function fixtureView(): View {
	const started = dispatch(emptyGame, {
		type: "startMatch",
		config: resolveConfig("modern-short"),
	});
	const dealt = dispatch(started, { type: "dealHand" }, () => 0.5);
	return view(must(dealt.state), 0);
}
