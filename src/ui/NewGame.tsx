import { useState } from "react";
import type { PresetName } from "../types.js";
import { Button } from "./Button.js";
import styles from "./NewGame.module.css";
import { PRESET_LABELS, PRESET_NAMES, presetSummary } from "./presetSummary.js";

// Pick a preset, then start. The choice lives here until Start is pressed.
export function NewGame({
	onStart,
}: {
	onStart: (preset: PresetName) => void;
}) {
	const [preset, setPreset] = useState<PresetName>("modern-short");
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
			<div className={styles.actions}>
				<Button onClick={() => onStart(preset)}>Start</Button>
				<a className={styles.link} href="/rules">
					How to play
				</a>
			</div>
		</section>
	);
}
