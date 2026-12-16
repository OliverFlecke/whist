import { useState } from "react";
import {
	BOTS,
	type BotLevel,
	type BotPlan,
	DEFAULT_BOT_PLAN,
} from "../bots.js";
import type { PresetName, Seat } from "../types.js";
import { Button } from "./Button.js";
import styles from "./NewGame.module.css";
import { PRESET_LABELS, PRESET_NAMES, presetSummary } from "./presetSummary.js";

// The three seats that the bots play when the viewer sits at seat 0: left, across, right.
const OPPONENTS: readonly { seat: Seat; label: string }[] = [
	{ seat: 1, label: "Left" },
	{ seat: 2, label: "Across" },
	{ seat: 3, label: "Right" },
];
const LEVELS = Object.keys(BOTS) as BotLevel[];

// Pick a preset and a bot level for each opponent, then start. The choices live here until Start is pressed.
export function NewGame({
	onStart,
}: {
	onStart: (preset: PresetName, bots: BotPlan) => void;
}) {
	const [preset, setPreset] = useState<PresetName>("modern-short");
	const [bots, setBots] = useState<BotPlan>(DEFAULT_BOT_PLAN);
	return (
		<section className={styles.page}>
			<h1 className={styles.heading}>New game</h1>
			<fieldset className={styles.fieldset}>
				<legend className={styles.legend}>Choose a game</legend>
				<ul className={styles.list}>
					{PRESET_NAMES.map((name) => (
						<li key={name}>
							<label className={styles.option}>
								<input
									className={styles.radio}
									type="radio"
									name="preset"
									value={name}
									checked={preset === name}
									onChange={() => setPreset(name)}
								/>
								<span className={styles.title}>{PRESET_LABELS[name]}</span>
								<span className={styles.summary}>{presetSummary(name)}</span>
							</label>
						</li>
					))}
				</ul>
			</fieldset>
			<fieldset className={styles.fieldset}>
				<legend className={styles.legend}>Opponents</legend>
				{OPPONENTS.map(({ seat, label }) => (
					<label key={seat} className={styles.botRow}>
						<span>{label}</span>
						<select
							className={styles.select}
							value={bots[seat]}
							onChange={(event) =>
								setBots({ ...bots, [seat]: event.target.value as BotLevel })
							}
						>
							{LEVELS.map((level) => (
								<option key={level} value={level}>
									{BOTS[level].label}
								</option>
							))}
						</select>
					</label>
				))}
			</fieldset>
			<div className={styles.actions}>
				<Button onClick={() => onStart(preset, bots)}>Start</Button>
				<a className={styles.link} href="/rules">
					How to play
				</a>
			</div>
		</section>
	);
}
