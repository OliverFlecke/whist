// One-sentence description of a preset, built from its Config so the text cannot drift from the rules.
import { PRESETS } from "../rules.js";
import type { HonoursMode, PresetName } from "../types.js";

const HONOURS: Record<HonoursMode, string> = {
	none: "no honours",
	modern: "with modern honours",
	british: "with British honours",
};

// Games needed to win the rubber: 1 is a single game, 2 is best of three (RULES 6).
function gamesText(gamesToWin: number): string {
	if (gamesToWin === 1) return "single game";
	if (gamesToWin === 2) return "best of three games";
	return `best of ${2 * gamesToWin - 1} games`;
}

export const PRESET_NAMES: readonly PresetName[] = [
	"long",
	"american-short",
	"british-short",
	"modern-short",
];
// family is not offered yet; it joins the picker once the bidding UI is in.

export const PRESET_LABELS: Record<PresetName, string> = {
	long: "Long whist",
	"american-short": "American short whist",
	"british-short": "British short whist",
	"modern-short": "Modern short whist",
	family: "Family rules",
};

export function presetSummary(name: PresetName): string {
	const { target, honours, gamesToWin } = PRESETS[name];
	if (target === null)
		return "Bid for tricks, the winner picks trump, and the game ends by hand.";
	// The engine adds honour values to points, so only the honour-free game counts odd tricks alone.
	const unit = honours === "none" ? "odd tricks" : "points";
	return `First to ${target} ${unit}, ${HONOURS[honours]}, ${gamesText(gamesToWin)}.`;
}
