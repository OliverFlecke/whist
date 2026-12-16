import { useState } from "react";
import type { PresetName } from "../types.js";
import { presetSummary } from "./presetSummary.js";

const PRESET_NAMES: readonly PresetName[] = [
	"long",
	"american-short",
	"british-short",
	"modern-short",
];

const LABELS: Record<PresetName, string> = {
	long: "Long whist",
	"american-short": "American short whist",
	"british-short": "British short whist",
	"modern-short": "Modern short whist",
};

// Pick a preset, then start. The choice lives here until Start is pressed.
export function NewGame({
	onStart,
}: {
	onStart: (preset: PresetName) => void;
}) {
	const [preset, setPreset] = useState<PresetName>("modern-short");
	return (
		<section>
			<fieldset>
				<legend>Choose a game</legend>
				{PRESET_NAMES.map((name) => (
					<label key={name}>
						<input
							type="radio"
							name="preset"
							value={name}
							checked={preset === name}
							onChange={() => setPreset(name)}
						/>
						{LABELS[name]}
						<span>{presetSummary(name)}</span>
					</label>
				))}
			</fieldset>
			<button type="button" onClick={() => onStart(preset)}>
				Start
			</button>
		</section>
	);
}
