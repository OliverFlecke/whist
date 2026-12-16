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
				52-card deck. Most modes have no bidding; family rules add one,
				described below.
			</p>

			<h2>Cards and ranking</h2>
			<p>
				The cards rank Ace (high), King, Queen, Jack, 10 down to 2. There are no
				jokers. Play goes clockwise.
			</p>

			<h2>Trump</h2>
			<p>
				The last card dealt is turned face up. Its suit is trump for the whole
				hand. In family rules, the bid winner chooses trump instead.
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

			<h2>Family rules</h2>
			<p>
				Family rules add a bidding round before each hand. Starting with the
				player on the dealer's left, each player either raises the bid or
				passes. A bid is a number of tricks from 7 to 13, and it must beat the
				current bid. A player who passes cannot bid again in that hand.
			</p>
			<p>
				When everyone but one has passed, that player wins the bid. If no one
				bid, the last player wins at the minimum of 7. The bid winner then
				chooses trump.
			</p>
			<p>
				A side that makes its bid scores 2 points for each trick above six, so 7
				scores 2 and 8 scores 4. It also scores 1 point for each trick won
				beyond the bid. A side that fails scores the other side's bid points,
				plus 1 point for each trick it fell short of the bid.
			</p>
			<p>
				Family games have no target. Points carry over between hands until the
				game is ended, and the side with more points wins. Scores must differ to
				end the game.
			</p>

			<h2>Winning</h2>
			<p>
				A side reaches the target for its mode when its points reach the target
				number. A game ends then, and the side that reaches it wins that game.
				Some modes are best of three games, so a side needs two wins to take the
				match.
			</p>

			<h2>Examples</h2>
			<p>Open an example to see the cards and why they play out that way.</p>
			{EXAMPLES.map((example) => (
				<details key={example.title} className={styles.example}>
					<summary>{example.title}</summary>
					<p>{example.setup}</p>
					<ol className={styles.plays}>
						{example.plays.map(([who, card]) => (
							<li key={who}>
								<span>{who}</span> <strong>{card}</strong>
							</li>
						))}
					</ol>
					<p>{example.result}</p>
				</details>
			))}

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
							{PRESETS[name].target === null
								? "No target, ended by hand"
								: `Target ${PRESETS[name].target} · Games to win: ${PRESETS[name].gamesToWin}`}{" "}
							· Honours: {honoursText(PRESETS[name].honours)}
						</p>
					</li>
				))}
			</ul>

			<h2>Not in this game</h2>
			<p>
				Stakes scoring, where games are paid for in money, is not offered by any
				mode. Except in family rules, trump is the turned card. The dealer
				passes to the left after each hand.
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

// Worked examples. Cards are written rank then suit: 8♦ is the eight of diamonds.
const EXAMPLES: {
	title: string;
	setup: string;
	plays: [string, string][];
	result: string;
}[] = [
	{
		title: "Following suit",
		setup: "Trump is hearts. Diamonds are led.",
		plays: [
			["Leads", "8♦"],
			["Next, no diamonds, so discards", "2♣"],
			["Follows with a diamond", "7♦"],
			["Last, no diamonds, so discards", "K♠"],
		],
		result:
			"The 8♦ wins. Only cards of the led suit can beat it when no trump is played. The discards 2♣ and K♠ never win a trick.",
	},
	{
		title: "Ruffing: a low trump beats a high card of the led suit",
		setup: "Trump is hearts. Clubs are led.",
		plays: [
			["Leads", "10♣"],
			["Follows with a club", "Q♣"],
			["Has no clubs, so ruffs with a trump", "2♥"],
			["Follows with a club", "7♣"],
		],
		result:
			"The 2♥ wins. Any trump beats every card of the led suit, even the Q♣ that is higher than the 10♣ that was led.",
	},
	{
		title: "Highest trump wins",
		setup: "Trump is hearts. Spades are led.",
		plays: [
			["Leads", "A♠"],
			["Has no spades, so ruffs", "4♥"],
			["Follows with a spade", "9♠"],
			["Has no spades, so ruffs with a higher trump", "K♥"],
		],
		result:
			"The K♥ wins. Once trumps are played, the highest trump takes the trick, even though the A♠ is the highest spade.",
	},
	{
		title: "Honours in modern short whist",
		setup:
			"Trump is spades. Your side holds A♠ and K♠, and your partner holds Q♠ and 4♦.",
		plays: [],
		result:
			"Three trump honours held by one side score 2 points. Two honours score nothing, and four honours score 4 points. Honours are counted across both partners.",
	},
	{
		title: "Honours in British short whist",
		setup:
			"Trump is spades. One side holds all four trump honours, A♠ K♠ Q♠ J♠.",
		plays: [],
		result:
			"British honours score 2 points for four honours and 1 point for three. The same four honours score 4 points in modern short whist.",
	},
	{
		title: "Scoring a hand",
		setup:
			"Your side wins 9 tricks in one hand and the other side wins 4. Neither side holds honours.",
		plays: [],
		result:
			"Your side scores 3 points for the 3 tricks beyond six. The other side scores nothing. Points carry over between hands until a side reaches the target.",
	},
];
