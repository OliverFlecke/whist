import { PRESETS } from "../rules.js";
import { PRESET_LABELS, PRESET_NAMES, presetSummary } from "./presetSummary.js";
import styles from "./Rules.module.css";

// Plain-language rules. Mode details are read from PRESETS so they match what the engine plays.
export function Rules() {
	return (
		<article className={styles.page}>
			<h1>How to play whist</h1>
			<p>
				Whist is a trick-taking game for four players in two partnerships.
				Partners sit opposite each other. Every player is dealt 13 cards from a
				52-card deck, and there is no bidding.
			</p>

			<h2>Cards and ranking</h2>
			<p>
				The cards rank Ace (high), King, Queen, Jack, 10 down to 2. There are no
				jokers. Play goes clockwise.
			</p>

			<h2>Trump</h2>
			<p>
				The last card dealt is turned face up. Its suit is trump for the whole
				hand.
			</p>

			<h2>Playing a trick</h2>
			<ul>
				<li>The player on the dealer's left leads the first trick.</li>
				<li>Each player plays one card, clockwise.</li>
				<li>You must follow the suit that was led if you can.</li>
				<li>
					If you cannot, you may play any card. Playing a trump is called
					ruffing.
				</li>
				<li>
					The highest card of the led suit wins the trick. If any trump was
					played, the highest trump wins instead.
				</li>
				<li>The winner of a trick leads the next one.</li>
			</ul>
			<p>
				Before the next trick starts, you can review the last trick with the
				Last trick button.
			</p>

			<h2>Scoring a hand</h2>
			<p>
				A hand is 13 tricks. A side scores nothing for its first six tricks.
				Each trick beyond six is an odd trick and scores one point.
			</p>
			<p>
				Honours are the trump Ace, King, Queen and Jack. A side that holds them
				adds points on top of its odd tricks. The mode details below list the
				honours rule for each mode.
			</p>

			<h2>Winning</h2>
			<p>
				A side reaches the target for its mode when its points reach the target
				number. A game ends then, and the side that reaches it wins that game.
				Some modes are best of three games, so a side needs two wins to take the
				match.
			</p>

			<h2>Game modes</h2>
			<p>
				Choose a mode when you start a game. Modern short whist is the default.
			</p>
			<ul className={styles.modes}>
				{PRESET_NAMES.map((name) => (
					<li key={name}>
						<h3>{PRESET_LABELS[name]}</h3>
						<p>{presetSummary(name)}</p>
						<p className={styles.detail}>
							Target {PRESETS[name].target} · Honours:{" "}
							{honoursText(PRESETS[name].honours)} · Games to win:{" "}
							{PRESETS[name].gamesToWin}
						</p>
					</li>
				))}
			</ul>

			<h2>Not in this game</h2>
			<p>
				Stakes scoring, where games are paid for in money, is not offered by any
				mode. In every mode, trump is the turned card. The dealer passes to the
				left after each hand.
			</p>

			<p>
				<a href="/">Back to the game</a>
			</p>
		</article>
	);
}

const honoursText = (honours: "none" | "modern" | "british"): string =>
	honours === "none"
		? "none"
		: honours === "modern"
			? "modern (3 honours = 2 points, 4 = 4 points)"
			: "British (3 honours = 1 point, 4 = 2 points)";
