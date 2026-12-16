// Rule options. Every mode choice from RULES.md is a field in Config; the engine reads only that.
import type { Config, HonoursMode, PresetName, TrumpMode } from "./types.js";

export const PRESETS: Record<PresetName, Config> = {
	long: {
		target: 10,
		honours: "none",
		trump: "turned",
		gamesToWin: 1,
		stakes: false,
	},
	"american-short": {
		target: 7,
		honours: "none",
		trump: "turned",
		gamesToWin: 1,
		stakes: false,
	},
	"british-short": {
		target: 5,
		honours: "british",
		trump: "turned",
		gamesToWin: 2,
		stakes: false,
	},
	"modern-short": {
		target: 5,
		honours: "modern",
		trump: "turned",
		gamesToWin: 2,
		stakes: false,
	},
};

const HONOURS: readonly HonoursMode[] = ["none", "modern", "british"];
const TRUMP: readonly TrumpMode[] = ["turned", "rotate"];

export function resolveConfig(
	name: PresetName = "modern-short",
	overrides: Partial<Config> = {},
): Config {
	return checkConfig({ ...PRESETS[name], ...overrides });
}

export function checkConfig(c: Config): Config {
	if (!Number.isInteger(c.target) || c.target < 1)
		throw new Error("target must be a positive integer");
	if (!HONOURS.includes(c.honours))
		throw new Error(`honours must be one of ${HONOURS.join(", ")}`);
	if (!TRUMP.includes(c.trump))
		throw new Error(`trump must be one of ${TRUMP.join(", ")}`);
	if (!Number.isInteger(c.gamesToWin) || c.gamesToWin < 1)
		throw new Error("gamesToWin must be a positive integer");
	if (typeof c.stakes !== "boolean") throw new Error("stakes must be boolean");
	return Object.freeze(c);
}
